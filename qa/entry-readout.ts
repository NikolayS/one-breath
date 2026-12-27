// While the face is still above the water, the display counts no depth and
// does not speak of a glide. In the game the head goes under at about 0.65 m
// of the engine's depth, 0.6 s after official top.
import assert from 'node:assert/strict'
import { Dive, distanceText } from '../src/engine.ts'
import { sites } from '../src/world.ts'

const app = await Bun.file(new URL('../src/app.ts', import.meta.url)).text()
const names = app.match(/const phaseNames = \{[\s\S]*?\n  \}/)![0], value = app.match(/const value = sta \? .*/)![0]
const shown = new Function('d', 'pool', 'sta', 'clock', 'turning', 'rising', 'distanceText', names + '\n' + value + '\nreturn [phaseNames[d.phase], value.replace(/<.*?>/g, "")]')
let steps = 0
for (const code of ['CWTB', 'CWT', 'CNF', 'FIM']) {
  const d: any = new Dive({ code, target: 20, site: sites[1], mode: 'Training', system: 'AIDA', assist: true })
  d.start()
  for (let i = 0; i < 60 * 30 && d.d < 3; i++) {
    d.tick(1 / 60, true)
    if (d.phase !== 'down') continue
    const [name, depth] = shown(d, false, false, String, false, false, distanceText)
    if (d.d < .6) {
      assert.equal(depth, '0.0 m', code + ' shows ' + depth + ' with the face above water')
      assert.doesNotMatch(name, /glide|freefall/i, code + ' at ' + d.d.toFixed(1) + ' m says ' + name)
    } else if (d.d > .7) assert.equal(depth, d.d.toFixed(1) + ' m')
    steps++
  }
  assert(d.d >= 3, code + ' did not get to 3 m')
}
assert(steps > 100, 'Only ' + steps + ' steps')
console.log('PASS · Entry readout · no depth and no glide until the head is under, ' + steps + ' steps')
