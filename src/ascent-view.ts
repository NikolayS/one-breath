import { type Dive, smooth } from './engine.ts'

// The phone instruments start at 12vh. The left panel reaches another
// 183px down. On short phones use the extra room below the right one,
// and leave space for the trainer and the three buttons at the bottom.
export function ascentView(dive: Dive, height: number, distance: number, turn: number, reveal: number, shot: number) {
  const short = smooth((695 - height) / 125)
  const top = .12 * height + 188 - 29 * short
  // In a deep event the hint stays in the left column above Kick.
  const bottom = .94 * height - (dive.deepEvent ? 72 : 140)
  const room = Math.max(bottom - top, .30 * height)

  // Fit a whole stroke, never chase the moving hand. In the normal side
  // view the palm is up to 1.8m above the aim, the blade 1.5m below it.
  const lens = height / (2 * Math.tan(26 * Math.PI / 180))
  const reach = 1.8
  const span = reach + (dive.finnedDepth ? 1.5 : .68)
  const fit = Math.max(distance, lens * span / room)
  // On the shortest screens the two-line hint can cover the tag hand
  // before the diver rotates. Start making room on the approach.
  const plate = smooth((640 - height) / 72) * reveal * (1 - turn)
  // Follow the last reach for the line into the gap below the gauges.
  // The waterline shot takes over as the arm folds back to the body.
  const reachLine = turn * smooth((760 - height) / 105) * smooth(shot / .38)
  return {
    lift: turn * Math.max(0, reach - (height / 2 - top) * fit / lens) - .26 * plate + .24 * reachLine,
    side: (.6 * turn + .55 * reachLine) * short,
    // Look up toward the approaching safety. The wider fin shot already
    // includes more of the bright surface over the instruments.
    tilt: turn * (dive.finnedDepth ? .08 : .12),
    widen: 1 + turn * (fit / distance - 1) + .15 * plate,
  }
}
