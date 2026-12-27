import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { catchReach } from '../src/immersion.ts'
import { skin } from './skin.ts'
import { cameraScene } from './camera-scene.ts'
import { V } from '../src/ocean.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { Dive, events, linePull, pinchAmount, pullContact, turnAge } from '../src/engine.ts'
import { strokeSound } from '../src/sound.ts'
import { strokeControl } from '../src/glide.ts'
import { Film, inspect } from '../src/film.ts'
import { sites } from '../src/world.ts'

const w = cameraScene(0)
function swimmer(code, hz) {
  const d = (w.dive = new Dive({ code, target: 45, site: sites[1], assist: true }))
  const plan = strokeControl(d),
    tape = new Film()
  d.start()
  function step(held) {
    if (d.fillDue) assert(d.chargeFill())
    const before = d.cycle
    plan.tick(d, 1 / hz, held)
    assert(d.cycle >= before, 'Phases must be monotone for replay')
    tape.take(d, d.cycle)
    assert(!d.finished)
  }
  while (d.d < 15) step(true)
  return { d, plan, step, tape }
}
for (const code of ['FIM', 'CNF', 'CWT', 'CWTB'])
  for (const hz of [30, 60, 90, 120]) {
    const { d, plan, step } = swimmer(code, hz)
    let last
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < hz * 5; i++) step(false)
      assert.equal(d.freefall, 1)
      const phases = d.cycle * (code === 'FIM' ? 2 : 1)
      assert(Number.isInteger(phases))
      if (j) assert.equal(phases - last, 1, code + ' must complete exactly one tap')
      last = phases
      // Vary the idle period. Restart phase must be independent of its length.
      for (let i = 0; i < j * hz * 0.24; i++) step(false)
      assert.equal(phases, d.cycle * (code === 'FIM' ? 2 : 1))
      plan.press(d)
    }
  }

const { d, plan, step, tape } = swimmer('FIM', 90)
function draw(s, i) {
  w.dive = s
  w.time = s.t
  w.render(0)
  const arm = w.player.arms[i]
  // Measure slip relative to the same material point on the moving rope.
  // Track the centre of the grip between the opposing thumb and middle finger.
  const hand = w.player.root.localToWorld(arm.fingers[2][0].pos.clone().lerp(arm.fingers[0][2].pos, .5))
  const line = w.diveLine.sample(-hand.y, hand.clone())
  hand.x -= line.x
  hand.z -= line.z
  return hand
}
const stations = []
for (let n = 0; n < 4; n++) {
  for (let i = 0; i < (n ? 320 : 360); i++) step(false)
  assert.equal(d.freefall, 1)
  for (let i = 0; i < 2; i++) {
    const hand = draw(d, i)
    const pinch = d.pinchSide === w.player.arms[i].side ? pinchAmount(d) : 0
    if (pinch > 0.9) assert(Math.abs(hand.y + d.d + 0.63) < 0.1, 'Equalizing hand must reach the face')
    else if (pinch < .05) assert(hand.y > -d.d - 0.18, 'Resting hands must settle at the thighs')
    else assert(Math.abs(hand.y + d.d + .63 * pinch) < .18, 'Hand left its path between thigh and mask')
  }
  const side = Math.round(2 * d.cycle) % 2
  const phase = d.cycle
  plan.press(d)
  const samples = []
  while (d.cycle - phase < 0.28) {
    step(false)
    if (d.cycle - phase > 0.097 && d.cycle - phase < 0.211) {
      const pt = draw(d, side)
      samples.push({ t: d.t, point: pt, side, plant: d.plantDepth })
    }
  }
  assert(samples.length > 19)
  stations.push(samples)
}
const film = new Dive(d.opts)
let slip = 0,
  miss = 0,
  diff = 0
for (const group of stations.reverse()) {
  for (const { t, point, side, plant } of group.reverse()) {
    inspect(film, tape.frames, t)
    const pt = draw(film, side)
    slip = Math.max(slip, point.distanceTo(group[0].point))
    miss = Math.max(miss, Math.hypot(point.x, point.z + 0.49))
    diff = Math.max(diff, pt.distanceTo(point))
    assert(Math.abs(film.plantDepth - plant) <= 0.00051)
  }
}
console.log(
  'Alternating FIM catches · max slip, line offset, replay drift (mm)',
  ...[slip, miss, diff].map((v) => (1000 * v).toFixed(2)),
)
assert(slip < 0.014 && miss < 0.019 && diff < 0.014)

// Finish a descent under power and tap immediately, during the pivot
// or after it. A stroke spent while inverted never reaches the line.
let grip = 0, travel = 0
for (const hz of [30, 60, 90, 120]) for (const target of [20, 35])
  for (const delay of [0, .5, 1.55]) {
    const dive = new Dive({ code: 'FIM', site: sites[1], target, assist: true })
    const control = strokeControl(dive)
    dive.start()
    while (!dive.finished && dive.phase !== 'plate') {
      if (dive.fillDue) assert(dive.chargeFill())
      dive.tick(1 / hz, true)
    }
    assert.equal(dive.phase, 'plate')
    dive.turn()
    const start = Math.ceil(dive.cycle * 2) / 2
    let station, contact = 0
    for (let i = 0; i < 6 * hz; i++) {
      if (i === Math.ceil(hz * delay)) control.press(dive)
      control.tick(dive, 1 / hz, false)
      const age = turnAge(dive)
      if (age < .71) assert(dive.d === target && dive.v === 0, 'Rose before the support hand took the load')
      if (age > 1.21 && age < 1.35) assert(dive.v < -.32 / dive.turnPace, 'Lost the push into the first pull')
      if (dive.cycle - start <= .125 || dive.cycle - start >= .205) continue
      const point = draw(dive, start * 2 % 2)
      station ??= point
      grip = Math.max(grip, Math.hypot(point.x, point.z + .49))
      travel = Math.max(travel, point.distanceTo(station))
      contact += 1 / hz
    }
    assert(contact > .14, 'FIM lost the first catch')
    assert.equal(dive.cycle, start + .5, 'One tap should move exactly one hand')
  }
console.log('FIM ascent · max line offset and slip during catch (mm)', (grip * 1000).toFixed(1), (travel * 1000).toFixed(1))
assert(grip < .023 && travel < .018)

// The body is already rising when the fingers close. Off the plate the hand used
// to reach overhead, then wait for the line at the chest and pull half as far.
{
  const heights: number[] = [], hz = 60
  for (const [target, early] of [[10, 0], [20, 0], [40, 0], [75, 0], [40, 5], [40, 9], [40, 16], [40, 30]]) {
    const dive = new Dive({ code: 'FIM', site: sites[1], target, assist: true })
    const control = strokeControl(dive)
    dive.start()
    for (let i = 0; i < 200 * hz && !dive.up; i++) {
      if (dive.fillDue) assert(dive.chargeFill())
      if (dive.ears > .6 || dive.check > 1) dive.equalize()
      if (early ? dive.d >= early && !dive.braking : dive.phase === 'plate') dive.turn()
      control.tick(dive, 1 / hz, true)
    }
    // Whichever hand is free after the turn takes the first hold.
    const start = dive.catchCycle
    while (dive.cycle - start < .105) control.tick(dive, 1 / hz, true)
    const hand = draw(dive, start * 2 % 2)
    heights.push(hand.y - w.player.head.localToWorld(V(0, .1, .04)).y)
  }
  console.log('FIM first pull · grip over the mask after the plate and early turns (m)', heights.map(h => h.toFixed(2)).join(' '))
  assert(Math.min(...heights) > .12 && Math.max(...heights) < .4, 'The first pull after a turn started from the chest')
}

// Follow complete alternating strokes in both directions. Use a nose clip
// to isolate the line hand from the separate mask equalization animation.
const range = values => Math.max(...values) - Math.min(...values)
const intervals = [], glides = []
for (const hz of [30, 60, 90, 120]) {
  const dive = new Dive({ code: 'FIM', site: sites[2], target: 35, assist: true,
    perks: { optic: 1, clip: 0x34afff } })
  const control = strokeControl(dive)
  const seen = new Set()
  let samples = null, recorded = 0
  dive.start()
  for (let i = 0; i < hz * 120 && dive.phase !== 'protocol' && !dive.finished; i++) {
    if (dive.fillDue) assert(dive.chargeFill())
    if (dive.phase === 'plate') dive.turn()
    const hand = Math.floor(2 * dive.cycle)
    control.tick(dive, 1 / hz, true)
    if (dive.lineGlide) recorded += 1 / hz
    const next = Math.floor(2 * dive.cycle)
    if (hand !== next) {
      if (samples?.length) {
        const coast = samples.filter(s => s.glide)
        const side = hand % 2
        seen.add(dive.phase + side)
        intervals.push(samples.length / hz)
        glides.push(coast.length / hz)
        assert(samples.length / hz > 1.45, 'Rushed alternating hands')
        assert(coast.length / hz > .68, 'No sustained coast between hands')
        assert(coast[0].speed - coast.at(-1).speed > .25, 'Missing deceleration')
        assert(coast.at(-1).metres > .44, 'Held glide distance missing')
        assert(range(samples.map(s => s.hand)) > .91, 'Shortened the draw')
        for (const j of [0, 1]) {
          assert(range(coast.map(s => s.legs[j].ankle)) > .021, 'Ankle locked during the glide')
          assert(range(samples.map(s => s.legs[j].knee)) > .09, 'Rigid knee')
          assert(range(samples.map(s => s.legs[j].ankle)) > .055, 'Rigid ankle')
          assert(range(samples.map(s => s.legs[j].pitch)) > .08, 'Rigid foot')
        }
      }
      samples = dive.d >= 12 && dive.d <= 19 ? [] : null
    }
    if (!samples) continue
    draw(dive, next % 2)
    const { arms, legs } = w.player
    const f = dive.cycle % .5
    const lead = arms[1 - next % 2], trailing = arms[next % 2]
    const { Spine2, Hips } = w.player.suit.bones
    const turn = joint => -lead.side * V(0, 0, 1).applyQuaternion(joint.q).x
    if (f > .375 && f < .48) {
      // In the default view the far hand used to overlap the moving
      // line, giving the impression of a closed grip sliding down it.
      const knuckle = w.player.root.localToWorld(lead.fingers[2][0].pos.clone())
      const cable = w.diveLine.sample(w.lineGroup.position.y - knuckle.y, V()).add(w.lineGroup.position)
      w.camera.updateMatrixWorld()
      const distance = knuckle.distanceTo(cable)
      const gap = Math.abs(knuckle.project(w.camera).x - cable.project(w.camera).x)
      assert(gap > .013, 'Open palm appears planted during FIM glide')
      if (f < .39) assert(distance > .13, 'Hand never cleared the line')
      if (f > .47) assert(distance < .14, 'Missed approach to next grip')
      const elbow = lead.b.clone().sub(lead.a).angleTo(lead.c.clone().sub(lead.b))
      const span = lead.fingers[2][2].to.y - Math.min(...legs.map(l => l.toes.to.y))
      assert(elbow < .36 && elbow > .055, 'Gliding with a bent or locked arm')
      assert(span > 2.39 && lead.a.y - trailing.a.y > .12, 'Short glide reach')
      assert(turn(Spine2) > .27 && turn(Spine2) < .43, 'Lost shoulder roll')
      assert(turn(Hips) > .05 && turn(Hips) < .18, 'Lost pelvic follow-through')
    }
    if (f > .22 && f < .245)
      assert(turn(Spine2) > turn(Hips) + .07, 'Hips and shoulders turning as one block')
    const gap = legs[1].c.x - legs[0].c.x
    assert(gap > .07 && gap < .22, 'Crossed or splayed FIM ankles')
    samples.push({
      glide: dive.lineGlide, speed: Math.abs(dive.v), metres: control.distance,
      hand: arms[next % 2].c.y,
      legs: legs.map(({ a, b, c, end }) => ({
        knee: b.clone().sub(a).angleTo(c.clone().sub(b)), ankle: c.z, pitch: end.rotation.x,
      })),
    })
  }
  assert.equal(seen.size, 4, 'Need both hands during both descent and ascent')
  assert(recorded > 16 && dive.glide >= recorded - .05, 'Dive log lost held glides')
}
const span = a => [Math.min(...a), Math.max(...a)].map(x => x.toFixed(2)).join('–')
console.log('FIM Angelita ·', intervals.length, 'pulls, seconds between hands', span(intervals), 'glide', span(glides))

// The first hand must actually be at the cable when it starts
// carrying the swimmer, even with a single tap during entry.
for (const hz of [30, 60, 90, 120]) for (const held of [false, true]) {
  const d = new Dive({ code: 'FIM', target: 10, site: sites[2], assist: true })
  const ctrl = strokeControl(d)
  d.start()
  ctrl.press(d)
  let contacts = 0, station: number | undefined
  for (let i = 0; i < 8 * hz && d.cycle < .25; i++) {
    ctrl.tick(d, 1 / hz, held)
    if (linePull(d.cycle) <= .925) continue
    const hand = draw(d, 0)
    station ??= hand.y
    assert(d.v > .3 && Math.hypot(hand.x, hand.z + .49) < .007, 'First pull before contact')
    assert(Math.abs(hand.y - station) < .005, 'First loaded hand slipped on entry')
    contacts++
  }
  assert(contacts >= 5)
}

// A carried hold and a deliberate tap both promise one pull after
// the plate, even if the control goes up halfway through the pivot.
for (const hz of [30, 60, 90, 120]) {
  const d = new Dive({ code: 'FIM', target: 10, site: sites[2], assist: true })
  const ctrl = strokeControl(d)
  d.start()
  while (d.phase !== 'plate' && d.t < 40 && !d.finished) ctrl.tick(d, 1 / hz, true)
  assert.equal(d.phase, 'plate')
  d.turn()
  while (d.t - d.turnAt < 5 && d.up) ctrl.tick(d, 1 / hz, d.t - d.turnAt < .65)
  assert.equal(d.cycle - d.catchCycle, .5, 'Release during turn lost or duplicated the queued pull')
  assert(ctrl.start > d.turnAt && ctrl.best > 1.5, 'Post-turn pull did not produce a glide')
}

// A tap may finish on either shoulder. The same hand should stay ahead
// even after the player lets go and the input drive falls to zero.
for (const phase of ['down', 'up']) for (const first of [0, .5]) {
  const dive = new Dive({ code: 'FIM', target: 30, site: sites[2], assist: true,
    perks: { optic: 1, clip: 0x34afff } })
  Object.assign(dive, { phase, cycle: first, settled: true, t: 10, d: 6.6,
    best: phase === 'up' ? 30 : 6.6, v: phase === 'up' ? -.68 : .68, turnAt: phase === 'up' ? 2 : -100 })
  const control = strokeControl(dive)
  control.press(dive)
  let long = 0
  for (let i = 0; i < 270; i++) {
    control.tick(dive, 1 / 90, false)
    if (dive.cycle - first < .37) continue
    draw(dive, 1 - 2 * first)
    const hands = w.player.arms
    assert(hands[1 - 2 * first].c.y > 1.05 && hands[2 * first].c.y < .05, 'Changed hands on release')
    long++
  }
  assert(long > 105 && dive.cycle === first + .5)
}

// Check the finger geometry and line during real mask equalizations.
// A small centre error alone could also mean the rope cuts through a hand.
{
  const dive = new Dive({ code: 'FIM', target: 35, site: sites[2], assist: true })
  const control = strokeControl(dive)
  const contacts = new Set()
  const { suit, root } = w.player
  const { joints, position } = suit.mesh.geometry.attributes
  const hands = Array.from({ length: position.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.includes('Hand'))
  const vertices = new Float32Array(hands.length * 3)
  const pads = w.player.arms.map(arm => {
    const bones = new Set(arm.fingers.slice(1,4).flat().map(b => b.name))
    return hands.map(i => bones.has(suit.list[joints.getX(i)].name))
  })
  const clearances: number[] = []
  const vertex = V(), centre = V()
  let closest = Infinity
  const offset = joint => {
    const p = w.player.root.localToWorld(joint.pos.clone())
    return p.sub(w.diveLine.sample(-p.y, V()).add(w.lineGroup.position))
  }
  dive.start()
  for (let i = 0; i < 10800 && dive.phase !== 'protocol' && !dive.finished; i++) {
    if (dive.fillDue) assert(dive.chargeFill())
    if (dive.phase === 'plate') dive.turn()
    control.tick(dive, 1 / 90, true)
    const f = dive.cycle % .5
    if (dive.d < 3 || dive.d > dive.target - 2.1 || f < .11 || f > .202) continue
    const side = Math.floor(2 * dive.cycle) % 2
    const pt = draw(dive, side)
    const fingers = w.player.arms[side].fingers
    const thumb = offset(fingers[0][2]), middle = offset(fingers[2][0])
    assert(Math.hypot(pt.x, pt.z + .49) < .006, 'Missed the catch after equalizing')
    assert(thumb.dot(middle) < -.0004 && Math.min(thumb.length(), middle.length()) > .019,
      'Cable outside the closed grip or inside a knuckle')
    // Even when the centre is correct a short pinky can close through
    // the cord. Measure the skin of the loaded grip against the line.
    skin(suit, hands, vertices)
    let nearestPad = Infinity
    for (let j = 0; j < vertices.length; j += 3) {
      vertex.fromArray(vertices, j).applyMatrix4(root.matrixWorld).sub(w.lineGroup.position)
      w.diveLine.sample(-vertex.y, centre)
      const radius = vertex.distanceTo(centre)
      closest = Math.min(closest, radius)
      if (pads[side][j / 3]) nearestPad = Math.min(nearestPad, radius)
    }
    // The heel of the palm alone used to pass the contact test. Require
    // the fingers of the pulling hand to close on the 21 mm line too.
    if (f < .185) clearances.push(nearestPad - .0105)
    contacts.add(dive.phase + side)
  }
  assert.equal(contacts.size, 4)
  clearances.sort((a,b) => a-b)
  const percentile = (p: number) => clearances[Math.floor(p * clearances.length)]
  console.log('FIM · loaded finger samples, median and 95th percentile gap (mm)', clearances.length,
    ...[.5, .95].map(p => (percentile(p)*1000).toFixed(2)))
  assert(clearances.length > 200 && percentile(.95) < .003, 'Fingers hovered around the rope during the pull')
  console.log('FIM closed hand · nearest skin to line centre (mm)', (closest * 1000).toFixed(1))
  assert(closest > .010 && closest < .013, 'Fingers cut through or floated off the line')
}

// A grip can also end wrongly. Let go at any point of a pull, change your
// mind, equalize or leave the plate, and the open hand has to come away
// around the line. It used to be dragged straight through while still closed.
{
  let hz = 60
  const { suit, root } = w.player
  const { joints, position } = suit.mesh.geometry.attributes
  const hands = Array.from({ length: position.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.includes('Hand'))
  const vertices = new Float32Array(hands.length * 3)
  const vertex = V(), centre = V()
  function clearance(dive: Dive) {
    let least = Infinity
    draw(dive, 0)
    skin(suit, hands, vertices)
    // Measure from the line itself. Under load it bends 15 cm off its axis.
    for (let j = 0; j < vertices.length; j += 3) {
      vertex.fromArray(vertices, j).applyMatrix4(root.matrixWorld).sub(w.lineGroup.position)
      least = Math.min(least, vertex.distanceTo(w.diveLine.sample(-vertex.y, centre)))
    }
    return least
  }
  function follow(dive: Dive, seconds: number, move: (second: number) => void) {
    let least = Infinity, fastest = 0
    const last: ReturnType<typeof V>[] = []
    for (let i = 0; i < seconds * hz; i++) {
      move(i / hz)
      least = Math.min(least, clearance(dive))
      w.player.arms.forEach(({ c }, k) => {
        if (last[k]) fastest = Math.max(fastest, hz * c.distanceTo(last[k]))
        last[k] = c.clone()
      })
    }
    return { least, fastest }
  }
  const begin = (target: number) => {
    const dive = new Dive({ code: 'FIM', site: sites[1], target, assist: true })
    dive.start()
    return { dive, control: strokeControl(dive) }
  }
  const care = (dive: Dive) => {
    if (dive.fillDue) assert(dive.chargeFill())
    if (!dive.up && (dive.ears > .6 || dive.check > 1)) dive.equalize()
  }
  const until = (dive: Dive, done: () => boolean, step: () => void) => {
    for (let i = 0; !done(); i++) {
      assert(i < 200 * hz && !dive.finished && dive.phase !== 'protocol', 'The swimmer never got there')
      step()
    }
  }
  // Swim until a hand has carried this much of its pull.
  const reach = (dive: Dive, phase: number, step: () => void) => {
    const next = Math.ceil(dive.cycle - phase) + phase
    until(dive, () => dive.cycle >= next, step)
  }
  const worst = { release: Infinity, freefall: Infinity, equalize: Infinity, plate: Infinity }
  let rush = 0
  for (const up of [false, true]) for (const again of [Infinity, .5, 1, 2, 3, 5])
    for (const hand of [0, .5]) for (const phase of [.02, .06, .1, .14, .18, .22, .28, .4]) {
      const { dive, control } = begin(60)
      const swim = (held = true) => { care(dive); control.tick(dive, 1 / hz, held) }
      until(dive, () => dive.d > (up ? 24 : 7), swim)
      if (up) {
        dive.turn()
        until(dive, () => dive.up && dive.t - dive.turnAt > 5, swim)
      }
      reach(dive, hand + phase, swim)
      const hands = follow(dive, again < 9 ? again + 1.6 : 1.7, second => swim(second >= again))
      worst.release = Math.min(worst.release, hands.least)
      rush = Math.max(rush, hands.fastest)
    }
  // Deeper down, letting go starts the freefall. The other hand was already
  // reaching for its next hold and folds back past the line to the thigh.
  for (const depth of [17, 24, 30, 45]) for (const again of [Infinity, 3])
    for (const hand of [0, .5]) for (const phase of [.02, .14, .26, .4]) {
      const { dive, control } = begin(60)
      const swim = (held = true) => { care(dive); control.tick(dive, 1 / hz, held) }
      until(dive, () => dive.d > depth, swim)
      reach(dive, hand + phase, swim)
      const hands = follow(dive, again < 9 ? again + 1.6 : 2.4, second => swim(second >= again))
      worst.freefall = Math.min(worst.freefall, hands.least)
      rush = Math.max(rush, hands.fastest)
    }
  for (const hand of [0, .5]) for (const phase of [.16, .19, .21, .23, .26, .3]) {
    const { dive, control } = begin(60)
    until(dive, () => dive.d > 14, () => { care(dive); control.tick(dive, 1 / hz, true) })
    dive.equalize()
    for (let i = 0; i < 2 * hz; i++) control.tick(dive, 1 / hz, true)
    reach(dive, hand + phase, () => control.tick(dive, 1 / hz, true))
    assert(dive.equalize())
    worst.equalize = Math.min(worst.equalize,
      follow(dive, 1.2, () => control.tick(dive, 1 / hz, true)).least)
  }
  for (hz of [30, 60]) for (const target of [12, 20, 33, 50, 72]) {
    const { dive, control } = begin(target)
    until(dive, () => dive.phase === 'plate', () => { care(dive); control.tick(dive, 1 / hz, true) })
    for (let i = 0; i < .6 * hz; i++) control.tick(dive, 1 / hz, true)
    dive.turn()
    until(dive, () => turnAge(dive) > 1.3, () => control.tick(dive, 1 / hz, true))
    worst.plate = Math.min(worst.plate, follow(dive, 3, () => control.tick(dive, 1 / hz, true)).least)
  }
  console.log('FIM open hands · nearest skin to line centre (mm) after letting go, into freefall, equalizing, leaving the plate',
    ...Object.values(worst).map(x => (x * 1000).toFixed(1)), 'fastest wrist (m/s)', rush.toFixed(2))
  // A closing finger can press into the 21 mm line by a couple of millimetres.
  for (const [when, gap] of Object.entries(worst))
    assert(gap > .008, 'A hand went through the line on ' + when + ', ' + (gap * 1000).toFixed(1) + ' mm from its centre')
  assert(rush < 4, 'Threw the hand off the line at ' + rush + ' m/s')

  // The first pull of an early ascent used to close on empty water
  // before the wrist came across the shoulder. At the plate a fingertip
  // sometimes caught the line while the forearm rolled into the grip.
  const club = trainingProfile({ xp: 500, practice: { FIM: 150 }, best: { FIM: 40 } })
  const routes = [
    [15, trainingProfile(), 2.4, true],
    [20, trainingProfile(), 2.9, true],
    [12, club, 2.4, false],
    [15, club, 2.4, false],
    // The index finger used to cut across the line as it sloped toward
    // the stopper, shortly before the last pull at 30 m.
    [30, club, 2, false],
    [35, club, 0, false],
    [20, eliteProfile('FIM'), 2.4, false],
  ] as const
  for (hz of [60, 90, 120]) for (const [target, training, period, early] of routes) {
    const site = sites[1], perks = loadout(fresh(), events.FIM, site).perks
    const dive = new Dive({ code: 'FIM', target, site, perks, mode: 'Training', assist: true, training: structuredClone(training) })
    const control = strokeControl(dive)
    dive.start()
    let next = 2.2
    const advance = () => {
      if (dive.fillDue) dive.chargeFill()
      if (period && dive.t >= next) { control.press(dive); next += period }
      control.tick(dive, 1/hz, !period)
    }
    until(dive, () => early ? dive.up && turnAge(dive) >= 1.15 : dive.target - dive.d <= 2.1, advance)
    const where = `FIM ${target} m ${early ? 'early turn' : 'plate'} at ${hz} Hz`
    let checked = 0
    for (; checked < 4*hz && (early ? turnAge(dive) < 1.72 : dive.phase === 'down'); checked++) {
      const gap = clearance(dive)
      assert(gap > .008, `${where} at ${dive.t.toFixed(3)} s, hand ${(gap*1000).toFixed(2)} mm from centre`)
      advance()
    }
    assert(checked >= hz*.35, where+' missed the grip')
  }
}

// The last draw lands at a different depth for each target. Check a
// loaded grip against the actual bent line as the body moves to the float.
let checked = 0, largest = 0
const fastest = [0, 0]
for (const site of [sites[1], sites[2]]) for (const target of [10, 15, 20, 25, 30, 35, 40, 45, 50]) {
  const dive = new Dive({ code: 'FIM', target, site, assist: true })
  const lastTip: ReturnType<typeof V>[] = []
  const control = strokeControl(dive)
  dive.start()
  for (let i = 0; i < 150 * 90 && !dive.finished && dive.phase !== 'protocol'; i++) {
    if (dive.fillDue) dive.chargeFill()
    if (dive.phase === 'plate') dive.turn()
    // Vary the descent so the last stroke falls on different shoulders.
    control.tick(dive, 1 / 90, site.id === 2 || dive.up || dive.d < 17 || dive.v < .41)
    if (!dive.up || dive.d > 4.6) continue
    if (dive.lineReleased) assert.equal(strokeSound(dive).flow, 0)
    if (dive.d < 1.4) break
    const hand = draw(dive, Math.floor(2 * dive.cycle) % 2)
    for (const [i, arm] of w.player.arms.entries()) {
      const tip = w.player.root.localToWorld(arm.fingers[2][2].pos.clone())
      if (lastTip[i]) fastest[i] = Math.max(fastest[i], 90 * tip.distanceTo(lastTip[i]))
      lastTip[i] = tip
    }
    const fraction = dive.cycle % .5
    const force = linePull(dive.cycle) * dive.drive * pullContact(dive)
    if (fraction < .104 || fraction > .20 || force < .65) continue
    const gap = Math.hypot(hand.x - w.lineGroup.position.x, hand.z - w.lineGroup.position.z)
    assert(gap < .012, 'Loaded an empty hand on approach to the float')
    assert(strokeSound(dive).flow > 0)
    largest = Math.max(largest, gap)
    checked++
  }
}
assert(checked > 50)
for (const speed of fastest) assert(speed > 0 && speed < 5.5, 'Rushed the recovery to the float at ' + speed + ' m/s')
console.log('FIM final catches', checked, 'maximum offset (mm)', (1000 * largest).toFixed(1),
  'peak fingertip speeds (m/s)', fastest.map(v => v.toFixed(2)))

// The last recovery can accelerate between saved samples. Test the
// unloaded fingers too, and seek backwards through a saved release.
let maxDrift = 0, maxFlow = 0, samples = 0
for (const [id, target, hz] of [[1, 10, 90], [2, 20, 60], [2, 25, 60], [1, 40, 30]]) {
  for (const held of [true, false]) {
    const dive = new Dive({ code: 'FIM', site: sites[id], target, assist: true })
    const control = strokeControl(dive), tape = new Film(), near = []
    function fingers(state: Dive) {
      draw(state, 0)
      return w.player.arms.map(arm => w.player.root.localToWorld(arm.fingers[2][2].pos.clone()))
    }
    dive.start()
    for (let n = 0; n < 160 * hz && !dive.finished && dive.phase !== 'protocol'; n++) {
      if (dive.fillDue) dive.chargeFill()
      if (dive.phase === 'plate') dive.turn()
      control.tick(dive, 1 / hz, dive.up ? held || dive.d > 4.4 : dive.d < 17 || dive.v < .41)
      tape.take(dive, dive.cycle)
      if (dive.up && dive.d < 4.6 && dive.d > 1.35)
        near.push({ t: dive.t, tips: fingers(dive), flow: strokeSound(dive).flow })
    }
    assert(near.length > 30)
    const saved = JSON.parse(JSON.stringify(tape.frames)), replay = new Dive(dive.opts)
    for (const frame of near.reverse()) {
      inspect(replay, saved, frame.t)
      const tips = fingers(replay)
      for (const i of [0, 1]) maxDrift = Math.max(maxDrift, tips[i].distanceTo(frame.tips[i]))
      maxFlow = Math.max(maxFlow, Math.abs(strokeSound(replay).flow - frame.flow))
      samples++
    }
    // A seek from separate motor and arm tracks back to an old tape
    // must discard the override, even if the previous load was zero.
    const split = saved.find(row => row[20] != null && row[6] === 2)
    assert(split)
    inspect(replay, saved, split[0] / 1000)
    assert.equal(replay.drive, split[20] / 100)
    assert.equal(replay.armDrive, split[4] / 100)
    const legacy = saved.map(row => row.slice(0, 20))
    for (const row of legacy) row[5] = Math.round(row[5])
    inspect(replay, legacy, split[0] / 1000)
    assert.equal(replay.armDrive, undefined)
    assert.equal(replay.drive, split[4] / 100)
    assert.equal(replay.cycle, Math.round(split[5]) / 100)
  }
}
assert(maxDrift < .026, 'FIM fingertips drifted during replay by ' + maxDrift)
assert(maxFlow < .017, 'Replay left the water sound running after the pull')
console.log('FIM final replay samples', samples, 'tip drift (mm)', (1000 * maxDrift).toFixed(1),
  'flow difference', maxFlow.toFixed(4))

// Even with Pull held at full power a recovering arm supplies no thrust.
for (const phase of ['up', 'down']) for (const cycle of [1.29, 1.41, 1.78, 1.98]) {
  const dive = new Dive({ code: 'FIM', site: sites[2], target: 35, assist: true })
  Object.assign(dive, { phase, cycle, d: 15, t: 40, v: phase === 'up' ? -1 : 1 })
  const drag = .78 * dive.v * Math.sqrt(1 + dive.crossflowSquared) * (1 - (dive.gear.glide || 0))
  const expected = dive.v + .74 * (dive.b - drag) / 90
  dive.motion(1 / 90, 1)
  assert(Math.abs(dive.v - expected) < 1e-8, 'Thrust leaked into the glide')
}

// A long gap between taps leaves an open hand parked at the next
// half-cycle. The body can rise a metre before the player presses
// Pull again. Take the line in front of the shoulder at that instant.
let coastCatches = 0
for (const hz of [30, 60, 90, 120]) for (const target of [15, 20, 25]) {
  const dive = new Dive({ code: 'FIM', site: sites[1], target, assist: true, mode: 'Training',
    training: eliteProfile('FIM'), perks: loadout(fresh(), events.FIM, sites[1]).perks })
  const control = strokeControl(dive), tape = new Film()
  const catches: { t: number, depth: number }[] = []
  dive.start()
  let next = 2.2, waiting = 0, stayed = 0
  for (let n = 0; n < hz * 110 && !dive.finished && dive.phase !== 'protocol'; n++) {
    if (dive.fillDue) dive.chargeFill()
    if (dive.phase === 'plate') dive.turn()
    if (dive.t >= next) {
      control.press(dive)
      next += 2.9
    }
    const before = dive.cycle, planted = dive.plantDepth
    control.tick(dive, 1 / hz, false)
    tape.take(dive, dive.cycle)
    if (!dive.up || dive.t - dive.turnAt < 1.5 || dive.d < 1.95) continue
    if (before % .5 === 0) {
      if (dive.cycle === before) waiting += 1 / hz
      else if (waiting > .15 && dive.v < -.6) {
        const ahead = dive.d + catchReach - dive.plantDepth
        assert(ahead > .99, 'Fresh pull loaded behind the shoulder at ' + dive.d + ' m')
        catches.push({ t: dive.t, depth: dive.plantDepth })
        coastCatches++
      }
    } else if (before % .5 < .2) {
      assert.equal(dive.plantDepth, planted, 'Moved a loaded catch after a glide')
      stayed++
    }
    if (dive.cycle !== before) waiting = 0
  }
  assert(stayed > 12)
  const replay = new Dive(dive.opts)
  for (const catchPoint of catches.reverse()) {
    inspect(replay, tape.frames, Math.round(catchPoint.t * 1000) / 1000)
    assert(Math.abs(replay.plantDepth - catchPoint.depth) <= .00051)
  }
}
assert(coastCatches >= 20)
console.log('FIM glides with a new grip after a pause', coastCatches)

// The support palm used to flip toward the hip in a few frames after
// turning around the rope. Measure world rotation over the release.
for (const hz of [60, 120]) {
  const site = sites[1]
  const dive = new Dive({ code: 'FIM', site, target: 12, assist: true, mode: 'Training',
    training: eliteProfile('FIM'), perks: loadout(fresh(), events.FIM, site).perks })
  const control = strokeControl(dive)
  const previous = new Quaternion(), palm = new Quaternion()
  let next = 2.2, samples = 0, peak = 0
  dive.start()
  for (let frame = 0; frame < 40 * hz && !dive.finished; frame++) {
    if (dive.phase === 'plate') dive.turn()
    if (dive.t >= next) { control.press(dive); next += 2 }
    control.tick(dive, 1 / hz, false)
    if (!dive.up) continue
    if (dive.t - dive.turnAt > 2.6) break
    draw(dive, 1)
    w.player.arms[1].end.getWorldQuaternion(palm)
    if (samples++) peak = Math.max(peak, palm.angleTo(previous) * hz * 180 / Math.PI)
    previous.copy(palm)
  }
  assert(samples > hz)
  assert(peak < 720, `Abrupt FIM palm release at ${hz} Hz, ${peak.toFixed()} degrees per second`)
}
