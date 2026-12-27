// bun qa/even-clock.ts
// The live dive advances in steps of 1/90 s, whatever the display does.
// Every picture must show its own instant, so that lens, body, hands and
// feet move evenly, and drawing must not change the dive by a single bit.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { EvenClock, tick } from '../src/even-clock.ts'
import { strokeControl } from '../src/glide.ts'
import { sites } from '../src/world.ts'

type Take = {
  code: string, site: number, target: number, hz: number, view?: number
  // Turn before the plate, wear a nose clip, or sink below this depth with a few kicks.
  early?: number, clip?: boolean, sink?: number
}
const clock = new EvenClock()
const everything = (d: Dive) => JSON.stringify(d, (_, value) => value === undefined ? null : value)

// The app's loop with the same keys for two swimmers. Only the first is drawn.
function play({ code, site, target, hz, early, clip, sink = Infinity }: Take, even: boolean, picture: (d: Dive, fresh: boolean) => void) {
  const [d, control] = [0, 1].map(() => {
    const swimmer = new Dive({ code, site: sites[site], target, assist: true, perks: clip ? { clip: 1 } : {} })
    swimmer.strokes = strokeControl(swimmer)
    swimmer.start()
    return swimmer
  })
  const both = (act: (swimmer: Dive) => void) => [d, control].forEach(act)
  let left = 0, waited = 0, judged = 0, before = control.cycle, plant = control.plantDepth, was = '', laps = 0
  let seen = -1, deadline = Infinity, starts = 0, odd = 0, skips = 0, pictures = 0
  for (let i = 1; i < 200 * hz; i++) {
    const sinking = d.phase === 'down' && d.d > sink
    const held = sinking ? i / hz % 2.4 < .12 : i / hz % .9 > .2
    if (d.phase === 'plate' || d.phase === 'wall') waited += 1 / hz
    if (d.phase === 'protocol') judged++
    // Keys arrive between two pictures.
    if (!sinking && i % Math.round(hz * .9) === Math.round(hz * .21)) both((swimmer) => swimmer.strokes?.press(swimmer))
    if (waited > .73 || (early && d.phase === 'down' && d.d > early && d.turnAt < 0)) both((swimmer) => swimmer.turn())
    if (d.fillDue) both((swimmer) => swimmer.chargeFill())
    if (d.check > 1) both((swimmer) => swimmer.equalize())
    if (judged && judged % Math.round(hz * .93) === 0) both((swimmer) => swimmer.signal(swimmer.protocol))
    if (d.phase !== 'plate' && d.phase !== 'wall') waited = 0
    const run = (step: number) => both((swimmer) => {
      if (swimmer.strokes) swimmer.strokes.tick(swimmer, step, held)
      else swimmer.tick(step, held)
    })
    if (d.phase === 'count') run(Math.min(d.count, 1 / hz))
    else left += 1 / hz
    while (left >= tick && !d.finished) {
      const phase = d.phase
      before = control.cycle
      plant = control.plantDepth
      clock.note(d)
      run(tick)
      left -= tick
      if (d.phase === 'protocol' && phase !== d.phase) left = 0
    }
    if (d.finished) break
    const look = () => {
      if (d.phase !== 'count') {
        const fresh = d.phase !== was || d.laps !== laps
        if (fresh) starts++
        const shown = d.phase === 'protocol' ? deadline - d.deadline : d.t - seen
        // Neither clock runs back, and no gesture is drawn before its key.
        assert(fresh || shown >= 0, `Time ran back at ${d.t}`)
        assert(d.t <= control.t && d.t >= d.turnAt && d.t >= d.lastEq, `Early gesture at ${d.t}`)
        for (const at of [d.clipAt, d.maskAt, d.signalAt]) assert(at == null || d.deadline <= at, 'Early signal')
        // Fingers on the plate or the wall have arrived there.
        if (d.phase === 'plate') assert.equal(d.d, d.target)
        if (d.phase === 'wall') assert(d.t >= d.wallTouch, 'The wall is touched before the swimmer arrives')
        if (Math.abs(shown - 1 / hz) > 1e-6) odd++
        // In the glide the heels start a kick and leave out the arm pull.
        if (d.phase === 'down' && Math.abs(control.cycle - before) > .1) {
          skips++
          assert.equal(d.cycle, control.cycle, 'An arm pull that never happened')
        }
        // The hand on the rope and its hold change together.
        if (control.plantDepth !== plant) {
          const continuous = even && plant != null && d.phase === 'down' && !d.up &&
            control.cycle - before <= .1 && Math.floor(2 * before) < Math.floor(2 * control.cycle)
          if (continuous) {
            const phase = before + (control.cycle - before) * left / tick
            assert(Math.abs(d.cycle - phase) < 1e-9, 'Grip advanced ahead of display time')
            const old = Math.floor(phase * 2 + 1e-6) < Math.floor(control.cycle * 2)
            assert.equal(d.plantDepth, old ? plant : control.plantDepth, 'Hand and hold disagree')
          } else {
            assert.equal(d.cycle, control.cycle, 'A new hold in the old hand')
            assert.equal(d.plantDepth, control.plantDepth)
          }
        }
        seen = d.t
        deadline = d.deadline
        was = d.phase
        laps = d.laps
        pictures++
        picture(d, fresh)
      }
    }
    if (even) clock.draw(d, left, look)
    else look()
    // A clock that isn't put back exactly keeps the dive behind for good.
    if (i % Math.ceil(hz / 4) === 0) assert.equal(everything(d), everything(control), `Drawing changed the dive at ${d.t}`)
  }
  assert.equal(everything(d), everything(control), 'Drawing changed the result')
  assert(d.finished && d.card === (early ? 'yellow' : 'white'), `${code} at ${hz} Hz ended ${d.card} ${d.reason}`)
  // The first pictures of a movement and of a new gesture may be uneven.
  if (even) assert(odd <= 3 * (starts + d.eqCount), `${odd} of ${pictures} pictures of ${code} at ${hz} Hz show another instant`)
  return { odd, pictures, skips }
}

const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
assert.match(app, /evenClock\.note\(dive\)[\s\S]+evenClock\.draw\(dive, acc, /, 'The live loop draws without the even clock')

// A restart in the middle of a descent begins with the new dive.
const [old, next] = [9, 0].map((depth) => {
  const d = new Dive({ code: 'CWT', site: sites[1], target: 45 })
  return Object.assign(d, { phase: 'down', d: depth, best: depth, v: 1.15 } satisfies Partial<Dive>)
})
clock.note(old)
old.tick(tick, true)
clock.draw(next, 0, () => assert.equal(next.d, 0, 'A restart shows the previous dive'))

// A single grip change between steps. At the halfway point the incoming
// hand owns its new station. Before that the outgoing hand keeps its own.
{
  const swimmer = new Dive({ code: 'FIM', site: sites[31], target: 10 })
  Object.assign(swimmer, { phase: 'down', cycle: 2.496, plantDepth: 7.05, d: 8.2, t: 9 })
  clock.note(swimmer)
  Object.assign(swimmer, { cycle: 2.504, plantDepth: 8.1, d: 8.21, t: 9 + tick })
  const exact = everything(swimmer)
  for (const [portion, step, grip] of [[0, 2.496, 7.05], [.25, 2.498, 7.05], [.5, 2.5, 8.1], [.75, 2.502, 8.1]]) {
    clock.draw(swimmer, tick * portion, () => {
      assert(Math.abs(swimmer.cycle - step) < 1e-9)
      assert.equal(swimmer.plantDepth, grip)
    })
    assert.equal(everything(swimmer), exact)
  }
  assert.throws(() => clock.draw(swimmer, 0, () => { throw new Error('Interrupted picture') }), /Interrupted picture/)
  assert.equal(everything(swimmer), exact, 'Drawing must restore the actual hold even after a failed frame')
}

// Rules and time alone: every discipline at common display rates.
let pictures = 0, odd = 0, skips = 0
const lines: Take[] = [
  { code: 'CWT', site: 1, target: 45, hz: 60 },
  { code: 'CWTB', site: 1, target: 30, hz: 75, clip: true },
  { code: 'CNF', site: 1, target: 45, hz: 60, sink: 17 },
  { code: 'CNF', site: 1, target: 45, hz: 120, sink: 14 },
  { code: 'FIM', site: 31, target: 15, hz: 50 },
  { code: 'VWT', site: 1, target: 30, hz: 60 },
  { code: 'NLT', site: 1, target: 30, hz: 144, clip: true },
  { code: 'SKA', site: 1, target: 30, hz: 60 },
  { code: 'STA', site: 4, target: 45, hz: 60 },
  { code: 'DYN', site: 4, target: 75, hz: 60, clip: true },
  { code: 'DNF', site: 4, target: 75, hz: 165 },
  { code: '2×50', site: 4, target: 100, hz: 60 },
]
for (const line of lines) {
  const sum = play(line, true, () => {})
  pictures += sum.pictures
  odd += sum.odd
  skips += sum.skips
}
assert(skips > 0, 'No dive skipped an arm pull')

// The same with the real pose and cameras.
const parts = ['lens', 'body', 'hand', 'foot']
function motion(take: Take, even = true) {
  const w = cameraScene(take.view ?? 0)
  const last = [], pace = [], sum = parts.map(() => 0)
  let worst = 0, count = 0, now = 0
  play(take, even, (d, fresh) => {
    if (w.dive !== d) {
      w.dive = d
      w.reset()
    }
    now += 1 / take.hz
    w.time = now
    w.render(1 / take.hz)
    const { root, arms, legs } = w.player
    const points = [w.camera.position, root.position, root.localToWorld(arms[0].c.clone()), root.localToWorld(legs[0].c.clone())]
    // The broadcast cuts at the waterline.
    const cut = last[0] && last[0].distanceTo(points[0]) > 1
    points.forEach((point, i) => {
      const speed = last[i] && point.clone().sub(last[i]).multiplyScalar(take.hz)
      if (!fresh && !cut && pace[i] && d.phase !== 'protocol') {
        const change = speed.distanceTo(pace[i])
        sum[i] += change
        if (!i) {
          worst = Math.max(worst, change)
          count++
        }
      }
      pace[i] = cut ? null : speed
      last[i] = point.clone()
    })
  })
  return { mean: sum.map((value) => value / count), worst }
}
const list = (values: number[]) => values.map((value) => value.toFixed(3)).join(' ')
const views: Take[] = [
  { code: 'CWT', site: 39, target: 15, hz: 60 },
  { code: 'CWTB', site: 30, target: 15, hz: 120, view: 1 },
  { code: 'CWT', site: 39, target: 15, hz: 60, view: 3 },
  { code: 'CNF', site: 70, target: 12, hz: 60 },
  { code: 'FIM', site: 31, target: 15, hz: 144, early: 9 },
  { code: 'DYNB', site: 4, target: 75, hz: 60 },
]
for (const take of views) {
  const { mean, worst } = motion(take)
  mean.forEach((value, i) => assert(value < [.08, .05, .3, .25][i], `The ${parts[i]} trembles by ${value} m/s in ${take.code}`))
  // The body itself jumps back from the wall when it turns with bifins.
  if (!sites[take.site].pool) assert(worst < 2, `The lens jolts by ${worst} m/s in ${take.code}`)
  console.log(`${take.code} at ${take.hz} Hz, view ${take.view ?? 0} · mean change of pace of ${parts.join(', ')} ${list(mean)} m/s · lens at most ${worst.toFixed(2)}`)
}
// Bare steps must fail by a wide margin, or this check sees nothing.
const bare = motion(views[0], false)
bare.mean.forEach((value, i) => assert(value > .6, `Bare steps look even to the ${parts[i]}`))
console.log(`${lines.length + views.length} dives stay identical · ${odd} of ${pictures} pictures begin a movement, all others show their own instant · ${skips} skipped pulls · bare steps ${list(bare.mean)} m/s`)
