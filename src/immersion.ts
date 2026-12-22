import { clamp, smooth, pullContact, type Dive } from './engine.ts'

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
