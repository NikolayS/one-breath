import assert from 'node:assert/strict'
import { watchPlay } from '../docs/play-focus.js'

const win = new EventTarget()
const doc = (win.document = new EventTarget())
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
swim.paused = true
visibility(true)
visibility(false)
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
assert.deepEqual(race.changes, [[true, false]], 'Timed event must wait for Resume')
race.leave()
console.log('PASS · Visible swims, hidden tabs, manual pauses, navigation and timed dive protection')
