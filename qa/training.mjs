import assert from 'node:assert/strict'
import { Dive, events, range } from '../docs/engine.js'
import { sites, tour } from '../docs/world.js'
import { buy, fresh, gear, loadout, slots } from '../docs/equipment.js'
import { restoreProfile, saveProfile } from '../docs/profile.js'
import { SurfacePlan } from '../docs/at-buoy.js'
import { fitness, goalFor, cardXP, settleTraining, trainingProfile } from '../docs/training.js'
import { trainingGoal, trainingBoard } from '../docs/training-view.js'

const base = fresh()
const full = fresh()
full.credits = 1e6
full.completed = tour.map(stage => stage.id)
for (let i = 0; i < slots.length; i++) buy(full, gear.filter(g => g.s === i).sort((a,b) => b.val - a.val)[0].id)
function play(code, target, training, { kit = base, site = sites[events[code].pool ? 4 : 0],
  hz = 30, assist = true, mode = 'Training', coast = false } = {}) {
  const d = new Dive({ code, target, site, assist, training, mode, perks: loadout(kit, events[code], site).perks })
  d.start()
  let bottom
  for (let i = 0; i < hz * 1400 && !d.finished; i++) {
    if (!assist && d.fillDue) d.chargeFill()
    if (d.check || (!assist && d.ears > 0.72)) d.equalize()
    if (d.phase === 'plate') {
      bottom = d.energy
      d.turn()
    }
    if (d.phase === 'wall' && (!d.sprint || d.energy > 96)) d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = d.sta ? d.focus < 0.5 : d.pool ? d.sprint || !coast || d.v < d.maxSpeed * .89 :
      d.up ? !coast || d.d > 6 || d.v > -.38 : !coast || d.d < 19 || d.v < .36
    d.tick(1 / hz, swim)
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
assert.deepEqual(trainingProfile({ xp: -1, practice: { CWT: Infinity, fake: 50 } }), { xp: 0, practice: { CWT: 0 }, lungs: 6.2 })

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
const elite = play('CWTB', 90, player.training, { coast: true })
assert(elite.bottom < 65 && elite.d.card === 'white' && elite.d.energy < 30)
assert.equal(settle(elite.d).gain, 0)
const untrained = play('CWTB', 90, trainingProfile({ xp: 1100 }), { coast: true })
assert(untrained.d.strokeCost > elite.d.strokeCost && elite.d.energy > untrained.d.energy)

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
  const trained = trainingProfile({ xp: 1100, practice: { [code]: 300 } })
  const max = range(code, sites[0].limit)[1]
  const { d } = play(code, max, trained, { kit: full, coast: true })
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
