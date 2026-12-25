// bun qa/strap.ts
// At the side of the hood a rigid mask can appear to come off cleanly
// while its rear straps pass through the head. Check both bands on each
// side during the lift and the transfer to the hand.
import assert from 'node:assert/strict'
import { DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { peelFrame, peelProgress, strapFall, strapPoint, strapSlack } from '../src/strap.ts'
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
const samples = [], keepers = []
const thickness = perks.optic ? .00110 : .00125
facegear.traverse(object => {
  const { geometry, userData } = object
  if (userData.keeper) keepers.push(object)
  if (geometry?.type !== 'TubeGeometry' || !userData.elastic) return
  const { path, radius, tubularSegments, radialSegments } = geometry.parameters
  const { position, normal } = geometry.attributes
  for (const side of [-1,1]) for (let i = 0; i <= 12; i++) {
    const u = .5 + side * (12-i)/24
    const vertex = Math.round(u * tubularSegments) * (radialSegments + 1)
    const rest = path.getPointAt(Math.round(u * tubularSegments) / tubularSegments)
    samples.push({ point: path.getPointAt(u), radius, rest, position, normal, vertex, radialSegments })
  }
})
assert.equal(samples.length, 52, 'Expected two bands sampled on both sides of the hood')
assert.equal(keepers.length, 2)
const anchors = samples.filter(({ point }) => point.z >= .153)
assert.equal(anchors.length, 4)
for (const { rest } of anchors) {
  const keeper = keepers.find(k => k.position.x * rest.x > 0)
  assert(keeper && rest.clone().sub(keeper.position).divide(keeper.scale).length() < .7,
    'The silicone band must end inside its buckle')
}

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
// Offset by one micron so the ray to the exact middle of each band
// does not run along the shared triangle edge at the back of the hood.
const center = V(1e-6, 0.742, 0.054)
const ray = new Raycaster()
// A minimum gap alone missed the strap floating a centimetre above
// the temple. Check both sides from the ear to the nape at rest.
for (const {point} of samples) {
  if (point.z > .096) continue
  ray.set(center,point.clone().sub(center).normalize())
  const gap = point.distanceTo(center) - ray.intersectObject(hood,false)[0].distance
  assert(gap > .0004 && gap < .003, 'Band to hood gap in mm ' + gap * 1000)
}
const toHead = new Matrix4()
const direction = V()
function checkVertices() {
  const { remove } = strokePose(dive, 0, world.time)
  const lift = peelProgress(remove), slack = strapSlack(remove)
  const pose = peelFrame(lift, !!perks.optic)
  assert(Math.abs(facegear.position.y - pose.y) < .00001)
  const fall = strapFall(remove, player.root.quaternion, heldMask.quaternion)
  const deform = point => strapPoint(point.clone(), lift, origin, false, slack, pose, fall)
  for (const { rest, position, normal, vertex, radialSegments, radius } of samples) {
    const actual = V().fromBufferAttribute(position, vertex)
      .lerp(V().fromBufferAttribute(position, vertex + radialSegments/2),.5)
    const expected = deform(rest)
    if (rest.z >= .153) assert(actual.distanceTo(rest) < 2e-6, 'Strap pulled out of the buckle')
    if (slack > .98 && rest.z < .024) {
      // The free end can swing off the centreline. Check the width
      // between corresponding left and right rings as it swings.
      const opposite = position.count - 1 - vertex - radialSegments
      const x = (position.getX(opposite) + position.getX(opposite + radialSegments/2)) * .5
      assert(Math.abs(actual.x - x) <= .6 * Math.abs(rest.x) + 1e-6)
    }
    assert(actual.distanceTo(expected) < 0.000002, 'Strap deformation did not reach the mesh')
    for (let j=vertex; j<vertex+radialSegments; j++) {
      const outward=V().fromBufferAttribute(position,j).sub(actual)
      // A flat tape has the section of a superellipse of order 5.5. Its
      // normal is the gradient there, even as the band twists off the hood.
      const a = (j-vertex)*2*Math.PI/radialSegments
      const x = Math.abs(Math.cos(a))**(1/2.75), y = Math.abs(Math.sin(a))**(1/2.75)
      const n = V().fromBufferAttribute(normal,j)
      assert(Math.abs(outward.length()-Math.hypot(thickness*x,radius*y))<2e-6, 'Rubber section pinched')
      assert(Math.abs(n.length()-1)<1e-5, 'Normal lost its unit length')
      assert(Math.abs(outward.dot(n)-1/Math.hypot(x**4.5/thickness,y**4.5/radius))<2e-6, 'Elastic normal detached')
    }
  }
  // Each slack loop should round off smoothly behind the head, with
  // no crease or reversal at the join between its two halves.
  if (slack > .16) {
    for (const {position, vertex, radialSegments} of anchors) {
      if (vertex !== 0) continue
      const stride=radialSegments+1
      const centers = Array.from({length:position.count/stride}, (_,i) =>
        V().fromBufferAttribute(position,i*stride)
          .lerp(V().fromBufferAttribute(position,i*stride + radialSegments/2),.5))
      const tangents = centers.slice(1).map((p,i)=>p.clone().sub(centers[i]).normalize())
      for (let i=1; i<tangents.length; i++) {
        const a=tangents[i-1].angleTo(tangents[i])
        assert(a < Math.PI/7, 'Sharp kink in hanging strap at ring ' + i)
      }
    }
  }
  return deform
}
let worst = Infinity, when = 0, jump = 0, hits = 0, frames = 0
let swivel = 0, thumbBend = 0, drift = 0, vertical = 1, hanging = 0
const lastMask = heldMask.quaternion.clone()
const pad = perks.optic ? V(-.021,.720,.1856) : V(-.026,.721,.1887)
let transferred = false
let releasing = 0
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
  // Check both loops before the hand takes over. A loop can hang
  // correctly after transfer and still stick out like a rod on the way.
  const at = (i: number) => {
    const { position, vertex } = samples[i]
    return V().fromBufferAttribute(position, vertex).sub(origin).applyMatrix4(mask.matrixWorld)
  }
  const { remove } = strokePose(dive, 0, world.time)
  if (remove >= .79 && remove < .86) {
    for (const i of [0,26]) {
      const down = at(i).lerp(at(i+13), .5).sub(at(i+12))
      assert(down.length() > .12 && down.length() < .16, 'Loop collapsed or stretched during lift')
      assert(down.y > .58*down.length(), 'Elastic remained horizontal until handover')
    }
    releasing++
  }
  if (heldMask.visible) {
    // At handover the rear elastic should already hang below both
    // buckles. Test the rendered tubes in world space, independently
    // of the slack curve and regardless of the swivel of the mask.
    if (!transferred) for (let i=0; i<samples.length; i+=13) {
      const fall = at(i).y - at(i+12).y
      assert(fall > .04 && fall < .14, 'Elastic drop at transfer in metres '+fall)
    }
    const [thumb] = player.arms[0].fingers
    const contact = thumb[2].to.clone().applyMatrix4(player.root.matrixWorld)
    const target = pad.clone().sub(origin).applyMatrix4(mask.matrixWorld)
    drift = Math.max(drift, contact.distanceTo(target))
    const segments = thumb.map(joint => joint.to.clone().sub(joint.pos))
    thumbBend = Math.max(thumbBend, segments[1].angleTo(segments[2]))
    if (transferred) swivel = Math.max(swivel, lastMask.angleTo(mask.quaternion) * 60)
    lastMask.copy(mask.quaternion)
    if (elapsed > (perks.optic ? 3.74 : 2.61)) {
      // Measure the rendered bands in world space. Their midpoint
      // should now hang below the two keepers as the wrist rolls.
      for (const i of [0,26]) {
        const buckle = at(i).lerp(at(i+13), .5)
        const down = buckle.sub(at(i+12))
        vertical = Math.min(vertical, down.y / down.length())
        hanging++
      }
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
    if (gap < -thickness) hits++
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
assert(releasing >= 4, 'Missed the interval when the loop recoils')
assert(worst > .0004 && worst < .0024, 'The strap centre line must clear the hood without floating')
assert.equal(hits, 0, 'A complete strap cross section sank into the hood')
assert(jump < 0.06, 'A strap jumped more than 6 cm in a single frame')
console.log('Carried frame', { drift, thumbBend, swivel, vertical, hanging })
assert(drift < .002, 'Thumb slipped off the lower rim')
assert(thumbBend < 1.16, 'Over-flexed the last thumb joint')
assert(swivel < 5, 'Mask whipped around during handover')
assert(hanging >= 24 && vertical > .94, 'Rubber loops stayed rigid on the tilted frame')
