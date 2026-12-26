import * as T from 'three'

// The nearest place from which a lens that looks along `way` holds every
// point inside a window of the picture, given as left, right, bottom and top
// between -1 and 1. Each point brings the room it needs around it. All of it
// is a chain of sums and limits, so the lens moves as smoothly as the points.
const right = new T.Vector3(), up = new T.Vector3(), Y = new T.Vector3(0, 1, 0)
export function holdAll(points: T.Vector4[], way: T.Vector3, [left, far, low, high]: number[], half: number, aspect: number, out: T.Vector3) {
  right.crossVectors(way, Y).normalize()
  up.crossVectors(right, way)
  const across = (axis: T.Vector3, from: number, to: number, slope: number) => {
    let a = -Infinity, b = Infinity
    for (const { x, y, z, w } of points) {
      const side = axis.x * x + axis.y * y + axis.z * z, ahead = way.x * x + way.y * y + way.z * z
      a = Math.max(a, side + w - to * slope * ahead)
      b = Math.min(b, side - w - from * slope * ahead)
    }
    return { a, b, from: from * slope, to: to * slope, back: (a - b) / ((to - from) * slope) }
  }
  const x = across(right, left, far, half * aspect), y = across(up, low, high, half)
  const back = Math.max(x.back, y.back)
  const middle = ({ a, b, from, to }: typeof x) => .5 * (a - to * back + b - from * back)
  return out.copy(right).multiplyScalar(middle(x)).addScaledVector(up, middle(y)).addScaledVector(way, -back)
}
