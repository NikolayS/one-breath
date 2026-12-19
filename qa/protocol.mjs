import assert from 'node:assert/strict'
import { Dive, rulesFor } from '../docs/engine.js'
import { demo, timeline } from '../docs/film.js'
import { strokePose } from '../docs/diver.js'
import { sites } from '../docs/world.js'

assert.equal(rulesFor().name, 'AIDA')
for (const system of ['CMAS', 'AIDA']) {
  const hand = system === 'CMAS',
    seconds = hand ? 20 : 15
  const options = { code: 'CWT', target: 10, site: sites[24], system }
  for (const rate of [24, 60, 90, 120]) {
    const d = new Dive(options)
    d.start()
    for (let i = 0; i < 20 * rate && d.phase !== 'protocol'; i++) d.tick(1 / rate, false)
    assert.equal(d.phase, 'protocol', 'Missed start must float back to the surface')
    assert(d.best > 1 && d.best < 10)
    d.tick(seconds - 0.1, false)
    if (hand) {
      d.signal(1)
      assert.equal(d.protocol, 0)
    }
    d.signal(0)
    if (!hand) {
      d.signal(1)
      d.signal(2)
    }
    assert(d.surfaceAccepted)
    assert.equal(d.card, 'yellow')
    assert.equal(d.maskAt == null, hand)
    const late = new Dive(options)
    late.surface()
    for (let i = 0; i < seconds * rate; i++) late.tick(1 / rate, false)
    assert.equal(late.card, 'red')
    assert.equal(late.deadline, 0)
  }
  const movie = timeline(demo('CWT', 1, 20, {}, system))
  const d = new Dive({ ...options, system: undefined })
  for (const t of [movie.end, movie.start, movie.end]) {
    movie.sample(d, t)
    const pose = strokePose(d, d.filmPhase, t)
    assert.equal(d.rules.name, system)
    assert.equal(pose.mask, t === movie.start || hand)
    assert.equal(pose.signal, t === movie.start ? 0 : 1)
    assert.equal(pose.voice > 0, !hand && t === movie.end)
  }
}
// A fast sequence of inputs must still leave the mouth shut on the
// bilabial in the clip. Seek out of order to catch stale expression state.
const voiceTest = new Dive({ code: 'CWT', target: 10, site: sites[2] })
voiceTest.surface()
for (const i of [0, 1, 2]) voiceTest.signal(i)
const faceAt = (second) => {
  voiceTest.presentation = 0.18 + 0.9 + 0.51 + second
  return strokePose(voiceTest, 0, second)
}
assert(faceAt(0.09).mouth > 0.5)
assert(faceAt(0.56).rounded < -0.52)
assert(faceAt(0.19).mouth < 0.035)
assert(faceAt(0.28).rounded > 0.96)
assert(faceAt(0.92).mouth < 0.001)
console.log('AIDA & CMAS · missed starts, last moment signals, deadlines, speech and reverse replay passed')
