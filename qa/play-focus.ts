import assert from 'node:assert/strict'
import { watchPlay } from '../src/play-focus.ts'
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
