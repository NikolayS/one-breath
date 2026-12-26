// Key labels stay readable on every colour of button, small buttons have a
// touch area a thumb can find, the frame counter waits to be asked for, and
// a card that names a range and a goal says how they belong together.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { playStyle } from '../src/play-style.ts'
import { fresh } from '../src/equipment.ts'
import { FrameBudget } from '../src/performance.ts'
import { diveMoment, repeatNote } from '../src/debrief.ts'

const css = (readFileSync(new URL('../docs/style.css', import.meta.url), 'utf8') + playStyle)
  .replace(/\/\*[\s\S]*?\*\//g, '')
// Rules outside media queries, in order. That is all these buttons use here.
const plain = css.replace(/@(media|keyframes|supports)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
const rules = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, names, body]) => ({
  names: names.split(/,(?![^(]*\))/).map(n => n.trim()), body }))
const weight = (s: string) => 10000 * (s.match(/#/g)?.length ?? 0) + 100 * (s.match(/[.:[]/g)?.length ?? 0) + (s.match(/(^|\s)[a-z]/g)?.length ?? 0)
// The value the browser would use, given every selector that fits the element.
function look(fits: string[], prop: string) {
  let best = -1, value: string
  for (const { names, body } of rules) for (const name of names) {
    if (!fits.includes(name)) continue
    const found = [...body.matchAll(new RegExp('(?:^|[;\\s])' + prop + '\\s*:\\s*([^;]+)', 'g'))].at(-1)
    if (found && weight(name) >= best) [best, value] = [weight(name), found[1].trim()]
  }
  return value
}
const rgb = (hex: string) => {
  const h = hex.slice(1)
  const pairs = h.length < 6 ? [...h].map(x => x + x) : h.match(/../g)
  return pairs.map(x => parseInt(x, 16) / 255)
}
const over = (top: number[], under: number[]) => top.slice(0, 3).map((v, i) => v * (top[3] ?? 1) + under[i] * (1 - (top[3] ?? 1)))
const light = (c: number[]) => c.slice(0, 3).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
const contrast = (a: number[], b: number[]) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p)
  return (x + .05) / (y + .05)
}
const sea = [.03, .16, .25]
for (const [what, button, key] of [
  ['T on the yellow Turn button', ['#hud.turnWarning #turn'], ['kbd', '.command kbd', '#hud.turnWarning #turn kbd']],
  ['Space beside it', ['.primary', '#hud.turnWarning #thrust'],
    ['kbd', '.primary kbd', '.command kbd', '#hud.turnWarning #thrust kbd']],
] as const) {
  const ground = over(rgb(look([...button], 'background')), sea)
  const back = over(rgb(look([...key], 'background')), ground)
  const ratio = contrast(over(rgb(look([...key], 'color')), back), back)
  assert(ratio >= 4.5, what + ' has a contrast of ' + ratio.toFixed(1) + ', it needs 4.5')
}
console.log('PASS · Key labels on the yellow and the dimmed button')

const area = rules.find(r => r.names.includes('#hud .diveHead .icon::after'))?.body ?? ''
assert(/height:\s*44px/.test(area) && /position:\s*absolute/.test(area) && !/background|border/.test(area),
  'The round buttons are 31 px on a phone and need a 44 px touch area that does not show')
const guide = rules.find(r => r.names.includes('.entryNote p a::after'))?.body ?? ''
assert(/position:\s*absolute/.test(guide) && !/background|border/.test(guide), 'Species guide is 18 px high and needs a taller touch area')
const [up, , down] = guide.match(/inset:\s*([^;]+)/)![1].trim().split(/\s+/).map(parseFloat)
assert(18 - up - down >= 44, 'Species guide is ' + (18 - up - down) + ' px high to touch')
// Taller to touch, with the height given back in the margins.
for (const [id, was] of [['#target', 32], ['#lineLength', 36]] as const) {
  const body = rules.filter(r => r.names.some(n => n.endsWith(id))).map(r => r.body).join(';')
  const height = +(body.match(/height:\s*(\d+)px(?![\s\S]*height)/)?.[1] ?? 16)
  const [top, , bottom = top] = (body.match(/margin:\s*([^;]+)(?![\s\S]*margin)/)?.[1] ?? '8px 0').trim().split(/\s+/).map(parseFloat)
  assert(height >= 44, id + ' is only ' + height + ' px high to touch')
  assert.equal(height + top + bottom, was, id + ' must not move what is around it')
}
console.log('PASS · Touch areas of 44 px in the same layout')

assert.equal(fresh().showFPS, false, 'The FPS counter must be off until a player turns it on')
const made: string[] = []
const page = globalThis as any
const had = page.document
page.document = { createElement: () => ({ setAttribute() {} }) }
const shown = (saved: object) => {
  made.length = 0
  new FrameBudget({ append: () => made.push('fps') }, { ...fresh(), ...saved })
  return made.length > 0
}
assert.equal(shown({}), false)
assert.equal(shown({ showFPS: true }), true, 'A saved choice stays')
assert.equal(shown({ showFPS: false }), false)
page.document = had
console.log('PASS · FPS counter off by default, a saved choice stays')

const film = [[0, 0, 100, 0, 0, 0, 0], [9000, 1500, 60, 0, 0, 0, 2], [18000, 0, 20, 0, 0, 0, 2]]
const log = { code: 'CWT', target: 45, blackout: true, entryReserve: 100, card: 'red', time: 18, film, mode: 'Training', system: 'AIDA',
  turned: { by: 'urge', at: 15 }, training: { next: 25, range: 30 } } as any
// A blackout card has a tip and, below it, a line about the next dive.
const early = { ...log, blackout: false }
for (const text of [log, early].map(l => diveMoment([l], l).note + ' ' + repeatNote(l, 25))) {
  assert.equal(text.split('Your CWT goal is').length, 2, 'Say it once on a card: ' + text)
  assert(text.includes('Your CWT goal is 25 m'), text)
  assert(text.includes('30 m range'), 'A goal of 25 m beside a 30 m range needs a word on how they relate: ' + text)
}
assert.match(repeatNote({ ...log, training: { next: 30, range: 30 } }, 30), /Your CWT goal is 30 m\.$/)
assert.match(repeatNote({ ...log, training: { next: 25 } }, 25), /Your CWT goal is 25 m\.$/)
console.log('PASS · A goal inside a longer range says so')
