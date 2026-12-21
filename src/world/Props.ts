import { InstancedMesh, Mesh, MeshBasicMaterial, Object3D, type Scene } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Kind } from '../game/Patterns'

export const props = {
  T: 'tree',
  S: 'snowman',
  P: 'pylon',
  R: 'rock',
  F: 'fence',
  '~': 'banner',
  '^': 'ramp',
  '|': 'rail',
  '*': 'star',
  H: 'shield',
  B: 'boost',
} as const satisfies Record<Kind, string>

const capacity = {
  fir: 240,
  spruce: 220,
  flag: 36,
  lodge: 14,
  boundary: 64,
  gondola: 14,
  tower: 12,
  cable: 20,
  tree: 40,
  snowman: 24,
  pylon: 24,
  rock: 60,
  fence: 24,
  banner: 24,
  ramp: 16,
  rail: 48,
  star: 80,
  shield: 24,
  boost: 24,
  powder: 640,
  spark: 96,
}
type Prop = keyof typeof capacity
type Asset = Prop | 'piste' | 'sky' | 'summit'

export async function loadModels() {
  const loader = new GLTFLoader().setPath(import.meta.env.BASE_URL + 'assets/models/')
  const models = {} as Record<Asset, Mesh>
  const [skier] = await Promise.all([
    loader.loadAsync('skier.glb'),
    ...[...Object.keys(capacity), 'piste', 'sky', 'summit'].map(async (name) => {
      const gltf = await loader.loadAsync(name + '.glb')
      models[name as Asset] = gltf.scene.children[0] as Mesh
    }),
  ])
  return { models, skier }
}
export type Assets = Awaited<ReturnType<typeof loadModels>>

/** One GPU batch per prop. Only the live strip of the resort is submitted. */
export class Props {
  private batches = {} as Record<Prop, InstancedMesh>
  private pose = new Object3D()
  private all: InstancedMesh[]

  constructor(scene: Scene, assets: Assets) {
    const snow = new MeshBasicMaterial({ color: 0xf8fcff })
    const glint = new MeshBasicMaterial({ color: 0xffc33c })
    for (const name of Object.keys(capacity) as Prop[]) {
      const src = assets.models[name]
      const mesh = new InstancedMesh(
        src.geometry,
        name === 'powder' ? snow : name === 'spark' ? glint : src.material,
        capacity[name],
      )
      mesh.frustumCulled = false
      mesh.castShadow = name !== 'powder' && name !== 'spark' && name !== 'cable'
      mesh.receiveShadow = name !== 'powder'
      this.batches[name] = mesh
      scene.add(mesh)
    }
    this.all = Object.values(this.batches)
  }

  begin() {
    for (const m of this.all) m.count = 0
  }

  put(name: Prop, x: number, y: number, z: number, scale = 1, yaw = 0, sy = scale, sz = scale, pitch = 0) {
    this.pose.position.set(x, y, z)
    this.pose.scale.set(scale, sy, sz)
    this.pose.rotation.set(pitch, yaw, 0, 'YXZ')
    this.pose.updateMatrix()
    const m = this.batches[name]
    if (m.count < capacity[name]) m.setMatrixAt(m.count++, this.pose.matrix)
  }

  end() {
    for (const m of this.all) {
      m.visible = m.count > 0
      if (m.visible) m.instanceMatrix.needsUpdate = true
    }
  }
}
