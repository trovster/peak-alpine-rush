import {
  Camera, Color3, DynamicTexture, Engine, InstancedMesh, MeshBuilder, ParticleSystem, Scene, StandardMaterial, Texture, UniversalCamera, Vector3,
} from '@babylonjs/core'
import { ROW } from './Patterns'
import { LANE_WIDTH } from './Skier'
import { Sim, type Ev } from './Sim'
import { SkierModel } from './SkierModel'
import { Sound } from './Sound'
import { loadSound, saveRun, saveSound, type Best } from './Storage'
import type { Action, Input } from './Input'
import { PALETTE, makeProps } from '../world/Props'
import { Sky } from '../world/Sky'

export type State = 'title' | 'run' | 'paused' | 'over'

export interface Hud {
  state: State
  /** metres skied */
  distance: number
  /** km/h */
  kmh: number
  /** metres plus tricks, grinds and coins */
  total: number
  multiplier: number
  /** 0..1: how much of the combo timer is left */
  combo: number
  shield: boolean
  boost: boolean
  /** seconds since the crash */
  overT: number
}

export interface Result {
  score: number
  distance: number
  best: Best
  record: boolean
}

const NAME = { spin: '360', backflip: 'Backflip', frontflip: 'Frontflip' }
/** How far ahead scenery is spread before it is recycled behind the skier. */
const SPAN = 260

const c3 = (hex: string) => Color3.FromHexString(hex)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export class Game {
  readonly engine: Engine
  readonly scene: Scene
  readonly sound = new Sound()
  sim: Sim
  state: State = 'title'
  result?: Result
  onHud: (h: Hud) => void = () => {}
  onToast: (text: string) => void = () => {}
  onOver: (r: Result) => void = () => {}

  private model: SkierModel
  private sky: Sky
  private cam: UniversalCamera
  private props: ReturnType<typeof makeProps>
  private groundTex!: DynamicTexture
  private ground
  private scenery: InstancedMesh[] = []
  private powder: ParticleSystem
  private sparks: ParticleSystem
  private sprays: ParticleSystem[] = []
  private t = 0
  private overT = 0
  private blend = 0
  private seed: number
  private lastSpeed = 0
  private portrait = false

  constructor(canvas: HTMLCanvasElement, input: Input, seed = 0) {
    this.seed = seed
    this.engine = new Engine(canvas, true, { adaptToDeviceRatio: false })
    this.scene = new Scene(this.engine)
    const { scene } = this
    this.fit()
    this.sound.setOn(loadSound())

    this.cam = new UniversalCamera('cam', new Vector3(0, 3, -7), scene)
    this.cam.minZ = 0.5
    this.fit()
    this.cam.maxZ = 420
    this.sky = new Sky(scene)
    this.props = makeProps(scene)

    this.ground = MeshBuilder.CreateGround('snow', { width: 140, height: 420 }, scene)
    this.ground.material = this.makeGround()
    this.ground.isPickable = false

    this.model = new SkierModel(scene)
    const dot = this.dotTexture()
    this.powder = this.spray(dot, '#ffffff', '#dfeaf0', 0.1, 0.28)
    this.sparks = this.spray(dot, PALETTE.gold, PALETTE.orange, 0.06, 0.14)
    this.makeScenery()

    this.sim = new Sim(this.nextSeed())
    input.onAction = (a) => this.act(a)
    addEventListener('resize', () => this.fit())
    this.engine.runRenderLoop(() => this.frame(Math.min(this.engine.getDeltaTime() / 1000, 0.05)))
  }

  /** Start (or restart) a run. */
  start() {
    if (this.state === 'run' || this.state === 'paused') return
    this.sound.unlock()
    this.dropViews()
    this.sim = new Sim(this.nextSeed())
    this.model.reset()
    this.result = undefined
    this.overT = 0
    this.state = 'run'
    this.sound.play('click')
  }

  /** Jump the camera straight to where it is going (dev shortcut and tests). */
  snapCamera() {
    this.blend = this.state === 'title' ? 0 : 1
  }

  toTitle() {
    this.dropViews()
    this.sim = new Sim(this.nextSeed())
    this.model.reset()
    this.state = 'title'
  }

  pause(on: boolean) {
    if (on && this.state === 'run') this.state = 'paused'
    else if (!on && this.state === 'paused') this.state = 'run'
  }

  get soundOn() {
    return this.sound.on
  }

  toggleSound() {
    this.sound.unlock()
    this.sound.setOn(!this.sound.on)
    saveSound(this.sound.on)
    return this.sound.on
  }

  act(a: Action) {
    if (this.state === 'title') return a === 'pause' ? undefined : this.start()
    if (this.state === 'over') return this.overT > 1 && a !== 'pause' ? (this.toTitle(), this.start()) : undefined
    if (a === 'pause') return this.pause(this.state === 'run')
    if (this.state === 'paused') return this.pause(false)
    const before = this.sim.skier.state
    this.sim.act(a)
    if (before !== 'air' && this.sim.skier.state === 'air') this.sound.play('jump')
  }

  private nextSeed() {
    return this.seed || 1 + Math.floor(Math.random() * 1e9)
  }

  private fit() {
    this.engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2))
    this.engine.resize()
    // narrow screens keep all three lanes in view by fixing the horizontal field of view instead
    this.portrait = innerHeight > innerWidth
    if (this.cam) this.cam.fovMode = this.portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED
  }

  private frame(dt: number) {
    const { sim } = this
    if (this.state !== 'paused') {
      this.t += dt
      if (this.state !== 'title') sim.update(dt)
      if (this.state === 'over') this.overT += dt
      for (const e of sim.events.splice(0)) this.event(e)
    }
    this.syncItems()
    const z = sim.z
    const sk = sim.skier
    this.model.update(this.state === 'paused' ? 0 : dt, sk, z, this.t, {
      calm: this.state === 'title',
      stumbling: sim.slow < 0.9,
      shield: sim.shield,
      crashed: sim.over,
    })
    this.camera(dt)
    this.sky.update(z, sim.z, this.cam.position)
    this.ground.position.z = z + 150
    this.groundTex.vOffset = z / 40
    this.recycleScenery(z)
    this.effects()
    const speed = this.state === 'run' ? sim.speed : 0
    this.sound.carving(sim.over || this.state === 'paused' ? 0 : speed, sk.state === 'grind' && this.state === 'run')
    this.lastSpeed = speed
    this.onHud({
      state: this.state,
      distance: z,
      kmh: Math.round(speed * 3.6),
      total: sim.total,
      multiplier: sim.score.multiplier,
      combo: sim.score.combo / 4,
      shield: sim.shield,
      boost: sim.boostT > 0,
      overT: this.overT,
    })
    this.scene.render()
  }

  private event(e: Ev) {
    switch (e.t) {
      case 'launch':
        this.sound.play('jump')
        break
      case 'land':
        this.powder.manualEmitCount += 40
        if (e.quality === 'stumble') {
          this.sound.play('stumble')
          this.onToast('Stumble!')
        } else if (e.tricks.length) {
          this.sound.play('trick')
          const mult = this.sim.score.multiplier
          this.onToast(`${e.tricks.map((t) => NAME[t]).join(' + ')} +${e.points}${mult > 2 ? ` ×${mult - 1}` : ''}`)
        } else this.sound.play('land')
        break
      case 'crash':
        this.sound.play('crash')
        this.powder.manualEmitCount += 120
        this.finish()
        break
      case 'coin':
      case 'boost':
      case 'shield':
      case 'shieldBreak':
        this.sound.play(e.t)
        break
    }
  }

  private finish() {
    this.state = 'over'
    this.overT = 0
    const { best, record } = saveRun(this.sim.total, Math.floor(this.sim.z))
    this.result = { score: this.sim.total, distance: Math.floor(this.sim.z), best, record }
    this.onOver(this.result)
  }

  /** Spawn views for new items, hide used ones and drop those left behind. */
  private syncItems() {
    const { course } = this.sim
    for (const i of course.items) {
      if (!i.view) {
        const v = this.props.spawn(i.kind, i.x, i.z)
        if (i.kind === '|') v.scaling.z = i.depth / ROW // rails are as long as the rows are far apart
        i.view = v
      }
      ;(i.view as InstancedMesh).setEnabled(!i.done)
    }
    for (const i of course.prune(this.sim.z)) (i.view as InstancedMesh | undefined)?.dispose()
  }

  private dropViews() {
    for (const i of this.sim.course.items) (i.view as InstancedMesh | undefined)?.dispose()
    this.sim.course.items = []
  }

  private camera(dt: number) {
    const { sim, cam } = this
    const s = sim.skier
    const target = this.state === 'title' ? 0 : 1
    this.blend += (target - this.blend) * (1 - Math.exp(-dt / 0.45))
    const e = this.blend * this.blend * (3 - 2 * this.blend)
    const z = sim.z
    // title: a three-quarter view from the front; run: behind and above
    const from = new Vector3(2.6, 1.4, z + 7.5)
    // landscape: the skier stands to the right, with the title text on the left
    const aim = new Vector3(this.portrait ? -0.1 : 2.3, 1.5, z)
    // portrait screens are tall, so sit higher and look more steeply down the slope
    const chase = new Vector3(s.x * 0.55, (this.portrait ? 4.2 : 3.3) + s.y * 0.35, z - (this.portrait ? 7.6 : 6.8))
    const look = new Vector3(s.x * 0.75, (this.portrait ? 0.8 : 1.2) + s.y * 0.45, z + (this.portrait ? 7 : 9))
    cam.position = Vector3.Lerp(from, chase, e)
    cam.setTarget(Vector3.Lerp(aim, look, e))
    const boost = (this.lastSpeed / 34) * 0.12
    cam.fov = this.portrait ? lerp(0.5, 0.88 + boost, e) : lerp(0.8, 0.95 + boost, e)
  }

  private effects() {
    const { sim, model } = this
    const s = sim.skier
    const tail = model.tail.getAbsolutePosition()
    ;(this.powder.emitter as Vector3).copyFrom(tail)
    ;(this.sparks.emitter as Vector3).copyFrom(tail)
    const moving = this.state === 'run' && !sim.over
    for (const ps of this.sprays) this.aim(ps, sim.speed)
    this.powder.emitRate = moving && s.state === 'ground' ? 70 + sim.speed * 5 : 0
    this.sparks.emitRate = moving && (s.state === 'grind' || sim.boostT > 0) ? 160 : 0
    this.sparks.color1 = c3(s.state === 'grind' ? PALETTE.gold : PALETTE.orange).toColor4(1)
  }

  private spray(tex: Texture, c1: string, c2: string, size0: number, size1: number) {
    const ps = new ParticleSystem('spray', 600, this.scene)
    ps.particleTexture = tex
    ps.emitter = new Vector3()
    ps.minEmitBox = new Vector3(-0.3, 0, 0)
    ps.maxEmitBox = new Vector3(0.3, 0, 0)
    ps.gravity = new Vector3(0, -9, 0)
    ps.minEmitPower = ps.maxEmitPower = 1
    ps.minLifeTime = 0.25
    ps.maxLifeTime = 0.55
    ps.minSize = size0
    ps.maxSize = size1
    ps.color1 = c3(c1).toColor4(0.7)
    ps.color2 = c3(c2).toColor4(0.6)
    ps.colorDead = c3(c2).toColor4(0)
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD
    ps.emitRate = 0
    this.sprays.push(ps)
    this.aim(ps, 0)
    ps.start()
    return ps
  }

  /** Spray flies sideways and up, and forward at about the skier's speed, so the camera behind never flies through it. */
  private aim(ps: ParticleSystem, speed: number) {
    ps.direction1.set(-2.5, 1.2, speed * 0.5)
    ps.direction2.set(2.5, 2.8, speed * 0.8)
  }

  private dotTexture() {
    const t = new DynamicTexture('dot', 32, this.scene)
    const g = t.getContext()
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(1, '#fff0')
    g.fillStyle = grad
    g.fillRect(0, 0, 32, 32)
    t.hasAlpha = true
    t.update()
    return t
  }

  private makeGround() {
    // 2048 px across the 140 m strip (~7 cm a pixel); one tile is 40 m of slope
    const W = 2048
    const H = 256
    const tex = new DynamicTexture('snow', { width: W, height: H }, this.scene, true)
    const g = tex.getContext()
    g.fillStyle = '#EBF2F3' // pale ice: a cooler white than the cream sky, so the horizon shows
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#c3d3db'
    for (const edge of [-1.5, -0.5, 0.5, 1.5]) g.fillRect(((edge * LANE_WIDTH + 70) / 140) * W - 2, 0, 4, H * 0.5) // lane dashes
    tex.update()
    tex.vScale = 420 / 40
    tex.wrapU = Texture.CLAMP_ADDRESSMODE
    tex.wrapV = Texture.WRAP_ADDRESSMODE
    const m = new StandardMaterial('snow', this.scene)
    m.diffuseTexture = tex
    m.specularColor = Color3.Black()
    this.groundTex = tex
    return m
  }

  private makeScenery() {
    for (let i = 0; i < 90; i++) {
      const t = this.props.masters.T.createInstance(`pine${i}`)
      this.place(t, Math.random() * SPAN - 20)
      this.scenery.push(t)
    }
  }

  private place(t: InstancedMesh, z: number) {
    const side = Math.random() < 0.5 ? -1 : 1
    t.position.set(side * (LANE_WIDTH * 1.5 + 3.5 + Math.random() * 42), 0, z)
    const s = 0.8 + Math.random() * 0.9
    t.scaling.set(s, s * (0.9 + Math.random() * 0.4), s)
    t.rotation.y = Math.random() * 6
  }

  private recycleScenery(z: number) {
    for (const t of this.scenery) {
      if (t.position.z < z - 20) this.place(t, t.position.z + SPAN)
      // the title camera is close to the skier: keep the trees nearby out of its way
      t.setEnabled(this.state !== 'title' || Math.abs(t.position.z - z) > 24)
    }
    // pickups turn and bob
    for (const i of this.sim.course.items) {
      if (i.kind !== '*' && i.kind !== 'B' && i.kind !== 'H') continue
      const v = i.view as InstancedMesh | undefined
      if (v && Math.abs(i.z - z) < 90) {
        v.rotation.y = this.t * 2.2 + i.z
        v.position.y = Math.sin(this.t * 3 + i.z) * 0.08
      }
    }
  }
}

