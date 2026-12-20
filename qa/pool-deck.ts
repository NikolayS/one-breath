// Geometry, LOD budget, and the plant-to-wake handoff. No WebGL or audio.
import assert from 'node:assert/strict'
import { InstancedMesh, Points, ShaderMaterial, Group, Vector3, Matrix4 } from 'three'
import { dividers, platformGeometry, rimHeight } from '../src/pool-deck.ts'
import { entryCloud } from '../src/effects.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'

assert.equal(rimHeight, 0.089)
for (const simple of [false, true]) {
  const g = platformGeometry(simple)
  g.computeBoundingBox()
  assert(g.boundingBox.max.z <= 0, 'A platform projects into the racing lane')
  assert(Math.abs(g.boundingBox.min.y - 0.073) < 0.001, 'Floating starting block')
  const { position, finish } = g.attributes
  let peak = 0
  for (let i = 0; i < position.count; i++) {
    assert(Number.isFinite(position.getY(i)))
    if (finish.getW(i) === 2 && position.getZ(i) > -0.5) peak = Math.max(peak, position.getY(i))
  }
  assert(peak >= 0.5 && peak <= 0.75, 'Height of takeoff surface')
}
const m = new Matrix4(),
  eye = new Vector3()
for (const low of [true, false]) {
  const scene = new Group()
  const update = dividers(scene, {}, low)
  const [far, near] = scene.children
  assert(far instanceof InstancedMesh && near instanceof InstancedMesh)
  assert(near.layers.isEnabled(1))
  let max = 0
  for (let z = -25; z <= 25; z += 0.5)
    for (let x = -2; x <= 2; x += 0.5) {
      update(eye.set(x, 0.3, z), () => true)
      const addresses = new Set()
      let triangles = 0
      for (const mesh of scene.children) {
        assert(mesh instanceof InstancedMesh)
        triangles += (mesh.count * mesh.geometry.index.count) / 3
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m)
          const lane = (m.elements[12] + 8.75) / 2.5
          const section = (m.elements[14] + 25) / 2.5
          assert(Number.isInteger(lane) && lane >= 0 && lane <= 8)
          assert(Number.isInteger(section) && section >= 0 && section < 20)
          addresses.add(lane * 20 + section)
        }
      }
      assert.equal(addresses.size, 180)
      max = Math.max(max, triangles)
    }
  update(eye, () => false)
  assert.equal(far.count + near.count, 0)
  assert(max < (low ? 65000 : 90000))
  console.log('Lane triangles before culling', low ? 'low' : 'high', max)
}
const world = {
  scene: new Group(),
  state: { motion: true },
  sea: { u: { dusk: { value: 0 } } },
  renderer: { domElement: { height: 720 } },
  player: { root: new Group() },
}
const update = entryCloud(world)
const plume = world.scene.children[0]
assert(plume instanceof Points && plume.material instanceof ShaderMaterial)
for (const code of ['DYN', 'DYNB', 'DNF', '2×50']) {
  const d = new Dive({ code, site: sites[4], target: 100 })
  d.phase = 'swim'
  for (const lap of [0, 1]) {
    d.laps = lap
    d.turnAt = d.t = lap * 40
    d.t += -d.pushTime - 0.01
    update(d)
    assert(!plume.visible, 'Plume before extension')
    d.t += 0.2
    update(d)
    assert(plume.visible)
    assert.equal(plume.position.z, lap ? 24.83 : -24.83)
    assert(Math.abs(plume.material.uniforms.age.value - 0.19) < 0.001)
    d.t += 2.2
    update(d)
    assert(!plume.visible)
  }
}
console.log('PASS · 16 platforms, 9 continuous ropes, 8 wall departures')
