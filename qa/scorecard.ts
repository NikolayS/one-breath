// The card explains its points line by line, by the AIDA rules (version 17.4,
// 10.5 and 10.9): full metres, less what is missing, less one for no tag.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, events } from '../src/engine.ts'
import { trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

function dive(code: string, target: number, stop = Infinity, signals = true) {
  const event = events[code], site = sites[event.pool ? 4 : 0]
  const training = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: target } })
  const d = new Dive({ code, target, site, mode: 'Competition', training, perks: loadout(fresh(), event, site).perks })
  d.start()
  for (let i = 0; i < 60 * 900 && !d.finished; i++) {
    if (d.check || d.ears > .72) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.progress >= stop && ['down', 'swim', 'static'].includes(d.phase)) d.requestTurn()
    if (d.phase === 'protocol' && signals) d.signal(d.protocol)
    d.tick(1 / 60, d.sta ? d.focus < .5 : true)
  }
  return d
}
const { scoreDive, scoreLines } = await import('../src/scoring.ts').catch(() => ({} as any))
const round = (n: number) => Math.round(10 * n) / 10
for (const [code, target, stop, unit, tag] of [
  ['CWTB', 20, 13.8, 1, 1], ['FIM', 30, 20.2, 1, 1], ['CWT', 40, 36.5, 1, 1], ['CNF', 20, 4, 1, 1],
  ['DYN', 75, 61, .5, 0], ['STA', 60, 45.5, .2, 0],
] as const) {
  const d = dive(code, target, stop), name = code + ' ' + target + ', stopped at ' + d.progress.toFixed(1)
  assert.equal(d.card, 'yellow', name + ' ' + d.reason)
  const full = Math.floor(d.progress), points = Math.max(0, round(unit * full - unit * (target - full) - tag))
  assert.equal(d.points, points, name + ' gives ' + d.points + ' points, by the rules ' + points)
}
for (const [code, target, points] of [['CWTB', 20, 20], ['DYN', 75, 37.5], ['STA', 60, 12], ['2×50', 100, 50]] as const) {
  const d = dive(code, target)
  assert.equal(d.card + ' ' + d.points, 'white ' + points, code)
}
// The examples in the rule book: 50 m reached at 46.5, 5:35 at 5:04, 100 m at 89.
for (const [code, target, reached, points] of [['CWT', 50, 46.5, 41], ['STA', 335, 304, 54.6], ['DYN', 100, 89, 39]] as const)
  assert.equal(scoreDive({ code, target, reached, card: 'yellow', tag: false, faults: 0 }).points, points, code)

// What the player reads adds up to the points.
const read = (code, target, stop?, signals?) => {
  const d = dive(code, target, stop, signals), lines = scoreLines({ code, target, card: d.card, points: d.points, score: d.score })
  const [total, ...rest] = [...lines].reverse()
  assert.equal(total[1], d.points)
  assert.equal(Math.max(0, round(rest.reduce((sum, [, n]) => sum + n, 0))), d.points, JSON.stringify(lines))
  return lines.map(l => l.join(' ')).join(' · ')
}
assert.match(read('CWTB', 20, 13.8), /^14 full metres 14 · 6 m short of 20 m -6 · No tag -1 · Points 7$/)
assert.match(read('DYN', 75, 61), /^6\d full metres, half a point each 3\d(\.5)? · 1\d m short of 75 m -\d(\.5)? · Points \d+(\.5)?$/)
assert.match(read('CWTB', 20), /^20 m, one point each 20 · Points 20$/)
assert.match(read('CWTB', 10, Infinity, false), /^Red card 0 · Points 0$/)
assert.match(read('CNF', 20, 4), /Points, never below zero 0$/)
assert.deepEqual(scoreLines({ code: 'CWTB', target: 20, card: 'yellow', points: 8.1 }), [], 'An old card has only its total')
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const body = app.match(/^function resultBody[\s\S]*?^\}/m)![0]
assert(body.indexOf('scoreTable(l)') > 0 && body.indexOf('scoreTable(l)') < body.indexOf('trainingResult('), 'The points are not near the top')
assert(/^    score: d\.score,/m.test(app), 'The logbook does not keep the parts')
console.log('PASS · Points by the AIDA rules, explained line by line')
