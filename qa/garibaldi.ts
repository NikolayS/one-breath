// bun qa/garibaldi.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { Sea } from '../src/ocean.ts'
import { fishSchool } from '../src/fish-school.ts'
import { sites } from '../src/world.ts'
import { shoreDepth } from '../src/habitat.ts'
import { casinoDepth } from '../src/catalina-bed.ts'

const matrix = new T.Matrix4(), p = new T.Vector3(), nose = new T.Vector3()
let frames = 0
for (const low of [true, false]) for (const [id, target, count, zone] of [
  [30, 10, 7], [30, 15, 7], [39, 10, 7], [39, 15, 7], [39, 20, 7],
  [70, 10, 3], [31, 10, 0], [31, 15, 0], [31, 20, 0], [31, 25, 0], [31, 30, 0],
  [31, 45, 0], [31, 65, 0], [39, 10, 10, 4], [31, 0, 0, 3],
]) {
  const scene = new T.Scene(), site = sites[id], sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  const shoreFloor = (x:number,z:number) => id === 39 ? casinoDepth(target,x,z) :
    id === 30 ? 18 : shoreDepth(x,z,target,id)
  const view = { scene, dive: { site, target }, sea, low, zone, shoreFloor, school(_t:number,_depth:number) {} }
  fishSchool(view)
  const fish = scene.getObjectByName('Garibaldi')
  if (id === 31 || id === 70) assert(scene.getObjectByName('School'), 'baitfish lost')
  if (!count) {
    assert(!fish, 'a garibaldi over bare sand')
    continue
  }
  assert(fish instanceof T.InstancedMesh && fish.count === count)
  const geo = fish.geometry
  assert(geo.index.count/3 <= (low ? 500 : 900))
  assert(geo.hasAttribute('fishId') && geo.hasAttribute('fin'))
  const {position, fin, normal} = geo.attributes
  const eyes = new Set<number>(), seams = new Map<number, T.Vector3>()
  for (let i = 0; i < position.count; i++) {
    const part = fin.getX(i), u = fin.getY(i), v = fin.getZ(i)
    if (part === 6 && v === 0) {
      const z = position.getZ(i)
      assert(Math.abs(z) > .095, 'cornea buried in cheek')
      eyes.add(Math.sign(z))
    }
    if (part === 0 && v === 0) seams.set(u, new T.Vector3().fromBufferAttribute(normal,i))
    if (part === 0 && v === 1) {
      assert(seams.get(u)?.equals(p.fromBufferAttribute(normal,i)), 'dorsal lighting seam')
      seams.delete(u)
    }
  }
  assert.equal(eyes.size, 2)
  // Adults carry tall rounded soft fins that reach past the tail root,
  // a blunt mouth and a deep oval body.
  const reach = [0,0,0,0], deep = new T.Box3(), snout = new T.Box3()
  for (let i = 0; i < position.count; i++) {
    const part = fin.getX(i)
    p.fromBufferAttribute(position,i)
    if (part === 2 || part === 3) reach[part] = Math.max(reach[part],p.x)
    if (part === 0) {
      deep.expandByPoint(p)
      if (p.x < -.45) snout.expandByPoint(p)
    }
  }
  assert(reach[2] > .36 && reach[3] > .36, 'short soft fins')
  assert(deep.max.y-deep.min.y > .42 && deep.max.y-deep.min.y < .46)
  assert(snout.max.y-snout.min.y > .1, 'beaked snout')
  assert.equal(seams.size, 0)
  const span = new T.Box3().setFromBufferAttribute(geo.attributes.position).getSize(p).x
  const prev = Array.from({length:count}, () => new T.Vector3())
  const heading = Array.from({length:count}, () => new T.Vector3()), side = new T.Vector3()
  let along = 0, turns = 0, leans = 0
  for (let k = 0; k <= 1200; k++) {
    view.school(k/15,target)
    for (let i=0; i<count; i++) {
      fish.getMatrixAt(i,matrix)
      assert(matrix.determinant() > 0)
      p.setFromMatrixPosition(matrix)
      nose.setFromMatrixColumn(matrix,0).negate()
      assert(nose.length()*span >= .2 && nose.length()*span <= .3)
      assert(p.y < -.62 && p.y > -30 && p.y > .22-shoreFloor(p.x,p.z),
        `habitat ${id} at ${target} m, fish ${i}, ${p.toArray()}`)
      assert(Math.hypot(p.x,p.z+.49)>1.38, `near line ${id} at ${target}m, fish ${i}, ${p.toArray()}`)
      if (k) {
        const travel = prev[i].subVectors(p,prev[i])
        assert(travel.dot(nose) > 0 && travel.length() < .056, 'reverse or jump')
      }
      // They hang level while they hover, and lean to the inside of a turn.
      nose.normalize()
      assert(Math.abs(nose.y) < .4, `fish ${i} stands on its ${nose.y>0 ? 'tail' : 'nose'} ${id} at ${target}m`)
      if (k) {
        const turn = heading[i].z*nose.x-heading[i].x*nose.z
        const lean = -side.setFromMatrixColumn(matrix,2).normalize().y
        along += turn*lean
        turns += turn*turn
        leans += lean*lean
      }
      heading[i].copy(nose)
      prev[i].copy(p)
      frames++
    }
  }
  assert(along/Math.sqrt(turns*leans) > .6, `they lean out of their turns ${id} at ${target}m, ${along/Math.sqrt(turns*leans)}`)
  const saved = fish.instanceMatrix.array.slice()
  view.school(2,1)
  view.school(80,target)
  assert.deepEqual(fish.instanceMatrix.array,saved)
}
// They sleep in the rock at night.
for (const id of [30, 39, 70]) {
  const scene = new T.Scene(), sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = { dusk: { value: 1 } }
  const view: any = { scene, dive: { site: sites[id], target: 10 }, sea, low: true, shoreFloor: () => 14 }
  fishSchool(view)
  view.school(3, 8)
  assert(!scene.getObjectByName('Garibaldi'), 'a garibaldi out at night')
}
console.log('PASS · Garibaldi across three California locations, both quality levels and two photo swims,', frames, 'samples')
