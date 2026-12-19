import assert from 'node:assert/strict'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { strokeControl } from '../docs/glide.js'
import { Film, timeline, demo } from '../docs/film.js'
import { strokePose } from '../docs/diver.js'
import { layerName } from '../docs/layers.js'
const steps = 90,
  dt = 1 / steps
function dive(code = 'CWT', target = 50, assist = false, site = 1) {
  const d = new Dive({ code, target, assist, site: sites[site] })
  assert.equal(d.chargeFill(), false)
  d.start()
  while (d.phase === 'count') d.tick(dt, false)
  return d
}
for (const [code, target] of [
  ['STA', 120],
  ['DYN', 100],
  ['CNF', 30],
  ['CWT', 10],
]) {
  const d = dive(code, target)
  d.eqProgress = 2
  assert.equal(d.deepEvent, false)
  assert.equal(d.canFill, false)
}
const manual = dive()
for (let i = 0; i < 5; i++) {
  manual.t += 1
  manual.equalize()
}
assert.equal(manual.canFill, false, 'Empty taps must not unlock the charge')
let cases = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT', 'SKA', 'NLT']) {
  for (const assist of [false, true]) {
    const d = dive(code, 60, assist)
    const film = new Film()
    let charge = Infinity
    for (let j = 0; j < 10000 && d.phase === 'down'; j++) {
      if (!assist && d.ears >= 0.72) d.equalize()
      if (!assist && d.canFill) assert(d.chargeFill())
      d.tick(dt, true)
      if (d.fillTime != null) {
        assert(d.mouthfill <= charge)
        assert(!d.chargeFill())
        charge = d.mouthfill
      }
      film.take(d, d.cycle)
    }
    assert.equal(d.phase, 'plate')
    assert(d.fillTime > 0 && charge < 0.41 && d.stress === 0)
    const replay = timeline({ code, site: 1, target: 60, film: film.frames })
    const copy = dive(code, 60)
    replay.sample(copy, d.fillTime + 0.7)
    assert(strokePose(copy, copy.cycle, copy.t).cheek > 0.7)
    replay.sample(copy, d.fillTime - 1)
    assert.equal(copy.fillTime, null)
    assert.equal(copy.mouthfill, 0)
    d.turn()
    assert(!d.canFill)
    cases++
  }
}
const d = dive('CWT', 40, false, 2)
assert.equal(d.site.limit, 40)
assert.equal(layerName(d.site, 26), 'Fresh water')
assert.equal(layerName(d.site, 30.4), 'H₂S cloud')
assert.equal(layerName(d.site, 32), 'Halocline')
assert.equal(layerName(d.site, 34), 'Salt water')
assert.equal(layerName(sites[35], 13), 'Halocline')
d.d = 24
assert(Math.abs(d.pressure - (1 + 0.097 * 24)) < 0.001)
d.d = 37
assert(Math.abs(d.pressure - (1 + 0.097 * 31.5 + 0.1 * 5.5)) < 0.001)
for (const [depth, temp, inside] of [[0, 25, false], [29.5, 24.1, true], [31.5, 24.85, true], [40, 25.6, false]]) {
  d.d = depth
  assert.equal(d.inThermocline, inside)
  assert(Math.abs(d.temperature - temp) < 0.001)
}
d.d = 29.5
const freshLift = d.buoyancy
d.d = 33.5
assert(d.buoyancy > freshLift + 10 && d.buoyancy < 0)
d.d = 15
assert(Math.abs(d.buoyancy) < 0.01)
d.d = 5
assert(d.buoyancy > 20)
d.d = 20
assert(d.buoyancy < 0)
d.turn()
d.v = 0
d.motion(dt, 0)
assert(d.v > 0, 'Turning below neutral must not trigger an automatic float')
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'NLT', 'SKA', 'VWT']) {
  for (const hz of [30, 60, 90, 120]) for (const release of [10, 15]) {
    const run = dive(code, 40, true, 2)
    const strokes = strokeControl(run)
    let at10, at2, coasting = false
    for (let step = 0; step < hz * 140 && run.phase !== 'protocol' && !run.finished; step++) {
      if (run.phase === 'plate') run.turn()
      if (run.up && run.d <= release) coasting = true
      if (coasting) {
        assert(run.v < -0.35, code + ' stalled on release')
        if (run.d <= 10) at10 ??= -run.v
        if (run.d <= 2) at2 ??= -run.v
      }
      if (strokes) strokes.tick(run, 1 / hz, !coasting)
      else run.tick(1 / hz, !coasting)
    }
    assert.equal(run.phase, 'protocol', code)
    assert(coasting && at2 > 1 && at10 > 0)
    if (release === 15 && !run.sled) assert(at2 > at10 + 0.25, 'Missing late acceleration')
  }
}
const heavy = new Dive({ code: 'CWT', site: sites[2], target: 40, perks: { trim: 1, neoprene: -1 } })
heavy.phase = 'up'
heavy.d = 15
assert(heavy.buoyancy < -5)
heavy.d = 39.999
heavy.v = 0.5
heavy.motion(dt, 0)
assert.equal(heavy.d, 40)
assert.equal(heavy.v, 0)
const light = new Dive({ code: 'CWT', site: sites[2], target: 40, perks: { trim: -1 } })
light.phase = 'up'
light.d = 38
assert(light.buoyancy > 0 && !light.finalGlide)
light.d = 26
assert(light.buoyancy < 0 && !light.finalGlide)
light.d = 14
assert(light.finalGlide)
console.log('PASS · 56 passive finishes from 40 m, inverse thermocline and trim limits')
const attempt = dive('CWT', 10, true)
for (let j = 0; j < 60000 && !attempt.finished; j++) attempt.tick(dt, true)
assert(attempt.blackout && attempt.card === 'red' && !attempt.coins && !attempt.points)
assert.equal(attempt.failurePhase, 'plate')
const miss = dive('CWT', 10, true)
miss.surface()
for (let j = 0; j < 1600; j++) miss.tick(dt, false)
assert(miss.card === 'red' && !miss.blackout)
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM', 'DYN']) {
  const s = new Dive({ code, target: 25, site: sites[code === 'DYN' ? 4 : 9], assist: true })
  const strokes = strokeControl(s)
  s.start()
  strokes.press(s)
  while (s.phase === 'count') strokes.tick(s, dt, false)
  assert(strokes.until > 0)
  for (let i = 0; i < 270; i++) strokes.tick(s, dt, false)
  assert(s.cycle > 0 && !strokes.queued)
}
console.log(
  'PASS · ' + cases + ' deep events, pressure layers, depletion, missed signal, first stroke and replay',
)
