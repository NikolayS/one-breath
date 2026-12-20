import assert from 'node:assert/strict'
import * as T from '../docs/assets/three.module.min.js'
import { sceneryView } from '../docs/visibility.js'
import { lightMap } from '../docs/ocean.js'
import { Horizon } from '../docs/horizon.js'
import { sites } from '../docs/world.js'

const scene = new T.Scene()
const camera = new T.PerspectiveCamera(47, 1.46, 0.05, 150)
const parent = new T.Group()
parent.rotation.y = 0.26
scene.add(parent)
const material = new T.MeshBasicMaterial()
const rocks = new T.InstancedMesh(new T.BoxGeometry(0.25, 0.3, 0.16), material, 96)
const reef = new T.Mesh(new T.PlaneGeometry(37, 19, 81, 54), material)
reef.position.set(0, 1, -9)
reef.rotation.x = 0.21
const fish = new T.InstancedMesh(new T.SphereGeometry(0.7, 6, 6), material, rocks.count)
fish.geometry.setAttribute('fishId', new T.InstancedBufferAttribute(new Float32Array(rocks.count), 1))
const transforms = []
for (let i = 0; i < rocks.count; i++) {
  const angle = (i * 2 * Math.PI) / rocks.count
  const m = new T.Matrix4().makeTranslation(7 * Math.cos(angle), 4 * Math.sin(angle * 4), 7 * Math.sin(angle))
  rocks.setMatrixAt(i, m)
  transforms.push(m)
}
for (const mesh of [rocks, reef]) {
  mesh.layers.enable(1)
  mesh.userData.sceneryMargin = 0.02
}
parent.add(rocks, reef, fish)
scene.updateMatrixWorld()
const original = reef.geometry.index.array.slice()
const update = sceneryView(scene)
let reflected = 0,
  visible = 0,
  total = 0
const point = new T.Vector3()
const view = new T.Matrix4()
const frustum = new T.Frustum()
for (let j = 0; j < 80; j++) {
  const yaw = j < 40 ? j : 79 - j
  camera.rotation.set(0.42 * Math.sin(0.34 * j), (yaw * Math.PI) / 20, 0, 'YXZ')
  // Each live animation starts from the original, complete school.
  transforms.forEach((m, i) => fish.setMatrixAt(i, m))
  const mirror = j % 3 !== 1
  update(camera, mirror)
  frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  function inView(v) {
    if (frustum.containsPoint(v)) return true
    if (!mirror) return false
    v.y = -v.y
    if (!frustum.containsPoint(v)) return false
    reflected++
    return true
  }
  const rockX = new Set()
  const matrix = new T.Matrix4()
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, matrix)
    rockX.add(matrix.elements[12])
  }
  const ids = new Set()
  for (let i = 0; i < fish.count; i++) {
    fish.getMatrixAt(i, matrix)
    const id = fish.geometry.attributes.fishId.getX(i)
    ids.add(id)
    assert.equal(matrix.elements[12], Math.fround(transforms[id].elements[12]))
  }
  for (const [i, m] of transforms.entries()) {
    point.setFromMatrixPosition(m).applyMatrix4(rocks.matrixWorld)
    if (frustum.containsPoint(point)) assert.ok(ids.has(i), 'missing fish')
    if (inView(point)) assert.ok(rockX.has(Math.fround(m.elements[12])), 'missing rock')
  }
  const g = reef.geometry
  const subset = g.index.array.subarray(0, g.drawRange.count)
  const vertices = new Set(subset)
  for (let i = 0; i < g.attributes.position.count; i++) {
    point.fromBufferAttribute(g.attributes.position, i).applyMatrix4(reef.matrixWorld)
    if (inView(point)) assert.ok(vertices.has(i), 'missing ledge')
  }
  let cursor = 0
  for (let i = 0; i < subset.length; i += 3) {
    while (
      cursor < original.length &&
      (original[cursor] !== subset[i] ||
        original[cursor + 1] !== subset[i + 1] ||
        original[cursor + 2] !== subset[i + 2])
    )
      cursor += 3
    assert.ok(cursor < original.length, 'corrupted triangle or changed order')
    cursor += 3
  }
  visible += subset.length
  total += original.length
}
assert.ok(reflected > 100)
assert.ok(visible > 0 && visible < total * 0.5)
// A dry camera can ignore the distant bottom. Leave enough room for
// refraction, and restore every submerged triangle on the first wet frame.
{
  const near = new T.Scene()
  const bed = new T.Mesh(new T.PlaneGeometry(5, 5, 50, 50), material)
  const stones = new T.InstancedMesh(new T.BoxGeometry(.3, .3, .3), material, 2)
  bed.rotation.x = -Math.PI / 2
  bed.position.set(0, -7, -6)
  stones.position.set(0, -2, -6)
  stones.scale.set(1, 2, 1)
  stones.setMatrixAt(0, new T.Matrix4().makeTranslation(0, -2.5, 0))
  stones.setMatrixAt(1, new T.Matrix4().makeTranslation(0, -.92, 0))
  bed.userData.sceneryMargin = stones.userData.sceneryMargin = .02
  near.add(bed, stones)
  const lens = new T.PerspectiveCamera(100, 1.5, .02, 120)
  lens.position.set(0, .25, 0)
  lens.lookAt(0, -5, -6)
  const cull = sceneryView(near)
  for (const air of [false, true, false, true, false]) {
    cull(lens, false, air)
    assert.equal(stones.count, air ? 1 : 2, 'submerged instances must return on immersion')
    assert.equal(bed.geometry.drawRange.count, air ? 0 : bed.geometry.index.count)
    if (air) assert.equal(stones.instanceMatrix.array[13], Math.fround(-.92), 'clipped a shallow rock')
  }
}
const field = lightMap()
const samples = field.image.data
for (let channel = 0; channel < 4; channel++) {
  const values = new Set()
  for (let i = channel; i < samples.length; i += 4) values.add(samples[i])
  assert.ok(values.size > 40, 'missing water texture channel ' + channel)
}
field.dispose()

// Exercise the real caching path with a counted renderer and deferred
// texture loads. Do not fetch any imagery or require a WebGL device.
for (const low of [true, false]) {
  const u = {}
  for (const k of ['t', 'dusk', 'lensCrest', 'mirrorPass']) u[k] = { value: 0 }
  const pending = []
  const world = {
    low, scene, camera, time: 0, dive: { site: sites[31], target: 10 },
    player: { root: new T.Group(), arms: [{ end: new T.Group() }, { end: new T.Group() }] },
    sea: { u, top: { material: new T.ShaderMaterial(), position: point }, back: {}, rimMaterials: [] },
  }
  const loader = T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load = (_, ready) => { pending.push(ready); return new T.Texture() }
  let horizon
  try {
    horizon = new Horizon(world)
  } finally {
    T.TextureLoader.prototype.load = loader
  }
  let bakes = 0, mirrors = 0, active
  world.renderer = {
    domElement: { width: 390, height: 812 },
    setRenderTarget(target) { active = target },
    setClearColor() {},
    render(object) {
      if (object === horizon.skySheet) { assert.equal(active, horizon.sky); bakes++ }
      if (active === horizon.mirror) mirrors++
    },
  }
  for (let i = 0; i < 60; i++) {
    u.t.value = i / 60
    if (i === 5 || i === 8) pending.shift()()
    horizon.render(world)
  }
  assert.equal(bakes, 3, 'one reflection per environment change')
  assert.equal(mirrors, low ? 0 : 60, 'live reflections must stay in step')
  horizon.texture.coastalEye.value.x += .021
  horizon.render(world)
  u.dusk.value = .53
  horizon.render(world)
  u.t.value = 90
  horizon.render(world)
  u.t.value = 10
  horizon.render(world)
  assert.equal(bakes, 7, 'parallax, lighting, skip and rewind must refresh the sky')
  assert.equal(horizon.sky.texture.generateMipmaps, true)
  assert.equal(horizon.sky.texture.wrapS, T.RepeatWrapping)
  assert.equal(horizon.sky.width, low ? 256 : 512)
  let disposed = 0
  horizon.sky.addEventListener('dispose', () => disposed++)
  horizon.dispose()
  assert.equal(disposed, 1)
}
console.log(
  'Visibility passed through 80 camera changes, including mirror-only details, animated fish and all four light channels',
)
