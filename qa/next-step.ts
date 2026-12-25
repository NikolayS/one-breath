// The next step is offered when the last best left enough for it, not again
// and again after it failed, and not after six easy repeats.
import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { sites } from '../src/world.ts'

type Style = 'held' | 'pairs' | 'coast'
function swim(code: string, target: number, training, style: Style) {
  const site = sites[events[code].pool ? 4 : 0]
  const d = new Dive({ code, target, site, training, perks: loadout(fresh(), events[code], site).perks }), control = strokeControl(d)
  let was = false
  d.start()
  for (let i = 0; i < 40 * 1200 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.check || d.ears > .72) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const kick = d.sta ? d.focus < .5 : style === 'held' ? true : style === 'pairs' ? d.t % 2 < 1.3 :
      d.up ? !d.liftedHome : d.pool ? d.t % 1.7 < .8 : d.b <= .1 || d.v < .5
    if (kick && !was) control?.press(d)
    was = kick
    if (control) control.tick(d, 1 / 40, kick)
    else d.tick(1 / 40, kick)
  }
  return d
}
type Card = { target: number, white: boolean, left: number, blackout: boolean }
function career(code: string, dives: number, style: Style, start?: object) {
  let training = trainingProfile(start)
  const cards: Card[] = [], limits = range(code, 200)
  for (let i = 0; i < dives; i++) {
    const target = goalFor(training, code, limits), d = swim(code, target, structuredClone(training), style)
    settleTraining(training, { code, card: d.card, target, result: Math.floor(d.progress * 10) / 10,
      energy: Math.round(d.energy), blackout: d.blackout, turned: d.turned } as any, limits)
    cards.push({ target, white: d.card === 'white', left: Math.round(d.energy), blackout: d.blackout })
    if (i % 5 === 4) training = trainingProfile(JSON.parse(JSON.stringify(training)))
  }
  return { cards, training, best: training.best[code],
    text: code + ' ' + style + ' · ' + cards.map(c => c.target + (c.white ? ':' + c.left : c.blackout ? ':B' : ':-')).join(' ') }
}
const master = (code: string, best: number) => ({ xp: 1100, practice: { [code]: 300 }, best: { [code]: best } })
const shown: string[] = []
let careers = 0

// The swimmer from the report: 30 more dives around a 200 m best.
for (const [code, best] of [['DYN', 150], ['DYN', 200], ['DYNB', 150], ['DNF', 125], ['CWTB', 80], ['CWT', 85], ['FIM', 90]] as const)
  for (const style of ['held', 'pairs', 'coast'] as const) {
    // Only a best this swimmer can repeat.
    if (swim(code, best, trainingProfile(master(code, best)), style).card !== 'white') continue
    careers++
    const { cards, text } = career(code, 30, style, master(code, best))
    const missed = cards.map((c, i) => c.white ? -1 : i).filter(i => i > 0)
    if (code === 'DYN') shown.push(text)
    assert(missed.length <= 2, missed.length + ' of 30 suggested dives failed · ' + text)
    for (const i of missed) {
      const again = cards.findIndex((c, j) => j > i && c.target >= cards[i].target)
      if (again < 0) continue
      const before = Math.max(...cards.slice(0, i).filter(c => c.target === cards[i - 1].target).map(c => c.left))
      const after = Math.max(...cards.slice(i + 1, again).map(c => c.left))
      assert(after >= before + 5, 'Asked again with ' + after + '% left after ' + before + '% was not enough · ' + text)
    }
  }
assert(careers > 12, 'Only ' + careers + ' careers')

// A new diver. Two comfortable cards are enough for the next step: a straight
// line from the last cost leaves something at the longer distance.
for (const code of ['CWTB', 'CWT', 'FIM', 'CNF', 'DYN', 'DYNB', 'DNF', 'STA']) for (const style of ['held', 'pairs', 'coast'] as const) {
  const { cards, best, text } = career(code, 24, style), { step } = trainingRules[code]
  if (code === 'DNF') shown.push(text)
  let easy = 0
  for (const [i, { target, left, white }] of cards.entries()) {
    if (target !== cards[i - 1]?.target) easy = 0
    assert(easy < 2, 'A third time ' + target + ' after two cards with plenty left · ' + text)
    if (white && target === Math.max(...cards.slice(0, i + 1).map(c => c.target)) && left >= 12 &&
      (100 - left) * (target + step) / target < 95) easy++
  }
  assert(cards.filter(c => !c.white).length <= 1, 'Too much is asked · ' + text)
  assert(best >= trainingRules[code].form * .5, 'The way up is closed · ' + text)
}
console.log('PASS · The next step follows the reserve of the last cards\n' + shown.join('\n'))
