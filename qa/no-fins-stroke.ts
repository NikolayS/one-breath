// The shape and timing of the no-fins stroke on the live rig: hands that
// gather speed, elbows that never flip, a whip that stays wide until the
// knees open, and a glide that loosens as the water slows.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'

const deg = 180 / Math.PI
const bend = (a, b, c) => a.clone().sub(b).angleTo(c.clone().sub(b)) * deg
function swimmer(code: string, form = 1) {
  const pool = events[code].pool
  const d = new Dive({ code, site: sites[pool ? 4 : 2], target: pool ? 100 : 40, perks: { clip: 1 } })
  if (pool) Object.assign(d, { t: 12, d: 12, phase: 'swim', v: 1.05 })
  else Object.assign(d, { t: 60, d: 30, best: 40, peakDepth: 40, phase: 'up', tag: true, turnAt: 40, v: -1.05 })
  d.form = form
  d.equalized = Math.log(d.pressure)
  return d
}

function cycle(code: string, form = 1) {
  const d = swimmer(code, form), w = cameraScene(0, d.gear)
  w.dive = d
  d.drive = d.armDrive = 1
  const { arms, legs } = w.player
  const steps = 240, hold = events[code].period / steps
  const rows = []
  let last
  const start = d.t
  for (let i = 0; i < steps; i++) {
    const f = i / steps
    d.t = w.time = start + hold * i
    d.cycle = 4 + f
    w.render(0)
    const [arm] = arms, [leg] = legs
    const now = [arm.c.clone(), arm.b.clone(), leg.c.clone()]
    const speed = last ? now.map((p, j) => p.distanceTo(last[j]) / hold) : [0, 0, 0]
    last = now
    rows.push({
      f, hand: speed[0], elbowSpeed: speed[1], foot: speed[2],
      wrist: arm.c.clone(), elbow: bend(arm.a, arm.b, arm.c),
      knee: 180 - bend(leg.a, leg.b, leg.c),
      hip: Math.atan2(leg.b.z - leg.a.z, leg.a.y - leg.b.y) * deg,
      heel: leg.c.clone(), feet: legs[0].c.distanceTo(legs[1].c), knees: legs[0].b.distanceTo(legs[1].b),
      ankle: leg.c.clone().sub(leg.b).angleTo(leg.toes.to.clone().sub(leg.c)) * deg,
    })
  }
  const at = f => rows[Math.round(f * steps)]
  const span = (a, b) => rows.filter(r => r.f >= a && r.f <= b)
  const top = (key, list = rows) => list.reduce((a, b) => b[key] > a[key] ? b : a)
  return { rows, at, span, top }
}

for (const code of ['CNF', 'DNF']) {
  const { rows, at, span, top } = cycle(code)
  // The pull builds from the catch to the ribs. The old one slapped at
  // the water before the engine had any thrust and slowed all the way down.
  const pull = top('hand', span(0, .34))
  assert(pull.f > .165 && pull.f < .25, code + ' hands peaked at ' + pull.f)
  assert(at(.09).hand < .65 * pull.hand, code + ' rushed the catch')
  assert(pull.wrist.y < .55 && pull.hand > 2, code + ' spent its speed above the shoulders')
  assert(Math.min(...span(.14, .24).map(r => r.elbow)) < 120, code + ' pressed with straight arms')
  assert(at(.35).wrist.y < .02 && at(.35).elbow > 160, code + ' stopped short of the thighs')
  // Recover close to the midline. An elbow that crosses behind the arm
  // shows up as a jump many times faster than the hand itself.
  const chest = rows.find(r => r.f > .4 && r.wrist.y > .45)
  assert(Math.abs(chest.wrist.x) < .24, code + ' recovered with wide hands')
  assert(top('elbowSpeed', span(.38, .75)).elbowSpeed < 5.2, code + ' elbow flipped on the way forward')
  // Heels, then hips, then a wide catch, then the snap.
  const folded = top('knee'), tucked = top('hip'), wide = top('feet'), snap = top('foot', span(.62, .84))
  assert(folded.knee > 112 && tucked.hip > 28 && tucked.hip < 60, code + ' lost the tuck')
  assert(folded.f <= tucked.f && folded.f < wide.f && wide.f < snap.f, code + ' broke the order of the kick')
  const half = rows.find(r => r.f > wide.f && r.knee < 62)
  assert(half.feet > .7 * wide.feet, code + ' closed the feet before driving the knees back')
  assert(at(.66).ankle > 80 && at(.82).ankle < 14, code + ' never pointed the feet')
  assert(wide.knees < .5 && snap.foot > 2.2)
  // A long body to follow, with the legs carrying on past the hips.
  assert(at(.8).elbow > 164 && at(.92).elbow > 168, code + ' slack arms in the glide')
  assert(at(.83).heel.z < at(.99).heel.z - .04, code + ' kick stopped dead')
  assert(at(.9).feet < .2 && at(.9).knee < 10, code + ' loose legs in the glide')

  const novice = cycle(code, 0)
  const slow = novice.top('hand', novice.span(0, .34))
  assert(slow.hand < pull.hand - .3, code + ' beginner pulls as hard as an expert')
  assert(novice.top('knee').knee < folded.knee - 8, code + ' beginner heels')
  assert(novice.at(.9).elbow < at(.9).elbow - 8 && novice.at(.9).feet > at(.9).feet + .03, code + ' beginner glides like an expert')
  console.log(code, {
    hand: [pull.hand, pull.f], elbow: Math.min(...span(.14, .24).map(r => r.elbow)), knee: folded.knee, hip: tucked.hip,
    chest: Math.abs(chest.wrist.x), recovery: top('elbowSpeed', span(.38, .75)).elbowSpeed, half: half.feet / wide.feet,
    snap: [snap.foot, snap.f], glide: [at(.8).elbow, at(.92).elbow], trail: at(.99).heel.z - at(.83).heel.z,
    novice: [slow.hand, novice.top('knee').knee, novice.at(.9).elbow, novice.at(.9).feet - at(.9).feet],
  })
}

// Park in the glide at two speeds. The long body holds at speed, and then
// yields a little and keeps moving instead of freezing on one frame.
function glide(v: number) {
  const d = swimmer('CNF'), w = cameraScene(0, d.gear)
  w.dive = d
  Object.assign(d, { v, drive: 0, armDrive: 0, cycle: 5, settled: true })
  const { arms: [arm], legs: [leg] } = w.player
  const heels = [], elbows = [], knees = [], wrists = []
  for (let i = 0; i <= 160; i++) {
    d.t = w.time = 60 + i / 20
    w.render(0)
    heels.push(leg.c.clone())
    wrists.push(arm.c.clone())
    elbows.push(bend(arm.a, arm.b, arm.c))
    knees.push(180 - bend(leg.a, leg.b, leg.c))
  }
  const mean = list => list.reduce((a, b) => a + b, 0) / list.length
  const travel = list => Math.max(...list.map(p => p.distanceTo(list[0])))
  return { heel: travel(heels), wrist: travel(wrists), elbow: mean(elbows), knee: mean(knees) }
}
const fast = glide(-1.2), dying = glide(-.35)
console.log('Glide', { fast, dying })
assert(fast.elbow > 168 && fast.knee < 11, 'Slack body at speed')
assert(dying.elbow < fast.elbow - 5 && dying.knee > fast.knee + 3, 'Glide never softened')
assert(dying.heel > 1.4 * fast.heel && dying.heel > .03 && dying.heel < .16, 'Glide froze or flapped')
assert(dying.wrist < .05, 'Hands wandered in the glide')
console.log('PASS · No-fins pull, recovery, whip and glide')
