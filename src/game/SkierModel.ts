import { Color3, Mesh, MeshBuilder, Scene, StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core'
import { merge, paint, PALETTE, vertexColourMaterial } from '../world/Props'
import type { Skier } from './Skier'

/** Joint angles (radians). Forward swings are negative about x, which is how the joints below are hung. */
export interface Pose {
  /** thigh swung forward */
  hip: number
  /** shin folded back */
  knee: number
  /** body leaning forward at the hips */
  torso: number
  /** arms swung forward */
  shoulder: number
  /** forearms folded up */
  elbow: number
  /** arms held out sideways */
  spread: number
}

export const POSES = {
  stand: { hip: 0.04, knee: 0.08, torso: 0.04, shoulder: 0.1, elbow: 0.25, spread: 0.12 },
  carve: { hip: 0.4, knee: 0.8, torso: 0.4, shoulder: 0.55, elbow: 0.8, spread: 0.3 },
  tuck: { hip: 1.05, knee: 2, torso: 1.2, shoulder: 1, elbow: 1.6, spread: 0.05 },
  air: { hip: 0.45, knee: 0.9, torso: 0.2, shoulder: 0.15, elbow: 0.3, spread: 1.1 },
  grind: { hip: 0.5, knee: 0.9, torso: 0.3, shoulder: 0.2, elbow: 0.4, spread: 0.95 },
  crash: { hip: 0.9, knee: 0.3, torso: -0.2, shoulder: 0, elbow: 0.1, spread: 1.5 },
} satisfies Record<string, Pose>
export type PoseName = keyof typeof POSES

const THIGH = 0.46
const SHIN = 0.44
const BOOT = 0.1
const SKI_Y = 0.04

const TINT = { skin: '#e0a98a', trousers: '#022f34', boot: '#1d2a30', pole: '#8fa3ab', ski: PALETTE.vermilion }

/** Height of the hips above the snow for a pose: both legs reach the ground. */
export function hipHeight(p: Pose) {
  return THIGH * Math.cos(p.hip) + SHIN * Math.cos(p.hip - p.knee) + BOOT + SKI_Y
}

/**
 * A low-poly skier made of jointed rigid parts (about 15 meshes sharing one material), posed by code.
 * `root` sits on the snow; the body spins and flips about the hips.
 */
export class SkierModel {
  readonly root: TransformNode
  /** where the powder spray comes from: behind the skis */
  readonly tail: TransformNode
  readonly shield: Mesh
  private steer: TransformNode
  private spin: TransformNode
  private torso: TransformNode
  private hips: TransformNode[] = []
  private knees: TransformNode[] = []
  private feet: TransformNode[] = []
  private shoulders: TransformNode[] = []
  private elbows: TransformNode[] = []
  private skis: Mesh[] = []
  private skiRest: { pos: Vector3; rot: Vector3 }[] = []
  private skiVel: Vector3[] = []
  private pose: Pose = { ...POSES.stand }
  private grindYaw = 0
  private crashT = 0
  private flung = false

  constructor(scene: Scene) {
    const mat = vertexColourMaterial(scene, 'skier')
    const node = (name: string, parent: TransformNode, x = 0, y = 0, z = 0) => {
      const n = new TransformNode(name, scene)
      n.parent = parent
      n.position.set(x, y, z)
      return n
    }
    const part = (m: Mesh, parent: TransformNode, x = 0, y = 0, z = 0) => {
      m.material = mat
      m.parent = parent
      m.position.set(x, y, z)
      return m
    }
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => {
      const b = MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, scene)
      b.position.set(x, y, z)
      return paint(b, hex)
    }
    const ball = (d: number, x: number, y: number, z: number, hex: string, sx = 1, sy = 1, sz = 1) => {
      const s = MeshBuilder.CreateSphere('s', { diameter: d, segments: 6 }, scene)
      s.position.set(x, y, z)
      s.scaling.set(sx, sy, sz)
      return paint(s, hex)
    }

    this.root = new TransformNode('skier', scene)
    this.steer = node('steer', this.root)
    this.spin = node('spin', this.steer)
    this.tail = node('tail', this.root, 0, 0.1, -0.9)
    this.torso = node('torso', this.spin)

    // torso: jacket with the three brand stripes, a backpack
    part(merge([
      box(0.42, 0.56, 0.27, 0, 0.28, 0, PALETTE.teal),
      box(0.44, 0.07, 0.29, 0, 0.2, 0, PALETTE.gold),
      box(0.44, 0.07, 0.29, 0, 0.27, 0, PALETTE.orange),
      box(0.44, 0.07, 0.29, 0, 0.34, 0, PALETTE.vermilion),
      box(0.3, 0.4, 0.14, 0, 0.3, -0.2, PALETTE.vermilion),
      box(0.42, 0.12, 0.27, 0, -0.02, 0, TINT.trousers),
    ], 'torso'), this.torso)

    // head: face, helmet, goggles
    const head = node('head', this.torso, 0, 0.62)
    part(merge([
      ball(0.27, 0, 0.12, 0.02, TINT.skin),
      ball(0.35, 0, 0.17, -0.02, PALETTE.orange, 1, 0.95, 1.05),
      box(0.3, 0.11, 0.1, 0, 0.14, 0.15, PALETTE.teal),
      box(0.24, 0.07, 0.04, 0, 0.14, 0.2, PALETTE.gold),
      box(0.34, 0.04, 0.3, 0, 0.14, 0, PALETTE.cream),
    ], 'head'), head)

    for (const side of [-1, 1]) {
      // legs: thigh, shin and boot; the foot node cancels the leg angles so the ski stays flat
      const hip = node('hip', this.spin, side * 0.13, 0, 0)
      part(box(0.2, THIGH, 0.22, 0, -THIGH / 2, 0, TINT.trousers), hip)
      const knee = node('knee', hip, 0, -THIGH, 0)
      part(merge([box(0.18, SHIN, 0.2, 0, -SHIN / 2, 0, TINT.trousers), box(0.2, BOOT, 0.3, 0, -SHIN - BOOT / 2 + 0.02, 0.04, TINT.boot)], 'shin'), knee)
      const foot = node('foot', knee, 0, -SHIN - BOOT, 0)
      const ski = part(merge([box(0.11, 0.04, 1.7, 0, 0, 0.15, TINT.ski), box(0.12, 0.05, 0.3, 0, 0.03, 0, TINT.boot)], 'ski'), foot, 0, -0.02)
      this.hips.push(hip)
      this.knees.push(knee)
      this.feet.push(foot)
      this.skis.push(ski)
      this.skiRest.push({ pos: ski.position.clone(), rot: ski.rotation.clone() })

      // arms: upper arm, forearm, glove and pole
      const shoulder = node('shoulder', this.torso, side * 0.27, 0.5)
      part(box(0.12, 0.34, 0.12, 0, -0.17, 0, PALETTE.teal), shoulder)
      const elbow = node('elbow', shoulder, 0, -0.34, 0)
      part(merge([box(0.1, 0.32, 0.1, 0, -0.16, 0, PALETTE.teal), box(0.12, 0.11, 0.12, 0, -0.36, 0, TINT.boot)], 'forearm'), elbow)
      const hand = node('hand', elbow, 0, -0.36, 0.02)
      hand.rotation.x = 0.55
      const basket = MeshBuilder.CreateCylinder('basket', { diameter: 0.2, height: 0.02, tessellation: 6 }, scene)
      basket.position.y = -0.95
      part(merge([box(0.025, 1.2, 0.025, 0, -0.5, 0, TINT.pole), paint(basket, PALETTE.gold)], 'pole'), hand)
      this.shoulders.push(shoulder)
      this.elbows.push(elbow)
    }

    // a shield bubble (see Sim.shield)
    this.shield = MeshBuilder.CreateSphere('bubble', { diameter: 2.4, segments: 12 }, scene)
    const sm = new StandardMaterial('bubble', scene)
    sm.diffuseColor = Color3.FromHexString(PALETTE.cream)
    sm.emissiveColor = Color3.FromHexString(PALETTE.teal).scale(0.5)
    sm.alpha = 0.28
    sm.specularColor = Color3.White()
    this.shield.material = sm
    this.shield.parent = this.root
    this.shield.position.y = 1
    this.shield.isPickable = false
    this.shield.setEnabled(false)
  }

  /** Put the skier back on its feet and its skis back on (a new run, or the title screen). */
  reset() {
    this.crashT = 0
    if (this.flung)
      this.skis.forEach((s, i) => {
        s.parent = this.feet[i]
        s.position.copyFrom(this.skiRest[i].pos)
        s.rotation.copyFrom(this.skiRest[i].rot)
      })
    this.flung = false
    this.spin.rotation.set(0, 0, 0)
    this.root.rotation.set(0, 0, 0)
  }

  /** Pose the skier for this frame. `t` is seconds of game time, `calm` the title-screen standing pose. */
  update(dt: number, s: Skier, z: number, t: number, opts: { calm: boolean; stumbling: boolean; shield: boolean; crashed: boolean }) {
    const crashed = opts.crashed || s.state === 'crash'
    const name: PoseName = crashed ? 'crash' : opts.calm ? 'stand' : s.state === 'air' ? (Math.abs(s.pitch) > 0.6 ? 'tuck' : 'air') : s.state === 'grind' ? 'grind' : s.tucking ? 'tuck' : 'carve'
    const target = POSES[name]
    const k = 1 - Math.exp(-dt / 0.07)
    const p = this.pose
    for (const key of Object.keys(target) as (keyof Pose)[]) p[key] += (target[key] - p[key]) * k

    const wind = opts.stumbling && !crashed && s.state === 'ground' ? Math.sin(t * 18) * 1.5 : 0
    const sway = opts.calm ? Math.sin(t * 1.3) * 0.03 : 0
    this.hips.forEach((h, i) => {
      h.rotation.x = -p.hip
      this.knees[i].rotation.x = p.knee
      this.feet[i].rotation.x = p.hip - p.knee
    })
    this.torso.rotation.x = p.torso + sway
    this.shoulders.forEach((sh, i) => {
      const side = i === 0 ? -1 : 1
      sh.rotation.x = -p.shoulder + wind * (side as number)
      sh.rotation.z = side * p.spread
      this.elbows[i].rotation.x = -p.elbow
    })

    // sideways on the rail
    this.grindYaw += ((s.state === 'grind' ? Math.PI / 2 : 0) - this.grindYaw) * (1 - Math.exp(-dt / 0.08))
    this.root.position.set(s.x, 0, z)
    this.spin.position.y = hipHeight(p)
    this.steer.position.y = s.y
    this.steer.rotation.z = -s.lean * 0.35
    this.steer.rotation.y = -s.lean * 0.25 + this.grindYaw
    this.spin.rotation.x = s.pitch
    this.spin.rotation.y = s.yaw
    this.shield.setEnabled(opts.shield)

    if (crashed) this.tumble(dt)
  }

  /** Tumble and slide to a stop, skis flung clear. */
  private tumble(dt: number) {
    if (!this.flung) {
      this.flung = true
      this.skiVel = this.skis.map((ski, i) => {
        ski.setParent(null)
        return new Vector3(i ? 3 : -3, 5, 6 + Math.random() * 3)
      })
    }
    this.crashT += dt
    const slide = 12 * Math.exp(-this.crashT * 2.2)
    this.root.position.z += slide * dt
    this.spin.rotation.x += 7 * Math.exp(-this.crashT * 1.4) * dt
    this.steer.position.y = Math.max(0, Math.sin(Math.min(this.crashT, 0.9) * 3.5)) * 0.9
    this.skis.forEach((ski, i) => {
      const v = this.skiVel[i]
      if (ski.position.y <= 0.05 && v.y <= 0) return v.setAll(0)
      v.y -= 22 * dt
      ski.position.addInPlace(v.scale(dt))
      ski.rotation.x += 6 * dt
      ski.position.y = Math.max(0.05, ski.position.y)
    })
  }
}
