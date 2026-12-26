// A white card moves the goal. The main button goes there, the repeat stays
// one tap away, and the line at the buoy speaks of the same goal.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { events, pretty, range } from '../src/engine.ts'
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
  new Function('state', 'tour', 'show', 'upper', 'resultBody', 'btn', 'icon', 'events', 'pretty', 'connectProfile', 'resultRecovery', 'onward', code + '\nshowResult()')(
    state, tour, (_, __, body) => { html = body }, String, l => (view.trainingResult as any)(l, true, btn, stage < 0), btn, () => '', events, pretty, () => {}, () => {}, (view as any).onward)
  const buttons = [...html.matchAll(/<button class="([^"]*)" data-do="([^"]*)">([^<]*)/g)].map(([, style, go, text]) => ({ style, go, text }))
  return { main: buttons.filter(b => b.style.includes('primary')), rest: buttons.filter(b => !b.style.includes('primary')) }
}
function dived(profile, code: string, target: number, color = 'white') {
  const log = { code, target, result: target, card: color, energy: 40, site: 0, film: [[0]], time: 60 } as any
  log.training = settleTraining(profile, log, range(code, 200))
  return log
}
for (const [code, target] of [['CWTB', 10], ['FIM', 10], ['DYN', 25], ['STA', 45]] as const) {
  const profile = trainingProfile()
  let log = dived(profile, code, target)
  while (log.training.next === log.target) log = dived(profile, code, log.target)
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
const profile = trainingProfile({ xp: 300, practice: { CWTB: 150 }, best: { CWTB: 25 } })
assert.equal(card(dived(profile, 'CWTB', 40, 'red')).main[0].go, 'restart')
assert.equal(card(dived(profile, 'CWTB', 15), 0).main[0].go, 'next.1')
assert.equal(card({ ...dived(profile, '2×50', 100), target: 100 }).main[0].go, 'restart')
assert.match(lines.goalLine({ code: 'CWTB', target: 25, fitness: { best: 25 } }, 25), /^Matching your CWTB/)
assert(src.includes('goalLine(d, '), 'The buoy does not use the line')
console.log('PASS · The main button and the buoy lead to the new goal')
