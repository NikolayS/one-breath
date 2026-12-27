// The career has to reward a glide. The same diver follows the suggested goals
// twice, once with the button held all the way and once with rests between
// strokes. Equalizing and signals are perfect in both, so only pacing differs.
import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { eliteProfile, fitness, goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

type Style = 'hold' | 'glide'
const kit = fresh(), lake = sites[0]
function dive(code: string, target: number, training, style: Style, hz = 45) {
  const d = new Dive({ code, target, site: lake, training, perks: loadout(kit, events[code], lake).perks })
  const controls = strokeControl(d)
  let pressed = false, turn = 0, metres = 0, strokes = 0
  d.start()
  for (let i = 0; i < hz * 900 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .72) d.equalize()
    if (d.phase === 'plate') {
      turn ||= d.t
      d.turn()
    }
    if (d.phase === 'protocol') d.signal(d.protocol)
    const home = d.t - d.turnAt - 3
    const swim = style === 'hold' || (d.up ? (d.d > 6 || d.v > -.38) && !(home > 0 && home % 3.2 >= 2.2) : d.b <= 0 || d.v < .4)
    if (swim && !pressed) controls?.press(d)
    pressed = swim
    const from = d.d, cycle = d.cycle
    if (controls) controls.tick(d, 1 / hz, swim)
    else d.tick(1 / hz, swim)
    // Whole strokes only, clear of the surface and of the plate.
    if (d.d > 8 && d.d < target - 8) {
      metres += Math.abs(d.d - from)
      strokes += d.cycle - cycle
    }
  }
  assert(d.finished, code + ' never finished')
  return { d, turn, reach: metres / strokes }
}
const settle = (t, d: Dive) => settleTraining(t, {
  code: d.code, card: d.card, target: d.target, result: d.card === 'white' ? d.target : Math.floor(d.best),
  energy: d.energy, blackout: d.blackout, turned: (d as any).turned }, range(d.code, lake.limit))
const next = (t, code: string) => goalFor(t, code, range(code, lake.limit))

// Follow the goals until full form, or until the same one came four times.
function career(t, code: string, stop: number, style: Style) {
  const cards: { goal: number, energy: number }[] = []
  let same = 0, most = 0
  while ((t.best[code] ?? 0) < stop) {
    const goal = next(t, code)
    same = goal === cards.at(-1)?.goal ? same + 1 : 1
    if (same > 4) break
    most = Math.max(most, same)
    const { d } = dive(code, goal, t, style)
    assert.equal(d.card, 'white', style + ' · suggested ' + code + ' ' + goal + ' m: ' + d.reason)
    cards.push({ goal, energy: d.energy })
    settle(t, d)
  }
  console.log(style.padEnd(5), code, cards.map(c => c.goal + ':' + c.energy.toFixed(0) + '%').join(' '))
  return { cards, most, reached: t.best[code] }
}
const held = trainingProfile(), paced = trainingProfile()
career(held, 'CWT', 60, 'hold')
career(paced, 'CWT', 60, 'glide')
for (const code of ['FIM', 'CNF']) {
  const { form, step } = trainingRules[code]
  const glide = career(paced, code, form, 'glide'), hold = career(held, code, form, 'hold')
  assert(glide.reached === form && glide.most <= 2, code + ' did not reward pacing')
  assert(glide.cards.every(c => c.energy > 20), code + ' leaves a paced diver short')
  // Nobody blacks out on a suggestion. The goal waits for a better dive.
  assert.equal(hold.reached, form - step, code + ' · holding the button got to ' + hold.reached + ' m')
  for (const { goal, energy } of glide.cards) {
    const other = hold.cards.find(c => c.goal === goal)
    if (other) assert(energy - other.energy > 12, code + ' ' + goal + ' m · a glide saves too little')
  }
  // The same avatar, with one paced dive, gets the next goal and makes it.
  settle(held, dive(code, next(held, code), held, 'glide').d)
  assert.equal(next(held, code), form, code + ' · a paced dive did not open the next goal')
  const last = dive(code, form, held, 'glide').d
  assert(last.card === 'white' && last.energy > 20, code + ' ' + form + ' m after pacing · ' + last.energy)
  settle(held, last)
  // A longer dive has to cost more when nothing is let go in between.
  const first = hold.cards.filter(c => c.goal >= form / 2)
  assert(first[0].energy - hold.cards.at(-1)!.energy > 5, code + ' stays flat with the button held')
}

// Technique carries the diver farther. These are the 60 m held-input
// regression clocks, not target times for the simulation. The former
// CWTB 49.97 s included full blade purchase throughout the descent.
// Check actual intermediate depths independently in bifin-response.ts.
for (const [code, plate] of [['CWT', 44.92], ['CWTB', 58.41], ['FIM', 58.33], ['CNF', 52.20]] as const) {
  const swim = (practice: number) => {
    const t = eliteProfile(code)
    t.practice[code] = practice
    return dive(code, 60, t, 'hold', 90)
  }
  const loose = swim(0), full = swim(300)
  const farther = full.reach / loose.reach - 1
  assert(farther > .08 && farther < .2, code + ' · technique adds ' + (100 * farther).toFixed(1) + '% per stroke')
  assert(Math.abs(full.turn - plate) < .3 && loose.turn > full.turn + 1, code + ' · full technique reached the plate at ' + full.turn.toFixed(2) + ' s')
  console.log(code, 'technique adds', (100 * farther).toFixed(0) + '% per stroke')
}
// Day one stays a white card with either hand, and an earned limit is free of it.
for (const code of ['CWTB', 'CWT', 'FIM', 'CNF']) for (const style of ['hold', 'glide'] as const) {
  const t = trainingProfile(), { d } = dive(code, 10, t, style)
  assert(d.card === 'white' && d.energy > 15, code + ' first 10 m, ' + style + ' · ' + d.energy)
  const { limit, step } = trainingRules[code], master = eliteProfile(code)
  master.best[code] = limit - step
  assert.equal(fitness(master, code).hurry, 0, code + ' charges a specialist')
}
console.log('PASS · Holding the button waits one step before full form, a glide opens it, and technique carries')
