// In the pool T and the right button turn at the wall, and only there. Ending
// the swim has a button and a key of its own, so an early press costs nothing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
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
// Static has no wall. Both keys end it, and E still answers the judge.
for (const key of ['KeyS', 'KeyT']) { const s = swimmer('STA', 120, 20); s.press(key); assert.equal(s.d.emerging, 0, 'STA ' + key) }
{ const s = swimmer('STA', 120, 26); assert(s.d.check > 0); s.press('KeyE'); assert.equal(s.d.check, 0); assert(s.d.emerging == null) }
// Nothing changes on a line.
{ const s = swimmer('CWTB', 20, 5); s.press('KeyT'); s.d.tick(1 / 60, false); assert(s.d.turnAt >= 0 || s.d.turnPending) }
assert(!/Press T to surface/.test(src), 'A prompt still sends the player to T to surface')
console.log('PASS · T turns, S surfaces')
