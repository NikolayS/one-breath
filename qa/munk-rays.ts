import { passingSchool } from '../src/munk-rays.ts'
// bun qa/munk-rays.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { shoreDepth } from '../src/habitat.ts'
import { Sea } from '../src/ocean.ts'
import { animalAt, reserves, shoreAnimals, wildlife } from '../src/wildlife.ts'

const name = 'Munk’s pygmy devil rays'
assert.deepEqual(reserves[3].species, ['Leopard shark', 'Bat ray', 'California halibut'])
const m = new T.Matrix4()
const spans = new T.Vector3()
const heading = new T.Vector3()

for (const target of [0, 10, 15, 20, 65]) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  const scene = new T.Scene()
  const world = {
    scene, sea, dive: { target }, zone: 3,
    shadows: Array.from({ length: 4 }, () => new T.Vector3()),
    sandHeading: Array.from({ length: 4 }, () => new T.Vector2()),
    swim: (t: number) => {},
  }
  if (!target) wildlife(world)
  const update = target ? shoreAnimals(world) : world.swim
  const school = scene.getObjectByName(name) as T.InstancedMesh
  if (target > 15) {
    assert(!school && !passingSchool(scene))
    continue
  }
  assert.equal(school.count, 5)
  assert(school.geometry.index.count * school.count / 3 <= 1600)
  assert(!school.visible)
  const cycle = target === 15 ? 24 : 12
  const pos = Array.from({length: 5}, () => new T.Vector3())
  const prev = pos.map(p => p.clone())
  for (let step = 1; step < 21 * 60; step++) {
    const t = cycle + step/60
    update(t, 3)
    assert(school.visible)
    for (const [i,p] of pos.entries()) {
      school.getMatrixAt(i,m)
      p.setFromMatrixPosition(m)
      spans.setFromMatrixScale(m)
      assert(spans.x > .91 && spans.x < 1.22)
      assert(p.y < -1.58 && p.y + shoreDepth(p.x,p.z,target) > .53, 'bed clearance')
      if (target) assert(Math.hypot(p.x,p.z) > .94, 'clear of the line')
      else for (let j=0; j<3; j++) {
        const subject = animalAt(3,j,t)
        assert(p.distanceTo(subject) > 1.1, 'clear of album subjects')
      }
      for (let j=0; j<i; j++) assert(p.distanceTo(pos[j]) > 1.18, 'space to flap')
      if (step > 1) {
        const movement=p.clone().sub(prev[i])
        assert(movement.length()*60 < 1.34)
        heading.set(1,0,0).transformDirection(m)
        assert(movement.normalize().dot(heading) > .998, 'swims forward')
      }
      prev[i].copy(p)
    }
  }
  update(cycle+9,3)
  const inView = passingSchool(scene)
  const camera = new T.PerspectiveCamera(55,1,.1,100)
  school.getMatrixAt(0,m)
  const lead = new T.Vector3().setFromMatrixPosition(m)
  camera.position.copy(lead).add(new T.Vector3(0,2,0))
  camera.lookAt(lead)
  camera.updateMatrixWorld()
  assert(inView(camera,5))
  assert(!inView(camera,1))
  camera.rotateY(Math.PI)
  camera.updateMatrixWorld()
  assert(!inView(camera,5))
  const original = school.instanceMatrix.array.slice()
  update(cycle+22,3)
  assert(!school.visible)
  update(cycle+158,3)
  assert.deepEqual(school.instanceMatrix.array, original, 'same transit next cycle')
  update(cycle+7,3)
  update(cycle+9,3)
  assert.deepEqual(school.instanceMatrix.array, original, 'replay seeks')
}
console.log('Shores photo and shallow line transits, spacing, scale, budget and replay OK')
