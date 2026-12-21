import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, Box3 } from 'three'

const root = new URL('../public/assets/models/', import.meta.url)
const loader = new GLTFLoader()
async function load(name) {
  const bytes = await readFile(new URL(name, root))
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}

test('every resort prop loads as a standalone, batchable mesh with finite dimensions', async () => {
  const files = await readdir(root)
  for (const name of [
    'ramp',
    'rail',
    'piste',
    'sky',
    'summit',
    'lodge',
    'banner',
    'rock',
    'tree',
    'pylon',
    'snowman',
    'shield',
    'boost',
    'star',
    'gondola',
    'fence',
  ]) {
    assert(files.includes(name + '.glb'), name)
  }
  for (const name of files.filter((n) => n.endsWith('.glb') && n !== 'skier.glb')) {
    const { scene } = await load(name)
    assert.equal(scene.children.length, 1, name)
    const [mesh] = scene.children
    assert(mesh.isMesh, name)
    const bounds = new Box3().setFromObject(scene)
    assert(!bounds.isEmpty(), name)
    assert([...bounds.min, ...bounds.max].every(Number.isFinite), name)
    if (name === 'rail.glb') assert(Math.abs(bounds.max.y - 0.5) < 0.01 && bounds.max.z === 4)
    if (name === 'ramp.glb') assert(Math.abs(bounds.max.y - 1.1) < 0.1 && Math.abs(bounds.min.z + 3) < 0.1)
  }
})

test('the shipped kit skier has all nine clips and a 23-joint rig', async () => {
  const { scene, animations } = await load('skier.glb')
  assert.equal(animations.length, 9)
  const mixer = new AnimationMixer(scene)
  let joints = 0
  scene.traverse((node) => {
    if (node.isBone) joints++
  })
  assert.equal(joints, 23)
  for (const name of [
    'Glide_loop',
    'CarveLeft_loop',
    'CarveRight_loop',
    'Tuck_loop',
    'Jump',
    'CrossSkis',
    'GrindLeft_loop',
    'GrindRight_loop',
    'Backflip',
  ]) {
    const clip = animations.find((c) => c.name === name)
    assert(clip?.validate(), name)
    const action = mixer.clipAction(clip).play()
    mixer.update(clip.duration / 2)
    scene.updateMatrixWorld()
    scene.traverse((node) => assert(node.matrixWorld.elements.every(Number.isFinite), name))
    action.stop()
  }
})
