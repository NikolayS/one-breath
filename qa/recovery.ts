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
import * as recovery from '../src/recovery.ts'
import * as debrief from '../src/debrief.ts'
import { play, tuned } from './attempt.ts'

const now = 1_800_000_000_000
const at = (record, seconds) => recoveryAt(record, now + 1000 * seconds)
function attempt(code, target, rest?, site = 2, hz = 90, training = eliteProfile(code), wait = 0) {
  const perks = loadout(fresh(), events[code]).perks
  const d = new Dive({ code, target, site: sites[site], training, perks, assist: true })
  const film = new Film()
  d.start(rest)
  for (let i = 0; i < 400 * hz && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate' && d.atPlateTime >= wait) d.turn()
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

// The wait has to follow what the dive took, at any depth the lines allow.
// It used to stop at eight minutes from about 97 m, so a clean card and a
// blackout there cost the same, and nine seconds at a 90 m plate cost four.
const wait = d => afterDive(d, now).seconds
const line = (target: number) => play('CWT', target, { ...tuned.CWT, best: 130 })
const clean = [60, 80, 100, 115, 130].map(target => line(target))
for (const d of clean) assert.equal(d.card, 'white')
const waits = clean.map(wait)
for (let i = 1; i < waits.length; i++)
  assert(waits[i] >= waits[i - 1] + 15, 'Recovery stopped growing at ' + clean[i].target + ' m · ' + waits)
const spent = play('CWT', 130, { hold: true })
assert(spent.blackout && wait(spent) > waits.at(-1), 'A blackout recovered as fast as a white card')
const deepDives = [60, 90].map(depth => [0, 9].map(stay =>
  attempt('CWT', depth, null, 0, 90, eliteProfile('CWT'), stay).d))
for (const [prompt, late] of deepDives) {
  assert(late.card === 'white' && late.deepCost > prompt.deepCost && late.energy < prompt.energy)
  const extra = wait(late) - wait(prompt)
  assert(extra >= (late.target > 80 ? 20 : 8), 'Nine seconds at ' + late.target + ' m added ' + extra + ' s of recovery')
}
// Dives that were already in proportion keep their wait, and none passes ten minutes.
assert(waits[0] > 215 && waits[0] < 240 && waits[1] > 325 && waits[1] < 355)
let again = afterDive(deepDives[1][1], now)
for (let i = 0; i < 9; i++) {
  const owed = at(again, 15)
  const next = afterDive(attempt('CWT', 90, owed, 0).d, now)
  assert(next.seconds >= owed.remaining && next.seconds <= 600 && at(next, 0).energy <= owed.energy)
  again = next
}
console.log('PASS · Recovery at 60–130 m', waits.join(' / '), 's, blackout', wait(spent), 's')

// Two open tabs hold two copies of the save. Fatigue belongs to the diver.
{
  const { moreTired } = recovery as any
  assert(moreTired, 'An open tab cannot learn about a dive in another one')
  const deep = afterDive(prior, now), brief = afterDive(shallow, now)
  assert.equal(moreTired(undefined, deep, now), deep)
  assert.equal(moreTired(deep, undefined, now), deep)
  assert.equal(moreTired(deep, brief, now), deep)
  assert.equal(moreTired(brief, deep, now), deep)
  // An old effort that has run out never hides a fresh one.
  const later = now + 1000 * (deep.seconds - 1), fresher = afterDive(shallow, later)
  assert.equal(moreTired(deep, fresher, later), fresher)
  for (const broken of [null, {}, { since: 'x' }, 7]) assert.equal(moreTired(deep, broken, now), deep)
}

// The scorecard says why the reserve ran out and what would change it.
{
  const novice = attempt('CWT', 20, null, 0, 90, trainingProfile()).d
  assert(novice.blackout)
  assert.match(novice.reason, /beyond your 10 m range in CWT/)
  const early = attempt('CWT', 60, at(afterDive(clean[0], now), 20), 0).d
  assert(early.blackout)
  assert.match(early.reason, new RegExp('started with ' + early.entryReserve + '% reserve'))
  assert(spent.blackout && !spent.rangeCost)
  assert.match(spent.reason, /when the reserve ran out/)
  const { repeatNote } = debrief as any
  assert(repeatNote, 'A rested diver who ran out was told to rest and repeat')
  const card = (d, extra = {}) => ({ code: d.code, target: d.target, card: d.card, blackout: d.blackout,
    entryReserve: d.entryReserve, cost: { range: d.rangeCost }, ...extra })
  assert.match(repeatNote(card(novice), 10), /Rest alone won’t be enough for 20 m\. Your CWT goal is 10 m\./)
  assert.match(repeatNote(card(spent), 130), /Once you sink by yourself, let go of Kick\. On the way up, let go for 1 s in every 3 s\./)
  assert.equal(repeatNote(card(early), 60), '')
  assert.equal(repeatNote(card(clean[0]), 60), '')
  assert.match(repeatNote(card(novice, { code: '8×50', target: 400 }), 400), /Recover longer at the walls/)
}
// Leaving a page in mid-dive keeps its fatigue. Another tab may have saved a
// dive since, so nothing else in the stored save may change.
{
  const { keepRecovery } = recovery as any
  assert(keepRecovery, 'A page that is left in mid-dive writes its old profile over the other tab')
  const tired = afterDive(clean[0], now), theirs = { logs: [{ code: 'CWTB', card: 'white' }], credits: 1171, training: { xp: 50 } }
  const kept: Record<string, string> = { save: JSON.stringify(theirs) }
  const store = { getItem: k => kept[k] ?? null, setItem: (k, text) => { kept[k] = text } }
  assert.equal(keepRecovery(store, 'save', tired), true)
  assert.deepEqual(JSON.parse(kept.save), { ...theirs, recovery: JSON.parse(JSON.stringify(tired)) })
  // The more tired of both stays, whichever page is left last.
  assert.equal(keepRecovery(store, 'save', undefined), true)
  assert.deepEqual(JSON.parse(kept.save).recovery, JSON.parse(JSON.stringify(tired)))
  // Nothing readable is stored: the caller has to write a whole save.
  for (const text of [undefined, 'null', '7', '[]', '{"logs":']) {
    if (text == null) delete kept.save
    else kept.save = text
    assert.equal(keepRecovery(store, 'save', tired), false, String(text))
    assert.equal(kept.save, text)
  }
}
console.log('PASS · Two tabs share one recovery, and a blackout names its cause')
