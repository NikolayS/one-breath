import assert from 'node:assert/strict'
import { Box3, Group, Matrix4, Mesh, MeshBasicMaterial, Ray, Vector3 } from 'three'
import { carabiner } from '../src/lanyard.ts'
import { clipRadius } from '../src/tether.ts'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { shoreDepth } from '../src/habitat.ts'
import { ascentDemo, demo, timeline, Film, inspect } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, gear, loadout } from '../src/equipment.ts'
import { eliteProfile } from '../src/training.ts'
import { SurfacePlan } from '../src/at-buoy.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { probePalm, tubeClearance } from './buoy-contact.ts'

const fittings = { CWT: 'wrist', CWTB: 'wrist', VWT: 'wrist', SKA: 'wrist', NLT: 'wrist', FIM: 'ankle', CNF: 'waist' }
const world = cameraScene(0)
// Check the rendered, tilted frame and its locking sleeve against the
// widest tape. The cable must enter the steel at its narrow end.
const steel = new MeshBasicMaterial()
world.ring = carabiner(new Group(), steel, new MeshBasicMaterial())
world.ring.updateMatrixWorld(true)
const eyePoint = new Vector3(clipRadius, 0, 0), vertex = new Vector3()
let socket = Infinity
world.ring.traverse(part => {
  if (!(part instanceof Mesh)) return
  const positions = part.geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld)
    assert(Math.hypot(vertex.x, vertex.z) > .0121, 'clip intersects the depth tape')
    if (part.material === steel) socket = Math.min(socket, vertex.distanceTo(eyePoint))
  }
})
assert(socket < .0061, 'cable misses the carabiner')
const { player, cord, ring, lineGroup } = world
const { root, suit } = player
lineGroup.add(ring)
const position = cord.geometry.attributes.position
const path = Array.from({ length: 19 }, () => new Vector3())
const inverse = new Matrix4(), bounds = new Box3(), ray = new Ray()
const vector = new Vector3(), hit = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3()
const { attributes, index } = suit.mesh.geometry
const vertices = new Float32Array(attributes.position.count * 3)
let frames = 0

// Compare the centre of the rendered cable against actual moving suit
// triangles. A joint-distance test misses the cable cutting through a hip.
function clearOfBody(label) {
  skin(suit, null, vertices)
  inverse.copy(root.matrixWorld).invert()
  bounds.makeEmpty()
  for (const p of path) bounds.expandByPoint(p.applyMatrix4(inverse))
  const { min, max } = bounds
  for (let i = 0; i < index.count; i += 3) {
    a.fromArray(vertices, index.getX(i) * 3)
    b.fromArray(vertices, index.getX(i + 1) * 3)
    c.fromArray(vertices, index.getX(i + 2) * 3)
    if (Math.min(a.x,b.x,c.x) > max.x || Math.max(a.x,b.x,c.x) < min.x ||
        Math.min(a.y,b.y,c.y) > max.y || Math.max(a.y,b.y,c.y) < min.y ||
        Math.min(a.z,b.z,c.z) > max.z || Math.max(a.z,b.z,c.z) < min.z) continue
    for (let j = 1; j < path.length; j++) {
      ray.origin.copy(path[j-1])
      const length = ray.direction.subVectors(path[j], ray.origin).length()
      ray.direction.normalize()
      if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(ray.origin) < length) {
        const part = suit.list[attributes.joints.getX(index.getX(i))].name
        assert.fail(label + ' cable inside ' + part)
      }
    }
  }
}

function check(d, time, detailed = false) {
  // A pool scene never constructs the depth rig.
  world.ring = d.pool ? undefined : ring
  world.cord = d.pool ? undefined : cord
  world.dive = d
  world.time = time
  world.render(0)
  frames++
  const point = d.drift ? undefined : fittings[d.code]
  const label = d.code + ' ' + d.phase + ' ' + time.toFixed(3)
  assert.equal(player.linePoint, point, label)
  assert.deepEqual(Object.keys(player.lineFittings).filter(key => player.lineFittings[key].mount.visible),
    point ? [point] : [], label)
  assert.equal(!!world.cord?.visible, !!point, label)
  assert.equal(!!world.ring?.visible, !!point, label)
  if (!point) return
  for (const [i, p] of path.entries()) {
    p.fromBufferAttribute(position, i * 7).lerp(vector.fromBufferAttribute(position, i * 7 + 3), .5)
    assert.ok(Number.isFinite(p.lengthSq()), label)
  }
  const { eye, mount } = player.lineFittings[point]
  assert.ok(eye.getWorldPosition(vector).distanceTo(path[0]) < .0001, label)
  if (point === 'waist') assert.equal(mount.parent, player.waist)
  if (point === 'ankle') {
    const leg = player.legs[0]
    const along = vector.subVectors(leg.b, leg.c).normalize()
    const offset = a.subVectors(mount.position, leg.c)
    assert.ok(Math.abs(offset.dot(along) - .068) < .0001, label)
  }
  assert.ok(world.diveLine.sample(-ring.position.y, vector).distanceTo(ring.position) < .0001, label + ' off line')
  assert.ok(ring.localToWorld(vector.set(.041,0,0)).distanceTo(path.at(-1)) < .0001, label)
  assert.ok(ring.position.y <= -.59 && ring.position.y >= -d.target + .14, label)
  if (detailed) clearOfBody(label)
}

// The mask is upside down, but gravity isn't. Stop on an uncleared
// equalization at Dean's and compare the two fittings in world space.
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const opts = { code, target: 20, site: sites[0], assist: false }
  const wait = new Dive(opts), tape = new Film()
  wait.phase = 'down'
  wait.d = wait.best = wait.peakDepth = 9.6
  wait.t = 14
  const offset = () => ring.position.y - player.lineFittings[player.linePoint].eye.getWorldPosition(vector).y
  const samples: number[][] = []
  for (let i = 0; i < 270; i++) {
    wait.tick(1/90, false)
    tape.take(wait, wait.cycle)
    if (i % 6) continue
    check(wait, wait.t, true)
    assert.equal(wait.d, 9.6)
    assert.equal(wait.v, 0)
    const dy = offset()
    if (!i) assert(dy > .5, code + ' snapped to the bottom of its travel')
    else assert(Math.abs(dy - samples.at(-1)[1]) < .09, code + ' slider jumped')
    samples.push([wait.t, dy])
  }
  assert(offset() < -.7, code + ' clip floated above a stationary diver')
  // Let the missed EQ trigger the automatic turn. The right wrist
  // rotates above the grip and the cord needs to pass outside it.
  for (let i = 0; i < 330; ++i) {
    wait.tick(1/90, false)
    if (wait.up && i % 2 === 0) check(wait, wait.t, true)
  }
  assert(wait.up)
  const replay = new Dive(opts)
  for (const [t, dy] of samples.reverse()) {
    inspect(replay, tape.frames, t)
    check(replay, t)
    assert(Math.abs(offset() - dy) < .055, code + ' scrub changed the position of the slider')
  }
}
const state = fresh()
let d = new Dive({ code: 'CWTB', target: 15, site: sites[2] })
check(d, 1)
for (const code of ['FIM', 'CNF', 'CWT', 'CWTB']) {
  const plan = new SurfacePlan(d, state)
  plan.discipline(code)
  assert.equal(d.e.lanyard, fittings[d.code])
  check(d, 1.1)
  d = plan.build().next
  for (let i = 0; i <= 20; i++) {
    d.rest = i / 20
    check(d, 1.2, true)
  }
  d.rest = 0
  d.drift = new SurfaceSwim(d, world)
  check(d, 2)
  d.drift = null
  check(d, 3)
}
for (const [code, event] of Object.entries(events)) {
  if (event.pool) {
    check(new Dive({ site: sites[4], code, target: 100 }), 2)
    continue
  }
  const movie = timeline(demo(code, 2, 15, {}))
  d = new Dive({ site: sites[2], code, target: 15 })
  for (let n = 0; n <= (movie.end - movie.start) * 30; n++) {
    const t = movie.start + n / 30
    movie.sample(d, t)
    check(d, t + 4, !d.sled)
  }
}
// Hanging on the plate folds the legs up against the cable. Short of the plate
// the slider drops past an arm or a foot that is on its way up.
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) for (const early of [0, 6, 12, 24]) {
  const log = early ? ascentDemo({ code, site: 2, target: 40, early, system: 'AIDA' }) :
    demo(code, 2, 40, {}, undefined, undefined, 0, 2)
  const movie = timeline(log), dive = new Dive({ site: sites[2], code, target: 40 })
  const turn = early ? log.film.find(f => f[9] > 0)[9] / 100 : log.film.find(f => f[6] === 2)[0] / 1000
  for (let n = early ? 0 : -75; n <= 90; n++) {
    movie.sample(dive, turn + n / 30)
    check(dive, turn + n / 30, true)
  }
}
// Sample more densely as the wrist rolls from the buoy onto the mask.
// Check the quick NLT arrival even though we skip the sled's own grip
// in the full descent sweep above. A different cover shifts both arms.
for (const buoyModel of [0, 2, 3, 4]) for (const code of ['CWTB', 'NLT']) {
  const perks = { buoyModel }
  const movie = timeline(demo(code, 31, 15, perks))
  const dive = world.dive = new Dive({ site: sites[31], code, target: 15, perks })
  const palmGap = probePalm(world)
  const tubeGap = tubeClearance(perks)
  function clearOfTube() {
    // A straight segment can pass inside the curved cover even if both
    // of its end rings clear the fabric. Include the cable radius.
    for (let i = 1; i < path.length; i++) {
      for (let j = i === 1 ? 0 : 1; j <= 6; j++) {
        vector.lerpVectors(path[i - 1], path[i], j / 6)
        const gap = tubeGap(world.buoy.worldToLocal(vector))
        assert(gap > .0037, code + ' cable clips tube ' + buoyModel + ' at ' + world.time)
      }
    }
  }
  // Read the path in world space before the triangle test moves the
  // cable into the suit's coordinate system.
  dive.phase = 'down'
  for (let i = 0; i <= 60; ++i) {
    if (i) dive.tick(1/60, true)
    check(dive, 1 + i/60)
    clearOfTube()
    clearOfBody(code + ' launch ' + i)
    assert(palmGap() >= 0, code + ' clips buoy ' + buoyModel + ' on launch at ' + i)
  }
  for (let i = -45; i <= 150; ++i) {
    const t = movie.finish + i / 60
    movie.sample(dive, t)
    check(dive, t - movie.start + 8)
    clearOfTube()
    clearOfBody(code + ' return ' + i)
    if (i < 0) assert(palmGap() >= 0, code + ' clips buoy ' + buoyModel + ' on ascent at ' + i)
  }
}
// A held stroke can be anywhere in its recovery when the diver moves
// sideways to reach the buoy. Sample several final-pull timings.
for (const target of [10, 15, 20, 25, 30, 35, 40]) {
  const cnf = new Dive({ site: sites[2], code: 'CNF', target, assist: true })
  const strokes = strokeControl(cnf)
  cnf.start()
  let steps = 0
  while (!cnf.finished && cnf.phase !== 'protocol' && steps++ < 90 * 120) {
    if (cnf.fillDue) assert(cnf.chargeFill())
    if (cnf.phase === 'plate') cnf.turn()
    strokes.tick(cnf, 1 / 90, true)
    if (cnf.up && cnf.d < 3) check(cnf, steps / 90, true)
  }
  assert.equal(cnf.phase, 'protocol')
}

function atPlate(code, target = 90, site = sites[1]) {
  const dive = new Dive({ code, site, target })
  dive.d = dive.best = dive.peakDepth = target
  dive.t = 140
  dive.phase = 'plate'
  dive.turn()
  return dive
}

// Reproduce a missed first stroke and the subsequent recovery in each rig.
// Measure the rendered tube, including its bow, independently of the solver.
for (const code of Object.keys(fittings)) {
  const dive = atPlate(code)
  const film = new Film()
  let slack = false, stopped = false, crossed = false
  for (let i = 1; i <= 90 * 12; i++) {
    const previous = dive.d
    dive.tick(1 / 90, i > 7 * 90)
    film.take(dive, dive.cycle)
    assert.equal(dive.best, 90)
    if (previous < 90 && dive.d >= 90) {
      assert(dive.sinking && dive.v > .25)
      crossed = true
    }
    // The cable hangs free once the turn is over, on the turn's own clock.
    if (i < 165 * dive.turnPace || i % 3) continue
    const label = code + ' slip ' + (i / 90).toFixed(3)
    check(dive, dive.t)
    let length = 0
    for (let j = 1; j < path.length; j++) {
      length += path[j].distanceTo(path[j - 1])
      // Include the edges of both discs and the radius of the cord.
      for (let k = 0; k <= 4; k++) {
        vector.lerpVectors(path[j - 1], path[j], k / 4)
        if (Math.abs(vector.y + 90.966) < .027)
          assert(Math.hypot(vector.x, vector.z + .49) > .29, label + ' cable in plate')
      }
    }
    const chord = path[0].distanceTo(path.at(-1))
    assert(Math.abs(length - dive.rig.length) < .003, label + ' length ' + length)
    if (dive.sinking && length - chord > .05) slack = true
    if (code === 'SKA' && dive.atBottomStop) {
      stopped = true
      // The diver stands on the slab. The clip rests on the stopper
      // beneath the grip, with slack in the lanyard.
      assert(dive.buoyancy < 0 && path.at(-1).y < path[0].y)
      assert(Math.abs(ring.position.y + 90 - .14) < .0001 && length - chord > .3, label + ' stone took no load')
      assert(Math.abs(dive.d - 89.556) < .005)
    } else if (dive.atBottomStop) {
      stopped = true
      assert(dive.buoyancy < 0 && path.at(-1).y > path[0].y)
      assert(Math.abs(ring.position.y + 90 - .14) < .0001)
      assert(Math.abs(chord - dive.rig.length) < .0001, label + ' loose under load')
    }
    clearOfBody(label)
  }
  assert((code === 'SKA' ? !crossed : crossed) && slack && stopped, code + ' missed load transition')
  assert.equal(dive.peakDepth, dive.rig.bottom)
  assert(dive.up && dive.d < 89 && dive.heldAtBottom === 0, code + ' recovery')
  const replay = new Dive({ code, target: 90, site: sites[1] })
  for (const offset of [6, 11, 6]) {
    inspect(replay, film.frames, 140 + offset)
    check(replay, replay.t)
    assert.equal(replay.atBottomStop, offset === 6)
    if (replay.atBottomStop) {
      const slack = dive.rig.length - path[0].distanceTo(path.at(-1))
      assert(code === 'SKA' ? slack > .1 : Math.abs(slack) < .0001)
    }
  }
}
// Away from the stopper the clip can trail in either direction on
// the same ascent. Buoyancy alone does not tell us which way it moves.
const reversing = atPlate('CWT')
for (let i = 0; i < 90 * 11; i++) reversing.tick(1 / 90, true)
check(reversing, reversing.t, true)
assert(reversing.v < -.5 && reversing.d < 84)
const eye = player.lineFittings.wrist.eye
assert(ring.position.y < eye.getWorldPosition(vector).y)
for (let i = 0; i < 90 * 6; i++) reversing.tick(1 / 90, false)
assert(reversing.sinking && reversing.d < 87)
check(reversing, reversing.t, true)
assert(ring.position.y > eye.getWorldPosition(vector).y)

for (const dive of [atPlate('CWT'), atPlate('CWT', 40, sites[15]), atPlate('CWTB', 60, sites[31]), atPlate('CWT', 40, sites[9])]) {
  assert.equal(dive.rig.onFloor, dive.site.id !== 1)
  if (dive.site.indoor) assert(dive.rig.bottom + 1.57 <= dive.site.max)
  if (dive.site.id === 31) assert(dive.rig.bottom + 1.75 <= shoreDepth(.4, -1, 60))
  for (let i = 0; i < 90 * 20 && !dive.finished; i++) dive.tick(1 / 90, false)
  assert(dive.finished && dive.intervention && dive.card === 'red')
  assert(dive.heldAtBottom >= 6 && dive.heldAtBottom < 6.02)
  assert.equal(dive.best, dive.target)
  assert.equal(dive.peakDepth, dive.rig.bottom)
}
console.log('Lanyards · ' + frames + ' frames across buoy, turn, sink, stopper, recovery, replay, free swim and pool')

// At a deep turn, changing blades can change how long it takes to
// rise. It must never create thrust while waiting on the stopper.
for (const code of ['CWT', 'CWTB']) {
  const site = sites[1], target = 90, slot = code === 'CWT' ? 1 : 0
  const training = eliteProfile(code), blades = gear.filter(item => item.s === slot)
  const recovery: number[] = []
  for (const blade of blades) for (const flex of [-1, 0, 1]) {
    const kit = fresh()
    kit.equipped[slot] = blade.id
    kit.owned.push(blade.id)
    kit.tune = { flex }
    const { perks } = loadout(kit, events[code], site)
    for (const hz of [30, 60, 90, 120]) for (const restart of [false, true]) {
      const dive = new Dive({ code, site, target, perks, training })
      dive.d = dive.best = dive.peakDepth = target
      dive.t = 140
      dive.phase = 'plate'
      dive.turn()
      const label = [code, blade.id, flex, hz, restart].join('/')
      for (let tick = 1; tick <= 20 * hz && !dive.finished; tick++) {
        dive.tick(1 / hz, restart && tick > 7 * hz)
        if (tick === 7 * hz) assert(dive.atBottomStop, 'Missed stop ' + label)
        if (dive.d < target - 1) break
      }
      assert(dive.peakDepth === dive.rig.bottom && dive.best === target, 'Stop depth ' + label)
      if (restart) {
        assert(dive.up && dive.d < target - 1 && !dive.heldAtBottom, 'Failed restart ' + label)
        recovery.push(dive.t - dive.turnAt - 7)
      } else assert(dive.intervention && dive.card === 'red', 'Unpowered ascent ' + label)
    }
  }
  console.log(code, blades.length, 'blades ·', recovery.length, 'restarts and interventions · seconds to clear 1 m',
    Math.min(...recovery).toFixed(2), Math.max(...recovery).toFixed(2))
}
