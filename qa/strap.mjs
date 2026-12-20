// node qa/strap.mjs
// At the side of the hood a rigid mask can appear to come off cleanly
// while its rear straps pass through the head. Check both bands on each
// side during the lift and the transfer to the hand.
import assert from 'node:assert/strict'
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster } from '../docs/assets/three.module.min.js'
import { Dive } from '../docs/engine.js'
import { demo, timeline } from '../docs/film.js'
import { V } from '../docs/ocean.js'
import { strapPoint } from '../docs/strap.js'
import { sites } from '../docs/world.js'
import { cameraScene } from './camera-scene.mjs'
import { FLUID } from '../docs/eyewear.js'

const perks = process.argv.includes('--goggles') ? { optic: FLUID, clip: 0x48e0e0 } : {}
const world = cameraScene(0, perks)
const { player } = world
const { head, facegear, heldMask, suit } = player
const origin = suit.bones.Head.start
const site = sites[2]
const code = 'CWTB'
const target = 30
const dive = (world.dive = new Dive({ site, code, target, system: 'AIDA', perks }))
const movie = timeline(demo(code, site.id, target, perks, 'AIDA'))

// The CPU scene retains the unbatched tubes. Sample their centerlines,
// including the ends on the frame and the seam behind the head.
const samples = []
facegear.traverse(({ geometry, userData }) => {
  if (geometry?.type !== 'TubeGeometry' || !userData.elastic) return
  const { path, radius, tubularSegments, radialSegments } = geometry.parameters
  const { position } = geometry.attributes
  for (let i = 0; i <= 12; i++) {
    const vertex = Math.round((i / 12) * tubularSegments) * (radialSegments + 1)
    const rest = V().fromBufferAttribute(position, vertex)
    samples.push({ point: path.getPointAt(i / 12), radius, rest, position, vertex })
  }
})
assert.equal(samples.length, 52, 'Expected four straps sampled at thirteen points each')

// Keep the actual hood triangles in bind coordinates. Restrict the ray
// test to the head so the diver's other limbs cannot obscure the surface.
const geometry = suit.mesh.geometry.clone()
const { index, attributes } = geometry
const triangles = []
for (let i = 0; i < index.count; i += 3) {
  const a = index.getX(i)
  if (attributes.position.getY(a) > 0.6) triangles.push(a, index.getX(i + 1), index.getX(i + 2))
}
geometry.setIndex(triangles)
const hood = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))
const center = V(0, 0.742, 0.054)
const ray = new Raycaster()
const toHead = new Matrix4()
const direction = V()
function checkVertices(lift) {
  for (const { rest, position, vertex } of samples) {
    const actual = V().fromBufferAttribute(position, vertex)
    const expected = strapPoint(rest.clone(), lift, origin)
    assert(actual.distanceTo(expected) < 0.000002, 'Strap deformation did not reach the mesh')
  }
}
let worst = Infinity, when = 0, jump = 0, hits = 0, frames = 0
let transferred = false
for (let frame = 0; frame <= 60; frame++) {
  const elapsed = (perks.optic ? 2.45 : 1.32) + frame / 60
  const time = movie.finish + elapsed
  movie.sample(dive, time)
  world.time = time - movie.start
  world.render(0)
  player.root.updateMatrixWorld(true)
  assert.notEqual(facegear.visible, heldMask.visible, 'Expected exactly one visible mask')
  const mask = facegear.visible ? facegear : heldMask
  transferred ||= heldMask.visible
  toHead.copy(head.matrixWorld).invert().multiply(mask.matrixWorld)
  const lift = facegear.position.y / 0.112
  checkVertices(lift)
  for (const sample of samples) {
    const p = strapPoint(sample.point.clone(), lift, origin)
    p.sub(origin).applyMatrix4(toHead).add(origin)
    if (sample.last) jump = Math.max(jump, sample.last.distanceTo(p))
    sample.last = p
    // The loose strap can swing down past the open base of the hood.
    if (p.distanceTo(center) > 0.18) continue
    ray.set(center, direction.subVectors(p, center).normalize())
    const surface = ray.intersectObject(hood, false)[0]
    assert(surface, 'Hood sample missed the head at +' + elapsed.toFixed(3) + ' s')
    const gap = p.distanceTo(center) - surface.distance
    if (gap < worst) {
      worst = gap
      when = elapsed
    }
    // Allow partial embedding of the rubber tube under tension.
    if (gap < -sample.radius) hits++
  }
  frames++
}
// Seeking backward must undo the deformation on the shared geometry.
for (const elapsed of [perks.optic ? 2.8 : 1.67, 0.5]) {
  movie.sample(dive, movie.finish + elapsed)
  world.time = movie.finish + elapsed - movie.start
  world.render(0)
  checkVertices(facegear.position.y / 0.112)
}
console.log(
  frames + (perks.optic ? ' goggle' : ' mask') + ' frames · ' + samples.length + ' samples each · minimum centerline gap ' +
    (worst * 1000).toFixed(1) + ' mm at +' + when.toFixed(3) + ' s · largest step ' +
    (jump * 1000).toFixed(1) + ' mm',
)
assert(transferred && Number.isFinite(worst), 'Expected a mask release with measured clearance')
assert.equal(hits, 0, 'A complete strap cross section sank into the hood')
assert(jump < 0.06, 'A strap jumped more than 6 cm in a single frame')
