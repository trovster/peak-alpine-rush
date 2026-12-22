import {
  AnimationMixer,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  ShadowMaterial,
  SkeletonHelper,
  type WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Assets } from './Props'

export const motions = [
  ['Glide', 'Glide_loop'],
  ['Carve left', 'CarveLeft_loop'],
  ['Carve right', 'CarveRight_loop'],
  ['Tuck', 'Tuck_loop'],
  ['Jump', 'Jump'],
  ['Cross skis', 'CrossSkis'],
  ['Grind left', 'GrindLeft_loop'],
  ['Grind right', 'GrindRight_loop'],
  ['Backflip', 'Backflip'],
] as const

/** A separate rig lets the viewer play the kit's original flight arcs and show the skeleton
 * without changing the running game's pose, materials or camera. */
export class SkierPreview {
  private scene = new Scene()
  private camera = new PerspectiveCamera(29, 1, 0.02, 80)
  private orbit: OrbitControls
  private mixer: AnimationMixer
  private clips
  private rail: Mesh
  private floor: Mesh
  private rig: SkeletonHelper
  private materials: MeshStandardMaterial[] = []
  private stage: HTMLElement
  private width = 0
  private height = 0
  index = 0

  constructor(assets: Assets, stage: HTMLElement) {
    this.stage = stage
    this.orbit = new OrbitControls(this.camera, stage)
    this.orbit.minDistance = 1.25
    this.orbit.maxDistance = 16
    this.orbit.maxPolarAngle = Math.PI * 0.53
    this.orbit.autoRotateSpeed = 2.6
    const model = clone(assets.skier.scene)
    model.traverse((node) => {
      if (node instanceof Mesh) {
        node.material = node.material.clone()
        this.materials.push(node.material)
      }
    })
    this.rig = new SkeletonHelper(model)
    this.rig.visible = false
    this.rig.renderOrder = 10
    Object.assign(this.rig.material, { depthTest: false, transparent: true })
    this.mixer = new AnimationMixer(model)
    this.clips = motions.map(([, name]) => this.mixer.clipAction(assets.skier.animations.find((c) => c.name === name)!))
    this.rail = assets.models.rail.clone()
    this.rail.scale.set(0.65, 1, 0.43)
    this.rail.position.y = -0.5
    this.rail.castShadow = true
    this.floor = new Mesh(assets.models.piste.geometry, new ShadowMaterial({ color: 0x16465b, opacity: 0.21 }))
    this.floor.receiveShadow = true
    const key = new DirectionalLight(0xfff3dc, 2.15)
    key.position.set(-3, 6, 3)
    key.castShadow = true
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2, near: 0.1, far: 16 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.normalBias = 0.005
    key.shadow.bias = -0.0002
    const rim = new DirectionalLight(0xccefff, 2)
    rim.position.set(3, 2, -3)
    this.scene.add(model, this.rig, this.rail, this.floor, key, rim, new HemisphereLight(0xfffbf2, 0xbad6eb, 1.83))
    this.select(0)
  }

  select(index: number) {
    this.index = (index + motions.length) % motions.length
    this.mixer.stopAllAction()
    this.clips[this.index].reset().play()
    this.rail.visible = this.name.startsWith('Grind')
    this.floor.position.y = this.rail.visible ? -0.505 : -0.005
    this.view()
  }

  get name() {
    return motions[this.index][0]
  }

  view(rear = false) {
    const flying = ['Jump', 'Backflip', 'Cross skis'].includes(this.name)
    const y = flying ? 1.39 : this.rail.visible ? 0.53 : this.name === 'Tuck' ? 0.72 : 0.89
    const distance =
      (flying ? 7.25 : this.rail.visible ? 6.45 : 4.73) * Math.max(1, (flying ? 0.84 : 1.02) / this.camera.aspect)
    const angle = ((rear ? 159 : this.name === 'Grind left' ? -31 : 31) * Math.PI) / 180
    this.orbit.target.set(0, y, 0)
    this.camera.position.set(distance * Math.sin(angle), y + 0.16 * distance, distance * Math.cos(angle))
    this.orbit.update()
  }

  toggle(mode: 'orbit' | 'rig' | 'wire') {
    if (mode === 'orbit') return (this.orbit.autoRotate = !this.orbit.autoRotate)
    if (mode === 'rig') return (this.rig.visible = !this.rig.visible)
    const show = !this.materials[0].wireframe
    for (const mat of this.materials) mat.wireframe = show
    return show
  }

  draw(renderer: WebGLRenderer, dt: number) {
    const { width, height, left, bottom } = this.stage.getBoundingClientRect()
    if (!width || !height) return
    if (width !== this.width || height !== this.height) {
      this.width = width
      this.height = height
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
      this.view()
    }
    this.orbit.update(dt)
    this.mixer.update(dt)
    const { clientWidth, clientHeight } = renderer.domElement
    renderer.setViewport(left, clientHeight - bottom, width, height)
    renderer.render(this.scene, this.camera)
    renderer.setViewport(0, 0, clientWidth, clientHeight)
  }
}
