import assert from 'node:assert/strict'
import * as focus from '../src/play-focus.ts'
import { watchPlay } from '../src/play-focus.ts'
import * as inputs from '../src/swim-input.ts'
import { SwimInput, bindTaps, strayStroke } from '../src/swim-input.ts'

const doc = Object.assign(new EventTarget(), { hidden: false })
const win = Object.assign(new EventTarget(), { document: doc })
const visibility = (hidden) => {
  doc.hidden = hidden
  doc.dispatchEvent(new Event('visibilitychange'))
}
const send = (event) => win.dispatchEvent(new Event(event))
function start(timed = false) {
  const controller = new AbortController()
  const game = { paused: false, releases: 0, changes: [], leave: () => controller.abort() }
  watchPlay(
    {
      signal: controller.signal,
      active: () => !game.paused,
      pause(value, background) {
        assert.notEqual(game.paused, value, 'Duplicate animation loop transition')
        game.paused = value
        game.changes.push([value, background])
      },
      releaseKeys() {
        game.releases++
      },
      timed: () => timed,
    },
    win,
  )
  return game
}

const swim = start()
for (let i = 0; i < 20; i++) {
  send('blur')
  send('focus')
}
assert.equal(swim.releases, 20)
assert.deepEqual(swim.changes, [], 'Visible focus change paused the swim')
for (let i = 0; i < 10; i++) {
  // Browser engines differ on which page event arrives first.
  if (i % 2) send('pagehide')
  visibility(true)
  send('blur')
  send('pagehide')
  send('pageshow')
  assert(swim.paused)
  visibility(false)
  send('pageshow')
  assert.deepEqual(swim.changes.slice(-2), [
    [true, true],
    [false, true],
  ])
}
assert.equal(swim.changes.length, 20)
visibility(true)
send('pageshow')
send('focus')
assert(swim.paused)
doc.hidden = false
send('focus')
send('pageshow')
visibility(false)
assert(!swim.paused)
assert.equal(swim.changes.length, 22, 'Focus must restore a visible swim exactly once')
// iOS can bring the page back without any of those events.
visibility(true)
doc.hidden = false
assert(swim.paused)
send('pointerdown')
assert(!swim.paused)
send('pointerdown')
visibility(false)
assert.equal(swim.changes.length, 24, 'The first touch must restore a visible swim exactly once')
swim.paused = true
visibility(true)
visibility(false)
send('focus')
send('pointerdown')
assert(swim.paused, 'Manual pause was cancelled')
swim.leave()

visibility(true)
const loading = start()
assert(loading.paused)
loading.leave()
visibility(false)
assert.equal(loading.changes.length, 1, 'Restarted a discarded scene')
const race = start(true)
send('blur')
visibility(true)
visibility(false)
send('focus')
send('pointerdown')
assert.deepEqual(race.changes, [[true, false]], 'Timed event must wait for Resume')
race.leave()
console.log('PASS · Visible swims, hidden tabs, manual pauses, navigation and timed dive protection')

// Replay combinations that used to lose a held stroke on the first release.
const input = new SwimInput()
type Handler = (e: ReturnType<typeof pointer>) => void
const button: { capture?: number, setPointerCapture(id: number): void } & Partial<Record<
  'onpointerdown' | 'onpointermove' | 'onpointerup' | 'onpointercancel' | 'onlostpointercapture', Handler
>> = {
  setPointerCapture(id) {
    if (id === 99) throw Error('No such pointer')
    this.capture = id
  },
}
const pointer = (pointerId, clientX = 120) => ({ pointerId, clientX, button: 0, preventDefault() {} })
let steering = 0,
  presses = 0,
  releases = 0
input.bind(button, {
  enabled: () => true,
  press: () => presses++,
  steer: (dx) => {
    steering = dx
  },
  release: () => releases++,
})
input.keys.add('KeyW')
input.keys.add('Space')
input.keys.delete('Space')
assert(input.forward)
button.onpointerdown(pointer(1))
button.onpointerdown(pointer(2))
button.onpointermove(pointer(1, 144))
button.onpointermove(pointer(2, 22))
button.onpointercancel(pointer(2))
input.keys.clear()
assert(input.forward && steering === 24 && button.capture === 1)
input.keys.add('Space')
button.onpointerup(pointer(1))
button.onlostpointercapture(pointer(1))
assert(input.forward && presses === 1 && releases === 1)
input.keys.delete('Space')
assert(!input.forward)
input.keys.add('KeyD')
input.keys.add('KeyA')
input.keys.delete('KeyA')
assert.equal(input.turn, -1)
button.onpointerdown(pointer(3))
input.reset()
button.onpointerdown(pointer(4))
button.onlostpointercapture(pointer(3))
assert(input.forward && Number(input.turn) === 0)
button.onpointercancel(pointer(4))
assert(!input.forward && Number(releases) === 2)
// One thumb takes over from the other without a new stroke or a stop.
button.onpointerdown(pointer(5))
button.onpointermove(pointer(5, 150))
button.onpointerdown(pointer(6, 60))
button.onpointerup(pointer(5))
button.onlostpointercapture(pointer(5))
assert(input.forward && Number(steering) === 0 && Number(button.capture) === 6 && Number(presses) === 4 && Number(releases) === 2)
button.onpointermove(pointer(6, 70))
assert.equal(steering, 10)
button.onpointerup(pointer(6))
assert(!input.forward && Number(releases) === 3)
// If the other finger has gone without a word, the stroke still has to end.
button.onpointerdown(pointer(5))
button.onpointerdown(pointer(99))
button.onpointerup(pointer(5))
assert(!input.forward && Number(releases) === 4)
// Pausing lets go for both of them.
button.onpointerdown(pointer(7))
button.onpointerdown(pointer(8))
input.reset()
button.onpointerup(pointer(7))
assert(!input.forward && Number(releases) === 4)
button.onpointerup(pointer(8))
console.log('PASS · Concurrent keys, steering, secondary fingers and stale pointer releases')

// Fatigue must outlive the page. A phone can end a hidden game without
// another event, and a second tab keeps the copy it opened with.
{
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const win = Object.assign(new EventTarget(), { document: doc })
  const calls: string[] = []
  const { watchRest } = focus as any
  assert(watchRest, 'Nothing saves a dive when the page is hidden, or reads one from another tab')
  watchRest({ key: 'save', keep: () => calls.push('keep'), read: () => calls.push('read') }, win)
  const storage = key => win.dispatchEvent(Object.assign(new Event('storage'), { key }))
  storage('save')
  storage('something else')
  assert.deepEqual(calls.splice(0), ['read'])
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(calls.splice(0), ['keep'])
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(calls.splice(0), ['read'])
  win.dispatchEvent(new Event('pagehide'))
  win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }))
  win.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  assert.deepEqual(calls, ['keep', 'read'])
}
console.log('PASS · A hidden or closed page keeps its fatigue and another tab passes it on')

// The scorecard opens where a thumb may still be resting. Lifting it used to
// press Back to buoy, and the reason for the dive's end was never seen.
{
  const { strayLift } = inputs as any
  assert(strayLift, 'Lifting a resting thumb presses a button that has just appeared')
  const page = new EventTarget(), sheet = {}
  const within = (dialog: unknown) => ({ closest: () => dialog })
  const water = within(null), button = within(sheet)
  const stray = strayLift(page)
  const down = target => page.dispatchEvent(Object.defineProperty(new Event('pointerdown'), 'target', { value: target }))
  assert(!stray({ target: button, detail: 1 }), 'A page that never saw a press blocked a click')
  down(water)
  assert(stray({ target: button, detail: 1 }))
  assert(!stray({ target: button, detail: 0 }), 'The keyboard still works')
  assert(!stray({ target: water, detail: 1 }))
  down(button)
  assert(!stray({ target: button, detail: 1 }) && !stray({ target: water, detail: 1 }))
}
console.log('PASS · A resting thumb cannot dismiss the scorecard')

// A dive can be left while its shaders are still in the works. The scene that
// put up the loading picture never opens then, so leaving takes it down.
const app = await Bun.file(import.meta.dir + '/../src/app.ts').text()
const leaving = app.match(/\nfunction leave\([\s\S]*?\n}/)?.[0]
assert(leaving)
assert.match(leaving, /game\.classList\.remove\([^)]*'awaitScenery'/, 'The loading picture stays over whatever opens next')

// One or two fingers on the other controls. A browser sends click only for a
// finger that is alone, and then to whatever is under it by the time it lifts.
type Listener = (e: Record<string, unknown>) => void
const heard: Record<string, Listener> = {}
let under = null
const judged = { phase: 'up', protocol: 0, surfaceTime: 0 }
bindTaps('timed', 'signal', {
  addEventListener: (type: string, run: Listener) => { heard[type] = run },
  elementFromPoint: () => under,
} as unknown as Document, signal => strayStroke(judged, signal))
const control = (name: string, kind = '') => {
  const self = {
    acts: 0, disabled: false, isConnected: true, dataset: { do: name }, onpointercancel: null as Listener,
    matches: (kinds: string) => kinds.split(', ').includes(kind), closest: () => self, click() { self.acts++ },
    getBoundingClientRect: () => ({ left: 20, right: 120, top: 20, bottom: 76 }),
  }
  return self
}
type Control = ReturnType<typeof control>
const kick = control('thrust'), eq = control('eq', 'timed'), camera = control('view'), ok = control('signal.1', 'signal')
const water = { closest: () => null }
const press = (pointerId: number, target: Control | typeof water, more = {}) =>
  heard.pointerdown({ pointerId, target, pointerType: 'touch', clientX: 50, clientY: 50, defaultPrevented: target === kick, ...more })
const lift = (pointerId: number, over: Control | typeof water, clientX = 50) => {
  under = over
  heard.pointerup({ pointerId, clientX, clientY: 50 })
}
// Whether a click gets through to the control.
const click = (target: Control, more = {}) => {
  let through = true
  heard.click({ target, isTrusted: true, detail: 1, preventDefault() {}, stopPropagation() { through = false }, ...more })
  return through
}
const acts = () => [kick, eq, camera, ok].map(b => b.acts + (b.acts = 0))

press(1, eq)
assert.deepEqual(acts(), [0, 1, 0, 0], 'A timed control answers as the finger lands')
lift(1, eq)
assert(!click(eq), 'The click after a tap doubled it')
assert(click(eq), 'Only one click belongs to a tap')
press(1, camera)
lift(1, camera)
assert(click(camera), 'A lone tap elsewhere is left to the browser')
assert.deepEqual(acts(), [0, 0, 0, 0])

press(1, kick)
for (const id of [2, 3, 4]) {
  press(id, eq)
  lift(id, eq)
}
press(5, camera)
assert.equal(camera.acts, 0)
lift(5, camera)
assert.deepEqual(acts(), [0, 3, 1, 0], 'Second finger lost beside a held Kick')
assert(!click(camera), 'A browser that does send this click must not double the tap')
// The hold button minds its own press, whoever else is on the glass.
press(6, camera)
lift(1, kick)
lift(6, camera)
assert.deepEqual(acts(), [0, 0, 1, 0])
// The camera button goes down first and Kick lands before it lifts.
press(7, camera)
press(8, kick)
lift(7, camera)
assert.deepEqual(acts(), [0, 0, 1, 0])
// Sliding away, onto another control or out of reach is a change of mind.
press(9, camera)
lift(9, water)
press(9, camera)
lift(9, ok)
press(9, camera)
lift(9, camera, 90)
press(9, camera)
heard.pointercancel({ pointerId: 9 })
lift(9, camera)
assert.deepEqual(acts(), [0, 0, 0, 0])

// WebKit can send Kick's cancel to the water it is over.
let cancelled = 0
kick.onpointercancel = () => cancelled++
heard.pointercancel({ pointerId: 8, target: water })
assert.equal(cancelled, 1)

// A press counts for the control it began on, as that control was then.
for (const late of [eq, camera]) {
  late.disabled = true
  press(1, late)
  late.disabled = false
  lift(1, late)
  assert(!click(late), 'Pressed before it was ready')
}
press(1, kick)
lift(1, ok)
assert(!click(ok), 'A last kick pressed the button that replaced it')
assert.deepEqual(acts(), [0, 0, 0, 0])
// The same goes for a finger that was resting on open water. A tap that just
// missed the button is different. The browser aims that one on purpose.
press(1, water)
lift(1, ok)
assert(!click(ok), 'A button appeared under a finger and took it for a tap')
press(1, water, { clientX: 16 })
lift(1, water, 16)
assert(click(ok))
// A replay shows its hidden controls and takes the same tap for them.
press(1, water)
lift(1, camera)
assert(click(camera))
// Drawing the same control again is not a different control.
const redrawn = control('view')
press(1, camera)
camera.isConnected = false
lift(1, redrawn)
assert(click(redrawn))
camera.isConnected = true

// A mouse, the keyboard and a screen reader have no finger on the glass.
press(1, eq)
lift(1, eq)
assert(click(eq, { detail: 0 }) && click(eq, { isTrusted: false }))
press(1, eq)
lift(1, eq)
press(1, eq, { pointerType: 'mouse' })
assert(click(eq))
assert.deepEqual(acts(), [0, 2, 0, 0])
// A browser can forget to say that a finger has left.
press(1, kick)
press(2, camera)
lift(2, camera)
assert(!click(camera))
assert.deepEqual(acts(), [0, 0, 1, 0])
console.log('PASS · One tap, one action, with one finger or two, and nothing pressed before its time')

// Show OK appears where Kick was. For a moment, a press on a signal that isn't
// due is one more stroke. Counted as an answer it would be a red card.
const mask = control('signal.0', 'signal'), voice = control('signal.2', 'signal')
const answers = () => [mask, ok, voice].map(b => b.acts + (b.acts = 0))
const tap = (target: Control, from: number, to: number, pointerType = 'touch') => {
  judged.surfaceTime = from
  press(1, target, { pointerType })
  judged.surfaceTime = to
  lift(1, target)
  return click(target)
}
judged.phase = 'protocol'
for (const pointerType of ['touch', 'pen', 'mouse']) {
  for (const late of [ok, voice]) {
    assert(!tap(late, .05, .15, pointerType), pointerType + ' · A stroke at the surface counted as a signal')
    assert(!tap(late, .69, .8, pointerType), pointerType + ' · Lifting later made an answer of it')
    assert(!tap(late, .3, 2, pointerType), pointerType + ' · Holding it made an answer of it')
    // From here on a wrong answer is a wrong answer, also after a stray tap.
    assert(tap(late, .7, .8, pointerType), pointerType + ' · A wrong signal was excused')
  }
  // The signal that is due never waits. After it, the next one is due.
  for (const [protocol, due] of [mask, ok, voice].entries()) {
    judged.protocol = protocol
    assert(tap(due, .02, .1, pointerType), pointerType + ' · A prompt answer was ignored')
  }
  judged.protocol = 0
}
// Two hands. One still taps for Kick, or rests on it, and the other answers.
judged.surfaceTime = .2
press(1, ok)
press(2, mask)
lift(2, mask)
lift(1, ok)
assert(!click(ok))
assert.deepEqual(answers(), [1, 0, 0])
press(1, kick)
press(2, ok)
lift(2, ok)
press(2, mask)
lift(2, mask)
assert.deepEqual(answers(), [1, 0, 0])
judged.surfaceTime = .9
press(2, ok)
lift(2, ok)
lift(1, kick)
assert.deepEqual(answers(), [0, 1, 0])
// A tap beside a signal, which the browser aims at it.
judged.surfaceTime = .2
for (const [target, counts] of [[ok, false], [mask, true]] as const) {
  press(1, water, { clientX: 16 })
  lift(1, water, 16)
  assert.equal(click(target), counts)
}
// Every other control answers at once, and so do the keyboard and a screen reader.
press(1, camera)
lift(1, camera)
assert(click(camera))
press(1, ok)
lift(1, ok)
assert(click(ok, { detail: 0 }) && click(ok, { isTrusted: false }))
for (const phase of ['up', 'done']) assert(!strayStroke({ ...judged, phase }, 'signal.1'))
assert(!strayStroke(null, 'signal.1'))
console.log('PASS · A stray tap for Kick is no signal, a prompt answer counts and a wrong one still costs the dive')
