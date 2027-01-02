import { clipRecorder } from './record.ts'
import { strokeControl } from './glide.ts'
import { address, paceComparison } from './routes.ts'
import { V } from './ocean.ts'
import { ascentYaw } from './broadcast.ts'
import { eliteProfile, fitness } from './training.ts'
import { bindCamera, photoButton, broadcastButton, broadcastDisplay, revealButton } from './camera.ts'
import { afterword, signals, waterline } from './surface.ts'
import { watchPlay } from './play-focus.ts'
import { fimRelease, turnAge, Dive, phases, events, clamp, mix, smooth, clock, raceClock, rulesFor, replayLead } from './engine.ts'
import { splitClock } from './pace.ts'
import { block, blockRun, raceLimit, type lanePlan } from './speed-apnea.ts'
import { sites, tour } from './world.ts'
import { fresh, loadout, gear, slots } from './equipment.ts'
import { returnBlade } from './balance.ts'
import { sceneSite } from './conditions.ts'
import { icon } from './icons.ts'
import { DiveScene } from './scene.ts'
import { focusLabel, showExposure } from './vitals.ts'
import { turnsOnLine } from './plate-turn.ts'
import { cameraName, replayCamera, type ReplayCamera } from './replay-camera.ts'
import { bindSpeedTrace, frameIndex, type SpeedGraph } from './speed-curve.ts'
import { cueOf, noteWarning, titleOf, warningAt, warningsIn } from './warnings.ts'
import { FilmTrack, readTrack } from './film-track.ts'
// Column 20 records FIM pull strength. In speed races it was unused.
// Older saves with the same discipline and system started at the wall.
const fromBlock = (code: string, frames: number[][]) =>
  frames[0][20] === 1 && !!raceLimit(events[code]?.speedEvent, 'Competition', 'CMAS')

// A compact keyframe every fifth of a game second, plus each state transition.
// Positions, rig state and exact stroke phase are retained independently of FPS.
export class Film {
  declare frames: number[][]
  readonly track = new FilmTrack()

  constructor() {
    this.frames = []
  }
  // The live view adds its lens. Nobody watches or steers a demonstration.
  take(d, phase, lens?: Parameters<FilmTrack['take']>[2]) {
    if (!d.t || (d.phase === 'done' && (!d.raceLimit || this.frames.at(-1)?.[0] === Math.round(d.t * 1000)))) return
    if (d.warned) noteWarning(d)
    // The recorder normally runs after the next physics tick. Put a
    // sample at the command itself, even if that tick arrives late.
    const pull = d.interruptedPull
    if (pull && (this.frames.at(-1)?.[9] ?? -1) < 0) {
      // A pressure change or a grip can already have recorded that tick.
      if (this.frames.at(-1)?.[0] === Math.round(d.turnAt * 1000)) this.frames.pop()
      if (d.t > d.turnAt) {
        const start = Object.assign(Object.create(d), pull, { t: d.turnAt, phase: 'down', best: pull.d })
        this.pose(start, pull.cycle)
      }
    }
    this.pose(d, phase)
    if (d.warned) this.track.take(d, this.frames[0], lens)
  }
  hold(d: Dive, on: boolean) {
    this.track.hold(on, d.t, this.frames[0])
  }
  private pose(d, phase) {
    const prev = this.frames.at(-1),
      // Pad finishes skip the signal clock. Keep the exact final contact
      // or the phase where the clock ran out, never a synthetic OK.
      p = d.phase === 'done' ? d.trace.at(-1)[8] : phases.indexOf(d.phase),
      // The hand can take the plate part way through a step.
      time = Math.round((d.phase === 'plate' && prev?.[6] === 0 ? d.plateAt ?? d.t : d.t) * 1000),
      // A millisecond locates the interrupted grip without rounding back
      // to the previous recorded pull, up to 62 ms before the turn.
      turn = d.interruptedPull ? Math.round(d.turnAt * 1000) / 10 : Math.round(d.turnAt * 100),
      lastPull = d.code === 'FIM' && d.up && d.d < 4.9
    if (
      prev &&
      (prev[13] ?? null) === d.fillTime &&
      !!prev[17] === d.eqLocked &&
      (prev[16] ?? null) === (d.plantDepth == null ? null : Math.round(d.plantDepth * 1000)) &&
      prev[6] === p &&
      prev[9] === turn &&
      // Keep the two changes in tempo around a no-fins glide. Blending
      // straight across either one accelerates the wrist on playback.
      (d.code !== 'CNF' || (
        Math.floor(prev[5] / 100) === Math.floor(phase) &&
        (prev[5] % 100 < 81) === (phase % 1 < .81) &&
        (!d.trimKick || time - prev[0] < 55)
      )) &&
      (!d.earlyTurn || time - prev[0] < 62) &&
      // The catch, the pivot and the push all happen within a second or so.
      (!nearPlate(d) || time - prev[0] < 62) &&
      (!d.blockStart || d.t > block.kick || time - prev[0] < 44) &&
      // Positive buoyancy changes the tempo through the last draw.
      // Capture the release before the reaching arm coasts past it.
      (!lastPull || time - prev[0] < 65) &&
      prev[8] === Math.round(d.lastEq * 100) &&
      d.phase !== 'done' && (time - prev[0] < 195 || p === 6)
    )
      return
    // Whole centimetres and percents are fine at five samples a second. The
    // close samples in a turn need a tenth of that to keep the speeds smooth.
    const close = nearPlate(d) || d.earlyTurn
    // The exact phase determines whether a turning hand is still closed.
    const fine = (x: number) => d.interruptedPull && d.t === d.turnAt
      ? Math.round(x * 1e5) / 1000 : Math.round(x * 1000) / 10
    this.frames.push([
      time,
      close ? Math.round(d.d * 1e4) / 100 : Math.round(d.d * 100),
      Math.round(d.v * 100),
      Math.round(d.energy * 10),
      Math.round((p === 6 ? d.finalDrive : d.armDrive ?? d.drive) * 100),
      close || d.code === 'CNF' || d.code === 'FIM' ? fine(phase) : Math.round(phase * 100),
      p,
      d.laps,
      Math.round(d.lastEq * 100),
      turn,
      +d.tag,
      Math.round(d.best * 100),
      // Older tapes always animate the right hand (0..100). A negative
      // value stores the same blend for a left-hand FIM pinch.
      d.pinchSide === -1 ? -1 - Math.round(d.pinchFrom * 100) : Math.round((d.pinchFrom || 0) * 100),
      ...(d.fillTime == null && !d.freefall && d.plantDepth == null && !d.eqLocked
        ? []
        : [
            d.fillTime,
            d.fillPercent,
            Math.round(100 * d.freefall),
            ...(d.plantDepth == null && !d.eqLocked ? [] :
              [d.plantDepth == null ? null : Math.round(d.plantDepth * 1000)]),
            ...(d.eqLocked ? [1] : []),
          ]),
    ])
    if (!prev && d.blockStart) this.frames[0][20] = 1
    // Column 18 is wall timing in the pool. On a depth line, keep the
    // slider travel across stops, including the start of an early turn.
    if (!d.pool && d.clipDrop > 0 && (d.phase === 'down' || d.phase === 'plate' || (d.up && turnAge(d) < 2.5)))
      this.frames.at(-1)[18] = Math.round(d.clipDrop * 1000)
    // A relaxed shoulder keeps moving after the rope unloads. Save the
    // separate pull strength only when it differs from arm momentum.
    if (d.code === 'FIM' && p !== 6) {
      const frame = this.frames.at(-1)
      const pull = Math.round(d.drive * 100)
      if (frame[4] !== pull) frame[20] = pull
    }
    // Only wall frames and the first frame of a turn need the contact
    // clock. A player may turn before a single stationary frame is drawn.
    if (d.wallTouch != null && !d.sprint && (p === 4 || prev?.[7] !== d.laps)) {
      const frame = this.frames.at(-1)
      frame[18] = Math.round(d.wallTouch * 1000)
      frame[19] = Math.round(d.touchSpeed * 1000)
    }
  }
}
// Preserve the peaks of a pull while easing into and out of them.
// With a linear blend a change in recorded effort could reverse the
// swimmer's wrist in one frame in the middle of a no-fins recovery.
function laneDrive(frames, lo, hi, u) {
  const a = frames[lo], b = frames[hi]
  const span = b[0] - a[0]
  const delta = b[4] - a[4]
  if (span <= 0 || !delta) return a[4]
  function slope(p, q) {
    if (!p || !q || p[6] !== 3 || q[6] !== 3 || p[0] === q[0]) return 0
    const other = span * (q[4] - p[4]) / (q[0] - p[0])
    return delta * other > 0 ? 2 * delta * other / (delta + other) : 0
  }
  return a[4] + delta * smooth(u) +
    u * (1 - u) * ((1 - u) * slope(frames[lo - 1], a) - u * slope(b, frames[hi + 1]))
}
// Keep the handover between the last line catch and the tag on tape.
const nearPlate = (d: Dive) => turnsOnLine(d) &&
  (d.phase === 'down' ? d.target - d.d < (d.code === 'FIM' ? 2.25 : .8) : d.up && d.tag && turnAge(d) < 2.1)
// The first frame on the plate, in seconds. Films never change once saved.
const contacts = new WeakMap<object, number>()
function plateContact(frames): number {
  let at = contacts.get(frames)
  if (at == null) {
    const first = frames.find(row => row[6] === 1)
    at = first ? first[0] / 1000 : Infinity
    contacts.set(frames, at)
  }
  return at
}
// The arm slows the diver over the last stretch. A straight blend between two
// samples would hold the speed and then drop it, and the hips and feet swing by
// that depth. Follow the recorded speeds, and brake evenly up to the contact.
function arrival(a, b, u: number): number {
  const span = (b[0] - a[0]) / 1000
  if (a[6] !== 0 || b[6] > 1 || span <= 0 || span > .08) return mix(a[1], b[1], u)
  const rise = b[1] - a[1], from = a[2] * span - rise
  const to = b[6] ? -from : b[2] * span - rise
  return a[1] + rise * u + u * (1 - u) * ((1 - u) * from - u * to)
}
export function inspect(s, frames, second) {
  const lo = frameIndex(frames, second * 1000), hi = Math.min(lo + 1, frames.length - 1)
  const a = frames[lo],
    b = frames[hi],
    frac = clamp((second * 1000 - a[0]) / Math.max(1, b[0] - a[0]))
  const at = (i) => mix(a[i], b[i], frac),
    f = frac >= 0.999 ? b : a
  s.t = second
  s.d = arrival(a, b, frac) / 100
  s.v = at(2) / 100
  if (!s.pool) s.clipDrop = mix(a[18] ?? 0, b[18] ?? 0, frac) / 1000
  s.blockStart = fromBlock(s.code, frames)
  if (s.blockStart && second < block.kick) {
    const start = blockRun(second)
    s.d = start.d
    s.v = start.v
  }
  s.energy = at(3) / 10
  // A surface keyframe in older saves reset drive to zero in a single
  // sample. Preserve the incoming momentum for the last stroke.
  s.drive = (b[6] === 6 && b[4] === 0 ? a[4] : at(4)) / 100
  if (a[6] === 3 && b[6] === 3) s.drive = laneDrive(frames, lo, hi, frac) / 100
  s.armDrive = undefined
  s.finalDrive = s.drive
  if (s.code === 'FIM' && (a[20] != null || b[20] != null)) {
    s.armDrive = s.drive
    s.drive = mix(a[20] ?? a[4], b[20] ?? b[4], frac) / 100
  }
  // A second correction jumps directly from glide to heel recovery.
  // Finish the old glide without replaying the skipped pull in between.
  const trim = s.code === 'CNF' && a[6] === 0 && b[6] === 0 &&
    b[15] >= 94 && b[5] - a[5] > 26 && frac < 1
  s.cycle = s.filmPhase = trim ? mix(a[5] / 100, Math.ceil(a[5] / 100), frac) : at(5) / 100
  s.freefall = mix(a[15] || 0, b[15] || 0, frac) / 100
  if (f[16] != null) s.plantDepth = f[16] / 1000
  else if (s.e.style === 'pull') {
    // Recover the exact same line station for every sample of this pull.
    // Using only the tape also lets older saves seek backwards smoothly.
    const catchPhase = Math.floor(2 * s.cycle) * 50
    let frame = lo
    while (frame > 0 && frames[frame][5] >= catchPhase) frame--
    const from = frames[frame],
      to = frames[frame + 1] || from
    const a = clamp((catchPhase - from[5]) / Math.max(1, to[5] - from[5]))
    s.plantDepth = mix(from[1], to[1], a) / 100
  }
  // Start the protocol and its gestures at the recorded waterline
  // crossing, including on slow seeks between keyframes.
  s.phase = phases[b[6] === 6 && second < b[0] / 1000 ? a[6] : f[6]]
  // A turn may be recorded one tick into the ascent. Never interpolate
  // that rise into the frames where the fingers still hold the plate.
  if (s.phase === 'plate') {
    s.d = s.target
    s.v = 0
  }
  s.wallTouch = s.touchSpeed = undefined
  if (s.recover) {
    let first = f === a ? lo : hi
    while (first && frames[first - 1][6] === 4) first--
    s.wallTouch = frames[first][0] / 1000
    s.wallTime = Math.max(0, second - s.wallTouch)
  } else s.wallTime = 0
  s.laps = f[7]
  if (s.sprint && s.phase === 'swim' && s.laps && second - f[9] / 100 < .9) {
    // The push can be requested on the first tick after contact.
    // Retain the actual duration at the wall even on a backward seek.
    let first = f === a ? lo : hi
    while (first && frames[first - 1][7] === s.laps) first--
    while (first && frames[first - 1][6] === 4) first--
    if (frames[first][6] === 4) s.wallTouch = frames[first][0] / 1000
  }
  if (s.pool && !s.sprint && (s.phase === 'wall' || (s.laps && second - f[9] / 100 < .6))) {
    let touch = f === a ? lo : hi
    while (touch && frames[touch][18] == null && frames[touch - 1][7] === s.laps &&
      frames[touch - 1][6] === f[6]) touch--
    const row = frames[touch]
    if (row[18] != null) {
      s.wallTouch = row[18] / 1000
      s.touchSpeed = row[19] / 1000
    }
  }
  s.best = f.length > 11 ? at(11) / 100 : f[10] ? s.target : s.d
  const pinchFrame = b[8] <= second * 100 ? b : a
  s.lastEq = pinchFrame[8] / 100
  s.pinchSide = pinchFrame[12] < 0 ? -1 : 1
  s.pinchFrom = (s.pinchSide < 0 ? -1 - pinchFrame[12] : pinchFrame[12] || 0) / 100
  s.turnAt = f[9] / 100
  s.tag = !!f[10]
  if (s.code === 'FIM') {
    s.interruptedPull = undefined
    if (s.earlyTurn && turnAge(s) < fimRelease.duration) {
      const i = frameIndex(frames, Math.round(s.turnAt * 1000))
      const row = frames[i]
      // Old frames store whole centimetres. Include the rounded boundary.
      if (row[16] != null && s.target * 100 - row[1] <= fimRelease.distance * 100) {
        s.interruptedPull = { d: row[1] / 100, v: row[2] / 100, cycle: row[5] / 100,
          armDrive: row[4] / 100, drive: (row[20] ?? row[4]) / 100, plantDepth: row[16] / 1000 }
      }
    }
  }
  const contact = plateContact(frames)
  s.plateAt = second >= contact ? contact : undefined
  s.risen = Math.abs(frames.findLast(row => row[6] !== 6)?.[2] ?? 0) / 100
  // Old films could keep equalizing at zero. Only show a lock that
  // actually occurred in the recorded dive.
  s.recordedLock = !!f[17]
  s.fillTime = f[13] ?? null
  s.mouthfill = s.fillTime == null ? 0 : mix(a[14] ?? 100, b[14] ?? 100, frac) / 100
}
// Share a reproducible dive without reading or mutating the viewer's kit.
type ReplayPlan = {
  code: string, site: number, target: number, system: string,
  vwtMono?: number
  relaxed?: boolean
  delay?: number, hold?: number, early?: number, camera?: ReplayCamera, cueAt?: number, paused?: boolean
  graph?: SpeedGraph
}
export function publicDemo({ code, site, target, system, delay = 0, hold = 0, early = 0, camera, cueAt, paused = false, graph, relaxed = false, vwtMono = 0 }: ReplayPlan) {
  const kit = fresh()
  if (code === 'VWT' && vwtMono === 1) kit.tune = { vwtMono }
  const avatar = eliteProfile(code)
  const pool = !!events[code].pool
  // Choose once per venue and discipline, independent of the requested
  // target or delay. Upgrading after a failed attempt made longer dives
  // faster and even changed the eye gear during the surface protocol.
  const specialist = pool ? !events[code].speedEvent :
    sites[site].limit >= (code === 'SKA' ? 80 : 100)
  if (specialist) {
    // The longest lines can exceed even the elite avatar's stock range.
    // Use the same upgrades and tour bonus available in a full career.
    kit.equipped = slots.map((_, i) => gear.filter(g => g.s === i).sort((a, b) => b.val - a.val)[0].id)
    // The depth equalization bonus doesn't apply in lanes. Keep the
    // pool swimmer in swim goggles for the handoff at the wall.
    if (pool) kit.equipped[2] = '2-0'
    kit.owned = [...kit.equipped]
    kit.completed = tour.map(stage => stage.id)
    avatar.lungs = 7
    if (code === 'CWT' || code === 'CWTB') {
      const warm = sites[site].temp >= 26
      kit.tune = { saltKg: warm ? 3 : 4, freshKg: 2, flex: -1, suitMm: warm ? 1.5 : 3 }
    }
    if (code === 'CNF') kit.tune = { saltKg: 2.25 }
  }
  relaxed = relaxed && paceComparison(code, target)
  const log = demo(code, site, target, loadout(kit, events[code], sites[site]).perks,
    system, avatar, delay, hold, early, false, relaxed ? 'relaxed' : specialist ? 'specialist' : 'stock', 'Competition')
  return { ...log, ...(kit.tune?.vwtMono ? { vwtMono } : {}), ascentPreview: !pool, finishPreview: pool, delay, hold, early, camera, cueAt, paused, graph, relaxed, preview: true, lighting: 'Daylight' }
}
export { publicDemo as ascentDemo }
export function demo(code, site, target, perks?, system?, training?, delay = 0, hold = 0, reverseAt?: number,
  race: boolean | ReturnType<typeof lanePlan> = false, pace: 'stock' | 'specialist' | 'relaxed' = 'stock', mode = 'Training') {
  const rival = typeof race === 'object' ? race : undefined
  const pad = raceLimit(events[code].speedEvent, mode, system)
  const d = new Dive({ site: sites[site], target, code, assist: false, perks, system, training,
    mode: pad ? 'Competition' : 'Training' })
  const taps = pace === 'relaxed' ? strokeControl(d) : null
  let driving = false
  // A faster catch in the fully equipped preview keeps the hand near
  // the line. After a long coast, use shorter finishing pulls.
  const pullPeriod = pace === 'relaxed' ? 2.2 : pace === 'specialist' ? 2.3 : 2.35
  const film = new Film()
  // Nobody reads the prompts of a demonstration.
  d.warned = undefined
  d.start()
  // Extend recovery between bursts gradually so a five-metre change
  // near 100 m doesn't suddenly switch the entire ascent strategy.
  const recovery = training ? smooth((d.target - 60) / 40) : 0
  let phase = 0,
    inside = 0
  for (let i = 0; i < 105000 && !d.finished && d.phase !== 'protocol'; i++) {
    if (reverseAt && !d.pool && d.phase === 'down' && d.d >= reverseAt) d.turn()
    if (d.fillDue) d.chargeFill()
    if (d.ears > 0.71 || d.check > 1) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') {
      inside += 1 / 90
      // Long enough to close two fingers on the tag, no longer. The hips are
      // still drifting over the hand when it comes away.
      const pause = turnsOnLine(d) ? d.finnedDepth ? .24 : .58 : d.finnedDepth ? .14 : .98
      const rest = rival?.recoverTo(d) ?? 65
      if (inside > (hold || pause) && (!d.sprint || d.energy > rest)) d.turn()
    } else inside = 0
    // An elite preview spends the same reserve as the player. Alternate
    // pushes with coasts on long returns instead of holding to the finish.
    const returning = d.t - d.turnAt - delay
    const coast = recovery > 0 && returning > 3 && (
      code === 'CWTB' ? (returning - 3) % 1.9 >= 1.9 - .6 * recovery :
      ['CWT', 'FIM', 'VWT'].includes(code) && (returning - 3) % 3.2 >= 3.2 - recovery)
    // Once the water lifts, shorten the last pulls and release early.
    // Keep a little closer to the line after a long coast.
    const f = d.cycle % .5
    const lastPulls = !race && code === 'FIM' && d.d > 6.2 && (returning % pullPeriod < .3 || f > .02 && f < .1)
    const press = d.sta
      ? d.focus < 0.49
      : d.pool
        ? d.sprint ? rival?.sprint(d) ?? true : d.v < d.maxSpeed * 0.94
        : d.up
          ? returning >= 0 && (d.finalGlide && lastPulls || !coast && (!d.finalGlide || d.v > -0.14))
          : d.d < 17 || d.v < 0.41
    // Both paces leave the plate the same way. Then a relaxed diver
    // lets speed fall before tapping for another full stroke. Use the
    // actual controls so the catch, work and reserve stay in sync.
    if (taps && d.up && returning >= 3 && !d.finalGlide) {
      // Keep the hands working through the heavy part of a deep return.
      // Below the long freefall, letting each pull die away costs time
      // and the next catch has to accelerate the body all over again.
      const next = code === 'FIM' ? .39 + .15 * smooth((d.d - 60) / 25) : .53
      const push = -d.v < d.maxSpeed * next
      if (push && !driving) taps.press(d)
      driving = push
      taps.tick(d, 1 / 90, push)
    } else d.tick(1 / 90, Boolean(press))
    if (d.t) phase = d.cycle
    film.take(d, phase)
  }
  return { code, site, target, system: d.rules.name, kit: perks, intervention: d.intervention, blackout: d.blackout,
    ...(d.blockStart ? { mode: d.opts.mode } : {}),
    film: film.frames, trace: d.trace, time: d.t, form: d.form, turnForm: d.turnForm, demo: true, breath: d.breath }
}
// Keep race time separate from the preparation and post-dive sequences.
// Older saves have no signal timestamps. Never award them imaginary gestures.
export function timeline(log) {
  const finish = log.film.at(-1)[0] / 1000
  const hasSurface = log.film.at(-1)[6] === 6 && !log.tryFin
  const jump = fromBlock(log.code, log.film)
  const padFinish = jump && hasSurface && log.film.at(-1)[1] >= 100 * log.target
  // An early Surface freezes the race while the diver rises. Replaying
  // that rise over the last second of a short race can put it in flight.
  const surfaced = jump && hasSurface && !padFinish ? finish + .95 : finish
  const start = log.tryFloat ? -12 : log.tryFin ? 0 : -replayLead(jump ? { mode:'Competition' } : log)
  const rules = rulesFor(log.system)
  const { seconds, handOnly } = rules
  const wearsClip = !!log.kit?.clip || events[log.code]?.pool
  const demoFinish = handOnly ? { hand: 18.53 } : wearsClip
    ? { clip: 14.15, mask: 12.85, hand: 11.65, voice: 10.63 }
    : { mask: 13.98, hand: 12.59, voice: 11.02 }
  const demoPad = log.demo && raceLimit(events[log.code]?.speedEvent, 'Competition', log.system)
  const stamps = hasSurface && !demoPad ? (log.demo ? demoFinish : log.surface) : null
  // Older logs recorded a single action for both pieces of equipment.
  const clipAt = handOnly ? undefined : stamps?.clip ?? (wearsClip ? stamps?.mask : undefined)
  const action = signals(stamps?.mask, stamps?.hand, stamps?.voice, rules, clipAt)
  const spoken = Number.isFinite(action.voice)
  const lastAction = handOnly ? action.sign : action.voice
  const completed = Number.isFinite(lastAction)
  const stamp = completed ? (handOnly ? stamps.hand : stamps.voice) : stamps?.end
  const stop = stamps ? clamp(seconds - (stamp ?? 0), 0, seconds) : 0
  const warned = warningsIn(log), track = readTrack(log.film)
  // The latest sample: the prompt, a warning too brief to read, and the
  // player's own input. Null where the log doesn't say.
  const seen = { prompt: 0, missed: '', input: null as { held: boolean | null, urge: string } | null, look: null as ReturnType<typeof track.look> }
  const end = surfaced + (completed ? lastAction + afterword(log.mode) : stamps ? stop : hasSurface ? 0.69 : 0)
  function sample(d, now) {
    d.rules = rules
    d.card = log.card
    d.returnCue = seen.prompt = 0
    seen.missed = ''
    seen.input = seen.look = null
    d.turnForm = log.turnForm ?? 1
    // A replay always shows the form used to earn that card. Older
    // films predate graded poses, so keep their original full reach.
    d.form = log.training?.initial ?? log.form ?? 1
    inspect(d, log.film, clamp(now, 0, finish))
    d.haze = d.deepStrain = 0
    d.load = 0
    if (Number.isFinite(log.trace?.[0]?.[3])) {
      // Replay the recorded pulse, including on a backward seek. Use the
      // last sample at or before the frame, even after a long pause.
      let i = Math.max(0, Math.min(Math.floor(now), log.trace.length - 1))
      while (i > 0 && log.trace[i][0] > now) i--
      while (i + 1 < log.trace.length && log.trace[i + 1][0] <= now) i++
      const a = log.trace[i], b = log.trace[i + 1] || a
      const portion = clamp((now - a[0]) / Math.max(0.001, b[0] - a[0]))
      d.bpm = mix(a[3], b[3], portion)
      if (now > 0 && d.phase !== 'protocol') {
        d.haze = mix(a[4] || 0, b[4] || 0, portion) / 1000
        d.deepStrain = mix(a[5] || 0, b[5] || 0, portion) / 1000
        d.load = mix(a[6] || 0, b[6] || 0, portion) / 100
      }
    } else {
      // Preserve the original soundtrack for legacy recordings.
      d.bpm = 60 / (1.16 - d.drive * 0.18 - (1 - d.energy / 100) * 0.35)
    }
    const last = log.film.at(-1)
    const early = hasSurface && d.pool && (d.sta ? finish : last[1] / 100) + 0.01 < d.target
    d.exitBlend = early ? smooth(1 - (surfaced - now) / 0.95) : 0
    d.deadline = seconds
    d.presentation = d.protocol = 0
    d.rest = log.rest || 0
    d.snorkel = log.snorkel || 0
    d.clipAt = d.maskAt = d.signalAt = undefined
    // From the sign to the words, so the hand can stay up for them.
    d.reply = spoken ? action.voice - action.sign : undefined
    d.count = 0
    d.lens = log.lens && { ...log.lens, waited: log.lens.waited + Math.min(0, now) }
    if (now < 0) {
      d.t = d.d = d.v = d.drive = d.cycle = d.filmPhase = d.best = d.freefall = 0
      d.energy = log.entryReserve ?? 100
      d.phase = 'count'
      d.count = -now
      return d.count <= 2.56 ? 'Final breath' : jump ? 'On the block' : 'Preparation'
    }
    // Exactly what was on screen, in either direction. Earlier films only have
    // the start of each warning: show it until the turn, the plate or the
    // surface, and after a turn at once just long enough to read.
    const warning = warningAt(warned, now)
    if (track?.known(now)) {
      if (now < finish) {
        seen.prompt = track.prompt(now)
        seen.input = { held: track.held(now), urge: track.urge(now) }
        seen.look = track.look(now)
      }
      seen.missed = track.missed(warned, now)
    } else if (warning && (now - warning[0] < 1.2 || (['down', 'swim', 'static'].includes(d.phase) && !d.braking && !d.canQueueTag)))
      seen.prompt = warning[2]
    d.returnCue = cueOf(seen.prompt)
    if (now < finish || !hasSurface) return ''
    if (now < surfaced) {
      d.phase = 'swim'
      return 'Surfacing'
    }
    const elapsed = now - surfaced
    d.phase = 'protocol'
    d.deadline = seconds - Math.min(elapsed, stop)
    d.presentation = Math.max(0, elapsed - stop)
    if (stamps) {
      if (elapsed >= seconds - clipAt) d.clipAt = clipAt
      if (!handOnly && stamps.mask != null && elapsed >= seconds - stamps.mask) {
        d.protocol = 1
        d.maskAt = stamps.mask
      }
      if (stamps.hand != null && elapsed >= seconds - stamps.hand) {
        d.protocol = 2
        d.signalAt = stamps.hand
      }
      if (spoken && elapsed >= stop) d.protocol = 3
    }
    if (padFinish) return 'Pad touch'
    return elapsed >= action.voice
      ? '“I’m OK”'
      : elapsed >= action.sign
        ? 'OK signal'
        : elapsed >= action.mask + .72
          ? (d.gear.clip ? 'Face clear' : 'Mask off')
          : elapsed >= action.clip + .57 ? 'Nose clip off'
            : stamps ? 'Surface protocol' : 'Surface'
  }
  // Index cues by keyframe time. The saved turn timestamp is rounded and
  // can fall just before the first frame that actually shows the tag.
  const cues = []
  for (let t = start + 1; t < 0; t++) cues.push([t, 'tick'])
  cues.push([0, jump ? 'horn' : 'top'])
  let previous
  for (const frame of log.film) {
    const t = frame[0] / 1000
    if (frame[8] > 0 && frame[8] !== previous?.[8]) cues.push([t, 'eq'])
    if (frame[6] !== previous?.[6]) {
      if (frame[6] === 1) cues.push([t, 'plate'])
      if (frame[6] === 4) cues.push([t, 'tag'])
    }
    if (frame[13] != null && previous?.[13] == null) cues.push([t, 'fill'])
    if (frame[9] > 0 && frame[9] !== previous?.[9]) cues.push([t, frame[10] ? 'tag' : 'turn'])
    previous = frame
  }
  if (hasSurface) cues.push([surfaced, 'surface'])
  if (spoken) cues.push([finish + action.voice, 'voice'])
  function effects(audio, from, to) {
    for (const [t, id] of cues) {
      if (t > to) break
      if (t > from) {
        if (id === 'voice') audio.confirm()
        else audio.cue(id)
      }
    }
  }
  return { start, finish, end, sample, hasSurface, padFinish, surfaced, effects, warned, seen }
}

// Compare the same phase in one live rig. Equipment, camera, timing,
// and line load stay fixed when the player changes form or scrubs.
export function techniqueDemo(code: string, training: ReturnType<typeof import('./training.ts').trainingProfile>) {
  const e = events[code], site = e.pool ? 4 : 1
  const kit = loadout(fresh(), e, sites[site]).perks
  const target = e.speedEvent ? 50 * e.speedEvent : code === 'STA' ? 45 : e.pool ? 50 : 30
  const log = demo(code, site, target, kit, 'AIDA', eliteProfile(code))
  const cue = e.style === 'pull' ? 'Watch the lead shoulder reach and the hips follow.' :
    e.style === 'mono' ? 'Watch the shoulders dip before the hips and the blade follow.' :
    e.style === 'bare' ? 'Watch the hands meet and the heels settle into glide.' :
    e.style === 'static' ? 'Watch the hands and knees settle during the hold.' :
    e.style === 'bi' && code !== 'VWT' ? 'Watch the knee bend and the width of each kick.' :
    'Watch the legs settle into line during the ride.'
  const start = log.film.find(row => code === 'STA' ? row[0] >= 4000 : row[1] >= 530)[0] / 1000
  const last = log.film.find(row => row[1] >= (e.pool ? 4100 : 1650))
  return { ...log, preview: true, study: { cue, form: fitness(training, code).technique,
    start, end: last ? Math.min(last[0] / 1000, start + 10) : start + 10 } }
}

const lookingAt = (look: { yaw: number, pitch: number } | null) => !look || Math.hypot(look.yaw, look.pitch) < .12 ? '' :
  ' · Looking ' + (Math.abs(look.pitch) > Math.abs(look.yaw) ? look.pitch < 0 ? 'up' : 'down' : look.yaw < 0 ? 'right' : 'left')

// Small ticks under the slider. They follow it when the speed graph zooms in.
function timeMarks(slider: HTMLInputElement, times: [label: string, at: number | undefined][]) {
  const shown = times.filter(([, at]) => Number.isFinite(at))
  if (!shown.length) return
  const strip = document.createElement('div')
  strip.className = 'timeMarks'
  strip.setAttribute('role', 'img')
  strip.setAttribute('aria-label', shown.map(([label, at]) => label + ' at ' + clock(at)).join(', '))
  strip.innerHTML = shown.map(([label]) => '<i class="' + label.toLowerCase() + '"></i>').join('')
  slider.after(strip)
  let range = ''
  return { place() {
    if (range === (range = slider.min + ' ' + slider.max)) return
    const from = +slider.min, span = +slider.max - from
    shown.forEach(([, at], i) => {
      const tick = strip.children[i] as HTMLElement, u = (at - from) / span
      tick.hidden = u < 0 || u > 1
      tick.style.setProperty('--u', String(u))
    })
  } }
}

// Read the articulated joints after the solve, including a paused seek.
function formReadout(s: Dive, { arms, legs, suit }: DiveScene['player']) {
  const degrees = (radians: number) => Math.round(Math.abs(radians) * 180 / Math.PI) + '°'
  const left = V(), right = V()
  if (s.code === 'FIM') {
    const forward = left.set(0, 0, 1).applyQuaternion(suit.bones.Spine2.q)
    const shoulder = Math.atan2(forward.x, forward.z)
    const span = Math.max(...arms.map(a => a.fingers[2][2].to.y)) - Math.min(...legs.map(l => l.toes.to.y))
    return 'Reach ' + span.toFixed(2) + ' m  ·  Shoulder roll ' + degrees(shoulder)
  }
  const bend = Math.max(...legs.map(l => left.subVectors(l.b, l.a).angleTo(right.subVectors(l.c, l.b))))
  if (s.sled) return 'Knee bend ' + degrees(bend) + '  ·  Ankles ' +
    Math.round(100 * legs[0].c.distanceTo(legs[1].c)) + ' cm apart'
  const gap = arms[0].c.distanceTo(arms[1].c)
  return 'Knee bend ' + degrees(bend) + '  ·  Wrists ' + Math.round(gap * 100) + ' cm apart'
}

export function playFilm(host, state, log, done, bindSound,
  bookmark?: (time: number, camera: ReplayCamera, paused: boolean, graph?: SpeedGraph) => void) {
  const s = new Dive({
    code: log.code,
    target: log.target,
    site: sceneSite(sites[log.site], log.weather),
    perks: log.kit,
    breath: log.breath,
    system: log.system,
    // The people in the water depend on whether the dive was judged.
    mode: log.mode,
  })
  // Meet the same teams on the water as during the dive. Night dives from
  // before there was company after dark stay as they were.
  s.company = { visit: 0, night: -1, ...log.preview && { tour: true }, ...log.company }
  const initial = replayCamera(log.camera ?? (log.broadcast ? 'broadcast' : log.finishPreview && s.pool ? 'chase' : 'side'))
  const copy = { ...state, lighting: log.lighting || state.lighting,
    headTorch: log.headTorch ?? (log.preview ? state.headTorch : true), view: initial.view }
  const study = log.study
  const track = timeline(log)
  const { finish, sample, effects } = track
  // The recorded glance through the mask, on top of the viewer's own.
  const ahead = { yaw: 0, pitch: 0 }
  let glance = ahead
  const lookAs = (to: typeof ahead) => {
    scene.yaw += to.yaw - glance.yaw
    scene.pitch += to.pitch - glance.pitch
    glance = to
  }
  const lengthCue = Number.isFinite(log.cue?.contact)
  const loggedTime = track.padFinish ? raceClock(log.time ?? finish) : !log.preview && log.card && (log.race || s.sprint
    ? raceClock(log.time) : splitClock(log) ?? clock(log.time))
  const start = study?.start ?? track.start, duration = study?.end ?? track.end
  const hasSurface = !study && track.hasSurface
  let form = study?.form
  let rate = 1,
    now = log.tryFin ? 4.2 : log.highlight ? Math.max(0, log.coast.start - 1.6) : start,
    running = !((log.ascentPreview || log.finishPreview) && log.paused),
    animation = 0,
    last = performance.now(),
    resumeFilm = false,
    resumeOrbit = false,
    // A time-driven orbit would show different angles of the same wall.
    cinematic = initial.orbit || (!log.preview && !log.broadcast && !log.cue)
  // Keep the whole film available for scrubbing, but open the shared
  // finish just before the camera begins moving alongside the athlete.
  if (log.finishPreview && hasSurface) now = Math.max(0, finish - (s.pool ? 8 : 6))
  let atTime = lengthCue ? log.cue.contact : Math.max(0, finish / 2)
  if (!s.pool) {
    const turn = log.film.find((x) => x[6] === 1 || x[6] === 2 || x[9] > 0)
    if (turn) atTime = turn[9] > 0 && !turn[10] ? Math.max(0, turn[9] / 100 - .45) : turn[0] / 1000
  }
  if (log.ascentPreview) now = Math.max(0, atTime - 1.65)
  // Surface protocol runs after the measured dive time. A shared
  // frame can land anywhere in that sequence, including the OK sign.
  if (Number.isFinite(log.cueAt)) now = clamp(log.cueAt, 0, duration)
  if (study) now = start
  // Constructing a scene renders a warm-up frame at local time zero.
  // A direct link can start halfway through the dive. Anchor unrecorded
  // visits to the countdown so a seek and continuous playback agree.
  s.company.lead ??= Math.max(0, -track.start)
  sample(s, now)
  if (study) s.form = form
  const scene = new DiveScene(host, s, copy)
  const trackSide = log.ascentPreview && !log.early && !log.delay && !log.hold && s.code !== 'CNF' && s.code !== 'FIM'
  let sidePreview = trackSide && !initial.fin && !cinematic, appliedYaw = 0
  if (study) {
    scene.formStudy = true
    scene.distance = s.pool ? .87 : 1.01
    scene.yaw = s.pool ? -.28 : s.code === 'FIM' ? .24 : -.15
  } else if (log.ascentPreview) {
    if (copy.view === 0) {
      scene.yaw = appliedYaw = sidePreview ? ascentYaw(s, finish - now, scene.camera.aspect) : 0
      scene.distance = 1.01
    }
  } else if (log.preview && !log.finishPreview && copy.view === 0) scene.pitch = s.site.id === 0 ? -0.53 : s.site.feature === 'wreck' ? -0.27 : -0.07
  const standard = log.ascentPreview && !log.hold && !log.delay && !log.early
  const comparePace = standard && paceComparison(log.code,log.target)
  const compareBlade = standard && s.code === 'VWT'
  host.insertAdjacentHTML(
    'beforeend',
    '<div class="shade"></div><div class="film"><div class="diveHead"><div><div class="label">' +
      (study ? 'Technique' : log.tryFin || log.tryFloat
        ? 'Gear preview'
        : log.preview
          ? log.hold ? 'Demo · ' + log.hold + ' s hold'
            : log.delay ? 'Demo · ' + log.delay + ' s delay'
            : log.early ? 'Early turn'
            : log.ascentPreview ? 'Elite demo' : log.finishPreview ? 'Surface finish' : 'Site preview'
          : log.demo
            ? 'Demonstration'
            : log.highlight
              ? 'Glide · ' + log.coast.metres.toFixed(2) + '&nbsp;m'
              : 'Dive replay') +
      '</div><strong>' +
      (study ? s.code : log.early ? s.code + ' · ' + log.early + '&nbsp;m<br>' + s.site.name
        : log.tryFin || log.tryFloat || s.site.name + ' · ' + s.code) +
      '</strong><small id="filmFocus"></small>' +
      (comparePace || compareBlade ? '<div class="returnChoices">' +
        (comparePace ? '<button type="button" id="returnPace" aria-label="Relaxed ascent" aria-pressed="' + !!log.relaxed +
          '" title="Compare the same return with a different stroke rhythm">' + (log.relaxed ? 'Relaxed' : 'Race pace') + ' ⇄</button>' : '') +
        (compareBlade ? '<button type="button" id="returnBlade" aria-label="Monofin ascent" aria-pressed="' + (s.e.style === 'mono') +
          '" title="Compare the same return with different fins">' + returnBlade(s.gear) + ' ⇄</button>' : '') +
        '</div>' : '') +
      '</div><div class="filmTrack"><small id="filmInput"></small><small id="filmMissed"></small></div><div class="row">' +
      (s.e.style === 'mono'
        ? '<button class="chip" id="bladeView" aria-label="Fin camera" aria-pressed="false">Fin</button>'
        : '') +
      photoButton +
      broadcastButton +
      '<button id="orbit" class="chip selected">Orbit</button>' +
      '<button id="playSound" class="icon" aria-label="Sound" aria-keyshortcuts="M"></button>' +
      '<button title="Camera" aria-label="Change camera" class="icon" id="filmCam">' +
      icon('camera') +
      '</button><button id="exitFilm" aria-label="Close replay" class="icon close">' +
      icon('close') +
      '</button></div></div><div class="scrub' + (study ? '' : s.pool ? ' laneTransport' : ' transport') + '">' +
      (study ? '<div class="formChoices" role="group" aria-label="Compare technique">' +
        ['Beginner', 'You · ' + Math.round(study.form * 100) + '%', 'Expert'].map((label, i) =>
          '<button data-form="' + i + '" aria-pressed="' + (i === 1) + '">' + label + '</button>').join('') +
        '</div><p class="formCue">' + study.cue + '</p>' : '') +
      '<div class="spread"><strong id="readout"></strong><small id="filmStat"></small></div><input aria-label="Replay position" type="range" min="' +
      start +
      '" max="' +
      duration +
      '" value="' +
      now +
      '" step="0.01"><div class="spread"><div class="row"><button aria-label="Pause replay" class="icon" id="run">' +
      icon('pause') +
      '</button><button class="chip" id="filmSpeed">' +
      rate +
      '×</button><button id="keyframe" class="chip">' +
        (study ? 'Restart' : lengthCue ? (atTime ? 'Wall' : 'Start') : s.pool ? 'Midpoint' : 'Turn') +
      '</button>' +
      (hasSurface ? '<button class="chip" id="surfaceAt">' + (track.padFinish ? 'Finish' : 'Surface') + '</button>' : '') +
      '</div><div id="stamp"></div></div></div></div>',
  )
  const get = (x) => host.querySelector(x),
    slider = get('input')
  const graph = study || s.sta || log.tryFloat || log.tryFin ? undefined :
    bindSpeedTrace(get('#readout'), slider, log.film, start, duration, log.graph, () => { mark(); wake() })
  const turnedAt = log.film.find(x => x[6] === 1 || x[6] === 2 || (x[9] > 0 && !x[10]))
  const marks = study || log.preview ? undefined : timeMarks(slider, [
    ['Warning', track.warned?.[0]?.[0]],
    ['Turn', s.pool ? undefined : turnedAt?.[9] > 0 ? turnedAt[9] / 100 : turnedAt?.[0] / 1000],
  ])
  const onAir = broadcastDisplay(scene, true)
  const strip = get('.film')
  const cue = log.cue
  const cueHeading = cue && cue.source + ' · ' + cue.label.replace(/(\d+)–(\d+) m/, '$1\u2060–\u2060$2\u00a0m')
  if (study) strip.insertAdjacentHTML('beforeend', '<div id="formReadout"></div>')
  const shade = get('.shade')
  // The browser can restore a cached page without a second visibility
  // event. Park only the mixer, leaving pause and seek under user control.
  const lifecycle = new AbortController()
  let parked = false
  const output = bindSound(() => running && !parked)
  watchPlay({
    signal: lifecycle.signal,
    active: () => !parked,
    pause(hidden: boolean) {
      parked = hidden
      output.sync()
    },
    releaseKeys() {},
  })
  let lastHeard
  let visibleUntil = performance.now() + 3200
  const reveal = () => {
    visibleUntil = performance.now() + 2800
    strip.classList.remove('quiet')
  }
  strip.insertAdjacentHTML('beforeend', revealButton)
  strip.querySelector('.showControls').onclick = reveal
  host.addEventListener('pointermove', reveal)
  host.addEventListener('pointerdown', reveal)
  host.addEventListener('focusin', reveal)
  // Nothing moves on a paused frame. Redraw it only after input, resize or
  // completion of the background texture request, including while scrubbing.
  let alive = true
  function wake() {
    if (!alive || animation) return
    last = performance.now()
    animation = requestAnimationFrame(frame)
  }
  // Keep the hands above the graph without reading layout every frame.
  const bar = get('.scrub')
  const resize = new ResizeObserver(() => {
    const bottom = host.getBoundingClientRect().bottom
    const box = bar.getBoundingClientRect()
    scene.reviewInset = graph?.visible() && box.width > host.clientWidth * .51
      ? clamp((bottom - box.top) / Math.max(1, host.clientHeight)) : 0
    wake()
  })
  resize.observe(host)
  if (graph) resize.observe(bar)
  scene.horizon.onLoad = wake
  scene.sea.onLoad = wake
  const clip = clipRecorder(scene, play, () => {
    if (now >= duration) now = start
    play(true)
  })
  function play(value) {
    wake()
    if (!value) {
      clip?.stop()
      scene.budget.suspend()
    }
    running = value
    // Scrubbing and changing cameras redraw a paused still on demand.
    // Counting these frames would report the player's input rate as FPS
    // and lower Auto resolution while they inspect a single stroke.
    scene.budget.measuring = running
    output.sync()
    reveal()
    get('#run').innerHTML = icon(running ? 'pause' : 'play')
    get('#run').setAttribute('aria-label', running ? 'Pause replay' : 'Play replay')
  }
  function mark() {
    // Public dive times start at zero, after the short countdown.
    bookmark?.(Number(Math.max(0, now).toFixed(2)), cameraName(copy.view, cinematic, !!scene.followFin),
      !running, graph?.mode())
  }
  // Public previews own a fresh kit. Never change a save or rewrite the
  // recording in the logbook when comparing strokes from the same turn.
  function compareReturn(blade: boolean) {
    if (clip?.busy) return
    const mono = blade ? s.e.style !== 'mono' : s.e.style === 'mono'
    location.hash = address('ascent', { ...log, relaxed: blade ? log.relaxed : !log.relaxed,
      vwtMono: s.code === 'VWT' && mono ? 1 : 0,
      cueAt: undefined, paused: false, graph: graph?.mode(),
      camera: cameraName(copy.view, cinematic, mono && !!scene.followFin) })
  }
  if (comparePace) get('#returnPace').onclick = () => compareReturn(false)
  if (compareBlade) get('#returnBlade').onclick = () => compareReturn(true)
  function toggle() {
    if (now >= duration) now = start
    play(!running)
    mark()
  }
  function seek(v, save = true) {
    now = clamp(v, start, duration)
    play(false)
    if (save) mark()
  }
  function orbit(on) {
    wake()
    cinematic = on
    if (on) sidePreview = false
    get('#orbit').classList.toggle('selected', on)
    if (on) copy.view = 0
  }
  function follow(enabled) {
    if (clip?.busy) {
      play(false)
      return
    }
    const button = get('#bladeView')
    if (!button) return
    wake()
    scene.followFin = enabled
    button.classList.toggle('selected', enabled)
    button.setAttribute('aria-pressed', String(enabled))
    copy.view = 0
    scene.reset()
    glance = ahead
    appliedYaw = 0
    sidePreview = trackSide && !enabled && !cinematic
    if (!enabled && log.ascentPreview) scene.distance = 1.01
  }
  if (get('#bladeView')) get('#bladeView').onclick = () => {
    follow(!scene.followFin)
    mark()
  }
  if (log.tryFin || initial.fin) follow(true)
  // A player can check the broadcast while inside the mask, or vice
  // versa. Each shortcut owns its return shot, including manual framing.
  // Keep the automatic tracking offset out of the saved angle so that
  // seeking to the surface during the comparison still follows the face.
  const framing = () => ({
    view: copy.view, fin: !!scene.followFin, orbit: cinematic, sidePreview,
    yaw: scene.yaw - appliedYaw - glance.yaw, pitch: scene.pitch - glance.pitch, distance: scene.distance,
  })
  let outside: ReturnType<typeof framing>, offAir: ReturnType<typeof framing>
  function view(target: number | ReturnType<typeof framing> = (copy.view + 1) % 4) {
    if (clip?.busy) {
      play(false)
      return
    }
    const next = typeof target === 'number' ? target : target.view
    if (target === 2) outside = framing()
    if (target === 3) offAir = framing()
    if (scene.followFin) follow(false)
    orbit(false)
    scene.switchView(next)
    glance = ahead
    // switchView clears the lens transform. Never subtract the old
    // tracking offset from a new first-person or chase camera.
    appliedYaw = 0
    sidePreview = trackSide && next === 0
    if (!next && log.ascentPreview) scene.distance = 1.01
    if (typeof target !== 'number') {
      if (target.fin) follow(true)
      if (target.orbit) orbit(true)
      sidePreview = target.sidePreview
      scene.yaw = target.yaw
      scene.pitch = target.pitch
      scene.distance = target.distance
    }
    reveal()
    mark()
  }
  function broadcast() {
    if (clip?.busy) {
      play(false)
      return
    }
    view(copy.view === 3 ? offAir ?? 0 : 3)
  }
  function key(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || clip?.previewing) return
    reveal()
    if (cameraControls.key(e)) return
    if (e.code === 'Space' && ['speedTrace', 'speedZoom', 'speedFull'].includes(e.target.id)) return
    if (e.code === 'KeyR' && !e.repeat) clip?.toggle()
    if (e.code === 'KeyB' && !e.repeat) broadcast()
    if (e.code === 'Escape') {
      e.preventDefault()
      stop()
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) toggle()
    }
    if (e.code === 'KeyC' && !e.repeat) view()
    if (e.code === 'KeyV' && !e.repeat) view(copy.view === 2 ? outside ?? 0 : 2)
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      if (e.target === slider && graph?.visible()) return
      e.preventDefault()
      seek(now + (e.code === 'ArrowLeft' ? -1 : 1) * 2)
    }
  }
  function stop(switching = false) {
    // A lost context has nothing left to record.
    if (clip?.busy && !scene.renderer.getContext().isContextLost()) {
      if (!switching) play(false)
      return false
    }
    clip?.dispose()
    cameraControls.close()
    alive = false
    host.removeEventListener('pointermove', reveal)
    host.removeEventListener('pointerdown', reveal)
    host.removeEventListener('focusin', reveal)
    resize.disconnect()
    cancelAnimationFrame(animation)
    window.removeEventListener('keydown', key)
    lifecycle.abort()
    scene.dispose()
    host.innerHTML = ''
    done(switching)
    return true
  }
  get('#run').onclick = toggle
  if (hasSurface) get('#surfaceAt').onclick = () => {
    if(scene.followFin) follow(false)
    seek(track.surfaced)
  }
  if (study) {
    const buttons = host.querySelectorAll('[data-form]')
    for (const button of buttons) button.onclick = () => {
      form = [0, study.form, 1][Number(button.dataset.form)]
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      wake()
    }
  }
  get('#keyframe').onclick = () => seek(study ? start : atTime)
  orbit(cinematic)
  get('#orbit').onclick = () => {
    orbit(!cinematic)
    mark()
  }
  get('#filmCam').onclick = () => view()
  get('.broadcastSwitch').onclick = broadcast
  get('#exitFilm').onclick = () => stop()
  get('#filmSpeed').onclick = (ev) => {
    const opts = [0.25, 0.5, 1, 1.5, 2, 4, 8]
    rate = opts[(opts.indexOf(rate) + 1) % opts.length]
    ev.currentTarget.textContent = rate + '×'
  }
  // Record the final position once per drag. Replacing the fragment
  // on every input event can exhaust Safari's history update limit.
  // Mobile WebKit can send input and pointerup without change when
  // tapping the track. Commit once, whichever release event comes first.
  let scrubPending = false
  slider.oninput = () => {
    scrubPending = true
    seek(+slider.value, false)
  }
  function finishScrub() {
    if (!scrubPending) return
    scrubPending = false
    mark()
  }
  slider.onchange = finishScrub
  slider.onpointerup = finishScrub
  slider.ontouchend = finishScrub
  const cameraControls = bindCamera(scene, {
    canMove: () => !clip?.busy,
    canShoot: () => !clip?.busy,
    wake,
    onMove: () => {
      if (cinematic) orbit(false)
    },
    freeze: () => {
      resumeFilm = running
      resumeOrbit = cinematic
      play(false)
      orbit(false)
    },
    resume: () => {
      orbit(resumeOrbit)
      play(resumeFilm)
    },
  })
  window.addEventListener('keydown', key)
  function frame(ts) {
    animation = 0
    const dt = clamp((ts - last) / 1000, 0, 0.12)
    last = ts
    const pace = waterline(s).shot > 0.02 ? Math.min(1, rate) : rate
    const previous = now
    if (running) now = Math.min(duration, now + dt * pace)
    if (study && running && now >= duration) now = start
    const phase = sample(s, now)
    lookAs(ahead)
    if (sidePreview && copy.view === 0 && !cinematic) {
      // The blade's side view would line the escort up with the
      // swimmer's face at the surface. Return to the front over the last
      // few seconds, including on a seek. Keep any manual orbit offset.
      const offset = ascentYaw(s, finish - now, scene.camera.aspect)
      scene.yaw += offset - appliedYaw
      appliedYaw = offset
    }
    if (study) s.form = form
    const audio = output.mixer
    if (audio && running) {
      audio.update(s, state.alarm ?? 10, now - start, lastHeard !== previous)
      effects(audio, previous, now)
      lastHeard = now
    }
    if (cinematic) {
      // Ease back around to the front of the face for the surface sequence.
      const { shot, approach } = waterline(s)
      const away = (1 - shot) * (1 - approach)
      scene.yaw = scene.followFin
        ? Math.sin((now - 4.2) * 0.48) * 1.1
        : (Math.sin(now * 0.156) * 0.81 - 0.24) * away + (1 - away) * Math.sin(now * 0.47) * 0.088
      scene.pitch = Math.sin(now * 0.186) * 0.19 * away
      scene.distance = 0.99 + 0.067 * Math.cos(now * 0.15)
      if(log.tryFloat && now < -3) {
        const tour = smooth((-now-3)/9)
        scene.yaw -= .92*tour
        scene.pitch += .78*tour
        scene.distance += .09*tour
      }
    }
    scene.time = now - start
    if (running) cameraControls.settleGaze(dt)
    if (copy.view === 2 && track.seen.look) lookAs(track.seen.look)
    scene.render(0)
    showExposure(shade, s, copy.view, copy.motion)
    onAir()
    clip?.frame(ts)
    strip.classList.toggle('quiet', running && copy.view === 3 && ts > visibleUntil && !output.waiting)
    host.classList.toggle('above', !!phase)
    const update = (id, text) => {
      const element = get(id)
      if (element.textContent !== text) element.textContent = text
    }
    if (cue) update('.diveHead .label', now >= log.cueAt && now <= cue.end ? cueHeading : cue.source)
    else if (log.finishPreview && s.pool && !s.sta) {
      update('.diveHead .label', phase ? (now < 0 ? 'Preparation' : 'Surface finish') :
        s.phase === 'wall' ? 'Wall turn' : 'Length ' + (s.laps + 1))
    }
    else if (log.ascentPreview && !log.early && !log.delay && !log.hold) {
      const stage = phase ? 'Surface' : s.up ? 'Ascent' : s.phase === 'plate' ? 'Plate'
        : s.d >= s.target - 5 ? 'Approach' : s.freefall > .7 && s.drive < .2 ? 'Freefall' : 'Descent'
      update('.diveHead .label', (log.relaxed ? 'Relaxed · ' : 'Elite demo · ') + stage)
    }
    if (study) update('#formReadout', formReadout(s, scene.player))
    // The words the player saw then, for as long as they still applied.
    const { missed, input } = track.seen, message = titleOf(track.seen.prompt)
    const focus = focusLabel(s.haze)
    update('#filmFocus', focus ? focus + ' · ' + Math.round(s.bpm) + ' bpm' : '')
    // The player's own button, and where they looked if this isn't their view.
    update('#filmInput', !input ? '' : (input.held == null ? '' : (input.held ? '● ' : '○ ') + s.e.action + ' · ') + input.urge + ' urge' +
      (copy.view === 2 ? '' : lookingAt(track.seen.look)))
    update('#filmMissed', missed)
    update(
      '#readout',
      phase || (s.sta ? 'Static' : s.d.toFixed(1) + ' m · ' + Math.abs(s.v).toFixed(2) + ' m/s'),
    )
    update(
      '#filmStat',
      study ? 'Form preview' : now < 0
        ? (s.blockStart ? 'Horn in ' : 'Top in ') + Math.ceil(-now) + ' s'
        : s.blockStart && now < block.kick ? now < block.entry ? 'Go · Block start' : 'Streamline'
        : track.padFinish && now >= finish ? 'Clock stopped'
        : s.phase === 'protocol' && (log.surface || log.demo)
          ? s.rules.name + ' · ' + s.surfaceTime.toFixed(1) + ' s at surface'
          : (log.blackout || log.intervention) && now >= duration - 0.18
            ? (log.blackout ? 'Blackout' : 'Dive stopped') + ' · safety intervention'
            : s.phase === 'wall' && !s.sprint && s.wallTouch != null
              ? 'Wall · ' + Math.max(0, now - s.wallTouch).toFixed(2) + ' s'
            : lengthCue && s.laps && now - s.turnAt < 1.5 ? (s.pushTime < 0 ? 'Turning' : 'Push-off')
            : message && !s.recordedLock ? message + ' · ' + Math.round(s.energy) + '%'
            : s.earlyTurn && turnAge(s) < 1.26 ? 'Early turn'
            : s.recordedLock && s.phase === 'down'
              ? (s.fillEmpty ? 'Mouthfill empty · EQ locked' : 'Mouthfill missed · EQ locked')
              : s.atBottomStop ? s.stopLabel
              : s.sinking ? 'Sinking after the turn ↓'
              : s.fillTime != null && s.phase === 'down'
              ? 'Mouthfill · ' + s.fillPercent + '%'
              : log.coast && now >= log.coast.start && now < log.coast.end
                ? 'Gliding · ' + (now - log.coast.start).toFixed(1) + ' s'
                : Math.round(s.energy) + '% reserve',
    )
    get('#filmStat').classList.toggle('gold', !!message)
    marks?.place()
    // Match the time in public links and the lane camera. The replay
    // can also be scrubbed back into the countdown before official top.
    const origin = bookmark || loggedTime ? 0 : start
    const tenths = graph?.mode() === '10s' && copy.view !== 3 && now >= origin
      ? '.' + Math.floor(10 * (now - origin)) % 10 : ''
    // The logged swim excludes preparation and the surface protocol.
    // Keep both in the scrubber while the readout matches the judged time.
    const elapsed = now < 0 ? '−' + clock(Math.ceil(-now)) : now >= finish ? loggedTime :
      s.blockStart ? raceClock(now) : clock(now) + tenths
    update('#stamp', loggedTime ? elapsed + ' / ' + loggedTime :
      clock(now - origin) + tenths + ' / ' + clock(duration - origin))
    graph?.setTime(now, copy.view === 3)
    slider.value = now
    if (now >= duration && running) {
      play(false)
      mark()
    }
    if (running) animation = requestAnimationFrame(frame)
  }
  if (!running) play(false)
  else wake()
  return (switching = true) => stop(switching)
}
