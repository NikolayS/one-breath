import assert from 'node:assert/strict'
import { Dive } from '../docs/engine.js'
import { prepareDiver, breathingRate, stateLabel, beatPhase, recoveryPhase } from '../docs/vitals.js'
import { demo, timeline } from '../docs/film.js'
import { sites } from '../docs/world.js'
const dt = 1 / 90
const opts = { site: sites[2], code: 'CWT', target: 40 }
const diver = new Dive(opts)
for (let i = 0; i < 900; i++) prepareDiver(diver, dt)
const calm = diver.bpm
const rest = breathingRate(diver, 10)
diver.drift = { speed: 1 }
for (let i = 0; i < 900; i++) prepareDiver(diver, dt)
assert(diver.bpm > calm + 15 && breathingRate(diver, 20) > rest)
assert.equal(diver.energy, 100)
diver.drift = null
diver.start()
assert.equal(breathingRate(diver, 22), null)
while (diver.phase === 'count') diver.tick(dt, false)
assert.equal(breathingRate(diver, 25), null)
for (const rate of [30, 60, 120]) {
  const d = { bpm: 72 }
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
