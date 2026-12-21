import { AnimationMixer, Group, Mesh, MathUtils } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { Skier } from './Skier'

const turn = 2 * Math.PI
/** The kit faces +Z. Flight is physics-driven, Pelvis and all child joints are authored animation. */
export class SkierModel {
  readonly root = new Group()
  private mixer: AnimationMixer
  private actions
  private lean = 0
  private side = 1
  private airTime = 0
  private lastLane = 0

  constructor(asset: GLTF) {
    const model = asset.scene
    model.traverse((o) => {
      if (o instanceof Mesh) {
        o.frustumCulled = false
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    this.root.add(model)
    this.mixer = new AnimationMixer(model)
    this.actions = asset.animations.map((clip) => {
      // Keep the source clip intact for the free-orbit preview.
      const rideClip = clip.clone()
      rideClip.tracks = rideClip.tracks.filter((t) => t.name !== 'Flight.position')
      const action = this.mixer.clipAction(rideClip).play()
      action.weight = 0
      action.paused = !clip.name.endsWith('_loop')
      return action
    })
  }

  private pose(name: string, dt: number, time = 0, snap = false, carve = 0) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 29)
    const turnClip = carve < 0 ? 'CarveLeft_loop' : 'CarveRight_loop'
    for (const action of this.actions) {
      const active = action.getClip().name === name
      const weight = active ? 1 - Math.abs(carve) : action.getClip().name === turnClip ? Math.abs(carve) : 0
      action.weight += (weight - action.weight) * k
      if (action.weight < 0.0001) action.weight = 0
      if (active && action.paused) action.time = time
    }
    this.mixer.update(dt)
  }

  preview(dt: number, x: number, z: number) {
    this.root.position.set(x, 0.006, z)
    this.root.rotation.set(0, -0.77, 0)
    this.pose('Glide_loop', dt * 0.47, 0, true)
  }

  ride(sk: Skier, dt: number, time: number, slow: number, crash: number, snap: boolean) {
    if (snap) this.lean = this.lastLane = this.airTime = 0
    if (sk.lane !== this.lastLane) {
      this.side = Math.sign(sk.lane - this.lastLane)
      this.lastLane = sk.lane
    }
    this.lean = MathUtils.damp(this.lean, sk.lean, 18, dt)
    this.airTime = sk.state === 'air' ? this.airTime + dt : 0
    let clip = 'Glide_loop',
      frame = 0
    if (sk.state === 'air') {
      const flight = this.airTime / (this.airTime + sk.airLeft)
      frame = 0.29 + flight * 1.02
      clip = Math.abs(sk.yaw) > 0 ? 'CrossSkis' : 'Jump'
      const phase = (((-sk.pitch / turn) % 1) + 1) % 1
      if (phase > 0.0001 && phase < 0.9999) {
        // Undo the authored smoothstep to keep the rig in sync with physics.
        const u = 0.5 - Math.sin(Math.asin(1 - 2 * phase) / 3)
        frame = 0.288 + 1.024 * (0.02 + 0.96 * u)
        clip = 'Backflip'
      }
    } else if (sk.state === 'grind') clip = this.side > 0 ? 'GrindRight_loop' : 'GrindLeft_loop'
    else if (sk.tucking || sk.state === 'crash') clip = 'Tuck_loop'

    this.pose(clip, dt, frame, snap, clip === 'Glide_loop' ? this.lean : 0)
    const fall = MathUtils.smoothstep(crash, 0, 0.65)
    this.root.position.set(sk.x, sk.y + 0.006 + fall * 0.37, fall * 0.55)
    this.root.rotation.set(
      fall * 1.85 - (sk.y > 0 && sk.state === 'ground' ? 0.18 : 0),
      Math.PI + sk.yaw - this.lean * 0.21,
      fall * 1.36 + (1 - slow) * 0.65 * Math.sin(time * 20),
      'YXZ',
    )
  }
}
