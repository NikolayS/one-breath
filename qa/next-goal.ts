// A white card moves the goal. The main button goes there, the repeat stays
// one tap away, and the line at the buoy speaks of the same goal.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { events, pretty, range, saveReserve } from '../src/engine.ts'
import { goalFor, settleTraining, trainingProfile } from '../src/training.ts'
import * as view from '../src/training-view.ts'
const lines = await import('../src/at-buoy.ts') as any
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync(src.match(/^function showResult\(\) \{[\s\S]*?^\}/m)![0])
const btn = (go: string, text: string, style = '') => '<button class="' + style + '" data-do="' + go + '">' + text + '</button>'
function card(log, stage = -1) {
  let html = ''
  const state = { logs: [log], tour: stage }
  const tour = [{ id: 0 }, { id: 1 }]
  new Function('state', 'tour', 'show', 'upper', 'resultBody', 'btn', 'icon', 'events', 'pretty', 'connectProfile', 'resultRecovery', 'nextDive', code + '\nshowResult()')(
    state, tour, (_, __, body) => { html = body }, String, l => (view.trainingResult as any)(l, true, btn, stage < 0), btn, () => '', events, pretty, () => {}, () => {}, (view as any).nextDive)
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
assert.match(lines.goalLine({ code: 'CWTB', target: 25, fitness: { best: 25 } }, 25), /^Matching your CWTB/)
assert(src.includes('goalLine(d, '), 'The buoy does not use the line')
console.log('PASS · The main button and the buoy lead to the new goal')
