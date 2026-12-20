// Published envelope of the orange CORE shell. Standoff, wrist and
// swimmer offsets are fitted to our rig, all distances in metres.
export const coreFloat = {
  source: 'https://www.molchanovs.com/products/core-freediving-buoy',
  outer: .70, inner: .50, height: .20, handles: 8, drains: 8,
  shiftX: -.195, shiftZ: .099, gripY: -.0221,
}
export const compactFloat = gear => gear?.buoyModel === 2
export const coreSection = t => {
  // The stiff fabric forms a round-shouldered, nearly vertical collar.
  const arc = x => Math.sign(x) * Math.abs(x) ** .59
  const {outer, inner, height} = coreFloat
  return [(outer+inner)/4 + (outer-inner)/4*arc(Math.cos(t)), height/2*arc(Math.sin(t))]
}
