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
  assert(damselfish instanceof T.InstancedMesh && damselfish.count === 7)
  assert(world.shoreFloor && world.animalPass && world.school)
  const triangles = bass.geometry.index.count / 3
  assert(triangles <= (low ? 760 : 1390), 'bass exceeded triangle budget')
  for (const attr of Object.values(bass.geometry.attributes) as T.BufferAttribute[]) {
    assert(attr.array.every(Number.isFinite))
  }
  const length = new T.Box3().setFromObject(bass).getSize(new T.Vector3()).x
  assert(length >= 1.3 && length <= 1.45)

  // An old adult has a deep trunk, a small eye, a heavy tail root and a low
  // spiny dorsal in front of taller soft rays. The body faces outward, the
  // lower jaw hangs from a hinge and the upper one stays with the skull.
  const { position, normal, fin } = bass.geometry.attributes
  let back = 0, belly = 0, girth = 0, root = 0, lid = 0, spines = 0, rays = 0, outward = 0, body = 0
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), part = fin.getX(i)
    if (part === 0) {
      back = Math.max(back, y); belly = Math.min(belly, y); girth = Math.max(girth, z)
      if (x < -.33) root = Math.max(root, y)
      if (x < .3 && Math.abs(z) > .03) { body++; if (z*normal.getZ(i) > 0) outward++ }
      const follows = fin.getW(i)
      assert(follows >= 0 && follows <= 1 && (follows === 0 || (x > .25 && y < .01)), 'jaw moved the skull')
      if (x > .49 && y < -.02) assert(follows > .9, 'chin left the jaw')
    }
    if (part === 5) lid = Math.max(lid, Math.abs(x-.3825))
    if (part === 2 && y > 0) {
      const rise = y - fin.getW(i)
      if (x > -.05) spines = Math.max(spines, rise)
      else if (x < -.16) rays = Math.max(rays, rise)
    }
  }
  assert(back-belly > .36 && girth*2 > .26 && root > .05, 'bass lost its bulk')
  assert(lid < .019 && lid > .015, 'eye out of scale')
  assert(rays > spines*1.25 && spines > .03, 'soft dorsal should stand above the spines')
  assert(outward > .97*body, 'body is wound inside out')
  // The two flanks share measurements. A different triangle diagonal on
  // one side used to hide part of the iris even before the cheek inflated.
  const face = new T.Mesh(bass.geometry, bass.material)
  for (const side of [-1, 1]) {
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -side))
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      ray.ray.origin.set(.3825 + .011 * Math.cos(a), .0545 + .010 * Math.sin(a), side * .2)
      const hit = ray.intersectObject(face)[0]
      assert(hit?.face && fin.getX(hit.face.a) === 5, 'iris buried in the cheek')
    }
  }

  const { turning, travel: swum } = (bass.material as T.ShaderMaterial).uniforms
  let bent = 0, lastBend = NaN, lastSwum = NaN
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
    // The trunk eases into its one turn and the stroke never runs backwards.
    bent = Math.max(bent, Math.abs(turning.value))
    if (i) {
      assert(Math.abs(turning.value-lastBend) < .012, 'body snapped into the turn')
      assert(swum.value >= lastSwum-1e-9 && swum.value-lastSwum < .09, 'tail beat jumped')
    }
    lastBend = turning.value
    lastSwum = swum.value
    last.copy(bass.position)
    for (const fish of [wrasse,damselfish]) for (let j = 0; j < fish.count; j++) {
      fish.getMatrixAt(j,matrix)
      p.setFromMatrixPosition(matrix)
      assert(p.y < -.8 && p.y > .6 - world.shoreFloor(p.x,p.z), 'fish hit terrain')
      closest = Math.min(closest,p.distanceTo(bass.position))
    }
  }
  assert(bent > .1 && bent <= .3, 'body stayed rigid through the turn')
  assert(visits===1 && near>60 && near<1600, 'one short visit per loop')
  assert(bodyGap>.25, 'bass silhouette clipped terrain')
  assert(line > 1.5 && clearance > 1.2, 'bass strayed into the line or ledge')
  assert(slowest > .05 && fastest < .87, 'bass stalled or accelerated abruptly')
  assert(closest > .85, 'smaller fish crossed bass')
  world.animalPass(10.2, target)
  bass.updateMatrix()
  const bend = turning.value, beat = swum.value
  const pose = bass.matrix.clone(), patrol = wrasse.instanceMatrix.array.slice()
  world.animalPass(31.6, target)
  world.animalPass(10.2, target)
  bass.updateMatrix()
  assert(pose.equals(bass.matrix) && turning.value === bend && swum.value === beat)
  assert.deepEqual(wrasse.instanceMatrix.array,patrol)
  releaseTree(scene)
  console.log(`PASS · ${target} m ${low ? 'low' : 'high'}, ${triangles} bass triangles, ${clearance.toFixed(2)} m minimum bed clearance`)
}
