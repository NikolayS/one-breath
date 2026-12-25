import { smooth } from './engine.ts'
import { V } from './ocean.ts'
import { Float32BufferAttribute, Quaternion, type Vector3 } from 'three'

// TubeGeometry duplicates the final vertex on each ring for the UV seam.
// The same layout survives the hardware batch used by the WebGL scene.
export const bandSegments = 50, bandSides = 8

// Section of the silicone tape at an angle from its inner face: a
// superellipse, flat on both sides with a small radius along each edge.
// The point in metres, then the direction of the surface there.
const squareness = 5.5
export function tapeEdge(angle: number, thick: number, half: number) {
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / squareness)
  const slope = (v: number, size: number) => Math.sign(v) * Math.abs(v) ** (squareness - 1) / size
  const x = -round(Math.cos(angle)), y = round(Math.sin(angle))
  const u = slope(x, thick), v = slope(y, half), l = Math.hypot(u, v)
  return { x: x * thick, y: y * half, u: u / l, v: v / l }
}
// Keep the wide axis upright around the hood, including the bend at the
// nape. Deformation transports this entire section so a slack strap keeps
// its thickness.
export function tapeSection(mesh, halfThickness: number) {
  const { attributes, parameters } = mesh.geometry
  const { path, radius } = parameters
  const across = V(), up = V(), offset = V(), normal = V()
  const place = new Float32Array(attributes.position.count)
  for (let i=0; i<=bandSegments; i++) {
    const p = path.getPointAt(i/bandSegments)
    const tangent = path.getTangentAt(i/bandSegments)
    across.set(tangent.z, 0, -tangent.x).normalize()
    up.crossVectors(tangent, across)
    for (let j=0; j<=bandSides; j++) {
      const { x, y, u, v } = tapeEdge(j*2*Math.PI/bandSides, halfThickness, radius)
      offset.copy(p).addScaledVector(across,x).addScaledVector(up,y)
      normal.copy(across).multiplyScalar(u).addScaledVector(up,v)
      const k = i*(bandSides+1)+j
      attributes.position.setXYZ(k,offset.x,offset.y,offset.z)
      attributes.normal.setXYZ(k,normal.x,normal.y,normal.z)
      // Tells the shader where the moulded grooves run.
      place[k] = .4*y/radius
    }
  }
  mesh.geometry.setAttribute('across', new Float32BufferAttribute(place, 1))
  mesh.userData.elastic = true
}

// Break the seal in front of the face before sweeping the rim sideways.
// Goggles need less clearance in front and peel past the brow sooner.
export const peelProgress = (remove: number) => smooth((remove - .413) / .437)
// Elastic loses tension as it clears the crown, before the hand takes
// the whole weight. Use the same clock when scrubbing a replay.
export const strapSlack = (remove: number) => smooth((remove - .59) / .646)
export function peelFrame(lift: number, goggles: boolean) {
  const arc = Math.sin(Math.PI * lift)
  return {
    x: -.163 * lift * (.37 + .63 * lift),
    y: .112 * lift + (goggles ? .009 : -.014) * arc,
    z: .167 * lift + (goggles ? .019 : .039) * arc,
    yaw: (goggles ? -.39 : -.51) * lift * lift,
  }
}

// As the swimmer lowers the mask the loops lag behind the turn of
// the wrist. Aim the free ends toward world down, retaining some of
// the bend in the silicone. Use elapsed time so a seek needs no history.
export function strapFall(remove: number, root: Quaternion, held: Quaternion) {
  if (remove <= .93) return
  const age = (remove - .93) * 1.11
  const gravity = V(0, -.172, 0).applyQuaternion(root.clone().multiply(held).invert())
  const sway = Math.exp(-3.6 * age) * Math.sin(11.4 * age)
  gravity.x -= .039 * sway
  gravity.y += .137
  gravity.z += .108 - .064 * sway
  return gravity.multiplyScalar(.72 * smooth(age / .46))
}

// In the moving mask's bind coordinates. Lift the elastic behind the head
// before the frame comes forward, then relax it into the carrying hand.
export function strapPoint(p, lift, pivot, torch = false, slack = 0, frame = peelFrame(lift, false), fall?: Vector3) {
  if (lift <= 0) return p
  const free = smooth((0.153 - p.z) / 0.117)
  if (free === 0) return p
  if (slack > 0) {
    // Without the hood the two runs pinch together and sag toward the
    // bottom of the loop. Keep all four attachment points on the frame.
    const loose = 1 - (1 - slack) ** 3
    const u = (.153 - p.z) / .210
    const back = smooth(u)
    const fold = 1 - (1-u)**2
    const sway = Math.sin(slack * Math.PI)
    // When the band clears the crown it recoils toward the frame.
    // The nape moves first, leaving a bow in each length of rubber.
    // The high band has a little farther to slide over the hood.
    const high = p.y > .734 // between the two bands in the bind pose
    const recoil = smooth((slack - (high ? .037 : .016))/.212) *
      (1 - smooth((slack-.253)/.435))
    const bow = 4*u*(1-u)*recoil
    // Let the bottom of the loop turn across the nape smoothly. The
    // two bands swing a little to one side on the initial release.
    p.x *= 1 - .715 * loose * smooth(u/(.61+.18*recoil))
    p.x -= .030*sway*back*loose*(1-smooth((slack-.75)/.22))
    // A round bend at the bottom of each loop. The loose end falls
    // faster once it clears the back of the head.
    p.y -= (.137 + .024*sway) * (.51*fold + .18*back + .31*u) * loose
    p.z += (.153 - .108*fold + .018*sway*back - p.z) * loose
    const pull = recoil*back
    p.y += .012*bow - .025*(1-smooth((slack-.175)/.25))*pull
    p.z += .037*pull - .004*bow
    p.x += .013*pull
    if (fall) p.addScaledVector(fall, back)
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
  const previousFall = V()
  return (lift, torch = false, slack = 0, frame = peelFrame(lift, false), fall?: Vector3) => {
    if (lift === last && slack === previousSlack && lamp === torch &&
        (fall ? previousFall.equals(fall) : previousFall.lengthSq() === 0)) return
    if (fall) previousFall.copy(fall)
    else previousFall.set(0,0,0)
    last = lift
    previousSlack = slack
    lamp = torch
    for (const { position, normal, original, normals, rest, curve } of strips) {
      // Bend the centreline, then rotate each rubber cross-section to
      // match it. Squeezing each vertex separately flattened the loop
      // to a thread and left its highlights pointing at the hood.
      for (let i = 0; i < rest.length; i++) {
        strapPoint(curve[i].copy(rest[i]), lift, pivot, torch, slack, frame, fall)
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
