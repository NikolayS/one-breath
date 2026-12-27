// A glide before the next free-immersion pull has to be worth more than tapping
// fast, at moderate depth too. Holding Pull stays as it was, and a tap that comes
// too early costs nothing and earns nothing.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'
import { V } from '../src/ocean.ts'
import { waterline } from '../src/surface.ts'
import { Dive, events, linePull, smooth } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { easier, pullReadout } from '../src/pull-timing.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

// 'cue' lets go after each pull and answers 'Pull now' a human reaction later.
type Style = 'hold' | 'cue' | number
const profiles = {
  beginner: trainingProfile(),
  club: trainingProfile({ xp: 500, practice: { FIM: 150 }, best: { FIM: 40 } }),
  experienced: eliteProfile('FIM'),
}
type Who = keyof typeof profiles
const start = (target: number, who: Who, code = 'FIM', site = 1, assist = true) => {
  const d = new Dive({ code, target, site: sites[site], assist, mode: 'Training', training: structuredClone(profiles[who]),
    perks: loadout(fresh(), events[code], sites[site]).perks })
  return { d, control: strokeControl(d) }
}
function swim(target: number, who: Who, style: Style, hz = 60, see?: (d: Dive, label: string) => void, site = 1, turn = target, rate = 1) {
  const { d, control } = start(target, who, 'FIM', site)
  d.playRate = rate
  let asked: number = null, calls = 0
  let next = 2.2, cue = 0, lifted = 0, pulls = 0, glide = 0, speed = 0, frames = 0
  const count = { taps: 0, queued: 0, ignored: 0 }
  d.start()
  for (let i = 0; i < hz * 900 && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || (d.phase === 'down' && d.d > turn)) d.turn()
    if (d.phase === 'protocol') { d.signal(d.protocol); continue }
    const read = pullReadout(d, control)
    assert(!(read?.label === 'Pull now' && d.liftedHome && d.up), 'Asks for a pull while the coach says to glide')
    // A call on the way up that the water answers first was up long enough to read.
    if (read?.label !== 'Pull now') {
      if (asked != null && d.liftedHome) assert(d.t - asked > .49 * rate, target + ' m, ' + who + ', ' + style + ', ' + hz + ' Hz · Pull now flashed for ' +
        (1000 * (d.t - asked) / rate).toFixed(0) + ' ms before the lift')
      asked = null
    } else if (d.up && asked == null) {
      asked = d.t
      calls++
    }
    let press = false
    if (typeof style === 'number') press = d.t >= next
    else if (style === 'cue' && d.t > 2.2) {
      const along = d.up ? -d.v : d.v
      cue = read?.label === 'Pull now' ? cue + 1 / hz : 0
      // Without a cue there is a start, a turn, a freefall or too little speed.
      press = cue > .2 || (d.cycle >= control.until && (control.rest == null || along < .5) && !(d.up && d.d < 3))
    }
    if (press) {
      const { until, tapped } = control
      control.press(d)
      asked = null
      if (typeof style === 'number') next += style
      count.taps++
      if (control.until === until) count[control.tapped !== tapped ? 'queued' : 'ignored']++
    }
    const before = Math.floor(2 * d.cycle + 1e-6)
    control.tick(d, 1 / hz, style === 'hold')
    pulls += Math.floor(2 * d.cycle + 1e-6) - before
    if (d.lineGlide) glide += 1 / hz
    if (d.phase === 'down' || d.up) { speed += Math.abs(d.v); frames++ }
    // From here the coach says to let the water do the rest, which takes longer.
    if (!lifted && d.up && d.finalGlide) lifted = d.t
    see?.(d, read?.label)
  }
  assert.equal(d.card, turn < target ? 'yellow' : 'white', target + ' m, ' + who + ', ' + style + ' · ' + d.reason)
  return { d, control, time: d.t, lifted, left: d.energy, timed: control.timed, calls, pulls, glide, speed: speed / frames, ...count }
}

const styles: Style[] = ['hold', .3, .6, .9, 1.2, 1.5, 1.8, 2.2, 3, 'cue']
for (const [target, who, worth] of [[10, 'beginner', 3], [40, 'club', 5], [40, 'experienced', 3.5], [70, 'experienced', 8]] as const) {
  const all = new Map(styles.map(style => [style, swim(target, who, style)]))
  console.log(target + ' m · ' + who)
  for (const [style, r] of all) console.log(('  ' + style).padEnd(7), r.time.toFixed(1) + ' s (' + r.lifted.toFixed(1) + ' s to the lift)', r.left.toFixed(1) + '% left ·', r.pulls, 'pulls,', r.timed, 'timed ·',
    r.glide.toFixed(1) + ' s glide ·', r.speed.toFixed(2) + ' m/s ·', r.taps, 'taps,', r.queued, 'queued,', r.ignored, 'ignored')
  const hold = all.get('hold'), cue = all.get('cue')
  assert(hold.timed === 0, 'A held button caught a glide')
  // Hammering the button is the same dive as holding it, for better or worse.
  for (const gap of [.3, .6]) {
    const fast = all.get(gap)
    assert(fast.timed === 0 && Math.abs(fast.left - hold.left) < .6 && Math.abs(fast.time - hold.time) < .6, 'Tapping every ' + gap + ' s is not the same as holding')
  }
  for (const gap of [.3, .6, .9, 1.2, 1.5]) assert(cue.left > all.get(gap).left + .75 * worth, target + ' m · tapping every ' + gap + ' s nearly keeps up')
  assert(cue.left > hold.left + worth, target + ' m, ' + who + ' · a glide saves only ' + (cue.left - hold.left).toFixed(1))
  // It has to be a rhythm and not a wait: about as fast as without the glide, up to
  // where the water carries the diver home.
  assert(hold.lifted && cue.lifted < 1.06 * hold.lifted, target + ' m, ' + who + ' · the rhythm takes ' + (cue.lifted - hold.lifted).toFixed(1) + ' s longer')
  assert(cue.timed > .3 * cue.pulls, 'Few pulls were timed')
  // The limit of a diver still has to come from training.
  if (who === 'club') assert(cue.left < 30, 'Good timing makes a club dive easy · ' + cue.left.toFixed(1))
}

// Far down as well, where the water carries most of the descent.
{
  const deep = swim(120, 'experienced', 'cue')
  console.log('120 m · experienced · by the cue', deep.time.toFixed(1) + ' s', deep.left.toFixed(1) + '% left ·', deep.timed, 'of', deep.pulls, 'timed')
  assert(deep.left > 5 && deep.timed > 30)
  assert(deep.left < 9, 'Good timing makes an elite dive easy · ' + deep.left.toFixed(1))
}

// Dives whose glide ripens just as the water takes over, on long and short taps,
// by the cue, held, after an early turn, and at a faster game speed. One of them
// asked for a single frame.
for (const [target, who, style, hz, site, turn, rate] of [
  [35, 'club', 2, 120, 2], [60, 'experienced', 'cue', 120, 2], [30, 'club', 2.2, 60, 1], [60, 'experienced', 3, 60, 1],
  [60, 'experienced', 1.3, 60, 2], [35, 'club', .5, 60, 2], [35, 'club', 'hold', 60, 2], [40, 'club', 2.2, 60, 1, 22],
  [60, 'experienced', 3, 60, 1, 60, 4], [35, 'club', 3, 60, 1, 35, 2], [35, 'experienced', 3, 60, 1, 35, 3],
] as const) {
  const { calls } = swim(target, who, style, hz, undefined, site, turn, rate)
  // A held button and fast taps never glide. Every other way up is still called.
  assert(style === 'hold' || style === .5 ? !calls : calls > 1, target + ' m, ' + who + ', ' + style + ' · called ' + calls + ' times')
}

// The clock decides, not the frame rate.
const rates = [30, 60, 120].map(hz => swim(40, 'experienced', 2, hz))
const spread = (v: number[]) => Math.max(...v) - Math.min(...v)
assert(spread(rates.map(r => r.left)) < 1.2 && spread(rates.map(r => r.time)) < 1.5, 'Frame rate changes what a glide earns: ' + rates.map(r => r.left.toFixed(1)))

// Which taps count. One short press is one pull. During the pull the next tap waits
// if it comes in the last .7 s. Earlier ones lapse, and more of them add nothing.
function taps(...at: number[]) {
  const { d, control } = start(40, 'experienced'), hz = 120
  d.start()
  while (d.d < 5) control.tick(d, 1 / hz, true)
  while (!d.settled) control.tick(d, 1 / hz, false)
  const from = d.t, first = d.cycle
  let end = 0
  control.press(d)
  for (let i = 0; i < hz * 6; i++) {
    if (at.length && d.t - from >= at[0]) { at.shift(); control.press(d) }
    control.tick(d, 1 / hz, false)
    if (!end && d.cycle >= control.until) end = d.t - from
  }
  return { pulls: 2 * (d.cycle - first), end, control }
}
const one = taps()
assert.equal(one.pulls, 1)
assert(one.end > .9 && one.end < 1.8, 'A pull takes ' + one.end)
assert.equal(taps(.05, .1, .15).pulls, 1, 'A bounce of the finger swims on')
assert.equal(taps(one.end - .6).pulls, 2, 'An early tap was lost')
assert.equal(taps(one.end - .6, one.end - .5, one.end - .4, one.end - .3).pulls, 2, 'Every early tap adds a pull')
assert.equal(taps(one.end - .6).control.timed, 0, 'A queued tap caught a glide it never had')
assert.equal(taps(one.end + .5).control.timed, 1, 'A glide was not noticed')
assert.equal(taps(one.end + .5, one.end + .55, one.end + .6).control.timed, 1, 'Duplicate taps counted again')
console.log('One pull takes ' + one.end.toFixed(2) + ' s. A tap in its last .7 s waits, an earlier one lapses')

// Use the live 90 Hz physics clock. A player can only answer once a
// frame has shown the cue, even while the game is running at 4×.
for (const site of [0, 1, 2, 31, 46]) for (const rate of [1, 2, 3, 4]) {
  for (const hz of [30, 60, 90, 120]) for (const delay of [.3, .6]) {
    const { d, control } = start(10, 'beginner', 'FIM', site)
    d.playRate = rate
    d.start()
    let step = 0, pressed = -1, asked = -1, replies = 0
    const key = sites[site].name + ' at ' + rate + '×, ' + hz + ' Hz, ' + delay + ' s'
    for (let frame = 0; frame < 22 * hz && !d.up && d.phase !== 'plate'; frame++) {
      const steps = Math.floor(frame * rate * 90 / hz)
      while (step < steps) {
        control.tick(d, 1 / 90, d.t - pressed < .1 * rate)
        step++
      }
      if (pressed < 0 && d.t >= 2.2) {
        control.press(d)
        pressed = d.t
      }
      const called = pullReadout(d, control)?.label === 'Pull now'
      if (called && asked < 0) asked = frame
      if (asked < 0 || frame - asked < Math.round(delay * hz)) continue
      if (delay === .3) assert(called, 'Cue expired during a normal response at ' + key)
      control.press(d)
      pressed = d.t
      replies++
      assert.equal(control.timed, delay === .3 ? replies : 0, key)
      if (delay === .6) break
      asked = -1
    }
    assert(replies, 'No descent cues at ' + key)
    if (delay === .3) assert.equal(d.phase, 'plate', 'Following each cue missed the plate at ' + key)
  }
}

// Follow a full deep line at accelerated speeds, including the last
// useful catch before freefall and the loaded pulls after the turn.
// The display clock governs the player's reaction, not the dive clock.
const lines = [[0, 40], [1, 40], [2, 40], [31, 40], [0, 100], [0, 110]]
for (const [site, target] of lines) for (const rate of [1, 2, 3, 4]) for (const hz of [30, 60, 120]) {
  const { d, control } = start(target, 'experienced', 'FIM', site)
  const key = sites[site].name + ' ' + target + ' m ' + rate + '× ' + hz + ' Hz'
  let pressedUntil = -1, answer = -1, elapsed = 0, atPlate = -1, firstUp = -1, down = 0, up = 0
  const tap = (frame: number) => { control.press(d); pressedUntil = frame + hz * .1 }
  d.start()
  while (d.phase === 'count') control.tick(d, 1 / 90, false)
  const diving = () => !d.finished && d.phase !== 'protocol'
  for (let frame = 0; frame < hz * 420 && diving(); frame++) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate') {
      if (atPlate < 0) atPlate = frame
      if (frame - atPlate >= hz * .2) { d.turn(); firstUp = frame }
    }
    if (d.t >= 2.2 && pressedUntil < 0) tap(frame)
    const called = pullReadout(d, control)?.due
    if (called && answer < 0) answer = frame + Math.round(hz * .3)
    if (answer >= 0) {
      assert(called, key + ' prompt expired on ' + d.phase + ' at ' + d.d.toFixed(1))
      if (frame === answer) {
        const before = control.timed
        tap(frame)
        assert.equal(control.timed, before + 1, key + ' timing credit')
        if (d.up) up++
        else down++
        answer = -1
      }
    } else if (pressedUntil >= 0 && frame >= pressedUntil && !d.liftedHome && !d.lineReleased &&
      (d.phase === 'down' || d.up) && d.cycle >= control.until && ((d.up ? -d.v : d.v) < .46 || firstUp === frame)) tap(frame)
    const pace = waterline(d).shot > 0 ? 1 : 1 + (rate - 1) * (d.up ? 1 : smooth((d.t - 3.35) / 1.6))
    d.playRate = pace
    elapsed += pace / hz
    while (elapsed >= 1 / 90 && diving()) {
      control.tick(d, 1 / 90, frame < pressedUntil)
      elapsed -= 1 / 90
    }
  }
  assert(down && up && d.phase === 'protocol', key + ' missed a leg or the surface')
}

// A second tap in the first draw may lapse before the recovering arm
// comes round. A promise on screen must correspond to a second pull.
for (const hz of [30, 60, 90, 120]) {
  for (const delay of [.35, .55, .65, .675, .7, .725, .75, .95, 1.1]) {
    const { d, control } = start(10, 'beginner', 'FIM', 0)
    let taps = 0, at = -1, confirmed = 0, missed = 0
    d.start()
    while (d.t < 6.7 && !d.finished) {
      if (!taps && d.t >= 2.2 || taps === 1 && d.t >= 2.2 + delay) {
        at = d.t
        taps++
        control.press(d)
      }
      control.tick(d, 1 / hz, d.t - at < .1)
      const name = pullReadout(d, control)?.label
      if (name === 'Next pull queued') confirmed++
      if (name === 'Too early') missed++
    }
    const pulls = d.cycle * 2
    const key = hz + ' Hz, second tap +' + delay + ' s'
    assert.equal(taps, 2)
    assert(pulls === 1 || pulls === 2, key)
    assert.equal(!!confirmed, pulls === 2, 'Queue confirmation disagrees with the pull count at ' + key)
    assert.equal(!!missed, pulls === 1, 'Missing or misleading early tap feedback at ' + key)
    // An expired tap yields to the next actionable Pull now cue.
    assert(Math.max(confirmed, missed) >= .3 * hz, 'Feedback gone too soon at ' + key)
    if (delay <= .55) assert.equal(pulls, 1, key)
    if (delay >= .95) assert.equal(pulls, 2, key)
  }
}

// What the player reads: the pull, the glide, the moment, and what it earned.
const seen: { label: string, t: number, d: number }[] = []
swim(40, 'experienced', 'cue', 60, (d, label = 'Glide') => {
  if (d.up && d.d < 34 && d.d > 14 && label !== seen.at(-1)?.label) seen.push({ label, t: d.t, d: d.d })
})
const words = seen.map(s => s.label).join(' > ')
assert(words.split('Timed pull > Glide > Pull now').length > 6, 'The rhythm does not show · ' + words)
for (let i = 1; i < seen.length; i++) assert(seen[i].t - seen[i - 1].t > .1, 'Flicker at ' + seen[i].t)
{
  const { d, control } = start(40, 'experienced')
  d.pullTiming = { pull: 6, share: 1 }
  Object.assign(d, { phase: 'up', turnAt: 0, t: 40, d: 20, drive: 1, cycle: 3.12, turnCycle: undefined })
  assert.deepEqual(pullReadout(d, control), { label: 'Timed pull', value: '−' + 100 * easier + '% effort', lit: true })
  // The gain ends with the pull. A held button goes on at the usual cost.
  d.cycle = 3.62
  assert.equal(pullReadout(d, control).value, 'Usual effort')
  control.leg = d.phase
  control.tapped = d.t - .1
  assert.equal(pullReadout(d, control).label, 'Pull pending')
}
// The answer to a press shows at once, before the hand has closed on the line.
{
  const { d, control } = start(40, 'experienced')
  let shown = 0
  d.start()
  for (let i = 0; i < 60 * 20; i++) {
    const now = pullReadout(d, control)?.label === 'Pull now'
    if (now) control.press(d)
    if (now) assert.equal(pullReadout(d, control).label, 'Timed pull', 'A press in time is not acknowledged')
    shown += +now
    control.tick(d, 1 / 60, d.t < 5)
    if (d.phase === 'plate') d.turn()
  }
  assert(shown > 2, 'Never asked for a pull')
}
// Only free immersion. Everyone else swims as before.
for (const code of ['CWT', 'CWTB', 'CNF']) {
  const { d, control } = start(20, 'experienced', code)
  d.start()
  for (let i = 0; i < 60 * 20; i++) {
    if (i % 130 === 0) control.press(d)
    if (d.phase === 'plate') d.turn()
    control.tick(d, 1 / 60, false)
  }
  assert(!d.pullTiming && !control.timed && control.result(d).timed === undefined, code)
}

// Both hands through timed pulls: the palm stays on the line under load, the
// shoulders lead, and the legs only follow.
const w = cameraScene(0), degrees = 180 / Math.PI
const bend = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b)) * degrees
type Row = { f: number, gap: number, station: number, ahead: number, roll: number, elbow: number, knees: number[] }
const strokes: { side: number, up: boolean, share: number, rows: Row[] }[] = []
let last = -1
swim(40, 'experienced', 'cue', 60, d => {
  const n = Math.floor(2 * d.cycle + 1e-6)
  if (d.d < 5 || d.d > 36 || d.freefall || !['down', 'up'].includes(d.phase) || (d.up && d.t - d.turnAt < 3)) return void (last = -1)
  w.dive = d
  w.time = d.t
  w.render(0)
  const { arms, legs, root } = w.player, side = n % 2, arm = arms[side]
  const palm = arm.fingers[2][0].pos.clone().lerp(arm.fingers[0][2].pos, .5), hand = root.localToWorld(palm.clone())
  const line = w.diveLine.sample(w.lineGroup.position.y - hand.y, V()).add(w.lineGroup.position)
  if (n !== last) strokes.push({ side, up: d.up, share: d.pullTiming?.pull === n ? d.pullTiming.share : 0, rows: [] })
  last = n
  strokes.at(-1).rows.push({ f: d.cycle % .5, gap: hand.distanceTo(line), station: -hand.y, ahead: palm.y,
    roll: Math.asin((arms[1].a.z - arms[0].a.z) / arms[0].a.distanceTo(arms[1].a)) * degrees,
    elbow: bend(arm.a, arm.b, arm.c), knees: legs.map(l => bend(l.a, l.b, l.c)) })
})
const range = (v: number[]) => Math.max(...v) - Math.min(...v)
const whole = strokes.filter(s => s.share > .5 && s.rows[0].f < .04 && s.rows.at(-1).f > .4)
assert(new Set(whole.map(s => s.side)).size === 2 && whole.length > 12, 'Only ' + whole.length + ' timed pulls to look at')
let slip = 0, off = 0, reach = Infinity, knee = 0, roll = Infinity
for (const { rows } of whole) {
  const loaded = rows.filter(r => r.f > .1 && r.f < .2)
  slip = Math.max(slip, range(loaded.map(r => r.station)))
  off = Math.max(off, ...loaded.map(r => r.gap))
  reach = Math.min(reach, range(rows.filter(r => r.gap < .012).map(r => r.ahead)))
  roll = Math.min(roll, range(rows.map(r => r.roll)))
  knee = Math.max(knee, ...rows.flatMap(r => r.knees))
}
console.log(whole.length + ' timed pulls · slip ' + (1000 * slip).toFixed(0) + ' mm, off the line ' + (1000 * off).toFixed(0) + ' mm, hand travel ≥ ' +
  (100 * reach).toFixed(0) + ' cm, shoulder roll ≥ ' + roll.toFixed(0) + '°, knees ≤ ' + knee.toFixed(0) + '°')
assert(slip < .012 && off < .012, 'The hand slid along the line')
assert(reach > .44 && knee < 45, 'Short pull or a kick')
assert(roll > 4 && roll < 60, 'Shoulders are rigid or spin')

// The first catch, the handover at the plate and the release at the
// float fall outside the complete pulls above. A centred palm can still
// thread the rope between two fingers or close through the stopper.
const rig = turnRig(w, { hands: /Hand/ })
for (const [target, who, style] of [
  [10, 'beginner', 'hold'], [10, 'beginner', 'cue'], [35, 'experienced', 'hold'],
  // A fast ascent can carry the shoulders past the last grip before
  // the float approach starts. Watch the fingers through that release.
  [10, 'experienced', 2.4],
] as const) {
  const centre = V(), ball = V(0, .056 - target, 0)
  const gap = { entry: Infinity, plate: Infinity, float: Infinity }
  let stopper = Infinity, anchored = 0
  swim(target, who, style, 60, d => {
    const remaining = target - d.d
    let edge: keyof typeof gap
    if (d.phase === 'down' && d.t > 2.2 && d.t < 3) edge = 'entry'
    else if (d.phase === 'down' && remaining < 1.65) edge = 'plate'
    else if (d.up && d.d < 6.5 && d.d > 1.4) edge = 'float'
    else return
    rig.draw(d, d.t)
    let nearest = Infinity
    for (const p of rig.skinOf('hands')) {
      nearest = Math.min(nearest, p.distanceTo(w.diveLine.sample(-p.y, centre)))
      if (edge === 'plate') stopper = Math.min(stopper, p.distanceTo(ball))
    }
    gap[edge] = Math.min(gap[edge], nearest)
    if (edge === 'plate' && remaining > .22 && remaining < .5) {
      const { fingers } = w.player.arms[1]
      const palm = fingers[2][0].pos.clone().lerp(fingers[0][2].pos, .5)
      if (rig.fromLine(palm) < .012) anchored++
    }
  })
  const run = target + ' m ' + who + ' ' + style
  for (const [edge, least] of Object.entries(gap))
    assert(Number.isFinite(least) && least > .008, run + ' ' + edge + ' skin to line centre ' + (least * 1000).toFixed(1) + ' mm')
  assert(stopper > .061 && gap.entry < .015 && gap.plate < .015, run + ' missed the line or caught the ball')
  if (who === 'beginner' && style === 'hold') assert(anchored > 4, 'The watch hand skipped the last catch')
}
// A two-second glide can put the tag hand on the last draw. Measure
// both wrists through release as well as the skin at peak line load.
for (const hz of [60, 90, 120]) for (const assist of [false, true]) {
  const { d, control } = start(10, 'beginner', 'FIM', 0, assist)
  const run = 'Last draw at ' + hz + ' Hz, assist ' + assist
  const centre = V(), ball = V(0, .056 - d.target, 0)
  let last = -99, held = 0
  let previous: ReturnType<typeof rig.draw> | undefined
  d.start()
  for (let frame = 0; frame < 25 * hz && !d.up && d.phase !== 'plate'; frame++) {
    if (!assist && d.ears > .68) d.equalize()
    if (d.t - last > 2.4) {
      last = d.t
      control.press(d)
    }
    control.tick(d, 1 / hz, d.t - last < .1)
    const remaining = d.target - d.d
    if (d.phase !== 'down' || remaining >= 2) continue
    const current = rig.draw(d, d.t)
    if (previous) for (const i of [0, 1]) {
      assert(current.wrists[i].distanceTo(previous.wrists[i]) * hz < 4.5, run + ' wrist jumped')
    }
    previous = current
    let nearest = Infinity
    for (const point of rig.skinOf('hands')) {
      nearest = Math.min(nearest, point.distanceTo(w.diveLine.sample(-point.y, centre)))
      assert(point.distanceTo(ball) > .061, run + ' hit the stopper')
    }
    assert(nearest > .008, run + ' fingers through line')
    if (linePull(d.cycle) > .75 && d.drive > .75 && remaining < 1.6 && remaining > .2) {
      assert(nearest < .02, run + ' lost the line at ' + d.d.toFixed(2) + ' m')
      held++
    }
  }
  assert(d.phase === 'plate' && held >= .27 * hz, run + ' missed the last draw')
}
console.log('PASS · A glide before the next pull pays, a held button costs what it did, and extra taps do nothing')
