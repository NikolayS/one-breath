import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { buy, fresh, gear, loadout, slots } from '../src/equipment.ts'
import { eliteProfile, trainingRules } from '../src/training.ts'
import { sites, tour } from '../src/world.ts'

// Use the same shop, max tour benefit and largest avatar preset as the
// reported 130 m result. Don't normalize gear or inject a scoring bonus.
const kit = fresh()
kit.completed = tour.map(stage => stage.id)
kit.credits = 1e6
for (let i = 0; i < slots.length; i++)
  buy(kit, gear.filter(g => g.s === i).sort((a, b) => b.val - a.val)[0].id)

type Attempt = {
  best?: number, hz?: number, hold?: boolean, rest?: number,
  tune?: typeof kit.tune, bursts?: [drive: number, coast: number]
}
function play(code: string, target: number, {
  best = target, hz = 90, hold = false, rest = 96, tune, bursts,
}: Attempt = {}) {
  const event = events[code], site = sites[event.pool ? 4 : 0]
  const training = eliteProfile(code)
  if (!event.speedEvent) training.best[code] = best
  training.lungs = 7
  const d = new Dive({ code, target, site, training, assist: hz !== 90,
    mode: hz === 90 ? 'Competition' : 'Training', perks: loadout({ ...kit, tune }, event, site).perks })
  const controls = strokeControl(d)
  d.start()
  for (let i = 0; i < hz * 1000 && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.check || (!d.assist && d.ears > .72)) d.equalize()
    if (d.phase === 'plate' || (d.phase === 'wall' && (!d.sprint || d.energy > rest))) d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = hold || (d.sta ? d.focus < .5 : d.pool ? !!d.sprint || d.v < d.maxSpeed * .89 :
      d.up ? d.d > 6 || d.v > -.38 : d.d < 19 || d.v < .36)
    const elapsed = d.t - d.turnAt - 3
    const coast = bursts && d.up && elapsed > 0 && elapsed % (bursts[0] + bursts[1]) >= bursts[0]
    if (controls) controls.tick(d, 1 / hz, swim && !coast)
    else d.tick(1 / hz, swim && !coast)
  }
  assert(d.finished && Number.isFinite(d.energy))
  if (d.card === 'white') {
    const spent = d.timeCost + d.strokeCost + d.depthCost + d.rangeCost + d.strainCost +
      d.braceCost + d.deepCost - d.wallCredit
    assert(Math.abs(spent + d.energy - 100) < .001, code + ' reserve ledger')
    assert(d.sustainedCost <= d.strokeCost)
  }
  return d
}

for (const hz of [30, 90, 120]) {
  const repeat = play('CWT', 130, { hz })
  const next = play('CWT', 130, { hz, best: 125 })
  const forced = play('CWT', 130, { hz, hold: true })
  assert(repeat.card === 'white' && repeat.energy > 2 && repeat.energy < 8)
  assert(next.energy === repeat.energy && !next.rangeCost)
  assert(forced.blackout && forced.failurePhase === 'up' && forced.sustainedCost > repeat.sustainedCost)
  console.log(hz, 'Hz · 130 m CWT', repeat.energy.toFixed(2) + '% · held', forced.card)
}

// Full technique still leaves a discipline-specific range. The same
// inputs that succeed at an earned PB must fail on an oversized jump.
const attempts = { CWT: 130, CWTB: 125, CNF: 100, FIM: 125, NLT: 200, SKA: 90, VWT: 150,
  DYN: 300, DYNB: 275, DNF: 225, STA: 600 }
for (const [code, target] of Object.entries(attempts)) {
  const best = code === 'SKA' ? 40 : trainingRules[code].form
  const jump = play(code, target, { best })
  assert(jump.blackout && jump.rangeCost > 20 && jump.card === 'red', code + ' skipped training')
  const own = play(code, target)
  assert(own.card === 'white' && !own.rangeCost && own.energy < 26, code + ' elite reserve')
  const forced = play(code, target, { hold: true })
  if (['NLT', 'SKA'].includes(code)) assert(forced.energy < 10)
  else assert(forced.energy < own.energy, code + ' pacing should matter')
}
// The stock trim can hide excess reserve with a well-balanced kit.
// Exercise efficient configurations and the last PB step separately
// from the default setup. Race swimmers recover between lengths.
const fin = { saltKg: 4, suitMm: 1.5, flex: -1 }
const lane = { poolMm: 1, poolBeltKg: 1, neckKg: 3, flex: 1 }
const tuned: Record<string, Attempt> = {
  CWT: { tune: fin, bursts: [1.3, .6] },
  CWTB: { tune: fin, bursts: [1.3, .6] },
  FIM: { tune: { saltKg: 4, suitMm: 1.5 }, bursts: [2.2, 1] },
  CNF: { tune: { saltKg: 2.25, suitMm: 1.5 }, bursts: [2.2, 1] },
  VWT: { tune: { ...fin, saltKg: 2.25 }, bursts: [1.3, .6] },
  NLT: {}, SKA: {}, DYN: { tune: lane }, DYNB: { tune: lane }, DNF: { tune: lane }, STA: {},
}
for (const [code, setup] of Object.entries(tuned)) {
  const [, target, step] = range(code, sites[0].limit)
  const results = [30, 90, 120].map(hz => {
    const d = play(code, target, { ...setup, best: target - step, hz })
    assert(d.card === 'white' && !d.rangeCost && d.energy > 0 && d.energy < 15,
      code + ' tuned maximum at ' + hz + ' Hz · ' + d.card + ' · ' + d.energy)
    return d.energy
  })
  assert(Math.max(...results) - Math.min(...results) < .5, code + ' timing changed reserve')
}
for (const code of Object.keys(events).filter(c => events[c].speedEvent)) {
  const target = range(code)[1]
  const rush = play(code, target, { rest: 0 })
  const rested = play(code, target)
  assert(rested.card === 'white' && rested.wallCredit > 0 && rested.rangeCost === 0)
  assert(rush.energy < rested.energy && rush.t < rested.t)
  assert(target === 100 ? rush.card === 'white' : rush.blackout)
}
console.log('PASS · all 15 disciplines, long jumps, pacing, race recovery and reserve accounting')
