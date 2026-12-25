import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { strokeControl } from '../src/glide.ts'
import { Film, timeline } from '../src/film.ts'
import { strokePose } from '../src/diver.ts'
import { layerName } from '../src/layers.ts'
import { eliteProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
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
] as const) {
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
const disciplines = ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT', 'SKA', 'NLT']
// Reaching the prompt should leave enough game time to read it and
// respond. The charge is never granted by automatic equalization.
let responses = 0
for (const code of disciplines) for (const assist of [false, true]) {
  const site = sites[0]
  const target = range(code, site.limit)[1]
  for (const [hz, lungs, delay] of [[30, 5.4, 0], [90, 6.2, 1.25], [120, 7, 1.25]]) {
    const s = new Dive({ code, site, target, assist,
      training: { ...eliteProfile(code), lungs }, perks: loadout(fresh(), events[code], site).perks })
    const control = strokeControl(s)
    let prompt: number | undefined
    s.start()
    for (let i = 0; i < hz * 260 && !s.finished && s.phase !== 'plate'; i++) {
      if (s.fillDue) {
        prompt ??= s.t
        if (s.t - prompt >= delay) {
          assert(s.chargeFill())
          assert.equal(s.fillCue, null)
        }
      }
      if (!assist && s.ears > .71) s.equalize()
      if (control) control.tick(s, 1 / hz, s.phase === 'down')
      else s.tick(1 / hz, s.phase === 'down')
      if (s.eqLocked) break
    }
    assert(s.phase === 'plate' && s.fillTime >= prompt + delay && s.mouthfill > 0, code + ' ' + hz)
    responses++
  }
}
console.log('PASS ·', responses, 'maximum lines with immediate and delayed mouthfill inputs')
const novice = new Dive({ code: 'CWT', target: 40, site: sites[2], training: fresh().training, assist: true })
for (const site of sites) {
  for (const lungs of [5.4, 6.2, 7]) {
    const d = new Dive({ code: 'CWT', target: 40, site, training: { ...eliteProfile('CWT'), lungs } })
    assert(Math.abs(d.pressureAt(d.fillLockDepth) - d.eqLimit) < .00001)
  }
}
novice.start()
// The warning can now come first. Both have to be up at once, as before.
for (let i = 0; i < steps * 30 && !novice.finished && !(novice.lowDescentReserve && novice.fillDue); i++) novice.tick(dt, true)
assert(novice.lowDescentReserve && novice.fillDue && novice.energy > 30)
novice.turn()
assert(!novice.lowDescentReserve)
const waiting = dive('CWT', 40, true, 2)
const sequence = new Set<string>()
for (let i = 0; i < steps * 60 && !waiting.eqLocked; i++) {
  if (waiting.fillCue) sequence.add(waiting.fillCue)
  assert.equal(waiting.fillPercent, 0)
  waiting.tick(dt, true)
}
assert.deepEqual([...sequence], ['early', 'ready', 'closing'])
assert(waiting.eqLocked && !waiting.fillCue && !waiting.chargeFill())

// Use an experienced avatar and the live stroke controller so a beginner's
// reserve cannot hide an EQ bypass. Never send the mouthfill command.
let skipped = 0
for (const code of disciplines) for (const assist of [false, true]) {
  for (const [hz, lungs] of [[30, 5.4], [90, 6.2], [120, 7]] as const) {
    for (const outcome of ['return', 'sink', 'turn-before-lock']) {
      const s = new Dive({ code, site: sites[0], target: 90, assist,
        training: { ...eliteProfile(code), lungs }, perks: loadout(fresh(), events[code], sites[0]).perks,
        system: assist ? 'CMAS' : 'AIDA', mode: hz === 30 ? 'Training' : 'Competition' })
      const control = strokeControl(s)
      s.start()
      let turned, stop
      for (let i = 0; i < hz * 180 && !s.finished; i++) {
        if (s.phase === 'protocol') {
          s.signal(s.rules.handOnly ? 0 : s.protocol)
          continue
        }
        if (s.eqLocked) {
          stop ??= s.d
          assert(!s.canFill && !s.fillDue && !s.chargeFill() && !s.equalize() && s.v === 0 && s.d === stop)
        } else if (!assist && s.ears > .72) s.equalize()
        if (outcome === 'turn-before-lock' && s.phase === 'down' && s.d >= 28) s.turn()
        if (s.up) turned ??= s.best
        const swim = s.phase === 'down' || (s.up && outcome === 'return')
        if (control) control.tick(s, 1 / hz, swim)
        else s.tick(1 / hz, swim)
        assert.equal(s.fillTime, null, 'Automatic EQ must never charge mouthfill')
        assert(s.best < 35 && !s.tag && s.phase !== 'plate', code + ' bypassed mouthfill')
        if (turned != null) assert(s.d <= turned && s.best === turned)
      }
      assert(s.finished && !s.blackout && !s.events.includes('fill') && !s.events.includes('plate'))
      if (outcome !== 'turn-before-lock') assert(stop > 28 && s.fillStop === 'missed')
      if (outcome === 'return') assert(s.card === 'yellow' && s.reason.includes('No mouthfill'))
      else assert(s.intervention && s.card === 'red' && !s.coins && !s.points)
      skipped++
    }
  }
}
console.log('PASS ·', skipped, 'uncharged 90 m attempts with manual and automatic EQ, returns and backslides')
// Positive controls use the same target and stock equipment. Only an
// explicit charge lets the avatar pass the pressure stop and earn a tag.
for (const code of disciplines) for (const assist of [false, true]) {
  const s = new Dive({ code, site: sites[0], target: 90, assist, training: eliteProfile(code),
    perks: loadout(fresh(), events[code], sites[0]).perks })
  const control = strokeControl(s)
  s.start()
  for (let i = 0; i < steps * 300 && !s.finished; i++) {
    if (s.fillDue) assert(s.chargeFill())
    if (!assist && s.ears > .72) s.equalize()
    if (s.phase === 'plate') {
      assert(s.fillDepth > 0 && !s.fillEmpty && s.mouthfill < 1)
      s.turn()
    }
    if (s.phase === 'protocol') s.signal(s.protocol)
    const swim = s.up ? s.d > 6 || s.v > -.38 : s.d < 19 || s.v < .36
    if (control) control.tick(s, dt, swim)
    else s.tick(dt, swim)
  }
  assert.equal(s.events.filter(e => e === 'fill').length, 1)
  assert(s.tag && s.best === 90 && s.card === 'white', code)
}
console.log('PASS · 14 complete 90 m dives with one explicit charge')
// Cross a normal EQ limit inside the last integration step. Before the
// plate rechecked the new pressure, this touch went straight to Tag &
// turn on both shallow lines and deep ones with a nonempty mouthfill.
let contacts = 0
for (const hz of [30, 60, 90, 120, 144]) for (const code of disciplines)
  for (const target of [10, 90]) for (const useEq of [true, false]) {
    const d = dive(code, target)
    d.phase = 'down'
    d.t = 60
    d.d = d.best = target - .003
    d.v = 1.4
    if (d.deepEvent) {
      d.fillTime = 2
      d.fillPeak = Math.log(d.pressure)
      d.mouthfill = .5
    }
    d.equalized = Math.log(d.pressureAt(target - .001)) - d.eqWindow * (d.deepEvent ? 1.95 : 1)
    d.tick(1 / hz, true)
    assert(d.phase === 'down' && d.d === target && d.v === 0 && d.ears >= 1)
    assert(!d.eqLocked && !d.events.includes('plate'))
    if (useEq) {
      assert(d.equalize())
      d.tick(1 / hz, true)
      assert.equal(d.phase, 'plate')
    }
    d.turn()
    assert.equal(d.tag, useEq)
    contacts++
  }
console.log('PASS ·', contacts, 'final-step pressure crossings with and without an EQ')
let cases = 0
for (const code of disciplines) {
  for (const assist of [false, true]) {
    const d = dive(code, 60, assist)
    const film = new Film()
    let charge = Infinity
    for (let j = 0; j < 10000 && d.phase === 'down'; j++) {
      if (!assist && d.ears >= 0.72) d.equalize()
      if (assist ? d.fillDue : d.canFill) assert(d.chargeFill())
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
// Regression: a manual dive past 50 m used to accept EQ even with the
// charge at zero. Reproduce this through the real inputs and record the stop.
for (const hz of [30, 90, 120]) {
  const s = dive('CWT', 80, false, 0)
  const film = new Film()
  for (let step = 0; step < hz * 110 && !s.fillEmpty; step++) {
    if (s.canFill) s.chargeFill()
    if (s.ears >= .42) s.equalize()
    s.tick(1 / hz, true)
    film.take(s, s.cycle)
  }
  assert(s.d > 50 && s.d < 60 && s.eqLocked && s.mouthfill === 0)
  const before = [s.d, s.equalized, s.eqCount, s.lastEq, s.eqProgress]
  const stopTime = s.t
  s.events.length = 0
  // Neither repeated input nor automatic EQ can fall back to regular EQ.
  s.assist = hz === 120
  for (let i = 0; i < 3 * hz; i++) {
    assert.equal(s.chargeFill(), false)
    assert.equal(s.equalize(), false)
    s.tick(1 / hz, true)
    film.take(s, s.cycle)
    assert(s.ears >= 1 && s.mouthfill === 0 && s.v === 0)
    assert.deepEqual([s.d, s.equalized, s.eqCount, s.lastEq, s.eqProgress], before)
  }
  assert(!s.events.includes('eq') && s.stress > 2.9)
  const replay = timeline({ code: s.code, site: 0, target: s.target, film: film.frames })
  const copy = dive('CWT', s.target, false, 0)
  replay.sample(copy, stopTime + 1)
  assert(copy.fillEmpty && copy.eqLocked && copy.recordedLock && copy.fillPercent === 0)
  replay.sample(copy, s.fillTime + 1)
  assert(!copy.fillEmpty && !copy.recordedLock && copy.mouthfill > 0)
  if (hz === 30) s.turn()
  else for (let i = 0; i < 2 * hz && !s.up; i++) s.tick(1 / hz, true)
  assert(s.up && !s.tag && s.fillStop === 'empty' && !s.eqLocked)
  for (let i = 0; i < hz * 100 && !s.finished && s.phase !== 'protocol'; i++) s.tick(1 / hz, true)
  for (const signal of [0,1,2]) s.signal(signal)
  assert(s.card === 'yellow' && s.reason.includes('Mouthfill depleted'))
}
for (const manualTurn of [false, true]) {
  const s = dive('CWTB', 60)
  const film = new Film()
  for (let i = 0; i < 10000 && !s.eqLocked; i++) {
    if (s.ears > .71) s.equalize()
    s.tick(dt, true)
    film.take(s, s.cycle)
  }
  assert(s.eqLocked && s.eqProgress >= 2 && !s.fillEmpty)
  const stop = s.t
  for (let i = 0; i < steps; i++) {
    assert(!s.canFill && !s.fillDue && !s.chargeFill() && !s.equalize())
    s.tick(dt,true)
    film.take(s,s.cycle)
  }
  assert(s.fillTime == null && !s.mouthfill && s.stress >= .99)
  const replay = timeline({ code: s.code, site: 1, target: s.target, film: film.frames })
  const copy = dive('CWTB',60)
  replay.sample(copy,stop+.5)
  assert(copy.recordedLock && !copy.chargeFill())
  s.d -= 2
  assert(s.eqLocked && !s.chargeFill() && !s.equalize())
  if (manualTurn) s.turn()
  else for (let i = 0; i < 5 * steps && !s.up; i++) s.tick(dt, true)
  assert(s.up && s.fillStop === 'missed' && !s.tag)
}
for (const offset of [-.001, 0, .001]) {
  const s = dive('CWT', 60, false, 0)
  s.eqProgress = 2
  s.d = (s.eqLimit - 1) * 10 + offset
  assert.equal(s.chargeFill(), offset < 0)
}
// A near-empty charge cannot pay a full EQ, regenerate on a reversal,
// or sneak onto the plate in the final movement step.
for (const failAtTap of [true, false]) {
  const s = dive('VWT', 55)
  s.t = 35
  s.d = 15
  s.eqProgress = 2
  assert(s.chargeFill())
  s.d = s.target - .001
  s.fillPeak = s.equalized = Math.log(s.pressure)
  s.v = 1.6
  s.mouthfill = failAtTap ? .02 : .0000001
  if (failAtTap) assert(!s.equalize())
  s.tick(dt, false)
  assert(s.fillEmpty && s.eqLocked && !s.eqCount && !s.tag)
  s.d -= 2
  s.tick(dt, false)
  assert(s.fillEmpty && !s.equalize())
}
for (const code of disciplines) {
  for (const assist of [false, true]) {
    const target = range(code, sites[0].limit)[1]
    const s = dive(code, target, assist, 0)
    for (let i = 0; i < 250 * steps && s.phase === 'down'; i++) {
      if (s.fillDue) assert(s.chargeFill())
      if (!assist && s.ears > .7) s.equalize()
      s.tick(dt, true)
    }
    assert(s.phase === 'plate' && s.fillTime > 0 && s.mouthfill > 0, code + ' ' + target + ' m')
  }
}
console.log('PASS · Empty and skipped charges, forced turns, final step, replay and 14 maximum-depth descents')
const d = dive('CWT', 40, false, 2)
assert.equal(d.site.limit, 40)
assert.equal(layerName(d.site, 26), 'Fresh water')
assert.equal(layerName(d.site, 30.4), 'H₂S cloud')
assert.equal(layerName(d.site, 32), 'Halocline')
assert.equal(layerName(d.site, 34), 'Salt water')
// El Pit has a published halocline at about 14 to 16 m.
assert.equal(layerName(sites[35], 13.7), 'Fresh water')
assert.equal(layerName(sites[35], 15), 'Halocline')
assert.equal(layerName(sites[35], 16.3), 'Salt water')
d.d = 24
assert(Math.abs(d.pressure - (1 + 0.097 * 24)) < 0.001)
d.d = 37
assert(Math.abs(d.pressure - (1 + 0.097 * 31.5 + 0.1 * 5.5)) < 0.001)
for (const [depth, temp, inside] of [[0, 25, false], [29.5, 24.1, true], [31.5, 24.85, true], [40, 25.6, false]] as const) {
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
d.t = 20 // sample an actual turn after the entry animation
d.turn()
assert.equal(d.phase, 'up')
d.d -= 1 // allow room for a passive backslide before reaching the turn again
d.v = 0
d.motion(dt, 0)
assert(d.up && d.v > 0, 'Turning below neutral must not trigger an automatic float')
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'NLT', 'SKA', 'VWT']) {
  for (const hz of [30, 60, 90, 120]) for (const release of [10, 15]) {
    const run = dive(code, 40, true, 2)
    const strokes = strokeControl(run)
    let at10, at2, coasting = false
    for (let step = 0; step < hz * 140 && run.phase !== 'protocol' && !run.finished; step++) {
      if (run.fillDue) assert(run.chargeFill())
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
// Blue Corner used to drive the avatar all the way back to the stopper
// after release at the first rounded positive reading on the HUD.
for (const code of ['CWT','CWTB','CNF','FIM']) {
  for (const hz of [30, 90, 120]) {
    const site = sites[46], profile = fresh()
    profile.tune = {saltKg: 1}
    const run = new Dive({code, site, training: eliteProfile(code), assist: true,
      target: 55, perks: loadout(profile, events[code], site).perks})
    const control = strokeControl(run)
    run.start()
    let release = null
    for (let frame = 0; frame < hz * 210 && !run.finished && run.phase !== 'protocol'; frame++) {
      if (run.fillDue) assert(run.chargeFill())
      if (run.phase === 'plate') run.turn()
      if (frame % (hz / 10) === 0 && run.finalGlide && Math.round(run.buoyancy * 10) > 0 && run.v < -.45)
        release ??= run.d
      control.tick(run, 1 / hz, release == null)
      if (release && run.up) assert(run.v < 0, code + ' reversed on the way up from ' + release.toFixed(2))
    }
    assert(release > 30 && run.phase === 'protocol' && run.tag)
  }
}
console.log('PASS · 12 unpowered returns after the first Blue Corner glide prompt')
// A horizontal current cannot create vertical propulsion. The same
// unpowered motion on either side of a turn must produce the same drag.
for (const speed of [-1, -.2, 0, .2, 1]) {
  const flowTrial = (current, phase) => {
    const s = new Dive({code:'CWT', site: {...sites[46],current}, target:55})
    s.phase = phase
    s.v = speed
    s.d = 15
    s.t = 20
    s.equalized = Math.log(s.pressure)
    s.motion(dt, 0)
    return s.v
  }
  const a = flowTrial(.18, 'up'), b = flowTrial(.18, 'down')
  assert(Math.abs(a - b) < 1e-10)
  if (speed === 0) assert(Math.abs(a) < 1e-10)
  else assert(Math.abs(a) < Math.abs(flowTrial(0,'up')) && speed * a > 0)
}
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
