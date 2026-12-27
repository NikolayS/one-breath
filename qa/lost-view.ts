// The browser can stop the 3D view at any moment, also behind a hidden page.
// That is not the player's effort, and there is always a way back in.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { fresh } from '../src/equipment.ts'
import { trainingProfile } from '../src/training.ts'
import { key, restoreProfile } from '../src/profile.ts'
import { afterDive, keepRecovery, moreTired, recoveryAt } from '../src/recovery.ts'
import { SharedSave } from '../src/tabs.ts'
import { Unfinished, abandonedLog, underWay } from '../src/abandoned.ts'
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const part = (what: RegExp) => { const found = src.match(what); assert(found, String(what)); return found[0] }
const js = (text: string) => new Bun.Transpiler({ loader: 'ts' }).transformSync(text)
const nothing: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing })
// Names the page uses and this check does not know do nothing.
const around = (known: any) => new Proxy(known, {
  has: (_, k) => typeof k === 'string' && (Object.hasOwn(known, k) || !(k in globalThis)),
  get: (_, k) => k === Symbol.unscopables ? undefined : Object.hasOwn(known, k) ? known[k as string] : nothing,
  set: (_, k, v) => (known[k as string] = v, true) })

const code = js([part(/^const save = [\s\S]*?^\}/m), part(/^function syncTabs\([\s\S]*?^\}/m), part(/^game\.addEventListener\('webglcontextlost'[\s\S]*?^\}, true\)/m),
  part(/^function logAbandoned\([\s\S]*?^\}/m), part(/^function leave\([\s\S]*?^\}/m), src.match(/^let charge\b[\s\S]*?(?=^\/\/)/m)?.[0], part(/^function saveRecovery\([\s\S]*?^\}/m), part(/^watchRest\(\{[\s\S]*?^\}\)/m)].filter(Boolean).join('\n'))
function tab(disk: Map<string, string>, dive) {
  const session = new Map<string, string>()
  const store = map => ({ getItem: k => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: k => void map.delete(k) })
  const text = disk.get(key) ?? null, state = restoreProfile(fresh(), JSON.parse(text ?? '{}')) as any
  let watch, lose
  const sheets: string[] = []
  const known: any = { key, state, dive, inplay: true, scoreSaved: false, reviewing: false, sheet: { open: false }, moreTired, afterDive, abandonedLog, underWay, savingPaused: () => false,
    keepRecovery, localStorage: store(disk),
    saved: new SharedSave(state, text, () => store(disk) as any), unfinished: new Unfinished(() => store(session) as any),
    game: { addEventListener: (_, run) => { lose = run }, classList: { remove() {} } }, watchRest: w => { watch = w },
    show: (_, title) => sheets.push(title), btn: (what, label) => what + label }
  const [leave, surface] = new Function('env', 'with (env) {' + code + '\nreturn [leave, () => saveRecovery()] }')(around(known))
  return { state, leave, surface, sheets, session, hide: () => watch.keep(), back: () => watch.read(), lose: () => lose(), known }
}
const disk = () => new Map<string, string>()
const rest = (map: Map<string, string>) => recoveryAt(JSON.parse(map.get(key) ?? '{}').recovery).energy
function under(target = 20, seconds = 9) {
  const d = new Dive({ code: 'CWTB', target, site: sites[0], training: trainingProfile() } as any)
  d.start()
  for (let i = 0; i < 1200 && d.phase === 'count'; i++) d.tick(1 / 60, false)
  for (let i = 0; i < 60 * seconds; i++) { if (d.ears > .7) d.equalize(); d.tick(1 / 60, true) }
  assert(!d.finished)
  return d
}
// Losing the picture is free, whether or not the page was hidden before.
for (const steps of ['lose', 'hide lose', 'hide back lose', 'hide back hide back lose', 'hide lose back']) {
  const d = disk(), a = tab(d, under())
  for (const step of steps.split(' ')) {
    a[step]()
    if (step === 'hide') if (a.known.inplay) assert(rest(d) < 100, 'A closed page keeps its fatigue')
  }
  assert.equal(recoveryAt(a.state.recovery).energy, 100, steps + ': the lost picture charged the diver')
  assert.equal(rest(d), 100, steps + ': the save still has the charge')
  assert.deepEqual(a.sheets, ['3D view interrupted'])
  assert.equal(a.state.logs.length, 0)
  assert.equal(a.session.size, 0)
}
// Nor when it is lost during the surface signals. The rest is saved by then,
// but no card, no credits and no line in the logbook came of the dive.
assert(/if \(dive\.phase === 'protocol' \|\| dive\.finished\) saveRecovery\(\)/.test(src))
for (const steps of ['surface lose', 'surface hide back lose', 'hide back surface lose']) {
  const d = disk(), a = tab(d, under())
  for (const step of steps.split(' ')) {
    a[step]()
    if (step === 'surface') assert(rest(d) < 100, 'At the surface the dive costs its rest')
  }
  assert.equal(recoveryAt(a.state.recovery).energy, 100, steps + ': the lost picture charged the diver')
  assert.equal(rest(d), 100, steps + ': the save still has the charge')
  assert.equal(a.state.logs.length, 0)
}
// What the diver owed before this dive stays, also from another tab.
{
  const d = disk(), owed = { since: Date.now(), seconds: 400, deficit: 60, load: .3 }
  d.set(key, JSON.stringify({ ...fresh(), recovery: owed }))
  const a = tab(d, under())
  a.hide(); a.back(); a.surface(); a.lose()
  assert.equal(rest(d), recoveryAt(owed).energy, 'An older effort was forgiven')
  const e = disk(), b = tab(e, under())
  b.hide()
  e.set(key, JSON.stringify({ ...JSON.parse(e.get(key)), recovery: owed }))
  b.back(); b.hide(); b.back(); b.lose()
  assert.equal(rest(e), recoveryAt(owed).energy, 'The effort in the other tab was forgiven')
}
// Leaving a dive after a look elsewhere still costs what it cost.
for (const atSurface of [false, true]) {
  const d = disk(), a = tab(d, under())
  a.hide(); a.back()
  if (atSurface) a.surface()
  a.leave()
  assert(rest(d) < 100)
}
console.log('PASS · A lost 3D view charges nothing, before or after a hidden page')

// A driver that has lost the context may never report a shader as done, and
// the loading picture stayed for good. Preparing a scene has to end.
{
  const { DiveScene } = await import('../src/scene.ts')
  let turns = 0
  const world = lost => ({ warmUp: { left: 3, step() {} }, render() {}, renderer: { getContext: () => ({ isContextLost: lost, readPixels() {} }) } })
  const prepare = lost => DiveScene.prototype.prepare.call(world(lost) as any, () => ++turns % 40 > 0)
  await assert.rejects(prepare(() => true), /3D view/, 'A lost context leaves "Preparing" on the screen')
  let asked = 0
  await assert.rejects(prepare(() => ++asked > 5), /3D view/, 'Lost during the preparation')
  const done = world(() => true)
  done.warmUp.left = 0
  await assert.rejects(DiveScene.prototype.prepare.call(done as any, () => true), /3D view/, 'A dead picture opened as a dive')
  assert.equal(await prepare(() => false), false)
}
console.log('PASS · Preparing ends when the 3D view is lost')

// Every view that cannot open says so and offers another try.
const trips = js([/^async function start\([\s\S]*?^\}/m, /^async function archTrip\([\s\S]*?^\}/m, /^async function expedition\([\s\S]*?^\}/m, /^async function review\([\s\S]*?^\}/m, /^function leave\([\s\S]*?^\}/m]
  .map(part).join('\n') + '\n' + (src.match(/^const retryButton[\s\S]*?^function noView\([\s\S]*?^\}/m)?.[0] ?? '')).replaceAll('import(', 'load(')
for (const [name, args] of [['start', []], ['archTrip', []], ['expedition', [0, 1]], ['review', [null, 'preview', 1]]] as const) {
  const refuse = () => { throw Error('Error creating WebGL context.') }
  let sheet = null, opened = 0
  const button = { onclick: null as any }
  const known: any = { state: restoreProfile(fresh(), {}), dive: null, scene: null, inplay: false, reviewing: false, retryView: null, linking: false, modal: null, sites, Dive, tab: 'Recent',
    console: { error() {} }, currentPage: null, screen: 'home', reserves: [{ site: 1 }], notify: text => { sheet ??= { title: 'only a note: ' + text } },
    esc: x => String(x), btn: (what, label) => '<button ' + what + '>' + label, close: () => {}, painted: async () => {},
    $: id => id === '#retryView' && sheet?.body?.includes('retryView') ? button : nothing,
    show: (_, title, body) => { sheet = { title, body } }, checkingPhone: false, surveyTools: { explore: () => { opened++; refuse() } }, focusBindings: null, cameraControls: null,
    load: async () => ({ sharedRenderer: () => { opened++; refuse() }, DiveScene: class { constructor() { opened++; refuse() } }, Film: class {}, exploreArch: () => { opened++; refuse() }, playFilm: () => { opened++; refuse() }, demo: () => ({}) }) }
  const run = new Function('env', 'with (env) {' + trips + '\nreturn ' + name + ' }')(around(known))
  await run(...args)
  assert.equal(opened, 1, name)
  assert.equal(sheet?.title, '3D view unavailable', name + ' shows ' + sheet?.title)
  assert.match(sheet.body, /Retry/, name)
  assert(!known.inplay && !known.reviewing, name + ' still holds the page')
  if (name === 'start') continue
  button.onclick()
  await new Promise(done => setTimeout(done, 5))
  assert.equal(opened, 2, name + ': Retry does nothing')
}
console.log('PASS · A view that cannot open offers another try')
