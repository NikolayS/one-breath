import assert from 'node:assert/strict'
import { timeline, demo } from '../docs/film.js'
import { waterline, signals } from '../docs/surface.js'
import { strokePose } from '../docs/diver.js'
import { Dive, events } from '../docs/engine.js'
import { FrameBudget, FrameWindow } from '../docs/performance.js'
import { sites } from '../docs/world.js'
import { readFileSync } from 'node:fs'

import { shoreViews } from '../docs/horizon.js'
const rows = new Set()
for (const site of sites) {
  const views = shoreViews(site.id)
  assert.notEqual(views[0].path, views[1].path)
  for (const { path, strip, horizon, pad } of views) {
    const bytes = readFileSync(new URL('../docs/' + path, import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert(bytes.length > 40000)
    const rowsHigh = path.endsWith('/la-jolla-coast.webp') ? 2 : /la-jolla|sinai/.test(path) ? 315*4/887 : 1
    assert(strip >= 0 && strip <= 3 && strip + horizon*rowsHigh < 4)
    if (rowsHigh === 1) assert(Number.isInteger(strip))
    assert(horizon > 0.5 && horizon < 0.93 && pad >= 0.01 && pad < 0.2)
    rows.add(path + '/' + strip)
  }
}
assert.equal(rows.size, 123)
let frames = 0
for (const [code, e] of Object.entries(events)) {
  const site = e.pool ? 4 : 0
  const target = e.pool ? (e.speedEvent ? 50 * e.speedEvent : 90) : 25
  const log = demo(code, site, target, {})
  const d = new Dive({ code, site: sites[site], target })
  const movie = timeline(log)
  if (!movie.hasSurface) {
    assert.equal(movie.end, movie.finish)
    continue
  }
  assert.equal(movie.sample(d, -1.38), 'Final breath')
  assert.equal(d.t, 0)
  assert.equal(waterline(d).air, 1)
  assert.equal(movie.sample(d, movie.finish), 'Surface protocol')
  assert.equal(waterline(d).air, 1)
  assert.equal(movie.sample(d, movie.end), '“I’m OK”')
  assert.equal(d.protocol, 3)
  const snapshot = (t) => {
    const title = movie.sample(d, t)
    const pose = strokePose(d, d.filmPhase, t)
    return { pose, title, phase: d.phase, signals: d.protocol, count: d.count, at: d.t }
  }
  // Scrubbing backwards must never leave a signal or a removed mask behind.
  const times = [
    movie.start,
    -0.18,
    0,
    1,
    2,
    movie.finish * 0.6,
    movie.finish - 0.3,
    movie.finish,
    movie.finish + 1.1,
    movie.finish + 3.4,
    movie.end,
  ]
  const poses = times.map(snapshot)
  if (movie.hasSurface) {
    movie.sample(d, movie.finish - 0.00001)
    assert.notEqual(d.phase, 'protocol', 'Premature first-person camera handoff')
    movie.sample(d, movie.finish)
    assert.equal(d.phase, 'protocol')
  }
  for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(snapshot(times[i]), poses[i])
  for (let t = movie.start, prev = 1; t < movie.end; t += 1 / 60) {
    movie.sample(d, t)
    const h = waterline(d)
    assert(Number.isFinite(h.air) && Math.abs(h.air - prev) < 0.08, code + ' camera jump at ' + t)
    if (d.recover || d.phase === 'protocol' || t < 0) assert.equal(h.air, 1)
    if (d.phase === 'wall' && !d.sprint) assert.equal(h.air, 0)
    prev = h.air
    frames++
  }
  const archive = { ...log, demo: false, mode: 'Competition' }
  const old = timeline(archive)
  old.sample(d, old.end)
  assert.equal(d.protocol, 0)
  assert.equal(old.start, -5)
  const fast = timeline({ ...archive, surface: { mask: 14.96, hand: 14.96, voice: 14.96 } })
  assert(fast.end > fast.finish + 2)
  fast.sample(d, fast.end)
  assert.equal(d.protocol, 3)
  assert(strokePose(d, 0, 0).voice > 1)
  const missed = timeline({ ...archive, surface: { mask: 13, hand: null, voice: null, end: 0 } })
  assert.equal(missed.sample(d, missed.end), 'Mask off')
  assert.equal(d.protocol, 1)
  assert.equal(missed.end, missed.finish + 15)
}
assert(!Number.isFinite(signals(null, null, null).sign))
for (const system of ['AIDA', 'CMAS']) {
  const movie = timeline(demo('CWT', 31, 10, {}, system))
  const d = new Dive({ code: 'CWT', site: sites[31], target: 10, system })
  const cues = []
  const track = { cue: (id) => cues.push(id), confirm: () => cues.push('voice') }
  for (let from = movie.start; from < movie.end; from += 1 / 30) {
    const to = from + 1 / 30
    movie.sample(d, to)
    movie.effects(track, from, to)
  }
  for (const id of ['top', 'plate', 'tag', 'surface']) assert.equal(cues.filter((c) => c === id).length, 1, id)
  assert.equal(cues.filter((c) => c === 'voice').length, system === 'AIDA' ? 1 : 0)
  assert(cues.includes('eq') && cues.includes('tick'))
  cues.length = 0
  movie.sample(d, movie.finish + 0.2)
  movie.effects(track, movie.finish + 0.18, movie.finish + 0.2)
  assert.deepEqual(cues, [], 'Seek repeated a previous effect')
}
const lengths = timeline(demo('DYN', 4, 100, {}))
const walls = []
lengths.effects({ cue: id => walls.push(id) }, 0, lengths.finish)
assert.deepEqual(walls, ['tag', 'turn', 'surface'])
console.log('PASS · Replay sounds, plate and wall arrivals, AIDA voice, CMAS hand signal and quiet seeks')
for (const fps of [15, 23.976, 30, 60, 90, 120, 144]) {
  const w = new FrameWindow()
  for (let i = 0; i < Math.ceil(fps * 12); i++) {
    const r = w.add(1024 + (i * 1000) / fps)
    if (r) assert(Math.abs(fps - r.fps) < 1e-6)
  }
  assert.equal(w.add(22000), null)
  assert.equal(w.add(22000), null)
}
const auto = new FrameBudget(null, { quality: 'Auto' })
const balanced = new FrameBudget(null, { quality: 'Balanced' })
let ms = 0
const run = (hz, seconds) => {
  for (let i = 0; i < hz * seconds; i++) {
    ms += 1000 / hz
    auto.sample(ms)
    balanced.sample(ms)
  }
}
run(60, 3)
assert.equal(auto.scale, 1)
run(46, 4)
assert(auto.scale < 1)
run(20, 20)
assert.equal(auto.scale, 0.6)
run(48, 5)
assert.equal(auto.scale, 0.6)
run(60, 90)
assert.equal(auto.scale, 1)
assert.equal(balanced.scale, 1)
console.log(
  'Playback and timing checks passed across',
  frames,
  'frames and',
  sites.length,
  'venues with',
  rows.size,
  'views',
)
