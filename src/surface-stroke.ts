import { V } from './ocean.ts'

// Head-up breaststroke. Directions are (out, forward, down) at even
// sixteenths of a cycle. The last two columns turn the palm about the
// forearm, then flex the wrist toward the palm, in radians.
const poses = [
  // Upper arm            Forearm                 Roll   Flex
  [ .01,  .95,  .32,     -.20,   .95,  .187,      .00,  -.14 ], // glide
  [ .10,  .95,  .30,     -.13,   .96,  .196,      .14,  -.12 ],
  [ .26,  .93,  .29,      .05,   .96,  .215,      .46,  -.08 ],
  [ .43,  .88,  .29,      .24,   .93,   .27,      .65,   .00 ], // outsweep
  [ .58,  .78,  .28,      .32,   .90,   .32,      .36,   .09 ],
  [ .72,  .67,  .29,      .19,  .688,   .69,     -.24,   .14 ], // high elbow
  [ .84,  .51,  .29,     -.13,  .198,   .97,     -.81,  .075 ], // press
  [ .76,  .40,  .51,     -.46,   .27,   .84,    -1.55,  -.06 ],
  [ .49,  .23,  .84,    -.485,   .61,   .62,    -1.94,  -.13 ], // insweep
  [ .17,  .19,  .96,    -.365,   .86,   .31,    -1.94,  -.13 ],
  [-.04,  .30,  .95,     -.25,   .96,  -.05,    -1.57,  -.08 ], // narrow recovery
  [-.15,  .58,  .80,     -.18,   .98,  -.12,    -1.01,  -.04 ],
  [-.13,  .83,  .55,     -.15,   .99,   .02,     -.49,  -.06 ],
  [-.05,  .93,  .36,     -.17,   .96,   .20,     -.15,  -.11 ],
  [ .00,  .95,  .32,     -.20,   .95,  .187,     -.04,  -.14 ],
  [ .00,  .95,  .32,     -.20,   .95,  .187,     -.02,  -.14 ],
]

// Rotate water-relative directions into the swimmer's local axes at
// the full head-up pitch used by driftPose.
const pitch = 1.465
const horizontal = Math.sin(pitch), vertical = Math.cos(pitch)

// Interpolate through the wrap with continuous velocity. Preserve bone
// lengths while the elbow stays high and the forearm turns underneath it.
export function surfaceStroke(phase: number, side: number, bank: number) {
  const inside = side * bank
  const step = (phase + 1 + .013 * inside) * poses.length
  const i = Math.floor(step)
  const u = step - i
  const a = poses[(i - 1) % poses.length], b = poses[i % poses.length]
  const c = poses[(i + 1) % poses.length], d = poses[(i + 2) % poses.length]
  const sample = (k: number) => b[k] + .5 * u * (c[k] - a[k] +
    u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + u * (3 * (b[k] - c[k]) - a[k] + d[k])))
  const direction = (k: number) => {
    const forward = sample(k + 1), down = sample(k + 2)
    return V(side * sample(k) * (1 - .12 * inside),
      horizontal * forward - vertical * down, vertical * forward + horizontal * down).normalize()
  }
  return { upper: direction(0), fore: direction(3), roll: sample(6), flex: sample(7) }
}
