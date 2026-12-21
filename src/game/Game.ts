import {
  Color3, DirectionalLight, DynamicTexture, Engine, HemisphericLight, Mesh, MeshBuilder, Scene, StandardMaterial, Texture, TransformNode, UniversalCamera, Vector3,
} from '@babylonjs/core'
import { Run } from './Run'
import { LANE_WIDTH, Skier } from './Skier'
import type { Action, Input } from './Input'

/** Brand palette (brand/peak-alpine-rush-palette.svg). */
export const PALETTE = {
  gold: '#FDBF04',
  orange: '#F86909',
  vermilion: '#EE371B',
  teal: '#03474E',
  cream: '#FFF5E0',
}

export type State = 'title' | 'run' | 'paused'

export interface Hud {
  state: State
  distance: number
  speed: number
}

const c3 = (hex: string) => Color3.FromHexString(hex)
const TITLE_SPEED = 6
/** How far ahead scenery is spread before it is recycled behind the skier. */
const SPAN = 240

export class Game {
  readonly engine: Engine
  readonly scene: Scene
  readonly skier = new Skier()
  run = new Run()
  state: State = 'title'
  onHud: (h: Hud) => void = () => {}

  private model: TransformNode
  private ground: StandardMaterial
  private groundTex!: DynamicTexture
  private trees: Mesh[] = []
  private speed = TITLE_SPEED

  constructor(canvas: HTMLCanvasElement, input: Input) {
    this.engine = new Engine(canvas, true, { adaptToDeviceRatio: true })
    this.scene = new Scene(this.engine)
    const { scene } = this
    scene.clearColor = c3(PALETTE.cream).toColor4()
    scene.fogMode = Scene.FOGMODE_EXP2
    scene.fogColor = c3(PALETTE.cream)
    scene.fogDensity = 0.009

    const sky = new HemisphericLight('sky', new Vector3(0.2, 1, -0.3), scene)
    sky.diffuse = c3('#FFFFFF')
    sky.groundColor = c3('#9fb6c4') // cool teal-ish shade on the underside of every face
    sky.intensity = 0.95
    const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene)
    sun.intensity = 0.5

    const cam = new UniversalCamera('cam', new Vector3(0, 3.6, -7), scene)
    cam.setTarget(new Vector3(0, 1.2, 10))
    cam.fov = 0.95
    cam.minZ = 0.5
    cam.maxZ = 400

    // snow: one wide strip with lane lines, scrolled to give speed
    this.ground = this.makeGround()
    const plane = MeshBuilder.CreateGround('snow', { width: 120, height: 400 }, scene)
    plane.position.z = 150
    plane.material = this.ground

    this.makeMountains()
    this.makeTrees()
    this.model = this.makeSkier()

    input.onAction = (a) => this.act(a)
    addEventListener('resize', () => this.engine.resize())
    this.engine.runRenderLoop(() => this.frame(Math.min(this.engine.getDeltaTime() / 1000, 0.05)))
  }

  /** Start (or restart) a run from the title screen. */
  start() {
    this.run = new Run()
    this.state = 'run'
  }

  toTitle() {
    this.state = 'title'
  }

  pause(on = this.state === 'run') {
    if (on && this.state === 'run') this.state = 'paused'
    else if (!on && this.state === 'paused') this.state = 'run'
  }

  act(a: Action) {
    if (a === 'pause') this.pause(this.state === 'run')
    else if (this.state === 'paused') this.pause(false)
    else if (this.state === 'run' && (a === 'left' || a === 'right')) this.skier.move(a === 'left' ? -1 : 1)
  }

  private frame(dt: number) {
    if (this.state !== 'paused') {
      if (this.state === 'run') this.run.update(dt)
      // ease towards the target so starting and slowing never snap
      this.speed += ((this.state === 'run' ? this.run.speed : TITLE_SPEED) - this.speed) * (1 - Math.exp(-dt / 0.4))
      this.skier.update(dt)
      this.scroll(dt)
    }
    this.model.position.x = this.skier.x
    this.model.rotation.z = -this.skier.lean * 0.35
    this.model.rotation.y = -this.skier.lean * 0.25
    this.onHud({ state: this.state, distance: this.run.distance, speed: this.speed })
    this.scene.render()
  }

  /** The skier stays put; the slope and its scenery run towards the camera. */
  private scroll(dt: number) {
    const dz = this.speed * dt
    this.groundTex.vOffset += dz / 40 // one tile is 40 m
    for (const t of this.trees) {
      t.position.z -= dz
      if (t.position.z < -12) Object.assign(t.position, { x: this.treeX(), z: t.position.z + SPAN })
    }
  }

  private treeX() {
    return (Math.random() < 0.5 ? -1 : 1) * (LANE_WIDTH * 2 + 3 + Math.random() * 40)
  }

  private makeGround() {
    // 2048 px across the 120 m strip (~6 cm a pixel); one tile is 40 m of slope
    const W = 2048
    const H = 256
    const tex = new DynamicTexture('snow', { width: W, height: H }, this.scene, true)
    const g = tex.getContext()
    g.fillStyle = PALETTE.cream
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#c3d3da'
    for (const edge of [-1.5, -0.5, 0.5, 1.5]) g.fillRect(((edge * LANE_WIDTH + 60) / 120) * W - 3, 0, 6, H * 0.55) // lane dashes
    tex.update()
    tex.vScale = 400 / 40
    tex.wrapU = Texture.CLAMP_ADDRESSMODE
    tex.wrapV = Texture.WRAP_ADDRESSMODE
    const m = new StandardMaterial('snow', this.scene)
    m.diffuseTexture = tex
    m.specularColor = Color3.Black()
    this.groundTex = tex
    return m
  }

  private makeMountains() {
    const m = new StandardMaterial('peak', this.scene)
    m.diffuseColor = c3(PALETTE.teal)
    m.specularColor = Color3.Black()
    for (const [x, h, w] of [[-90, 70, 90], [-20, 95, 110], [60, 80, 100], [130, 60, 80]] as const) {
      const p = MeshBuilder.CreateCylinder('peak', { diameterTop: 0, diameterBottom: w, height: h, tessellation: 5 }, this.scene)
      p.position.set(x, h / 2 - 2, 330)
      p.material = m
      p.convertToFlatShadedMesh()
      p.applyFog = false
    }
  }

  private makeTrees() {
    const mat = new StandardMaterial('tree', this.scene)
    mat.diffuseColor = c3(PALETTE.teal)
    mat.specularColor = Color3.Black()
    const master = MeshBuilder.CreateCylinder('tree', { diameterTop: 0, diameterBottom: 3, height: 6, tessellation: 6 }, this.scene)
    master.material = mat
    master.convertToFlatShadedMesh()
    master.setEnabled(false)
    for (let i = 0; i < 70; i++) {
      const t = master.createInstance(`tree${i}`) as unknown as Mesh
      t.position.set(this.treeX(), 3, -12 + Math.random() * SPAN)
      t.scaling.setAll(0.8 + Math.random() * 0.7)
      this.trees.push(t)
    }
  }

  /** Placeholder skier: replaced by the articulated rig in src/game/SkierModel.ts (milestone 3). */
  private makeSkier() {
    const root = new TransformNode('skier', this.scene)
    const part = (name: string, hex: string, mesh: Mesh, x: number, y: number, z = 0) => {
      const m = new StandardMaterial(name, this.scene)
      m.diffuseColor = c3(hex)
      m.specularColor = Color3.Black()
      mesh.material = m
      mesh.parent = root
      mesh.position.set(x, y, z)
    }
    part('legs', PALETTE.teal, MeshBuilder.CreateBox('legs', { width: 0.5, height: 0.8, depth: 0.3 }, this.scene), 0, 0.5)
    part('jacket', PALETTE.orange, MeshBuilder.CreateBox('jacket', { width: 0.6, height: 0.7, depth: 0.35 }, this.scene), 0, 1.2)
    part('stripe', PALETTE.gold, MeshBuilder.CreateBox('stripe', { width: 0.62, height: 0.12, depth: 0.37 }, this.scene), 0, 1.25)
    part('head', PALETTE.vermilion, MeshBuilder.CreateSphere('head', { diameter: 0.38, segments: 6 }, this.scene), 0, 1.75)
    for (const x of [-0.18, 0.18]) part('ski', PALETTE.teal, MeshBuilder.CreateBox('ski', { width: 0.12, height: 0.05, depth: 1.8 }, this.scene), x, 0.05, 0.3)
    return root
  }
}
