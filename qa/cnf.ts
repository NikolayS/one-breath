import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { strokeControl } from '../src/glide.ts'
import { strokeSound } from '../src/sound.ts'
import { Film, inspect, ascentDemo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'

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
  let openingRoll = 0, turnout = 0, closingAngle = 0
  let extension = 0, pull = 0, close = 0, fold = 0, wide = 0, reach = 0, coast = 0
  for (let i = 1; i <= hz * 6; i++) {
    control.tick(d, 1 / hz, false)
    const { step } = strokeSound(d)
    if (step >= 0) beats.add(step)
    // Watch the glide as long after the pivot as before.
    if (i > hz * (4 + 1.53 * (d.turnPace - 1))) continue
    scene.time = d.t
    scene.render(0)
    const f = d.cycle - 6
    const feet = legs[0].c.distanceTo(legs[1].c)
    // Measure the feet, not just the ankle centres. Rotating a folded
    // leg around the body axis used to leave both toes facing inward.
    const roll = Math.min(...legs.map(leg => leg.side * (leg.toes.to.x - leg.c.x)))
    // The pivot runs on the turn's own clock, and its speeds with it.
    const pace = d.turnPace, age = i / hz / pace
    if (age < .57) assert(d.v === 0 && d.d === d.target, 'Unsupported rise during the tuck')
    if (Math.abs(age - 1.13) <= .016) assert(d.v < -.4 / pace, 'No transfer into the opening kick')
    if (age < 1.53) {
      assert(f <= 0, 'Arms pulled through the turn')
      extension = Math.max(extension, feet)
      openingRoll = Math.max(openingRoll, roll)
      continue
    }
    if (f > .06 && f < .32) {
      pull = Math.max(pull, -d.v)
      reach = Math.max(reach, arms[0].c.distanceTo(arms[1].c))
    }
    if (f > .52 && f < .7) {
      turnout = Math.max(turnout, roll)
      fold = Math.max(fold, legs[0].c.y)
      wide = Math.max(wide, feet)
      assert(legs[0].b.distanceTo(legs[1].b) < .5, 'Knees flared as wide as the feet')
    }
    if (f > .69 && f < .81) close = Math.max(close, -d.v)
    if (f > .87) {
      assert(feet < .2 && arms.every(a => a.c.y > 1), 'Glide lost the streamline')
      for (const leg of legs) {
        const foot = leg.toes.to.clone().sub(leg.c)
        closingAngle = Math.max(closingAngle, leg.c.clone().sub(leg.b).angleTo(foot))
      }
      if (coast) assert(-d.v < coast, 'Extra thrust after the feet closed')
      coast = -d.v
    }
  }
  assert(extension > .65 && fold > -.48 && wide > .78 && reach > .76)
  assert(openingRoll > .105 && turnout > .12, 'Toes missed the outward sweep')
  assert(closingAngle < .2, 'Feet stayed flexed in the glide')
  assert(pull > 1.1 && close > 1.2 && coast > 0 && coast < .85)
  assert(d.settled && d.cycle === 7, 'A single tap must park after one complete stroke')
  assert.deepEqual([...beats], [11, 12, 13], 'Expect only the opening kick, pull and closing kick')
  distances.push(35 - d.d)
}
assert(Math.max(...distances) - Math.min(...distances) < .03)

// The first sweep on a narrow phone used to place the near hand on
// the mask. Check the whole forearm and the projected span of the hands.
const log = ascentDemo({ code: 'CNF', site: 2, target: 25, system: 'AIDA' })
const movie = timeline(log)
const track = cameraScene(0, log.kit)
const athlete = track.player
const replay = track.dive = new Dive({ code: 'CNF', site: sites[2], target: 25, perks: log.kit })
track.w = track.host.clientWidth = 390
track.h = track.host.clientHeight = 764
track.camera.aspect = track.w / track.h
track.camera.updateProjectionMatrix()
const pixel = p => athlete.root.localToWorld(p.clone()).project(track.camera).multiply(V(195,382,0))
let maskGap = Infinity, span = 0, samples = 0
const turn = log.film.find(row => row[9] > 0)[9] / 100
for (let i = 0; i <= 90; i++) {
  const t = turn + 1.55 * replay.turnPace + i / 90
  movie.sample(replay, t)
  if (replay.cycle % 1 < .075 || replay.cycle % 1 > .275) continue
  track.time = t - movie.start
  track.render(0)
  track.camera.updateMatrixWorld()
  const mask = pixel(athlete.root.worldToLocal(athlete.head.localToWorld(V(0,.1,.04))))
  const tips = athlete.arms.map(arm => {
    const tip = pixel(arm.fingers[2].at(-1).to)
    const wrist = pixel(arm.c)
    for (const end of [pixel(arm.b),tip]) {
      const axis = end.clone().sub(wrist)
      const along = mask.clone().sub(wrist).dot(axis) / Math.max(1e-6, axis.lengthSq())
      const nearest = wrist.clone().addScaledVector(axis, Math.max(0, Math.min(1, along)))
      maskGap = Math.min(maskGap, nearest.distanceTo(mask))
    }
    return tip
  })
  span = Math.max(span, tips[0].distanceTo(tips[1]))
  samples++
}
console.log('Angelita first CNF catch on a 390 × 764 canvas', { samples, maskGap, span })
assert(samples > 30 && maskGap > 26 && span > 140, 'Arm covers the mask or foreshortens the catch')

// Compare the working limbs in the swimmer's frame. Zoom and the
// arrival of the scooter should have no effect on stroke width.
const deep = ascentDemo({ code: 'CNF', site: 1, target: 80, system: 'AIDA' })
const reel = timeline(deep)
// Project both shins and the moving line at the knee's own depth.
// A wide kick in world space can still look like a single leg on a phone.
function silhouette(film: typeof log, site: number, target: number) {
  const view = cameraScene(0, film.kit)
  const camera = view.camera
  const clip = timeline(film)
  const dive = view.dive = new Dive({ code: 'CNF', site: sites[site], target, perks: film.kit })
  const pivot = film.film.find(row => row[9] > 0)[9] / 100
  view.w = view.host.clientWidth = 390
  view.h = view.host.clientHeight = 764
  camera.aspect = view.w / view.h
  camera.updateProjectionMatrix()
  const half = V(view.w / 2, view.h / 2, 0)
  let calf = Infinity, clearance = Infinity, toeGap = Infinity, frames = 0
  clip.sample(dive, pivot + .1)
  // The same moments of the opening and of the kick after it, however long the
  // pivot takes.
  const pace = dive.turnPace
  for (let i = Math.round(45 * pace); i <= 175 + 78 * (pace - 1); i++) {
    const elapsed = i / 50
    clip.sample(dive, pivot + elapsed)
    const phase = dive.cycle % 1
    const opening = elapsed < 1.43 * pace
    if (!opening && (elapsed < 1.55 * pace || phase <= .52 || phase >= .71)) continue
    view.time = pivot + elapsed - clip.start
    view.render(0)
    camera.updateMatrixWorld()
    const { root, legs } = view.player
    for (const leg of legs) {
      const knee = root.localToWorld(leg.b.clone())
      const ankle = root.localToWorld(leg.c.clone()).project(camera).multiply(half)
      if (opening) calf = Math.min(calf, knee.project(camera).multiply(half).distanceTo(ankle))
      else {
        const toe = root.localToWorld(leg.toes.to.clone())
        const gap = point => {
          const rope = view.diveLine.sample(-point.y, V()).add(view.lineGroup.position)
          return Math.abs(point.project(camera).x - rope.project(camera).x) * half.x
        }
        clearance = Math.min(clearance, gap(knee))
        toeGap = Math.min(toeGap, gap(toe))
      }
    }
    if (!opening) frames++
  }
  console.log('CNF projected calf length and gaps to the line in pixels', { site, calf, clearance, toeGap, frames })
  assert(frames > 10 && Number.isFinite(calf), 'Missed kick samples')
  assert(calf > 15 && clearance > 24 && toeGap > 8, 'Phone view hides a shin or crosses the kick with the rope')
}
silhouette(log, 2, 25)
silhouette(deep, 1, 80)

const shot = cameraScene(0, deep.kit)
const diver = shot.dive = new Dive({ code: 'CNF', site: sites[1], target: 80, perks: deep.kit })
const { arms: hands, legs: feet } = shot.player
const footPoint = V(), ropePoint = V()
function measure(from: number, to: number) {
  let wrists = 0, ankles = 0, knees = 0, catchFrames = 0, glides = 0
  for (let frame = 0; frame <= (to - from) * 90; frame++) {
    const t = from + frame / 90
    reel.sample(diver, t)
    shot.time = t - reel.start
    shot.render(0)
    const phase = diver.cycle % 1
    const footGap = feet[0].c.distanceTo(feet[1].c)
    if (phase < .35) wrists = Math.max(wrists, hands[0].c.distanceTo(hands[1].c))
    if (phase >= .59 && phase <= .665) {
      ankles = Math.max(ankles, footGap)
      knees = Math.max(knees, feet[0].b.distanceTo(feet[1].b))
      for (const leg of feet) {
        const shin = leg.c.clone().sub(leg.b)
        const foot = leg.toes.to.clone().sub(leg.c)
        assert(Math.abs(shin.angleTo(foot) - Math.PI / 2) < .09, 'Toes pointed through the catch')
        assert(leg.side * foot.x > .09, 'Foot turned back in too soon')
        // In portrait one foot briefly appears to brush the line.
        // Check in the moving line's coordinate system before projecting.
        for (let i = 0; i <= 6; i++) {
          footPoint.copy(leg.c).lerp(leg.toes.to, i / 6)
            .applyMatrix4(shot.player.root.matrixWorld).sub(shot.lineGroup.position)
          const gap = footPoint.distanceTo(shot.diveLine.sample(-footPoint.y, ropePoint))
          assert(gap > .25, 'No-fins sweep too close to the line')
        }
      }
      catchFrames++
    }
    if (phase > .87) {
      assert(footGap < .2 && hands.every(arm => arm.c.y > 1), 'Loose glide on ascent')
      glides++
    }
  }
  assert(catchFrames >= 8 && glides >= 4 && knees < .5)
  return { wrists, ankles }
}
const loaded = measure(98.33, 99.88)
const late = measure(168.75, 171.18)
assert.deepEqual(measure(98.33, 99.88), loaded, 'Scrubbing changed the stroke')
assert(loaded.wrists > late.wrists + .15 && late.wrists > .73)
assert(loaded.ankles > late.ankles + .13 && late.ankles > .76)
console.log('Dahab CNF wrist and ankle separation in metres', { loaded, late })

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
