import assert from 'node:assert/strict'
import { timeline, demo } from '../src/film.ts'
import { legTimes, legStart, previousDive, paceAt, sameSetup, splitCard } from '../src/pace.ts'
import { waterline, signals } from '../src/surface.ts'
import { strokePose } from '../src/diver.ts'
import { Dive, events } from '../src/engine.ts'
import { FrameBudget, FrameWindow } from '../src/performance.ts'
import { sites } from '../src/world.ts'
import { islets } from '../src/islets.ts'
import { readFileSync } from 'node:fs'

import { shoreViews } from '../src/horizon.ts'
import { speedCurve } from '../src/speed-curve.ts'

const reversing = speedCurve([[0, 0, 100], [2000, 0, -100]], -1, 3)
assert.equal(reversing.peak, 1)
assert.equal(reversing.path, 'M250.00 0.0 500.00 100.0 750.00 0.0')
assert.equal(reversing.speedAt(1), 0)
assert.equal(reversing.speedAt(1.5), .5)
assert.equal(reversing.speedAt(-.1), undefined)
assert.equal(reversing.speedAt(2.2), undefined)
const lane = speedCurve([[0, 0, 252], [2000, 0, 82], [6000, 0, 95],
  [9900, 0, 101], [15000, 0, 131], [21000, 0, 90]], -3, 22)
const lens = lane.windowAt(8)
assert.deepEqual([lens.from, lens.to], [3, 13])
assert.equal(lens.top, lane.speedAt(13))
assert.equal(lane.windowAt(0).from, -3)
assert.equal(lane.windowAt(21).to, 22)
assert.equal(lane.windowAt(21).top, 1.31)
assert.equal(lane.peak, 2.52)
assert.equal(speedCurve([[0, 0, 0], [1000, 0, 0]], 0, 1), undefined)
assert.equal(speedCurve([[1000, 0, 1], [500, 0, 1]], 0, 1), undefined)
assert.equal(speedCurve([[0, 0, 1], [500, 0]], 0, 1), undefined)
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM', 'DNF', 'DYN']) {
  const site = events[code].pool ? 4 : 2, target = site === 4 ? 100 : 25
  const log = demo(code, site, target)
  const { start, end, finish, sample } = timeline(log)
  const diver = new Dive({ code, site: sites[site], target })
  const curve = speedCurve(log.film, start, end)
  assert.equal(curve.x(start), 0)
  assert.equal(curve.x(end), 1000)
  for (let at = finish - .01; at >= 0; at -= .13) {
    sample(diver, at)
    assert(Math.abs(curve.speedAt(at) - Math.abs(diver.v)) < .0001)
  }
}

const sum = values => values.reduce((a,b) => a + b, 0)
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT']) {
  const log = { ...demo(code, 9, 20, {}, 'AIDA'), card: 'white', assist: false }
  const legs = legTimes(log), end = log.film.at(-1)
  assert.equal(sum(legs.ms), end[0])
  assert.equal(sum(legs.spent), 1000 - end[3])
  assert(legs.ms.every(t => t > 0) && legs.spent.every(p => p >= 0))
  assert.equal(legStart(legs, 0), 0)
  assert.equal(legStart(legs, 1), legs.ms[0] / 1000 - 1.5)
  assert.equal(legStart(legs, 2), (legs.ms[0] + legs.ms[1]) / 1000 - .35)
  for (const f of log.film) {
    const sample = paceAt(log, f[0] / 1000)
    assert(Math.abs(sample.depth - f[1] / 100) < .001)
  }
  assert.equal(paceAt(log, .5).label, 'Last ↓')
  assert.equal(paceAt(log, (legs.ms[0] + 100) / 1000).label, 'Plate')
  assert.equal(paceAt(log, (end[0] - 100) / 1000).label, 'Last ↑')
  assert.deepEqual(paceAt(log, end[0] / 1000 + 1), {depth: 0, label: 'Surfaced'})
  const trimmed = { ...log, film: undefined, legs }
  assert.deepEqual(legTimes(trimmed), legs)
  assert.equal(legTimes({ ...log, code: 'DYN' }), null)
  assert.equal(legTimes({ ...log, film: log.film.filter(f => f[6] !== 1) }), null)
  assert.equal(legTimes({ ...log, film: log.film.slice(0,-1) }), null)
  for (const mismatch of [{site:3}, {code:'STA'}, {system:'CMAS'}, {assist:true}, {target:30}, {card:'yellow'}])
    assert.equal(previousDive([{ ...log, ...mismatch }], log), null)
  assert.equal(previousDive([log, trimmed], log, 0), trimmed)
  assert.equal(previousDive([trimmed, log], log, -1, true), log)
  assert.doesNotMatch(splitCard([log, trimmed], trimmed, ''), /legReplay|last white card/)
  const markup = splitCard([log, trimmed], log, '')
  assert.match(markup, /last white card/)
  assert.equal(markup.match(/legReplay/g).length, 3)
}
// Separate pace comparisons by return technique, including an older
// bifin recording without a blade selector or a stored split summary.
{
  const old = { ...demo('VWT', 1, 30, {}, 'AIDA'), mode: 'Training', card: 'white' }
  const pair = { ...old, kit: { vwtMono: 0 } }
  const mono = { ...old, ...demo('VWT', 1, 30, { vwtMono: 1 }, 'AIDA') }
  const up = legTimes(mono), down = legTimes(pair)
  assert.deepEqual(up.ms.slice(0, 2), down.ms.slice(0, 2))
  assert(up.ms[2] < down.ms[2])
  assert(sameSetup(old, pair) && !sameSetup(mono, pair))
  assert.equal(previousDive([mono], pair), null)
  assert.equal(previousDive([old, pair], mono, -1, true), null)
  assert.equal(previousDive([mono, old], pair), old)
  assert.equal(previousDive([pair, mono], mono, -1, true), mono)
  const legacy = splitCard([pair, mono, old], pair, '')
  assert.match(legacy, /VWT · Bifins.*Sled.*At plate.*Ascent.*last white card/)
  const result = splitCard([mono, old], mono, '')
  assert.match(result, /VWT · Monofin.*legReplay\.0-2/)
  assert.doesNotMatch(result, /last white card/)
  assert.equal(legTimes(demo('VWT', 1, 30, mono.kit, 'AIDA', undefined, 0, 0, 12)), null)
  for (const code of ['NLT', 'SKA']) assert.equal(legTimes({ ...old, code }), null)
}
// Older saves could have a turn rounded to the nearest 10 ms and the
// first ascent sample delayed by several hundred ms on slow displays.
const legacyTurn = {code:'CWT', film:[
  [12644,1500,0,815,0,0,1,0,0,0,0],
  [13000,1480,0,810,0,0,2,0,0,1264,1],
  [28000,0,0,612,0,0,6,0,0,1264,1],
]}
assert.deepEqual(legTimes(legacyTurn), { ms: [12644,0,15356], spent:[185,0,203] })
assert.match(splitCard([legacyTurn], legacyTurn, ''), /At plate.*&lt;0\.1 s/)
assert.equal(paceAt(legacyTurn, 12.744).label, 'Last ↑')
console.log('PASS · Depth splits, training pace, phase replays and legacy turn timing')
const rows = new Set()
for (const site of sites) {
  const views = shoreViews(site.id)
  if (islets[site.id]) {
    // Painted by the program: no strip to load, and land in both pictures.
    assert.equal(views.length, 0, site.name + ' still names a photograph')
    const { width, height, colour } = islets[site.id].picture(true)
    for (const [side, from, to] of [['front', 0, .6], ['back', .6, 1]] as const) {
      let land = 0
      for (let i = Math.round(from*height)*width; i < Math.round(to*height)*width; i++) if (colour[4*i+3] === 255) land++
      const share = land/(width*height*(to-from))
      assert(share > .1 && share < .9, site.name + ' ' + side + ' picture ' + share)
      rows.add('painted/' + site.id + '/' + side)
    }
    continue
  }
  assert.notEqual(views[0].path, views[1].path)
  for (const { path, strip, horizon, pad } of views) {
    const bytes = readFileSync(new URL('../docs/' + path, import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    assert(bytes.length > 40000)
    const rowsHigh = /\/(la-jolla-cove|kellogg-park|casino-point)\.webp$/.test(path) ? 4 : /\/(la-jolla-coast|avalon-bay)\.webp$/.test(path) ? 2 :
      /la-jolla|sinai/.test(path) ? 315*4/887 : 1
    assert(strip >= 0 && strip <= 3 && strip + horizon*rowsHigh < 4)
    if (rowsHigh === 1) assert(Number.isInteger(strip))
    assert(horizon > 0.5 && horizon < 0.93 && pad >= 0.01 && pad < 0.2)
    rows.add(path + '/' + strip)
  }
}
// Molokini gave up one strip of its own. Two islets bring four pictures.
assert.equal(rows.size, 126)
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
  if (d.sprint) {
    const lift = waterline(d).air
    assert(lift > .74 && lift < .78, code + ' should meet the pad underwater')
    movie.sample(d, movie.finish + .4)
  }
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
    assert.notEqual(d.phase, 'protocol', 'Surface protocol began before the recorded crossing')
    movie.sample(d, movie.finish)
    assert.equal(d.phase, 'protocol')
  }
  for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(snapshot(times[i]), poses[i])
  for (let t = movie.start, prev = 1; t < movie.end; t += 1 / 60) {
    movie.sample(d, t)
    const h = waterline(d)
    assert(Number.isFinite(h.air) && Math.abs(h.air - prev) < 0.08, code + ' camera jump at ' + t)
    if (d.recover || d.phase === 'protocol' || t < 0) {
      const since = d.recover ? d.wallTime : d.surfaceTime
      if (d.sprint && t >= 0 && since < .4) {
        assert(h.air > .74 && h.air <= 1)
        if (since < .04) assert(h.air < .85, code + ' jumped straight onto the rim')
      } else assert.equal(h.air, 1)
    }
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
  assert.equal(missed.sample(d, missed.end), e.pool ? 'Face clear' : 'Mask off')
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
const frozen = new FrameBudget(null, { quality: 'Auto' })
frozen.tag = { textContent: '60 FPS' } as HTMLSpanElement
frozen.suspend()
frozen.measuring = false
for (let i = 0; i < 30; i++) frozen.sample(200 * i)
assert.equal(frozen.tag.textContent, '')
assert.equal(frozen.scale, 1)
assert.equal(frozen.clock.last, null)
frozen.measuring = true
for (let i = 0; i <= 60; i++) frozen.sample(6000 + i * 1000 / 60)
assert.equal(frozen.tag.textContent, '60 FPS')
console.log(
  'Playback and timing checks passed across',
  frames,
  'frames and',
  sites.length,
  'venues with',
  rows.size,
  'views',
)
