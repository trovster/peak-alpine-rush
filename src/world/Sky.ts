import { Color3, DirectionalLight, DynamicTexture, HemisphericLight, Mesh, MeshBuilder, ParticleSystem, Scene, StandardMaterial, Texture, TransformNode, Vector3 } from '@babylonjs/core'
import { merge, paint, PALETTE, vertexColourMaterial } from './Props'

/** The day runs from clear morning through the brand stripes to dusk as the distance grows. */
const STAGES = [
  { at: 0, sky: '#FFF5E0', light: '#FFFFFF', sunY: 105 },
  { at: 800, sky: '#FFE6A3', light: '#FFF3D2', sunY: 85 },
  { at: 1800, sky: '#FFC48B', light: '#FFE2C4', sunY: 60 },
  { at: 3000, sky: '#F7A58C', light: '#FFCDBF', sunY: 38 },
  { at: 4500, sky: '#D9A0A6', light: '#F0C4CF', sunY: 22 },
]

const col = (hex: string) => Color3.FromHexString(hex)
const PEAKS = [[-110, 95, 110], [-30, 135, 150], [60, 110, 125], [140, 88, 100], [-190, 75, 110], [215, 80, 110]] as const

/** Everything behind and above the slope: sky colour, sun, mountains, light, falling snow. Follows the skier. */
export class Sky {
  private sun: Mesh
  private peaks: TransformNode
  private hemi: HemisphericLight
  private dir: DirectionalLight
  private snowAt = new Vector3()
  private scene: Scene

  constructor(scene: Scene) {
    this.scene = scene
    scene.fogMode = Scene.FOGMODE_EXP2
    scene.fogDensity = 0.007

    this.hemi = new HemisphericLight('sky', new Vector3(0.2, 1, -0.3), scene)
    this.hemi.groundColor = col('#9fb6c4') // cool shade on the underside of every face
    this.hemi.intensity = 0.95
    this.dir = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene)
    this.dir.intensity = 0.5

    this.sun = MeshBuilder.CreateDisc('sun', { radius: 26, tessellation: 40 }, scene)
    const sm = new StandardMaterial('sun', scene)
    sm.emissiveColor = col(PALETTE.vermilion)
    sm.disableLighting = true
    sm.fogEnabled = false
    this.sun.material = sm
    this.sun.applyFog = false

    // mountains: teal bodies with cream snow caps, merged into one mesh
    const parts: Mesh[] = []
    for (const [x, h, w] of PEAKS) {
      const body = MeshBuilder.CreateCylinder('peak', { diameterTop: 0, diameterBottom: w, height: h, tessellation: 5 }, scene)
      body.position.set(x, h / 2 - 2, 0)
      body.rotation.y = x
      const cap = MeshBuilder.CreateCylinder('cap', { diameterTop: 0, diameterBottom: w * 0.39, height: h * 0.37, tessellation: 5 }, scene)
      cap.position.set(x, h * 0.815 - 2, 0)
      cap.rotation.y = x
      parts.push(paint(body, PALETTE.teal), paint(cap, '#dbe8ee'))
    }
    const peaks = merge(parts, 'peaks')
    peaks.material = vertexColourMaterial(scene, 'peaks')
    peaks.applyFog = false
    peaks.isPickable = false
    this.peaks = new TransformNode('peaksRoot', scene)
    peaks.parent = this.peaks

    // snowfall: a box of flakes ahead of the camera
    const dot = new DynamicTexture('flake', 32, scene)
    const g = dot.getContext()
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(1, '#fff0')
    g.fillStyle = grad
    g.fillRect(0, 0, 32, 32)
    dot.hasAlpha = true
    dot.update()
    const ps = new ParticleSystem('snowfall', 1800, scene)
    ps.particleTexture = dot as unknown as Texture
    ps.emitter = this.snowAt
    ps.minEmitBox = new Vector3(-26, 0, -30)
    ps.maxEmitBox = new Vector3(26, 0, 30)
    ps.direction1 = new Vector3(-0.4, -1, 0.1)
    ps.direction2 = new Vector3(0.4, -1, 0.3)
    ps.minEmitPower = 2.5
    ps.maxEmitPower = 4.5
    ps.minLifeTime = 3
    ps.maxLifeTime = 4.2
    ps.minSize = 0.05
    ps.maxSize = 0.12
    ps.emitRate = 420
    ps.color1 = col('#ffffff').toColor4(0.9)
    ps.color2 = col('#e6f1f5').toColor4(0.8)
    ps.colorDead = col('#ffffff').toColor4(0)
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD
    ps.start()
  }

  /** Move with the skier at `z` and colour the day for how far they have come. */
  update(z: number, distance: number, camera: Vector3) {
    let i = STAGES.findIndex((s) => s.at > distance)
    if (i < 0) i = STAGES.length
    const a = STAGES[Math.max(0, i - 1)]
    const b = STAGES[Math.min(STAGES.length - 1, i)]
    const t = a === b ? 0 : (distance - a.at) / (b.at - a.at)
    const sky = Color3.Lerp(col(a.sky), col(b.sky), t)
    this.scene.clearColor = sky.toColor4()
    this.scene.fogColor = sky
    this.hemi.diffuse = Color3.Lerp(col(a.light), col(b.light), t)
    this.dir.diffuse = this.hemi.diffuse
    this.peaks.position.set(0, 0, z + 330)
    this.sun.position.set(100, a.sunY + (b.sunY - a.sunY) * t, z + 345)
    this.snowAt.set(camera.x, camera.y + 9, camera.z + 42)
  }
}
