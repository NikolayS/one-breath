// Follow both rigs through the same descent, turn and held return.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { play } from './attempt.ts'

function trace(code: string, beltKg = 3, pause = false) {
  const d = new Dive({ code, target: 60, site: sites[0], training: eliteProfile(code),
    mode: 'Training', assist: true, perks: { beltKg } })
  const rise: number[] = []
  d.start()
  while (!d.finished && d.t < 200) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const age = d.t - d.turnAt
    if (d.up) rise.push(-d.v)
    d.tick(1 / 90, !(pause && d.up && age >= 9 && age < 10))
  }
  assert.equal(d.card, 'white', code)
  return { down: d.turnAt, up: d.t - d.turnAt, rise, cost: d.timeCost }
}

const stone = trace('SKA'), bag = trace('NLT')
assert(stone.down > bag.down + 3 && bag.down > 35, 'Stone and sled still fall at launch speed')
assert(bag.rise[90] < .65 && bag.rise[180] > 1, 'Lift arrived before the bag inflated')
for (let t = 8; t < 16; t += 2) {
  const swing = (v: number[]) => {
    const heave = v.slice(t * 90, (t + 2) * 90)
    return Math.max(...heave) - Math.min(...heave)
  }
  assert(swing(stone.rise) > .12 && swing(bag.rise) < .05, 'Expected a pulsed haul and steady lift')
}
for (const [code, base] of [['SKA', stone], ['NLT', bag]] as const) {
  const heavy = trace(code, 4), paused = trace(code, 3, true)
  assert(heavy.down < base.down && heavy.up > base.up, code + ' ignored ballast')
  assert(paused.up > base.up && paused.cost > base.cost, code + ' free pause under load')
  const maximum = code === 'SKA' ? 90 : 200
  const result = play(code, maximum, { hold: true })
  assert(result.card === 'white' && result.energy < 10, code + ' changed reserve at full depth')
  console.log(code, '60 m split', base.down.toFixed(2), base.up.toFixed(2),
    'paused return', paused.up.toFixed(2), 'full-depth reserve', result.energy.toFixed(2))
}
