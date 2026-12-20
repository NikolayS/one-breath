// Fictional signals for a single avatar. Neither a blood oxygen estimate nor
// a pace to follow. Heart rate is an output only. Never charge for it twice.
import { updateUrge } from './breath.js'
const approach = (from, target, dt, tau) => from + (target - from) * -Math.expm1(-dt / tau)
const perMinute = 60 / (2 * Math.PI)
export function prepareDiver(d, dt) {
  const swim = d.drift?.speed || 0
  d.surfaceWork = approach(d.surfaceWork, swim, dt, swim > d.surfaceWork ? 2.6 : 6)
  d.breathOffset += dt * extraRhythm(d)
  d.bpm = approach(d.bpm, 65 - 4 * (d.rest || 0) + 34 * d.surfaceWork, dt, 4)
}
function extraRhythm(d) {
  return 0.91 * (d.surfaceWork || 0) - 0.12 * (d.rest || 0)
}
// Keep the existing irregular buoy motion. Use a trailing average for the
// display so that each slight change in chest speed doesn't change the number.
const rhythm = t => t * 1.19 + 0.31 * Math.sin(0.68 * t) + 0.47 * Math.sin(0.35 * t)
export const restPhase = (d, t) => rhythm(t) + (d.breathOffset || 0)
export const recoveryPhase = t => (15 * t + 78 * -Math.expm1(-t / 6)) / perMinute
export function breathingRate(d, t) {
  if (d.phase === 'ready')
    return Math.round(((rhythm(t) - rhythm(t - 6)) / 6 + extraRhythm(d)) * perMinute)
  if (d.phase === 'protocol' || d.recover)
    return Math.round(15 + 13 * Math.exp(-(d.recover ? d.wallTime : d.surfaceTime) / 6))
  return null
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
    : 68 - 24 * immersion + 29 * d.exertion + 24 * d.tension + (d.sprint ? 13 : 0) + 8 * (d.urge || 0) ** 2
  d.bpm = approach(d.bpm, target, dt, target > d.bpm ? 2.4 : 3.8)
}
export function stateLabel(d) {
  if (d.ears >= 1 || d.tension > 0.44) return 'Tense'
  if (d.tension > 0.09) return 'Settling'
  if (d.sta) return Math.abs(d.focus - 0.5) < 0.19 ? 'Steady' : 'Distracted'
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
