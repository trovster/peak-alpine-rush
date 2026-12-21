export const LANE_WIDTH = 2.4
export type Lane = -1 | 0 | 1

/** Which lane the skier is in and where they are across the slope. Pure logic: no meshes. */
export class Skier {
  lane: Lane = 0
  /** metres across the slope, eased towards the lane centre */
  x = 0

  move(dir: -1 | 1) {
    this.lane = Math.max(-1, Math.min(1, this.lane + dir)) as Lane
  }

  update(dt: number) {
    // time constant 0.05 s: ~95% of a lane change in 150 ms
    this.x += (this.lane * LANE_WIDTH - this.x) * (1 - Math.exp(-dt / 0.05))
  }

  /** -1..1: how far the skier still has to travel, to lean into the turn */
  get lean() {
    return (this.lane * LANE_WIDTH - this.x) / LANE_WIDTH
  }
}
