// Resort model workshop. Metres, Y up, the piste runs down -Z.
// Each prop is a single flat-shaded, vertex-coloured mesh for instancing.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'

const out = new URL('../public/assets/models/', import.meta.url)
await mkdir(out, { recursive: true })
await copyFile(new URL('../kit/outputs/Peak-Skier-Game.glb', import.meta.url), new URL('skier.glb', out))
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const exporter = new GLTFExporter()
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87, side: T.DoubleSide })
let positions = [],
  colors = [],
  seed = 7
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const { PI, sin, cos } = Math
const half = PI / 2
const teal = 0x03474e,
  navy = 0x102e40,
  gold = 0xfdbf04,
  orange = 0xf86909,
  red = 0xee371b,
  cream = 0xfff5e0
const white = 0xf8fdff,
  ice = 0xbae0ee,
  steel = 0x6090a0,
  pine = 0x104851,
  wood = 0x884335
const stripes = [red, orange, gold]
function tri(color, a, b, c) {
  positions.push(...a, ...b, ...c)
  const rgb = new T.Color(color).toArray()
  colors.push(...rgb, ...rgb, ...rgb)
}
function shape(g, color, x, y, z, rx = 0, ry = 0, rz = 0) {
  g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
  const p = (g.index ? g.toNonIndexed() : g).attributes.position.array
  for (let i = 0; i < p.length; i += 9) tri(color, p.subarray(i, i + 3), p.subarray(i + 3, i + 6), p.subarray(i + 6, i + 9))
}
function box(c, x, y, z, w, h, d, ...r) {
  shape(new T.BoxGeometry(w, h, d), c, x, y, z, ...r)
}
function tube(c, x, y, z, top, bottom, h, n = 10, ...r) {
  shape(new T.CylinderGeometry(top, bottom, h, n), c, x, y, z, ...r)
}
function blob(c, x, y, z, w, h, d, detail = 0) {
  shape(new T.DodecahedronGeometry(1, detail).scale(w, h, d), c, x, y, z, 0, random() * PI)
}
function beam(c, from, to, w, d = w) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    mid = a.clone().lerp(b, 0.5)
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  shape(new T.BoxGeometry(w, a.distanceTo(b), d).applyQuaternion(q), c, mid.x, mid.y, mid.z)
}
async function save(name, geometry) {
  if (!geometry) {
    geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
  }
  const mesh = new T.Mesh(geometry, geometry.hasAttribute('color') ? material : new T.MeshStandardMaterial())
  mesh.name = name
  const buffer = await exporter.parseAsync(mesh, { binary: true })
  await writeFile(new URL(name + '.glb', out), new Uint8Array(buffer))
  positions = []
  colors = []
}

// Boughs have alternating drooping tips and separate skirts of snow.
function fir(height, thin, snowy) {
  tube(wood, 0, height * 0.22, 0, 0.085, 0.17, height * 0.47, 7)
  for (let j = 0; j < 5; j++) {
    const r = height * (0.27 - 0.04 * j) * thin,
      y = height * (0.1 + j * 0.16),
      h = height * (0.41 - 0.035 * j)
    const ring = Array.from({ length: 16 }, (_, i) => {
      const angle = (i * PI) / 8 + j * 2,
        width = r * (i % 2 ? 0.64 : 0.9 + random() * 0.2)
      return [width * cos(angle), y + h * (i % 2 ? 0.22 : random() * 0.14), width * sin(angle)]
    })
    const cap = ring.map(([x, y0, z], i) => [x * 0.96, y0 + h * (snowy ? 0.055 : i % 2 ? 0.18 : 0.14), z * 0.96])
    const tint = [0x093744, 0x0c4950, 0x14605c, 0x19716b, 0x258077][j]
    for (let i = 0; i < 16; i++) {
      const k = (i + 1) % 16
      tri(tint, ring[k], ring[i], [0, y + h, 0])
      tri(pine, ring[i], ring[k], [0, y + 0.04, 0])
      if (snowy || j >= 2) {
        tri(i % 2 ? 0xe8f8ff : white, cap[k], cap[i], [0, y + h * 1.13, 0])
        tri(ice, cap[i], cap[k], [0, y + h * 0.02, 0])
      }
    }
  }
}
fir(5, 0.93, true)
await save('fir')
fir(7, 0.72, false)
await save('spruce')
fir(3.6, 0.93, false)
tube(red, 0, 0.43, 0, 0.2, 0.2, 0.86)
tube(cream, 0, 0.65, 0, 0.21, 0.21, 0.13)
await save('tree')
for (let i = 0; i < 3; i++) {
  const x = [0, -0.58, 0.53][i],
    z = [0, 0.14, 0.25][i],
    s = [1, 0.51, 0.62][i]
  blob(0x456074, x, 0.14, z, 0.83 * s, 0.75 * s, 0.68 * s)
  blob(0x7493a1, x, 0.25, z, 0.74 * s, 0.67 * s, 0.66 * s)
  blob(white, x, 0.25 + 0.38 * s, z, 0.67 * s, 0.32 * s, 0.57 * s)
}
await save('rock')

blob(white, 0, 0.32, 0, 0.48, 0.44, 0.43, 1)
blob(white, 0, 0.88, 0, 0.307, 0.29, 0.31, 1)
tube(red, 0, 0.686, 0, 0.336, 0.36, 0.118, 16)
box(red, 0.21, 0.52, 0.34, 0.14, 0.37, 0.06, 0, 0, 0.33)
tube(teal, 0, 1.115, 0, 0.37, 0.37, 0.055, 20)
tube(teal, 0, 1.25, 0, 0.215, 0.24, 0.27, 16)
tube(gold, 0, 1.18, 0, 0.235, 0.25, 0.072, 16)
tube(orange, 0, 0.88, 0.39, 0.015, 0.065, 0.35, 10, half)
for (const s of [-1, 1]) {
  blob(navy, s * 0.108, 0.94, 0.274, 0.034, 0.035, 0.034)
  beam(wood, [s * 0.31, 0.47, 0], [s * 0.77, 0.84, 0], 0.045)
  beam(wood, [s * 0.63, 0.72, 0], [s * 0.67, 0.9, 0], 0.04)
}
for (const y of [0.25, 0.45]) blob(navy, 0, y, 0.416, 0.038, 0.045, 0.03)
await save('snowman')

for (const s of [-1, 1]) {
  box(wood, s * 0.84, 0.44, 0, 0.12, 0.95, 0.14)
  box(white, s * 0.84, 0.93, 0, 0.16, 0.07, 0.17)
}
box(red, 0, 0.55, 0, 2.22, 0.39, 0.16)
box(white, 0, 0.765, 0, 2.27, 0.065, 0.19)
for (let i = -2; i <= 2; i++) box(cream, i * 0.435, 0.55, 0.083, 0.2, 0.449, 0.01, 0, 0, -0.52)
await save('fence')
for (const s of [-1, 1]) {
  tube(teal, s * 1.125, 1.17, 0, 0.044, 0.044, 2.34)
  tube(red, s * 1.125, 0.39, 0, 0.08, 0.08, 0.78)
  tube(white, s * 1.125, 0.59, 0, 0.084, 0.084, 0.102)
}
box(teal, 0, 1.85, 0, 2.27, 0.77, 0.103)
stripes.forEach((c, i) => box(c, 0, 2.05 + i * 0.073, 0.06, 2.26, 0.074, 0.02))
for (let x = -0.67; x < 0.8; x += 0.67)
  for (const s of [-1, 1]) beam(cream, [x, 1.59, 0.066], [x + s * 0.215, 1.875, 0.066], 0.095)
await save('banner')

const pitch = Math.atan(1.1 / 6)
box(teal, 0, 0.427, 0, 2.12, 0.198, 6.1, pitch)
box(orange, 0, 0.494, 0, 1.78, 0.1, 6.1, pitch)
for (const s of [-1, 1]) {
  box(gold, s * 0.971, 0.496, 0, 0.077, 0.1, 6.1, pitch)
  for (let i = 0; i < 6; i++) box(teal, s * 1, (i + 1) * 0.078, 2.5 - i, 0.11, (i + 1) * 0.156, 1)
}
for (const z of [-1.8, -0.37, 1.06])
  for (const s of [-1, 1]) {
    beam(cream, [0, 0.57 - ((z - 0.42) * 1.1) / 6, z - 0.42], [s * 0.66, 0.57 - ((z + 0.42) * 1.1) / 6, z + 0.42], 0.185)
  }
await save('ramp')
box(navy, 0, 0.374, 0, 0.34, 0.208, 8)
box(orange, 0, 0.405, 0, 0.358, 0.098, 8)
box(ice, 0, 0.484, 0, 0.362, 0.032, 8)
box(teal, 0, 0.501, 0, 0.17, 0.012, 8)
for (let z = -3; z <= 3; z += 2) {
  box(teal, 0, 0.133, z, 0.19, 0.273, 0.23)
  box(red, 0, 0.048, z, 0.59, 0.096, 0.3)
}
await save('rail')

function token(color, border) {
  tube(border, 0, 0, 0, 0.407, 0.407, 0.123, 24, half)
  tube(color, 0, 0, 0, 0.355, 0.355, 0.135, 24, half)
}
token(gold, 0xff8e08)
for (const s of [-1, 1]) {
  shape(new T.TorusGeometry(0.357, 0.026, 6, 24), 0xffea65, 0, 0, s * 0.063)
  for (let i = 0; i < 10; i++) {
    const point = (k) => [sin((k * PI) / 5) * (k % 2 ? 0.14 : 0.285), cos((k * PI) / 5) * (k % 2 ? 0.14 : 0.285), s * 0.073]
    tri(i % 2 ? cream : 0xffef83, point(i), point(i + 1), [0, 0, s * 0.124])
  }
}
await save('star')
token(orange, cream)
for (const s of [-1, 1]) {
  tri(white, [0, 0.289, s * 0.072], [-0.21, -0.027, s * 0.072], [0.15, -0.027, s * 0.072])
  tri(white, [0, -0.289, s * 0.072], [0.21, 0.027, s * 0.072], [-0.15, 0.027, s * 0.072])
}
await save('boost')
token(red, cream)
for (const s of [-1, 1]) {
  box(cream, 0, 0, s * 0.07, 0.365, 0.117, 0.02)
  box(cream, 0, 0, s * 0.07, 0.117, 0.365, 0.02)
}
await save('shield')

// Lift and resort furniture
function tower(h) {
  tube(steel, 0, h / 2, 0, 0.115, 0.24, h, 10)
  tube(red, 0, 0.85, 0, 0.354, 0.354, 1.7, 12)
  stripes.forEach((c, i) => tube(c, 0, 1.35 + i * 0.16, 0, 0.36, 0.36, 0.165))
  box(navy, 0, h, 0, 3.4, 0.18, 0.23)
  for (const s of [-1, 1]) {
    beam(steel, [0, h - 1.2, 0], [s * 1.2, h, 0], 0.1)
    for (const z of [-0.24, 0.24]) tube(navy, s * 1.46, h + 0.09, z, 0.15, 0.15, 0.125, 10, 0, 0, half)
  }
}
tower(5)
await save('pylon')
tower(8)
await save('tower')
box(navy, 0, -0.18, 0, 0.26, 0.335, 0.4)
beam(navy, [0, -0.16, 0], [0.4, -0.56, 0], 0.104)
beam(navy, [0.4, -0.56, 0], [0, -1, 0], 0.105)
box(navy, 0, -1, 0, 1.1, 0.18, 0.65)
box(red, 0, -1.145, 0, 1.9, 0.18, 1.6)
box(cream, 0, -1.05, 0, 1.82, 0.066, 1.52)
box(navy, 0, -1.72, 0, 1.76, 1.06, 1.49)
box(red, 0, -2.43, 0, 1.8, 0.47, 1.53)
box(navy, 0, -2.705, 0, 1.5, 0.09, 1.25)
for (const s of [-1, 1]) {
  for (const i of [-1, 1]) {
    box(0x186076, i * 0.419, -1.71, s * 0.746, 0.766, 0.89, 0.021)
    box(0x49859a, i * 0.419, -1.52, s * 0.762, 0.766, 0.51, 0.016)
    box(0x276377, s * 0.882, -1.71, i * 0.355, 0.022, 0.89, 0.64)
  }
  box(cream, 0, -2.254, s * 0.77, 1.78, 0.075, 0.018)
  box(gold, 0, -2.324, s * 0.77, 1.78, 0.069, 0.018)
}
await save('gondola')
box(navy, 0, 0, 0, 0.028, 0.028, 1)
await save('cable')
box(wood, 0, 1.75, 0, 5.5, 3.5, 4.65)
box(cream, 0, 0.775, 0, 5.6, 1.55, 4.75)
box(navy, 0, 0.192, 0, 5.7, 0.385, 4.85)
box(navy, 0, 1.72, 0, 6.25, 0.185, 5.53)
box(teal, 0, 0.84, 2.4, 0.82, 1.68, 0.12)
for (let j = 0; j < 11; j++) box(0x603535, 0, 1.83 + 0.16 * j, 0, 5.53, 0.027, 4.68)
for (const s of [-1, 1]) {
  tri(wood, [-2.75, 3.49, 2.33 * s], [2.75, 3.49, 2.33 * s], [0, 5.15, 2.33 * s])
  box(teal, 1.6 * s, 4.14, 0, 3.98, 0.24, 5.94, 0, 0, -s * 0.506)
  box(white, 1.6 * s, 4.35, 0, 4.03, 0.24, 6.04, 0, 0, -s * 0.506)
  for (let x = -2; x <= 2; x += 2) {
    for (const y of [0.98, 2.635]) {
      if (y < 1 && x === 0) continue
      box(navy, x, y, s * 2.393, 1.12, 1.024, 0.068)
      for (const k of [-1, 1]) box(0xffcd58, x + 0.247 * k, y, s * 2.434, 0.429, 0.89, 0.025)
    }
  }
  for (let x = -2.88; x <= 3; x += 0.32) box(wood, x, 2.074, s * 2.68, 0.106, 0.69, 0.13)
  box(wood, 0, 2.381, s * 2.68, 6.178, 0.116, 0.164)
  box(white, 0, 2.46, s * 2.68, 6.21, 0.06, 0.176)
  for (let z = -1.55; z <= 1.56; z += 1.55) {
    box(teal, s * 2.802, 2.51, z, 0.12, 1.06, 1.06)
    box(gold, s * 2.869, 2.51, z, 0.02, 0.91, 0.91)
  }
}
box(wood, 1.61, 4.78, -1.17, 0.59, 1.89, 0.71)
box(white, 1.61, 5.742, -1.17, 0.76, 0.16, 0.88)
await save('lodge')

tube(teal, 0, 1.55, 0, 0.041, 0.054, 3.14, 8)
tube(red, 0, 0.4, 0, 0.099, 0.099, 0.8, 8)
blob(gold, 0, 3.14, 0, 0.075, 0.075, 0.075)
box(teal, 0.34, 2.018, 0, 0.68, 2.12, 0.044)
stripes.forEach((c, i) => box(c, 0.34, 1.133 + i * 0.14, 0, 0.683, 0.143, 0.053))
for (const s of [-1, 1]) {
  beam(cream, [0.34, 2.539, s * 0.024], [0.097, 2.143, s * 0.024], 0.053)
  beam(cream, [0.34, 2.539, s * 0.024], [0.577, 2.143, s * 0.024], 0.053)
  tube(gold, 0.467, 2.505, s * 0.029, 0.076, 0.076, 0.018, 12, half)
}
await save('flag')
for (const s of [-1, 1]) {
  box(wood, 0, 0.55, 1.92 * s, 0.16, 1.15, 0.16)
  box(white, 0, 1.167, 1.92 * s, 0.184, 0.076, 0.18)
}
for (const y of [0.45, 0.93]) {
  box(wood, 0, y, 0, 0.16, 0.164, 4)
  box(white, 0, y + 0.1, 0, 0.175, 0.059, 4)
}
await save('boundary')

// A ridged, fractured summit. Radial creases run from the peak to the foothills.
const rings = [],
  sides = 32
const ridges = Array.from({ length: sides }, (_, i) => 0.7 + random() * 0.32 + (i % 3 === 0 ? 0.27 : 0))
for (let j = 0; j <= 10; j++) {
  const t = j / 10
  rings[j] = ridges.map((r, i) => {
    const a = (i * 2 * PI) / sides + 0.25 * t,
      radius = (r + random() * 0.14) * t
    return [radius * cos(a) - 0.118 * t, 1 - t + (j && j < 10 ? (random() - 0.5) * 0.12 : 0), radius * sin(a)]
  })
}
for (let j = 1; j <= 10; j++)
  for (let i = 0; i < sides; i++) {
    const k = (i + 1) % sides
    function crag(a, b, c) {
      const n = new T.Triangle(...[a, b, c].map((p) => new T.Vector3(...p))).getNormal(new T.Vector3())
      const light = n.dot(new T.Vector3(-0.75, 0.54, 0.4))
      const snowy = j <= 2 || (j <= 7 && n.y > 0.48 + random() * 0.19) || (j > 7 && random() > 0.54)
      const col = snowy
        ? light > 0.48
          ? 0xfff8e8
          : light > 0.12
            ? 0xdceaf5
            : 0x9dbedc
        : light > 0.42
          ? 0x88a9bd
          : light > 0.05
            ? 0x517ea0
            : 0x285477
      tri(col, a, b, c)
    }
    crag(rings[j - 1][i], rings[j][k], rings[j][i])
    if (j > 1) crag(rings[j - 1][i], rings[j - 1][k], rings[j][k])
  }
await save('summit')
await save('sky', new T.SphereGeometry(530, 36, 24))
await save('piste', new T.PlaneGeometry(240, 192, 2, 128).rotateX(-half).translate(0, 0, -80))
await save('powder', new T.IcosahedronGeometry(1, 0))
shape(new T.OctahedronGeometry(1, 0), gold, 0, 0, 0)
await save('spark')
