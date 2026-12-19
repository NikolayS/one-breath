import * as T from './assets/three.module.min.js'
import { V, mesh } from './ocean.js'
import { smooth } from './engine.js'

// One deformable tube. The lead descends from the outside of the cuff,
// then turns underneath the float. Under load it pulls nearly straight.
export function lanyard(parent, black) {
  const sides = 6,
    steps = 18
  const geo = new T.CylinderGeometry(0.0037, 0.0037, 1, sides, steps, true)
  const cord = mesh(parent, geo, black)
  cord.frustumCulled = false
  const { position, normal } = geo.attributes
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const a = V(),
    b = V(),
    center = V(),
    r = V(),
    tangent = V(),
    side = V(),
    other = V()
  const rim = Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides
    return [Math.cos(angle), Math.sin(angle)]
  })
  cord.follow = (mount, height) => {
    mount.localToWorld(a.set(-0.059, 0, 0))
    b.set(0, height, -0.49)
    r.subVectors(b, a)
    const sag = smooth((a.y + 0.57) / 0.5)
    side.set(-r.z, 0, r.x)
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
    else side.normalize()
    // End on the near side of the line slider, outside its opening.
    b.addScaledVector(V(r.x, 0, r.z).normalize(), -0.038)
    r.subVectors(b, a)
    const slack = (1 - sag) * Math.min(0.135, 0.19 * r.length())
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const u = f * (1 - f)
      const bend = u * sag,
        slope = (1 - 2 * f) * sag
      center.set(a.x + r.x * (f - bend), a.y + r.y * (f + bend) - slack * u, a.z + r.z * (f - bend))
      tangent.set(r.x * (1 - slope), r.y * (1 + slope) - slack * (1 - 2 * f), r.z * (1 - slope)).normalize()
      other.crossVectors(side, tangent).normalize()
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j
        const [c, s] = rim[j]
        const x = side.x * c + other.x * s,
          y = side.y * c + other.y * s,
          z = side.z * c + other.z * s
        normal.setXYZ(k, x, y, z)
        position.setXYZ(k, center.x + 0.0037 * x, center.y + 0.0037 * y, center.z + 0.0037 * z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  return cord
}
