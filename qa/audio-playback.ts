import assert from 'node:assert/strict'
import { AudioPlayback } from '../src/audio-playback.ts'
import { AudioSea } from '../src/sound.ts'
import { watchPlay } from '../src/play-focus.ts'

// No speakers or browser are needed. Exercise the real mixer gain changes
// with independently controllable page and audio clocks.
const doc = Object.assign(new EventTarget(), { hidden: false })
const timers = new Set<() => void>()
const waits = new Set<() => void>()
const win = Object.assign(new EventTarget(), {
  document: doc,
  navigator: { audioSession: Object.assign(new EventTarget(), { state: 'active' }) },
  setInterval: (tick: () => void) => { timers.add(tick); return tick },
  clearInterval: (tick: () => void) => { timers.delete(tick) },
  setTimeout: (run: () => void) => { waits.add(run); return run },
  clearTimeout: (run: () => void) => { waits.delete(run) },
})
const tick = () => { for (const fn of timers) fn() }
const visibility = (hidden: boolean) => {
  doc.hidden = hidden
  doc.dispatchEvent(new Event('visibilitychange'))
}
const graphs = []
const statuses: boolean[] = []
let call = false // the phone refuses the output for as long as this lasts
function create() {
  const graph = {
    state: 'running', currentTime: 0, gain: 0, wakes: 0, resets: 0,
    detached: false, denied: false, onstatechange: null,
    async resume() {
      this.wakes++
      if (this.denied) throw Error('Gesture required')
      if (call) return new Promise(() => {})
      this.state = 'running'
    },
    async suspend() { this.resets++; this.state = 'suspended' },
    async close() { this.state = 'closed' },
  }
  graphs.push(graph)
  return Object.assign(Object.create(AudioSea.prototype), {
    c: graph,
    master: {
      disconnect() { graph.detached = true },
      gain: { cancelScheduledValues() {}, setTargetAtTime(n: number) { graph.gain = n } },
    },
  })
}
const player = new AudioPlayback(create, () => statuses.push(player.waiting), win as unknown as Window)
let playing = true, timed = false
const controller = new AbortController()
watchPlay({
  signal: controller.signal,
  active: () => playing,
  timed: () => timed,
  releaseKeys() {},
  pause(value: boolean) {
    playing = !value
    if (value) player.mute()
    else player.wake()
  },
}, win)
player.wake()
const first = graphs[0]
for (let i = 0; i < 12; i++) {
  visibility(true)
  first.state = 'interrupted'
  first.onstatechange()
  assert.equal(timers.size, 0)
  assert.equal(first.gain, 0)
  win.dispatchEvent(new Event('focus'))
  assert.equal(first.wakes, i)
  visibility(false)
  win.dispatchEvent(new Event('pageshow'))
  assert.equal(first.wakes, i + 1)
  assert(first.gain > 0 && player.mixer.resync)
  first.currentTime += .75
  tick()
  assert.equal(timers.size, 1)
}
assert.equal(graphs.length, 1)
assert.deepEqual(statuses, [])

// A "running" context at the same currentTime never delivers samples.
tick()
await Promise.resolve()
assert.equal(first.resets, 1)
assert(!player.mixer, 'Do not schedule more stroke cues against a stopped clock')
assert.equal(first.state, 'running')
first.currentTime += .75
tick()
assert(!player.waiting)
// A persistent stall gets one cycle, then waits for a gesture.
tick()
await Promise.resolve()
for (let i = 0; i < 8; i++) tick()
assert.equal(first.resets, 2)
assert(player.waiting && !player.mixer)
player.retry()
assert.equal(first.state, 'closed')
assert(first.detached && player.mixer)
assert.equal(graphs.length, 2)
assert.deepEqual(statuses, [true, false])
const second = graphs[1]
second.state = 'interrupted'
second.denied = true
second.onstatechange()
tick()
tick()
assert(player.waiting)
player.retry()
assert.equal(graphs.length, 2, 'Do not replace the graph during an OS interruption')
second.denied = false
win.dispatchEvent(new Event('focus'))
second.currentTime += 1
tick()
assert(!player.waiting)
second.state = 'closed'
second.onstatechange()
assert(player.waiting)
player.retry()
assert.equal(graphs.length, 3)
assert.equal(timers.size, 1)

// A resumed clock and a delayed suspend() completion cannot unmute the
// game behind its pause sheet. Timed dives require an explicit resume.
const third = graphs[2]
timed = true
tick()
visibility(true)
visibility(false)
await Promise.resolve()
assert.equal(third.wakes, 0)
assert.equal(third.gain, 0)
assert.equal(timers.size, 0)
assert(!player.mixer && !playing)
player.wake()
third.currentTime += 1
tick()
assert.equal(third.wakes, 1)
player.mute()
player.retry()
win.dispatchEvent(new Event('focus'))
assert.equal(third.gain, 0)
assert.equal(timers.size, 0)
controller.abort()

// A stuck interrupted context may need replacement even after a call
// ends. Never replace it during the call or in response to a game input.
player.wake()
third.state = 'interrupted'
third.denied = true
tick()
tick()
win.navigator.audioSession.state = 'interrupted'
player.retry(true)
assert.equal(graphs.length, 3)
win.navigator.audioSession.state = 'active'
player.retry()
assert.equal(graphs.length, 3)
player.retry(true)
assert.equal(graphs.length, 4)
assert(third.detached && player.mixer)
player.mute()

// Construction itself can fail before there's a clock to monitor. An
// ordinary input should still be able to unlock the first or next graph.
let attempts = 0, denied = true
const startup = new AudioPlayback(() => {
  attempts++
  if (denied) throw new DOMException('Output unavailable', 'NotAllowedError')
  return create()
}, () => {}, win as unknown as Window)
startup.wake()
assert(startup.waiting && !startup.mixer)
assert.equal(timers.size, 1)
for (let i = 0; i < 10; i++) tick()
doc.dispatchEvent(new Event('click'))
assert.equal(attempts, 1, 'Do not keep opening contexts on a timer or on untrusted clicks')
denied = false
startup.retry()
assert(!startup.waiting && startup.mixer)
const previous = graphs.at(-1)
visibility(true)
startup.mute()
previous.state = 'closed'
denied = true
visibility(false)
startup.wake()
assert(previous.detached && startup.waiting && !startup.mixer)
startup.retry(true)
assert(startup.waiting)
denied = false
startup.retry(true)
assert(!startup.waiting && startup.mixer && graphs.at(-1).gain > 0)
assert.equal(timers.size, 1)
startup.mute()

// The OS may release the audio device after the window is already visible.
const output = win.navigator.audioSession
const sessionState = (state: string) => {
  output.state = state
  output.dispatchEvent(new Event('statechange'))
}
const current = graphs.at(-1)
const calls = graphs.length
call = true
current.state = 'interrupted'
sessionState('interrupted')
startup.wake()
win.dispatchEvent(new Event('focus'))
tick()
const beforeTap = current.wakes
startup.retry(true)
assert.equal(current.wakes, beforeTap + 1, 'A tap must always reach the browser, whatever state it reports')
for (let i = 0; i < 400; i++) {
  tick()
  assert(!startup.mixer, 'No cue during a call')
}
assert(startup.waiting, 'A silent game has to say so')
assert.equal(current.state, 'interrupted')
assert.equal(graphs.length, calls)
assert(current.wakes < beforeTap + 12, 'Five minutes on the phone must not turn into a retry loop')
call = false
sessionState('active')
assert.equal(current.state, 'running')
assert(current.gain > 0 && startup.mixer && !startup.waiting)
assert.equal(graphs.length, calls)
// The end of a call must not unmute the game.
call = true
sessionState('interrupted')
current.state = 'interrupted'
startup.mute()
const muted = current.wakes
call = false
sessionState('active')
assert.equal(current.gain, 0)
assert.equal(current.wakes, muted)
assert.equal(timers.size, 0)

// A browser may report the session state without delivering a final event.
current.state = 'running'
output.state = 'interrupted'
startup.wake()
output.state = 'active'
current.currentTime++
tick()
assert(!startup.waiting && startup.mixer && current.gain > 0)
// WebKit can keep reporting a running context during a phone call.
// Drop intervening cues even before the watchdog's first clock check.
for (const notify of [true, false]) {
  startup.mixer.resync = false
  if (notify) sessionState('interrupted')
  else output.state = 'interrupted'
  assert(!startup.mixer, 'No cue should enter a paused output')
  for (let i = 0; i < 4; i++) {
    tick()
    assert(!startup.mixer)
  }
  if (notify) sessionState('active')
  else { output.state = 'active'; tick() }
  assert(startup.mixer?.resync, 'Rejoin at the current stroke after a call')
  assert.equal(current.state, 'running')
  assert.equal(graphs.at(-1), current)
}
startup.resetOutput()
assert(!current.detached)
startup.mute()
startup.resetOutput()
assert(current.detached && !startup.mixer)
assert.equal(timers.size, 0)

// The visible window can lose the whole graph while another window
// has focus. Retry one failed open on the next return, never in a loop.
const blur = () => win.dispatchEvent(new Event('blur'))
const focus = () => win.dispatchEvent(new Event('focus'))
startup.wake()
const device = graphs.at(-1)
const started = attempts
blur()
device.state = 'closed'
device.onstatechange()
denied = true
focus()
assert(device.detached && startup.waiting && !startup.mixer)
assert.equal(attempts, started + 1)
focus()
tick()
assert.equal(attempts, started + 1)
blur()
denied = false
focus()
assert(startup.mixer && !startup.waiting && graphs.at(-1).gain > 0)
assert.equal(attempts, started + 2)
blur()
startup.mute()
graphs.at(-1).state = 'closed'
focus()
assert.equal(attempts, started + 2)
assert.equal(timers.size, 0)

// A call may end without a statechange event. Returning from the
// background can also leave no usable audio graph to check.
for (const lost of ['missing', 'closed']) {
  startup.resetOutput()
  if (lost === 'closed') {
    startup.wake()
    startup.mute()
    graphs.at(-1).state = 'closed'
  }
  sessionState('interrupted')
  const before = attempts
  startup.wake()
  tick()
  assert.equal(attempts, before)
  assert(startup.waiting && !startup.mixer)
  output.state = 'active'
  tick()
  assert.equal(attempts, before + 1, lost + ' graph should reopen when output is available')
  assert(!startup.waiting && startup.mixer && graphs.at(-1).gain > 0)
  startup.mute()
}

// An unavailable device should not turn the watchdog into a retry loop.
startup.resetOutput()
sessionState('interrupted')
startup.wake()
denied = true
const beforeRelease = attempts
output.state = 'active'
for (let i = 0; i < 8; i++) tick()
sessionState('active')
assert.equal(attempts, beforeRelease + 1)
assert(startup.waiting && !startup.mixer)
startup.mute()
assert.equal(timers.size, 0)
// iOS can leave its session "interrupted" until a page asks to play again.
// Waiting for the final event used to silence the game until a reload.
denied = false
for (const help of ['nothing', 'tap', 'speaker', 'mute and unmute']) {
  sessionState('active')
  startup.wake()
  graphs.at(-1).currentTime++
  tick()
  assert(startup.mixer && !startup.waiting)
  const opened = graphs.length
  call = true
  graphs.at(-1).state = 'interrupted'
  sessionState('interrupted')
  for (let i = 0; i < 8; i++) tick()
  assert(startup.waiting && !startup.mixer)
  call = false
  if (help === 'nothing') for (let i = 0; i < 8; i++) tick()
  if (help === 'tap') startup.retry()
  if (help === 'speaker') startup.retry(true)
  if (help === 'mute and unmute') {
    startup.mute()
    startup.resetOutput()
    startup.wake(true)
  }
  const graph = graphs.at(-1)
  assert.equal(graph.state, 'running', help)
  // After several refusals a tap on the speaker opens a new output at once.
  assert.equal(graphs.length, opened + Number(help === 'speaker' || help === 'mute and unmute'), help)
  // A moving clock outweighs a stale report.
  for (let i = 0; i < 2; i++) { graph.currentTime += .75; tick() }
  assert.equal(output.state, 'interrupted')
  assert(startup.mixer && !startup.waiting && graph.gain > 0, help)
  startup.mute()
}

// Stop the output with the page, and in the menus. A device left running
// drains the battery and is the one iOS later fails to restart.
const settle = () => { for (const run of [...waits]) { waits.delete(run); run() } }
sessionState('active')
startup.wake()
const last = graphs.at(-1)
last.currentTime++
tick()
const stops = last.resets
settle()
assert.equal(last.resets, stops, 'Never stop the output in play')
startup.mute()
assert.equal(last.resets, stops, 'Fade before stopping')
startup.wake()
settle()
assert.equal(last.resets, stops, 'A short pause must not restart the device')
startup.mute()
settle()
assert.equal(last.resets, stops + 1)
assert.equal(last.state, 'suspended')
startup.wake()
assert.equal(last.state, 'running')
// A loading screen has no scene to mute the mixer when the page is hidden.
visibility(true)
assert.equal(last.gain, 0)
settle()
assert.equal(last.state, 'suspended')
visibility(false)
assert(last.state === 'running' && last.gain > 0)
// A glance at another tab doesn't stop a healthy output.
const asked = last.wakes
visibility(true)
visibility(false)
assert.equal(last.wakes, asked)
assert(last.gain > 0)
// The page can sleep before that timer. "Running" is not proof on return.
const { now } = Date
visibility(true)
Date.now = () => now() + 60_000
visibility(false)
Date.now = now
assert.equal(last.wakes, asked + 1)
assert.equal(last.resets, stops + 3)
// An impatient player taps before the output has had time to answer.
call = true
visibility(true)
last.state = 'interrupted'
visibility(false)
for (const speaker of [false, true, true]) startup.retry(speaker)
tick()
startup.retry(true)
assert.equal(graphs.at(-1), last, 'Give an output two checks before replacing it')
call = false
startup.mute()
settle()
assert.equal(timers.size + waits.size, 0)
console.log('PASS · Visible switches, 12 background returns, failed opens, frozen clocks, interrupted and closed contexts, late callbacks, stale calls, parked devices and mute')
