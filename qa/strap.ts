// bun qa/strap.ts
// At the side of the hood a rigid mask can appear to come off cleanly
// while its rear straps pass through the head. Check both bands on each
// side during the lift and the transfer to the hand.
import assert from 'node:assert/strict'
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { peelFrame, peelProgress, strapPoint, strapSlack } from '../src/strap.ts'
import { strokePose } from '../src/diver.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { FLUID } from '../src/eyewear.ts'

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
  const { position, normal } = geometry.attributes
  for (let i = 0; i <= 12; i++) {
    const vertex = Math.round((i / 12) * tubularSegments) * (radialSegments + 1)
    const rest = path.getPointAt(Math.round((i / 12) * tubularSegments) / tubularSegments)
    samples.push({ point: path.getPointAt(i / 12), radius, rest, position, normal, vertex, radialSegments })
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
function checkVertices() {
  const { remove } = strokePose(dive, 0, world.time)
  const lift = peelProgress(remove), slack = strapSlack(remove)
  const pose = peelFrame(lift, !!perks.optic)
  assert(Math.abs(facegear.position.y - pose.y) < .00001)
  const deform = point => strapPoint(point.clone(), lift, origin, false, slack, pose)
  for (const { rest, position, normal, vertex, radialSegments, radius } of samples) {
    const actual = V().fromBufferAttribute(position, vertex)
      .lerp(V().fromBufferAttribute(position, vertex + radialSegments/2),.5)
    const expected = deform(rest)
    if (slack > .98 && rest.z < .024) assert(Math.abs(actual.x) <= .3 * Math.abs(rest.x) + 1e-6)
    assert(actual.distanceTo(expected) < 0.000002, 'Strap deformation did not reach the mesh')
    for (let j=vertex; j<vertex+radialSegments; j++) {
      const outward=V().fromBufferAttribute(position,j).sub(actual)
      assert(Math.abs(outward.length()-radius)<2e-6, 'Rubber cross-section pinched')
      assert(outward.normalize().dot(V().fromBufferAttribute(normal,j))>.999, 'Elastic normal detached')
    }
  }
  return deform
}
let worst = Infinity, when = 0, jump = 0, hits = 0, frames = 0
let transferred = false
for (let frame = 0; frame <= 92; frame++) {
  const elapsed = (perks.optic ? 2.45 : 1.32) + frame / 60
  const time = movie.finish + elapsed
  movie.sample(dive, time)
  world.time = time - movie.start
  world.render(0)
  player.root.updateMatrixWorld(true)
  assert.notEqual(facegear.visible, heldMask.visible, 'Expected exactly one visible mask')
  const mask = facegear.visible ? facegear : heldMask
  toHead.copy(head.matrixWorld).invert().multiply(mask.matrixWorld)
  const deform = checkVertices()
  if (heldMask.visible && !transferred) {
    // At handover the rear elastic should already hang below both
    // buckles. Test the rendered tubes in world space, independently
    // of the slack curve and regardless of the swivel of the mask.
    const at = (i: number) => {
      const { position, vertex } = samples[i]
      return V().fromBufferAttribute(position, vertex).sub(origin).applyMatrix4(mask.matrixWorld)
    }
    for (let i=0; i<samples.length; i+=13) {
      const fall = at(i).y - at(i+12).y
      assert(fall > .04 && fall < .14, 'Elastic drop at transfer in metres '+fall)
    }
    transferred = true
  }
  for (const sample of samples) {
    const p = deform(sample.point)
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
  checkVertices()
}
console.log(
  frames + (perks.optic ? ' goggle' : ' mask') + ' frames · ' + samples.length + ' samples each · minimum centerline gap ' +
    (worst * 1000).toFixed(1) + ' mm at +' + when.toFixed(3) + ' s · largest step ' +
    (jump * 1000).toFixed(1) + ' mm',
)
assert(transferred && Number.isFinite(worst), 'Expected a mask release with measured clearance')
assert(worst > .0004 && worst < .0024, 'The strap centre line must clear the hood without floating')
assert.equal(hits, 0, 'A complete strap cross section sank into the hood')
assert(jump < 0.06, 'A strap jumped more than 6 cm in a single frame')
