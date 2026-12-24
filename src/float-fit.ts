// Published envelope of the orange CORE shell. Standoff, wrist and
// swimmer offsets are fitted to our rig, all distances in metres.
export const coreFloat = {
  source: 'https://www.molchanovs.com/products/core-freediving-buoy',
  outer: .70, inner: .50, height: .20, handles: 8, drains: 8,
  shiftX: -.195, shiftZ: .099, gripY: -.0221,
  // Extra flexion in radians, thumb to little finger. The cover
  // falls away sooner under the long fingers on the narrow tubes.
  curl: [.0469, .0739, .1243, .0917, -.0022],
}
// The 2bFree outer diameter and top grip count are published. The inner
// cut and contact offsets are fits. Each cover has a different curvature
// under the palm, even when the top of the cover is at the same height.
const covers = {
  2: coreFloat,
  3: { outer: .8, inner: .45, height: .2, handles: 6, drains: 8,
    shiftX: -.15694, shiftZ: .07576, gripY: -.0252,
    curl: [.0305, .0406, .0713, .0564, .005] },
  4: { outer: .73, inner: .48, height: .2, handles: 8, drains: 8,
    shiftX: -.18399, shiftZ: .09228, gripY: -.02295,
    curl: [.0405, .0633, .0969, .0805, .0015] },
}
export const floatCover = gear => covers[gear?.buoyModel]
// Torus major and section radii at the waterline, shared by the
// geometry, the contact shadow and the waves shed by the cover.
export const trainingTube = [.465, .154] as const
export function tubeRadii(gear) {
  const shell = floatCover(gear)
  return shell
    ? [(shell.outer + shell.inner) / 4, (shell.outer - shell.inner) / 4] as const
    : trainingTube
}
export const compactFloat = gear => !!floatCover(gear)
export const coreSection = (t, dimensions = coreFloat) => {
  // The stiff fabric forms a round-shouldered, nearly vertical collar.
  const arc = x => Math.sign(x) * Math.abs(x) ** .59
  const {outer, inner, height} = dimensions
  return [(outer+inner)/4 + (outer-inner)/4*arc(Math.cos(t)), height/2*arc(Math.sin(t))]
}
