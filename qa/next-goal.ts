// A white card moves the goal. The main button goes there, the repeat stays
// one tap away, and the line at the buoy speaks of the same goal.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clock, events, pretty, range, saveReserve } from '../src/engine.ts'
import { diveMoment, repeatNote, startTold, tiredStart } from '../src/debrief.ts'
import { goalFor, settleTraining, trainingProfile } from '../src/training.ts'
import { reserveNeeded, restAdvice, restUntil } from '../src/recovery.ts'
import * as view from '../src/training-view.ts'
const lines = await import('../src/at-buoy.ts') as any
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync(src.match(/^function showResult\(\) \{[\s\S]*?^\}/m)![0])
const btn = (go: string, text: string, style = '') => '<button class="' + style + '" data-do="' + go + '">' + text + '</button>'
function card(log, stage = -1) {
  let html = ''
  const state = { logs: [log], tour: stage }
  const tour = [{ id: 0 }, { id: 1 }]
  new Function('state', 'tour', 'show', 'upper', 'resultBody', 'btn', 'icon', 'events', 'pretty', 'connectProfile', 'resultRecovery', 'nextDive', 'deviceCheck', code + '\nshowResult()')(
    state, tour, (_, __, body) => { html = body }, String, l => (view.trainingResult as any)(l, true, btn, stage < 0), btn, () => '', events, pretty, () => {}, () => {}, (view as any).nextDive, undefined)
  const buttons = [...html.matchAll(/<button class="([^"]*)" data-do="([^"]*)">([^<]*)/g)].map(([, style, go, text]) => ({ style, go, text }))
  return { main: buttons.filter(b => b.style.includes('primary')), rest: buttons.filter(b => !b.style.includes('primary')) }
}
function dived(profile, code: string, target: number, color = 'white', energy = 60) {
  const log = { code, target, result: target, card: color, energy, site: 0, film: [[0]], time: 60 } as any
  log.training = settleTraining(profile, log, range(code, 200))
  return log
}
for (const [code, target] of [['CWTB', 10], ['FIM', 10], ['DYN', 25], ['STA', 45]] as const) {
  const profile = trainingProfile()
  let log = dived(profile, code, target)
  for (let i = 0; i < 6 && log.training.next === log.target; i++) log = dived(profile, code, log.target)
  const { next } = log.training, { main, rest } = card(log)
  assert(next > log.target)
  assert.equal(main.length, 1)
  assert.equal(main[0].go, 'trainNext', code + ' · the main button goes back to ' + log.target + ', the goal is ' + next + ': ' + main[0].text)
  assert(main[0].text.includes(pretty(code, next)), main[0].text)
  assert.equal(rest.filter(b => b.go === 'trainNext').length, 0, 'The same button twice')
  assert(rest.some(b => b.go === 'restart' && b.text.includes(pretty(code, log.target))), 'No way to repeat ' + log.target)

  // The buoy, at the last target and at the goal.
  const at = (target: number) => lines.goalLine({ code, target, fitness: { best: profile.best[code] } }, goalFor(profile, code, range(code, 200)))
  assert(at(log.target).includes(pretty(code, next)) && !/^Matching/.test(at(log.target)), 'The buoy says ' + at(log.target))
  assert(/goal/.test(at(next)) && at(next).includes(pretty(code, log.target)), at(next))
  assert(/best attempt/.test(at(next + 50)), at(next + 50))
}
// Everything else stays as it was.
// One line at the top says what comes next, with the reserve it takes.
const nextLine = (view as any).nextLine ?? (() => 'nothing')
{
  const said = (code: string, metres: number, ...cards: number[]) => {
    const profile = trainingProfile()
    return cards.map(energy => nextLine(dived(profile, code, metres, 'white', energy)))
  }
  assert.deepEqual(said('CWTB', 10, 30, 45), ['Next: repeat 10 m with 36% left. ' + saveReserve('CWTB'), 'Next: 15 m, or repeat 10 m with more left.'])
  assert.deepEqual(said('DNF', 25, 40, 56, 60), ['Next: repeat 25 m with 52% left. ' + saveReserve('DNF'),
    'Next: repeat 25 m like this once more, or try 50 m.', 'Next: 50 m, or repeat 25 m with more left.'])
}
const after = (code: string, best: number, spare: number, over: object, free = true) => {
  const profile = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: best }, spare: { [code]: spare } })
  const log = { ...dived(trainingProfile(), code, best), ...over } as any
  log.training = settleTraining(profile, log, range(code, 200))
  return nextLine(log, free)
}
assert.equal(after('DYN', 200, 5, { energy: 5 }), 'Next: repeat 200 m with 15% left. ' + saveReserve('DYN'))
assert.equal(after('CWT', 80, 20, { target: 40, result: 40 }), 'Next: 85 m, your CWT goal.')
assert.equal(after('CWT', 80, 20, { card: 'yellow', result: 33, fillStop: 'missed' }), 'Next: repeat 80 m.')
assert.equal(after('CWT', 80, 20, { card: 'red', blackout: true, target: 100, result: 60 }), 'Next: step back to 85 m.')
assert.equal(after('CWT', 80, 20, { card: 'yellow', result: 33, fillStop: 'missed' }, false), 'Next: repeat the stage at 80 m.')
assert.equal(after('CWT', 80, 20, {}, false), '')
const top = src.match(/^function resultBody[\s\S]*?^\}/m)![0]
assert(top.indexOf('nextLine(l') > 0 && top.indexOf('nextLine(l') < top.indexOf('class="readings"'), 'The next step is not at the top')
const profile = trainingProfile({ xp: 300, practice: { CWTB: 150 }, best: { CWTB: 25 } })
assert.equal(card(dived(profile, 'CWTB', 40, 'red')).main[0].go, 'restart')
assert.equal(card(dived(profile, 'CWTB', 15), 0).main[0].go, 'next.1')
assert.equal(card({ ...dived(profile, '2×50', 100), target: 100 }).main[0].go, 'restart')
// After a failed dive the card repeats the target, or goes back to the goal
// when the diver ran out short of it. It never asks for more.
const failed = (best: number, target: number, over: object) => {
  const profile = trainingProfile({ xp: 1000, practice: { CWT: 300 }, best: { CWT: best }, spare: { CWT: 40 } })
  const log = { code: 'CWT', target, result: target, card: 'yellow', energy: 30, site: 0, film: [[0]], time: 60, ...over } as any
  log.training = settleTraining(profile, log, range('CWT', 200))
  return { log, ...card(log), stage: card(log, 0) }
}
const missed = { result: 33.1, fillStop: 'missed' }, out = { card: 'red', blackout: true, energy: 0, result: 60 }
for (const [best, target, over, main] of [
  [80, 80, missed, 'Repeat 80 m'], [80, 80, { card: 'red' }, 'Repeat 80 m'], [80, 40, missed, 'Repeat 40 m'],
  [80, 80, out, 'Repeat 80 m'], [80, 100, out, 'Step back to 80 m'], [80, 100, { card: 'red' }, 'Repeat 100 m'],
] as const) {
  const f = failed(best, target, over), name = target + ' m after a best of ' + best + ' m, ' + f.log.card
  const all = [...f.main, ...f.rest]
  assert.equal(f.main.length, 1)
  assert.equal(f.main[0].text, main, name + ': ' + all.map(b => b.text).join(' | '))
  for (const b of [...all, ...f.stage.main, ...f.stage.rest].filter(b => b.go === 'trainNext'))
    assert(f.log.training.next < target, name + ' leads up: ' + b.text)
  assert.equal(new Set(all.map(b => b.text)).size, all.length, name + ' offers the same twice')
  assert.equal(f.stage.main[0].text, 'Repeat ' + target + ' m', 'A failed stage is repeated')
}
// A finish on fumes asks for the same dive again, whatever an earlier one had
// left. Every place that names a next dive has to say so.
for (const [code, best] of [['FIM', 70], ['CWTB', 75], ['CWT', 80], ['CNF', 55]] as const)
  for (const target of [best, best - 5]) for (const energy of [0, 3, 9]) for (const entryReserve of [100, 75, 50]) {
    const limits = range(code, 200)
    const profile = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: best }, spare: { [code]: 40 } })
    assert.equal(goalFor(profile, code, limits), best + 5)
    // Down for 20 s and back up in 20 s, so the card has something to compare.
    const film = Array.from({ length: 42 }, (_, t) => [t * 1000, 5 * target * Math.min(t, 41 - t), 0, 10 * entryReserve - t * (entryReserve - energy) / 4.1,
      0, 0, t < 20 ? 0 : t === 20 ? 1 : t < 41 ? 2 : 6, 0, 0, 2100, +(t >= 21)])
    const log = { code, target, result: target, card: 'white', energy, entryReserve, site: 0, film, time: 41, mode: 'Training',
      system: 'AIDA', reason: 'Tag returned. All surface signals accepted.' } as any
    log.training = settleTraining(profile, log, limits)
    const name = code + ' ' + target + ' of ' + best + ' m, ' + entryReserve + '% to ' + energy + '%', { main, rest } = card(log), line = nextLine(log)
    assert.deepEqual([main.length, main[0].go, main[0].text], [1, 'restart', 'Repeat ' + target + ' m'], name)
    assert.deepEqual(rest.filter(b => b.go === 'trainNext'), [], name + ' offers something deeper')
    assert(card(log, 0).rest.every(b => b.go !== 'trainNext'), name + ' offers something deeper on a stage')
    assert(line.startsWith('Next: repeat ' + target + ' m with ') && line.endsWith(entryReserve < 90 ? 'Rest longer first.' : saveReserve(code)), name + ' · ' + line)
    // The buoy, Dive setup and the Training screen take their goal from here.
    if (target === best || entryReserve === 100) {
      assert.equal(goalFor(profile, code, limits), best, name)
      assert.equal(goalFor(trainingProfile(JSON.parse(JSON.stringify(profile))), code, limits), best, name + ' after a reload')
      assert.match(lines.goalLine({ code, target: best, fitness: { best } }, goalFor(profile, code, limits)), /^Matching your/)
      // One proper dive at the best and the way is open again.
      settleTraining(profile, { ...log, target: best, result: best, energy: 30, entryReserve: 100 }, limits)
    }
    assert.equal(goalFor(profile, code, limits), best + 5, name + ' closes the step for good')
    // The replay adds facts to that line, not the same advice again.
    const { note } = diveMoment([log], log)!
    assert(!/Try releasing|more reserve|Rest longer/.test(note), name + ' · ' + line + ' ' + note)
  }
// A shorter dive that ran out after a rest closes the step. One that only
// started tired, or was left open, does not. Nor does a dive with enough left.
for (const [over, goal] of [[{}, 80], [{ entryReserve: 60 }, 85], [{ abandoned: true }, 85],
  [{ card: 'white', blackout: false, result: 60, energy: 30 }, 85], [{ card: 'yellow', blackout: false, energy: 30 }, 85]] as const) {
  const profile = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 }, spare: { CWT: 40 } })
  settleTraining(profile, { code: 'CWT', target: 60, result: 45, card: 'red', blackout: true, energy: 0, entryReserve: 100, ...over }, range('CWT', 200))
  assert.equal(goalFor(profile, 'CWT', range('CWT', 200)), goal, JSON.stringify(over))
}
// At the Cove the slider ends at 15 m. On a longer line only the cards
// at that best count, even when both were earned at the short site.
{
  const profile = trainingProfile(), cove = range('FIM', 15), deep = range('FIM', 200)
  for (const energy of [30, 40, 50]) dived(profile, 'FIM', 10, 'white', energy)
  assert.equal(profile.steps.FIM.easy, 2)
  const card = { code: 'FIM', card: 'white', target: 15, result: 15, energy: 30 }
  const first = settleTraining(profile, card, cove)
  assert.equal(first.next, 15)
  assert.equal(first.opens, undefined)
  assert.equal(goalFor(profile, 'FIM', deep), 15, 'Two easy 10 m cards counted at the new 15 m best')
  assert.deepEqual(profile.steps.FIM, { easy: 1, failed: 0 })
  settleTraining(profile, { ...card, energy: 43 }, cove)
  assert.equal(profile.steps.FIM.easy, 2)
  assert.equal(goalFor(profile, 'FIM', deep), 20)
}
// A previously missed step is behind us as soon as that best is earned.
// The next recommendation must agree before and after reloading the save.
for (const limit of [15, 200]) {
  const profile = trainingProfile()
  for (const energy of [30, 40, 50]) dived(profile, 'FIM', 10, 'white', energy)
  settleTraining(profile, { code: 'FIM', card: 'yellow', target: 15, result: 12, energy: 3 }, range('FIM', limit))
  assert.equal(profile.steps.FIM.failed, 15)
  dived(profile, 'FIM', 10, 'white', 56)
  settleTraining(profile, { code: 'FIM', card: 'white', target: 15, result: 15, energy: 31 }, range('FIM', limit))
  assert.deepEqual(profile.steps.FIM, { easy: 1, failed: 0 })
  const deep = range('FIM', 200)
  assert.equal(goalFor(profile, 'FIM', deep), goalFor(trainingProfile(JSON.parse(JSON.stringify(profile))), 'FIM', deep))
}
// The repeat countdown and the card should aim for the same reserve.
// Otherwise following "target reached" sends a beginner back to 10 m
// with only eight points in hand, however many white cards they earn.
{
  const profile = trainingProfile(), code = 'FIM'
  const first = dived(profile, code, 10, 'white', 31)
  assert.match(view.nextLine(first), /36% left/)
  assert.equal(reserveNeeded([first], code, 10, profile), 100)
  const tired = { ...dived(profile, code, 10, 'white', 19), entryReserve: 78 }
  assert.equal(reserveNeeded([tired, first], code, 10, profile), 95)
  const now = 1_800_000_000_000, record = { since: now, seconds: 60, deficit: 82 }
  const advice = restAdvice(record, [tired, first], code, 10, now, profile)
  assert.equal(advice.wait, restUntil(record, 95, now))
  assert.equal(advice.start, 'Start at 18%')
  assert.match(advice.hint, /Rest to 95%/)
  assert.equal(restAdvice(record, [tired, first], code, 10, now + advice.wait * 1000, profile), null)
}
// A card from a short site can be the cost reference on a longer line.
// Use today's best and failed step, even when the card predates them.
{
  const profile = trainingProfile(), code = 'FIM'
  const card = { code, site: 30, card: 'white', result: 15, target: 15, energy: 40, entryReserve: 100 }
  const earlier = { ...card, training: settleTraining(profile, card, range(code, 15)) }
  assert.equal(earlier.training.opens, undefined)
  assert.equal(reserveNeeded([earlier], code, 15, profile), 88)
  const newer = dived(profile, code, 20, 'white', 30)
  assert.equal(reserveNeeded([newer, earlier], code, 15, profile), 70)
  assert.equal(reserveNeeded([newer, earlier], code, 20, profile), 94)
}
{
  const profile = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 } })
  const best = dived(profile, 'CWT', 80, 'white', 28)
  assert.equal(reserveNeeded([best], 'CWT', 80, profile), 82)
  const missed = { code: 'CWT', target: 85, result: 73, card: 'yellow', energy: 4 }
  settleTraining(profile, missed, range('CWT', 200))
  assert.equal(reserveNeeded([missed, best], 'CWT', 80, profile), 92)
  assert.equal(reserveNeeded([missed, best], 'CWT', 85, profile), 100)
}
// Run the result countdown with a fixed game clock and a minimal gauge.
// The primary button can offer a longer dive than the one just finished.
const resultClock = new Bun.Transpiler({ loader: 'ts' }).transformSync(src.match(/^function resultRecovery\(\) \{[\s\S]*?^\}/m)![0])
function status(log, training, tour = -1, elapsed = 0) {
  const node = { textContent: '' }, record = { since: 0, seconds: 60, deficit: 80 }
  new Function('state', '$', 'reserveNeeded', 'repeatNote', 'recoveryAt', 'showReserve', 'restUntil', 'clock', 'clearInterval', 'setInterval',
    'onward', 'pretty', resultClock + '\nlet recoveryTimer; resultRecovery()')(
    { logs: [log], training, tour, recovery: record }, id => id === '#repeatStatus' ? node : { isConnected: true },
    reserveNeeded, repeatNote, () => ({ remaining: 60 - elapsed }), () => {}, (r, n) => restUntil(r, n, elapsed * 1000),
    clock, () => {}, () => {}, view.onward, pretty)
  return node.textContent
}
{
  const profile = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 70 } })
  const prior = dived(profile, 'CWT', 70, 'white', 30)
  assert.equal(card(prior).main[0].text, 'Train at 75 m')
  assert.match(status(prior, profile), /75 m.*100% in 01:00/)
  assert.match(status(prior, profile, -1, 60), /75 m.*100% reserve ready/)
  assert.match(status(prior, profile, 0), /Repeat target.*81%/)
  const red = { code: 'CWT', target: 75, result: 75, card: 'red', blackout: true, energy: 0, entryReserve: 90 }
  const missed = { ...red, training: settleTraining(profile, red, range('CWT', 200)) }
  assert.equal(card(missed).main[0].text, 'Step back to 70 m')
  for (const entryReserve of [90, 95, 99]) {
    const low = { ...missed, entryReserve }
    assert.equal(repeatNote(low, 70), '')
    assert.match(status(low, profile), /retry 75 m.*100% in 01:00/)
    assert.equal(reserveNeeded([low], 'CWT', 75, trainingProfile()), 100)
    const same = { ...low, training: { next: 75 }, film: [[0]], time: 60,
      turned: { by: 'warning', at: 72, reserve: 5, cost: 8 } } as any
    assert.match(diveMoment([same], same).note, /Rest longer first\./)
  }
  assert.match(status({ ...missed, entryReserve: 100 }, profile), /Rest alone won’t be enough/)
  assert.match(after('CWT', 80, 20, { entryReserve: 90, energy: 3 }), /Rest longer first\.$/)
  assert(after('CWT', 80, 20, { entryReserve: 99, energy: 3 }).endsWith(saveReserve('CWT')))
  // Old cards lack a recorded starting reserve. Only a known best in
  // this discipline calls for a full gauge on the next step.
  const old = [{ code: 'CWT', target: 70, card: 'white', result: 70, training: {} }]
  const migrated = trainingProfile({ xp: 450 }, old)
  assert.equal(reserveNeeded(old, 'CWT', 75, migrated), 100)
  assert.equal(reserveNeeded(old, 'CWT', 70, migrated), 90)
  assert.equal(reserveNeeded(old, 'FIM', 35, migrated), 90)
  assert.equal(reserveNeeded([], '2×50', 100, trainingProfile({ best: { '2×50': 47 } })), 90)
}
// A logbook without that field is read from the oldest dive to the newest.
for (const [energies, goal] of [[[3, 40], 80], [[40, 3], 85]] as const) {
  const logs = energies.map(energy => ({ code: 'CWT', target: 80, result: 80, card: 'white', energy, training: {} }))
  for (const saved of [{ xp: 1100, practice: { CWT: 300 } }, { xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 } }])
    assert.equal(goalFor(trainingProfile(saved, logs), 'CWT', range('CWT', 200)), goal, 'Newest first: ' + energies)
}
// No sentence and no reserve twice on a card that ended early.
for (const [entryReserve, by, reason] of [
  [45, 'warning', 'Early turn • no tag returned.'], [75, 'warning', 'Early turn • no tag returned.'], [100, 'warning', 'Early turn • no tag returned.'],
  [45, 'urge', 'Your diver had to breathe and turned at 33.1 m. The dive started with 45% reserve.'],
  [100, 'urge', 'Your diver had to breathe and turned at 33.1 m. ' + saveReserve('CWT')],
] as const) for (const warned of [[], [[20000, 30, 'turnSoon', 40]]]) {
  const { log } = failed(80, 80, { result: 33.1, reason, entryReserve, turned: { by, at: 33.1, reserve: 40, cost: 30 }, warned })
  const text = [tiredStart(log) + log.reason, nextLine(log), diveMoment([log], log)!.note, repeatNote(log, log.training.next),
    entryReserve < 100 && !startTold(log) ? 'Started this dive with ' + entryReserve + '% reserve.' : ''].join(' ')
  const said = text.split(/(?<=[.?!])\s+/).filter(Boolean)
  assert.equal(new Set(said).size, said.length, text)
  assert.equal(text.split(entryReserve + '% reserve').length, entryReserve < 100 ? 2 : 1, text)
}
assert(src.includes('l.entryReserve < 100 && !startTold(l)'), 'The card repeats the reserve at the start')
assert.match(lines.goalLine({ code: 'CWTB', target: 25, fitness: { best: 25 } }, 25), /^Matching your CWTB/)
assert(src.includes('goalLine(d, '), 'The buoy does not use the line')
console.log('PASS · The main button and the buoy lead to the new goal')
