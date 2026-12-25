import { fresh, buy } from '../src/equipment.ts'
import { restoreProfile, saveProfile, key } from '../src/profile.ts'
import assert from 'node:assert/strict'
const make = () => {
  const p = fresh()
  buy(p, '0-1')
  p.logs = Array.from({ length: 145 }, (_, n) => ({
    time: n,
    film: [[0, 1, 2]],
    trace: [[3, 4, 5]],
    card: 'white',
  }))
  return p
}
for (const quota of [30, 8, 4, 1, 0]) {
  const p = make(),
    balance = p.credits
  let data = null
  assert(
    saveProfile(p, (id, value) => {
      assert.equal(id, key)
      const obj = JSON.parse(value)
      if (obj.logs.filter((l) => l.film).length > quota)
        throw Object.assign(new Error(), { name: 'QuotaExceededError' })
      data = obj
    }),
  )
  assert.equal(data.logs.filter((l) => l.film).length, Math.min(15, quota))
  assert(data.logs.filter((l) => l.trace.length).length <= 100)
  assert.equal(data.credits, balance)
  assert.equal(data.equipped[0], '0-1')
  assert.equal(data.logs[144].time, 144)
}
const session = make()
for (const target of [25, 40, 45, 50]) {
  const log = { site: 9, code: 'FIM', target, result: target, card: 'white' }
  const old = { ...session, site: 9, code: 'FIM', target, logs: [{ ...log }] }
  const current = restoreProfile(fresh(), old)
  assert.equal(current.target, Math.min(target, 40))
  assert.deepEqual(current.logs, [log])
  assert.equal(restoreProfile(fresh(), { ...old, site: 1 }).target, target)
}
assert.equal(fresh().rate, 1)
assert.equal(fresh().sound, true)
const oldSave = { ...session, rate: 2, sound: false, alarm: 0 }
delete oldSave.audioMix
const upgraded = restoreProfile(fresh(), oldSave)
assert.equal(upgraded.rate, 1)
assert.equal(upgraded.sound, true)
assert.deepEqual(upgraded.audioMix, {})
assert.equal(upgraded.alarm, 0)
assert.equal(restoreProfile(fresh(), { sound: true }).sound, true)
assert.deepEqual(upgraded.logs, session.logs)
assert.deepEqual(upgraded.equipped, session.equipped)
for (const rate of [1, 3, 4]) assert.equal(restoreProfile(fresh(), { rate }).rate, rate)
upgraded.rate = 2
upgraded.rateChosen = true
upgraded.sound = false
upgraded.soundChosen = true
upgraded.audioMix.heartbeat = false
upgraded.audioMix.voice = true
let stored
assert(
  saveProfile(upgraded, (_, json) => {
    stored = JSON.parse(json)
  }),
)
assert.equal(restoreProfile(fresh(), stored).rate, 2)
assert.equal(restoreProfile(fresh(), stored).sound, false)
assert.equal(restoreProfile(fresh(), { ...stored, sound: true }).sound, true)
assert.deepEqual(restoreProfile(fresh(), { ...stored, sound: true }).audioMix,
  { heartbeat: false, voice: true })
assert.deepEqual(fresh().audioMix, {})
// A damaged mix must not break Settings or stop the mixer from opening.
for (const audioMix of [null, 'off', 7, [], { heartbeat: null, voice: 0 }])
  assert.deepEqual(restoreProfile(fresh(), { sound: true, audioMix }).audioMix, {})
assert.deepEqual(restoreProfile(fresh(), { audioMix: { heartbeat: true, music: false, voice: 'no' } }).audioMix,
  { heartbeat: true, music: false })
console.log('PASS · Sound and real-time defaults, legacy saves, explicit mute and speed preferences')
assert.equal(
  saveProfile(session, () => {
    throw new Error('denied')
  }),
  false,
)
assert(session.logs[144].film)
console.log('PASS · Purchase persistence, five storage capacities and blocked storage')
