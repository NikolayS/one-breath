import { clamp, smooth, type Dive } from './engine.ts'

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

// The last pull ends as the shoulder leaves the line. Share the same
// release across the hand, the cable and its underwater wash. Elapsed
// time keeps a shallow reversal from jumping straight to the float.
export const floatApproach = (depth: number, sinceTurn: number) =>
  smooth(1 - depth / 4.6) * smooth(sinceTurn / 1.45)
export const lineContact = (arrival = 0) => 1 - smooth((arrival - .26) / .42)

export function gripWeight(d: Dive, side: number, brace: number, pinch: number) {
  const contact = d.up ? lineContact(floatApproach(d.d, d.t - d.turnAt)) : 1
  return contact * d.drive * smooth((d.d - .65) / 1.65) * (1 - smooth(d.freefall || 0)) *
    (1 - brace) * (side === d.pinchSide ? 1 - pinch : 1)
}
