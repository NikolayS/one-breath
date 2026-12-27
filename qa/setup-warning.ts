import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import * as buoy from '../src/at-buoy.ts'
import { targetNote } from '../src/training-view.ts'
import { trainingProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'

// Setup and the buoy say plainly what a target far past the range means,
// with the goal one tap away.
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
function note(profile, code: string, target: number, site = sites[0]) {
  let chosen
  const button = {} as any
  const node = { className: '', innerHTML: '', querySelector: () => /<button/.test(node.innerHTML) ? button : null } as any
  targetNote(node, profile, code, target, site, goal => { chosen = goal })
  button.onclick?.()
  return { text: words(node.innerHTML), classes: node.className, chosen }
}
const beginner = trainingProfile()
const expert = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 } })
// The same target can pass with paced inputs and fail on a continuous hold.
// A transferred range still needs a warning, even when a white card is possible.
const switched = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 150 }, lungs: 7 })
for (const [profile, code, target, range, goal, warning] of [
  [switched, 'CWTB', 90, '75 m', 70, /Far beyond/],
  [switched, 'STA', 405, '06:00', 315, /Far beyond/],
  [beginner, 'CWT', 80, '10 m', 10, /Far beyond your 10 m range/], [beginner, 'CNF', 30, '10 m', 10, /Far beyond/],
  [beginner, 'CWTB', 15, '10 m', 10, /Beyond your 10 m range/], [expert, 'FIM', 80, '40 m', 40, /Far beyond your 40 m range/],
  [beginner, 'STA', 300, '00:45', 45, /Far beyond your 00:45 range/],
] as const) {
  const site = code === 'STA' ? sites[4] : sites[0]
  const { text, classes, chosen } = note(profile, code, target, site)
  assert.match(text, warning, code + ' ' + target + ' · ' + text)
  assert.match(text, /(?:risk|can|could).*blackout/i, 'Warn about a risk without predicting the result · ' + text)
  assert.match(classes, /danger/)
  assert(text.includes(range))
  assert.equal(chosen, goal, 'No tap back to the goal')
  const d = new Dive({ code, target, site, training: profile })
  const { riskLine } = buoy as any
  assert(riskLine, 'Nothing at the buoy warns about ' + target + ' m')
  const line = riskLine(d, profile, (action, label) => '<button data-do="' + action + '">' + label + '</button>')
  assert.equal(words(line), text, 'Setup and the buoy disagree')
  assert.match(line, /<button data-do="goalDepth">Use /)
}
// Nothing alarming on a sensible target.
for (const [profile, code, target] of [[beginner, 'CWTB', 10], [expert, 'CWT', 85], [expert, 'FIM', 40]] as const) {
  const { text, classes } = note(profile, code, target)
  assert(!/blackout|[Bb]eyond/.test(text) && !/danger/.test(classes), text)
  assert.equal((buoy as any).riskLine(new Dive({ code, target, site: sites[0], training: profile }), profile, () => ''), '')
}
console.log('PASS · A target beyond the range says so before the dive')
