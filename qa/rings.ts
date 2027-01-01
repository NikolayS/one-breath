// Bubble rings: links with a site, what a hold gives, going through a ring or
// touching it, a save that stays as it was, no 3D view, and coming back.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GameHistory, address, route } from '../src/routes.ts'
import { fresh } from '../src/equipment.ts'
import { key as saveKey, restoreProfile } from '../src/profile.ts'
import { sites } from '../src/world.ts'

// A link carries the mode and the site. Alone it opens La Jolla Shores,
// wherever the player was before.
assert.deepEqual(route('#rings', 0, sites), { page: 'rings', option: 31 }, 'The mode has no link')
for (const current of [0, 4, 39]) assert.deepEqual(route('#rings', current, sites), { page: 'rings', option: 31 })
for (const id of [31, 30, 39, 70, 0]) {
  assert.deepEqual(route('#rings-' + id, 4, sites), { page: 'rings', option: id })
  assert.equal(address('rings', id), '#rings-' + id)
}
const { RingSwim, blow, bodyRadius, holds, readRings, ringRoom, ringsKey, writeRings } = await import('../src/rings.ts')
for (const site of sites) {
  const open = !site.pool && !site.indoor && site.water !== 'cenote'
  assert.equal(ringRoom(site), open && site.limit >= 10, site.name)
  assert.deepEqual(route('#rings-' + site.id, 0, sites), ringRoom(site) ? { page: 'rings', option: site.id } : null, site.name)
}
for (const bad of ['#rings-4', '#rings-15', '#rings-999', '#rings-', '#rings-a', '#rings-31x', '#rings/31', '#rings-31?subject=1'])
  assert.equal(route(bad, 0, sites), null, bad)
// Nothing else has moved.
assert.deepEqual(route('#swim-31', 0, sites), { page: 'swim', option: 31 })
console.log('PASS · Links to Bubble rings carry the site')

// Too short and too long are a burst of bubbles that costs little. The middle
// is a clean ring, larger with a longer hold and truest at its centre.
for (const hold of [0, .1, holds.short - .02, holds.long + .02, holds.burst, 9]) {
  const b = blow(hold)
  assert(!b.clean && b.air > 0 && b.air <= 4, 'A hold of ' + hold + ' s')
  assert.equal(b.why, hold < 1 ? 'short' : 'long')
}
let radius = 0
for (let hold = holds.short; hold <= holds.long + 1e-9; hold += (holds.long - holds.short) / 12) {
  const b = blow(hold)
  assert(b.clean && b.quality > .3 && b.radius > radius && b.air < 10, 'A hold of ' + hold.toFixed(2) + ' s')
  radius = b.radius
}
assert(blow((holds.short + holds.long) / 2).quality > blow(holds.short + .01).quality)
assert(holds.long - holds.short > .7, 'A thumb needs room for the release')
console.log('PASS · The length of a hold decides the ring')

const middle = (holds.short + holds.long) / 2
type Play = InstanceType<typeof RingSwim>
type Event = ReturnType<Play['step']>[number]
const dt = 1 / 60
function run(s: Play, seconds: number, input = {}, each?: () => void) {
  const seen: Event[] = []
  for (let t = 0; t < seconds; t += dt) { seen.push(...s.step(dt, { kick: false, blow: false, steer: 0, ...typeof input === 'function' ? input() : input })); each?.() }
  return seen
}
// A thumb that follows the ring across the picture.
const follow = (s: Play) => {
  const { next, right } = s, off = next ? (next.x - s.x) * right.x + (next.z - s.z) * right.z : 0
  return Math.abs(off) < .06 ? 0 : Math.sign(off)
}
const puff = (s: Play, hold: number) => [...run(s, hold, { blow: true }), ...run(s, dt)]
const kinds = (events: Event[]) => events.map(e => e.type)
const swim = (depth = 12.3) => new RingSwim(depth, 7)

// Blow, wait until it is wide, kick. It passes the whole body and stays whole.
{
  const s = swim()
  run(s, .6)
  assert.deepEqual(kinds(puff(s, middle)), ['ring'])
  const [ring] = s.rings
  assert(Math.abs(2 * ring.radius - .4) < .1, 'A new ring is about 40 cm wide: ' + 2 * ring.radius)
  const first = ring.radius, start = ring.y
  run(s, 3.4)
  assert(ring.radius > first * 1.5 && ring.y > start + 1, 'It rises and widens')
  let slowest = 1
  const events = run(s, 6.5, { kick: true }, () => { slowest = Math.min(slowest, s.pace) })
  assert(kinds(events).includes('pass'), 'The diver never came through: ' + kinds(events))
  assert(!kinds(events).includes('touch'))
  assert(ring.whole && ring.passed, 'The ring stays whole')
  assert(2 * ring.radius > .75 && 2 * ring.radius < 1.4, 'About a metre by now: ' + 2 * ring.radius)
  assert.equal(s.count, 1)
  assert(slowest < .6 && slowest > .25, 'A short slow motion')
  // One ring is one ring, whatever the diver does next.
  run(s, 12)
  assert.equal(s.count, 1)
  assert(Math.abs(s.y - s.home) < .1, 'The diver sinks back to blow again')
}
// Chasing a ring that is still narrow touches it with the shoulders.
{
  const s = swim()
  puff(s, holds.short + .05)
  const events = run(s, 5, { kick: true })
  assert(kinds(events).includes('touch'), 'Too early goes through: ' + kinds(events))
  assert.equal(s.count, 0)
  assert(!s.rings.some(r => r.whole && !r.passed))
}
// A short drag has a destination even if the finger stays down. The
// camera may face either way, and letting go must not undo the stroke.
for (const right of [{ x: -1, z: 0 }, { x: 1, z: 0 }, { x: -.6, z: -.8 }]) {
  const s = swim()
  s.right = right
  for (const sign of [1, -1]) {
    const drag = { x: s.x, z: s.z, dx: sign * .42 }
    const across = () => (s.x - drag.x) * right.x + (s.z - drag.z) * right.z
    run(s, .25, () => ({ steer: s.followDrag(drag) }))
    assert(sign * (s.bankX * right.x + s.bankZ * right.z) > .4)
    assert(sign * across() > 0 && Math.abs(across()) < .1, 'Shoulders should lead the stroke')
    run(s, 3, () => ({ steer: s.followDrag(drag) }))
    assert(Math.abs(across() - drag.dx) < .01, 'A held drag overshot its mark')
    run(s, 2)
    assert(Math.abs(across() - drag.dx) < .01, 'The release pulled the swimmer back')
  }
}
// A reversal starts at the shoulders while the hips are still gliding.
// Even if the diver breaks the surface mid-stroke, the bank must settle.
{
  const s = swim()
  run(s, .6, { steer: 1 })
  run(s, .12, { steer: -1 })
  assert(s.bankX < 0 && s.vx > 0, 'The pelvis switched direction with the shoulders')
  s.y = -.7
  run(s, .35, { steer: -1, kick: true })
  assert(s.phase === 'breathing' && s.bankX < -.2)
  run(s, 2)
  assert(Math.abs(s.bankX) + Math.abs(s.vx) < .001, 'Frozen in the stroke at the surface')
}
// So does swimming off to one side, either way.
for (const steer of [-1, 1]) {
  const s = swim()
  puff(s, middle)
  run(s, 3.4)
  const events = kinds([...run(s, 2.4, { kick: true, steer }), ...run(s, 4, { kick: true })])
  assert(!events.includes('pass'), 'Off to one side still counts')
}
assert(bodyRadius(.45, 0) > .6 && bodyRadius(.45, 1) < .3, 'Arms out are wide, overhead they are narrow')
// Two rings blown on one rest and passed in one go, for one who steers.
for (const seed of [7, 8, 9, 10, 11]) {
  const s = new RingSwim(12.3, seed * 131)
  puff(s, middle); run(s, 1.4); puff(s, middle); run(s, 3)
  const events = run(s, 9, () => ({ kick: true, steer: follow(s) })).filter(e => e.type === 'pass')
  assert.deepEqual(events.map(e => e.chain), [1, 2], 'Two in one go')
}
// A small ring is faster. It goes through the slow, wide one ahead of it.
{
  const s = swim()
  puff(s, holds.long - .05); run(s, 1.2); puff(s, holds.short + .06)
  const events = kinds(run(s, 8))
  assert(events.includes('thread'), 'A ring through a ring: ' + events)
  assert(s.rings.filter(r => r.whole).length === 2)
}
// Left alone a ring breaks near the surface, never above it.
{
  const s = swim(7.3)
  puff(s, middle)
  const [ring] = s.rings
  let top = -99
  const events = run(s, 30, {}, () => { if (ring.whole) top = Math.max(top, ring.y) })
  assert(kinds(events).includes('fade') && top < -.6 && top > -2.6, 'It broke at ' + top)
}
// An empty bar sends the diver up to breathe, without a blackout or a card.
// One tap goes back down with a full one.
{
  const s = swim()
  puff(s, middle); run(s, 3.4); run(s, 6.5, { kick: true })
  assert.equal(s.count, 1)
  const events = run(s, 140)
  assert.deepEqual(kinds(events).filter(k => k === 'surface'), ['surface'])
  assert.equal(s.phase, 'breathing')
  assert(s.air === 0 && s.t > 45, 'A breath is long enough to play')
  s.again()
  assert.equal(s.phase, 'under')
  assert.deepEqual([s.air, s.count, s.rings.length], [100, 0, 0])
}
// Out of air is told once, on the way up, and the bar never goes below empty.
for (const kick of [false, true]) {
  const s = swim(), order: string[] = []
  let least = 100, up = 0
  run(s, 100, () => ({ kick: kick && s.air < 3 }), () => { least = Math.min(least, s.air); if (s.phase === 'rising') up += dt })
  assert.equal(least, 0, 'Air went to ' + least)
  assert(up > 1, 'The way up without air')
  s.again()
  s.air = .4
  order.push(...kinds(run(s, 30)))
  assert.deepEqual(order, ['empty', 'surface'])
}
// A last puff that costs more than is left ends at zero as well.
{
  const s = swim()
  s.air = 5
  const seen = kinds([...puff(s, middle), ...run(s, .1)])
  assert.deepEqual(seen, ['ring', 'empty'])
  assert.equal(s.air, 0)
}
console.log('PASS · Through the middle counts, a touch breaks it, and a breath is only a breath')

// The best is kept beside the save. Whatever is in the store, both open.
{
  const disk = new Map<string, string>()
  const store: any = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)) }
  const before = JSON.stringify({ ...fresh(), credits: 4321, logs: [{ code: 'CWT', d: 20, card: 'white' }], recovery: { since: 5, seconds: 40, deficit: 3, load: .1 } })
  disk.set(saveKey, before)
  const state = Object.freeze(restoreProfile(fresh(), JSON.parse(before)))
  const kept = JSON.stringify(state)
  assert.notEqual(ringsKey, saveKey)
  assert.equal(readRings(store).best, 0)
  writeRings(store, { ...readRings(store), best: 3 })
  assert.equal(readRings(store).best, 3)
  assert.equal(disk.get(saveKey), before, 'The save of the dives has changed')
  assert.equal(JSON.stringify(state), kept)
  for (const junk of ['', '{', 'null', '[]', '7', '{"best":"x"}', '{"best":-4}', '{"best":1e9}', '{"told":7}']) {
    disk.set(ringsKey, junk)
    const { best, told } = readRings(store)
    assert(Number.isInteger(best) && best >= 0 && best < 1000 && Array.isArray(told), junk)
  }
  const blocked: any = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') } }
  assert.equal(readRings(blocked).best, 0)
  writeRings(blocked, { best: 1, told: [] })
}
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const scene = readFileSync(new URL('../src/ring-scene.ts', import.meta.url), 'utf8')
const trip = app.match(/^async function ringTrip\([\s\S]*?^\}/m)?.[0]
assert(trip, 'The trip as it stands in app.ts')
assert(!/\bsave\(|recordDive|saveRecovery|state\.(logs|credits|recovery|site|view) *[-+]?=[^=]/.test(trip + scene), 'The mode writes to the save of the dives')
assert(!/import [^\n]*ring-scene/.test(app), 'Only this mode may load its scene')
console.log('PASS · Nothing of a dive\'s save changes')

// The trip runs as it stands in app.ts, on a page made of stand-ins.
const nothing: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing })
const around = (known: any) => new Proxy(known, {
  has: (_, k) => typeof k === 'string' && (Object.hasOwn(known, k) || !(k in globalThis)),
  get: (_, k) => k === Symbol.unscopables ? undefined : Object.hasOwn(known, k) ? known[k as string] : nothing,
  set: (_, k, v) => (known[k as string] = v, true) })
const parts = [/^async function ringTrip\([\s\S]*?^\}/m, /^function share\([\s\S]*?^\}/m, /^function setAddress\([\s\S]*?^\}/m, /^function returnToPage\([\s\S]*?^\}/m,
  /^const retryButton[\s\S]*?^function noView\([\s\S]*?^\}/m].map(p => { const found = app.match(p); assert(found, String(p)); return found[0] }).join('\n')
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync(parts).replaceAll('import(', 'load(')
function page(hash: string, currentPage: any, playRings: any) {
  const entries = [{ hash, state: null as any }]
  let at = 0
  const location: any = { hash, protocol: 'https:', href: 'https://example.com/' + hash }
  const land = () => { location.hash = entries[at].hash; location.href = 'https://example.com/' + location.hash }
  const history = { get state() { return entries[at].state },
    pushState(state, _, to) { entries.splice(++at, 99, { hash: to, state }); land() }, replaceState(state, _, to) { entries[at] = { hash: to, state }; land() },
    back() { at--; land() }, forward() { at++; land() } }
  const button = { onclick: null as any }, spot = () => ({ hidden: false, innerHTML: '', replaceChildren() {} })
  const game = { ...spot(), hidden: true }, menu = spot()
  const known: any = { address, linksHistory: new GameHistory({ location, history }), linking: false, filtered: '', currentPage, sites, game, menu,
    state: Object.freeze(restoreProfile(fresh(), {})), events: { CWTB: { style: 'bi' } }, inplay: false, reviewing: false, retryView: null, stopBroadcast: null, screen: currentPage[0],
    console: { error() {} }, esc: String, close() {}, painted: async () => {}, sheet: null as any, localStorage: null,
    $: (id: string) => id === '#retryView' ? button : nothing, show: (_, title, body) => { known.sheet = { title, body } },
    loadout: () => ({ perks: {} }), load: async () => ({ playRings }) }
  const ringTrip = new Function('env', 'with (env) {' + code + '\nreturn ringTrip }')(around(known))
  return { known, game, menu, location, button, entries, get at() { return at }, ringTrip }
}
// Without a 3D view the page says so, is usable again and offers another try.
{
  let opened = 0
  const p = page('#explore', ['explore', 'Free swim'], async () => { opened++; throw Error('Error creating WebGL context.') })
  await p.ringTrip(39)
  assert.equal(p.known.sheet?.title, '3D view unavailable')
  assert.match(p.known.sheet.body, /Retry/)
  assert(!p.known.reviewing && p.game.hidden && !p.menu.hidden && !p.known.stopBroadcast)
  assert.equal(p.location.hash, '#explore')
  p.button.onclick()
  await new Promise(done => setTimeout(done, 5))
  assert.equal(opened, 2, 'Retry does nothing')
}
// Open, choose another site, leave, and come back: the address follows, the
// page under it returns, and the second visit starts afresh.
for (const [from, under] of [['#explore', ['explore', 'Free swim']], ['#site-39', ['home', 39]]] as const) {
  const calls: any[] = []
  const p = page(from, under, async (...args) => { calls.push(args); const { moved, done } = args.at(-1); return Object.assign(() => (done(), true), { moved }) })
  for (let visit = 1; visit <= 2; visit++) {
    await p.ringTrip(39)
    assert.equal(p.location.hash, '#rings-39')
    assert(p.known.reviewing && !p.game.hidden && p.menu.hidden)
    assert.equal(calls.length, visit)
    p.known.stopBroadcast.moved(0)
    assert.equal(p.location.hash, '#rings-0', 'Another site in the mode changes the link')
    assert.equal(calls.at(-1).at(-1).link(), 'https://example.com/#rings-0', 'Share copies site and mode')
    assert.equal(p.entries.length, 2, 'A change of site is no new page')
    p.known.stopBroadcast()
    assert.equal(p.location.hash, from, 'Leaving returns to the page under it')
    // The browser reports the way back, and the game expected it.
    assert.equal(p.known.linksHistory.changed(), false)
    assert(!p.known.reviewing && p.game.hidden && !p.menu.hidden && !p.known.stopBroadcast)
  }
}
// Leave while the first scene still opens, and start again at once. The first
// visit ends late, by itself or with an error, and must not touch the second.
for (const late of ['opens', 'breaks']) {
  const visits: any[] = []
  const p = page('#explore', ['explore', 'Free swim'], (...args) => new Promise((resolve, reject) => {
    const { done } = args.at(-1), stop = () => (done(), true)
    visits.push({ stop, end: () => late === 'opens' ? resolve(stop) : reject(Error('Too late')), open: () => resolve(stop) })
  }))
  const settle = () => new Promise(resume => setTimeout(resume))
  p.ringTrip(39)
  await settle()
  visits[0].stop()
  p.known.linksHistory.changed()
  p.ringTrip(0)
  await settle()
  visits[0].end()
  await settle()
  assert(p.known.reviewing && !p.known.stopBroadcast, 'An old visit takes nothing over · ' + late)
  visits[1].open()
  await settle()
  assert.equal(p.known.stopBroadcast, visits[1].stop)
  assert.equal(p.location.hash, '#rings-0')
}
// The handlers as they stand in ring-scene.ts, on stand-ins. A best counts
// from the ring that made it, whichever way the player leaves.
{
  const own = [/^  const speak = [\s\S]*?^  \}/m, /^  function learned\([\s\S]*?^  \}/m, /^  function teach\([\s\S]*?^  \}/m, /^  function happened\([\s\S]*?^  \}/m, /^  function board3\([\s\S]*?^  \}/m,
    /^  function stopInput\([\s\S]*?^  \}/m, /^  function stop\([\s\S]*?^  \}/m, /^  async function open\([\s\S]*?^  \}/m, /^  function again\([\s\S]*?^  \}/m, /^const outOfAir = .*$/m, /^const praise = .*$/m]
    .map(p => { const found = scene.match(p); assert(found, String(p)); return found[0] }).join('\n')
  const body = new Bun.Transpiler({ loader: 'ts' }).transformSync(own + '\nexport { happened, board3, stop, open, again }').replace(/export \{[^}]*\};?/, '')
  const box = (): any => {
    const names = new Set<string>(), set: any = {}
    return Object.assign(set, { textContent: '', hidden: false, style: { setProperty() {} }, focus() {}, offsetWidth: 0,
      setAttribute(k, v) { set[k] = v }, getAttribute: k => set[k],
      classList: { add: k => names.add(k), remove: k => names.delete(k), contains: k => names.has(k), toggle: (k, on) => (on ? names.add(k) : names.delete(k), on) } })
  }
  const visit = (best: number) => {
    const disk = new Map([[ringsKey, JSON.stringify({ best, told: ['blow', 'wait', 'steer', 'sink', 'art'] })]])
    const localStorage: any = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)) }
    const [title, line, say, count, board, blowing, kicking, veil, bar, meter] = Array.from({ length: 10 }, box)
    const stage = () => ({ swim: swim(), dispose() {}, clearWater() {}, prepare: async () => true, renderer: { domElement: {} } })
    const reset = () => ({ resets: 0, keys: new Set(), pointer: null, forward: false, reset() { this.resets++ } })
    const rest = Object.assign(box(), { querySelector: (q: string) => q === 'strong' ? title : line })
    const kept = readRings(localStorage)
    const known: any = { localStorage, readRings, writeRings, holds, zone: String, kept, before: kept.best, min: Math.min, say, count, board, blowing, kicking, veil, bar, meter, rest, pads: box(), cover: box(), place: box(),
      kick: reset(), puff: reset(), scene: stage(), sites, RingScene: function () { return stage() }, canvasInput() {}, play() {}, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout: (run) => setTimeout(run, 0),
      find: box, session: 0, closed: false, paused: false, camera: 0, slide: .5, drag: null, until: 0, clock: 0, hint: '', shown: -1, touch: false,
      bindings: { abort() {} }, host: { replaceChildren() {} }, done() {}, gear() {}, state: {}, view: {} }
    const run = new Function('env', 'with (env) {' + body + '\nreturn { happened, board3, stop, open, again } }')(around(known))
    const pass = () => { const s = known.scene.swim; s.count++; s.chain++; run.happened({ type: 'pass', chain: s.chain }) }
    return { known, say, line, board, blowing, kicking, ...run, pass, stored: () => readRings(localStorage).best }
  }
  // Leave with X or Escape under water.
  let v = visit(0)
  v.pass()
  assert.equal(v.stored(), 1, 'The best is kept with the ring')
  v.stop()
  assert.equal(v.stored(), 1, 'Leaving lost the best')
  // Choose another site under water. The next breath is measured against it.
  v = visit(0)
  v.pass(); v.pass()
  await v.open(39)
  assert.equal(v.known.scene.swim.count, 0)
  assert.equal(v.stored(), 2, 'Another site lost the best')
  v.pass()
  v.happened({ type: 'surface' })
  assert.equal(v.line.textContent, 'Your best is 2')
  // The card still knows what the best was before this breath.
  for (const [old, rings, card] of [[0, 1, 'Your best yet!'], [1, 3, 'Your best yet!'], [3, 3, 'Your best is 3'], [3, 1, 'Your best is 3'], [0, 0, 'The next one is yours']] as const) {
    v = visit(old)
    for (let i = 0; i < rings; i++) v.pass()
    v.happened({ type: 'surface' })
    assert.equal(v.line.textContent, card, old + ' then ' + rings)
    assert.equal(v.stored(), Math.max(old, rings))
  }
  // And again on the next breath of the same visit.
  v = visit(1)
  v.pass(); v.pass()
  v.happened({ type: 'surface' })
  v.known.scene.swim.phase = 'breathing'
  v.again()
  await new Promise(resume => setTimeout(resume, 5))
  assert.equal(v.known.scene.swim.phase, 'under')
  v.pass(); v.pass()
  v.happened({ type: 'surface' })
  assert.equal(v.line.textContent, 'Your best is 2', 'The same number again is no new best')

  // Without air the hint gives way to the reason, and both buttons go dim
  // until the next breath.
  v = visit(0)
  const { known } = v, s = known.scene.swim
  known.kept.told = []
  v.board3()
  assert.equal(v.say.textContent, 'Hold Blow. Release in gold.')
  assert(!v.board.classList.contains('out'))
  s.air = 0
  s.phase = 'rising'
  v.happened({ type: 'empty' })
  v.board3()
  assert.equal(v.say.textContent, 'Out of air. Heading up.')
  assert(v.board.classList.contains('out') && v.blowing['aria-disabled'] === 'true' && v.kicking['aria-disabled'] === 'true')
  assert(known.kick.resets && known.puff.resets && !known.slide, 'A thumb still down does nothing now')
  // A ring that is passed on the way up is praised, then the reason is back.
  v.pass()
  v.board3()
  assert.equal(v.say.textContent, 'Through!')
  known.clock += 5
  v.board3()
  assert.equal(v.say.textContent, 'Out of air. Heading up.')
  assert(!v.say.classList.contains('good'))
  v.happened({ type: 'surface' })
  s.phase = 'breathing'
  v.board3()
  assert.equal(v.say.textContent, '')
  assert(!v.board.classList.contains('out') && v.blowing['aria-disabled'] === 'false')
  assert(/#rings\.out \.rPads button \{ opacity:/.test(scene), 'The buttons look as they work')
}
console.log('PASS · The best is safe from the ring on, and no air says why')
// Every way in is there: a card, both menus and the link.
assert(/btn\('rings'/.test(app.slice(app.indexOf('async function exploration('))), 'A card in Explore')
assert(/if \(a === 'rings'\) return ringTrip\(/.test(app) && /page === 'rings'\) return ringTrip\(option\)/.test(app))
console.log('PASS · No 3D view, leaving and coming back')
// A direct link may open before the browser allows sound. The button then says
// Resume sound and needs its full width, or its words cover Share.
assert(!/\.tools \.icon \{[^}]*width:44px/.test(scene), 'The waiting sound button keeps its own width')
console.log('PASS · Room for Resume sound')
