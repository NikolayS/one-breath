import type { Joint } from '../src/suit.ts'
import { throatLine } from '../src/face.ts'

// Extract the axial part of the relative rotation of two phalanges.
// The joint endpoints alone can't show a fingertip spinning in place.
export function jointRoll(bone: Joint, parent: Joint) {
  const delta = bone.q.clone().multiply(parent.q.clone().invert())
  const axis = bone.unit.clone().applyQuaternion(bone.q)
  const axial = axis.x*delta.x + axis.y*delta.y + axis.z*delta.z
  return 2 * Math.atan2(Math.abs(axial), Math.abs(delta.w))
}

// CPU probe of the GPU's sign-correct dual quaternion skinning, used only in QA.
// Returns packed xyz for sampled vertices without reading pixels back from the driver.
const morph = new WeakMap()
function faceAndChest(position, detail, trait) {
  const key = position.array
  if (morph.has(key)) return morph.get(key)
  function ramp(low, high, value) {
    const f = Math.max(0, Math.min(1, (value - low) / (high - low)))
    return f * f * (3 - 2 * f)
  }
  const a = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(key[3 * i]),
      y = key[3 * i + 1],
      z = key[3 * i + 2]
    const arm = detail.getY(i)
    a[3 * i] = ramp(0.13, 0.36, y) * (1 - ramp(0.43, 0.54, y)) * (1 - arm)
    // The jaw follows weights eased across the mesh, not a band of heights.
    a[3 * i + 1] = trait.getY(i)
    // Match the pressure-dependent neoprene and the taper under hardware in suit.js.
    const sleeve = (x - .515) * .503 - (y - .151) * .485 + (z - .227) * .716
    a[3 * i + 2] = (1 - detail.getW(i)) * (1 - ramp(.47, .55, y)) *
      ((1 - arm) * ramp(.027, .081, Math.abs(y - .09)) + arm * (1 - ramp(-.13, -.055, sleeve)))
  }
  morph.set(key, a)
  return a
}
export function skin(suit, indices = null, buffer?) {
  const { position, weights, joints, normal } = suit.mesh.geometry.attributes
  const foam = suit.uniforms.foamOffset.value, normals = normal.array
  const a = suit.real,
    b = suit.dual
  const { detail, trait } = suit.mesh.geometry.attributes
  const blend = faceAndChest(position, detail, trait)
  const breath = suit.uniforms.inhale.value,
    mouth = suit.uniforms.mouth.value
  const corr = suit.mesh.geometry.attributes.correction.array
  const smile = suit.mesh.geometry.attributes.smile.array,
    relief = suit.uniforms.relief.value
  const { x: qx, y: qy, z: qz, w: qw } = suit.bones.Spine2.q,
    reach = suit.uniforms.reach.value
  const m = indices ? indices.length : position.count
  const out = buffer || new Float32Array(m * 3)
  const n = weights.array,
    idx = joints.array,
    p = position.array
  for (let k = 0; k < m; k++) {
    const i = indices ? indices[k] : k
    let x = 0,
      y = 0,
      z = 0,
      w = 0,
      u = 0,
      v = 0,
      r = 0,
      t = 0
    const h = idx[i * 4] * 4
    for (let j = 0; j < 4; j++) {
      const f = i * 4 + j
      const q = 4 * idx[f]
      const dot = a[q] * a[h] + a[q + 1] * a[h + 1] + a[q + 2] * a[h + 2] + a[q + 3] * a[h + 3]
      const amount = dot < 0 ? -n[f] : n[f]
      x += amount * a[q]
      y += amount * a[q + 1]
      z += amount * a[q + 2]
      w += amount * a[q + 3]
      u += amount * b[q]
      v += amount * b[q + 1]
      r += amount * b[q + 2]
      t += amount * b[q + 3]
    }
    const inv = 2 / (x * x + y * y + z * z + w * w)
    const rib = blend[3 * i] * breath,
      chin = blend[3 * i + 1] * mouth,
      neoprene = blend[3 * i + 2] * foam
    // Above the neck the corrective shapes the safety diver's face instead.
    const head = p[i * 3 + 1] > throatLine, cast = head ? suit.uniforms.rescue.value : 0
    const X = p[i * 3] * (1 + rib * 0.03) + relief * smile[i * 3] + neoprene * normals[i * 3] + cast * corr[i * 3]
    const Y = p[i * 3 + 1] + rib * 0.003 - chin * 0.012 + relief * smile[i * 3 + 1] + neoprene * normals[i * 3 + 1] +
      cast * corr[i * 3 + 1]
    const Z = p[i * 3 + 2] + rib * (p[i * 3 + 2] - 0.03) * 0.061 - chin * 0.003 +
      relief * smile[i * 3 + 2] + neoprene * normals[i * 3 + 2] + cast * corr[i * 3 + 2]
    const ax = y * Z - z * Y + w * X,
      ay = z * X - x * Z + w * Y,
      az = x * Y - y * X + w * Z
    out[k * 3] = X + inv * (y * az - z * ay + w * u - t * x + y * r - z * v)
    out[k * 3 + 1] = Y + inv * (z * ax - x * az + w * v - t * y + z * u - x * r)
    out[k * 3 + 2] = Z + inv * (x * ay - y * ax + w * r - t * z + x * v - y * u)
    const scale = head ? 0 : X < 0 ? reach.x : reach.y
    const dx = corr[i * 3],
      dy = corr[i * 3 + 1],
      dz = corr[i * 3 + 2]
    if (scale && (dx || dy || dz)) {
      const sx = 2 * (qy * dz - qz * dy),
        sy = 2 * (qz * dx - qx * dz),
        sz = 2 * (qx * dy - qy * dx)
      out[k * 3] += scale * (dx + qw * sx + qy * sz - qz * sy)
      out[k * 3 + 1] += scale * (dy + qw * sy + qz * sx - qx * sz)
      out[k * 3 + 2] += scale * (dz + qw * sz + qx * sy - qy * sx)
    }
  }
  // The pads that hold the tag lie flat on it.
  const press = suit.uniforms.press.value, [first, thumb, last] = ['Index1', 'Thumb1', 'Thumb3'].map(name => suit.bones['RightHand' + name].index)
  if (press > 0) for (let k = 0; k < m; k++) {
    const i = indices ? indices[k] : k, own = idx[i * 4], c = suit.uniforms.card.value.elements
    if (p[i * 3] >= 0 || detail.getY(i) <= .5 || own < first || own > last) continue
    const [x, y, z] = [out[k * 3], out[k * 3 + 1], out[k * 3 + 2]]
    const [u, v, w] = [0, 1, 2].map(r => c[r] * x + c[4 + r] * y + c[8 + r] * z + c[12 + r]), side = own >= thumb ? 1 : -1
    const gap = side * (w - .005 * u * u / .0049) - .0028
    if (Math.abs(u) < .034 && Math.abs(v) < .069 && gap < 0 && gap > -.009)
      for (let r = 0; r < 3; r++) out[k * 3 + r] -= side * gap * press * c[4 * r + 2]
  }
  return out
}
