import { smooth } from './engine.ts'
import { V } from './ocean.ts'

// Break the seal in front of the face before sweeping the rim sideways.
// Goggles need less clearance in front and peel past the brow sooner.
export const peelProgress = (remove: number) => smooth((remove - .413) / .437)
export function peelFrame(lift: number, goggles: boolean) {
  const arc = Math.sin(Math.PI * lift)
  return {
    x: -.163 * lift * (.37 + .63 * lift),
    y: .112 * lift + (goggles ? .009 : -.014) * arc,
    z: .167 * lift + (goggles ? .019 : .039) * arc,
    yaw: (goggles ? -.39 : -.51) * lift * lift,
  }
}

// In the moving mask's bind coordinates. Lift the elastic behind the head
// before the frame comes forward, then relax it into the carrying hand.
export function strapPoint(p, lift, pivot, torch = false, slack = 0, frame = peelFrame(lift, false)) {
  if (lift <= 0) return p
  const free = smooth((0.153 - p.z) / 0.117)
  if (free === 0) return p
  if (lift >= 1) {
    // Without the hood the two runs pinch together and sag toward the
    // bottom of the loop. Keep all four attachment points on the frame.
    const loose = (1 - (1 - slack) ** 3) * free
    const back = smooth((.124 - p.z) / .20)
    // The loop folds in on itself once the frame clears the crown.
    // Let the rear bight fall further than the two sides. Relax the
    // elastic before the carrying hand rotates the whole mask down.
    const sway = Math.sin(slack * Math.PI)
    p.x *= 1 - (.73 + .12*sway) * loose
    p.y -= (.023 + .061*back + .023*sway) * loose
    p.z += (.014 + .032*back + .021*sway) * loose
    return p
  }
  const c = Math.cos(-frame.yaw),
    s = Math.sin(-frame.yaw)
  let x = p.x - pivot.x,
    z = p.z - pivot.z
  const wx = c * x - s * z + pivot.x + frame.x
  const wz = s * x + c * z + pivot.z + frame.z
  // Lift the loose strap over the crown lamp, leaving the silicone
  // keepers fixed to the frame. wx and wz are in hood coordinates.
  const crown = torch ? .044 * smooth(1 - Math.hypot(wx, Math.max(0, Math.abs(wz - .045) - .046)) / .089) : 0
  const sweep = Math.sin(Math.PI * Math.sqrt(lift))
  const rise = free * (.102 + crown + .024*smooth((.072-p.z)/.13)) * sweep
  const wy = p.y + rise + frame.y
  // The strap slides on an offset hood surface. Only the part behind
  // the silicone keepers is free to leave the lens coordinate system.
  const a = wx,
    b = wy - 0.742,
    d = wz - 0.054
  const q = Math.hypot(a / 0.098, b / 0.14, d / 0.122)
  const stretch =
    Math.max(0, 1 / Math.max(0.2, q) - 1) *
    smooth(lift / 0.078) *
    smooth((1 - lift) / 0.13) *
    smooth((0.153 - p.z) / 0.031)
  p.x += (c * a + s * d) * stretch
  p.y += rise + b * stretch
  p.z += (c * d - s * a) * stretch
  return p
}

export function strapMotion(parts, pivot) {
  const strips = parts.map((mesh) => {
    const attr = mesh.geometry.attributes.position
    return { attr, original: attr.array.slice() }
  })
  let last = 0, previousSlack = 0, lamp = false
  const p = V()
  return (lift, torch = false, slack = 0, frame = peelFrame(lift, false)) => {
    if (lift === last && slack === previousSlack && lamp === torch) return
    last = lift
    previousSlack = slack
    lamp = torch
    for (const { attr, original } of strips) {
      for (let i = 0; i < attr.count; i++) {
        strapPoint(p.fromArray(original, i * 3), lift, pivot, torch, slack, frame)
        attr.setXYZ(i, p.x, p.y, p.z)
      }
      attr.needsUpdate = true
    }
  }
}
