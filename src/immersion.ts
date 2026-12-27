import { clamp, smooth, pullContact, type Dive } from './engine.ts'
import { scatter } from './fin-stroke.ts'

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
  return pullContact(d) * d.drive * smooth((d.d - .65) / 1.65) * (1 - smooth(d.freefall || 0)) *
    (1 - brace) * (side === d.pinchSide ? 1 - pinch : 1)
}

// How far ahead of the swimmer an outstretched hand closes on the line.
export const catchReach = 1.22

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
  const within = .94 + .6 * (d.up ? -d.v : d.v)
  let nearer = 0
  // The plate already shortens the reach, by an amount that depends on this one.
  for (let i = 0; i < 8; i++)
    nearer = clamp((d.up ? ascentReach(d, d.d + nearer) : catchReach) - within, 0, .85)
  return nearer
}

export interface Haul {
  // 0 for a light pull with the water, 1 for a launch or a slow climb.
  effort: number
  // Metres added to the catch, fixed for the whole pull.
  reach: number
  // Fraction of a cycle the hand stays on the line past the shoulder.
  carry: number
  // Repeatable variation of this pull, -1..1.
  tone: number
  // Blend into the turn grip when the catch would land at the stopper.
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
  const reach = .018 * scatter(n, 6)
  // Decide at the catch. Rechecking the swimmer's depth during the draw
  // would move a loaded hand from above the ball to below it.
  const gap = d.target - (plant + catchReach + reach)
  const plateGrip = d.up ? 0 : 1 - smooth((gap - .18) / .2)
  // Keep the release close to the end of the draw. A late hand has to
  // cross the moving line to catch up with the shoulder.
  return { effort, tone, reach, plateGrip, carry: .010 + .032 * effort + .002 * scatter(n, 7) }
}
