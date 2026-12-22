import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { afterDive, recoveryAt, reserveNeeded, restUntil } from '../src/recovery.ts'
import { Film, timeline } from '../src/film.ts'
import { legTimes } from '../src/pace.ts'
import { restoreProfile, saveProfile } from '../src/profile.ts'
import { SurfacePlan } from '../src/at-buoy.ts'

const now = 1_800_000_000_000
const at = (record, seconds) => recoveryAt(record, now + 1000 * seconds)
function attempt(code, target, rest?, site = 2, hz = 90, training = eliteProfile(code)) {
  const perks = loadout(fresh(), events[code]).perks
  const d = new Dive({ code, target, site: sites[site], training, perks, assist: true })
  const film = new Film()
  d.start(rest)
  for (let i = 0; i < 400 * hz && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / hz, true)
    film.take(d, d.cycle)
  }
  assert(d.finished)
  return { d, film: film.frames }
}

assert.equal(recoveryAt().energy, 100)
assert.equal(recoveryAt({ since: now, seconds: NaN, deficit: 90 }, now).energy, 100)
assert.equal(afterDive(new Dive({ code: 'CWT', target: 30 }), now), null)
const prior = attempt('CWT', 40).d
const saved = afterDive(prior, now)
for (const hz of [30, 60, 90, 120]) {
  let last = 101
  for (const depth of [10, 20, 40, 60, 90]) {
    const { d } = attempt('CWT', depth, null, depth > 40 ? 0 : 2, hz)
    assert.equal(d.card, 'white')
    const record = afterDive(d, now)
    const repeat = at(record, 15)
    assert(repeat.energy < last && repeat.energy >= at(record, 10).energy)
    last = repeat.energy
    if (depth >= 40) assert(repeat.energy <= 32)
    if (depth >= 60) assert(repeat.energy < 15)
    let energy = 0
    for (let t = 0; t <= record.seconds; t++) {
      const reading = at(record, t)
      assert(reading.energy >= energy && reading.energy <= 100)
      assert.equal(reading.remaining, record.seconds - t)
      assert.equal(reading.energy === 100, t === record.seconds)
      energy = reading.energy
    }
    if (hz === 90) console.log(depth, 'm · 15 s repeat', repeat.energy, '% · full in', record.seconds, 's')
  }
}
// More work, longer stops and simulated rescue affect the next start.
assert(at(afterDive({ ...prior, energy: prior.energy - 15 }, now), 15).energy < at(saved, 15).energy)
assert(afterDive({ ...prior, t: prior.t + 25 }, now).seconds > saved.seconds)
assert(afterDive({ ...prior, intervention: true }, now).seconds > saved.seconds)
assert.deepEqual(afterDive({ ...prior, target: 90 }, now), saved)
const tired = at(saved, 15)
const repeat = attempt('CWT', 40, tired).d
assert(repeat.blackout && repeat.card === 'red')
assert(afterDive(repeat, now).seconds > tired.remaining)
assert.equal(attempt('CWT', 40, at(saved, saved.seconds)).d.energy, prior.energy)
const short = attempt('FIM', 10, tired)
assert.equal(short.d.card, 'white')
const next = afterDive(short.d, now)
assert(next.seconds >= tired.remaining && at(next, 0).energy < tired.energy)
const pool = attempt('DYN', 50, tired, 4).d
assert.equal(pool.entryReserve, tired.energy)
assert(afterDive(pool, now).seconds >= tired.remaining)
assert(attempt('CWTB', 90, null, 0, 90, trainingProfile()).d.blackout)
const partial = new Dive(prior.opts)
partial.start(tired)
while (partial.d < 4 && !partial.finished) partial.tick(1 / 90, true)
const aborted = afterDive(partial, now)
assert(aborted && aborted.seconds > tired.remaining)
assert(at(aborted, 0).energy < tired.energy)
assert(aborted.seconds < saved.seconds, 'An aborted attempt used its target depth')
const shallow = attempt('CWT', 10, null, 0).d
assert.equal(attempt('CWT', 10, at(afterDive(shallow, now), 15), 0).d.card, 'white')

// Simulate saving, reloading and changing gear before the next breath.
const profile = fresh()
profile.recovery = saved
let text
assert(saveProfile(profile, (_, data) => { text = data }))
const loaded = restoreProfile(fresh(), JSON.parse(text))
const draft = new SurfacePlan(new Dive(prior.opts), loaded)
draft.discipline('FIM')
const { next: changed } = draft.build()
changed.start(at(loaded.recovery, 15))
changed.start(at(loaded.recovery, 900))
assert.equal(changed.energy, tired.energy)
assert(changed.urge > 0)

// Replays and the descent split mustn't count pre-existing fatigue as work.
const { d, film } = short
const log = { code: d.code, site: 2, target: 10, entryReserve: d.entryReserve, film, trace: d.trace }
assert.equal(d.trace[0][2], tired.energy)
const legs = legTimes(log)
assert.equal(legs.spent.reduce((sum, value) => sum + value, 0), 10 * tired.energy - film.at(-1)[3])
const player = new Dive(d.opts)
timeline(log).sample(player, -1)
assert.equal(player.energy, tired.energy)
delete log.entryReserve
timeline(log).sample(player, -1)
assert.equal(player.energy, 100)
console.log('PASS · surface recovery, repeats, persistence, pool transfer, splits and legacy replay')

// The rest advised after a white card must be enough to repeat it, and
// going straight back down must still be flagged.
for (const [code, target, site, training] of [
  ['CWTB', 10, 0, trainingProfile()], ['CWT', 10, 0, trainingProfile()], ['CNF', 10, 0, trainingProfile()],
  ['FIM', 10, 0, trainingProfile()], ['DYN', 25, 4, trainingProfile()],
  ['CWT', 40, 0, undefined], ['CWTB', 60, 0, undefined],
] as const) {
  const first = attempt(code, target, null, site, 90, training).d
  assert.equal(first.card, 'white', code + ' first dive')
  const logs = [{ code, target, card: 'white', entryReserve: 100, energy: Math.round(first.energy) }]
  const record = afterDive(first, now), needed = reserveNeeded(logs, code, target)
  const wait = restUntil(record, needed, now)
  assert(wait > 0 && wait <= record.seconds)
  assert(at(record, wait).energy >= needed && at(record, wait - 1).energy < needed)
  assert.equal(restUntil(record, needed, now + 1000 * wait), 0)
  assert.equal(attempt(code, target, at(record, wait), site, 90, training).d.card, 'white', code + ' advised rest')
}
// A half-second refresh must agree with the first whole second the
// live gauge can actually reach the displayed reserve.
const countdown = { since: now, seconds: 83, deficit: 82.4 }
for (const ms of [0, 250, 500, 750, 26040, 81500]) for (let goal = 1; goal <= 100; goal++) {
  const wait = restUntil(countdown, goal, now + ms)
  assert(at(countdown, ms / 1000 + wait).energy >= goal)
  assert(!wait || at(countdown, ms / 1000 + wait - 1).energy < goal)
}
assert.equal(restUntil(null, 90, now), 0)
assert.equal(reserveNeeded([], 'CWT', 40), 90)
assert.equal(reserveNeeded([{ code: 'CWT', target: 40, card: 'red', energy: 0 }], 'CWT', 40), 90)
console.log('PASS · Advised rest is long enough to repeat a white card')
