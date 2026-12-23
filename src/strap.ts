import { smooth } from './engine.ts'
import { V } from './ocean.ts'

// In the moving mask's bind coordinates. Lift the elastic behind the head
// before the frame comes forward, then relax it into the carrying hand.
export function strapPoint(p, lift, pivot, torch = false) {
  if (lift <= 0 || lift >= 1) return p
  const free = smooth((0.153 - p.z) / 0.117)
  if (free === 0) return p
  const c = Math.cos(0.51 * lift),
    s = Math.sin(0.51 * lift)
  let x = p.x - pivot.x,
    z = p.z - pivot.z
  const wx = c * x - s * z + pivot.x - 0.163 * lift
  const wz = s * x + c * z + pivot.z + 0.167 * lift
  // Lift the loose strap over the crown lamp, leaving the silicone
  // keepers fixed to the frame. wx and wz are in hood coordinates.
  const crown = torch ? .044 * smooth(1 - Math.hypot(wx, Math.max(0, Math.abs(wz - .045) - .046)) / .089) : 0
  const rise = free * (0.115 + crown) * Math.sin(Math.PI * Math.sqrt(lift))
  const wy = p.y + rise + 0.112 * lift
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
  let last = 0
  const p = V()
  return (lift, torch = false) => {
    if (lift === last) return
    last = lift
    for (const { attr, original } of strips) {
      for (let i = 0; i < attr.count; i++) {
        strapPoint(p.fromArray(original, i * 3), lift, pivot, torch)
        attr.setXYZ(i, p.x, p.y, p.z)
      }
      attr.needsUpdate = true
    }
  }
}
