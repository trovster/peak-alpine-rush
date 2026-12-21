import { tracks } from './Tracks'
import { Course, type Item } from './Course'
import { Run, Score, TRICK_POINTS } from './Run'
import { RAIL_Y, RAMP_LAUNCH, Skier, type Quality, type Trick } from './Skier'
import type { Kind } from './Patterns'

export type Ev =
  | { t: 'launch' }
  | { t: 'land'; quality: Quality; tricks: Trick[]; points: number; rail: boolean }
  | { t: 'crash'; cause: Kind | 'landing' }
  | { t: 'coin' }
  | { t: 'boost' }
  | { t: 'shield' }
  | { t: 'shieldBreak' }
  | { t: 'grind' }

const BOOST_SPEED = 1.35
const BOOST_TIME = 3
const TUCK_SPEED = 1.12
const RAMP_HEIGHT = 1.1
/** points a metre of grinding */
const GRIND_POINTS = 5
/** a hit with a shield on leaves the skier untouchable for this long (s) */
const INVULN = 1.2
const COIN_POINTS = 10

/** Height of the thing (m): a hop clears it once the skier is higher than this. */
const CLEARANCE: Partial<Record<Kind, number>> = { R: 0.9, S: 1.2, F: 0.8 }

/** The whole run without a renderer: skier, course, speed, score and what hit what. Rendering reads it and plays the events. */
export class Sim {
  readonly skier = new Skier()
  readonly course: Course
  readonly run = new Run()
  readonly score = new Score()
  over = false
  shield = false
  boostT = 0
  /** 0.6..1: a stumble costs speed, which comes back */
  slow = 1
  invuln = 0
  /** metres of rail ground so far */
  grinded = 0
  events: Ev[] = []

  private railCredit = 0

  constructor(seed = 1, track = 0) {
    this.run.offset = tracks[track].speed
    this.course = new Course(seed, track)
    this.course.ensure(0)
  }

  get speed() {
    return this.run.speed * (this.boostT > 0 ? BOOST_SPEED : 1) * (this.skier.tucking ? TUCK_SPEED : 1) * this.slow
  }

  get z() {
    return this.run.distance
  }

  /** What the run is worth: metres plus tricks, grinds and coins. */
  get total() {
    return Math.floor(this.z) + this.score.points
  }

  /** Move a lane, jump or tuck. */
  act(a: 'left' | 'right' | 'jump' | 'tuck') {
    if (this.over) return
    if (a === 'left') this.skier.move(-1)
    else if (a === 'right') this.skier.move(1)
    else if (a === 'jump') this.skier.jump()
    else this.skier.tuck()
  }

  update(dt: number) {
    if (this.over) {
      this.skier.update(dt)
      return
    }
    const z0 = this.z
    this.run.distance += this.speed * dt
    const z1 = this.z
    this.course.ensure(z1)
    this.course.prune(z1)
    this.boostT = Math.max(0, this.boostT - dt)
    this.invuln = Math.max(0, this.invuln - dt)
    this.slow += (1 - this.slow) * (1 - Math.exp(-dt / 0.8))
    this.score.update(dt)

    const s = this.skier
    const was = s.state
    const land = s.update(dt, this.rampY(z1), this.railUnder(z1))
    if (land) this.landed(land)
    if (was !== 'grind' && s.state === 'grind') {
      if (was === 'ground') this.score.bump()
      this.events.push({ t: 'grind' })
    }
    if (s.state === 'grind') {
      this.grinded += z1 - z0
      this.score.keep()
      this.railCredit += (z1 - z0) * GRIND_POINTS * this.score.multiplier
      const points = Math.floor(this.railCredit)
      this.score.points += points
      this.railCredit -= points
    }
    if (!this.over) this.collide(z0, z1)
    if (!this.over && s.state === 'ground' && this.lipCrossed(z0, z1)) {
      s.launch(RAMP_LAUNCH)
      s.y = RAMP_HEIGHT
      this.events.push({ t: 'launch' })
    }
  }

  private landed(l: NonNullable<ReturnType<Skier['update']>>) {
    let points = 0
    if (l.quality === 'crash') return this.crash('landing')
    for (const t of l.tricks) points += this.score.add(TRICK_POINTS[t])
    if (l.quality === 'clean') {
      if (l.tricks.length || l.rail) this.score.bump()
    } else {
      this.slow = 0.6
      this.score.reset()
    }
    this.events.push({ t: 'land', quality: l.quality, tricks: l.tricks, points, rail: l.rail })
  }

  private crash(cause: Kind | 'landing') {
    if (this.invuln > 0) return
    if (this.shield) {
      this.shield = false
      this.invuln = INVULN
      this.events.push({ t: 'shieldBreak' })
      return
    }
    this.over = true
    this.skier.crash()
    this.score.reset()
    this.events.push({ t: 'crash', cause })
  }

  private near(z0: number, z1: number, pad = 0.4) {
    const x = this.skier.x
    return this.course.items.filter(
      (i) => !i.done && i.z + i.depth / 2 >= z0 - pad && i.z - i.depth / 2 <= z1 + pad && Math.abs(i.x - x) < 1.1,
    )
  }

  private railUnder(z: number) {
    const x = this.skier.x
    return this.course.items.some((i) => i.kind === '|' && Math.abs(i.x - x) < 1 && Math.abs(i.z - z) <= i.depth / 2)
  }

  /** Ramp surface height under the skier: climbs 1.1 m over the 6 m of the ramp. */
  private rampY(z: number) {
    const x = this.skier.x
    for (const i of this.course.items) {
      if (i.kind !== '^' || Math.abs(i.x - x) > 1) continue
      const t = (z - (i.z - i.depth / 2)) / i.depth
      if (t >= 0 && t <= 1) return t * RAMP_HEIGHT
    }
    return 0
  }

  /** The skier has just run off the end of a ramp. */
  private lipCrossed(z0: number, z1: number) {
    const x = this.skier.x
    return this.course.items.some(
      (i) => i.kind === '^' && Math.abs(i.x - x) < 1 && i.z + i.depth / 2 > z0 && i.z + i.depth / 2 <= z1,
    )
  }

  private collide(z0: number, z1: number) {
    const s = this.skier
    for (const i of this.near(z0, z1)) {
      const hit = this.hits(i)
      if (hit === 'crash') {
        this.crash(i.kind)
        if (this.over) return
        i.done = true // a shield smashed it
      } else if (hit === 'take') {
        i.done = true
        if (i.kind === '*') {
          this.score.points += COIN_POINTS
          this.events.push({ t: 'coin' })
        } else if (i.kind === 'B') {
          this.boostT = BOOST_TIME
          this.events.push({ t: 'boost' })
        } else {
          this.shield = true
          this.events.push({ t: 'shield' })
        }
      }
    }
    if (s.state === 'grind') s.y = RAIL_Y
  }

  private hits(i: Item): 'crash' | 'take' | undefined {
    const { y, tucking } = this.skier
    switch (i.kind) {
      case 'T':
      case 'P':
        return 'crash'
      case '~':
        return !tucking && y < 2.2 ? 'crash' : undefined
      case '*':
      case 'B':
      case 'H':
        return y < 2.5 ? 'take' : undefined
      case 'R':
      case 'S':
      case 'F':
        return y < CLEARANCE[i.kind]! ? 'crash' : undefined
      default:
        return undefined
    }
  }
}
