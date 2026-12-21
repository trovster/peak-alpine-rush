import { PATTERNS, ROW, type Kind } from './Patterns'
import { speedAt } from './Run'
import { LANE_WIDTH, type Lane } from './Skier'

/** First row of the course, metres down the slope. */
export const START = 60
/** Seconds between rows once the skier is fast: ROW metres is too close together from about 27 m/s up. */
const ROW_TIME = 0.3
/** How far ahead of the skier the course is built. */
export const AHEAD = 220
const HARD = new Set(['T', 'P'])
/** metres a thing takes along the slope */
const DEPTH: Record<Kind, number> = { T: 1.6, P: 1, R: 1.4, S: 1.2, F: 0.6, '~': 0.6, '^': 6, '|': ROW, '*': 0.6, B: 0.8, H: 0.8 }

export interface Item {
  id: number
  kind: Kind
  lane: Lane
  x: number
  z: number
  depth: number
  /** collected, shattered or otherwise used up */
  done: boolean
  /** the renderer's handle on this item */
  view?: unknown
}

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Lanes (0..2) the skier can be in after this row, if they were in `reach` before it: one lane change a row, never into a hard obstacle. */
export function nextReach(reach: Set<number>, row: string) {
  const out = new Set<number>()
  for (let l = 0; l < 3; l++) if (!HARD.has(row[l]) && [l - 1, l, l + 1].some((r) => reach.has(r))) out.add(l)
  return out
}

/** The endless course: seeded, built row by row ahead of the skier, always passable by lane changes alone. */
export class Course {
  items: Item[] = []
  /** where every row is, empty ones too */
  rows: number[] = []
  private nextZ = START
  private reach = new Set([0, 1, 2])
  private recent: number[] = []
  private nextId = 0
  private rng: () => number
  readonly seed: number

  constructor(seed = 1) {
    this.seed = seed
    this.rng = mulberry32(seed)
  }

  /** Build the course up to AHEAD metres beyond `z`; `distance` sets how hard it gets. */
  ensure(z: number, distance = z) {
    while (this.nextZ < z + AHEAD) this.chunk(distance)
  }

  /** Forget what is well behind the skier. Returns the removed items so their views can be disposed. */
  prune(z: number) {
    const gone = this.items.filter((i) => i.z < z - 30)
    if (gone.length) this.items = this.items.filter((i) => i.z >= z - 30)
    while (this.rows.length && this.rows[0] < z - 30) this.rows.shift()
    return gone
  }

  private chunk(distance: number) {
    const tier = Math.min(3, Math.floor(distance / 350))
    for (let g = tier < 2 ? 3 : tier < 3 ? 2 : 1 + Math.floor(this.rng() * 2); g > 0; g--) this.add(this.gapRow())
    const order = PATTERNS.map((_, i) => i)
      .filter((i) => PATTERNS[i].tier <= tier && !this.recent.includes(i))
      .sort((a, b) => this.rng() * (1 + PATTERNS[b].tier) - this.rng() * (1 + PATTERNS[a].tier))
    for (const i of order) {
      const rows = this.rng() < 0.5 ? PATTERNS[i].rows : PATTERNS[i].rows.map((r) => [...r].reverse().join(''))
      let reach = this.reach
      for (const r of rows) reach = nextReach(reach, r)
      if (!reach.size) continue
      this.recent = [i, ...this.recent].slice(0, 2)
      for (const r of rows) this.add(r)
      return
    }
  }

  /** An empty row, now and then with a boost or a shield in it. */
  private gapRow() {
    const lane = Math.floor(this.rng() * 3)
    const roll = this.rng()
    const kind = roll < 0.06 ? 'B' : roll < 0.11 ? 'H' : '.'
    return [0, 1, 2].map((l) => (l === lane ? kind : '.')).join('')
  }

  private add(row: string) {
    this.reach = nextReach(this.reach, row)
    const z = this.nextZ
    this.rows.push(z)
    // rows get further apart as the skier speeds up, so there is always time for a lane change
    const gap = Math.max(ROW, speedAt(z) * ROW_TIME)
    this.nextZ += gap
    for (let l = 0; l < 3; l++) {
      if (row[l] === '.') continue
      const kind = row[l] as Kind
      const lane = (l - 1) as Lane
      this.items.push({ id: this.nextId++, kind, lane, x: lane * LANE_WIDTH, z, depth: kind === '|' ? gap : DEPTH[kind], done: false })
    }
  }
}
