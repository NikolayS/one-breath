import { clamp, mix, smooth } from './engine.ts'
const { cos, floor, imul, PI, sin } = Math
const TAU = 2 * PI

// How hard a fin swimmer has to work, 0..1. Positive buoyancy resists the
// first metres down and ballast resists the way back from the plate. Between
// them the strokes get softer. Everything comes from depth and the turn
// clock, so a replay draws the same stroke in either direction.
export function strokeEffort(d, up: boolean, turn: number) {
  // A turn can come in the middle of a kick. Change over gradually, or the
  // feet jump to the size of the next stroke in one frame.
  const turned = up ? smooth(turn / .9) : 0
  // Drag alone still needs a real kick at neutral buoyancy. A stroke is
  // only soft once the net force starts to carry the swimmer along.
  const load = smooth(((1 - 2 * turned) * d.buoyancy + 6) / 30)
  const launch = 1 - mix(smooth((d.d - 4) / 7), smooth((d.best - d.d - 2) / 9), turned)
  // A correction in freefall is one deliberate kick, never a lazy one.
  const trim = .8 * smooth(d.freefall || 0) * (1 - turned)
  return 1 - (1 - load) * (1 - .8 * launch) * (1 - trim)
}

// A repeatable value in -1..1 for each stroke. No two kicks are quite alike,
// but seeking back to one always finds the same kick.
export function scatter(n: number, channel: number) {
  let h = imul(n + 101 * channel + 7, 0x9e3779b1)
  h = imul(h ^ h >>> 15, 0x85ebca6b)
  return ((h ^ h >>> 13) >>> 0) / 0x80000000 - 1
}
export function strokeTone(cycle: number, channel: number) {
  const n = floor(cycle)
  return mix(scatter(n, channel), scatter(n + 1, channel), smooth(cycle - n))
}

export interface FinStroke {
  // Radians added to the stroke clock. Zero when the legs are parked.
  shift: number
  ribs: number
  pelvis: number
  legs: number
  blade: number
}

// Shape one stroke of the depth disciplines. A soft stroke lengthens into a
// glide before the next chest press. That quiet window runs down the body
// with the wave, so the blade is the last part to finish and to restart.
export function finStroke(cycle: number, power: number, effort: number, mono: boolean, learning: number): FinStroke {
  const phase = TAU * cycle
  // The glide opens up close to neutral, where one kick carries furthest.
  const soft = (1 - effort) ** 2 * (1 - .7 * learning)
  const tone = strokeTone(cycle, 1)
  // A harder kick loads the legs and the blade. The bend of a practised
  // spine hardly grows, but it does relax along with a soft stroke.
  const trunk = mix(1, .87, soft) * (1 + .02 * tone)
  const size = mix(mono ? 1.03 : 1.06, mono ? .87 : .84, soft) * (1 + (mono ? .025 : .045) * tone)
  // One sweep of a monofin or every second pair of bifin kicks.
  const quiet = (lag: number) => mono
    ? 1 - .30 * soft * (.5 + .5 * cos(phase - TAU * lag)) ** 2
    : 1 - .40 * soft * (.5 + .5 * cos(PI * (cycle - lag))) ** 4
  // The ribs load before the legs when a stroke starts from rest. While the
  // input is held the drive is full and this has no effect.
  const onset = (1 - power) * cos(phase - .75)
  const swing = mono
    ? (.05 + .17 * soft) * (sin(phase + PI + .2) + sin(.2))
    : (.02 + .05 * soft) * (sin(2 * phase - 1.13) + sin(1.13))
  return {
    shift: power * (swing + .09 * strokeTone(cycle, 2)),
    ribs: trunk * quiet(-.06) * (1 + .35 * onset),
    pelvis: trunk * quiet(.04) * (1 + .16 * onset),
    legs: size * quiet(.15) * (1 - .34 * onset),
    blade: mix(.94, mono ? 1.14 : 1.08, effort) * quiet(.25) * clamp(1 - .22 * onset),
  }
}
