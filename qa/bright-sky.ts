// The figures of a dive stay readable when the camera is out of the water:
// a shade goes behind them over sky, cloud and trees, and only then.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { playStyle } from '../src/play-style.ts'
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const when = app.match(/classList\.toggle\('inAir', (.+)\)$/m)?.[1]
assert(when, 'Nothing tells the figures that they lie over the sky')
const shaded = new Function('d', 'pool', 'scene', 'ready', 'count', 'protocol', 'return ' + when)
const at = (y: number, phase: string, pool = false) => !!shaded({ phase }, pool, { camera: { position: { y } } }, phase === 'ready', phase === 'count', phase === 'protocol')
assert(at(.4, 'up') && at(.4, 'down'), 'The last and the first metre have the shade')
assert(!at(-.2, 'up') && !at(-8, 'down'), 'Under water nothing changes')
for (const phase of ['ready', 'count', 'protocol']) assert(!at(.8, phase), 'No figures, no shade: ' + phase)
assert(!at(.8, 'swim', true), 'The pool stays as it is')
// Contrast of the figures over the brightest cloud, through the shade.
const rules = [...playStyle.matchAll(/#hud::before\s*{([^}]*)}/g)].map(m => m[1])
assert(rules.length >= 2, 'A shade for the wide and for the narrow screen')
const light = (c: number[]) => c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0)
const hex = (h: string) => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
for (const rule of rules) {
  const [, rgb, alpha] = rule.match(/gradient\([^#]*#([0-9a-f]{6})([0-9a-f]{2})/) ?? assert.fail('A shade with a colour: ' + rule)
  const a = parseInt(alpha, 16) / 255, back = hex(rgb).map((v, i) => v * a + [214, 220, 228][i] * (1 - a))
  for (const ink of ['ffffff', 'e0edf4', '65f7e4']) {
    const c = (light(hex(ink)) + .05) / (light(back) + .05)
    assert(c >= 4.5, '#' + ink + ' over a cloud: ' + c.toFixed(1))
  }
}
assert(/#hud\.inAir::before\s*{\s*opacity:\s*1/.test(playStyle))
console.log('PASS · The figures stay readable over sky and trees')
