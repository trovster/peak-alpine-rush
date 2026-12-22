import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  MathUtils,
} from 'three'
import type { Sim } from '../game/Sim'
import { mulberry32 } from '../game/Course'
import { SkierModel } from '../game/SkierModel'
import { Props, props, type Assets } from './Props'
import { makeSky, light } from './Sky'
import { Snow, drop, bend } from './Snow'

const rand = mulberry32(423)
const flakes = Array.from({ length: 475 }, () => [rand(), rand(), rand(), rand()])
const forest = Array.from({ length: 187 }, () => [rand(), rand(), rand(), rand()])
const mod = (x: number, n: number) => x - Math.floor(x / n) * n
const fract = (x: number) => mod(x, 1)

export class Resort {
  readonly renderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(50, 1, 0.055, 620)
  private skier: SkierModel
  private props: Props
  private snow
  private sky
  private fog = new Fog(0xbfe2f3, 24, 115)
  private peaks = new Group()
  private peakMaterials: MeshBasicMaterial[] = []
  private ambient = new HemisphereLight(0xe6f6ff, 0xc4ddfe, 1.71)
  private key = new DirectionalLight(0xfff3db, 1.95)
  private rim = new DirectionalLight(0xc2f3ff, 1.6)
  private tint = new Color()
  private time = 0
  private cameraY = 0
  private kick = 0
  private fresh = true

  constructor(canvas: HTMLCanvasElement, assets: Assets) {
    const renderer = (this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    this.skier = new SkierModel(assets.skier)
    this.props = new Props(this.scene, assets)
    this.snow = new Snow(assets.models.piste.geometry)
    this.sky = makeSky(assets.models.sky.geometry)
    this.sky.renderOrder = -10
    this.scene.fog = this.fog
    this.scene.add(this.skier.root, this.snow.mesh, this.sky, this.peaks, this.ambient, this.rim, this.key, this.key.target)
    this.rim.position.set(4, 3, -6)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1536, 1536)
    this.key.shadow.normalBias = 0.008
    this.key.shadow.bias = -0.00018
    this.key.shadow.radius = 2
    this.mountains(assets)
    this.fit()
    // Follow the canvas's own size, not window resize: iOS rotations and the home-screen height fix change it without a usable resize event.
    new ResizeObserver(() => this.fit()).observe(renderer.domElement)
  }

  private fit() {
    const { renderer, camera } = this
    const { clientWidth: w, clientHeight: h } = renderer.domElement
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2800000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    this.fresh = true
  }

  private mountains(assets: Assets) {
    // Each range has a different amount of atmospheric haze.
    for (let layer = 0; layer < 3; layer++) {
      const mat = new MeshBasicMaterial({ vertexColors: true, fog: false })
      this.peakMaterials.push(mat)
      const haze = [0.59, 0.34, 0.15][layer]
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.hazeColor = { value: this.fog.color }
        shader.fragmentShader =
          'uniform vec3 hazeColor;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
          #include <color_fragment>
          diffuseColor.rgb=mix(diffuseColor.rgb,hazeColor,${haze});
        `,
          )
      }
      for (let i = -8; i <= 8; i++) {
        const peak = new Mesh(assets.models.summit.geometry, mat)
        const angle = i * 0.17 + (layer === 1 ? 0.067 : -0.017)
        const depth = 280 - layer * 56
        peak.position.set(Math.sin(angle) * depth, -0.09 * depth, -Math.cos(angle) * depth)
        peak.rotation.y = rand() * Math.PI * 2
        const h =
          layer === 0 ? 0.22 + rand() * 0.068 : layer === 1 ? (i === 0 ? 0.304 : 0.152 + rand() * 0.145) : 0.1 + rand() * 0.1
        peak.scale.set(depth * (0.17 + rand() * 0.155), depth * h, depth * 0.22)
        this.peaks.add(peak)
      }
    }
  }

  reset() {
    this.fresh = true
    this.kick = 0
  }
  burst() {
    this.kick = 1
  }

  draw(sim: Sim, dt: number, title: boolean, crash: number, card = false) {
    if (dt === 0 && !this.fresh && sim.z > 0 && crash === 0) return
    const { camera, sky, snow, skier, key, props: p } = this
    const track = sim.course.track
    this.time += dt
    this.kick = Math.max(0, this.kick - dt * 2.35)
    const z = sim.z,
      sk = sim.skier,
      aspect = camera.aspect
    const mobile = aspect < 0.9
    const theme = light[track]
    const skyU = sky.material.uniforms
    skyU.time.value = this.time
    // Long runs cycle slowly into the next time of day.
    const dusk = MathUtils.smoothstep(mod(z, 2400), 900, 1900) * (1 - MathUtils.smoothstep(mod(z, 2400), 1900, 2400))
    const next = light[(track + 1) % light.length]
    skyU.high.value.setHex(theme.high).lerp(this.tint.setHex(next.high), dusk)
    skyU.low.value.setHex(theme.low).lerp(this.tint.setHex(next.low), dusk)
    skyU.night.value = MathUtils.lerp(track === 2 ? 1 : 0, track === 1 ? 1 : 0, dusk)
    this.fog.color.setHex(theme.fog).lerp(this.tint.setHex(next.fog), dusk)
    this.fog.near = title ? 3 : 24
    this.fog.far = title ? 56 : 115
    this.ambient.color.setHex(theme.ambient).lerp(this.tint.setHex(next.ambient), dusk)
    this.ambient.groundColor.setHex(track === 2 ? 0x90adff : 0xc1dafa)
    this.ambient.intensity = track === 2 ? 1.32 : 1.69
    key.color.setHex(theme.sun).lerp(this.tint.setHex(next.sun), dusk)
    this.rim.intensity = title ? 1.32 : 0.72
    snow.uniforms.tint.value.setHex(0xffffff).lerp(this.tint.setHex(0x93c0e4), skyU.night.value)
    for (const mat of this.peakMaterials) mat.color.setHex(theme.rock).lerp(this.tint.setHex(next.rock), dusk)
    const extent = title ? 6 : 14
    if (key.shadow.camera.right !== extent) {
      Object.assign(key.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: 76 })
      key.shadow.camera.updateProjectionMatrix()
    }
    key.position.set(-16, 18, 11)
    key.target.position.set(0, 0, title ? 0 : -5)
    p.begin()
    if (title) {
      const h = mobile ? Math.min(0.35, aspect * 0.77) : Math.min(0.708, aspect * 0.528)
      const span = 1.74 / h
      const x = mobile ? span * aspect * 0.072 : span * aspect * 0.209
      const y = mobile ? span * 0.25 : span * 0.418
      const distance = span / (2 * Math.tan((17 * Math.PI) / 180))
      camera.fov = 34
      camera.position.set(0, y, distance)
      camera.rotation.set(mobile ? -0.037 : -0.036, 0, 0)
      // Leave room for the trick badge, pole tips and both ski tails in the 1200 × 630 card.
      skier.preview(dt, card ? span * aspect * .244 : x, card ? -.32 : 0)
      skyU.sun.value.set(mobile ? -0.125 : -0.017, 0.181, -1)
      this.peaks.position.set(0, -7, 0)
      this.preview(distance, mobile, track, card)
    } else {
      const lift = sk.y * 0.72
      this.cameraY = this.fresh ? lift : MathUtils.damp(this.cameraY, lift, 11, dt)
      const narrow = Math.max(0, 1 / aspect - 1.18)
      const baseFov = 56 + Math.min(22, narrow * 19)
      // Frame both edge lanes continuously, even on narrow phones. Steering never moves the camera.
      const setback = Math.max(5, 3.55 / (aspect * Math.tan(MathUtils.degToRad(baseFov / 2))))
      const fov = baseFov + (sim.boostT > 0 ? 5 : 0)
      camera.fov = this.fresh ? fov : MathUtils.damp(camera.fov, fov, 7, dt)
      camera.position.set(0, 3.12 + this.cameraY + (setback - 5) * 0.59, setback + crash * 0.5)
      camera.rotation.set(-0.262 + 0.048 * this.cameraY, 0, 0)
      skyU.sun.value.set(-0.23, 0.16, -1)
      this.peaks.position.set(Math.sin(z / 56) * 9, -8, 0)
      skier.ride(sk, dt, this.time, sim.slow, crash, this.fresh)
      this.piste(sim)
    }
    this.fresh = false
    snow.track(z, skier.root.position, title)
    snow.uniforms.title.value = card ? 2 : title ? 1 : 0
    snow.uniforms.distanceM.value = z
    snow.uniforms.boost.value = sim.boostT
    this.particles(sim, title)
    p.end()
    camera.updateProjectionMatrix()
    sky.position.copy(camera.position)
    this.renderer.render(this.scene, camera)
  }

  private preview(distance: number, mobile: boolean, track: number, card: boolean) {
    const p = this.props
    const width = distance * this.camera.aspect * 0.305
    for (let i = 0; i < 154; i++) {
      const [a, b, c, h] = forest[i]
      const d = 24 + b * 46
      p.put(
        i % 4 === 0 ? 'spruce' : 'fir',
        (a - 0.5) * d * 2.35,
        -0.12,
        -d,
        (0.31 + h * 0.62) * (track === 2 ? 0.78 : 1),
        c * 5,
      )
    }
    for (const s of [-1, 1]) {
      p.put('fir', s * width * 1.49, 0, -distance * 0.56, mobile ? 0.52 : 0.456)
      p.put('spruce', s * width * 1.88, 0, -distance * 1.16, mobile ? 0.49 : 0.402)
      p.put('fir', s * width * 2.04, 0, -distance * 1.37, mobile ? 0.6 : 0.508)
      for (let i = 0; i < 3; i++) p.put('boundary', s * (width * 1.065 + 0.97 * i), 0, -2 - 1.91 * i, 0.536, -s * 0.47)
    }
    p.put('lodge', mobile ? -2.3 : -2.14, 0, -24, 0.37, 0.47)
    if (card) p.put('lodge', 4.84, 0, -11.28, 0.5, -0.93)
    else p.put('lodge', width * 3.55, 0, -15, 0.514, -0.655)
    p.put('lodge', -width * 2.96, 0, -11, 0.423, 0.45)
    if (!card) p.put('flag', width * 1.097, 0, -1.8, 0.44, -0.66)
    // Moving cabins on a climbing cable, silhouetted against the sky.
    const angle = 1.037
    const center = (mobile ? 0.225 : 0.202) * this.camera.aspect
    const rise = card ? 0.286 : mobile ? 0.122 : 0.228
    const depth = card ? 15 : mobile ? 26 : 23
    const offset = card ? -4.26 : mod(3 + this.time * 0.44, 11) - 3
    for (let i = -2; i <= 1; i++) {
      const n = offset + i * 11
      const d = depth - n * Math.cos(angle)
      p.put(
        'gondola',
        center * depth + Math.sin(angle) * n,
        this.camera.position.y + rise * depth + 0.179 * n,
        distance - d,
        card ? 0.765 : 0.83,
        angle,
      )
    }
    p.put('cable', center * depth, this.camera.position.y + rise * depth, distance - depth, 1, angle, 1, 110, -Math.atan(0.179))
  }

  private piste(sim: Sim) {
    const p = this.props,
      z = sim.z,
      track = sim.course.track
    for (const item of sim.course.items) {
      const d = item.z - z
      if (item.done || d > 106 || d < -item.depth / 2 - (item.kind === '|' || item.kind === '^' ? 3 : 0.72)) continue
      const kind = item.kind,
        x = item.x + bend(z, d)
      const pickup = kind === '*' || kind === 'B' || kind === 'H'
      const y = drop(d) + (pickup ? 0.96 + 0.107 * Math.sin(this.time * 3 + item.id) : 0)
      const yaw = pickup ? 0.64 * Math.sin(this.time * 3 + item.id * 0.31) : 0
      if (kind === '|') {
        const a = d - item.depth / 2,
          b = d + item.depth / 2
        const dx = bend(z, b) - bend(z, a),
          dy = drop(b) - drop(a)
        const length = Math.hypot(dx, item.depth)
        p.put(
          'rail',
          item.x + bend(z, a) + dx / 2,
          drop(a) + dy / 2,
          -d,
          1,
          -Math.atan2(dx, item.depth),
          1,
          Math.hypot(length, dy) / 8,
          Math.atan2(dy, length),
        )
      } else p.put(props[kind], x, y, -d, 1, yaw)
    }
    const liftSide = track === 1 ? -1 : 1
    for (const side of [-1, 1]) {
      for (let i = 0; i < 23; i++) {
        const d = i * 4 - mod(z, 4)
        const n = Math.floor(z / 4) + i
        if (mod(n, 9) < 5) p.put('boundary', bend(z, d) + side * 4.59, drop(d), -d, 1, (bend(z, d - 2) - bend(z, d + 2)) / 4)
        if (mod(n, 5) === 0) p.put('flag', bend(z, d) + side * 4.17, drop(d), -d, 0.85, side === 1 ? Math.PI : 0)
      }
      for (let i = 0; i < 94; i++) {
        const d0 = i * 1.14 - mod(z, 1.14)
        const idx = mod(Math.floor(z / 1.14) + i + side * 53, forest.length)
        const [a, b, c, h] = forest[idx]
        const d = d0 + b * 1.07
        const x = (5.9 + a * a * 18) * side + bend(z, d)
        if (idx % 6 === 0 || (track === 2 && idx % 3 === 0)) {
          p.put('rock', x, drop(d) - 0.2, -d, 1.2 + h * 2, c * 5)
        } else {
          if (side === liftSide && Math.abs(x - bend(z, d)) < 10 && h > 0.53) continue
          if (side !== liftSide && Math.abs(x - bend(z, d)) < 14 && Math.abs(mod(d + z + 9, 44) - 22) < 4.5) continue
          p.put(idx % 4 === 1 ? 'spruce' : 'fir', x, drop(d) - 0.18, -d, (0.52 + h * 0.97) * (track === 2 ? 0.79 : 1), c * 6)
        }
      }
      if (side !== liftSide)
        for (let i = 0; i < 3; i++) {
          const d = i * 44 + 13 - mod(z, 44)
          p.put('lodge', side * 10.2 + bend(z, d), drop(d), -d, 1.06, -side * 0.88)
        }
    }
    // Lift cables and cabins follow the same piecewise linear spans.
    for (let i = -1; i < 4; i++) {
      const a = i * 32 + 16 - mod(z, 32),
        b = a + 32
      const ax = liftSide * 7.7 + bend(z, a),
        bx = liftSide * 7.7 + bend(z, b)
      const ay = drop(a) + 8.21,
        by = drop(b) + 8.21
      const dx = bx - ax,
        dy = by - ay
      p.put('tower', ax, drop(a), -a)
      for (const s of [-1, 1]) {
        p.put(
          'cable',
          ax + dx * 0.5 + s * 1.46,
          (ay + by) * 0.5,
          -a - 16,
          1,
          -Math.atan2(dx, 32),
          1,
          Math.hypot(dx, dy, 32),
          Math.atan2(dy, Math.hypot(dx, 32)),
        )
        const t = fract(0.5 + this.time * 0.088 * s)
        p.put('gondola', ax + dx * t + s * 1.46, ay + dy * t, -a - 32 * t, 1, s * 0.13)
      }
    }
  }

  private particles(sim: Sim, title: boolean) {
    const p = this.props,
      sk = sim.skier,
      time = this.time
    const { x } = this.skier.root.position
    for (let i = 0; i < (title ? 290 : flakes.length); i++) {
      const [a, b, c, h] = flakes[i]
      if (i < 290) {
        const z = title ? c * 12 - 10 : mod(c * 18 + sim.z, 18) - 15
        p.put('powder', (a - 0.5) * 19, mod(b * 8 - time * (0.28 + h * 0.4), 8), z, 0.006 + 0.023 * h)
      } else if (i < 369 && (sk.state !== 'air' || this.kick > 0.01)) {
        const k = fract(time * 2.6 + c)
        const side = i % 2 === 0 ? 1 : -1
        const grind = sk.state === 'grind'
        const y = grind ? 0.52 : 0
        const size = 0.005 + h * 0.034 * (1 - k)
        p.put(
          grind ? 'spark' : 'powder',
          x + side * (0.175 + k * (a + this.kick)),
          y + b * k * (1 - k) * (1.38 + this.kick * 4),
          0.16 + k * 2,
          size,
          0,
          size,
          grind ? size * 5 : size,
        )
      } else if (sim.shield && i < 406) {
        const angle = a * 6.28 + time * 3
        p.put('powder', x + 0.68 * Math.cos(angle), sk.y + b * 1.43, 0.68 * Math.sin(angle), 0.021 + h * 0.01)
      }
    }
  }
}
