// Run with node qa/la-jolla.mjs from the repository root.
// Exercises the simulation geometry on both quality settings without a GPU.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from '../docs/assets/three.module.min.js'
import { sites } from '../docs/world.js'
import { Sea, V } from '../docs/ocean.js'
import { landmarks } from '../docs/landmarks.js'
import { habitat, shoreDepth } from '../docs/habitat.js'
import { coastalDepth } from '../docs/bathymetry.js'
import { pacificSwell, shoreViews } from '../docs/horizon.js'
import { releaseTree } from '../docs/scene.js'

function fixture(id, target, low) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {
    t: { value: 0 },
    fade: { value: 0 },
    sandyShelf: { value: 0 },
    tint: { value: new T.Color() },
    abyss: { value: new T.Color() },
  }
  sea.reefMaterial = () => new T.ShaderMaterial()
  const w = { scene: new T.Scene(), sea, low, dive: { site: sites[id], target } }
  if (target) landmarks(w)
  else {
    w.zone = 3
    habitat(w)
  }
  return w
}

function geometry(w) {
  w.scene.traverse((o) => {
    if (!o.geometry) return
    for (const attr of Object.values(o.geometry.attributes)) {
      assert(attr.array.every(Number.isFinite), o.name + ' finite attributes')
    }
    if (o.geometry.index) {
      const n = o.geometry.attributes.position.count
      assert(
        o.geometry.index.array.every((i) => i < n),
        o.name + ' face indices',
      )
    }
    if (o.instanceMatrix) assert(o.instanceMatrix.array.every(Number.isFinite))
  })
}

function survey(w) {
  const { site, target } = w.dive
  const terrain = w.shoreFloor
  const tolerance = { 30: 2.89, 31: 1.58, 70: 0.29 }[site.id]
  for (let x = -15; x <= 15; x += 0.375)
    for (let z = -15; z <= 15; z += 0.375) {
      const d = terrain(x, z)
      const reference = coastalDepth(site.id, target, x, z)
      assert(Math.abs(d - reference) < tolerance, site.name + ' survey relief')
      if (Math.hypot(x, z + 0.49) < 1.05) assert(d > target + 1.8, site.name + ' plate clearance')
    }
  if (w.bed) {
    const p = w.bed.geometry.attributes.position
    for (let i = 0; i < p.count; i += 13) {
      assert(Math.abs(p.getY(i) + terrain(p.getX(i), p.getZ(i))) < 0.00001, 'terrain and camera agree')
    }
  }
}

function cove(w) {
  const lion = w.scene.getObjectByName('California sea lion')
  const fronds = w.scene.getObjectByName('Giant kelp')
  assert(lion?.isMesh && fronds?.isMesh)
  const bounds = new T.Box3().setFromBufferAttribute(lion.geometry.attributes.position)
  const length = bounds.getSize(V()).x
  assert(length > 1.6 && length < 1.95)
  const fin = lion.geometry.attributes.flipper
  const controls = new Set()
  for (let i = 0; i < fin.count; i++) controls.add(fin.getX(i))
  assert.deepEqual(controls, new Set([-2, -1, 0, 1, 2]))
  let prior,
    nearest = Infinity
  for (let frame = 0; frame <= 32 * 60; frame++) {
    const t = frame / 60
    w.animalPass(t, 8)
    const p = lion.position
    const line = Math.hypot(p.x, p.z + 0.49)
    nearest = Math.min(nearest, line)
    assert(line > 1.94 && p.y < -1 && p.y > -w.shoreFloor(p.x, p.z) + 1)
    if (prior) assert(p.distanceTo(prior) * 60 < 2.8, 'sea lion speed discontinuity')
    assert(lion.quaternion.toArray().every(Number.isFinite))
    prior = p.clone()
  }
  assert(nearest < 3.5)
  w.animalPass(9.7, 8)
  const sample = lion.position.clone()
  w.animalPass(12.6, 8)
  w.animalPass(9.7, 8)
  assert.deepEqual(sample.toArray(), lion.position.toArray(), 'rewind')
}

function shores(w) {
  const target = w.dive.target
  assert(!w.scene.getObjectByName('Giant kelp'))
  assert(!w.scene.getObjectByName('California sea lion'))
  const sharks = w.scene.getObjectsByProperty('name', 'Leopard shark')
  const fans = w.scene.getObjectByName('Canyon sea fans')
  assert.equal(sharks.length, target <= 15 ? 2 : 0)
  if (fans) {
    const m = new T.Matrix4(),
      p = V()
    for (let i = 0; i < fans.count; i++) {
      fans.getMatrixAt(i, m)
      p.setFromMatrixPosition(m)
      const d = w.shoreFloor(p.x, p.z)
      assert(d >= 19 && d <= 64)
      assert(Math.abs(p.y + d + 0.058) < 0.00001)
    }
  }
  for (let frame = 0; frame < 180; frame++) {
    w.animalPass(frame * 0.28, Math.min(target, frame * 0.28))
    for (const shark of sharks) {
      const p = shark.position
      const clearance = w.shoreFloor(p.x, p.z) + p.y
      assert(clearance > 0.3 && clearance < 0.5)
      assert(Math.hypot(p.x, p.z + 0.49) > 1.5)
    }
  }
  const water = w.sea.u.abyss.value
  if (target > 32) assert(water.b > water.g)
  if (target <= 15) assert(water.g > water.b)
}

for (const low of [true, false]) {
  for (const id of [30, 31, 70])
    for (let line = 10; line <= sites[id].limit; line += 5) {
      const w = fixture(id, line, low)
      geometry(w)
      survey(w)
      if (id === 30) cove(w)
      if (id === 31) shores(w)
      if (id === 70) {
        assert.equal(w.sea.u.sandyShelf.value, 1)
        assert(!w.scene.getObjectByName('Giant kelp'))
      }
      releaseTree(w.scene)
    }
  const flats = fixture(31, 0, low)
  geometry(flats)
  const dollars = flats.scene.getObjectByName('Sand dollar bed')
  assert(dollars?.isInstancedMesh && dollars.count > 100)
  const m = new T.Matrix4(),
    v = V()
  for (let i = 0; i < dollars.count; i++) {
    dollars.getMatrixAt(i, m)
    v.setFromMatrixPosition(m)
    assert(Math.abs(shoreDepth(v.x, v.z) + v.y) < 0.025)
  }
  releaseTree(flats.scene)
}

for (const id of [30, 31, 70]) {
  for (const { path } of shoreViews(id)) assert(existsSync(new URL('../docs/' + path, import.meta.url)))
  let max = 0,
    previous = 0
  for (let i = 0; i < 7200; i++) {
    const time = i / 60,
      h = pacificSwell(id, 0, 0, time)
    max = Math.max(max, Math.abs(h))
    assert(Math.abs(h - previous) < 0.003)
    previous = h
  }
  assert(max > 0.048 && max < 0.1)
}
assert.equal(pacificSwell(1, 0.4, -1, 23), 0)
console.log(
  'PASS · 15 La Jolla line stations at two quality levels, offshore swell, survey bed, sea lion and leopard sharks',
)
