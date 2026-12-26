import * as T from 'three'
import { V } from './ocean.ts'

// How a relaxed hand holds the card it takes at the plate: the pad of the thumb on the
// printed face, the side of the index and the middle finger behind it. The other two
// curl along with them. All of it in the axes of the palm, from the wrist: across to
// the thumb, along to the knuckles, out of the palm. The shape was fitted to the skin
// of the hand, so that the fingers touch the card and never each other.
type Direction = [number, number, number]
export const hold: Direction[][] = [
  [[-.119, .866, .486], [-.078, -.296, .952], [-.036, -.876, .480]],
  [[.027, .526, .850], [.018, -.575, .818], [.008, -.929, .369]],
  [[-.020, .464, .885], [-.013, -.671, .742], [-.006, -.969, .245]],
  [[.208, .338, .918], [.137, -.614, .778], [.064, -.992, .111]],
]
// Out of the printed face, the middle of the card between the pads, and the end of the
// bone of the thumb.
const out = V(.653, -.342, .676).normalize()
export const pinch = V(.0293, .1031, .0598)
export const take = { out, pad: V(.0369, .1058, .0720).addScaledVector(out, -.002) }

// Where each discipline comes from: how far the hand is turned on the card, away from
// straight down, and the place of the pinch on it.
const sides: Record<string, { turn: number, at: [number, number] }> = {
  CWT: { turn: .16, at: [-.006, .046] }, CWTB: { turn: .06, at: [-.006, .046] },
  CNF: { turn: .40, at: [-.008, .044] }, FIM: { turn: .40, at: [-.008, .044] },
  VWT: { turn: .06, at: [-.006, .046] },
  NLT: { turn: 1.20, at: [-.012, .046] }, SKA: { turn: 1.20, at: [-.012, .046] },
}
const side = (code?: string) => sides[code ?? 'CWT'] ?? sides.CWT
const basis = (along: T.Vector3, up: T.Vector3) => new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(along, up.clone().cross(along), up))
const fromPalm = basis(V(0, 1, 0).addScaledVector(out, -out.y).normalize(), out).invert()
// The hand in the axes of the card: across, towards its free end, out of the print.
export const palmOn = (code?: string) => {
  const { turn } = side(code)
  return basis(V(Math.sin(turn), -Math.cos(turn), 0), V(0, 0, 1)).multiply(fromPalm)
}
export const inHand = (code?: string) => palmOn(code).invert()
export const pinchOn = (code?: string) => V(...side(code).at, 0)
