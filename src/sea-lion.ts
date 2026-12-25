import * as T from 'three'
import { common, V, vec } from './ocean.ts'
const { PI, sin, cos, exp, sqrt, abs } = Math
const tau = 2 * PI
const smooth = T.MathUtils.smoothstep

// Local +X points to the nose, +Y is dorsal, +Z the animal's right.
// Profiles in metres: station, back, widest level, belly, half width.
// An eared seal is deepest at the shoulders and tapers to a narrow pelvis.
const cow = [
  [-0.672, -0.003, -0.006, -0.009, 0.003],
  [-0.66, 0.008, -0.006, -0.019, 0.015],
  [-0.62, 0.025, -0.004, -0.034, 0.037],
  [-0.55, 0.05, -0.002, -0.054, 0.065],
  [-0.46, 0.075, 0, -0.075, 0.086],
  [-0.35, 0.1, 0, -0.098, 0.107],
  [-0.23, 0.124, 0, -0.122, 0.127],
  [-0.11, 0.142, 0, -0.142, 0.142],
  [0.01, 0.154, 0, -0.158, 0.152],
  [0.11, 0.159, -0.002, -0.168, 0.157],
  [0.2, 0.156, -0.004, -0.168, 0.154],
  [0.28, 0.146, -0.003, -0.157, 0.141],
  [0.36, 0.131, 0, -0.135, 0.121],
  [0.44, 0.118, 0.006, -0.109, 0.102],
  [0.51, 0.111, 0.012, -0.087, 0.089],
  [0.57, 0.11, 0.017, -0.072, 0.083],
  [0.62, 0.113, 0.021, -0.061, 0.084],
  [0.66, 0.112, 0.023, -0.053, 0.082],
  [0.69, 0.104, 0.022, -0.047, 0.075],
  [0.715, 0.091, 0.018, -0.043, 0.064],
  [0.738, 0.077, 0.012, -0.04, 0.054],
  [0.762, 0.065, 0.006, -0.038, 0.047],
  [0.786, 0.056, 0.002, -0.036, 0.045],
  [0.804, 0.05, 0.002, -0.031, 0.041],
  [0.817, 0.043, 0.005, -0.021, 0.032],
  [0.826, 0.034, 0.01, -0.007, 0.019],
  [0.83, 0.02, 0.014, 0.009, 0.004],
  [0.8303, 0.0145, 0.0145, 0.0145, 0],
]
const male = [
  [-0.672, -0.003, -0.006, -0.009, 0.003],
  [-0.66, 0.009, -0.006, -0.02, 0.016],
  [-0.62, 0.028, -0.004, -0.036, 0.039],
  [-0.55, 0.054, -0.002, -0.057, 0.067],
  [-0.46, 0.082, 0, -0.081, 0.089],
  [-0.35, 0.111, 0, -0.109, 0.114],
  [-0.23, 0.139, 0, -0.138, 0.139],
  [-0.11, 0.163, 0, -0.166, 0.162],
  [0.01, 0.182, 0, -0.19, 0.181],
  [0.11, 0.194, -0.002, -0.207, 0.194],
  [0.2, 0.2, -0.003, -0.215, 0.202],
  [0.28, 0.199, -0.002, -0.213, 0.201],
  [0.36, 0.191, 0, -0.198, 0.19],
  [0.44, 0.179, 0.007, -0.168, 0.17],
  [0.51, 0.168, 0.015, -0.133, 0.146],
  [0.57, 0.164, 0.022, -0.103, 0.122],
  [0.62, 0.167, 0.027, -0.082, 0.106],
  [0.655, 0.165, 0.028, -0.07, 0.096],
  [0.686, 0.15, 0.026, -0.061, 0.086],
  [0.713, 0.123, 0.021, -0.056, 0.075],
  [0.738, 0.095, 0.014, -0.053, 0.066],
  [0.762, 0.075, 0.008, -0.051, 0.06],
  [0.786, 0.063, 0.003, -0.048, 0.057],
  [0.804, 0.056, 0.003, -0.041, 0.051],
  [0.817, 0.048, 0.007, -0.028, 0.039],
  [0.826, 0.038, 0.012, -0.01, 0.023],
  [0.83, 0.022, 0.015, 0.009, 0.004],
  [0.8303, 0.0155, 0.0155, 0.0155, 0],
]
// The harbor seal is a round, neckless spindle with a cat-like face.
const spotted = [
  [-0.64, 0.004, 0, -0.004, 0.003],
  [-0.63, 0.014, 0, -0.014, 0.014],
  [-0.59, 0.034, 0, -0.034, 0.034],
  [-0.52, 0.06, 0, -0.06, 0.06],
  [-0.43, 0.089, 0, -0.09, 0.09],
  [-0.32, 0.119, 0, -0.123, 0.122],
  [-0.2, 0.146, 0, -0.153, 0.152],
  [-0.08, 0.164, 0, -0.174, 0.173],
  [0.04, 0.174, 0, -0.186, 0.185],
  [0.15, 0.176, 0, -0.188, 0.187],
  [0.26, 0.17, 0, -0.18, 0.18],
  [0.36, 0.158, 0.003, -0.163, 0.164],
  [0.45, 0.146, 0.008, -0.14, 0.144],
  [0.52, 0.138, 0.014, -0.119, 0.127],
  [0.58, 0.134, 0.02, -0.101, 0.114],
  [0.625, 0.132, 0.024, -0.088, 0.107],
  [0.66, 0.126, 0.025, -0.079, 0.101],
  [0.69, 0.113, 0.022, -0.073, 0.092],
  [0.713, 0.096, 0.015, -0.068, 0.081],
  [0.733, 0.079, 0.007, -0.064, 0.071],
  [0.752, 0.066, 0, -0.059, 0.065],
  [0.771, 0.056, -0.004, -0.051, 0.059],
  [0.785, 0.048, -0.004, -0.039, 0.049],
  [0.795, 0.037, 0, -0.022, 0.033],
  [0.8, 0.02, 0.006, -0.002, 0.012],
  [0.8015, 0.009, 0.009, 0.009, 0],
]
// Monotone cubic sections. The skin never overshoots between stations.
function loft(rows: number[][]) {
  const n = rows.length
  const slopes = rows.map((row, i) => row.map((_, k) => {
    if (!i || i === n - 1) return 0
    const h0 = row[0] - rows[i - 1][0], h1 = rows[i + 1][0] - row[0]
    const d0 = (row[k] - rows[i - 1][k]) / h0, d1 = (rows[i + 1][k] - row[k]) / h1
    return d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1)
  }))
  return (x: number) => {
    let i = 0
    while (i < n - 2 && x > rows[i + 1][0]) i++
    const h = rows[i + 1][0] - rows[i][0], f = T.MathUtils.clamp((x - rows[i][0]) / h, 0, 1)
    const g = f * f * (3 - 2 * f)
    return rows[i].map((p, k) => k ? p + g * (rows[i + 1][k] - p) +
      h * f * (1 - f) * ((1 - f) * slopes[i][k] - f * slopes[i + 1][k]) : x)
  }
}
const bell = (x: number, at: number, width: number) => exp(-(((x - at) / width) ** 2))

// Facial landmarks. The painted lips and nostrils use the same positions
// as the modelled whisker pads, lids and jaw.
function anatomy(seal: boolean, bull: boolean) {
  const section = loft(seal ? spotted : bull ? male : cow)
  const face = seal
    ? { eye: 0.7, lift: 0.98, wide: 0.0165, tall: 0.0155, corner: [0.724, -0.031], lip: [0.79, -0.02], nose: [0.8, 0.022, 0.0215, 0.02], pad: [0.772, 1.72] }
    : bull
      ? { eye: 0.714, lift: 1.32, wide: 0.0136, tall: 0.0109, corner: [0.733, -0.033], lip: [0.812, -0.016], nose: [0.83, 0.0285, 0.027, 0.0225], pad: [0.789, 1.72] }
      : { eye: 0.71, lift: 1.13, wide: 0.0152, tall: 0.0126, corner: [0.737, -0.0245], lip: [0.812, -0.011], nose: [0.83, 0.0265, 0.0215, 0.019], pad: [0.789, 1.72] }
  // The lips sag below the pads and fade out into the cheek.
  const lips = (x: number) => {
    const f = T.MathUtils.clamp((x - face.corner[0]) / (face.lip[0] - face.corner[0]), 0, 1)
    return T.MathUtils.lerp(face.corner[1], face.lip[1], f) - .0025 * sin(PI * f)
  }
  // Shallow relief under the coat. Angles start at the spine.
  const relief = (x: number, angle: number) => {
    const a = abs(angle), head = smooth(x, .56, .68)
    const eye = face.eye
    let d = -.0052 * bell(x, eye + .008, .021) * bell(a, face.lift + .1, .3)
    d += .0038 * bell(x, eye - .012, .028) * bell(a, face.lift - .42, .24)
    d += .003 * bell(x, eye - .045, .035) * bell(a, 1.72, .4)
    d += (seal ? .0085 : bull ? .0068 : .0052) * bell(x, face.pad[0], .022) * bell(a, face.pad[1], .47)
    // Groove down the middle of the upper lip.
    d -= .0022 * head * bell(a, 0, .3) * bell(x, eye + .035, .03)
    if (!seal) {
      const m = bull ? 1.35 : 1
      // Shoulder blade, upper arm, the hollow behind it and the flank.
      d += m * .008 * bell(x, .165, .085) * bell(a, 1.02, .32)
      d += m * .0125 * bell(x, .255, .075) * bell(a, 1.86, .4)
      d -= m * .011 * bell(x, .055, .055) * bell(a, 2.02, .42)
      d -= m * .006 * bell(x, .33, .04) * bell(a, 1.45, .5)
      // Long back muscles on either side of a shallow furrow.
      d -= .0032 * bell(a, 0, .2) * bell(x, -.05, .28)
      d += .0056 * bell(x, -.47, .1) * bell(a, 1.25, .5)
      if (bull) d += .009 * bell(x, .45, .09) * bell(a, .5, .35) - .006 * bell(x, .53, .03) * bell(a, 2.3, .8)
    } else {
      d += .007 * bell(x, .33, .07) * bell(a, 2.0, .4)
      d -= .006 * bell(x, .21, .05) * bell(a, 2.05, .35)
      d += .004 * bell(x, .4, .05) * bell(a, 2.7, .6)
    }
    return d
  }
  function point(x: number, a: number, lift = 0) {
    const [, top, mid, low, w] = section(x)
    const c = cos(a), s = sin(a)
    const d = relief(x, a) * smooth(.832 - (seal ? .03 : 0) - x, 0, .03) + lift
    let y = mid + (c > 0 ? top - mid : mid - low) * c + d * c
    // The crest is a blade of bone, narrow over the broad cheeks.
    const keel = bull ? .34 * bell(x, .635, .066) * Math.max(0, c) ** 1.5 : 0
    let z = (w * (1 - keel) + d) * s
    // The lower jaw closes inside the upper lip.
    const jaw = smooth(x, face.corner[0] - .035, face.corner[0] + .035)
    if (jaw) {
      const under = jaw * smooth(lips(x) - y, -.002, .006)
      z *= 1 - .105 * under
      y += .0016 * under
    }
    return V(x, y, z)
  }
  // Orthonormal frame on the skin, with u towards the nose and v dorsal.
  function skinFrame(x: number, a: number) {
    const p = point(x, a)
    const u = point(x + .002, a).sub(point(x - .002, a)).normalize()
    const v = point(x, a - .02).sub(point(x, a + .02))
    const reach = v.length() / .04
    v.normalize()
    const n = V().crossVectors(u, v)
    if (n.z * a < 0) n.negate()
    return { p, u, v, n, reach }
  }
  return { section, face, lips, point, skinFrame, relief }
}

function build(low: boolean, seal: boolean, bull: boolean) {
  const body = anatomy(seal, bull), { face, section, point, skinFrame } = body
  const points: number[] = [], normals: number[] = [], coat: number[] = [],
    rig: number[] = [], skin: number[] = [], triangles: number[] = []
  type Vertex = [T.Vector3, T.Color, number, number, number?]
  // One indexed sheet of rings. A closed sheet repeats its first column
  // so the fur coordinates can run all the way around.
  function sheet(rows: number, columns: number, fin: number, vertex: (j: number, k: number) => Vertex, outward?: T.Vector3) {
    const start = points.length / 3, stride = columns + 1
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= columns; k++) {
        const [p, c, u, v, mark = 0] = vertex(j, k)
        points.push(p.x, p.y, p.z)
        coat.push(c.r, c.g, c.b)
        skin.push(u, v)
        rig.push(fin, mark)
        if (!j || !k) continue
        const d = start + j * stride + k, a = d - stride - 1, b = d - stride, e = d - 1
        triangles.push(a, b, e, e, b, d)
      }
    const first = triangles.length - 6 * rows * columns
    const n = Array.from({ length: (rows + 1) * stride }, () => V())
    const q = [V(), V(), V()], m = V(), keep: number[] = []
    for (let i = first; i < triangles.length; i += 3) {
      const ids = triangles.slice(i, i + 3)
      ids.forEach((id, k) => q[k].fromArray(points, id * 3))
      m.crossVectors(q[1].sub(q[0]), q[2].sub(q[0]))
      if (m.length() < 1e-11) continue
      keep.push(...ids)
      for (const id of ids) n[id - start].add(m)
    }
    triangles.length = first
    triangles.push(...keep)
    // Face away from the ring's own centre, or along the socket's axis.
    let facing = 0
    for (let j = 0; j <= rows; j++) {
      const a = n[j * stride], b = n[j * stride + columns]
      b.copy(a.add(b))
      m.set(0, 0, 0)
      for (let k = 0; k < columns; k++) m.addScaledVector(q[0].fromArray(points, (start + j * stride + k) * 3), 1 / columns)
      for (let k = 0; k < columns; k++) facing += outward ? n[j * stride + k].dot(outward) :
        n[j * stride + k].dot(q[0].fromArray(points, (start + j * stride + k) * 3).sub(m))
    }
    const sign = Math.sign(facing)
    for (const v of n) {
      if (v.lengthSq() < 1e-24) v.set(sign, 0, 0)
      v.normalize().multiplyScalar(sign)
      normals.push(v.x, v.y, v.z)
    }
    if (sign < 0) for (let i = first; i < triangles.length; i += 3)
      [triangles[i], triangles[i + 1]] = [triangles[i + 1], triangles[i]]
  }
  const back = vec(seal ? 0x83857d : bull ? 0x3b2a21 : 0x735039),
    flank = vec(seal ? 0xa5a496 : bull ? 0x412d23 : 0x7d5840),
    belly = vec(seal ? 0xbdb9a8 : bull ? 0x372820 : 0x614536),
    throat = vec(seal ? 0xb7b3a2 : bull ? 0x5a4234 : 0x907057),
    tan = vec(bull ? 0x957658 : 0x957454),
    hide = vec(seal ? 0x6b665c : bull ? 0x211a18 : 0x2b2321),
    bone = vec(0xb9a582)
  function pelt(x: number, a: number) {
    const up = cos(a)
    const c = flank.clone().lerp(back, smooth(up, -.1, .75)).lerp(belly, smooth(-up, .15, .85))
    c.lerp(throat, smooth(x, .34, .6) * smooth(-up, -.15, .6) * (bull ? .7 : .85))
    if (!seal) {
      // The muzzle and brow are paler than a wet back.
      c.lerp(tan, (bull ? .5 : .38) * smooth(x, .71, .79))
      if (bull) c.lerp(tan, .86 * bell(x, .642, .062) * Math.max(0, up) ** 1.6)
    }
    // Soft contact shade in the hollows, a little lift on the high points.
    return c.multiplyScalar(1 + T.MathUtils.clamp(body.relief(x, a) * 23, -.3, .12))
  }
  // Extra stations round the face and shoulders at High quality.
  const rows = (seal ? spotted : bull ? male : cow).map(row => row[0])
  const stations: number[] = []
  rows.forEach((x, i) => {
    if (low && x < .05 && x > -.5 && i % 2) return
    stations.push(x)
    if (!low && i < rows.length - 3 && x > -.12) stations.push((x + rows[i + 1]) / 2)
  })
  const sides = low ? 16 : 30
  // Distance along the back in units of the local radius keeps spots and
  // fur clumps the same shape from the pelvis to the crown.
  const along = [0]
  stations.forEach((x, i) => {
    if (!i) return
    const [, top, , under, w] = section((x + stations[i - 1]) / 2)
    along.push(along[i - 1] + (x - stations[i - 1]) / Math.max(.03, (top - under + 2 * w) / 4))
  })
  sheet(stations.length - 1, sides, 0, (j, k) => {
    const a = (k / sides - .5) * tau
    return [point(stations[j], a), pelt(stations[j], a), along[j], a]
  })

  for (const side of [-1, 1]) {
    // A wet eyeball between two lids. The skirt follows the cheek exactly,
    // so the socket has no separate outline.
    const at = skinFrame(face.eye, side * face.lift)
    const lids = low ? [0, .6, .97, 1.13, 1.75] : [0, .42, .75, .96, 1.07, 1.3, 1.9]
    const lift = low ? [.0042, .003, .0008, .0023, -.0006] : [.0046, .0039, .0024, .0004, .0024, .0017, -.0006]
    const around = low ? 10 : 18
    sheet(lids.length - 1, around, 0, (j, k) => {
      const r = lids[j], t = (k / around) * tau
      const u = r * cos(t), v = r * sin(t)
      // Slightly pointed corners. The front one dips towards the nose.
      const rise = v * (1 - .3 * cos(t) ** 4) - .16 * u
      const x = face.eye + u * face.wide * at.u.x, a = face.lift - rise * face.tall / at.reach
      const p = point(x, side * a, seal ? lift[j] * 1.25 : lift[j])
      return [p, pelt(x, a), u, v, 1 + r]
    }, at.n)
    if (!seal) {
      // Small rolled ear flaps lie back along the head. Seals have none.
      const x = bull ? .622 : .628
      const ear = skinFrame(x, side * 1.4), rows = low ? 3 : 5, around = low ? 5 : 8
      const size = bull ? .9 : 1.08
      sheet(rows, around, 0, (j, k) => {
        const u = j / rows, t = (k / around) * tau
        const girth = size * .0082 * (1 - u) ** .6 * (.12 + .88 * smooth(u, 0, .22))
        const p = ear.p.clone().addScaledVector(ear.u, size * (-.041 * u - .002))
          .addScaledVector(ear.n, size * (-.002 + .017 * u - .009 * u * u) + .55 * girth * cos(t))
          .addScaledVector(ear.v, -.011 * u * size + girth * sin(t))
        const c = pelt(x, 1.4).lerp(hide, .25 + .5 * smooth(-cos(t) - sin(t), -.2, 1) + .2 * u)
        return [p, c, u, t, 4]
      })
    }
    // Vibrissae: rows of flat ribbons, turned to the camera in the shader.
    const count = low ? 9 : 22
    const segments = low ? 3 : 5
    function hair(root: T.Vector3, dir: T.Vector3, bend: T.Vector3, length: number, shade: number) {
      const start = points.length / 3
      for (let j = 0; j <= segments; j++) {
        const u = j / segments
        const p = root.clone().addScaledVector(dir, length * u).addScaledVector(bend, length * u * u)
        const tangent = dir.clone().addScaledVector(bend, 2 * u).normalize()
        for (const edge of [-1, 1]) {
          points.push(p.x, p.y, p.z)
          normals.push(tangent.x, tangent.y, tangent.z)
          coat.push(bone.r * shade, bone.g * shade, bone.b * shade)
          skin.push(edge, shade)
          rig.push(0, -u - .001)
        }
        if (j) {
          const d = start + 2 * j
          triangles.push(d - 2, d - 1, d, d, d - 1, d + 1)
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const row = i % 4, col = Math.floor(i / 4) / Math.max(1, Math.ceil(count / 4) - 1)
      const x = face.pad[0] + .018 - .041 * col + .003 * sin(i * 5.1)
      const root = skinFrame(x, side * (face.pad[1] - .3 + .25 * row + .05 * sin(i * 7.7)))
      const length = (.026 + .082 * col) * (.86 + .2 * sin(i * 3.31)) * (bull ? 1.2 : seal ? .94 : 1)
      const dir = root.n.clone().multiplyScalar(.62).addScaledVector(root.u, -.5 - .3 * col)
        .addScaledVector(root.v, -.06 - .13 * row).normalize()
      const bend = V(-.3 - .1 * sin(i * 2.3), -.1 + .06 * sin(i * 4.7), -.05 * side)
      hair(root.p.addScaledVector(root.n, -.001), dir, bend, length, .8 + .2 * sin(i * 11.3))
    }
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const root = skinFrame(face.eye + .008 - .009 * i, side * (face.lift - .36))
      hair(root.p, root.n.clone().addScaledVector(root.u, -.9).normalize(), V(-.25, .02, 0), .024 + .005 * i, .5)
    }
    limb(side)
  }

  // Fore and hind flippers. Coordinates run chordwise from the trailing to
  // the leading edge and outward from the joint.
  function limb(side: number) {
    const girth = section(.2)[4]
    const span = low ? 9 : 15, half = low ? 4 : 7
    sheet(span, 2 * half, side, (j, k) => {
      const q = j / span, u = q + .42 * q * (1 - q), top = k <= half
      const c = cos((k / half) * PI) // +1 at the leading edge
      const edge = sqrt(Math.max(0, 1 - Math.max(0, (u - .6) / .4) ** 2.2))
      if (seal) {
        // A short furred paw with five claws. The first digit is longest.
        const reach = .185 * u, width = (.052 - .008 * u) * (u > .8 ? .55 + .45 * edge : 1)
        const claw = smooth(u, .78, 1) * (.5 + .5 * cos(4 * PI * (c * .5 + .5)))
        const thick = (.026 * (1 - u) ** 1.3 + .0065 * (1 - u * .5)) * sqrt(Math.max(0, 1 - c * c * .98)) * (j === span ? 0 : 1)
        return [V(.335 + width * c - .05 * u * u + .02 * smooth(u, .5, 1) * c,
          -.066 + (top ? 1 : -1) * thick,
          side * (.62 * section(.33)[4] + reach + .011 * claw + .026 * u * c * smooth(u, .3, 1))),
        flank.clone().lerp(hide, .25 + .55 * smooth(u, .55, 1)), c, u, u]
      }
      const long = bull ? .55 : .5
      // Straight, heavy leading edge. The bare blade bends back at the tip
      // and its thin trailing edge ripples between the digits.
      const lead = .06 + .02 * smooth(u, 0, .3) - .012 * u - .125 * u ** 3
      const width = (bull ? 1.1 : 1) * (.078 + .012 * bell(u, .2, .13) - .012 * smooth(u, .5, .95)) * edge
      const ripple = low ? 0 : .0055 * smooth(u, .35, .6) * (.5 - .5 * cos(u * tau * 5.2)) * Math.max(0, -c) ** 2
      const loft = (.034 * (1 - smooth(u, 0, .34)) + .0125 * (1 - u) ** .7 + .0025) * edge
      const thick = loft * sqrt(Math.max(0, 1 - c * c * .985)) * (.42 + .58 * smooth(c, -1, .55))
      const p = V(.2 + lead - width + width * c - ripple, -.045 + (top ? 1 : -1) * thick,
        side * (.42 * girth + (long + .18 * girth) * u))
      const colour = flank.clone().lerp(belly, top ? 0 : .5).lerp(hide, smooth(u - .06 * c, .13, .42))
      return [p, colour, c, u, u]
    })
    // Hind feet: three flexible inner toes between two broad outer ones.
    const toes = low ? [-1, -.68, -.34, 0, .34, .68, 1] : [-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1]
    const columns = 2 * (toes.length - 1), length = low ? 7 : 11
    sheet(length, columns, side * 2, (j, k) => {
      const u = j / length, top = k < toes.length
      const c = toes[top ? k : columns - k]
      const ray = low ? 1 - abs(c) : .5 + .5 * cos(5 * PI * c) // Ridge along each digit.
      const web = smooth(u, .3, .75), tip = smooth(u, .66, 1)
      const toe = (seal ? .03 * c * c - .01 : .012 * c * c - .03 * c ** 8) + (low ? 0 : .008 * ray)
      const wide = seal ? .034 + .054 * smooth(u, .15, .95) : .03 + .032 * smooth(u, .2, .9)
      const thick = ((seal ? .03 : .034) * (1 - smooth(u, -.1, .5)) + .0052 * (1 - .72 * u)) *
        sqrt(Math.max(0, 1 - .97 * c * c)) + (j < length ? .0022 * web * (ray - .5) : 0)
      const reach = (seal ? -.5 - .35 * u : -.5 - .418 * u) - toe * tip
      const t = j === length ? 0 : (top ? 1 : -1) * Math.max(.0004, thick)
      const p = seal
        ? V(reach, c * wide * (1 - .08 * tip), side * (.026 + .03 * u) + t)
        : V(reach, -.004 + t, side * (.034 + .03 * u) + c * wide)
      const colour = back.clone().lerp(hide, smooth(u, .02, .5)).multiplyScalar(seal ? .82 : 1)
      return [p, colour, c, u, u]
    })
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('coat', new T.Float32BufferAttribute(coat, 3))
  geometry.setAttribute('flipper', new T.Float32BufferAttribute(rig, 2))
  geometry.setAttribute('skin', new T.Float32BufferAttribute(skin, 2))
  geometry.setIndex(triangles)
  geometry.boundingSphere = new T.Sphere(V(), 1.25)
  const eye = point(face.eye, face.lift)
  return { geometry, face, eye }
}

// Twelve frames along the spine, blended with a quadratic B-spline. They
// are laid along the swimming path on the CPU, so the shoulders, hips and
// feet pass through the water the head has already turned into.
const joints = 12, gap = .2, tailmost = -1.15, breast = 6
const stroke = `
  uniform float t;
  uniform vec4 spine[${3 * joints}];
  // Stroke phase, roll rate, blades held out to steer, spread of the toes.
  uniform vec4 effort;
  uniform vec2 kick;
  uniform float texelAngle;
  attribute vec2 flipper, skin;
  attribute vec3 coat;
  varying vec3 P,N,dye,local,grainAxis;
  varying vec4 feature;
  mat2 turn(float a) {float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 p=position,n=normal,along=vec3(1.,0.,0.);
    dye=coat;
    float side=sign(flipper.x),axis=abs(flipper.x),span=flipper.y;
    feature=vec4(axis<.5?span:0.,skin,axis);
    float station=p.x;
    float hair=axis<.5&&span<0.?1.:0.;
    if(axis>.5&&axis<1.5){
      vec3 root=vec3(SHOULDER,side*.085);
      station=root.x;
      p-=root;
      // The wrist and tip follow the elbow a moment later.
      float phase=fract(effort.x-.05*span*span);
      #ifdef HARBOR_SEAL
        float flex=.8+.2*smoothstep(.0,.3,span);
      #else
        float flex=.3+.7*smoothstep(.0,.42,span);
      #endif
      float sweep,rise,twist;
      #ifdef HARBOR_SEAL
        // Short paws lie flat on the ribs and open to steer or brake.
        float open=clamp(effort.z+.35*side*effort.y,0.,1.);
        sweep=mix(1.3,.5,open);
        rise=mix(-.5,-.62,open);
        twist=mix(1.12,.45,open);
      #else
        // Reach forward and up, pull down and back, press the palms
        // against the belly, then glide with the blades along the flanks.
        float reach=smoothstep(.0,.24,phase),drive=smoothstep(.262,.44,phase),tuck=smoothstep(.41,.62,phase);
        vec4 beat=vec4(1.-reach+tuck,reach-drive,drive-tuck,0.);
        float open=beat.x*clamp(effort.z,0.,1.);
        sweep=dot(beat.xyz,vec3(1.36,.02,.52))-.62*open;
        rise=dot(beat.xyz,vec3(-.34,.5,-1.08))+.22*open+.34*side*effort.y*beat.x;
        twist=dot(beat.xyz,vec3(1.02,-.2,.62))-.62*open;
        // Water load bows the thin outer blade against its motion.
        rise+=span*span*(.42*beat.z-.3*(reach-smoothstep(.12,.3,phase))+.1*beat.x);
      #endif
      mat2 a=turn(-flex*twist),b=turn(side*flex*rise),c=turn(side*flex*sweep);
      p.xy=a*p.xy;n.xy=a*n.xy;along.xy=a*along.xy;
      b=mat2(b[0][0],-b[0][1],-b[1][0],b[1][1]);
      p.yz=b*p.yz;n.yz=b*n.yz;along.yz=b*along.yz;
      p.xz=c*p.xz;n.xz=c*n.xz;along.xz=c*along.xz;
      p+=root;
      // Carry the shoulder's shading out along the upper arm.
      vec3 shoulder=normalize(vec3(.12*(p.x-.2),p.y,p.z));
      n=normalize(mix(shoulder,n,smoothstep(.1,.34,span)));
    } else if(axis>1.5){
      float fold=smoothstep(.12,.7,span),ridge=cos(15.708*skin.x);
      #ifdef HARBOR_SEAL
        // One webbed foot opens and pushes while the other folds past it.
        float push=clamp(.5+side*kick.x,0.,1.);
        float fan=mix(.42,1.34,push*kick.y+(1.-kick.y)*.18);
        p.y*=mix(1.,fan,fold);
        p.z+=side*span*.016+fold*(1.3-fan)*(.007*ridge+.012*side*skin.x*skin.x);
        along=vec3(0.,1.,0.);
      #else
        float fan=.74+.62*effort.w;
        float middle=side*(.034+.03*span);
        p.z=mix(p.z,middle*(.72+.5*effort.w)+(p.z-middle)*fan,fold);
        // Soft pleats between the toes close as the foot narrows.
        p.y+=fold*(1.25-fan)*(.0062*ridge-.016*skin.x*skin.x)+.12*fold*side*effort.y*(p.z-middle);
        along=vec3(0.,0.,1.);
      #endif
      vec3 hip=normalize(vec3(-.05,p.y,p.z));
      n=normalize(mix(hip,n,smoothstep(.16,.45,span)));
    }
    #ifndef HARBOR_SEAL
    else if(hair<.5) {
      // Chest and shoulder muscles gather on the pull.
      float work=smoothstep(.2,.36,effort.x)-smoothstep(.42,.66,effort.x);
      vec2 q=vec2((p.x-.2)/.11,(abs(skin.y)-1.7)/.62);
      if(span==0.)p+=n*work*.0085*exp(-dot(q,q));
    }
    #endif
    float s=(station-(${tailmost}))/${gap};
    float id=clamp(floor(s+.5),1.,${joints - 2}.);
    float f=s-id;
    vec3 w=vec3(.5*(.5-f)*(.5-f),.75-f*f,.5*(.5+f)*(.5+f));
    int k=3*int(id);
    vec4 r0=spine[k-3]*w.x+spine[k]*w.y+spine[k+3]*w.z;
    vec4 r1=spine[k-2]*w.x+spine[k+1]*w.y+spine[k+4]*w.z;
    vec4 r2=spine[k-1]*w.x+spine[k+2]*w.y+spine[k+5]*w.z;
    vec4 q=vec4(p,1.);
    p=vec3(dot(r0,q),dot(r1,q),dot(r2,q));
    n=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
    along=vec3(dot(r0.xyz,along),dot(r1.xyz,along),dot(r2.xyz,along));
    local=position;
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    grainAxis=mat3(modelMatrix)*along;
    if(hair>.5){
      // The free ends trail in the current. Never thinner than a pixel.
      float u=-span,range=distance(P,cameraPosition);
      P+=u*u*vec3(.004,.006,.005)*sin(3.1*t+vec3(1.,2.1,4.3)+90.*skin.y);
      float texel=range*texelAngle,wide=.00068*(1.-.86*u);
      // Thin out the rows before single hairs break into bright dots.
      float order=fract(skin.y*37.),seen=1.-smoothstep(1.3+1.7*order,2.+2.4*order,texel/.0008);
      wide=max(wide,.5*texel)*seen;
      vec3 across=cross(N,cameraPosition-P);
      P+=skin.x*wide*across/max(1e-5,length(across));
      N=normalize(cameraPosition-P+vec3(0.,.8*range,0.));
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const wetCoat =
  common +
  `
  uniform vec3 eyeAt;
  uniform vec4 lips,muzzle;
  uniform float blink;
  varying vec3 P,N,dye,local,grainAxis;
  varying vec4 feature;
  // Overhead light through a rippled surface, seen in wet skin and eyes.
  vec3 window(vec3 r,float gloss){
    float disc=smoothstep(.66-gloss,.66+gloss,r.y+.05*sin(9.*r.x+t)*sin(7.*r.z-.7*t));
    return mix(vec3(.02,.07,.085),vec3(.19,.36,.39),smoothstep(-.4,.6,r.y))+vec3(.42,.66,.68)*disc;
  }
  float crease(float d,float w){return 1.-smoothstep(.15*w,w,abs(d));}
  void main(){
    vec3 n=normalize(N),v=normalize(cameraPosition-P);
    vec3 axis=normalize(grainAxis-n*dot(grainAxis,n)),across=cross(axis,n);
    float mark=feature.x,limb=feature.w;
    vec2 uv=feature.yz;
    vec3 c=dye;
    float wet=0.,shade=1.;
    vec2 slope=vec2(0.);
    float texel=max(fwidth(uv.x),fwidth(uv.y));
    vec3 at=vec3(local.xy,abs(local.z));
    if(mark<-.0005){
      c*=.72+.28*smoothstep(0.,.5,-mark);
    } else if(limb>.5){
      // Bare leathery skin past the wrist, with finger bones beneath it.
      float bare=smoothstep(.16,.42,uv.y+.04*uv.x);
      float rays=limb>1.5?15.708*uv.x:7.6*uv.x+3.1*uv.y*uv.y;
      float web=smoothstep(.28,.6,uv.y)*(1.-smoothstep(.93,1.,abs(uv.x)));
      float lines=mix(.5,noise(vec2(uv.x*27.+3.*uv.y,uv.y*(limb>1.5?46.:96.))),1.-smoothstep(.015,.05,texel));
      c*=.94+.11*lines*bare+.12*web*cos(rays);
      #ifdef HARBOR_SEAL
        c*=1.-.42*smoothstep(.5,.68,noise(uv*vec2(5.,13.)+3.))*(1.-.5*bare);
      #endif
      slope.x=.2*web*sin(rays)+.1*bare*(lines-.5);
      wet=bare;
      c*=1.-.25*web*smoothstep(.72,1.,uv.y);
    } else if(mark<.5||mark>1.96&&mark<3.5){
      if(mark>.5)uv=vec2(local.x*13.,atan(local.z,local.y-.02));
      // Wet guard hairs lie back in soft, tapering clumps.
      float near=1.-smoothstep(.006,.03,texel);
      float clump=noise(vec2(uv.x*4.6,uv.y*15.));
      float strands=0.;
      if(near>0.)strands=near*(noise(vec2(uv.x*33.+3.*clump,uv.y*104.))-.5);
      float cloud=noise(uv*vec2(1.6,2.3)+3.7);
      slope.y=.2*(clump-.5)*(1.-smoothstep(.03,.12,texel))+.36*strands;
      // Loose skin gathers across the nape, throat and armpits.
      float gather=FOLDS;
      if(gather>.02){
        float bow=.34*noise(vec2(uv.y*1.7,uv.x*.6))+.1*uv.y*uv.y;
        float ripple=sin((uv.x+bow)*13.)*.6+sin((uv.x-bow)*21.+.3*uv.y)*.4;
        slope.x+=gather*.2*ripple;
        shade*=1.-.08*gather*smoothstep(.25,-.9,ripple);
      }
      #ifdef HARBOR_SEAL
        // Small slate spots, some fused, on a silver ground. They crowd
        // together along the back and thin out below.
        float mantle=.5+.5*cos(uv.y);
        float w=noise(uv*6.3+2.);
        vec2 warp=uv+.034*vec2(cos(3.*w),sin(3.*w));
        vec2 cell=warp*vec2(6.7,7.3)+.6*cloud,home=floor(cell);
        float ink=0.,halo=0.;
        for(int i=0;i<9;i++){
          vec2 g=home+vec2(float(i%3)-1.,float(i/3)-1.);
          vec3 seed=fract((g+17.).xyx*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          float h=fract((seed.x+seed.y)*seed.z),h2=fract((seed.x+seed.z)*seed.y);
          vec2 d=cell-g-vec2(.1+.8*h,.1+.8*h2);
          d.x*=.62+.7*h2;
          float size=(.14+.52*fract(h*7.3)*fract(h*7.3))*(.5+.72*mantle);
          float r=length(d)+.12*(strands+.5*clump-.25);
          float aa=.05+7.*texel;
          ink=max(ink,(1.-smoothstep(size-aa,size+aa,r))*(.55+.45*h2));
          halo=max(halo,step(.72,h2)*(1.-smoothstep(.07,.2+aa,abs(r-size-.2))));
        }
        float facial=smoothstep(.6,.72,local.x);
        c*=1.+.3*(cloud-.5)-.16*mantle;
        c+=.1*halo*(1.-ink)*mantle;
        c=mix(c,vec3(.17,.175,.17),.86*ink*mix(.3+.7*smoothstep(.02,.55,mantle),.32,facial));
        c=mix(c,c*vec3(.72,.73,.74),facial*smoothstep(.62,.95,mantle));
      #else
        c*=.89+.24*cloud;
      #endif
      c*=1.+.17*(clump-.5)*(1.-.75*smoothstep(.012,.05,texel))+.3*strands;
      // Tear-dark skin around the eyes, drawn towards the nose.
      vec3 e=at-eyeAt;
      float tear=length(e*vec3(e.x>0.?.62:1.,1.1,.8));
      c*=1.-SOCKET*(1.-smoothstep(.011,.036,tear));
      // Lips. The crease fades into the cheek below the eye.
      if(local.x>lips.x-.02){
        float f=clamp((local.x-lips.x)/(lips.z-lips.x),0.,1.);
        float line=local.y-(mix(lips.y,lips.w,f)-.0025*sin(3.14159*f)+.007*exp(-pow(at.z/.012,2.))*smoothstep(.8,1.,f)-.003*smoothstep(.7,1.,f));
        float reach=smoothstep(lips.x-.014,lips.x+.024,local.x);
        c*=1.-reach*(.62*crease(line,.0017)+.3*crease(line+.0014,.0062));
        // Rows of follicles on the pads.
        vec2 pore=vec2(local.x*165.,local.y*150.+.5*floor(local.x*165.));
        float dots=1.-smoothstep(.08,.26,length(fract(pore)-.5));
        float pad=smoothstep(PAD-.025,PAD-.01,local.x)*smoothstep(.0,.006,line)*(1.-smoothstep(.022,.034,line));
        c*=1.-.34*dots*pad*(1.-smoothstep(.0008,.0026,fwidth(local.x)+fwidth(local.y)));
        // Nose leather with two closed, slanted nostrils.
        vec2 pq=vec2(at.z/muzzle.z,(local.y-muzzle.y)/muzzle.w);
        float leather=(1.-smoothstep(.8,1.08,length(pq)+.05*clump))*smoothstep(muzzle.x-.036,muzzle.x-.02,local.x);
        // Damp and pebbled, swelling above each slit and parted below.
        float pebble=noise(at.zy*900.)-.5;
        c=mix(c,vec3(.125,.11,.102)*(1.+.3*pebble+.35*pq.y),leather);
        wet=max(wet,leather);
        float slit=NOSTRIL,closed=leather*(1.-smoothstep(.5,.8,abs(pq.y-.08)));
        c*=1.-.93*closed*crease(slit,.17);
        c*=1.-.6*leather*crease(pq.x,.07)*smoothstep(.1,-.3,pq.y);
        slope*=1.-.8*leather;
        slope+=leather*vec2(.12*pebble,sign(local.z)*(.55*closed*slit*exp(-9.*slit*slit)));
      }
      #ifdef HARBOR_SEAL
        // The ear is just a small opening behind the eye.
        c*=1.-.8*(1.-smoothstep(.0015,.0045,length(at-EAR)));
      #endif
    } else if(mark<3.5){
      wet=.3;
    }
    // World-space relief. Fades with the texture, before it can crawl.
    n=normalize(n-axis*slope.x-across*slope.y);
    vec3 key=normalize(vec3(-.32,1.,-.27));
    float facing=dot(n,key),top=max(0.,facing);
    float net=top*(1.-smoothstep(3.,16.,-P.y));
    if(net>.01){float ripple=caustic(P*2.5);net*=ripple*ripple;}
    float ndv=clamp(dot(n,v),0.,1.);
    // Bright water above, a dim teal floor below, one soft key.
    vec3 light=mix(vec3(.34,.41,.42),vec3(.72,.83,.84),smoothstep(-.85,.9,n.y));
    light+=vec3(.72,.66,.58)*pow(smoothstep(-.3,1.,facing),1.6)+vec3(.5,.52,.44)*net;
    vec3 col=c*shade*light;
    // Damp fur has a broad velvet sheen. Skin takes a tighter highlight.
    vec3 h=normalize(key+v);
    float nh=max(0.,dot(n,h));
    col+=vec3(.3,.44,.46)*(.15*pow(1.-ndv,3.)*(.35+.65*smoothstep(-.4,.7,n.y))+.1*pow(nh,9.));
    col+=wet*(vec3(.4,.54,.55)*.24*pow(nh,34.)+(.025+.12*pow(1.-ndv,4.))*window(reflect(-v,n),.3));
    if(mark>.5&&mark<1.96){
      float r=mark-1.;
      vec2 q=uv;
      // Curved cornea with a faint brown iris at the rim.
      vec3 bulge=normalize(normalize(N)+.62*(axis*q.x-across*q.y*sign(local.z)*-1.));
      vec3 lens=mix(vec3(.012,.012,.013),vec3(.05,.031,.019),smoothstep(.45,.8,r));
      float fresnel=.05+.5*pow(1.-clamp(dot(bulge,v),0.,1.),3.);
      lens+=window(reflect(-v,bulge),.06)*(fresnel*1.15+.045);
      lens+=vec3(.7,.84,.84)*smoothstep(.972,.992,dot(reflect(-v,bulge),normalize(vec3(-.32,1.,-.27)+.95*v)));
      lens+=vec3(.06,.1,.105)*smoothstep(.55,.95,r)*smoothstep(.25,-.7,q.y);
      // The upper lid crosses quickly and always shades the top.
      float lid=smoothstep(.0,.05,q.y-(.98-2.1*blink));
      lens*=.45+.55*smoothstep(1.02,.35,q.y);
      vec3 rim=col*(.24+.5*smoothstep(1.02,1.5,r)+.26*smoothstep(1.3,1.9,r))+.05*wet;
      col=mix(lens,col*(.5-.3*crease(q.y+.62-.3*q.x*q.x,.16)),lid);
      col=mix(col,rim,smoothstep(.9,.99,r));
    }
    col*=1.-.69*dusk;
    gl_FragColor=vec4(fogMix(col,P),1.);
  }`

// A broad pass on the edge of the kelp bed, well outside the vertical line.
// Sample from game time so a rewind restores both pose and position.
const track = new T.CatmullRomCurve3(
  [
    [8, -1.8, -8],
    [5.5, -2.6, -8.4],
    [3.2, -3.2, -7.4],
    [1.9, -4.7, -5.4],
    [0.58, -6.0, -3.49],
    [-0.82, -7.08, -2.46],
    [-2.18, -7.31, -0.68],
    [-1.32, -6.92, 2.3],
    [0.66, -7.61, 4.53],
    [3.65, -8.52, 6.8],
    [6.54, -9.22, 6.38],
    [9.1, -8.89, 5.2],
    [10.8, -7.8, 3.36],
    [11.74, -6.4, 0.51],
    [11.6, -4.34, -2.41],
    [10.3, -2.1, -5.56],
  ].map(([x, y, z]) => V(x, y, z)),
  true,
)
// A mature male crosses the outer side of the line higher in the water.
// Same period as the smaller swimmer so the two paths never intersect,
// different stroke and banking rhythms. +X is the open-water side.
const outerPass = new T.CatmullRomCurve3(
  [
    [9.2,-3.7,2.4], [8.68,-3.3,4.6], [7.2,-2.65,5.35], [5.2,-2.8,4.52],
    [3.56,-3.6,2.12], [2.76,-4.47,-.73], [1.34,-4.74,-3.45], [-.91,-4.05,-5.2],
    [-.06,-3.13,-7.91], [2.31,-2.62,-9.4], [5.1,-2.02,-10.2], [7.85,-1.8,-9.57],
    [9.4,-2.39,-7.89], [9.16,-3.21,-5.5], [8.62,-4.1,-2.89], [8.84,-4.05,-.21],
  ].map(([x,y,z])=>V(x,y,z)), true,
)
const reefPass = new T.CatmullRomCurve3(
  [
    [-10, -1.4, 3.2],
    [-8.7, -2.47, 1.9],
    [-6.25, -3.74, 1.5],
    [-4.39, -4.95, -0.31],
    [-2.92, -6.65, -2.53],
    [-0.1, -7.46, -2.98],
    [2.61, -7.67, -3.55],
    [5.34, -6.01, -5.61],
    [6.59, -4.81, -7.95],
    [5.51, -4.18, -10.49],
    [2.97, -3.95, -11.58],
    [0.14, -3.47, -11.46],
    [-2.59, -2.8, -10.36],
    [-5.54, -2.43, -9.13],
    [-7.96, -2.91, -7.31],
    [-9.87, -3.65, -5.16],
    [-11.46, -2.83, -2.63],
    [-11.62, -1.53, 0.72],
  ].map(([x, y, z]) => V(x, y, z)),
  true,
)
export const seaLion = (w) => {
  const small = swim(w,false)
  const male = swim(w,false,true)
  return (t:number, depth:number) => {
    small(t,depth)
    male(t,depth)
  }
}
export const harborSeal = (w) => swim(w, true)

function swim(w, seal:boolean, bull=false) {
  const look = V(), gaze = new T.Vector2(), lead = new T.Vector2(), inverse = new T.Quaternion()
  const spine = new Float32Array(12 * joints), effort = new T.Vector4(), kick = new T.Vector2(), blink = { value: 0 }, texelAngle = { value: .001 }
  const { geometry, face, eye } = build(w.low, seal, bull)
  const f = (n: number) => n.toFixed(4)
  const animal = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        ...w.sea.u, gaze: { value: gaze }, lead: { value: lead }, spine: { value: spine },
        effort: { value: effort }, kick: { value: kick }, blink, texelAngle,
        eyeAt: { value: eye },
        lips: { value: new T.Vector4(face.corner[0], face.corner[1], face.lip[0], face.lip[1]) },
        muzzle: { value: new T.Vector4(...face.nose) },
      },
      defines: seal ? {
        HARBOR_SEAL: 1, SHOULDER: '.335,-.066', PAD: f(face.pad[0]), SOCKET: '.3',
        FOLDS: '(.5*exp(-pow((local.x-.47)/.09,2.))+.25*exp(-pow((local.x+.5)/.1,2.)))',
        // Phocid nostrils close into a V.
        NOSTRIL: '(pq.x-.4-.42*pq.y)', EAR: 'vec3(.642,.052,.099)',
      } : {
        SHOULDER: '.2,-.045', PAD: f(face.pad[0]), SOCKET: bull ? '.34' : '.42',
        FOLDS: '(.85*exp(-pow((local.x-.47)/.1,2.))+.5*exp(-pow((local.x-.06)/.07,2.))*smoothstep(1.2,2.,abs(uv.y))+.4*exp(-pow((local.x+.52)/.08,2.)))',
        NOSTRIL: '(pq.x-.46-.3*pq.y+.35*pq.y*pq.y)',
      },
      vertexShader: stroke,
      fragmentShader: wetCoat,
      side: T.DoubleSide,
    }),
  )
  animal.name = seal ? 'Pacific harbor seal' : bull ? 'California sea lion bull' : 'California sea lion'
  // 2.34 m from whisker pad to hind flippers, within the adult male range.
  // https://www.aquariumofpacific.org/onlinelearningcenter/species/california_sea_lion
  const size = bull ? 1.33 : 1
  animal.scale.setScalar(size)
  // Angular size of one pixel, for whiskers in close-ups and in split views.
  animal.onBeforeRender = (renderer, _, camera) => {
    if (camera instanceof T.PerspectiveCamera)
      texelAngle.value = 2/(camera.projectionMatrix.elements[5]*renderer.getDrawingBufferSize(pixels).y)
  }
  w.scene.add(animal)
  const pixels = new T.Vector2(), forward = V()
  const step = (t, p) => {
    const clock = bull ? t*.78+.91+.078*sin(.79*t) : t
    const u = seal ? (t - .15*cos(.83*t+.37))/36 : (t - .083*sin((clock*.392 + .69)*tau))/32
    const course = seal ? reefPass : bull ? outerPass : track
    course.getPoint(u - Math.floor(u), p)
    // A second pass crosses a slightly different patch of kelp or reef.
    const spread = (.16 + .16*sin(.257*t+(bull?2.2:0))) / Math.hypot(p.x, p.z + .49)
    p.x += p.x*spread
    p.z += (p.z + .49)*spread
    p.y += .117*cos(.342*t)
    return p
  }
  // Lean the back into each turn. Now and then the sea lion corkscrews
  // through a full roll and the seal coasts belly up for a few seconds.
  // Whole turns accumulate so the twist never jumps between them.
  const before = V(), now = V(), after = V()
  const roll = (t: number) => {
    step(t - .55, before)
    step(t, now)
    step(t + .55, after)
    const ax = now.x - before.x, az = now.z - before.z, bx = after.x - now.x, bz = after.z - now.z
    const rate = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / .55
    const lean = (seal ? .5 : bull ? .8 : 1.05) * Math.tanh(1.9 * rate)
    if (seal) {
      const n = Math.floor((t - 13) / 41), at = t - 13 - 41 * n
      return lean + .12 * sin(.71 * t) + PI * (T.MathUtils.smootherstep(at, 0, 2.7) + T.MathUtils.smootherstep(at, 6.4, 9.2) + 2 * n)
    }
    const [first, every, lasts] = bull ? [22.5, 43, 4.7] : [11.6, 27, 3.3]
    const n = Math.floor((t - first) / every)
    return lean + (bull ? .1 : .16) * sin(.83 * t + .5) + tau * (n + T.MathUtils.smootherstep(t - first - every * n, 0, lasts))
  }
  const path = Array.from({ length: joints }, () => V())
  const yaw = new Float32Array(joints), pitch = new Float32Array(joints), place = path.map(() => V())
  const frame = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(0, 0, 0, 'YZX'), heading = V()
  const arch = seal ? .75 : bull ? .8 : .95
  const at = (i: number) => tailmost + gap * i
  function flexSpine(t: number, here: T.Vector3, speed: number, facing: number) {
    for (let i = 0; i < joints; i++) step(t + (at(i) * size) / speed, path[i])
    const clock = bull ? t*.78 + .91 + .078*sin(.79*t) : t
    const cycle = clock*.392 + .69 + .018*sin(clock*1.69)
    const beat = t*5.74 + .26*sin(.97*t)
    const power = seal ? .12 + .88*smooth(sin(.83*t + .37), -.89, .2) : 1
    const scanX = seal ? .1*cos(.72*t) : (bull ? .09 : .15)*sin(clock*.92)
    const scanY = seal ? .05 + .05*cos(1.23*t) : .03 + .04*cos(clock*1.67)
    const aimX = scanX + gaze.x + .35*lead.x, aimY = scanY + gaze.y + .35*lead.y
    for (let k = 0; k < joints - 1; k++) {
      const x = at(k + .5)
      heading.subVectors(path[k + 1], path[k]).applyQuaternion(inverse).normalize()
      const neck = smooth(x, seal ? .24 : .12, seal ? .7 : .66), tail = smooth(-x, -.12, .95)
      // Follow gentle curves closely. A hairpin bends the back only as far
      // as the animal can arch, and the hips swing wide of the path.
      yaw[k] = arch*Math.tanh(1.25*Math.atan2(heading.z, heading.x)/arch) + aimX*neck
      pitch[k] = arch*Math.tanh(1.25*Math.asin(T.MathUtils.clamp(heading.y, -1, 1))/arch) + aimY*neck
      if (seal) {
        // Side-to-side drive grows through the loins. The head recoils.
        yaw[k] += power*(.62*tail*cos(beat + 3.3*x) - .035*neck*cos(beat + 1.1))
        pitch[k] += .03*tail*sin(.9*t)
      } else {
        // The chest lifts as the blades pull and the pelvis follows through.
        const wave = sin(tau*cycle + 2.1*x - 1.35)
        pitch[k] += (.055 + .11*tail)*wave - .045*neck*wave
        yaw[k] += .07*tail*sin(1.16*clock + 2.2*x)
      }
    }
    place[breast].set(0, 0, 0)
    for (let i = breast; i < joints - 1; i++) advance(i, i, 1)
    for (let i = breast; i > 0; i--) advance(i, i - 1, -1)
    // Roll travels back from the head, wringing the trunk through a turn.
    const front = roll(t + .2) - facing, rear = roll(t - .27) - facing
    for (let i = 0; i < joints; i++) {
      const skull = i >= joints - 3, a = Math.min(i, joints - 2), b = Math.max(0, i - 1), x = at(i)
      const twist = x > .05 ? front*Math.min(1, (x - .05)/.55) : rear*Math.min(1, (.05 - x)/.75)
      const y = skull ? yaw[joints - 3] : .5*(yaw[a] + yaw[b])
      euler.set(twist + (skull ? .25*aimX : 0), -y, skull ? pitch[joints - 3] : .5*(pitch[a] + pitch[b]))
      frame.makeRotationFromQuaternion(turn.setFromEuler(euler))
      const e = frame.elements, p = place[i]
      for (let r = 0; r < 3; r++) spine.set([e[r], e[4 + r], e[8 + r], p.getComponent(r) - e[r]*x], 12*i + 4*r)
    }
    const swing = (roll(t + .12) - roll(t - .12))/.24
    const bend = Math.min(1, lead.length()/.37)
    effort.set(cycle - Math.floor(cycle), T.MathUtils.clamp(swing/3.4, -1, 1),
      seal ? .12 + .8*bend*bend + .2*smooth(sin(.81*t), .6, 1) : .1 + .62*bend*bend + .16*Math.min(1, Math.abs(swing)/3),
      .18 + .55*bend + .3*Math.min(1, Math.abs(swing)/3))
    kick.set(.62*sin(beat - 3.1), power)
  }
  function advance(i: number, k: number, way: number) {
    const reach = way*gap*cos(pitch[k])
    place[i + way].copy(place[i])
    place[i + way].x += reach*cos(yaw[k])
    place[i + way].y += way*gap*sin(pitch[k])
    place[i + way].z += reach*sin(yaw[k])
  }
  return (t, d) => {
    const here = step(t, animal.position)
    animal.visible = Math.abs(here.y + d) < 10
    step(t + 0.12, forward).sub(here)
    const speed = Math.max(.2, forward.length()/.12)
    forward.normalize()
    const facing = roll(t)
    animal.rotation.set(facing % tau, Math.atan2(-forward.z, forward.x), Math.asin(forward.y), 'YZX')
    // Anticipate the next bend independently of tracking the swimmer.
    // Sampling the path makes this deterministic at any replay time.
    inverse.copy(animal.quaternion).invert()
    step(t+.84,look).sub(here).normalize().applyQuaternion(inverse)
    lead.set(look.z,look.y).multiplyScalar(bull?.65:.87).clampLength(0,.37)
    if (w.player) look.copy(w.player.root.position)
    else look.set(0, -d, -.49)
    look.sub(here).applyQuaternion(inverse)
    const distance = look.length()
    look.normalize()
    const attention = smooth(6.4 - distance, 0, 4.3) * smooth(look.x, -.84, -.04)
    gaze.set(look.z * .62, look.y * .41).multiplyScalar(attention*(bull?.55:1))
    if (!animal.visible) return
    flexSpine(t, here, speed, facing)
    // Quick, uneven blinks.
    const wink = (t*(seal ? .27 : .2) + .15*sin(.37*t) + .2) % 1
    blink.value = smooth(wink, .9, .925) - smooth(wink, .94, .975)
  }
}
