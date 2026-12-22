import { Matrix4 } from 'three'
import { V } from '../src/ocean.ts'
import { floatCover, tubeRadii } from '../src/float-fit.ts'
import { skin } from './skin.ts'

// Measure points in the moving buoy frame. Compact covers use
// a superellipse, so express their clearance in units of the radial half-width.
export function tubeClearance(gear) {
  const [major, minor] = tubeRadii(gear)
  const cover = floatCover(gear)
  return p => {
    const r = Math.abs(Math.hypot(p.x, p.z) - major)
    const h = Math.abs(p.y - .014)
    return cover
      ? (((r / minor) ** (2/.59) + (2*h / cover.height) ** (2/.59)) ** (.59/2) - 1) * minor
      : Math.hypot(r, h) - minor
  }
}

export function probePalm(world) {
  const gap = tubeClearance(world.dive.gear)
  const { root, suit } = world.player
  const { joints } = suit.mesh.geometry.attributes
  const hand = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.startsWith('RightHand'))
  const points = new Float32Array(hand.length * 3)
  const p = V(), intoTube = new Matrix4()
  return () => {
    root.updateWorldMatrix(true, false)
    world.buoy.updateWorldMatrix(true, false)
    intoTube.copy(world.buoy.matrixWorld).invert().multiply(root.matrixWorld)
    skin(suit, hand, points)
    let min = Infinity
    for (let i = 0; i < points.length; i += 3) {
      p.fromArray(points, i).applyMatrix4(intoTube)
      min = Math.min(min, gap(p))
    }
    return min
  }
}
