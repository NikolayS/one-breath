import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { eliteProfile, fitness, goalFor, trainingProfile, trainingRules } from '../src/training.ts'
import { trainingGoal } from '../src/training-view.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

// Depth earned in one discipline helps in the others, by about half. The
// owner set both ends: 40 m in bifins and on the line is comfortable for a
// diver with an 80 m monofin best, and 80 m there is still out of reach.
const swimming = ['CWT', 'CWTB', 'FIM', 'CNF']
const specialist = (code: string, best: number, xp = 1100, more = {}) =>
  trainingProfile({ xp, practice: { [code]: 300 }, best: { [code]: best, ...more } })
function dive(code: string, target: number, training) {
  const site = sites[0]
  const d = new Dive({ code, target, site, training, perks: loadout(fresh(), events[code], site).perks })
  const controls = strokeControl(d)
  let pressed = false, warned = false
  d.start()
  for (let i = 0; i < 45 * 900 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .72) d.equalize()
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    warned ||= d.returnCue > 0
    const swim = d.up ? d.d > 6 || d.v > -.38 : d.b <= 0 || d.v < .4
    if (swim && !pressed) controls.press(d)
    pressed = swim
    controls.tick(d, 1 / 45, swim)
  }
  return { d, warned }
}

const expert = specialist('CWT', 80)
for (const [code, comfortable] of [['CWTB', 40], ['FIM', 40], ['CNF', 30]] as const) {
  const f = fitness(expert, code)
  assert.equal(f.familiar, comfortable, code + ' range after an 80 m CWT best')
  assert.equal(trainingGoal(expert, code, sites[0]), comfortable, code + ' goal')
  assert.equal(f.technique, 0, 'Technique points carried over to ' + code)
  const { d, warned } = dive(code, comfortable, expert)
  assert(d.card === 'white' && !d.rangeCost && !warned && d.energy >= 14 && d.energy < 45,
    code + ' ' + comfortable + ' m is not comfortable · ' + d.card + ' ' + d.energy.toFixed(1) + '%')
  const far = dive(code, 80, expert).d
  assert(far.blackout && !far.tag && far.rangeCost > 10, code + ' 80 m came for free · ' + far.card)
  console.log(code, 'range', f.familiar, 'm ·', comfortable, 'm', d.card, d.energy.toFixed(0) + '% · 80 m', far.card, 'at', far.best.toFixed(0), 'm')
  // Reaching the rest takes white cards here, one step at a time.
  const own = structuredClone(expert)
  own.best[code] = comfortable
  own.practice[code] = 50
  assert.equal(fitness(own, code).familiar, comfortable + 5, code + ' did not build on the carried range')
}

// It works both ways between the four, and rounds down to a step.
assert.equal(fitness(specialist('FIM', 70), 'CWT').familiar, 35)
assert.equal(fitness(specialist('CNF', 60), 'CWTB').familiar, 30)
assert.equal(fitness(specialist('CWT', 125), 'FIM').familiar, 60)
// Riding a sled teaches nobody to swim down.
for (const sled of ['NLT', 'SKA', 'VWT']) assert.equal(fitness(specialist(sled, 85), 'CWT').familiar,
  fitness(trainingProfile({ xp: 1100 }), 'CWT').familiar, sled + ' carried over')
for (const sled of ['NLT', 'SKA', 'VWT']) for (const code of ['DYN', 'STA'])
  assert.equal(fitness(specialist(sled, 85), code).familiar, fitness(trainingProfile({ xp: 1100 }), code).familiar, sled + ' carried over')

// Holding a breath is one skill in the water column, the pool and static. An
// earlier version kept them apart, and a 105 m diver blacked out at 47 m DYN
// after 44 s. About half helps the first dive elsewhere, a third without fins.
const pool = sites.find(s => s.pool)!
function still(target: number, training) {
  const d = new Dive({ code: 'STA', target, site: pool, training, perks: loadout(fresh(), events.STA, pool).perks })
  d.start()
  for (let i = 0; i < 30 * 900 && !d.finished; i++) {
    if (d.phase === 'protocol') d.signal(d.protocol)
    if (d.check > 0) d.equalize()
    d.tick(1 / 30, d.focus < .48)
  }
  return d
}
function lengths(code: string, target: number, training) {
  const d = new Dive({ code, target, site: pool, training, perks: loadout(fresh(), events[code], pool).perks })
  const controls = strokeControl(d)
  let pressed = false
  d.start()
  for (let i = 0; i < 45 * 600 && !d.finished; i++) {
    if (d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = d.b <= 0 || d.v < .55
    if (swim && !pressed) controls.press(d)
    pressed = swim
    controls.tick(d, 1 / 45, swim)
  }
  return d
}
const deep = specialist('CWT', 105)
for (const [code, from, first, whole] of [
  ['DYN', deep, 100, 225], ['DYNB', deep, 100, 225], ['DNF', deep, 50, 175], ['STA', deep, 240, 480],
  ['DYNB', specialist('DYN', 225), 100, 225], ['STA', specialist('DYN', 225), 225, 450],
  ['CWT', specialist('DYN', 225), 45, 95], ['DYN', specialist('STA', 480), 100, 225], ['CWTB', specialist('STA', 480), 50, 100],
] as const) {
  const f = fitness(from, code), event = f.carried?.from + ' to ' + code
  assert.equal(f.familiar, first, code + ' range after ' + JSON.stringify(from.best))
  assert.equal(goalFor(from, code, range(code, 200)), first, event + ' goal')
  assert.equal(f.technique, 0, 'Technique points carried over: ' + event)
  const swim = (target: number) => code === 'STA' ? still(target, from) : events[code].pool ? lengths(code, target, from) : dive(code, target, from).d
  const d = swim(first), far = swim(whole)
  assert(d.card === 'white' && !d.rangeCost && d.energy >= 14 && d.energy < 50, event + ' ' + first + ' · ' + d.card + ' ' + d.energy.toFixed(1) + '% ' + d.reason)
  assert(far.blackout && far.rangeCost > 3 && far.progress < .75 * whole, event + ' ' + whole + ' came for free')
  console.log(event, first, d.card, d.energy.toFixed(0) + '% ·', whole, far.card, 'at', (code === 'STA' ? far.t : far.progress).toFixed(0))
}
// Beginners gain nothing. The first white cards count where they were earned.
for (const [code, best] of [['CWTB', 20], ['CWT', 20], ['FIM', 15], ['DYN', 50], ['DYNB', 50], ['STA', 90]] as const)
  for (const other of [...swimming, 'DYN', 'DYNB', 'DNF', 'STA']) if (other !== code)
    assert.equal(fitness(specialist(code, best, 250), other).familiar, fitness(trainingProfile({ xp: 250 }), other).familiar,
      'A beginner with ' + code + ' ' + best + ' got more ' + other)

// Nobody loses range, a goal or endurance, whatever the save holds. Without
// a best in another depth discipline nothing changes at all.
const kept = JSON.parse(await Bun.file(new URL('./carry-over.json', import.meta.url)).text())
let compared = 0
for (const [saved, code, familiar, goal, capacity] of kept) {
  const profile = trainingProfile(saved)
  const f = fitness(profile, code), now = goalFor(profile, code, range(code, 200))
  assert(f.familiar >= familiar && now >= goal && f.capacity >= capacity - 1e-9, code + ' got smaller · ' + JSON.stringify(saved))
  const others = Object.keys(saved.best).some(other => other !== code)
  if (!others) assert.deepEqual([f.familiar, now, f.capacity], [familiar, goal, capacity], code + ' changed for a single-event diver')
  compared++
}
for (const code of Object.keys(events)) {
  const f = fitness(trainingProfile(), code)
  assert.equal(f.familiar, trainingRules[code].step === 0 ? 0 : { DYN: 25, DYNB: 25, DNF: 25, STA: 45 }[code] ?? (f.familiar > 10 ? f.familiar : 10))
  assert(eliteProfile(code))
}
console.log('PASS · Half carries over between ' + swimming.join(', ') + ' and ' + compared + ' earlier profiles keep theirs')
