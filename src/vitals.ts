// Fictional signals for a single avatar. Neither a blood oxygen estimate nor
// a pace to follow. Heart rate is an output only. Never charge for it twice.
import { updateUrge } from './breath.ts'
import { turnAge } from './engine.ts'
const approach = (from, target, dt, tau) => from + (target - from) * -Math.expm1(-dt / tau)
const perMinute = 60 / (2 * Math.PI)
const resting = d => Math.max(d.rest || 0, (d.snorkel || 0) * (1 - (d.drift?.speed || 0)))
export function prepareDiver(d, dt) {
  const swim = d.drift?.speed || 0
  d.surfaceWork = approach(d.surfaceWork, swim, dt, swim > d.surfaceWork ? 2.6 : 6)
  d.breathOffset += dt * extraRhythm(d)
  d.bpm = approach(d.bpm, 65 - 4 * resting(d) + 34 * d.surfaceWork + 23 * (d.fatigue || 0), dt, 4)
}
function extraRhythm(d) {
  return 0.91 * (d.surfaceWork || 0) - 0.12 * resting(d) + .92 * (d.fatigue || 0)
}
// Keep the existing irregular buoy motion. Use a trailing average for the
// display so that each slight change in chest speed doesn't change the number.
const rhythm = t => t * 1.19 + 0.31 * Math.sin(0.68 * t) + 0.47 * Math.sin(0.35 * t)
export const restPhase = (d, t) => rhythm(t) + (d.breathOffset || 0)
// The last film frame contains both inputs. Use the same effort in an
// out-of-order replay seek as in the live finish, with no new save fields.
export function finishLoad(d: { energy?: number, t?: number }) {
  if (!Number.isFinite(d.energy)) return .5
  const spent = Math.max(0, Math.min(1, (85 - d.energy) / 77))
  const duration = -Math.expm1(-Math.max(0, d.t || 0) / 85)
  return .76 * spent * spent * (3 - 2 * spent) + .24 * duration
}
// Integrate the rate analytically. The pool wall keeps its own rhythm
// because reserve is still changing there between push-offs.
export const recoveryPhase = (t: number, load = .5) =>
  (15 * t + (30 + 96 * load) * -Math.expm1(-t / 6)) / perMinute
export function breathingRate(d, t) {
  if (d.phase === 'ready')
    return Math.round(((rhythm(t) - rhythm(t - 6)) / 6 + extraRhythm(d)) * perMinute)
  if (d.phase === 'protocol' || d.recover) {
    const extra = d.recover ? 13 : 5 + 16 * finishLoad(d)
    return Math.round(15 + extra * Math.exp(-(d.recover ? d.wallTime : d.surfaceTime) / 6))
  }
  return null
}

// Fictional perceptual effects. Use the actual pressure history, so that
// a brief visit, a slow crossing and a missed turn feel different. There
// is no measured oxygen value or real-world onset depth behind this curve.
export function updateExposure(d, dt) {
  if (d.pool || d.phase === 'protocol') return
  const p = Math.max(0, Math.min(1, (d.pressure - 5.4) / 4.8))
  const load = p * p * (3 - 2 * p)
  const plate = d.phase === 'plate'
  if (plate) d.atPlateTime += dt
  // Allow the tag reach, pivot and normal glide. A missed first stroke
  // or hanging on the stopper continues the strain of waiting to turn.
  const waiting = plate ? d.atPlateTime > 1.5 :
    d.up && turnAge(d) > (!d.calm ? 1.5 : d.code === 'FIM' ? 1.9 : 1.7) && d.v > -.08 / d.turnPace
  if (waiting && load > 0) {
    d.deepDelay += dt
    if (plate) d.plateDelay += load * dt
  }
  d.deepStrain = approach(d.deepStrain, waiting ? load : 0, dt, waiting ? 3.5 : 4)
  const target = load * (.42 + .58 * d.deepStrain)
  const tau = target > d.haze ? 14 - 11 * d.deepStrain : 9
  d.haze = approach(d.haze, target, dt, tau)
}

export function focusLabel(haze) {
  return haze >= .54 ? 'Disoriented' : haze >= .24 ? 'Hazy' : ''
}

function opacity(shade, key: string, level: number) {
  const value = String(Math.round(level * 80) / 80)
  if (shade.style.getPropertyValue(key) !== value) shade.style.setProperty(key, value)
}

// A first-person game cue for the reserve meter, distinct from the
// depth haze. Accumulated work changes slowly even during short taps.
// Leave the sightline and HUD clear. No pulse or camera movement.
export function showExposure(shade, d, view, motion = true) {
  const level = view === 3 ? 0 : Math.min(1, Math.max(0, (d.haze - .09) / .72))
  opacity(shade, '--haze', level)
  let dim = 0
  if (view === 2 && motion && !d.drift && !d.pool &&
    (d.phase === 'down' || d.phase === 'plate' || d.phase === 'up')) {
    const spent = Math.min(1, Math.max(0, (32 - d.energy) / 32))
    const load = Math.min(1, Math.max(0, (d.load - .25) / .65))
    const wet = Math.min(1, d.d / 1.3, d.t / 2)
    dim = (.78 * spent * spent * (3 - 2 * spent) + .22 * load * load) * wet
  }
  opacity(shade, '--effort', dim)
}

export function updateVitals(d, dt, effort) {
  const blocked = d.phase === 'down' && d.ears >= 1
  const recovering = d.recover || d.phase === 'protocol'
  if (blocked) d.blockedTime += dt
  d.tension = approach(d.tension, blocked ? 1 : 0, dt, blocked ? 1.1 : 3.2)
  updateUrge(d, dt, effort, recovering)
  const work = Math.min(1.35, effort * d.e.cost * (1 + 0.24 * d.load))
  d.exertion = approach(d.exertion, work, dt, work > d.exertion ? 1.9 : 3.5)
  // A dive response and opposing muscular work both develop over time.
  // A lingering pressure stop causes a separate, transient rise in strain.
  const immersion = 1 - Math.exp(-d.t / 11)
  const target = recovering
    ? 71 + 21 * d.exertion + 12 * (1 - d.energy / 100)
    : 68 - 24 * immersion + 29 * d.exertion + 24 * d.tension + (d.sprint ? 13 : 0) +
      8 * (d.urge || 0) ** 2 + 21 * d.deepStrain
  d.bpm = approach(d.bpm, target, dt, target > d.bpm ? 2.4 : 3.8)
}
export function stateLabel(d) {
  if (d.ears >= 1 || d.tension > 0.44) return 'Tense'
  const focus = focusLabel(d.haze)
  if (focus) return focus
  if (d.tension > 0.09) return 'Settling'
  if (d.sta) return Math.abs(d.focus - 0.5) < 0.19 ? 'Steady' : 'Distracted'
  if (d.lineGlide) return 'Gliding'
  if (d.drive > 0.3) return d.load > 0.75 ? 'High effort' : 'Working'
  return d.exertion > 0.32 ? 'Easing' : 'Steady'
}
// Keep the audible beat in real time at accelerated game speeds. Avoid
// scheduling missed beats after a pause, slow frame or seek.
export function beatPhase(d, dt) {
  d.heartPhase = (d.heartPhase || 0) + dt * d.bpm / 60
  if (d.heartPhase >= 1) {
    d.heartPhase %= 1
    d.heartBeat = (d.heartBeat || 0) + 1
  }
}
