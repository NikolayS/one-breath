import * as T from './assets/three.module.min.js'
import { V, mesh } from './ocean.js'
import { clamp, smooth } from './engine.js'

// One deformable tube running from the fitted eye to the line slider.
// Use the sampled pose rather than frame history so scrubbing stays exact.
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
  cord.follow = (eye, slider, dive, turn, rest) => {
    const { target, e } = dive
    const travel = 1 - 2 * turn
    eye.getWorldPosition(a)
    // In motion the slider trails the attachment. Ease through the
    // turn, with hard stops below the bridle and above the stopper.
    const horizontal = Math.hypot(a.x, a.z + .49)
    const load = smooth((-a.y - .55) / 1.3) * (1 - smooth((horizontal - .55) / .45))
    const height = clamp(a.y + .17 * (1 - load) + .72 * travel * load, -target + .14, -.59)
    slider.position.y = height
    slider.rotation.y = -Math.atan2(a.z + .49, a.x)
    b.set(0, height, -.49)
    r.subVectors(b, a)
    const sag = smooth((a.y + 0.57) / 0.5)
    // As the resting hand releases and sweeps across the rim, let
    // the cable peel out over the round tube before bending inwards.
    const lip = .96 * smooth((a.y + .07) / .16) * (1 - smooth((horizontal - .65) / .25))
    side.set(-r.z, 0, r.x)
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
    else side.normalize()
    // End on the near side of the line slider, outside its opening.
    b.x -= .041 * side.z
    b.z += .041 * side.x
    r.subVectors(b, a)
    // Let the first span clear the hip when reclining, or the elbow
    // during mask removal. Underway the waist line runs between the
    // pulling arms and a wrist lead stays outside the equalizing hand.
    // Relax that bow as the athlete pivots around the plate.
    const swim = smooth((dive.d - 1.1) / 1.4) * (smooth(1 - turn / .16) + smooth((turn - .85) / .15))
    const wrap = e.lanyard === 'waist' ? 1.5 * rest - .50 * swim :
      e.lanyard === 'wrist' ? 1.2 * smooth((horizontal - .73) / .24) * sag + .27 * swim : 0
    const slack = (1 - sag) * Math.min(0.135, 0.19 * r.length())
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const u = f * (1 - f)
      const bend = u * sag, slope = (1 - 2 * f) * sag
      const outward = lip * (1 - f) ** 2
      const along = f - bend - outward * u, rate = 1 - slope - outward * (1 - 4 * f)
      center.set(a.x + r.x * along - wrap * u * (1 - f), a.y + r.y * (f + bend) - slack * u, a.z + r.z * along)
      tangent.set(
        r.x * rate - wrap * (1 - f) * (1 - 3 * f),
        r.y * (1 + slope) - slack * (1 - 2 * f),
        r.z * rate,
      ).normalize()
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
