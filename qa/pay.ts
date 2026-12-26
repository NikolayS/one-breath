// Short dives must not be the best paid. A dive far inside the range pays
// little, one from half the best on pays in full, and beginners lose nothing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { strokeControl } from '../src/glide.ts'
import { afterDive } from '../src/recovery.ts'
import * as training from '../src/training.ts'
const { trainingProfile } = training
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
// The sum as the scorecard makes it.
const sum = src.match(/^  const credits =\n([\s\S]*?)(?=^  state\.credits \+= credits)/m)![1]
const share = src.match(/^  const share = .*$/m)?.[0] ?? ''
const pay = new Function('d', 'state', 'payShare', 'ok', share + '\nconst race = 0, coast = d.strokes?.result(d), firstPool = 0, afterDark = 0, bonus = 0\nreturn ' + sum)
function dive(code: string, target: number, profile) {
  const d = new Dive({ code, target, site: sites[events[code].pool ? 4 : 0], training: profile } as any)
  const controls = strokeControl(d)
  let was = false
  d.start()
  for (let i = 0; i < 45 * 700 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .72) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const swim = d.pool ? d.v < .75 : d.up ? d.d > 6 || d.v > -.38 : d.b <= 0 || d.v < .4
    if (swim && !was) controls.press(d)
    was = swim
    controls.tick(d, 1 / 45, swim)
  }
  assert.equal(d.card, 'white', code + ' ' + target + ' ' + d.reason)
  const credits = pay(d, { training: profile }, (training as any).payShare, true)
  return { credits, seconds: d.t + 15 + (d.t > 60 ? afterDive(d).seconds : 0) }
}
const expert = trainingProfile({ xp: 1100, practice: { CWT: 300, DYN: 300 }, best: { CWT: 80, DYN: 200 } })
for (const [code, short, long] of [['CWT', 10, 80], ['DYN', 25, 200]] as const) {
  const easy = dive(code, short, expert), hard = dive(code, long, expert)
  console.log(code, short, 'm pays', easy.credits, '·', long, 'm pays', hard.credits, 'and takes', Math.round(hard.seconds), 's with the rest')
  assert(easy.credits * 3 < hard.credits / 2, 'Three short dives pay ' + easy.credits * 3 + ', a personal best ' + hard.credits)
  assert(easy.credits / easy.seconds < 1.15 * hard.credits / hard.seconds, 'Short dives are still the better job')
  assert(easy.credits >= 10, 'A white card pays something')
}
// In full from half the best on, and for everybody who starts.
const { payShare } = training as any
for (const [profile, code, target] of [
  [trainingProfile(), 'CWTB', 10], [trainingProfile(), 'DYN', 25], [trainingProfile(), 'STA', 45],
  [trainingProfile({ xp: 200, best: { CWTB: 20 } }), 'CWTB', 10], [trainingProfile({ xp: 200, best: { DYN: 50 } }), 'DYN', 25],
  [expert, 'CWT', 40], [expert, 'CWT', 80], [expert, 'CWT', 120], [expert, '2×50', 100],
] as const) assert.equal(payShare(profile, code, target), 1, code + ' ' + target)
for (let last = 0, m = 5; m <= 80; m += 5) { const now = payShare(expert, 'CWT', m); assert(now >= last && now >= .1); last = now }
console.log('PASS · Easy dives pay less, beginners are paid in full')
