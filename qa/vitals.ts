import { SurfaceSwim } from '../src/drift.ts'
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { prepareDiver, breathingRate, stateLabel, beatPhase, recoveryPhase, showExposure } from '../src/vitals.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { eliteProfile } from '../src/training.ts'
import { waterSound } from '../src/sound.ts'
import { strokePose } from '../src/diver.ts'
import { sites } from '../src/world.ts'
const dt = 1 / 90
const opts = { site: sites[2], code: 'CWT', target: 40 }
const diver = new Dive(opts)
for (let i = 0; i < 900; i++) prepareDiver(diver, dt)
const calm = diver.bpm
const rest = breathingRate(diver, 10)
diver.drift = Object.assign(new SurfaceSwim(diver), { speed: 1 })
for (let i = 0; i < 900; i++) prepareDiver(diver, dt)
assert(diver.bpm > calm + 15 && breathingRate(diver, 20) > rest)
assert.equal(diver.energy, 100)
diver.drift = null
diver.start()
assert.equal(breathingRate(diver, 22), null)
while (diver.phase === 'count') diver.tick(dt, false)
assert.equal(breathingRate(diver, 25), null)
for (const rate of [30, 60, 120]) {
  const d: { bpm: number, heartBeat?: number, heartPhase?: number } = { bpm: 72 }
  for (let i = 0; i < rate * 60; i++) beatPhase(d, 1 / rate)
  assert(Math.abs(d.heartBeat + d.heartPhase - 72) < 1e-6)
}
for (const time of [0, 2, 5, 12]) {
  const d = { phase: 'protocol', surfaceTime: time }
  const actual = (recoveryPhase(time + 0.001) - recoveryPhase(time)) * 60000 / (2 * Math.PI)
  assert(Math.abs(actual - breathingRate(d, 0)) < 0.51)
  assert.equal(breathingRate(d, 0), breathingRate({ phase: 'wall', recover: true, wallTime: time }, 0))
}
function atDepth() {
  const d = new Dive(opts)
  d.phase = 'down'
  d.t = 20
  d.d = 23
  d.v = 0.86
  d.equalize()
  return d
}
const glide = atDepth(), kick = atDepth()
for (let i = 0; i < 540; i++) {
  glide.tick(dt, false)
  kick.tick(dt, true)
}
assert(glide.d > 23 && glide.energy > kick.energy && glide.bpm < kick.bpm)
assert(kick.burn > glide.burn * 2 && kick.strokeCost > 0 && glide.strokeCost === 0)
assert.equal(kick.strainCost, 0)
console.log('CWT 6 seconds · glide and kick', [glide, kick].map(d => [d.burn.toFixed(2), Math.round(d.bpm)]))
const late = atDepth()
late.equalized = 0
for (let i = 0; i < 270; i++) late.tick(dt, true)
assert(late.blockedTime > 2.9 && late.tension > 0.8 && late.strainCost > 0)
assert.equal(stateLabel(late), 'Tense')
assert(late.bpm > kick.bpm)
late.equalize()
assert.equal(late.stress, 0)
assert(late.tension > 0.8)
for (let i = 0; i < 900; i++) late.tick(dt, false)
assert(late.tension < 0.06 && late.strainCost < 1)
assert.equal(stateLabel(late), 'Steady')
const log = demo('CWT', 2, 40, {})
assert(log.trace.every(row => Number.isFinite(row[3])))
const movie = timeline(log)
const d = new Dive(opts)
movie.sample(d, 7.3)
const first = d.bpm
movie.sample(d, 23)
movie.sample(d, 7.3)
assert.equal(first, d.bpm)
timeline({ ...log, trace: log.trace.map(row => row.slice(0, 3)) }).sample(d, 12)
assert(Number.isFinite(d.bpm))
console.log('PASS · Surface breathing, heartbeat, pressure strain, recovery and legacy replays')

const deep = { site: sites[1], code: 'CWT', target: 90, assist: true, training: eliteProfile('CWT') }
function arrive(hz, target) {
  const run = new Dive({ ...deep, target })
  run.start()
  for (let i = 0; i < hz * 200 && run.phase !== 'plate' && !run.finished; i++) {
    if (run.fillDue) assert(run.chargeFill())
    run.tick(1 / hz, run.d < 21 || run.v < .36)
  }
  assert.equal(run.phase, 'plate')
  return run
}
for (const hz of [30, 60, 90, 120]) {
  const wait = (run, seconds, active = false) => {
    for (let i = 0; i < hz * seconds; i++) run.tick(1 / hz, active)
  }
  const shallow = arrive(hz, 40)
  wait(shallow, 20)
  assert(shallow.haze === 0 && shallow.deepCost === 0 && !shallow.finished)
  const prompt = arrive(hz, 90)
  assert.equal(stateLabel(prompt), 'Hazy')
  const sound = waterSound(prompt)
  wait(prompt, 1)
  prompt.turn()
  wait(prompt, 9, true)
  assert.equal(prompt.deepCost, 0)
  const late = arrive(hz, 90)
  const { bpm, urge, lungVolume, energy } = late
  wait(late, 10)
  assert.equal(stateLabel(late), 'Disoriented')
  assert(late.haze > prompt.haze + .25 && late.bpm > bpm + 10 && late.urge > urge)
  assert(late.deepCost > 2 && energy - late.energy > late.deepCost)
  assert.equal(late.lungVolume, lungVolume)
  assert(waterSound(late).cutoff < sound.cutoff && waterSound(late).gain < sound.gain)
  late.turn()
  wait(late, 3, true)
  assert(late.up && late.haze > .5 && late.d < 90)
  wait(late, 40, true)
  assert(late.up && late.haze < .2 && late.deepStrain < .001)
  const stalled = arrive(hz, 90)
  wait(stalled, 18)
  assert(stalled.finished && stalled.intervention && !stalled.blackout && !stalled.points)
  assert.equal(stalled.failurePhase, 'plate')
  const exhausted = arrive(hz, 90)
  exhausted.energy = .01
  wait(exhausted, 1)
  assert(exhausted.blackout && !exhausted.intervention)
}

const delayed = ascentDemo({ ...deep, site: 1, system: "AIDA", hold: 10 })
const replay = timeline(delayed)
assert(replay.hasSurface)
const arrival = delayed.film.find(f => f[6] === 1)[0] / 1000
const avatar = new Dive(deep)
function read(time) {
  replay.sample(avatar, time)
  return [avatar.haze, avatar.deepStrain, avatar.bpm, strokePose(avatar, avatar.cycle, time).contraction, avatar.load]
}
const peak = read(arrival + 9.8)
assert(peak[0] > .6 && peak[1] > .8)
assert.deepEqual(read(replay.finish).slice(0, 2), [0, 0])
assert.deepEqual(read(arrival + 9.8), peak)
assert.deepEqual(read(-1).slice(0, 2), [0, 0])
const working = delayed.trace.find(row => row[6] > 30)
assert(working)
assert.equal(read(working[0])[4], working[6] / 100)
timeline({ ...delayed, trace: delayed.trace.map(row => row.slice(0, 4)) }).sample(avatar, arrival + 9.8)
assert.equal(avatar.haze, 0)
assert.equal(avatar.deepStrain, 0)
assert.equal(avatar.load, 0)
const values = new Map<string, string>()
const shade = { style: {
  getPropertyValue: (key: string) => values.get(key),
  setProperty: (key: string, value: string) => values.set(key, value),
} }
function dim(overrides = {}, view = 2, motion = true) {
  const dive = { phase: 'up', energy: 10, load: .9, haze: 0, d: 8, t: 45, ...overrides }
  showExposure(shade, dive, view, motion)
  return Number(values.get('--effort'))
}
assert(dim() > dim({ energy: 60 }))
assert(dim({ energy: 60 }) > dim({ energy: 60, load: .1 }))
assert.equal(dim({ energy: 60, load: .1 }), 0)
for (const view of [0, 1, 3]) assert.equal(dim({}, view), 0)
assert.equal(dim({}, 2, false), 0)
for (const hidden of [{ phase: 'protocol' }, { pool: true }, { drift: {} }, { d: 0 }]) assert.equal(dim(hidden), 0)
console.log('PASS · Simulated deep exposure, delayed turns, recovery, blackout, intervention and replay seeking')

// At the plate, a loaded arm resists either direction of lift. Compare
// opposite loads in the same water independently of the deep delay effect.
function braceTrial(code, trim, hz) {
  const d = new Dive({ code, site: sites[2], target: 15, perks: { trim } })
  d.d = d.peakDepth = d.best = d.target
  d.t = 20
  d.phase = 'plate'
  for (let i = 0; i < 6 * hz; i++) d.tick(1 / hz, false)
  assert.equal(d.strokeCost + d.deepCost + d.depthCost, 0)
  const paid = d.braceCost
  d.turn()
  for (let i = 0; i < hz; i++) d.tick(1 / hz, true)
  assert.equal(d.braceCost, paid)
  return d
}
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  const neutral = braceTrial(code, 0, 90)
  const heavy = braceTrial(code, 1, 90)
  const light = braceTrial(code, -1, 90)
  assert(heavy.braceLoad > 0 && light.braceLoad < 0 && neutral.braceCost < .00001)
  assert(heavy.braceCost > .07 && heavy.bpm > neutral.bpm && heavy.energy < neutral.energy)
  assert(Math.abs(heavy.braceCost - light.braceCost) < 1e-6)
  for (const hz of [30, 60, 120, 144])
    assert(Math.abs(braceTrial(code, 1, hz).braceCost - heavy.braceCost) < .001)
}
for (const code of ['VWT', 'SKA', 'NLT']) assert.equal(braceTrial(code, 1, 90).braceCost, 0)
console.log('PASS · Signed grip load, reserve, release, equal and opposite forces, sled exemption')
