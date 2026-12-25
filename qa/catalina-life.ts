// bun qa/catalina-life.ts
// Trace an entire rare transit at all Casino Point line stations.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { Sea } from '../src/ocean.ts'
import { landmarks } from '../src/landmarks.ts'
import { fishSchool, releaseTree, type DiveScene } from '../src/scene.ts'

for (const target of [10, 15, 20]) for (const low of [true, false]) {
  const scene = new T.Scene(), sea = Object.create(Sea.prototype)
  sea.u = { t: { value: 0 } }
  sea.mats = new Map()
  sea.reefMaterial = () => new T.ShaderMaterial()
  const dive = new Dive({ site: sites[39], code: 'CWT', target })
  const world: Partial<Pick<DiveScene, 'animalPass' | 'school' | 'shoreFloor'>> &
    { scene: T.Scene, dive: Dive, low: boolean, sea: Sea } = { scene, sea, low, dive }
  landmarks(world)
  fishSchool(world)

  const bass = scene.getObjectByName('Giant sea bass')
  const wrasse = scene.getObjectByName('California sheephead')
  const damselfish = scene.getObjectByName('Garibaldi')
  assert(bass instanceof T.Mesh && !(bass instanceof T.InstancedMesh))
  assert(wrasse instanceof T.InstancedMesh && wrasse.count === 3)
  assert(damselfish instanceof T.InstancedMesh && damselfish.count === 10)
  assert(world.shoreFloor && world.animalPass && world.school)
  const triangles = bass.geometry.index.count / 3
  assert(triangles <= (low ? 850 : 1400), 'bass exceeded triangle budget')
  for (const attr of Object.values(bass.geometry.attributes) as T.BufferAttribute[]) {
    assert(attr.array.every(Number.isFinite))
  }
  const length = new T.Box3().setFromObject(bass).getSize(new T.Vector3()).x
  assert(length >= 1.3 && length <= 1.45)

  const last = new T.Vector3(), travel = new T.Vector3(), forward = new T.Vector3()
  const matrix = new T.Matrix4(), p = new T.Vector3()
  let clearance = Infinity, line = Infinity, closest = Infinity, slowest = Infinity, fastest = 0
  let visits=0, near=0, bodyGap=Infinity
  for (let i = 0; i <= 4800; i++) {
    const t = i / 20
    world.animalPass(t, target)
    world.school(t, target)
    const { x, y, z } = bass.position
    if (i && z<0 && last.z>=0) visits++
    if (Math.hypot(x,z)<7) near++
    line = Math.min(line, Math.hypot(x,z+.49))
    clearance = Math.min(clearance, y + world.shoreFloor(x,z))
    // Probe a conservative envelope around the head, tail and both fins
    // every quarter second, including the far section beyond visibility.
    if (i%5===0) {
      for (const dz of [-.78,0,.78]) for (const dx of [-.78,0,.78]) {
        bodyGap=Math.min(bodyGap,y-.46+world.shoreFloor(x+dx,z+dz))
      }
    }
    if (i) {
      travel.subVectors(bass.position, last)
      const speed = travel.length() * 20
      slowest = Math.min(slowest, speed)
      fastest = Math.max(fastest, speed)
      forward.set(1,0,0).applyQuaternion(bass.quaternion)
      assert(forward.dot(travel.normalize()) > .998, 'bass skated sideways in turn')
    }
    last.copy(bass.position)
    for (const fish of [wrasse,damselfish]) for (let j = 0; j < fish.count; j++) {
      fish.getMatrixAt(j,matrix)
      p.setFromMatrixPosition(matrix)
      assert(p.y < -.8 && p.y > .6 - world.shoreFloor(p.x,p.z), 'fish hit terrain')
      closest = Math.min(closest,p.distanceTo(bass.position))
    }
  }
  assert(visits===1 && near>60 && near<1600, 'one short visit per loop')
  assert(bodyGap>.25, 'bass silhouette clipped terrain')
  assert(line > 1.5 && clearance > 1.2, 'bass strayed into the line or ledge')
  assert(slowest > .05 && fastest < .87, 'bass stalled or accelerated abruptly')
  assert(closest > .85, 'smaller fish crossed bass')
  world.animalPass(10.2, target)
  bass.updateMatrix()
  const pose = bass.matrix.clone(), patrol = wrasse.instanceMatrix.array.slice()
  world.animalPass(31.6, target)
  world.animalPass(10.2, target)
  bass.updateMatrix()
  assert(pose.equals(bass.matrix))
  assert.deepEqual(wrasse.instanceMatrix.array,patrol)
  releaseTree(scene)
  console.log(`PASS · ${target} m ${low ? 'low' : 'high'}, ${triangles} bass triangles, ${clearance.toFixed(2)} m minimum bed clearance`)
}
