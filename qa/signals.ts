// The first second at the surface still belongs to the last strokes. A stray
// tap then does nothing, a clean player loses nothing, and the clock runs on.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { trainingProfile } from '../src/training.ts'
const decks = await import('../src/dive-deck.ts') as any

const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const line = app.match(/^  if \(a === 'signal'(.*)$/m)?.[1]
assert(line, 'The signal action')
// The judges' clock runs in real time at every game speed.
const act = new Function('dive', 'b', 'simRate', 'early', 'guidedRun', 'if (true' + line.replace(/\bstraySignal\(/g, 'early('))
const press = (dive: Dive, step: number, simRate = 1) => act(dive, String(step), simRate, decks.straySignal)
function surfaced(code: string, system: string, clip = false) {
  const d = new Dive({ code, target: code === 'STA' ? 30 : code === 'DYN' ? 25 : 10, site: sites[code === 'DYN' || code === 'STA' ? 4 : 0], system, training: trainingProfile(),
    ...(clip ? { perks: { clip: true, optic: 'goggles' } } : {}) } as any)
  d.start()
  for (let i = 0; i < 60 * 120 && d.phase !== 'protocol' && !d.finished; i++) {
    if (d.ears > .7) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    d.tick(1 / 60, true)
  }
  assert.equal(d.phase, 'protocol', code + ' ' + d.reason)
  return d
}
const wait = (d: Dive, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) d.tick(1 / 60, false) }
for (const [code, system, window] of [['FIM', 'AIDA', 15], ['CWTB', 'AIDA', 15], ['DYN', 'AIDA', 15], ['STA', 'AIDA', 15], ['CWT', 'CMAS', 20]] as const) {
  // Every tap that a swimmer's rhythm can still send in the first second.
  for (const rhythm of [.15, .5, .9]) for (const rate of code === 'STA' ? [1, 4, 12] : [1, 4]) for (const wrong of system === 'CMAS' ? [] : [1, 2]) {
    const d = surfaced(code, system), began = d.deadline
    for (let t = rhythm; t < .95; t += rhythm) {
      wait(d, rhythm)
      press(d, wrong, rate)
      assert(!d.finished, code + ' · a tap ' + t.toFixed(2) + ' s after the last stroke is a red card: ' + d.reason)
    }
    assert(d.deadline < began, 'The clock waited')
    while (!d.finished) press(d, d.protocol, rate)
    assert.equal(d.card, 'white', d.reason)
  }
  // A clean, quick player is done at once, with the whole window as before.
  const quick = surfaced(code, system), plain = surfaced(code, system)
  assert.equal(quick.deadline, window)
  while (!quick.finished) press(quick, quick.protocol)
  while (!plain.finished) plain.signal(plain.protocol)
  assert.deepEqual([quick.card, quick.points, quick.coins, quick.deadline, quick.t], [plain.card, plain.points, plain.coins, plain.deadline, plain.t])
  assert.equal(quick.card, 'white')
  // After that the order counts as it did.
  if (system === 'CMAS') continue
  // A faster dive buys no more time.
  for (const rate of code === 'STA' ? [1, 2, 3, 4, 8, 12] : [1, 2, 3, 4]) for (const wrong of [1, 2]) for (const after of [1.05, 1.5, 3.5]) {
    const late = surfaced(code, system)
    wait(late, after)
    press(late, wrong, rate)
    assert(late.finished && late.card === 'red' && /order/.test(late.reason), code + ' · ' + rate + '× · the order of the signals no longer counts after ' + after + ' s: ' + late.reason)
  }
}
assert(!/dive\.signal\(Number/.test(app), 'The number keys go the same way as the buttons')
console.log('PASS · The first second at the surface forgives a stray tap, and costs a clean player nothing')
