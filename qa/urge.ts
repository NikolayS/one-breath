import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { trainingProfile, eliteProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { urgeLabel } from '../src/breath.ts'
import { sites } from '../src/world.ts'

// A new diver announces far too much, kicks and equalizes on the prompt, and
// never answers a warning. The urge to breathe should turn the diver, not a
// blackout on the way down.
type Habit = 'hold' | 'coast' | 'tap' | 'push'
function swim(code: string, target: number, habit: Habit, training = trainingProfile(), hz = 60) {
  const event = events[code], site = sites[event.pool ? 4 : 0]
  const d = new Dive({ code, target, site, training, perks: loadout(fresh(), event, site).perks })
  const controls = strokeControl(d)
  let pressed = false, turned = null, warned = null
  d.start()
  for (let i = 0; i < hz * 600 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.check || d.ears > .72) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') {
      turned ??= { depth: d.d, urge: d.peakUrge, at: d.t }
      d.signal(d.protocol)
    }
    if (d.up) turned ??= { depth: d.d, urge: d.peakUrge, at: d.t }
    if ((d as any).returnCue === 2) warned ??= d.t
    // Pushing on is a decision: a new press, a moment after the last warning.
    const again = habit === 'push' && warned != null && d.phase === 'down' && d.t - warned > .8 && d.t - warned < .9
    const want = d.sta ? d.focus < .5 : d.up || d.pool || habit === 'hold' || habit === 'push' ||
      (habit === 'tap' ? d.t % 1.5 < .25 : d.b <= 0 || d.v < .4)
    const down = want && !again
    if (down && !pressed) controls?.press(d)
    pressed = down
    if (controls) controls.tick(d, 1 / hz, down)
    else d.tick(1 / hz, down)
  }
  assert(d.finished)
  return { d, turned }
}
const tell = d => d.code + ' ' + d.target + ' m · ' + d.card + ' at ' + d.t.toFixed(1) + ' s, best ' + d.best.toFixed(1) +
  ' m · ' + (d.blackout ? 'blackout on the way ' + d.failurePhase : d.energy.toFixed(0) + '%') + ' · ' + d.reason

const shown = []
for (const code of ['CWTB', 'CWT', 'FIM', 'CNF']) {
  for (const target of [25, 40, 80]) for (const habit of ['hold', 'coast', 'tap'] as const) {
    const { d, turned } = swim(code, target, habit)
    assert(!d.blackout, 'A beginner blacked out without a decision to go on: ' + tell(d))
    assert.equal(d.card, 'yellow', tell(d))
    assert(!d.tag && d.best < 16, 'Too deep for a first dive: ' + tell(d))
    assert.equal(urgeLabel(turned.urge), 'Strong', 'Turned without a strong urge to breathe: ' + tell(d))
    assert.match(d.reason, new RegExp('had to breathe.*10 m range in ' + code), tell(d))
    if (target === 40 && habit === 'hold') shown.push(tell(d))
  }
  // Going on past clear warnings still ends the way it should: on the way
  // up, close to the surface, after a dive of a believable length.
  for (const target of [25, 80]) {
    const { d } = swim(code, target, 'push')
    assert(d.blackout && d.card === 'red', 'Pushed on for free: ' + tell(d))
    assert.equal(d.failurePhase, 'up', 'Blacked out swimming down: ' + tell(d))
    assert(d.t > 20 && d.d < 8 && d.best < 20, tell(d) + ' at ' + d.d.toFixed(1) + ' m')
    assert.match(d.reason, /beyond your 10 m range/)
    if (target === 80) shown.push(tell(d))
  }
}
for (const code of ['DYN', 'DYNB', 'DNF', 'STA']) {
  const { d } = swim(code, code === 'STA' ? 180 : 100, 'hold')
  assert(!d.blackout && d.card === 'yellow', 'A beginner swam into a blackout: ' + tell(d))
  assert.match(d.reason, /had to breathe/, tell(d))
  shown.push(tell(d))
}
// A practised goal never triggers any of this, and a trained diver decides alone.
for (const code of ['CWTB', 'CWT', 'FIM', 'CNF']) {
  const { d } = swim(code, 10, 'hold')
  assert(d.card === 'white' && d.energy > 15, tell(d))
  const expert = swim(code, 60, 'coast', eliteProfile(code)).d
  assert(expert.card === 'white', tell(expert))
}
console.log('PASS · Beginners are turned by the urge to breathe\n' + shown.join('\n'))
