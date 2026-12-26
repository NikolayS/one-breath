// Browser Back closes an open panel first and leaves the page under it alone.
// Links to an event at a pool wall open like the ones at a buoy.
// The handlers run as they stand in app.ts, on a model of the browser's history.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as routes from '../src/routes.ts'
import { sites } from '../src/world.ts'
import { events, range } from '../src/engine.ts'
import { fresh, needs } from '../src/equipment.ts'
import { fitness } from '../src/training.ts'
const { GameHistory, address, route } = routes
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const js = new Bun.Transpiler({ loader: 'ts' })

function browser(...hashes: string[]) {
  const location = new URL('https://example.com/play/' + hashes[0])
  const entries = [{ hash: hashes[0], state: null }]
  let at = 0, moved = null
  const land = (to: number) => {
    if (to < 0 || to >= entries.length) return
    const from = location.hash
    at = to
    location.hash = entries[at].hash
    if (location.hash !== from) moved = true
  }
  const history = {
    get state() { return entries[at].state },
    pushState(state, _, hash) { entries.splice(++at, 99, { hash, state }); location.hash = hash },
    replaceState(state, _, hash) { entries[at] = { hash, state }; location.hash = hash },
    back: () => land(at - 1),
    forward: () => land(at + 1),
  }
  return {
    history, location, entries,
    get at() { return at },
    // hashchange comes after the call that moved the address.
    settle(run: () => void) { while (moved) { moved = null; run() } },
    // A link typed or tapped inside the game.
    type(hash: string) { entries.splice(++at, 99, { hash, state: null }); location.hash = hash; moved = true },
  }
}
function game(...hashes: string[]) {
  const b = browser(...hashes)
  const linksHistory = new GameHistory(b)
  const calls: string[] = [], play = { inplay: false, dive: null, paused: false, notify: text => calls.push('say ' + text) }
  const sheet = { open: false, locked: false, querySelector: () => sheet.locked ? null : {} }
  const source = src.match(/^window\.addEventListener\('hashchange', (\(\) => \{[\s\S]*?^\})\)/m)
  assert(source, 'The address handler')
  const handler = new Function('play', 'linksHistory', 'sheet', 'action', 'followLink', 'panelAddress',
    'with (play) return ' + js.transformSync('export default ' + source[1]).replace(/^export default /, '').replace(/;\s*$/, ''),
  )(play, linksHistory, sheet, a => { calls.push(a); sheet.open = false }, () => {
    linksHistory.current = b.location.hash
    sheet.open = false
    calls.push('open ' + b.location.hash)
  }, (routes as any).panelAddress)
  return { b, linksHistory, sheet, calls, play, settle: () => b.settle(handler), back() { b.history.back(); b.settle(handler) } }
}

// Start a dive, open Depth & gear, then Back twice: the panel, then the buoy.
for (const home of ['', '#site-2', '#logbook']) {
  const g = game(home || '#')
  g.linksHistory.write('#surface-2')
  for (let i = 0; i < 3; i++) {
    g.sheet.open = true
    g.back()
    assert.deepEqual(g.calls.splice(0), ['close'], 'Back with a panel open must close the panel, not leave the buoy')
    assert.equal(g.b.location.hash, '#surface-2')
    assert.equal(g.linksHistory.current, '#surface-2')
    assert.equal(g.b.entries.length, 2, 'Back must not pile up entries')
  }
  g.back()
  assert.deepEqual(g.calls.splice(0), ['open ' + g.b.location.hash], 'The next Back leaves the buoy')
  assert.equal(g.b.at, 0)
}
// The same at a buoy opened by a link while the game was running.
{
  const g = game('#site-1')
  g.b.type('#surface-4?code=DYN&target=100')
  g.settle()
  assert.deepEqual(g.calls.splice(0), ['open #surface-4?code=DYN&target=100'])
  g.linksHistory.write('#surface-4?code=STA&target=60', true)
  for (let i = 0; i < 2; i++) {
    g.sheet.open = true
    g.back()
    assert.deepEqual(g.calls.splice(0), ['close'])
    assert.equal(g.b.location.hash, '#surface-4?code=STA&target=60')
  }
}
// Closing the pause sheet starts the clock again, with no stroke held. Back
// leaves it open in a dive, and says what to do. At the buoy it may close.
{
  const g = game('#site-2')
  g.linksHistory.write('#surface-2')
  for (const phase of ['down', 'up', 'protocol']) {
    Object.assign(g.play, { inplay: true, paused: true, dive: { phase } })
    g.sheet.open = true
    g.back()
    assert(g.sheet.open && !g.calls.includes('close'), 'Back on a paused dive starts it again: ' + phase)
    assert.match(g.calls.splice(0).join(), /^say Finish or exit this dive/)
    assert.equal(g.b.location.hash, '#surface-2')
  }
  g.play.dive.phase = 'ready'
  g.sheet.open = true
  g.back()
  assert.deepEqual(g.calls.splice(0), ['close'])
}
// Pages that are panels with their own address close by leaving it, and a
// sheet that has to be answered is left to followLink as before.
for (const [hash, locked] of [['#help', false], ['#gear/1-7', false], ['#conditions-2', false], ['#surface-2', true]] as const) {
  const g = game('#site-2')
  g.linksHistory.write(hash)
  Object.assign(g.sheet, { open: true, locked })
  g.back()
  assert.deepEqual(g.calls, ['open #site-2'], hash)
}
// A new link followed with a panel open still goes where it says.
{
  const g = game('#site-2')
  g.linksHistory.write('#surface-2')
  g.sheet.open = true
  g.b.type('#swim-39')
  g.settle()
  assert.deepEqual(g.calls, ['open #swim-39'])
}
console.log('PASS · Back closes the open panel first')

// Buying from a product page returns to the shelf, so Back leaves the shop.
{
  const g = game('#site-2')
  g.linksHistory.write('#shop')
  g.linksHistory.write('#gear/1-7')
  g.sheet.open = true
  const body = src.match(/^  if \(a === 'buy'\) \{\n([\s\S]*?)^  \}/m)
  assert(body, 'The purchase')
  const page = { scrollTop: 40 }
  new Function('page', 'buy', 'save', 'close', 'shop', 'notify', 'gear', 'returnToPage', 'state', 'saved', 'b',
    'shopSlot', 'shopQuery', 'shopFilter', 'shopBrand', 'needs', 'fitness', js.transformSync(body[1]),
  )(page, () => true, () => {}, () => { g.sheet.open = false }, () => g.linksHistory.write('#shop'), () => {},
    [{ id: '1-7', name: 'Monofin' }], () => g.linksHistory.dismiss('#shop'), { ...fresh(), code: 'CWT' }, { read() {} }, '1-7', -2, '', 'All items', '', needs, fitness)
  g.settle()
  assert.equal(g.b.location.hash, '#shop')
  g.back()
  assert.deepEqual(g.calls, ['open #site-2'], 'Back after a purchase must not reopen the bought item')
}
console.log('PASS · Back after a purchase leaves the shelf')

let links = 0
for (const site of sites.filter(s => s.pool)) {
  for (const code of Object.keys(events).filter(c => events[c].pool)) {
    const [lo, hi, step] = range(code, site.limit)
    for (const target of new Set([lo, Math.min(hi, lo + step), hi])) {
      const option = { site: site.id, code, target }
      assert.deepEqual(route(address('surface', option), 0, sites), { page: 'surface', option },
        address('surface', option) + ' must open at the wall')
      const first = { ...option, firstPerson: true }
      assert.deepEqual(route(address('surface', first), 0, sites), { page: 'surface', option: first })
      links++
    }
  }
}
for (const [hash, code, target] of [['#surface-4?code=DYN&target=100', 'DYN', 100], ['#surface-4?code=STA&target=60', 'STA', 60]] as const)
  assert.deepEqual(route(hash, 0, sites), { page: 'surface', option: { site: 4, code, target } })
for (const bad of ['#surface-4?code=DYN&target=60', '#surface-4?code=STA&target=61', '#surface-4?code=CWT&target=30', '#surface-2?code=DYN&target=50'])
  assert.equal(route(bad, 0, sites), null, bad)
// The address follows the plan at the wall too, for Copy link and a reload.
const plan = src.match(/^function shareBuoy\([\s\S]*?^\}/m)[0]
for (const [site, code, target, eyes, want] of [
  [4, 'DYN', 100, false, '#surface-4?code=DYN&target=100'], [4, 'STA', 60, true, '#surface-4?code=STA&target=60&view=first'],
  [0, 'CWT', 30, false, '#surface-0?code=CWT&target=30'],
] as const) {
  let shared
  new Function('state', 'events', 'share', 'eyes', js.transformSync(plan) + '\nshareBuoy(true, eyes)')(
    { site, code, target }, events, (page, option) => { shared = address(page, option) }, eyes)
  assert.equal(shared, want)
}
console.log('PASS · ' + links + ' links to a pool event at the wall')
