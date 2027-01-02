import assert from 'node:assert/strict'
import * as T from 'three'
import { Sea, V } from '../src/ocean.ts'
import { fishSchool } from '../src/fish-school.ts'
import { dahabAxis } from '../src/reef-light.ts'
import { animalAt, wildlife } from '../src/wildlife.ts'
import { seaLion, harborSeal } from '../src/sea-lion.ts'
import { bottom } from '../src/habitat.ts'
import { sites } from '../src/world.ts'

// Check actual rendered transforms. The fish mesh points along -X and the
// forked tail adds another 19 percent to the length of the main body.
function seaFixture() {
  const sea: Sea = Object.create(Sea.prototype)
  sea.u = {}
  sea.mats = new Map()
  return sea
}
const m = new T.Matrix4(), pos = V(), v = V(), nose = V()
let samples = 0
for (const [id, maxLength] of [
  [1, .286], [2, .16], [3, .32], [9, .286], [30, .30], [31, .31], [38, .16],
  [8, .286], [29, .841], [43, .286], [45, .661], [46, .961],
  [44, .22], [47, .58], [64, .5], [70, .31],
]) {
  const site = sites[id]
  const swimmer = V(0, -5, -.1)
  const view = {
    scene: new T.Scene(), dive: { site, target: 10, v: 0 }, sea: seaFixture(),
    player: { root: { position: swimmer } }, low: false, school: (_t: number, _depth: number) => {},
  }
  fishSchool(view)
  const school = view.scene.children[0]
  assert(school instanceof T.InstancedMesh)
  const bounds = new T.Box3().setFromBufferAttribute(school.geometry.attributes.position)
  const span = bounds.max.x - bounds.min.x
  const last = Array.from({ length: school.count }, () => V())
  for (let frame = 0; frame <= 300; frame++) {
    const t = frame * .2
    view.school(t, 5)
    for (let i = 0; i < school.count; i++) {
      school.getMatrixAt(i, m)
      pos.setFromMatrixPosition(m)
      nose.setFromMatrixColumn(m, 0).negate()
      assert(nose.length() * span < maxLength, site.name + ' length')
      assert(pos.y < 0 && pos.y > -site.max, site.name + ' habitat')
      if (id === 1 && i%4 < 3) {
        const along = -Math.sin(dahabAxis)*pos.x - Math.cos(dahabAxis)*pos.z
        const across = Math.cos(dahabAxis)*pos.x - Math.sin(dahabAxis)*pos.z
        assert(along > 4 && along < 8.25 && Math.abs(across) < 5.25, 'Outside the saddle approach')
        // Three runs of fusiliers, one above the other. The goldies of this
        // reef keep to their corals and are checked in reef-fish.ts.
        assert(nose.length() * span > .15, 'Undersize fusilier')
        const layer = pos.y + 5.15 + 1.15*(i%4)
        assert(layer > -1.5 && layer < 1.5, 'Fusilier left its run')
      }
      assert(m.determinant() > 0)
      if (frame) {
        v.subVectors(pos, last[i])
        assert(v.dot(nose) > 0, site.name + ' reversing')
        assert(v.length() < .64, site.name + ' jump')
        samples++
      }
      last[i].copy(pos)
    }
  }
  const before = school.instanceMatrix.array.slice()
  // A swimmer crossing the path divides the school. A rewind, or a return
  // to the same camera with the swimmer elsewhere, must reset every member.
  const center = last[0]
  nose.setFromMatrixColumn(m.fromArray(before, 0), 0).normalize()
  for (const direction of [-1, 1]) {
    swimmer.copy(center).addScaledVector(nose, direction * .48)
    view.school(60, 5)
    school.getMatrixAt(0, m)
    pos.setFromMatrixPosition(m)
    assert(pos.distanceTo(center) > .5, site.name + ' no response')
    assert(pos.distanceTo(swimmer) > .9, site.name + ' contact')
  }
  swimmer.set(0, -5, -.1)
  view.school(32, 5)
  view.school(60, 5)
  assert.deepEqual(school.instanceMatrix.array, before)
}
console.log('PASS ·', samples, 'forward fish samples, full fork length, head-on and following passes, rewind')

// Rays and sharks anticipate the bank. Check the tips of the moving fins
// against the true bed, and reject sudden changes in the direction of travel.
let clips = 0
for (const zone of [0, 1]) {
  const view = {
    zone, scene: new T.Scene(), sea: seaFixture(), shadows: [V(), V(), V()],
    animals: [] as { root: T.Group }[], swim(_t: number) {},
  }
  wildlife(view)
  const prev = V(), tangent = V()
  for (const i of [1, 2]) {
    for (let j = 0; j < 2400; j++) {
      const t = j * .05
      animalAt(zone, i, t, pos)
      animalAt(zone, i, t + .05, tangent).sub(pos)
      if (j > 0) assert(tangent.angleTo(prev) < .085, 'abrupt pitch on the bank')
      prev.copy(tangent)
      if (j % 10 !== 0) continue
      view.swim(t)
      const root = view.animals[i].root
      root.updateMatrixWorld(true)
      root.traverse(part => {
        if (!(part instanceof T.Mesh)) return
        const attr = part.geometry.attributes.position
        for (let k = 0; k < attr.count; k += 5) {
          v.fromBufferAttribute(attr, k).applyMatrix4(part.matrixWorld)
          if (v.y + bottom(v.x, v.z, zone) < 0) clips++
        }
      })
    }
  }
}
assert.equal(clips, 0, 'fin or tail below reef')
console.log('PASS · two-minute reef patrols, continuous headings and wing clearance')

// Measure the animal after object scaling, with the flexible disc at rest.
// A near pass should change the bank without breaking the finder lock.
const survey = {
  zone: 1, scene: new T.Scene(), sea: seaFixture(), shadows: [V(), V(), V()],
  animals: [] as { root: T.Group }[], swim(_t: number) {},
  swimmer: { pos: V(0, 90, 0), subjects: Array.from({ length: 3 }, () => ({ clock: 3, alarm: 0 })) },
}
wildlife(survey)
const ray = survey.animals[1].root, ori = ray.quaternion.clone(), center = ray.position.clone()
const size = new T.Box3(), inverse = ori.clone().invert()
ray.updateMatrixWorld(true)
ray.traverse(part => {
  if (!(part instanceof T.Mesh)) return
  const attr = part.geometry.attributes.skinRest ?? part.geometry.attributes.position
  for (let k = 0; k < attr.count; k++) {
    v.fromBufferAttribute(attr, k).applyMatrix4(part.matrixWorld).sub(center).applyQuaternion(inverse)
    size.expandByPoint(v)
  }
})
const span = size.getSize(V())
assert(span.z > .28 && span.z < .31 && span.x > .67 && span.x < .71, 'fantail dimensions ' + span.toArray())
survey.swimmer.subjects[1].alarm = .91
for (const side of [-1, 1]) {
  survey.swimmer.pos.copy(center).add(v.set(0, 0, side * 2).applyQuaternion(ori))
  survey.swim(3)
  assert(ray.position.equals(center))
  assert(ray.quaternion.angleTo(ori) > .12, 'evasion towards ' + side)
}
console.log('PASS · blue-spotted ray dimensions and response to close passes')

// A seal or sea lion can look up at a diver just off its shoulder, then
// return to neutral when the diver leaves or the player rewinds a replay.
for (const species of [seaLion, harborSeal]) {
  const player = { root: { position: V(0, 90, 0) } }
  const view = { scene: new T.Scene(), sea: seaFixture(), player, low: true }
  const advance = species(view)
  advance(11, 5)
  const swimmer = view.scene.children[0]
  assert(swimmer instanceof T.Mesh)
  const gaze = swimmer.material.uniforms.gaze.value
  assert.equal(gaze.length(), 0)
  for (const side of [-1, 1]) {
    player.root.position.copy(swimmer.position).add(v.set(1, .8, side * 1.42).applyQuaternion(swimmer.quaternion))
    advance(11, 5)
    assert(gaze.x * side > .2 && gaze.y > .1, swimmer.name + ' glance')
  }
  player.root.position.set(0, 90, 0)
  advance(11, 5)
  assert.equal(gaze.length(), 0)
}
console.log('PASS · La Jolla sea lion and harbor seal look towards a nearby swimmer')
