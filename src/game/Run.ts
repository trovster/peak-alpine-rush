export const BASE_SPEED = 14
export const MAX_SPEED = 34
/** m/s gained per metre skied: the cap is reached after 2 km */
const RAMP = 0.01

export function speedAt(distance: number, offset = 0) {
  return Math.min(MAX_SPEED, BASE_SPEED + offset + distance * RAMP)
}

/** Distance skied and the speed that follows from it. */
export class Run {
  distance = 0
  offset = 0

  get speed() {
    return speedAt(this.distance, this.offset)
  }

  update(dt: number) {
    this.distance += this.speed * dt
  }
}

export const MAX_MULTIPLIER = 8
/** seconds a combo survives without a trick or grind */
const COMBO_TIME = 4
export const TRICK_POINTS = { backflip: 400, frontflip: 400, spin: 300 }

/** Points, with a multiplier that grows with clean tricks and falls back when the combo runs out or goes wrong. */
export class Score {
  points = 0
  multiplier = 1
  combo = 0

  /** Points for a trick or a grind, scaled by the multiplier. Returns what was added. */
  add(base: number) {
    const p = Math.round(base * this.multiplier)
    this.points += p
    return p
  }

  /** A clean landing keeps the combo alive and raises the multiplier. */
  bump() {
    this.multiplier = Math.min(MAX_MULTIPLIER, this.multiplier + 1)
    this.keep()
  }

  keep() {
    this.combo = COMBO_TIME
  }

  reset() {
    this.multiplier = 1
    this.combo = 0
  }

  update(dt: number) {
    if (this.combo > 0 && (this.combo -= dt) <= 0) this.reset()
  }
}
