import assert from 'node:assert/strict'
import * as focus from '../src/play-focus.ts'
import { watchPlay } from '../src/play-focus.ts'
import * as inputs from '../src/swim-input.ts'
import { SwimInput } from '../src/swim-input.ts'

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

// One thumb holds Kick while the other taps Equalize, Charge or Turn. The
// browser sends no click for that second finger, so the tap was lost.
{
  const { secondFinger } = inputs as any
  assert(secondFinger, 'A tap is lost while another finger holds the stroke button')
  const button = (name: string) => Object.assign({ dataset: { do: name }, disabled: false }, { closest() { return this } })
  const eq = button('eq'), turn = button('turn'), taps: string[] = []
  let under: unknown = eq
  const page = Object.assign(new EventTarget(), { elementFromPoint: () => under })
  const repeated = secondFinger(page, (name: string) => taps.push(name))
  const lift = (target, extra = {}) => {
    const event = new Event('pointerup')
    for (const [name, value] of Object.entries({ target, pointerType: 'touch', isPrimary: false, clientX: 1, clientY: 1, timeStamp: 1000, ...extra }))
      Object.defineProperty(event, name, { value })
    page.dispatchEvent(event)
  }
  lift(eq)
  assert.deepEqual(taps.splice(0), ['eq'])
  // Some browsers do send the click as well. Never act on it twice.
  assert(repeated({ target: eq, timeStamp: 1250 }) && !repeated({ target: turn, timeStamp: 1250 }))
  assert(!repeated({ target: eq, timeStamp: 2500 }))
  lift(eq, { isPrimary: true })
  lift(eq, { pointerType: 'mouse' })
  eq.disabled = true
  lift(eq)
  eq.disabled = false
  under = turn
  lift(eq)
  assert.deepEqual(taps, [], 'A first finger, a mouse, a locked button or a slipped tap acted')
}
console.log('PASS · A second finger works the buttons while the first keeps swimming')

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
