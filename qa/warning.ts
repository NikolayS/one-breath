import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { trainingProfile, fitness, goalFor, trainingRules } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

// A warning is only worth showing while there is time to act on it. This
// player follows the prompts with the live stroke controller, and kicks
// all the way up without pacing the return.
export function follow(code: string, target: number, training, {
  site = sites[events[code].pool ? 4 : 0], step = 1, react = 1.5, obey = true, hz = 45, tap = false,
} = {}) {
  const d = new Dive({ code, target, site, training, perks: loadout(fresh(), events[code], site).perks })
  const controls = strokeControl(d)
  // The live view used to have a single warning, and a hint in the pool.
  const level = () => (d as any).returnCue ?? (d.lowDescentReserve || (d.pool && d.energy < 16) ? 2 : 0)
  const seen: { at: number, depth: number, reserve: number }[] = []
  let pressed = false
  d.start()
  for (let i = 0; i < hz * 1200 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.check || d.ears > .72) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    if (d.phase === 'down' || d.phase === 'swim' || d.sta)
      while (seen.length < level()) seen.push({ at: d.t, depth: d.d, reserve: d.energy })
    const warned = seen[step - 1]
    if (obey && warned && d.t >= warned.at + react && ['down', 'swim', 'static'].includes(d.phase)) d.turn()
    const swim = d.sta ? d.focus < .5 : d.pool || d.up ? true : tap ? d.t % 1.6 < .3 : d.b <= 0 || d.v < .4
    if (swim && !pressed) controls?.press(d)
    pressed = swim
    if (controls) controls.tick(d, 1 / hz, swim)
    else d.tick(1 / hz, swim)
  }
  assert(d.finished, code + ' never finished')
  return { d, seen }
}
const name = ({ d, seen }: ReturnType<typeof follow>) => d.code + ' ' + d.target + ' m, warned at ' +
  seen.map(s => s.at.toFixed(1) + ' s').join(' and ') + ', ' + d.card + ' with ' + d.energy.toFixed(1) + '% · ' + d.reason

const skilled = (code: string, best: number, xp = 1100) =>
  trainingProfile({ xp, practice: { [code]: 300 }, best: { [code]: best } })
const depth = ['CWTB', 'CWT', 'FIM', 'CNF', 'VWT', 'SKA', 'NLT']
const levels = (code: string): [string, ReturnType<typeof trainingProfile>][] => [
  ['new diver', trainingProfile()],
  ['club', trainingProfile({ xp: 450, practice: { [code]: 180 }, best: { [code]: 25 } })],
  ['advanced', skilled(code, code === 'CNF' ? 45 : 60)],
]
// Disciplines are independent. --part=0/3 takes every third one.
const [part, parts] = (process.argv.find(a => a.startsWith('--part='))?.slice(7) ?? '0/1').split('/').map(Number)
const mine = (codes: string[]) => codes.filter((_, i) => i % parts === part)
let dives = 0, least = 100
for (const code of mine(depth)) for (const [who, training] of levels(code)) {
  const known = fitness(training, code).familiar
  // The second line is colder and has a current.
  for (const [over, site] of [[5, sites[0]], [15, sites[26]], [40, sites[0]]] as const) {
    const target = Math.min(range(code, site.limit)[1], known + over)
    if (target <= known) continue
    for (const [step, react] of [[1, 1.5], [2, 0], [2, 1.5]]) {
      const run = follow(code, target, training, { site, step, react })
      dives++
      assert(!run.d.blackout && !run.d.intervention, who + ' obeyed the warning and blacked out: ' + name(run))
      if (run.d.card === 'white') continue
      assert(run.seen.length >= step, who + ' was never warned: ' + name(run))
      least = Math.min(least, run.d.energy)
      assert(run.d.energy >= (step === 1 ? 5 : react ? 2 : 4), who + ' surfaced on empty: ' + name(run))
      // Early is no use either. Leave the range the diver has earned alone.
      assert(run.seen[0].depth > known - 4, who + ' was warned inside the range: ' + name(run))
    }
  }
}
console.log('PASS · ' + dives + ' depth dives turned on a warning, at least ' + least.toFixed(1) + '% left')

let swims = 0
for (const code of mine(['DYN', 'DYNB', 'DNF', 'STA']))
  for (const training of [trainingProfile(), skilled(code, trainingRules[code].form)]) {
    const f = fitness(training, code)
    for (const target of code === 'STA' ? [f.familiar + 60, f.familiar + 180] : [f.familiar + 25, f.familiar + 100])
      for (const react of [0, 2.5]) {
        const run = follow(code, target, training, { step: 1, react })
        swims++
        assert(!run.d.blackout, 'A warned swimmer could not stop in time: ' + name(run))
        if (run.d.card !== 'white') assert(run.d.energy > 3, 'Stopped on empty: ' + name(run))
      }
  }
console.log('PASS · ' + swims + ' pool attempts stopped on a warning')

// A suggested goal with reserve in hand never shows a warning.
let calm = 0
for (const code of mine([...depth, 'DYN', 'DYNB', 'DNF', 'STA']))
  for (const [, training] of levels(code)) {
    const site = sites[events[code].pool ? 4 : 0]
    const run = follow(code, goalFor(training, code, range(code, site.limit)), training, { site, obey: false })
    assert.equal(run.d.card, 'white', 'Suggested goal: ' + name(run))
    if (run.d.energy >= 14) assert.equal(run.seen.length, 0, 'Warned on a comfortable dive: ' + name(run))
    calm++
  }
console.log('PASS · ' + calm + ' suggested goals')
