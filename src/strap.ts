import { smooth } from './engine.ts'
import { V } from './ocean.ts'
import { Quaternion } from 'three'

// TubeGeometry duplicates the final vertex on each ring for the UV seam.
// The same layout survives the hardware batch used by the WebGL scene.
export const bandSegments = 25, bandSides = 6

// Break the seal in front of the face before sweeping the rim sideways.
// Goggles need less clearance in front and peel past the brow sooner.
export const peelProgress = (remove: number) => smooth((remove - .413) / .437)
// Elastic loses tension as it clears the crown, before the hand takes
// the whole weight. Use the same clock when scrubbing a replay.
export const strapSlack = (remove: number) => smooth((remove - .625) / .572)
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
  if (slack > 0) {
    // Without the hood the two runs pinch together and sag toward the
    // bottom of the loop. Keep all four attachment points on the frame.
    const loose = (1 - (1 - slack) ** 3) * free
    const back = smooth((.124 - p.z) / .20)
    // The loop folds in on itself once the frame clears the crown.
    // Let the rear bight fall further than the two sides. Relax the
    // elastic before the carrying hand rotates the whole mask down.
    const sway = Math.sin(slack * Math.PI)
    // The rear loop follows the sideways pull, then drops below the
    // keeper. Curl the two sides instead of swinging them as rigid rods.
    const curl = 4*back*(1-back)
    p.x *= 1 - (.73 + .12*sway) * loose
    p.x -= .044*sway*back*loose*(1-smooth((slack-.57)/.36))
    // The first centimetres hinge down at the buckles. Otherwise the
    // strap hangs across the view through the pane as the wrist rolls.
    p.y -= (.040 + .054*back + .030*sway + .011*curl) * loose * (1.85 - .85*free)
    p.z += (.014 + .032*back + .049*sway*back) * loose
  }
  if (lift >= 1) return p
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
  const stride = bandSides + 1, rings = bandSegments + 1
  const strips = parts.map((mesh) => {
    const { position, normal } = mesh.geometry.attributes
    const rest = Array.from({length:position.count / stride}, (_,i) => {
      const first = i*stride
      return V().fromBufferAttribute(position,first)
        .lerp(V().fromBufferAttribute(position,first+bandSides/2),.5)
    })
    return { position, normal, original:position.array.slice(), normals:normal.array.slice(),
      rest, curve:rest.map(p=>p.clone()) }
  })
  let last = 0, previousSlack = 0, lamp = false
  const p = V(), from = V(), to = V(), q = new Quaternion()
  return (lift, torch = false, slack = 0, frame = peelFrame(lift, false)) => {
    if (lift === last && slack === previousSlack && lamp === torch) return
    last = lift
    previousSlack = slack
    lamp = torch
    for (const { position, normal, original, normals, rest, curve } of strips) {
      // Bend the centreline, then rotate each rubber cross-section to
      // match it. Squeezing each vertex separately flattened the loop
      // to a thread and left its highlights pointing at the hood.
      for (let i = 0; i < rest.length; i++) {
        strapPoint(curve[i].copy(rest[i]), lift, pivot, torch, slack, frame)
      }
      for (let i = 0; i < rest.length; i++) {
        const prev = i%rings === 0 ? i : i-1
        const next = i%rings === bandSegments ? i : i+1
        from.subVectors(rest[next],rest[prev]).normalize()
        to.subVectors(curve[next],curve[prev]).normalize()
        q.setFromUnitVectors(from,to)
        for (let j = i*stride; j < (i+1)*stride; j++) {
          p.fromArray(original,3*j).sub(rest[i]).applyQuaternion(q).add(curve[i])
          position.setXYZ(j,p.x,p.y,p.z)
          p.fromArray(normals,3*j).applyQuaternion(q)
          normal.setXYZ(j,p.x,p.y,p.z)
        }
      }
      position.needsUpdate = normal.needsUpdate = true
    }
  }
}
