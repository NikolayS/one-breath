// The turn at the plate on the live rig: speed carried on into the tuck without
// a stop, a hand that holds its place on the line while the hips swing past it,
// fingers that let go in order, and a push that builds into the first stroke.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { demo, Film, timeline } from '../src/film.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'

const disciplines = ['CWT', 'CWTB', 'FIM', 'CNF']
const finned = code => code === 'CWT' || code === 'CWTB'
const report = (name: string, values) => console.log(name, Object.fromEntries(
  Object.entries(values).map(([key, v]) => [key, typeof v === 'number' ? +v.toFixed(3) : v])))

const site = sites[0]
const athlete = (code: string, target: number, elite: boolean) => new Dive({
  code, site, target, assist: true, perks: loadout(fresh(), events[code], site).perks,
  ...(elite ? { training: eliteProfile(code) } : {}),
})

// Drive the simulation to the plate and wait there for a while.
function arrive(code: string, target: number, hz: number, elite: boolean, wait = .35, each = (d: Dive) => {}) {
  const d = athlete(code, target, elite)
  d.start()
  let hardest = 0
  for (let i = 0; i < 240 * hz && d.phase !== 'plate' && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    const v = d.v, near = d.target - d.d < 1
    d.tick(1 / hz, d.d < 21 || d.v < .36)
    // The last step puts the hand on the plate. Every one before it brakes.
    if (near) hardest = Math.max(hardest, (v - d.v) * hz)
    each(d)
  }
  assert.equal(d.phase, 'plate', `${code} ${target} never reached the plate`)
  for (let i = 0; i < wait * hz; i++) {
    d.tick(1 / hz, false)
    each(d)
  }
  return { d, hardest }
}

// A held first stroke must gather speed all the way off the plate, whatever
// the display rate. The deep turn has the most weight to lift.
for (const code of disciplines) for (const [target, elite] of [[15, true], [40, false], [finned(code) ? 90 : 60, true]] as const) {
  const runs = [30, 90, 120].map(hz => {
    const { d, hardest } = arrive(code, target, hz, elite)
    d.turn()
    // Everything in the turn is timed on its own clock, and its speeds with it.
    const speed = [], depth = [], pace = d.turnPace
    let last = d.v, falter = 0, jolt = 0
    for (let i = 0; i < 2.4 * pace * hz; i++) {
      d.tick(1 / hz, true)
      // The push builds without a pause. FIM lets go before the next pull.
      if (i < (code === 'FIM' ? 1.15 : 1.4) * pace * hz) falter = Math.max(falter, d.v - last)
      jolt = Math.max(jolt, Math.abs(d.v - last) * hz)
      last = d.v
      speed.push(-d.v)
      depth.push(d.target - d.d)
    }
    // The turn's clock need not fall on a frame, so read between two of them.
    const at = (list, t) => {
      const i = t * pace * hz - 1, k = Math.floor(i)
      return list[k] + (list[k + 1] - list[k]) * (i - k)
    }
    return { hardest, falter, jolt, push: at(speed, 1.2) * pace, first: Math.max(...speed), rise: at(depth, 1.6) }
  })
  const [slow, live, fast] = runs, name = `${code} ${target} m`
  report(name, { ...live, uneven: Math.max(Math.abs(slow.rise - live.rise), Math.abs(fast.rise - live.rise)) })
  assert(live.hardest < 6, name + ': stopped dead on the plate')
  assert(live.falter < .012 && live.jolt < 4, name + ': the push faltered or jerked')
  assert(live.push > (finned(code) ? .7 : .45) && live.first > (code === 'CWT' ? 1.3 : 1.1), name + ': weak first stroke')
  assert(Math.abs(slow.rise - live.rise) < .035 && Math.abs(fast.rise - live.rise) < .012, name + ': the push depends on the frame rate')
}

const scene = cameraScene(0), { player } = scene
const { gap, skinOf, fromLine, draw, replay, shock } = turnRig(scene, { hand: /^LeftHand/, body: /Leg|Foot|Toe|Hips|Spine|Head/, head: /^Head/ })

// Turn at once, after a normal grab, and after hanging on the plate. A short
// dive and a long one stop on opposite hands of the free immersion stroke.
for (const code of disciplines) for (const [target, wait] of [[15, .1], [40, 0], [40, 2.6]]) {
  const log = demo(code, 0, target, {}, undefined, undefined, 0, wait), movie = timeline(log)
  const d = new Dive({ code, target, site })
  const contact = log.film.find(f => f[6] === 1)[0] / 1000, turn = log.film.find(f => f[6] === 2)[0] / 1000
  movie.sample(d, turn)
  const hz = 90, pace = d.turnPace, waited = turn - contact, name = `${code} ${target} m after ${waited.toFixed(1)} s`
  const [tagArm, arm] = player.arms
  let slip = 0, inside = Infinity, near = Infinity, low = Infinity, still = Infinity, drift = 0
  let spin = 0, elbow = 0, wrist = 0, folded = Infinity, sunk = 0, thrown = 0, flick = 0, slowest = Infinity, last, station, settled
  const open: Record<string, number> = {}, held = {}, throwOf = shock(hz), flickOf = shock(hz)
  for (let i = Math.round((-waited - 1) * hz); i < 2.1 * pace * hz; i++) {
    const real = i / hz, age = i > 0 ? real / pace : real
    movie.sample(d, turn + real)
    const now = draw(d, turn + real)
    thrown = Math.max(thrown, throwOf(now.joints))
    flick = Math.max(flick, flickOf(now.tips))
    if (last) {
      const speed = now.pelvis.distanceTo(last.pelvis) * hz
      // Something always moves: the hips on the way in, then the legs coming
      // over, then the hips again as the turn takes them down past the hand.
      const feet = now.feet.distanceTo(last.feet) * hz
      if (age < .5) slowest = Math.min(slowest, Math.max(speed, feet))
      if (age > .12 && age < 1.2) still = Math.min(still, speed)
      if (age > 0) {
        spin = Math.max(spin, now.trunk.angleTo(last.trunk) * hz * 180 / Math.PI)
        for (const k of [0, 1]) {
          elbow = Math.max(elbow, now.elbows[k].distanceTo(last.elbows[k]) * hz)
          wrist = Math.max(wrist, now.wrists[k].distanceTo(last.wrists[k]) * hz)
        }
      }
    }
    last = now
    if (age > .15 && age < 1.5) for (const a of [tagArm, arm]) folded = Math.min(folded, a.a.distanceTo(a.c))
    if (age > .02 - waited) {
      const grip = gap('hand')
      settled ??= now
      station ??= now.wrists[1]
      inside = Math.min(inside, grip)
      if (age < 0) drift = Math.max(drift, now.pelvis.distanceTo(settled.pelvis))
      if (age < .74) slip = Math.max(slip, Math.abs(now.wrists[1].y - station.y))
      if (age > 0) sunk = Math.max(sunk, settled.pelvis.y - now.pelvis.y)
      // Each part of the hand has let go once it is 15 mm off its grip.
      const tips = { thumb: fromLine(arm.fingers[0].at(-1).to), fingers: fromLine(arm.fingers[2].at(-1).to), palm: grip }
      for (const key in tips) {
        held[key] ??= tips[key]
        if (age > 0 && tips[key] > held[key] + .015) open[key] ??= age
      }
    }
    near = Math.min(near, gap('body'))
    for (const q of skinOf('head')) if (Math.hypot(q.x, q.z) < .3) low = Math.min(low, q.y + target + .9475)
  }
  report(name, { slip, inside, near, low, slowest, still, spin, thrown, flick, elbow, wrist, folded, sunk, drift, ...open })
  assert(slip < .003, name + ': the hand slid along the line')
  assert(inside > .0095, name + ': fingers went through the rope')
  assert(open.thumb < open.fingers && open.fingers < open.palm, name + ': the hand let go in the wrong order')
  // The hips carry on past the hand, and nothing stops until the push is over.
  assert(sunk > .16 && still > .38 / pace, name + ': the body stopped before it turned')
  if (waited > 1) assert(drift > .04 && drift < .14, name + ': frozen at the plate')
  else assert(slowest > .25 / pace, name + ': stopped dead between the descent and the turn')
  assert(spin < 180 && elbow < 4.7 && wrist < 5.3 && thrown < 130, name + ': snapped around')
  // The thumb once stayed open until the hold ran out, then shut in one frame.
  assert(flick < 260, name + ': a finger skipped a frame')
  assert(folded > .18, name + ': elbow closed further than an arm can')
  assert(near > (finned(code) ? .1 : .05) && low > .05, name + ': legs in the line or head on the disc')
}

// Through the mask, the eyes leave the plate with the body however long the
// diver has held on to it. A longer wait must not make them jump at the tag.
const eyes = cameraScene(2)
for (const code of disciplines) for (const wait of [.01, .3, 1.2, 2.6]) {
  const log = demo(code, 0, 40, {}, undefined, undefined, 0, wait), movie = timeline(log)
  const d = eyes.dive = new Dive({ code, target: 40, site })
  const contact = log.film.find(f => f[6] === 1)[0] / 1000, turn = log.film.find(f => f[6] === 2)[0] / 1000
  let last, pace, fastest = 0, jolt = 0
  for (let i = Math.round((contact - turn - 1) * 60); i < 132; i++) {
    movie.sample(d, eyes.time = turn + i / 60)
    eyes.render(0)
    const view = eyes.camera.quaternion.clone()
    if (last) {
      const step = last.angleTo(view) * 180 / Math.PI
      fastest = Math.max(fastest, step)
      jolt = Math.max(jolt, Math.abs(step - (pace ?? step)))
      pace = step
    }
    last = view
  }
  const name = `${code} eyes after ${(turn - contact).toFixed(1)} s`
  report(name, { fastest, jolt })
  assert(fastest < 3.6 && jolt < 1.1, name + ': the view snapped, in degrees per frame')
}

// A replay shows the turn the player saw, and so does a seek back into it.
for (const code of disciplines) {
  const film = new Film()
  const { d } = arrive(code, 40, 90, false, .35, d => film.take(d, d.cycle))
  d.turn()
  film.take(d, d.cycle)
  const { off, when } = replay(d, athlete(code, 40, false), film)
  report(code + ' replay', { off, when })
  assert(off < .03, code + ': the replay shows a different turn')
}
console.log('PASS · arrival, grip, release, clearance, push, eyes and replay of the turn at the plate')
