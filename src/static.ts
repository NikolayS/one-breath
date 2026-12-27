// Static apnea is held face down at the surface. The lungs keep the shoulders
// up, the arms and shins hang, and a safety diver stays within arm's reach.
// Everything follows the dive clock, so a replay can be scrubbed.
import { clamp, mix, smooth, type Dive } from './engine.ts'

const { PI, sin, cos, asin, floor } = Math
const ramp = (v: number, a: number, b: number) => smooth((v - a) / (b - a))

// The urge to breathe starts past the middle of a long hold and comes faster
// toward the end. Integrate the pace so the beats never shift on a seek.
export function urge(d: Dive) {
  const from = Math.max(35, .56 * d.target), span = Math.max(20, d.target - from)
  const age = d.t - from
  if (!d.sta || age <= 0 || d.phase !== 'static') return 0
  const slow = 1 / 7.4, fast = 1 / 2.5
  const beats = age * slow + (fast - slow) * age * age / (2 * span)
  const beat = beats - floor(beats)
  const pace = mix(slow, fast, clamp(age / span))
  // About half a second of the belly pulling in, however far apart they are.
  const seconds = beat / pace
  return (.45 + .55 * smooth(age / span)) * smooth(seconds / .16) * (1 - ramp(seconds, .18, .62))
}

/** Undo the easing of the waterline, for a steady clock through the way down
 * to the water and the way up: 0 standing at the wall, 1 afloat. */
export const settling = (up: number) => .5 - sin(asin(1 - 2 * clamp(1 - up)) / 3)

/** Place the pelvis between standing at the wall (up = 1) and floating. The
 * face goes in first and the legs follow it up. The way back is the reverse. */
export function floatPose(d: Dive, t: number, up: number, breath: number) {
  const q = settling(up)
  const lying = ramp(q, 0, .62), face = ramp(q, 0, .26), still = ramp(q, .55, 1)
  const flat = PI / 2 - .035
  const angle = mix(-.068, flat, lying)
  // Hang the body from the height of the mouth, which decides the attempt.
  const stand = -.492 + .014 * sin(t * 2.25) + .028 * breath
  const beat = urge(d)
  const float = -.041 + .004 * sin(t * .83) + .003 * sin(t * 1.47 + .6) + .010 * beat
  const level = (y: number, a: number) => y + .70 * cos(a) - .14 * sin(a)
  const mouth = mix(level(stand, -.068), level(float, flat), face)
  return {
    angle: angle + still * (.010 * sin(t * .61) - .014 * beat),
    y: mouth - .70 * cos(angle) + .14 * sin(angle),
    away: mix(.369, 1.27, ramp(q, .04, .72)) + still * .045 * sin(d.t * .087),
    side: still * .05 * sin(d.t * .061 + .4),
    // Feet down first, then round to face the lane.
    facing: 1 - ramp(q, 0, .5),
    turn: still * .05 * sin(d.t * .073 + 1.1),
    roll: still * .03 * sin(t * .53),
  }
}

const judged = (d: Dive) => !!d.opts.mode && d.opts.mode !== 'Training'

/** The safety diver waits beside the head and gives the athlete room to stand
 * up at either end of the hold. The one to answer then comes back closer. With
 * a judge in the next lane to answer, they stay at the athlete's other side. */
export function holdPost(d: Dive) {
  const since = d.phase === 'static' ? d.t - d.target : d.phase === 'protocol' || d.finished ? d.surfaceTime + (d.presentation || 0) : -9
  const early = 1 - smooth((d.exitBlend || 0) * 2)
  const near = ramp(d.t, 1, 4.8) * (1 - ramp(since, -5.2, -1.9)) * early
  if (judged(d)) return { x: mix(-1.03, -.94, near), z: mix(since < -6 ? -22.95 : -22.78, -23.1, near) }
  const back = 1 - ramp(d.t, 0, 1.4) + ramp(since, -1.1, 1.3)
  return { x: 1.01, z: mix(mix(-22.5, -23.12, clamp(back)), -23.1, near) }
}
/** Stand facing whoever the sign is for: the judge in the next lane, or else
 * the safety diver in this one. */
export const facing = (d: Dive) => judged(d) ? 1.08 : .62

/** Outside views of the hold. From the side the lens stays above the water,
 * on the far side of the athlete from the safety diver. The tracking view
 * looks up at both of them from below. The lens starts and ends past the
 * shoulder of the safety diver and never goes round behind them. */
export function holdView(d: Dive, z: number, deck: number, below: boolean, aspect: number,
  hand: { yaw: number, pitch: number, distance: number }) {
  const left = d.phase === 'static' ? d.target - d.t : 0
  const away = ramp(d.t, .5, 7.5) * ramp(left, 3, 9.5) * (1 - smooth(d.exitBlend || 0))
  const tall = ramp(1.25 - aspect, 0, .7)
  const across = below ? 1.92 : mix(2.52, 2.02, tall), other = judged(d)
  const bearing = mix(deck, other ? PI - across : across, away) - hand.yaw
  const rise = below ? clamp(-.42 + hand.pitch, -.95, -.2) : clamp(.36 + hand.pitch, .12, 1.25)
  const reach = (below ? 3.15 : 2.8) * hand.distance * mix(1, 1.42, tall)
  const aim = { x: other ? -.30 : .30, y: below ? -.30 : -.04, z: z + .22 }
  return { aim, x: aim.x + reach * cos(rise) * cos(bearing), y: aim.y + reach * sin(rise),
    z: clamp(aim.z + reach * cos(rise) * sin(bearing), -24.7, 24.7) }
}

/** The deck camera looks past the one who answers, so that the sign and the
 * answer share the picture. For a judge a phone only has room for the nearer
 * shoulder. A safety diver raises a hand toward the athlete's own. Look from
 * far enough round to see one beside the other. */
export const exchangeBearing = (d: Dive, aspect: number) =>
  judged(d) ? mix(1.42, 1.32, ramp(1.25 - aspect, 0, .7)) : 1.6
