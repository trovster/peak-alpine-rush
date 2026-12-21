export const LANE_WIDTH = 2.4
export type Lane = -1 | 0 | 1
export type SkierState = 'ground' | 'air' | 'grind' | 'crash'
export type Trick = 'backflip' | 'frontflip' | 'spin'
export type Quality = 'clean' | 'stumble' | 'crash'
export interface Landing {
  quality: Quality
  tricks: Trick[]
  rail: boolean
}

export const GRAVITY = 22
/** Take-off speed (m/s) of a hop (peak 1.8 m, 0.8 s in the air), off a rail, and off a ramp (peak 3.8 m, 1.2 s). */
export const HOP = 9
export const RAIL_HOP = 8
export const RAMP_LAUNCH = 13
export const RAIL_Y = 0.5
// Critically damped lateral motion reaches 91% of a lane in 150 ms.
const CARVE_RATE = 27
const TURN = Math.PI * 2
/** A flip or spin takes 0.4 s, and is only started if there is time to finish it before landing. */
const FLIP_TIME = 0.4
const TRICK_RATE = TURN / FLIP_TIME
const TUCK_TIME = 0.8
/** Landing this far from upright (radians) is clean below CLEAN, a stumble below STUMBLE and a crash beyond. */
export const CLEAN = 0.8
export const STUMBLE = 1.5

const wrap = (a: number) => a - TURN * Math.round(a / TURN)

/** Lane, jump, tuck, grind and trick state of the skier. Pure logic: no meshes. */
export class Skier {
  lane: Lane = 0
  /** metres across the slope, eased towards the lane centre */
  x = 0
  private lateralSpeed = 0
  y = 0
  vy = 0
  state: SkierState = 'ground'
  tuckT = 0
  /** body rotation (radians): pitch for flips, yaw for spins */
  pitch = 0
  yaw = 0
  private pitchTo = 0
  private yawTo = 0
  /** tricks started in the current jump */
  tricks: Trick[] = []

  get tucking() {
    return this.tuckT > 0 && this.state === 'ground'
  }

  /** Lean builds with lateral speed and fades as the skis straighten. */
  get lean() {
    return Math.max(-1, Math.min(1, (this.lateralSpeed * Math.E) / (LANE_WIDTH * CARVE_RATE)))
  }

  /** Seconds until the skier is back on the snow (flat ground assumed). */
  get airLeft() {
    return (this.vy + Math.sqrt(this.vy * this.vy + 2 * GRAVITY * Math.max(0, this.y))) / GRAVITY
  }

  /** Change lane. In the air each lane change also spins the skier a full turn. */
  move(dir: -1 | 1) {
    if (this.state === 'crash') return
    const lane = Math.max(-1, Math.min(1, this.lane + dir)) as Lane
    if (lane === this.lane) return
    this.lane = lane
    if (this.state === 'air' && Math.abs(this.yawTo - this.yaw) < 0.3 && this.airLeft >= FLIP_TIME) {
      this.yawTo += -dir * TURN
      this.tricks.push('spin')
    }
  }

  /** Hop on the ground, jump off a rail, backflip in the air. */
  jump() {
    if (this.state === 'ground') this.launch(HOP)
    else if (this.state === 'grind') this.launch(RAIL_HOP)
    else this.flip('backflip')
  }

  /** Tuck on the ground (small and fast, passes under banners), frontflip in the air. */
  tuck() {
    if (this.state === 'ground') this.tuckT = TUCK_TIME
    else if (this.state === 'air') this.flip('frontflip')
  }

  launch(vy: number) {
    this.state = 'air'
    this.vy = vy
    this.tuckT = 0
    this.tricks = []
    this.pitch = this.yaw = this.pitchTo = this.yawTo = 0
  }

  crash() {
    this.state = 'crash'
  }

  private flip(kind: 'backflip' | 'frontflip') {
    if (Math.abs(this.pitchTo - this.pitch) > 0.3 || this.airLeft < FLIP_TIME) return
    this.pitchTo += kind === 'backflip' ? -TURN : TURN
    this.tricks.push(kind)
  }

  /** `groundY` is the snow (or ramp) height under the skier; `onRail` that a rail is underfoot. */
  update(dt: number, groundY = 0, onRail = false): Landing | undefined {
    // Analytic spring step preserves velocity when the player reverses or queues a turn.
    const target = this.lane * LANE_WIDTH
    const error = this.x - target
    const change = (this.lateralSpeed + CARVE_RATE * error) * dt
    const decay = Math.exp(-CARVE_RATE * dt)
    this.x = target + (error + change) * decay
    this.lateralSpeed = (this.lateralSpeed - CARVE_RATE * change) * decay
    this.tuckT = Math.max(0, this.tuckT - dt)
    if (this.state === 'crash') return
    if (this.state === 'air') {
      this.vy -= GRAVITY * dt
      this.y += this.vy * dt
      const step = TRICK_RATE * dt
      this.pitch += Math.max(-step, Math.min(step, this.pitchTo - this.pitch))
      this.yaw += Math.max(-step, Math.min(step, this.yawTo - this.yaw))
      if (this.vy < 0 && onRail && this.y <= RAIL_Y) return this.land(true)
      if (this.vy < 0 && this.y <= groundY) return this.land(false, groundY)
      return
    }
    // upright again, quickly
    const k = 1 - Math.exp(-dt / 0.06)
    this.pitch -= this.pitch * k
    this.yaw -= this.yaw * k
    if (this.state === 'grind') {
      this.y = RAIL_Y
      if (!onRail) {
        this.state = 'air'
        this.vy = 0
      }
    } else if (onRail) {
      this.state = 'grind'
      this.y = RAIL_Y
    } else this.y = groundY
  }

  private land(rail: boolean, groundY = 0): Landing {
    const dev = Math.max(Math.abs(wrap(this.pitch)), Math.abs(wrap(this.yaw)))
    const landing: Landing = { quality: dev < CLEAN ? 'clean' : dev < STUMBLE ? 'stumble' : 'crash', tricks: this.tricks, rail }
    this.pitch = wrap(this.pitch)
    this.yaw = wrap(this.yaw)
    this.pitchTo = this.yawTo = 0
    this.tricks = []
    this.vy = 0
    this.y = rail ? RAIL_Y : groundY
    this.state = rail ? 'grind' : 'ground'
    return landing
  }
}
