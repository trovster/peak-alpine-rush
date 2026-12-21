export const BASE_SPEED = 14
export const MAX_SPEED = 34
/** m/s gained per metre skied: the cap is reached after 2 km */
const RAMP = 0.01

export function speedAt(distance: number) {
  return Math.min(MAX_SPEED, BASE_SPEED + distance * RAMP)
}

/** Distance skied and the speed that follows from it. */
export class Run {
  distance = 0

  get speed() {
    return speedAt(this.distance)
  }

  update(dt: number) {
    this.distance += this.speed * dt
  }
}
