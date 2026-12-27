import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { sites, tour } from '../src/world.ts'
import { buy, fresh, gear, loadout, slots } from '../src/equipment.ts'
import { restoreProfile, saveProfile } from '../src/profile.ts'
import { SurfacePlan } from '../src/at-buoy.ts'
import { eliteProfile, fitness, goalFor, cardXP, settleTraining, nextStep, trainingProfile, trainingRules } from '../src/training.ts'
import { trainingGoal, trainingBoard } from '../src/training-view.ts'

const base = fresh()
const full = fresh()
full.credits = 1e6
full.completed = tour.map(stage => stage.id)
for (let i = 0; i < slots.length; i++) buy(full, gear.filter(g => g.s === i).sort((a,b) => b.val - a.val)[0].id)
function play(code, target, training, { kit = base, site = sites[events[code].pool ? 4 : 0],
  hz = 30, assist = true, mode = 'Training', coast = false, intervals = false } = {}) {
  const d = new Dive({ code, target, site, assist, training, mode, perks: loadout(kit, events[code], site).perks })
  d.start()
  let bottom
  for (let i = 0; i < hz * 1400 && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.check || (!assist && d.ears > 0.72)) d.equalize()
    if (d.phase === 'plate') {
      bottom = d.energy
      d.turn()
    }
    if (d.phase === 'wall' && (!d.sprint || d.energy > 96)) d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = d.sta ? d.focus < 0.5 : d.pool ? d.sprint || !coast || d.v < d.maxSpeed * .89 :
      d.up ? !coast || d.d > 6 || d.v > -.38 : !coast || d.d < 19 || d.v < .36
    const ascent = d.t - d.turnAt - 3
    const rest = intervals && d.up && ascent > 0 &&
      (code === 'CWTB' ? ascent % 1.9 >= 1.3 : ascent % 3.2 >= 2.2)
    d.tick(1 / hz, Boolean(swim && !rest))
  }
  assert(d.finished && Number.isFinite(d.energy), code)
  return { d, bottom }
}

assert.equal(base.target, 10)
assert.equal(fitness(base.training, base.code).level, 1)
assert.equal(trainingGoal(base.training, 'DYNB', sites[4]), 25)
assert.equal(trainingBoard(base, (action) => action).match(/practice\./g).length, Object.keys(events).length)

// A legacy best must neither confer elite capacity nor disappear.
const old = { ...full, target: 90, code: 'CWTB', tour: 9, mode: 'World tour',
  logs: [{ code: 'CWTB', card: 'white', result: 90, film: [[0,1,2]] }] }
delete old.training
const restored = restoreProfile(fresh(), old)
assert.deepEqual(restored.logs, old.logs)
assert.deepEqual(restored.completed, old.completed)
assert.deepEqual(restored.equipped, old.equipped)
assert.equal(restored.credits, old.credits)
assert.deepEqual([restored.mode, restored.tour, restored.target, restored.training.xp], ['Training', -1, 10, 0])
assert.deepEqual(trainingProfile({ xp: -1, practice: { CWT: Infinity, fake: 50 } }), { xp: 0, practice: { CWT: 0 }, best: {}, spare: {}, lungs: 6.2 })

// Same 90 m target as the reported issue. No live mode, venue refit,
// automatic EQ, sled or previous top-end kit confers endurance.
for (const code of Object.keys(events).filter(c => !events[c].pool)) {
  for (const kit of [base, restored]) for (const mode of ['Training', 'Competition', 'World tour']) {
    for (const assist of [true, false]) {
      const { d, bottom } = play(code, 90, kit.training, { kit, mode, assist, coast: true })
      assert(d.blackout && d.card === 'red' && d.best < 50 && bottom == null && !d.tag, code)
    }
  }
}
const beginner = play('CWTB', 10, base.training, { coast: true })
assert(beginner.d.card === 'white' && beginner.d.energy > 25 && beginner.d.energy < 50)
assert(beginner.d.depthCost > 0 && beginner.d.strokeCost > 0 && beginner.d.energy < beginner.bottom)
const first = play('CWTB', 10, base.training, { hz: 90 })
const repeated = play('CWTB', 10, base.training, { hz: 120 })
assert(Math.abs(first.d.energy - repeated.d.energy) < 0.2)
const plan = new SurfacePlan(new Dive({ site: sites[0], code: 'CWTB', target: 10, training: base.training }), base)
plan.discipline('CWT')
plan.aim(90)
const changed = plan.build().next
assert.equal(changed.fitness.level, 1)
assert.equal(changed.reserveScale, first.d.reserveScale)
assert.equal(changed.reserveScale, plan.preview().reserveScale)

const limits = range('CWTB', sites[0].limit)
const player = fresh()
for (const card of ['red', 'yellow']) {
  const gain = settleTraining(player.training, { code: 'CWTB', target: 90, card }, limits)
  assert.equal(gain.gain, 0)
  assert.deepEqual(player.training, base.training)
}
const settle = d => settleTraining(player.training, d, limits)
assert.equal(settle(first.d).gain, 50)
const next = play('CWTB', 10, player.training)
assert(next.d.energy > first.d.energy)
const result = settle(next.d)
assert.deepEqual([result.level, result.practice, result.next], [2, 33, 15])
assert.equal(fitness(player.training, 'CNF').technique, 0)
assert.equal(fitness(player.training, 'CNF').level, 2)
player.target = 15
let raw
assert(saveProfile(player, (_, data) => { raw = data }))
const saved = restoreProfile(fresh(), JSON.parse(raw))
assert.deepEqual(saved.training, player.training)
assert.equal(saved.target, 15)

// A complete career built from playable cards. Check both the cost of
// practising and the resulting benefit, without giving the player free gear.
let goal, count = 2
while (player.training.xp < 1100 && count++ < 50) {
  goal = goalFor(player.training, 'CWTB', limits)
  const { d } = play('CWTB', goal, player.training, { coast: true, assist: false })
  assert.equal(d.card, 'white', 'progression stalled at ' + goal)
  const xp = cardXP(player.training, 'CWTB', goal, limits)
  assert.equal(settle(d).gain, xp)
}
assert.equal(count, 22)
assert.equal(fitness(player.training, 'CWTB').level, 12)
assert(cardXP(player.training, 'CWTB', 10, range('CWTB', 10)) < 10)
// Max XP alone no longer grants full specialist endurance. Build up
// through the next personal bests before the 90 m attempt.
for (let target = player.training.best.CWTB + 5; target < 90; target += 5) {
  const { d } = play('CWTB', target, player.training, { coast: true })
  assert(d.card === 'white' && d.rangeCost === 0)
  assert.equal(settle(d).gain, 0)
}
const elite = play('CWTB', 90, player.training, { coast: true })
assert(elite.bottom < 65 && elite.d.card === 'white' && elite.d.energy < 30)
assert.equal(settle(elite.d).gain, 0)
const untrained = play('CWTB', 90, trainingProfile({ xp: 1100 }), { coast: true })
assert(untrained.d.blackout && !untrained.d.tag && untrained.d.rangeCost > 0)
const equalDistance = play('CWTB', 15, trainingProfile({ xp: 1100 }), { coast: true })
assert(equalDistance.d.strokeCost > play('CWTB', 15, player.training, { coast: true }).d.strokeCost)

// Every venue permits a beginner goal, and every discipline can still
// reach its game ceiling with practice and upgraded equipment.
let starts = 0
for (const [code, e] of Object.entries(events)) {
  for (const site of sites.filter(s => s.pool === !!e.pool)) {
    const goal = trainingGoal(base.training, code, site)
    const { d } = play(code, goal, base.training, { site })
    assert.equal(d.card, 'white', code + ' beginner at ' + site.name)
    starts++
  }
  const trained = eliteProfile(code)
  const [, max, step] = range(code, sites[0].limit)
  if (!e.speedEvent) trained.best[code] = max - step
  const kit = code === 'CWT' || code === 'CWTB'
    ? { ...full, tune: { saltKg: 4, flex: -1, suitMm: 1.5 } } : full
  const intervals = ['CWT','CWTB','VWT','FIM'].includes(code)
  const { d } = play(code, max, trained, { kit, coast: true, intervals })
  assert.equal(d.card, 'white', code + ' maximum')
}
for (const code of ['DYN','DYNB','DNF']) {
  for (let xp = 0; xp <= 1100; xp += 5) {
    for (const experience of [0, Math.min(300, xp)]) {
      const trained = trainingProfile({ xp, practice: { [code]: experience } })
      const goal = trainingGoal(trained, code, sites[4])
      const { d } = play(code, goal, trained)
      assert(d.card === 'white' && d.energy > 12, code + ' continuous swim at ' + xp)
    }
  }
}
console.log('PASS · ' + starts + ' beginner goals, 84 novice 90 m attempts, 22-card career, 15 maxima, 1326 pool plans and save migration')

// Reproduce a returning monofin specialist. Old white cards are the
// migration source even after the browser discarded their 3D recordings.
const migrated = restoreProfile(fresh(), {
  ...full, code: 'CWT', target: 125,
  training: { xp: 1100, practice: { CWT: 300, FIM: 300 }, lungs: 7 },
  logs: [
    { code: 'CWT', card: 'white', result: 125, training: {} },
    { code: 'FIM', card: 'white', target: 20, result: 20, training: {} },
    { code: 'FIM', card: 'yellow', target: 125, result: 100, training: {} },
    { code: 'FIM', card: 'red', result: 110, training: {} },
    { code: 'FIM', card: 'white', result: 140 },
  ],
})
const specialist = migrated.training
assert.deepEqual(specialist.best, { CWT: 125, FIM: 20 })
assert.equal(fitness(specialist, 'CWT').technique, 1)
assert(fitness(specialist, 'FIM').technique < .7)
// Owner's decision, 25 Dec 2026: depth earned in one discipline gives about
// half of it in the others. This goal was 25 m, and the 100 m attempts below
// had to end above 60 m, which is now the range itself. They still never
// reach the tag, and 85 m in the best kit is a red card. See also qa/carry-over.ts.
assert.equal(trainingGoal(specialist, 'FIM', sites[0]), 60)
assert.equal(play('CWT', 125, specialist, { kit: full, coast: true }).d.card, 'white')
const draft = new SurfacePlan(new Dive({ code: 'CWT', target: 125, site: sites[0], training: specialist }), migrated)
draft.discipline('FIM')
assert.equal(draft.target, 60)
draft.aim(30)
draft.discipline('CWT')
assert.equal(draft.target, 125)
draft.discipline('FIM')
assert.equal(draft.target, 30)
assert.equal(draft.preview().form, fitness(specialist, 'FIM').technique)
assert.equal(draft.build().next.reserveScale, draft.preview().reserveScale)
for (const mode of ['Training','Competition','World tour']) for (const hz of [30, 90, 120]) {
  const { d } = play('FIM', 100, specialist, { mode, hz, kit: full, coast: true })
  assert(d.blackout && !d.tag && d.rangeCost > 0)
  assert.equal(settleTraining(specialist, d, range('FIM')).gain, 0)
  assert.equal(specialist.best.FIM, 20)
}
assert.equal(play('FIM', 85, specialist, { kit: full, coast: true }).d.card, 'red', '85 m without practice in FIM')
const own = fitness(specialist, 'FIM')
for (let i = 0; i < 30; i++)
  settleTraining(specialist, { code:'FIM', card:'white', target:10 }, range('FIM'))
assert.deepEqual(fitness(specialist, 'FIM'), own, 'Farming shallow cards bypassed the PB')
for (let i = 0; i < 15 && specialist.best.FIM < 75; i++) {
  const target = trainingGoal(specialist, 'FIM', sites[0])
  const { d } = play('FIM', target, specialist, { coast:true })
  assert(d.card === 'white' && d.rangeCost === 0, 'Local goal blocked progression')
  const before = d.form
  const card = settleTraining(specialist, d, range('FIM'))
  assert(card.gain === 0 && card.initial === before && fitness(specialist, 'FIM').technique > before)
}
assert.equal(fitness(specialist, 'FIM').technique, 1)
assert(play('FIM', 100, specialist, { kit: full, coast: true }).d.blackout, 'Mastery skipped the last 25 m')
for (let target = 80; target <= 100; target += 5) {
  const { d } = play('FIM', target, specialist, { kit: full, coast: true })
  assert.equal(d.card, 'white')
  settleTraining(specialist, d, range('FIM'))
}
assert.equal(specialist.best.CWT, 125)
assert.equal(fitness(specialist,'DYN').technique, 0)
assert.equal(fitness(specialist,'CNF').technique, 0)
assert.equal(fitness(specialist,'CWTB').technique, 0)
for (const time of [65,62,69]) settleTraining(specialist, { code:'2×50', target:100, time, card:'white' }, range('2×50'))
assert.equal(specialist.best['2×50'], 62)
assert.equal(fitness(specialist, '4×50').technique, 0)
assert.deepEqual(trainingProfile(JSON.parse(JSON.stringify(specialist))), specialist)
console.log('PASS · CWT 125 m / FIM 20 m, practice after level 12, PB migration and race times')

// Swimmers without a long breath-hold behind them need local practice for
// pool events. A deep best helps with about half (see qa/carry-over.ts), so
// that diver runs out farther along, and never gets the whole for free.
for (const code of ['DYN','DYNB','DNF','STA']) {
  const isStatic = code === 'STA'
  for (const [deep, target] of [[20, isStatic ? 240 : 100], [125, isStatic ? 720 : 275]] as const) {
    const t = trainingProfile({ xp: 1100, lungs: 7, practice: { CWT: 300, [code]: 300 },
      best: { CWT: deep, [code]: isStatic ? 45 : 25 } })
    for (const hz of [30,120]) {
      const { d } = play(code, target, t, { kit: full, coast: true, hz })
      assert(d.blackout && d.rangeCost > 0 && !d.depthCost && d.progress < d.target, code + ' ' + target + ' after ' + deep + ' m CWT')
      if (deep > 20) assert(d.progress < target * .7, code + ' came for free')
    }
  }
}
// Every discipline has a path to full technique using the suggested
// targets alone. In particular, DNF must offer the last 125 m step.
for (const code of Object.keys(events)) {
  const t = trainingProfile()
  const limits = range(code, sites[0].limit)
  // No limits now builds to 150 m in 5 m steps, even after level 12.
  for (let i = 0; i < 30; i++) {
    const { d } = play(code, goalFor(t, code, limits), t, { coast: true })
    assert.equal(d.card, 'white', code + ' career goal ' + d.target)
    assert.equal(d.rangeCost, 0, code + ' charged for a suggested goal')
    settleTraining(t, d, limits)
  }
  assert.equal(fitness(t, code).technique, 1, code + ' stalled before full technique')
}
console.log('PASS · 450 career starts, 15 disciplines mastered and no cross-event pool shortcuts')

// Once technique is full, the suggestion must not drop below a proven best.
// It moves on only when the last best left reserve, and stays passable.
let followed = 0
for (const kit of [base, full]) for (const code of Object.keys(events).filter(c => !events[c].speedEvent)) {
  const limits = range(code, sites[0].limit)
  const t = eliteProfile(code)
  t.best[code] = trainingRules[code].form
  // As much as the longer dive costs, and never less than 10%.
  const { left } = nextStep(t, code, limits)
  assert(left >= 10 && (100 - left) * (t.best[code] + limits[2]) / t.best[code] <= 96, code + ' opens at ' + left + '%')
  t.spare[code] = left - 1
  assert.equal(goalFor(t, code, limits), t.best[code], code + ' advanced after a narrow finish')
  t.spare[code] = left
  assert.equal(goalFor(t, code, limits), t.best[code] + limits[2], code + ' missed a step at ' + left + '%')
  for (let i = 0; i < 40; i++) {
    const best = t.best[code], goal = goalFor(t, code, limits)
    assert(goal >= best, code + ' goal fell behind its best')
    const { d } = play(code, goal, t, { kit, coast: true })
    assert.equal(d.card, 'white', code + ' suggested an unreachable ' + goal)
    settleTraining(t, { code, card: d.card, target: goal, result: goal, energy: d.energy }, limits)
    if (goal > best) followed++
  }
  assert(t.best[code] > trainingRules[code].form, code + ' goals stopped at full technique')
}
const narrow = eliteProfile('CWTB')
narrow.best.CWTB = 80
const card = { code: 'CWTB', card: 'white', target: 100, result: 100, energy: 4 }
const long = range('CWTB', 200)
settleTraining(narrow, card, long)
assert.equal(goalFor(narrow, 'CWTB', long), 100)
settleTraining(narrow, { ...card, energy: 25 }, long)
assert.equal(goalFor(narrow, 'CWTB', long), 105)
// A finish on fumes takes the step back, although an earlier one left plenty.
settleTraining(narrow, { ...card, energy: 2 }, long)
assert.equal(goalFor(narrow, 'CWTB', long), 100)
assert.deepEqual(trainingProfile(JSON.parse(JSON.stringify(narrow))), narrow)
// Saves from before the reserve was kept recover it from their logbook.
const { spare, ...earlier } = narrow
assert.equal(goalFor(trainingProfile(earlier), 'CWTB', long), 100)
assert.equal(goalFor(trainingProfile(earlier, [{ ...card, energy: 25, training: {} }]), 'CWTB', long), 105)
console.log('PASS · Goals past mastery, ' + followed + ' further bests and saves without a spare reserve')
