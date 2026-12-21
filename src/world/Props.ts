import { Color3, Matrix, Mesh, MeshBuilder, Scene, StandardMaterial, VertexBuffer, VertexData } from '@babylonjs/core'
import type { Kind } from '../game/Patterns'
import { LANE_WIDTH } from '../game/Skier'

/** Brand palette (brand/peak-alpine-rush-palette.svg), plus the tints the low-poly shading needs. */
export const PALETTE = {
  gold: '#FDBF04',
  orange: '#F86909',
  vermilion: '#EE371B',
  teal: '#03474E',
  cream: '#FFF5E0',
}

const TINT = {
  pine: '#0a5a62',
  pineDark: '#03474E',
  snow: '#FFF5E0',
  trunk: '#6b3d2a',
  rock: '#5f8089',
  steel: '#2b4048',
  ice: '#cfe0e8',
  iceSide: '#7aa5b0',
}

/** Flat-shade a part and give it one colour, so that parts of any colour merge into a single mesh on a single material. */
export function paint(m: Mesh, hex: string) {
  m.convertToFlatShadedMesh()
  const n = m.getTotalVertices()
  const c = Color3.FromHexString(hex)
  const a = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, 1], i * 4)
  m.setVerticesData(VertexBuffer.ColorKind, a)
  return m
}

/** Merge painted parts into one mesh (parts keep the position and rotation they were given). */
export function merge(parts: Mesh[], name: string) {
  const m = Mesh.MergeMeshes(parts, true, true)!
  m.name = name
  return m
}

export function vertexColourMaterial(scene: Scene, name = 'props') {
  const m = new StandardMaterial(name, scene)
  m.diffuseColor = Color3.White()
  m.specularColor = Color3.Black()
  return m
}

type P = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
const at = <T extends Mesh>(m: T, p: P = {}) => {
  m.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0)
  m.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)
  m.scaling.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1)
  return m
}

export function pine(scene: Scene, scale = 1) {
  const cone = (d: number, h: number, y: number, hex: string) => paint(at(MeshBuilder.CreateCylinder('c', { diameterTop: 0, diameterBottom: d, height: h, tessellation: 7 }, scene), { y }), hex)
  return merge([
    paint(at(MeshBuilder.CreateCylinder('t', { diameter: 0.45, height: 1.2, tessellation: 5 }, scene), { y: 0.6 }), TINT.trunk),
    cone(3.2, 2.2, 2, TINT.pineDark),
    cone(2.6, 2, 3.2, TINT.pine),
    cone(1.8, 1.8, 4.3, TINT.pineDark),
    cone(0.9, 0.7, 5, TINT.snow),
  ], 'pine').bakeTransformIntoVertices(Matrix.Scaling(scale, scale, scale))
}

/** The one-off meshes the course is made of. Instances of these are what the world holds. */
export function makeProps(scene: Scene) {
  const mat = vertexColourMaterial(scene)
  const box = (w: number, h: number, d: number, p: P, hex: string) => paint(at(MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, scene), p), hex)
  const cyl = (d: number, h: number, p: P, hex: string, tess = 8) => paint(at(MeshBuilder.CreateCylinder('c', { diameter: d, height: h, tessellation: tess }, scene), p), hex)
  const ball = (d: number, p: P, hex: string, seg = 6) => paint(at(MeshBuilder.CreateSphere('s', { diameter: d, segments: seg }, scene), p), hex)

  const wedge = () => {
    const [A, B, C, D, E, F] = [[-1.1, 0, -3], [1.1, 0, -3], [-1.1, 0, 3], [1.1, 0, 3], [-1.1, 1.1, 3], [1.1, 1.1, 3]]
    const tris: number[][][] = [[A, E, F], [A, F, B], [C, D, F], [C, F, E], [A, C, E], [B, F, D]]
    const m = new Mesh('wedge', scene)
    const positions = tris.flat(2)
    const vd = new VertexData()
    vd.positions = positions
    vd.indices = positions.map((_, i) => i / 3).filter((i) => Number.isInteger(i))
    const normals: number[] = []
    VertexData.ComputeNormals(positions, vd.indices, normals)
    vd.normals = normals
    vd.applyToMesh(m)
    // slope on top, back and sides in a darker ice
    const cols: number[] = []
    tris.forEach((_, t) => {
      const c = Color3.FromHexString(t < 2 ? TINT.ice : TINT.iceSide)
      for (let v = 0; v < 3; v++) cols.push(c.r, c.g, c.b, 1)
    })
    m.setVerticesData(VertexBuffer.ColorKind, cols)
    return m
  }

  const masters: Record<Kind, Mesh> = {
    T: pine(scene),
    P: merge([
      cyl(0.35, 7, { y: 3.5 }, TINT.steel),
      box(3.4, 0.3, 0.3, { y: 6.8 }, TINT.steel),
      box(0.7, 0.5, 0.5, { x: -1.3, y: 6.2 }, PALETTE.vermilion),
      box(0.7, 0.5, 0.5, { x: 1.3, y: 6.2 }, PALETTE.orange),
    ], 'pylon'),
    R: merge([
      paint(at(MeshBuilder.CreateIcoSphere('r', { radius: 0.7, subdivisions: 1 }, scene), { y: 0.35, sx: 1.4, sy: 0.9, sz: 1.1 }), TINT.rock),
      paint(at(MeshBuilder.CreateIcoSphere('r', { radius: 0.45, subdivisions: 1 }, scene), { x: 0.2, y: 0.8, sx: 1.2, sy: 0.5 }), TINT.snow),
    ], 'rock'),
    S: merge([
      ball(1.1, { y: 0.55 }, TINT.snow, 7), ball(0.8, { y: 1.35 }, TINT.snow, 7), ball(0.55, { y: 1.95 }, TINT.snow, 7),
      cyl(0.62, 0.1, { y: 2.2 }, PALETTE.teal), cyl(0.38, 0.35, { y: 2.4 }, PALETTE.teal),
      paint(at(MeshBuilder.CreateCylinder('n', { diameterTop: 0, diameterBottom: 0.12, height: 0.45, tessellation: 4 }, scene), { y: 1.95, z: 0.4, rx: -Math.PI / 2 }), PALETTE.orange),
      box(0.62, 0.12, 0.62, { y: 1.68 }, PALETTE.vermilion),
    ], 'snowman'),
    F: merge([
      box(0.18, 1, 0.18, { x: -0.9, y: 0.5 }, TINT.trunk), box(0.18, 1, 0.18, { x: 0.9, y: 0.5 }, TINT.trunk),
      box(2.1, 0.16, 0.1, { y: 0.8 }, PALETTE.orange), box(2.1, 0.16, 0.1, { y: 0.45 }, TINT.snow),
    ], 'fence'),
    '~': merge([
      box(0.2, 2.2, 0.2, { x: -1.1, y: 1.1 }, PALETTE.vermilion), box(0.2, 2.2, 0.2, { x: 1.1, y: 1.1 }, PALETTE.vermilion),
      box(2.4, 0.6, 0.12, { y: 1.85 }, PALETTE.gold), box(2.4, 0.14, 0.14, { y: 1.85 }, PALETTE.orange),
    ], 'banner'),
    '^': wedge(),
    '|': merge([
      box(0.14, 0.14, 8, { y: 0.55 }, PALETTE.orange),
      box(0.12, 0.5, 0.12, { y: 0.25, z: -3.6 }, TINT.steel), box(0.12, 0.5, 0.12, { y: 0.25, z: 0 }, TINT.steel), box(0.12, 0.5, 0.12, { y: 0.25, z: 3.6 }, TINT.steel),
    ], 'rail'),
    '*': merge([cyl(0.75, 0.1, { y: 0.9, rx: Math.PI / 2 }, PALETTE.gold, 10), cyl(0.5, 0.14, { y: 0.9, rx: Math.PI / 2 }, PALETTE.orange, 10)], 'coin'),
    B: merge([
      paint(at(MeshBuilder.CreatePolyhedron('b', { type: 1, size: 0.5 }, scene), { y: 1.1, sy: 1.4 }), PALETTE.orange),
      paint(at(MeshBuilder.CreatePolyhedron('b', { type: 1, size: 0.25 }, scene), { y: 1.1, sy: 1.4 }), PALETTE.gold),
    ], 'boost'),
    H: merge([
      paint(at(MeshBuilder.CreateTorus('h', { diameter: 0.95, thickness: 0.18, tessellation: 12 }, scene), { y: 1.1, rx: Math.PI / 2 }), PALETTE.teal),
      ball(0.55, { y: 1.1 }, PALETTE.vermilion),
    ], 'shield'),
  }
  for (const m of Object.values(masters)) {
    m.material = mat
    m.isVisible = false
    m.hasVertexAlpha = false
  }

  return {
    masters,
    mat,
    spawn(kind: Kind, x: number, z: number) {
      const i = masters[kind].createInstance(`${kind}${z}`)
      i.position.set(x, 0, z)
      return i
    },
  }
}

export const LANE_EDGE = LANE_WIDTH * 1.5
