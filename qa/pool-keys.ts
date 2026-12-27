// In the pool T and the right button turn at the wall, and only there. Ending
// the swim has a button and a key of its own, so an early press costs nothing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { sites } from '../src/world.ts'
import { trainingProfile } from '../src/training.ts'
import { deck } from '../src/dive-deck.ts'
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const part = (what: RegExp) => { const found = src.match(what); assert(found, String(what)); return found[0] }
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync([
  part(/^function turnDive\(\) \{[\s\S]*?^\}/m), src.match(/^function surfaceNow\(\) \{[\s\S]*?^\}/m)?.[0] ?? '',
  'function gameAction(a) {\n' + [...src.matchAll(/^  (?:else )?if \(a === '(?:turn|eq)'[^\n]*(?:\n    [^\n]*)*/gm)].map(m => m[0]).join('\n') + '\n}',
  'function press(k) {\n' + [...src.matchAll(/^  if \(k === 'Key[TSE]'[^\n]*/gm)].map(m => m[0]).join('\n') + '\n}',
].join('\n'))
function swimmer(event: string, target: number, seconds: number, wall = false) {
  const d = new Dive({ code: event, target, site: sites[event === 'CWTB' ? 0 : 4], training: trainingProfile({ xp: 1100, practice: { [event]: 300 }, best: { [event]: 200 } }) } as any)
  d.start()
  for (let i = 0; i < 60 * 200 && (wall ? d.phase !== 'wall' : d.t < seconds); i++) d.tick(1 / 60, !d.sta || d.focus < .5)
  const calls = []
  const { press, gameAction } = new Function('dive', 'powerUp', 'film', 'freeSwim', 'snorkel', code + '\nreturn { press, gameAction }')(
    d, () => calls.push('up'), { take() {} }, () => {}, () => {})
  return { d, press, tap: gameAction }
}
for (const [event, target] of [['DYN', 150], ['DYNB', 100], ['DNF', 100], ['2×50', 100]] as const) {
  for (const early of [(s: any) => s.press('KeyT'), (s: any) => s.tap('turn')]) {
    const s = swimmer(event, target, 9)
    assert.equal(s.d.phase, 'swim')
    early(s)
    assert(s.d.emerging == null && s.d.phase === 'swim', event + ' · T a moment before the wall ended the swim')
  }
  for (const stop of [(s: any) => s.press('KeyS'), (s: any) => s.tap('eq')]) {
    const s = swimmer(event, target, 9)
    assert(deck(s.d)!.eq, 'The Surface button is off')
    stop(s)
    assert.equal(s.d.emerging, 0, event + ' · No way to surface')
  }
  assert(!deck(swimmer(event, target, 9).d)!.turn, 'Turn lit before the wall')
  const s = swimmer(event, target, 0, true)
  assert(deck(s.d)!.turn && !deck(s.d)!.eq)
  s.press('KeyS'); assert.equal(s.d.phase, 'wall')
  s.press('KeyT'); assert.notEqual(s.d.phase, 'wall', event + ' · T did not turn')
}
// The HUD says “First stroke queued” when the swim control is held
// through the turn. The player can let go during the tuck.
for (const event of ['DNF', 'DYN', 'DYNB']) for (const wait of [0, 27]) {
  const run = (input: 'hold' | 'release' | 'tap' | 'coast') => {
    const { d, press, tap } = swimmer(event, 100, 0)
    const stroke = d.strokes = strokeControl(d)!
    for (let i = 0; i < 90 * 100 && d.phase !== 'wall'; i++) stroke.tick(d, 1 / 90, true)
    assert.equal(d.phase, 'wall')
    for (let i = 0; i < wait; i++) stroke.tick(d, 1 / 90, true)
    if (wait) tap('turn')
    else press('KeyT')
    const start = d.cycle
    if (input === 'tap') stroke.press(d)
    for (let i = 0; i < 7 * 90; i++) {
      stroke.tick(d, 1 / 90, input === 'hold' || (input === 'release' && i < 16))
      if (d.pushTime < .56) {
        assert.equal(d.cycle, start, event + ' spent the first stroke during the turn')
        assert.equal(stroke.until > d.cycle, input !== 'coast', event + ' lost the queue during the tuck')
      }
    }
    return { cycles: d.cycle - start, distance: d.d, reserve: d.energy }
  }
  const released = run('release')
  assert.deepEqual(released, run('tap'), event + ' released hold should give one stroke')
  assert(released.cycles >= 1 && released.cycles < 1.3, event + ' should glide after one stroke')
  assert.equal(run('coast').cycles, 0, event + ' replayed a stroke from the previous length')
  assert(run('hold').cycles > 1.5, event + ' should keep swimming while held')
}
console.log('PASS · pool turn holds, taps, releases and coasts')
// Static has no wall. Both keys end it, and E still answers the judge.
for (const key of ['KeyS', 'KeyT']) { const s = swimmer('STA', 120, 20); s.press(key); assert.equal(s.d.emerging, 0, 'STA ' + key) }
{ const s = swimmer('STA', 120, 26); assert(s.d.check > 0); s.press('KeyE'); assert.equal(s.d.check, 0); assert(s.d.emerging == null) }
// Nothing changes on a line.
{ const s = swimmer('CWTB', 20, 5); s.press('KeyT'); s.d.tick(1 / 60, false); assert(s.d.turnAt >= 0 || s.d.turnPending) }
assert(!/Press T to surface/.test(src), 'A prompt still sends the player to T to surface')
console.log('PASS · T turns, S surfaces')
