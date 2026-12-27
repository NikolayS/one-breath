import type { Vector3 } from 'three'
import { turnAge, clamp, smooth, rulesFor, snorkelLead, snorkelRelease } from './engine.ts'
import { block } from './speed-apnea.ts'

// Sight line from the mouth to the camera. Keep the lens above the
// float or safety diver only when the orbit crosses behind them.
// The feather extends past both sides so a drag never jumps at contact.
export function clearSurface(eye: Vector3, face: Vector3, x: number, z: number, top: number, radius: number) {
  const dx = eye.x - face.x, dz = eye.z - face.z
  const length = Math.hypot(dx, dz)
  if (length < .01) return
  const ox = x - face.x, oz = z - face.z
  const along = (ox * dx + oz * dz) / length
  if (along <= 0) return
  const across = Math.abs(ox * dz - oz * dx) / length
  const near = along - radius
  const feather = .62 + .31 * smooth((length - 1.95) / 1.86)
  const cover = smooth((radius + feather - across) / feather) *
    smooth((length - near + .61) / .61) * smooth(along / .72)
  const rise = Math.max(0, top - face.y) * length / Math.max(.38, near)
  const target = Math.min(1.35, face.y + rise)
  eye.y += cover * Math.max(0, target - eye.y)
}

// A change of side goes through upright. Reversing a half-finished
// transition continues from the current pose, even when leaving the buoy.
export function advanceRest(d, dt) {
  const back = d.reclining && !d.snorkel
  const front = d.snorkeling && !d.rest
  d.rest = clamp((d.rest || 0) + (back ? dt / 2.13 : -dt / (d.drift ? 0.92 : 1.52)))
  d.snorkel = clamp((d.snorkel || 0) + (front ? dt / 2.32 : -dt / snorkelRelease))
}

export function snorkelPose(d) {
  let f = d.snorkel || 0
  if (d.phase === 'count') f = Math.min(f, clamp((d.count - snorkelLead()) / snorkelRelease))
  else if (d.phase !== 'ready') f = 0
  if (d.pool) f *= smooth((d.drift?.away || 0) / .8)
  return {
    tube: smooth(f / .3),
    grasp: smooth(f / .12) * (1 - smooth((f - .3) / .23)),
    prone: smooth((f - .28) / .72),
  }
}

// All action stamps are seconds remaining on the game clock. Key presses
// count immediately. Overlapping gestures play in order on the animation clock.
export function signals(maskAt, signalAt, voiceAt, rules = rulesFor(), clipAt?) {
  const at = (stamp) => rules.seconds - (stamp ?? -Infinity)
  const clip = rules.handOnly ? Infinity : Math.max(0.18, at(clipAt))
  const mask = rules.handOnly ? Infinity : Math.max(Number.isFinite(clip) ? clip + 1.24 : 0.18, at(maskAt))
  const sign = Math.max(rules.handOnly ? 0.18 : mask + 0.9, at(signalAt))
  const voice = rules.handOnly ? Infinity : Math.max(sign + 0.51, at(voiceAt))
  return { clip, mask, sign, voice }
}

// How long the picture stays after the last signal. A judge watches it to
// the end first, then holds up the card.
export const afterword = (mode?: string) => mode && mode !== 'Training' ? 3.6 : 1.31

// The last .94 m of the pose curve carries the fingers from the submerged
// timing pad to the rim. Run that part on time after the touch. A coasting
// swimmer can take many seconds to travel the last metre of the lane.
function speedWall(d) {
  const rise = .39, setup = .86
  const age = Math.max(0, d.t - d.turnAt)
  const overlap = d.laps && age < setup && d.wallTouch != null
    ? clamp(rise - (d.turnAt - d.wallTouch), 0, rise) : 0
  // An immediate push uses the first part of the existing tuck to finish
  // rising. The foot plant and the start of extension stay on the clock.
  const turning = overlap > 0 && age < overlap
  const u = clamp((age - overlap) / (setup - overlap))
  const depart = turning ? d.t : overlap
    ? setup * u + overlap * u * (1 - u) * (1 - 2 * u)
    : Math.min(d.t, age)
  const laps = d.laps - Number(turning)
  const gap = Math.max(0, (laps + 1) * 50 - d.d)
  const final = d.target - d.d < 1e-6
  const time = final ? d.surfaceTime + (d.presentation || 0) :
    turning || (!gap && d.finished && d.wallTouch != null) ? d.t - d.wallTouch :
    d.recover ? d.wallTime : 0
  const f = clamp(time / rise)
  // The fingertips move steadily while they slide up the pad. Ease at
  // either end without a burst of wrist motion on the edge of the rim.
  const slide = f < .1 ? 5 * f * f : f > .9 ? .9 - 5 * (1 - f) ** 2 : f - .05
  const left = gap + .94 * smooth(1 - gap / 5) * (1 - slide / .9)
  return { left, laps, depart, gap, setup, final }
}

// Distance swimmers stay submerged on intermediate turns. A speed swimmer
// can rise to rest at each wall before pushing off again.
export function waterline(d) {
  const ready = d.phase === 'ready' || d.phase === 'count'
  const returningUp = d.up || d.braking
  // A wrong first signal or none at all still ends the dive up here. The
  // window only runs at the surface.
  const surface = d.phase === 'protocol' || (d.finished && (d.protocol > 0 || d.surfaceTime > 0))
  const pad = d.sprint && !d.drift ? speedWall(d) : null
  const jumping = d.blockStart && !d.drift && !d.laps && d.t < block.level
  const depart = pad?.depart ?? (d.sprint ? Math.min(d.t, d.t - d.turnAt) : d.t)
  // A static hold starts with the face. The legs float up behind it.
  const entry = d.sta ? 4.4 : d.pool ? 1.48 : 1.94
  const prep = ready ? 1 : surface ? 0 : jumping ? 1 - smooth((d.t - .82) / .55) : 1 - smooth(depart / entry)
  let remaining = Infinity,
    lift = 1.84
  if (d.pool) {
    const wall = d.sprint ? (d.laps + 1) * 50 : d.target
    remaining = pad?.left ?? Math.max(0, wall - (d.sta ? d.t : d.d))
    lift = d.sta ? 4.2 : d.sprint ? 2.93 : 2.23
  } else if (returningUp) remaining = d.d
  // When the diver turns early, interpolate from the actual entry pose.
  const rotate = returningUp ? smooth(turnAge(d) / 0.64) : 1
  const surfaced = surface && !pad?.final
  const amount = surfaced ? 1 : smooth(1 - remaining / lift) * rotate
  const rising = Math.max(amount, d.exitBlend ?? 0)
  const launch = ready ? 1 : 1 - smooth(depart / (entry + .41))
  const entryShot = jumping ? 1 - smooth((d.t - .74) / 1.04) :
    d.pool && !d.sta ? 1 - smooth(depart / 1.04) : launch
  const shot = surfaced ? 1 : Math.max(entryShot, smooth(1 - remaining / (lift + .72)) * rotate, d.exitBlend ?? 0)
  // Start the camera arc before the athlete lifts their head. A chase
  // view needs more room to come alongside at the end of a pool lane.
  const lane = d.pool ? smooth((10 - remaining) / 8) : 0
  const approach = d.pool
    ? Math.max(rising, lane)
    : surface ? 1 : returningUp ? smooth(1 - remaining / 5.8) * smooth(turnAge(d) / 1.68) : 0
  // A manual finish mid-lane leaves under one second to move out from
  // behind the feet. Finish the arc over the first recovery breath.
  const early = Math.max(0, (d.exitBlend || 0) - lane)
  const settle = surface ? smooth((d.surfaceTime + (d.presentation || 0)) / 1.25) : 0
  const sideline = early ? (early / approach) * (1 - settle) * smooth((depart - .9) / 1.2) : 0
  const returning = d.emerging != null || ((approach > 0 || rising > 0) && !d.recover)
  return { ready, surface, prep, rising, shot, approach, launch, sideline, returning, air: Math.max(prep, rising), depart, pad, jumping }
}

// The descending torso, folded pelvis and legs have different paths.
// Rows give elapsed seconds, pitch, relative hip depth, fore-aft movement,
// outward distance from the line, and the bend at the top of the leg.
// Depth is an offset from the starting waterline until the line takes over.
const duck = [
  [0, -0.072, 0, -1.01, 1.19, 0],
  [0.22, 0.265, 0.075, -0.98, 1.2, -0.09],
  [0.53, 1.23, 0.238, -0.79, 1.22, -0.17],
  [0.78, 1.735, 0.305, -0.48, 1.22, 0.11],
  [1.03, 2.27, 0.25, -0.19, 1.2, 0.56],
  [1.23, 2.61, 0.075, -0.055, 1.17, 0.54],
  [1.47, 2.924, -0.253, 0.01, 1.12, 0.22],
  [1.79, 3.106, -0.827, 0.028, 1.01, 0.025],
  [2.06, Math.PI, -1.39, 0.015, 0.78, 0],
  [2.48, Math.PI, -2.25, 0, 0.25, 0],
  [2.94, Math.PI, -3.05, 0, 0, 0],
]
const derivative = (i, k) => {
  if (i === 0 || i === duck.length - 1) return 0
  return (duck[i + 1][k] - duck[i - 1][k]) / (duck[i + 1][0] - duck[i - 1][0])
}
export function duckDive(d): ReturnType<typeof entryPose> & { vertical?: import('three').Vector3, height?: number } {
  return entryPose(d)
}
function entryPose(d) {
  if (d.pool || d.sled || d.phase === 'protocol' || d.finished || d.t >= 2.94) return null
  const t = Math.max(0, d.t)
  const i = duck.findIndex((row) => row[0] > t) - 1
  const a = duck[i],
    b = duck[i + 1]
  const span = b[0] - a[0],
    u = (t - a[0]) / span
  const value = (k) =>
    a[k] +
    (b[k] - a[k]) * smooth(u) +
    span * u * (1 - u) * ((1 - u) * derivative(i, k) - u * derivative(i + 1, k))
  const blend = d.up || d.braking ? 1 - smooth(turnAge(d) / 0.59) : 1
  const fold = smooth((t - 0.55) / 0.51) * (1 - smooth((t - 1.06) / 0.51))
  return {
    time: t,
    pitch: value(1),
    lift: value(2),
    z: value(3),
    x: value(4),
    hip: value(5),
    fold,
    blend,
    exit: smooth((t - 1.67) / 1.27),
    kick: smooth((t - 1.91) / 0.67),
    release: smooth((t - 0.08) / 0.6),
    flex: smooth((t - 0.84) / 0.38) * (1 - smooth((t - 1.27) / 0.49)),
  }
}
