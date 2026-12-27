// A narrow white card past the familiar range earns a record. Matching it
// confirms the bigger improvement in this discipline.
import assert from 'node:assert/strict'
import { readBackup, writeBackup } from '../src/backup.ts'
import { joinBackup } from '../src/bring.ts'
import { Dive, events, range } from '../src/engine.ts'
import { buy, fresh, gear, loadout, slots } from '../src/equipment.ts'
import { strokeControl } from '../src/glide.ts'
import { readSave, restoreProfile } from '../src/profile.ts'
import { cardXP, fitness, goalFor, practiceCap, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { rangeReason, trainingResult } from '../src/training-view.ts'
import { sites } from '../src/world.ts'
import { tuned } from './attempt.ts'

const backup = player => readBackup(writeBackup(player, () => ''))
const joined = (a, b) => joinBackup(a, backup(b), () => '').profile
function card(player, code, target, energy, result = 'white') {
  const log = { code, target, result: target, time: 150, card: result, energy, site: events[code].pool ? 4 : 0,
    blackout: result === 'red', entryReserve: 100, when: 1000 + player.logs.length }
  const training = settleTraining(player.training, log, range(code, 202))
  player.logs.unshift({ ...log, training })
  return training
}

// The shop kit without a tour bonus, at the same pace on all three attempts.
const kit = fresh()
kit.credits = 20000
for (let i = 0; i < slots.length; i++)
  assert(buy(kit, gear.filter(g => g.s === i).sort((a, b) => b.val - a.val)[0].id))
const site = sites[0], { tune, bursts: [drive, coast] } = tuned.FIM
const perks = loadout({ ...kit, tune }, events.FIM, site).perks
function pull(training, target: number) {
  const d = new Dive({ code: 'FIM', target, site, training, perks, mode: 'Training' })
  const controls = strokeControl(d)
  let pressed = false
  d.start()
  for (let i = 0; i < 90 * 500 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .72) d.equalize()
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const elapsed = d.t - d.turnAt - 3
    const held = d.up ? (d.d > 6 || d.v > -.38) && elapsed % (drive + coast) < drive : d.d < 19 || d.v < .36
    if (held && !pressed) controls.press(d)
    pressed = held
    controls.tick(d, 1 / 90, held)
  }
  assert(d.finished)
  return d
}
const switched = fresh()
switched.training = trainingProfile({ xp: 1100, best: { CWT: 125, FIM: 20 }, practice: { CWT: 300, FIM: 300 }, lungs: 7 })
const before = fitness(switched.training, 'FIM')
assert.equal(before.familiar, 60)
const first = pull(switched.training, 80)
assert(first.card === 'white' && first.rangeCost > 0 && first.energy < 10)
const thin = card(switched, 'FIM', 80, Math.round(first.energy))
assert.equal(thin.best, 80)
assert.equal(thin.next, 80)
assert.equal(thin.practice, 63)
assert.equal(thin.range, 80)
const hint = rangeReason('FIM', fitness(switched.training, 'FIM'))
assert.match(hint, /Match your 80 m best/)
assert(trainingResult(backup(switched).profile.logs[0], true, () => '').includes(hint))
assert.equal(fitness(switched.training, 'FIM').capacity, before.capacity)
assert.equal(fitness(switched.training, 'CWT').technique, 1)
assert.equal(pull(switched.training, 100).card, 'red')
const matched = pull(switched.training, 80)
assert(matched.card === 'white' && !matched.rangeCost && matched.energy >= 10)
const specialist = fresh()
specialist.training = trainingProfile({ xp: 1100, best: { FIM: 75 }, practice: { FIM: 300 } })
for (const copy of [joined(switched, specialist), joined(specialist, switched)]) {
  assert.equal(copy.training.best.FIM, 80)
  assert.equal(fitness(copy.training, 'FIM').technique, 1)
}
card(switched, 'FIM', 80, Math.round(matched.energy))
assert.equal(fitness(switched.training, 'FIM').technique, 1)

for (const [code, rule] of Object.entries(trainingRules)) {
  const { form, step } = rule
  const player = fresh()
  if (!step) {
    const race = card(player, code, range(code)[0], 2)
    assert.equal(player.training.best[code], 150)
    assert.equal(fitness(player.training, code).technique, race.gain / practiceCap)
    continue
  }
  const previous = form - 3 * step, limits = range(code, 202)
  const base = { xp: 1100, practice: { [code]: 300 }, best: { [code]: previous } }
  player.training = trainingProfile(base)
  const initial = fitness(player.training, code)
  const first = card(player, code, form, 0)
  const f = fitness(player.training, code)
  assert.equal(first.best, form)
  assert.equal(first.next, form)
  assert.equal(f.technique, initial.technique, code)
  assert.equal(f.capacity, initial.capacity, code)
  assert.equal(f.familiar, form)
  const recorded = trainingProfile({ xp: base.xp, practice: base.practice }, backup(player).profile.logs)
  assert.deepEqual(fitness(recorded, code), f, 'A white card arriving during a restore at ' + code)
  const price = cardXP(player.training, code, previous, limits)
  assert.equal(fitness(trainingProfile({ ...base, best: { [code]: form }, spare: { [code]: 1 } }), code).technique, 1,
    'Existing specialists keep their progress')
  const saved = readSave(JSON.stringify(player)).saved
  for (const copy of [restoreProfile(fresh(), saved), restoreProfile(fresh(), backup(player).profile),
    joined(fresh(), player), joined(player, player)]) {
    assert.deepEqual(fitness(copy.training, code), f, code)
    assert.equal(copy.logs[0].training.best, form)
    assert.equal(goalFor(copy.training, code, limits), form)
  }
  const repeat = structuredClone(player)
  card(repeat, code, form, 0, 'red')
  assert.equal(fitness(repeat.training, code).technique, initial.technique)
  card(repeat, code, previous, 80)
  assert.equal(fitness(repeat.training, code).technique, initial.technique)
  card(repeat, code, form, 40)
  assert.equal(cardXP(repeat.training, code, previous, limits), price, 'Extra reward before confirmation in ' + code)
  for (const confirmed of [repeat, joined(repeat, player), joined(player, repeat)]) {
    assert.equal(fitness(confirmed.training, code).technique, 1, code)
    assert.equal(goalFor(confirmed.training, code, limits), form + step, code)
  }
  // A comfortable stretch or a regular goal counts at once.
  const strong = fresh()
  strong.training = trainingProfile(base)
  card(strong, code, form, first.opens.left)
  assert.equal(fitness(strong.training, code).technique, 1)
  const familiar = fresh()
  familiar.training = trainingProfile({ ...base, best: { [code]: form - step } })
  card(familiar, code, form, 1)
  assert.equal(fitness(familiar.training, code).technique, 1)
}
console.log('PASS · A narrow stretch needs confirmation, ordinary goals and established records keep their gains')
