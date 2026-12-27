// The next step is offered when the last best left enough for it, not again
// and again after it failed, and not after six easy repeats.
import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { nextDive, nextLine, trainingResult } from '../src/training-view.ts'
import { sites } from '../src/world.ts'

// All of it by default, or one of four parts: --part=0/4
const [part, parts] = process.argv.find(a => a.startsWith('--part='))?.slice(7).split('/').map(Number) ?? [0, 1]
const mine = (i: number) => i % parts === part
type Style = 'held' | 'pairs' | 'coast'
function swim(code: string, target: number, training, style: Style, rest?: Parameters<Dive['start']>[0]) {
  const site = sites[events[code].pool ? 4 : 0]
  const d = new Dive({ code, target, site, training, perks: loadout(fresh(), events[code], site).perks }), control = strokeControl(d)
  let was = false
  d.start(rest)
  for (let i = 0; i < 40 * 1200 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.check || d.ears > .72) d.equalize()
    // In a race the wall is where the reserve comes back.
    if (d.phase === 'plate' || d.phase === 'wall' && (!d.sprint || d.energy >= 90)) d.turn()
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
    settleTraining(training, { code, card: d.card, target, result: Math.floor(d.progress * 10) / 10, time: d.t,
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
if (mine(0)) for (const [code, best] of [['DYN', 150], ['DYN', 200], ['DYNB', 150], ['DNF', 125], ['CWTB', 80], ['CWT', 85], ['FIM', 90]] as const)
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
if (mine(0)) assert(careers > 12, 'Only ' + careers + ' careers')

// A new diver. Two comfortable cards are enough for the next step: a straight
// line from the last cost leaves something at the longer distance.
for (const [i, code] of ['CWTB', 'DYN', 'CWT', 'DYNB', 'FIM', 'DNF', 'CNF', 'STA', 'VWT', 'NLT', 'SKA'].entries()) if (mine(1 + i % 2)) for (const style of ['held', 'pairs', 'coast'] as const) {
  // Neither focus nor a sled asks for a rhythm.
  if (style !== 'held' && ['STA', 'NLT', 'SKA'].includes(code)) continue
  const { cards, best, text } = career(code, 30, style), { step } = trainingRules[code]
  assert.equal(cards.length, 30)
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
// Races have one distance. Thirty of them stay within reach.
if (mine(3)) for (const code of ['2×50', '4×50', '8×50', '16×50']) {
  const { cards, best, text } = career(code, 30, 'held')
  assert(cards.length === 30 && best > 0 && cards.every(c => c.white && c.target === cards[0].target), text)
}

// The diver from the review once had plenty left at this depth. Then comes a
// dive with the button held, or a tired start, and it ends on fumes. That asks
// for a repeat everywhere, until a rested and paced one leaves enough.
if (mine(3)) for (const [code, best] of [['FIM', 70], ['CWTB', 75], ['CWT', 80], ['CNF', 55]] as const) {
  const limits = range(code, 200), row: string[] = []
  for (const [style, energy] of [['held', 100], ['coast', code === 'CNF' ? 70 : 80], ['held', 60]] as const) {
    const training = trainingProfile({ ...master(code, best), spare: { [code]: 40 } })
    assert.equal(goalFor(training, code, limits), best + 5)
    const dive = (target: number, style: Style, rest?: Parameters<Dive['start']>[0]) => {
      const d = swim(code, target, structuredClone(training), style, rest)
      const log = { code, card: d.card, target, result: Math.floor(d.progress * 10) / 10, energy: Math.round(d.energy),
        entryReserve: d.entryReserve, blackout: d.blackout, turned: d.turned } as any
      log.training = settleTraining(training, log, limits)
      return log
    }
    const low = dive(best, style, energy < 100 ? { energy, remaining: 200, load: .2 } : undefined), name = code + ' ' + best + ' ' + style + ' from ' + energy + '% · ' + low.card + ' ' + low.energy + '%'
    assert(low.energy < 12, name + ' was not a narrow one')
    assert.equal(goalFor(training, code, limits), best, name + ' still leads to ' + goalFor(training, code, limits))
    assert.deepEqual(nextDive(low), ['restart', 'Repeat ' + best + ' m'], name)
    assert(nextLine(low).startsWith('Next: repeat ' + best + ' m'), name + ' · ' + nextLine(low))
    assert(!trainingResult(low, true, go => '[' + go + ']').includes('[trainNext]'), name)
    const good = dive(best, 'coast')
    assert.equal(good.card, 'white', name)
    // After a blackout it takes clearly more, so a second one may be due.
    if (!low.blackout) assert.equal(goalFor(training, code, limits), best + 5, name + ' · ' + good.energy + '% did not reopen the step')
    row.push(style + ' from ' + energy + '%: ' + (low.blackout ? 'blackout' : low.energy + '% left') + ', repeated with ' + good.energy + '%')
  }
  shown.push(code + ' ' + best + ' m · ' + row.join(' · '))
}
console.log('PASS · The next step follows the reserve of the last cards\n' + shown.join('\n'))
