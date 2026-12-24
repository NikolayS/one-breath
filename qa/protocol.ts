import assert from 'node:assert/strict'
import { Dive, rulesFor } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { strokePose } from '../src/diver.ts'
import { sites } from '../src/world.ts'

assert.equal(rulesFor().name, 'AIDA')
const clipped = new Dive({ code: 'DYN', target: 25, site: sites[4], perks: { clip: 1 } })
clipped.surface()
clipped.signal(0)
clipped.signal(1)
assert.equal(clipped.card, 'red')
assert.match(clipped.reason, /goggles were still on/)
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
// AIDA equipment uses two presses of the same physical control. CMAS
// still calls for just the hand signal, irrespective of the optics.
for (const code of ['CWT', 'DYN']) {
  const perks = { optic: 1, clip: 0x48e0e0 }
  const options = { code, site: sites[code === 'CWT' ? 1 : 4], target: code === 'CWT' ? 10 : 50, perks }
  for (const action of ['correct', 'skip', 'timeout', 'CMAS']) {
    const d = new Dive({ ...options, system: action === 'CMAS' ? 'CMAS' : 'AIDA' })
    d.surface()
    d.signal(0)
    if (action === 'CMAS') {
      assert(d.surfaceAccepted && d.clipAt == null && d.maskAt == null)
      continue
    }
    assert.equal(d.protocol, 0)
    assert(d.clipAt === 15 && d.maskAt == null)
    if (action === 'skip') d.signal(1)
    if (action === 'timeout') d.tick(15, false)
    if (action !== 'correct') {
      assert.equal(d.card, 'red')
      continue
    }
    d.tick(.03, false)
    for (const i of [0, 1, 2]) d.signal(i)
    assert(d.surfaceAccepted && d.maskAt < d.clipAt)
    const log = demo(code, options.site.id, options.target, perks, 'AIDA')
    const surface = { clip: d.clipAt, mask: d.maskAt, hand: d.signalAt, voice: d.deadline }
    for (const clip of [d.clipAt, undefined]) {
      const movie = timeline({ ...log, demo: false, surface: { ...surface, clip } })
      const copy = new Dive(options)
      const pose = t => {
        movie.sample(copy, movie.finish + t)
        return strokePose(copy, 0, t)
      }
      assert(pose(1.16).unclip > .9 && pose(1.16).remove === 0)
      assert(!pose(2.45).mask && pose(2.45).voice === 0)
      assert(pose(.01).unclip === 0 && pose(.01).mask)
      assert(pose(movie.end - movie.finish).voice > 1)
    }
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
