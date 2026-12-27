import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { buy, fresh, gear, loadout, slots } from '../src/equipment.ts'
import { eliteProfile } from '../src/training.ts'
import { sites, tour } from '../src/world.ts'

// Use the same shop, max tour benefit and largest avatar preset as the
// reported 130 m result. Don't normalize gear or inject a scoring bonus.
const kit = fresh()
kit.completed = tour.map(stage => stage.id)
kit.credits = 1e6
for (let i = 0; i < slots.length; i++)
  buy(kit, gear.filter(g => g.s === i).sort((a, b) => b.val - a.val)[0].id)

export type Attempt = {
  best?: number, hz?: number, hold?: boolean, rest?: number,
  pace?: number, lungs?: number, start?: ReturnType<typeof import('../src/recovery.ts').recoveryAt>,
  tune?: typeof kit.tune, bursts?: [drive: number, coast: number]
  tagDelay?: number
}
export function play(code: string, target: number, {
  best = target, hz = 90, hold = false, rest = 96, pace = .67, lungs = 7, tune, bursts, start, tagDelay = 0,
}: Attempt = {}) {
  const event = events[code], site = sites[event.pool ? 4 : 0]
  const training = eliteProfile(code)
  if (!event.speedEvent) training.best[code] = best
  training.lungs = lungs
  const d = new Dive({ code, target, site, training, assist: hz !== 90,
    mode: hz === 90 ? 'Competition' : 'Training', perks: loadout({ ...kit, tune }, event, site).perks })
  const controls = strokeControl(d)
  d.start(start)
  let pressed = false
  let returnEffort = 0, returnTime = 0
  for (let i = 0; i < hz * 1000 && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.check || (!d.assist && d.ears > .72)) d.equalize()
    if ((d.phase === 'plate' && d.atPlateTime >= tagDelay) ||
        (d.phase === 'wall' && (!d.sprint || d.energy > rest))) d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = hold || (d.sta ? d.focus < .5 : d.pool ? !!d.sprint || d.v < d.maxSpeed * pace :
      d.up ? d.d > 6 || d.v > -.38 : d.d < 19 || d.v < .36)
    const elapsed = d.t - d.turnAt - 3
    const coast = bursts && d.up && elapsed > 0 && elapsed % (bursts[0] + bursts[1]) >= bursts[0]
    if (d.phase === 'up') {
      returnEffort += d.load
      returnTime++
    }
    const active = swim && !coast
    if (active && !pressed) controls?.press(d)
    pressed = active
    if (controls) controls.tick(d, 1 / hz, active)
    else d.tick(1 / hz, active)
  }
  assert(d.finished && Number.isFinite(d.energy))
  if (d.card === 'white') {
    const spent = d.timeCost + d.strokeCost + d.depthCost + d.rangeCost + d.strainCost +
      d.braceCost + d.deepCost - d.wallCredit
    assert(Math.abs(spent + d.energy - d.entryReserve) < .001, code + ' reserve ledger')
    assert(d.sustainedCost <= d.strokeCost)
  }
  return Object.assign(d, { meanReturnEffort: returnEffort / Math.max(1, returnTime) })
}

const fin = { saltKg: 4, suitMm: 1.5, flex: -1 }
const lane = { poolMm: 1, poolBeltKg: 1, neckKg: 3, flex: 1 }
export const tuned: Record<string, Attempt> = {
  CWT: { tune: fin, bursts: [1.3, .6] },
  CWTB: { tune: fin, bursts: [1.3, .6] },
  FIM: { tune: { saltKg: 4, suitMm: 1.5 }, bursts: [2.2, 1] },
  CNF: { tune: { saltKg: 2.25, suitMm: 1.5 }, bursts: [2.2, 1] },
  VWT: { tune: { ...fin, saltKg: 2.25 }, bursts: [1.3, .6] },
  NLT: {}, SKA: {}, DYN: { tune: lane }, DYNB: { tune: lane }, DNF: { tune: lane }, STA: {},
}
