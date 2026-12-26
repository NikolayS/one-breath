import * as T from 'three'
import { bottom } from './habitat.ts'
import type { Planted } from './living-reef.ts'
import type { Refuge } from './red-sea.ts'

// The lens stays this far above the bed. Corals on the tall rocks reach into
// that water, so a swimmer has to go round them as well, half a metre off.
const lensFloor = 1.82, arm = .54
export function coralGuards(corals: Planted[], zone: number, stands: T.Vector3[] = []): Refuge[] {
  const found: Refuge[] = []
  for (const { at, size, matrix } of corals) {
    if (Math.hypot(at.x, at.z) > 25) continue
    const axis = new T.Vector3().setFromMatrixColumn(matrix, 1), tall = axis.length()
    const pos = at.clone().addScaledVector(axis, .5), clearance = Math.max(.5 * tall, .56 * size) + arm
    if (pos.y + clearance < lensFloor - bottom(pos.x, pos.z, zone) - .5) continue
    // A portrait is taken from its own place, close to the reef.
    if (stands.some(o => o.distanceTo(pos) < clearance + .05)) continue
    found.push({ pos, clearance, velocity: new T.Vector3() })
  }
  return found
}
