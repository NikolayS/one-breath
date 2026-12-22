import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { strokeControl } from '../src/glide.ts'
import { strokeSound } from '../src/sound.ts'
import { Film, inspect } from '../src/film.ts'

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
  assert.equal(d.v, 0, 'Taking the tag launched the swimmer before the pivot')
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
    if (i / hz < .57) assert(d.v === 0 && d.d === d.target, 'Unsupported rise during the tuck')
    if (Math.abs(i / hz - 1.13) <= .016) assert(d.v < -.4, 'No transfer into the opening kick')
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

// A short freefall correction starts at the heels. Test the rendered
// joints against a second run sampled in reverse from the compact film.
const opts = { site: sites[2], code: 'CNF', target: 35, perks: { clip: 1 }, assist: true }
const rig = cameraScene(0, opts.perks)
let worst = 0, earliest = Infinity, latest = 0
for (const hz of [30, 60, 90, 120]) for (const input of ['tap', 'twice', 'hold', 'turn']) {
  const d = rig.dive = new Dive(opts)
  Object.assign(d, { phase: 'down', t: 28, d: 19, best: 19, peakDepth: 19, cycle: 4, freefall: 1, v: .75 })
  d.equalized = Math.log(d.pressure)
  const control = strokeControl(d), tape = new Film()
  const points = [...rig.player.arms, ...rig.player.legs]
  const frames = []
  const record = () => {
    rig.time = rig.dive.t
    rig.render(0)
    return points.map(p => p.c.clone())
  }
  let kicks = 0, wide = false, pull = false, peak = 0, wash = strokeSound(d).step
  const beats = []
  tape.take(d, d.cycle)
  assert(d.canTrimKick)
  control.press(d)
  for (let i = 1; i <= hz * 4; i++) {
    if (input === 'twice' && i === Math.round(1.3 * hz)) {
      assert(d.canTrimKick, 'Second kick blocked after foot closure')
      control.press(d)
    }
    if (input === 'turn' && i === Math.round(.65 * hz)) d.turn()
    control.tick(d, 1 / hz, input === 'hold')
    tape.take(d, d.cycle)
    const joints = record()
    const step = strokeSound(d).step
    if (step !== wash && step >= 0 && d.drive > .28) beats.push(step)
    wash = step
    if (input === 'turn') continue
    frames.push({ time: d.t, joints })
    const spread = joints[2].distanceTo(joints[3])
    if (!wide && spread > .73) {
      if (!kicks) {
        earliest = Math.min(earliest, i / hz)
        latest = Math.max(latest, i / hz)
      }
      kicks++
      wide = true
    }
    if (spread < .23) wide = false
    if (i < hz * 1.2 || input !== 'hold') {
      assert(joints[0].y < .05 && joints[1].y < .05, 'Arm pull during a short correction')
    }
    if (joints[0].distanceTo(joints[1]) > .78) pull = true
    if (i < hz * 1.3) peak = Math.max(peak, d.v)
  }
  if (input === 'turn') {
    assert.equal(beats.length, 0, 'Phantom arm or leg wash during an interrupted kick')
    continue
  }
  assert(peak > 1.1, 'Leg movement produced no drive')
  assert.equal(pull, input === 'hold')
  if (input !== 'hold') {
    assert.equal(kicks, input === 'tap' ? 1 : 2)
    assert.deepEqual(beats, input === 'tap' ? [9] : [9, 11])
    assert(control.best > 1 && d.drive < .03, 'No passive coast after correction')
  } else assert.deepEqual(beats.slice(0, 2), [9, 10], 'The held input never loaded a full pull')
  // A live recording ends on a protocol transition. This excerpt ends
  // mid-stroke, so include a keyframe beyond the last inspected instant.
  for (let i = 0; i < Math.ceil(.22 * hz); i++) {
    control.tick(d, 1 / hz, input === 'hold')
    tape.take(d, d.cycle)
  }
  rig.dive = new Dive(opts)
  for (const { time, joints } of frames.reverse()) {
    inspect(rig.dive, tape.frames, time)
    record().forEach((joint, index) => { worst = Math.max(worst, joint.distanceTo(joints[index])) })
  }
}
console.log('CNF correction', { earliest, latest, worst })
assert(earliest > .55 && latest < .85, 'Correction skipped heel recovery or started too late')
assert(worst < .035, 'Replay diverged by over 35 mm from the live stroke')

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
