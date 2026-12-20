import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { Dive, pinchAmount } from '../docs/engine.js'
import { strokeControl } from '../docs/glide.js'
import { Film, inspect } from '../docs/film.js'
import { sites } from '../docs/world.js'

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
  return w.player.root.localToWorld(arm.fingers[2][0].pos.clone())
}
const stations = []
for (let n = 0; n < 4; n++) {
  for (let i = 0; i < (n ? 320 : 360); i++) step(false)
  assert.equal(d.freefall, 1)
  for (let i = 0; i < 2; i++) {
    const hand = draw(d, i)
    const pinch = d.pinchSide === w.player.arms[i].side ? pinchAmount(d) : 0
    if (pinch > 0.9) assert(Math.abs(hand.y + d.d + 0.63) < 0.1, 'Equalizing hand must reach the face')
    else assert(hand.y > -d.d - 0.18, 'Resting hands must settle at the thighs')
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
