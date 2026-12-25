import assert from 'node:assert/strict'
import { play, tuned } from './attempt.ts'
import { afterDive, recoveryAt } from '../src/recovery.ts'
import { profileChart, readProfile, reserveBreakdown } from '../src/dive-profile.ts'
import { Dive, phases } from '../src/engine.ts'
import { trainingProfile } from '../src/training.ts'
import { extendKit, fresh, slots } from '../src/equipment.ts'
import { saveProfile, restoreProfile } from '../src/profile.ts'

// A save with something else in place of a list still starts, and keeps the rest.
for (const bad of [null, 0, 'x', {}]) for (const name of ['logs', 'owned', 'equipped', 'completed']) for (const career of [true, false]) {
  const log = { code: 'CWT', card: 'white', target: 20, result: 20, energy: 40, training: {} }
  const saved = { credits: 777, logs: [log], owned: ['5-1'], ...career && { training: { xp: 50, best: { CWT: 20 } } }, [name]: bad }
  const state = extendKit(restoreProfile(fresh(), JSON.parse(JSON.stringify(saved))))
  for (const list of ['logs', 'owned', 'equipped', 'completed']) assert(Array.isArray(state[list]), list + ' is ' + state[list])
  assert.equal(state.credits, 777)
  assert.equal(state.logs.length, name === 'logs' ? 0 : 1)
  assert.equal(state.owned.includes('5-1'), name !== 'owned')
  assert.equal(state.equipped.length, slots.length)
}
assert.deepEqual(restoreProfile(fresh(), { logs: [null, { code: 'CWT', card: 'red' }, 3] }).logs, [{ code: 'CWT', card: 'red' }])

const date = 1_800_000_000_000
const stats: number[] = []
for (const hz of [30, 90, 120]) {
  const dive = play('CWT', 130, { ...tuned.CWT, best: 125, hz })
  const trace = dive.trace
  assert(!trace.some((r,i) => r.some(v => !Number.isFinite(v)) || i && r[0] <= trace[i-1][0]))
  assert.equal(readProfile(trace, dive.fillTime).fill, 100)
  assert.equal(readProfile(trace, dive.fillTime - .001).fill, undefined)
  assert.equal(readProfile(trace, 0).reserve, 100)
  const plate = trace.find(r => phases[r[8]] === 'plate')
  assert(plate && readProfile(trace, plate[0]).position === 130)
  assert(readProfile(trace, plate[0]).lift < 0)
  assert(trace.some(r => phases[r[8]] === 'up' && r[9] > 0 && r[7] < 0))
  assert.equal(readProfile(trace, dive.t).phase, 'Surface')
  assert(Math.abs(readProfile(trace, dive.t).reserve - dive.energy) < .051)
  const saved = afterDive(dive, date)
  const rested = recoveryAt(saved, date + saved.seconds * 1000)
  assert.deepEqual(rested, recoveryAt())
  const start = recoveryAt(saved, date + 15000)
  assert(start.energy < 10 && start.load > .4)
  stats.push(start.load)
  const repeat = play('FIM', 20, { start, hz })
  assert(repeat.blackout && repeat.entryReserve === start.energy)
  assert.equal(repeat.entryLoad, start.load)
  assert.equal(repeat.trace[0][6], Math.round(100 * start.load))
  assert.equal(readProfile(repeat.trace, repeat.t).reserve, 0)
  assert(profileChart(repeat).includes('Blackout'))
  const restored = play('CWT', 130, { ...tuned.CWT, best: 125, start: rested, hz })
  assert.equal(restored.energy, dive.energy)
}
assert(Math.max(...stats)-Math.min(...stats)<.01)
const easy = play('CWT', 40, tuned.CWT)
const hard = play('CWT', 40, { tune: tuned.CWT.tune, hold: true })
const a = afterDive(easy, date), b = afterDive(hard, date)
assert(hard.workSeconds > easy.workSeconds && b.load > a.load && b.seconds > a.seconds)
const start = recoveryAt(b, date + 45000)
const fatigued = play('CWTB', 15, { start })
const control = play('CWTB', 15, { start:{ ...start, load: 0 } })
assert.equal(fatigued.card, 'white')
assert(fatigued.energy < control.energy && fatigued.strokeCost > control.strokeCost)
assert.equal(recoveryAt({ ...b, load: undefined }, date).load, 0)
assert.equal(recoveryAt({ ...b, load: NaN }, date).load, 0)
assert.equal(afterDive(play('STA', 120), date).load, 0)
const race = new Dive({ code:'2×50', target:100, training:trainingProfile({xp:1100,practice:{'2×50':300}}) })
race.start({ energy:85, remaining:50, load:.2 })
for (let i=0;i<90*120 && !race.finished;i++) race.tick(1/90, true)
assert.equal(race.phase, 'wall')
assert.equal(race.energy, race.entryReserve)
assert(race.wallCredit > 0)
const avatar = fresh()
avatar.recovery = b
let raw = ''
assert(saveProfile(avatar, (_, text) => { raw = text }))
assert.deepEqual(recoveryAt(restoreProfile(fresh(),JSON.parse(raw)).recovery, date+45000), start)
const costs = reserveBreakdown('CWT', {time:30,depth:20,work:10,sustained:4,recovered:2})
assert(costs.includes('6.0 pts') && costs.includes('4.0 pts') && costs.includes('+2.0 pts'))
assert(!costs.includes('10.0 pts') && !costs.includes('NaN'))
const legacy = {code:'CWT',target:25,trace:[[0,0,100],[12,10,75],[20,0,40],[20,0,39]]}
assert.equal(readProfile(legacy.trace,6).position,5)
assert.equal(readProfile(legacy.trace,20).reserve,39)
assert(!/Pulse|Effort|Replay|NaN/.test(profileChart(legacy)))
assert.equal(profileChart({...legacy,trace:[]}), '')
console.log('PASS · time inspection, 30–120 Hz, fatigue, gear and discipline swaps, recovery, races and old recordings')
