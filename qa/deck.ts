// Kick, Equalize and Turn keep their places from the countdown to the
// surface, in every event. The row runs as it stands in app.ts, on real dives.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, events, range } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { trainingProfile } from '../src/training.ts'
import * as inputs from '../src/swim-input.ts'
const decks = await import('../src/dive-deck.ts' as string).catch(() => ({}))
import { playStyle } from '../src/play-style.ts'
import { restAdvice } from '../src/recovery.ts'
import { fresh } from '../src/equipment.ts'

const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const js = new Bun.Transpiler({ loader: 'ts' })
// Everything between the names of the three buttons and the first prompt.
const row = app.match(/^  const eq = \$\('#eq'\),[\s\S]*?(?=^  let title = '',)/m)?.[0]
assert(row, 'The row of buttons')
const pressed = app.match(/^function setPressed\([\s\S]*?^}/m)?.[0]
assert(pressed, 'The pressed state of the buoy controls')
const node = (id: string) => Object.assign({ id, hidden: false, disabled: false, title: '', innerHTML: '', off: false, firstElementChild: { style: {} } }, {
  toggleAttribute(k: string, force: boolean) {
    assert(k === 'hidden' || k === 'disabled')
    assert.equal(typeof force, 'boolean', 'The control state must be explicit')
    this[k] = force
    return force
  },
  attributes: {} as Record<string, string>, classList: { toggle(name, on) { if (name === 'off') this.owner.off = on }, owner: null as any },
  setAttribute(k, v) { this.attributes[k] = v }, getAttribute(k) { return this.attributes[k] ?? null } })
const rested = fresh()
function hud() {
  const nodes = new Map<string, any>()
  const $ = (id: string) => { if (!nodes.has(id)) { const n = node(id); n.classList.owner = n; nodes.set(id, n) } return nodes.get(id) }
  const names = ['$', 'd', 'e', 'sta', 'pool', 'ready', 'count', 'protocol', 'plate', 'wall', 'ears', 'locked', 'turnWarning', 'chargeNow', 'eqWarn', 'setText', 'icon', 'smooth', 'deckOf', 'restAdvice', 'state']
  const run = new Function(...names, 'guidedRun', js.transformSync(pressed + '\n' + row.replace(/\bdeck\(d\)/g, 'deckOf(d)')))
  const labels: Record<string, string> = {}
  return (d: any) => {
    const ears = d.phase === 'down' && !d.braking
    run($, d, d.e, d.sta, d.pool, d.phase === 'ready', d.phase === 'count', d.phase === 'protocol', d.phase === 'plate', d.phase === 'wall',
      ears, d.eqLocked, d.lowDescentReserve, d.fillDue, d.ears > .61, (id, text) => { labels[id] = String(text) }, () => '', x => x, (decks as any).deck, restAdvice, rested, false)
    const [kick, eq, turn] = ['#thrust', '#eq', '#turn'].map($)
    return { shown: [kick, eq, turn].map(b => !b.hidden), off: [kick.off || kick.disabled, eq.disabled, turn.disabled], labels }
  }
}
const profile = trainingProfile({ xp: 1100, practice: Object.fromEntries(Object.keys(events).map(c => [c, 300])),
  best: { CWT: 80, CWTB: 70, FIM: 70, CNF: 60, VWT: 90, NLT: 100, SKA: 60, DYN: 150, DYNB: 150, DNF: 125, STA: 240 } })
let dives = 0
for (const code of Object.keys(events)) for (const assist of [false, true]) for (const early of [false, true]) {
  const event = events[code], site = sites[event.pool ? 4 : 0]
  const target = event.speedEvent ? range(code)[0] : event.pool ? code === 'STA' ? 60 : 100 : 40
  const d = new Dive({ code, target, site, training: profile, assist })
  const see = hud(), seen = new Set<string>(), used = [false, false, false]
  assert(see(d).shown[0])
  d.start()
  // Historical 800 m includes 15 recoveries. It can run beyond the
  // ten-minute limit for the modern 400 m race.
  const seconds = event.speedEvent === 16 ? 1000 : 600
  for (let i = 0; i < 60 * seconds && !d.finished; i++) {
    const { shown, off } = see(d)
    if (d.phase === 'protocol') {
      assert(!shown.some(Boolean), code + ' · a swimming button is still there for the signals')
      d.signal(d.protocol)
    } else if (d.phase !== 'done') {
      assert(shown.every(Boolean), code + (assist ? ' with automatic EQ' : '') + ' · at ' + d.d.toFixed(1) + ' m, ' + d.phase + ', the row is ' +
        ['Kick', 'Equalize', 'Turn'].filter((_, k) => shown[k]).join(' + ') + ', so what is left moves over')
      off.forEach((v, k) => { used[k] ||= !v })
      // Shown and lit means that it works, and nothing else is in its place.
      if (d.phase === 'count' || d.up) assert(off[1] && off[2], code + ' · Equalize or Turn lit while ' + d.phase)
      if (d.phase === 'plate' || d.phase === 'wall') assert(!off[2], code + ' · Turn is off at the plate')
      if (assist && !d.pool) assert(off[1], 'Equalize lit with automatic EQ')
      // Nobody equalizes in a lane. The place holds Surface, apart from Turn.
      if (d.pool && !d.sta && d.phase !== 'count') {
        assert.equal(see(d).labels.eqLabel, 'Surface')
        assert(!/Surface/.test(see(d).labels.turnLabel) && off[1] === (d.phase !== 'swim') && off[2] === (d.phase !== 'wall'), code + ' ' + d.phase)
      }
    }
    if (d.check || (!assist && d.ears > .7)) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || (d.phase === 'wall' && (!d.sprint || d.energy > 96)) || (early && d.d > 6 && (d.phase === 'down' || d.phase === 'swim')) || (early && d.sta && d.t > 20)) {
      if (d.pool && d.phase !== 'wall') d.emerging ??= 0; else d.turn()
    }
    seen.add(d.phase)
    d.tick(1 / 60, d.sta ? d.focus < .5 : true)
  }
  assert(d.finished && seen.has('protocol'), code + ' never surfaced · ' + d.reason)
  assert(used[0] && used[2], code + ' · a button never worked: ' + used)
  if (!event.pool && !assist) assert(used[1], code + ' · Equalize never worked')
  dives++
}
console.log('PASS · Three fixed buttons in ' + dives + ' dives, every event, with and without automatic EQ')

// Fixed columns, and the final breath starts where Kick will be.
const css = playStyle.replace(/\s+/g, ' ')
for (const [id, column] of [['thrust', 1], ['eq', 2], ['turn', 3]])
  assert(new RegExp('#' + id + ' \\{[^}]*grid-column: ?' + column + '\\b').test(css), id + ' has no column of its own')
assert(/#hud#hud\.ready:not\(\.drifting\) #thrust \{[^}]*var\(--kick\)/.test(css) && /grid-template-columns: ?var\(--kick\)/.test(css), 'Take one breath and Kick share one place')
assert(/#hud#hud\.protocol #surfaceSignals \{[^}]*bottom: ?calc\(var\(--deckTop\)/.test(css), 'The signals stand clear of the swimming buttons')

// A press that began on one button never counts for another, also when the
// layout changes under a long hold.
{
  const page = new EventTarget(), stray = (inputs as any).strayLift(page)
  const button = (name: string | null) => {
    const b: any = name && { dataset: { do: name } }
    return { closest: (what: string) => what === 'dialog' ? null : b }
  }
  const down = target => page.dispatchEvent(Object.defineProperty(new Event('pointerdown'), 'target', { value: target }))
  const click = target => !stray({ target, detail: 1 })
  down(button('thrust'))
  assert(!click(button('turn')) && !click(button('signal.0')) && !click(button('eq')), 'Letting go of Kick pressed another button')
  down(button(null))
  assert(!click(button('turn')), 'A finger from the water pressed a button')
  down(button('turn'))
  assert(click(button('turn')) && click(button(null)))
  assert(!stray({ target: button('eq'), detail: 0 }), 'The keyboard still works')
}
console.log('PASS · A press belongs to the button it began on')
