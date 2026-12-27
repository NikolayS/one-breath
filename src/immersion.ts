import { clamp, smooth, linePull, pullContact, type Dive } from './engine.ts'
import { scatter } from './fin-stroke.ts'
import { reachSpeed } from './plate-turn.ts'

// How hard this catch has to work. A slow start or a backslide puts
// more weight through the hand than a stroke with lift and speed to spare.
// Derive this from recorded motion so seeking needs no previous frame.
export function catchDemand(d: Dive) {
  const sign = d.up ? -1 : 1
  const speed = sign * d.v
  const opposed = -sign * d.b
  return clamp(.52 + .78 * opposed + .47 * (1 - smooth(speed / 1.22)) -
    .13 * smooth((speed - 1.15) / .52))
}

export function gripWeight(d: Dive, side: number, brace: number, pinch: number) {
  return pullContact(d) * purchase(d) * d.drive * smooth((d.d - .65) / 1.65) * (1 - smooth(d.freefall || 0)) *
    (1 - brace) * (side === d.pinchSide ? 1 - pinch : 1)
}

// How far ahead of the swimmer an outstretched hand closes on the line.
export const catchReach = 1.22

// Distances above the tag plate. Leave room for the whole hand above
// the stopper, then use the free arm for the final support grip below.
const above = .27
// Match the precision of the recorded station, including at the boundary.
const shortGrip = (gap: number) => Math.round(gap * 1000) <= 550

// Choose a real station at the catch. If the current glide will carry
// the shoulders past it during the draw, coast into the turn grip.
// From a slow start the hand can still take a shorter grip above the ball.
export function lastCatch(d: Dive, plant: number) {
  const room = d.target - d.d
  if (room > 2.5) return plant
  // Project through the loaded part of the pull. From a near stop
  // allow for lift or sinking. At speed drag limits the extra travel.
  const glide = smooth((d.v - .18) / .26)
  const sink = d.b
  const falling = Math.max(0, sink) * smooth((d.v + .12) / .12)
  const drift = .66 * d.v + (1 - glide) * (.16 * sink + .24 * falling)
  // Store the actual station in the same coordinates as an ordinary
  // catch. No camera history or extra state on the replay is needed.
  if (room - drift < .62 + .14 * glide)
    return d.target + clamp(.64 - room + Math.min(0, drift), .073, .44) - catchReach
  return Math.min(plant, d.target - above - catchReach)
}

// The recorded plant distinguishes the two grips, including on a seek.
function turnCatch(d: Dive) {
  return !d.up && d.plantDepth + catchReach > d.target
}

// Let the supporting arm arrive before the stroke starts loading it.
export function approachRate(d: Dive, phase: number) {
  if (d.up || phase > .11) return 1
  const room = d.target - d.d
  const wait = turnCatch(d)
    ? .82 * smooth((room - .64) / Math.max(.08, .36 * d.v))
    : .25 * smooth((.93 - room) / .3)
  return 1 - wait * (1 - smooth((phase - .09) / .02))
}

// A short draw unloads as the wrist comes past the shoulder. A turn
// grip below the stopper only takes weight once the arm can reach it.
function purchase(d: Dive) {
  const room = d.target - d.d
  if (d.up || d.plantDepth == null || room > 2.1) return 1
  const phase = (d.filmPhase ?? d.cycle) % .5
  const holding = smooth((d.drive - .44) / .22)
  // A long pull can still be unfolding as the free arm reaches for
  // the plate. Do not count the fingers closing or peeling away.
  if (!shortGrip(d.target - d.plantDepth - catchReach)) {
    const seated = smooth((phase - .072) / .013) * (1 - smooth((phase - .228) / .01))
    return 1 - smooth((2.1 - room) / .1) * (1 - holding * seated)
  }
  const seated = smooth((phase - .085) / .014) * (1 - smooth((phase - .205) / .015))
  const working = turnCatch(d) ? smooth((.645 - room) / .07) : smooth((room - .546) / .078)
  const length = 1 - .46 * smooth((1.21 - room) / .56)
  // A palm braking the body cannot also pull it forward. Follow the
  // approach speed right down to contact so decelerating does not start
  // a fresh impulse. A slow or stationary diver can still take a grip.
  const approach = Math.min(1, reachSpeed(room) / .62)
  const brake = smooth((.28 - room) / .09) * smooth((d.v / approach - .15) / .27)
  return holding * seated * working * length * (1 - brake)
}

// The same draw supplies propulsion and costs effort. The player's
// input still controls the arm swing even when no thrust is available.
export function lineDraw(d: Dive) {
  return linePull(d.cycle) * purchase(d)
}

// How far ahead the hand takes the line on the way up. A little closer above the
// plate, while the body unfolds, and closer again after a turn in midwater, where
// the shoulder is still coming up into reach.
export function ascentReach(d: Dive, plant: number, span = catchReach) {
  const first = d.e.style === 'pull' && d.up && !d.tag ? .19 * (1 - smooth((d.best - plant - .5) / .8)) : 0
  return span - Math.max(first, .07 * smooth((plant - d.target + 1.25) / 1.05))
}

// The reach counts on a glide to carry the chest up to the hand as it closes.
// From a standstill there is none, and a diver who has begun to drift back is
// losing ground. Returns how much closer in to take the line.
export function standingCatch(d: Dive) {
  const short = d.up ? 0 : smooth((1.7 - d.target + d.d) / .35) * (1 - smooth(d.v / .55))
  const within = .94 - .08 * short + .6 * (d.up ? -d.v : d.v)
  let nearer = 0
  // The plate already shortens the reach, by an amount that depends on this one.
  for (let i = 0; i < 8; i++)
    nearer = clamp((d.up ? ascentReach(d, d.d + nearer) : catchReach) - within, 0, .85)
  return nearer
}

export interface Haul {
  // Short final grip above the stopper.
  short: boolean
  // 0 for a light pull with the water, 1 for a launch or a slow climb.
  effort: number
  // Metres added to the catch, fixed for the whole pull.
  reach: number
  // Fraction of a cycle the hand stays on the line past the shoulder.
  carry: number
  // Repeatable variation of this pull, -1..1.
  tone: number
  // A support grip below the stopper uses the non-tagging hand.
  plateGrip: number
}

// Shape one pull from its number and the depth it was planted at. Both
// are recorded, so the hand keeps a single station through the draw and a
// replay finds the same pull again from either direction.
export function haul(d: Dive, cycle: number): Haul {
  const n = Math.floor(2 * cycle + 1e-6)
  const plant = d.plantDepth ?? d.d
  const tone = scatter(n, 5)
  const launch = d.up ? 1 - smooth((d.best - plant - 1) / 9) : 1 - smooth((plant - 3) / 7)
  const lift = d.buoyancyAt(plant)
  const against = smooth(((d.up ? -lift : lift) + 6) / 30)
  const effort = clamp(1 - (1 - against) * (1 - .8 * launch) + .11 * tone)
  // Decide at the catch. Rechecking the swimmer's depth during the draw
  // would move a loaded hand from above the ball to below it.
  const gap = d.target - plant - catchReach
  const plateGrip = turnCatch(d) ? 1 : 0
  // Fade the small variation between hands as the station runs out of room.
  const short = !d.up && !plateGrip && shortGrip(gap)
  const reach = .018 * scatter(n, 6) * (d.up ? 1 : smooth((gap - above) / .04))
  // Keep the release close to the end of the draw. A late hand has to
  // cross the moving line to catch up with the shoulder.
  return { effort, tone, reach, plateGrip, short, carry: .010 + .032 * effort + .002 * scatter(n, 7) }
}
