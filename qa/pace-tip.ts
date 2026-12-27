// A card that left too little for a longer dive doesn't ask for one. It says
// how much has to be left and what to do with the button, and whoever does
// exactly that gets there.
import assert from 'node:assert/strict'
import { Dive, events, pretty, range, saveReserve } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { nextDive, nextLine, onward, trainingResult } from '../src/training-view.ts'
import { diveMoment } from '../src/debrief.ts'
import { sites } from '../src/world.ts'

const hz = 45
const limits = (code: string) => range(code, events[code].pool ? 200 : sites[0].limit)
// The tip to the letter: nothing while sinking, 2 s on and 1 s off on the way up.
type Style = 'held' | 'tip'
const rests = (d: Dive) => d.pool ? d.t % 3 < 2 : d.up ? (d.t - d.turnAt) % 3 < 2 : d.b <= .08
function swim(code: string, target: number, training, style: Style) {
  const site = sites[events[code].pool ? 4 : 0]
  const d = new Dive({ code, target, site, training: structuredClone(training), mode: 'Training',
    perks: loadout(fresh(), events[code], site).perks }), control = strokeControl(d)
  let was = false
  d.start()
  for (let i = 0; i < hz * 900 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .72) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const press = style === 'held' || rests(d)
    if (press && !was) control?.press(d)
    was = press
    if (control) control.tick(d, 1 / hz, press)
    else d.tick(1 / hz, press)
  }
  assert(d.finished, code + ' never finished')
  return d
}
function follow(code: string, training, style: Style) {
  const target = goalFor(training, code, limits(code)), d = swim(code, target, training, style), white = d.card === 'white'
  const log = { code, target, card: d.card, result: white ? target : Math.floor(d.best), energy: Math.round(d.energy),
    entryReserve: 100, blackout: d.blackout, turned: d.turned, reason: d.reason, site: 0, time: d.t } as any
  log.training = settleTraining(training, log, limits(code))
  return log
}
const button = (go: string, text: string) => '[' + go + ' ' + text + ']'
const longer = (line: string, code: string, target: number) => {
  const { step } = trainingRules[code]
  return Array.from({ length: 8 }, (_, i) => pretty(code, target + (i + 1) * step)).find(far => line.includes(far))
}

// Hold the button and follow the goals until they stop moving. No suggested
// dive fails on the way, and the card at the end doesn't ask for more.
for (const code of ['FIM', 'CWTB', 'CWT', 'CNF', 'VWT', 'DYN', 'DYNB', 'DNF']) {
  const training = trainingProfile(), logs: any[] = []
  for (let i = 0, same = 0; i < 50 && same < 6; i++) {
    const log = follow(code, training, 'held')
    assert.equal(log.card, 'white', code + ' ' + log.target + ' m was suggested after ' + logs[0]?.energy + '% at ' + logs[0]?.target + ' m · ' + log.reason)
    same = log.target === logs[0]?.target ? same + 1 : 0
    logs.unshift(log)
  }
  const [stuck] = logs, { target, energy } = stuck, { opens, next } = stuck.training, line = nextLine(stuck)
  const name = code + ' ' + target + ' m with ' + energy + '%'
  if (code === 'FIM') assert(target === 70 && energy < 10, 'The case from the review has moved · ' + name)
  assert(energy < opens.left && next === target, name + ' is not the plateau')
  assert.equal(line, 'Next: repeat ' + pretty(code, target) + ' with ' + opens.left + '% left. ' + saveReserve(code))
  assert(!longer(line, code, target), name + ' · ' + line)
  assert.deepEqual(nextDive(stuck), ['restart', 'Repeat ' + pretty(code, target)])
  assert(!trainingResult(stuck, true, button).includes('trainNext'), name + ' offers a longer dive below')
  // The next step in the same way ends in a blackout or on fumes.
  const again = swim(code, opens.target, training, 'held')
  assert(again.blackout || again.energy < 8, code + ' ' + opens.target + ' m held was fine after all · ' + again.energy.toFixed(1) + '%')

  // One dive by the tip leaves enough, opens the step, and that one works too.
  const better = follow(code, training, 'tip')
  assert(better.target === target && better.card === 'white' && better.energy >= opens.left + (events[code].pool ? 5 : 7),
    name + ' · the tip left ' + better.energy + '%, the card asks for ' + opens.left + '%')
  assert.equal(better.training.next, opens.target, name + ' · the tip did not open the next step')
  assert(onward(better) && nextLine(better).startsWith('Next: ' + pretty(code, opens.target)), nextLine(better))
  const step = follow(code, training, 'tip')
  assert(step.target === opens.target && step.card === 'white', code + ' ' + opens.target + ' m by the tip · ' + step.reason)
  console.log(name + ' held, ' + better.energy + '% by the tip, then ' + step.target + ' m with ' + step.energy + '% (held: ' +
    (again.blackout ? 'blackout' : again.energy.toFixed(0) + '%') + ') · ' + line)
}

// The tip holds from the first day on. On a sled there is nothing to rest for.
for (const [code, target] of [['CWTB', 10], ['CWT', 10], ['FIM', 10], ['CNF', 10], ['CWT', 30], ['FIM', 30], ['DYN', 25], ['DNF', 25]] as const) {
  const t = trainingProfile({ xp: target === 30 ? 500 : 0, practice: { [code]: target === 30 ? 150 : 0 }, best: target === 30 ? { [code]: 30 } : {} })
  const held = swim(code, target, t, 'held'), tip = swim(code, target, t, 'tip')
  assert(tip.card === 'white' && tip.energy > held.energy, code + ' ' + target + ' m · the tip leaves ' + tip.energy.toFixed(1) + '%, held ' + held.energy.toFixed(1) + '%')
}
for (const [code, best] of [['NLT', 150], ['SKA', 75]] as const) {
  const t = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: best } })
  assert(swim(code, best, t, 'held').energy > swim(code, best, t, 'tip').energy, code + ' gains from a rest')
  assert.match(saveReserve(code), /^Hold (Lift|Haul) all the way up/)
}
assert.match(saveReserve('STA'), /focus/)
assert.match(saveReserve('8×50'), /walls/)

// Whatever the save holds: a known reserve that is too low never moves the goal
// past the best, and the card never names a longer dive. An empty gauge counts.
let cards = 0
for (const [code, { step, limit }] of Object.entries(trainingRules)) if (step)
  for (let best = Math.max(limits(code)[0], 2 * step); best < limit; best += step) for (const xp of [0, 500, 1100])
    for (const practice of [0, 150, 300]) for (const energy of [0, 1, 6, 9, 14, 25]) for (const earlier of [0, 60]) {
      // Either a new best, or a repeat of one that once left plenty.
      const training = trainingProfile({ xp, practice: { [code]: practice }, best: { [code]: earlier ? best : best - step }, spare: { [code]: earlier } })
      const log = { code, target: best, result: best, card: 'white', energy, entryReserve: 100 } as any
      log.training = settleTraining(training, log, range(code, 200))
      const { opens, next } = log.training, line = nextLine(log), name = code + ' ' + best + ' with ' + energy + '%'
      if (!opens || energy >= opens.left) continue
      cards++
      if (!earlier) assert.equal(next, best, name + ' moved the goal to ' + next)
      assert.equal(nextDive(log)[0], 'restart', name)
      assert(line.includes(' with ' + opens.left + '% left. ') && !/or try/.test(line) && !longer(line, code, best), name + ' · ' + line)
    }
assert(cards > 5000, 'Only ' + cards + ' cards')

// A shorter dive that comes home nearly empty doesn't lead to a record either.
const master = () => trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 }, spare: { CWT: 30 } })
const card = (over: object) => {
  const log = { code: 'CWT', target: 80, result: 80, card: 'white', energy: 5, entryReserve: 100, ...over } as any
  log.training = settleTraining(master(), log, range('CWT', 200))
  return log
}
assert.equal(nextLine(card({ target: 60, result: 60 })), 'Next: repeat 60 m with 10% left. ' + saveReserve('CWT'))
assert.equal(nextDive(card({ target: 60, result: 60 }))[1], 'Repeat 60 m')
assert.equal(nextDive(card({ target: 60, result: 60, energy: 40 }))[1], 'Train at 85 m')
// Pacing is not what a tired diver was missing. A tour stage has its own way on.
assert.equal(nextLine(card({ entryReserve: 60 })), 'Next: repeat 80 m with 10% left. Rest longer first.')
assert.equal(nextLine(card({}), false), '')
// The replay card speaks of reserve, not of the points of the score.
const film = Array.from({ length: 42 }, (_, t) => [t * 1000, (t <= 20 ? t : 41 - t) * 100, 0, 1000 - t * 10, 0, 0, t < 20 ? 0 : t === 20 ? 1 : t < 41 ? 2 : 6, 0, 0, 2100, +(t >= 21)])
const glided = { ...card({ target: 20, result: 20 }), mode: 'Training', site: 0, system: 'AIDA', time: 41, film, coast: { start: 5, metres: 3 } }
assert.match(diveMoment([glided], glided)!.note, /same card with more reserve left\?$/)
console.log('PASS · ' + cards + ' cards with too little left ask for a better dive, not a longer one')
