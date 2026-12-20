import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { strokeControl } from '../docs/glide.js'
import { strokeSound } from '../docs/sound.js'

function atPlate() {
  const d = new Dive({ site: sites[0], code: 'CNF', target: 35 })
  // A fraction of an unfinished descent stroke used to consume a tap
  // during the pivot. The first complete arm pull starts at cycle six.
  Object.assign(d, { d: 35, best: 35, peakDepth: 35, phase: 'plate', t: 60, cycle: 5.08 })
  d.turn()
  return d
}

const scene = cameraScene(0)
const { legs, arms } = scene.player
const distances = []
for (const hz of [30, 60, 90, 120]) {
  const d = scene.dive = atPlate()
  const control = strokeControl(d)
  control.press(d)
  const beats = new Set()
  let extension = 0, pull = 0, close = 0, fold = 0, wide = 0, reach = 0, coast = 0
  for (let i = 1; i <= hz * 6; i++) {
    control.tick(d, 1 / hz, false)
    const { step } = strokeSound(d)
    if (step >= 0) beats.add(step)
    if (i > hz * 4) continue
    scene.time = d.t
    scene.render(0)
    const f = d.cycle - 6
    const feet = legs[0].c.distanceTo(legs[1].c)
    if (i / hz < 1.53) {
      assert(f <= 0, 'Arms pulled through the turn')
      extension = Math.max(extension, feet)
      continue
    }
    if (f > .06 && f < .32) {
      pull = Math.max(pull, -d.v)
      reach = Math.max(reach, arms[0].c.distanceTo(arms[1].c))
    }
    if (f > .52 && f < .7) {
      fold = Math.max(fold, legs[0].c.y)
      wide = Math.max(wide, feet)
      assert(legs[0].b.distanceTo(legs[1].b) < .5, 'Knees flared as wide as the feet')
    }
    if (f > .69 && f < .81) close = Math.max(close, -d.v)
    if (f > .87) {
      assert(feet < .2 && arms.every(a => a.c.y > 1), 'Glide lost the streamline')
      if (coast) assert(-d.v < coast, 'Extra thrust after the feet closed')
      coast = -d.v
    }
  }
  assert(extension > .65 && fold > -.48 && wide > .78 && reach > .76)
  assert(pull > 1.1 && close > 1.2 && coast > 0 && coast < .85)
  assert(d.settled && d.cycle === 7, 'A single tap must park after one complete stroke')
  assert.deepEqual([...beats], [11, 12, 13], 'Expect only the opening kick, pull and closing kick')
  distances.push(35 - d.d)
}
assert(Math.max(...distances) - Math.min(...distances) < .03)

// Start at the same speed and point in the cycle under different loads.
// Even on continuous input the glide should lengthen as the load drops.
function coastTime(depth) {
  const d = atPlate()
  Object.assign(d, { d: depth, t: 67, drive: 1, settled: false, v: -1.12, cycle: 6.81 })
  for (let i = 1; i < 90; i++) {
    d.tick(1 / 90, true)
    if (d.cycle >= 7) return i / 90
  }
  assert.fail('No catch after glide')
}
assert(coastTime(15) > 2 * coastTime(35))

// Holding the button in the glide must give exactly the same acceleration
// as no input at the same speed, depth and posture. A loaded arm or foot
// should add thrust. Check both directions of travel.
for (const phase of ['down', 'up']) {
  function speed(f, power) {
    // The descent has only reached 19 m. Reusing a diver who already
    // turned at 35 m would carry a missed mouthfill into this stroke.
    const d = phase === 'up' ? atPlate() : new Dive({ site: sites[0], code: 'CNF', target: 35 })
    Object.assign(d, { phase, d: 19, t: 80, v: phase === 'up' ? -.8 : .8, cycle: f })
    if (phase === 'down') d.best = d.peakDepth = d.d
    assert(!d.eqLocked)
    d.equalized = Math.log(d.pressure)
    d.motion(1 / 90, power)
    return Math.abs(d.v)
  }
  for (const f of [.36, .85, .94]) assert.equal(speed(f, 1), speed(f, 0))
  for (const f of [.18, .7]) assert(speed(f, 1) > speed(f, 0) + .01)
}
console.log('PASS · CNF pivot, pull, leg recovery, whip and glide at 30–120 Hz')
