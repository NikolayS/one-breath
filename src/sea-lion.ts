import { along, beyond, clock, visit, type Visit } from './visitors.ts'
import * as T from 'three'
import { common, diffuseCaustic, randGen, V, vec } from './ocean.ts'
const { PI, sin, cos, exp, sqrt, abs } = Math
const tau = 2 * PI
const smooth = T.MathUtils.smoothstep

// Local +X points to the nose, +Y is dorsal, +Z the animal's right.
// Profiles in metres: station, back, widest level, belly, half width.
// An eared seal is deepest at the shoulders and tapers to a narrow pelvis.
const cow = [
  [-0.6735, -0.006, -0.006, -0.006, 0],
  [-0.671, -0.002, -0.006, -0.01, 0.005],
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
  [-0.6735, -0.006, -0.006, -0.006, 0],
  [-0.671, -0.002, -0.006, -0.01, 0.005],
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
  [-0.6415, 0, 0, 0, 0],
  [-0.639, 0.006, 0, -0.006, 0.005],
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
    ? { eye: 0.7, lift: 1, wide: 0.0162, tall: 0.0138, corner: [0.724, -0.031], lip: [0.79, -0.02], nose: [0.8, 0.022, 0.0215, 0.02], pad: [0.772, 1.72] }
    : bull
      ? { eye: 0.714, lift: 1.3, wide: 0.0129, tall: 0.0093, corner: [0.733, -0.033], lip: [0.812, -0.016], nose: [0.83, 0.0285, 0.027, 0.0225], pad: [0.789, 1.72] }
      : { eye: 0.71, lift: 1.14, wide: 0.0154, tall: 0.0113, corner: [0.737, -0.0245], lip: [0.812, -0.011], nose: [0.83, 0.0265, 0.0215, 0.019], pad: [0.789, 1.72] }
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
      d += m * .009 * bell(x, .265, .08) * bell(a, 1.8, .42)
      d -= m * .009 * bell(x, .045, .06) * bell(a, 2.02, .42)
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
    // No relief at the very ends, where the skin closes to a point.
    const d = relief(x, a) * smooth(.832 - (seal ? .03 : 0) - x, 0, .03) * smooth(x, -.673, -.64) + lift
    let y = mid + (c > 0 ? top - mid : mid - low) * c + d * c
    // The crest is a blade of bone, narrow over the broad cheeks.
    const keel = bull ? .34 * bell(x, .635, .066) * Math.max(0, c) ** 1.5 : 0
    let z = (w * (1 - keel) + d) * s
    // The lower jaw closes inside the upper lip.
    const jaw = smooth(x, face.corner[0] - .035, face.corner[0] + .035)
    if (jaw) {
      const under = jaw * smooth(lips(x) - y, -.002, .006)
      z *= 1 - .15 * under
      y += .0022 * under
    }
    return V(x, y, z)
  }
  // Orthonormal frame on the skin, with u towards the nose and v dorsal.
  function skinFrame(x: number, a: number) {
    const p = point(x, a)
    const u = point(x + .002, a).sub(point(x - .002, a)).normalize()
    const s = a < 0 ? -.02 : .02
    const v = point(x, a - s).sub(point(x, a + s))
    const reach = v.length() / .04
    v.normalize()
    const n = V().crossVectors(u, v)
    if (n.z * a < 0) n.negate()
    return { p, u, v, n, reach }
  }
  return { section, face, lips, point, skinFrame, relief }
}

// Whisker beds: five rows, longest at the back. The follicles painted on
// the pads use the same grid. Row pitch in radians, column pitch in metres.
const bed = { rows: 5, row: .145, column: .0084, lag: .0038 }

function build(low: boolean, seal: boolean, bull: boolean) {
  const body = anatomy(seal, bull), { face, section, point, skinFrame } = body
  const lists = () => ({ points: [] as number[], normals: [] as number[], coat: [] as number[], rig: [] as number[], skin: [] as number[], triangles: [] as number[] })
  const solid = lists(), { points, normals, coat, rig, skin, triangles } = solid
  // Whiskers and air are finer than a pixel. They form a second, small mesh
  // that is blended over the finished picture.
  const loose = lists()
  function thread(p: T.Vector3, n: T.Vector3, colour: number[], place: number[], mark: number) {
    loose.points.push(p.x, p.y, p.z)
    loose.normals.push(n.x, n.y, n.z)
    loose.coat.push(...colour)
    loose.skin.push(...place)
    loose.rig.push(0, mark)
  }
  type Vertex = [T.Vector3, T.Color, number, number, number?]
  // One indexed sheet of rings. A closed sheet repeats its first column
  // so the fur coordinates can run all the way around.
  function sheet(rows: number, columns: number, fin: number, vertex: (j: number, k: number) => Vertex, outward?: T.Vector3, settle?: (j: number, k: number) => [T.Vector3, number]) {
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
        // Both faces of a thin blade are split along the same diagonal. With
        // opposite ones they cut through each other as soon as it twists.
        if (2 * k > columns) triangles.push(a, b, d, a, d, e)
        else triangles.push(a, b, e, e, b, d)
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
    n.forEach((v, i) => {
      if (v.lengthSq() < 1e-24) v.set(sign, 0, 0)
      v.normalize().multiplyScalar(sign)
      // A patch takes over the shading of the skin it runs into.
      const [under, share] = settle?.(Math.floor(i / stride), i % stride) ?? [v, 0]
      if (share) v.lerp(under, share).normalize()
      normals.push(v.x, v.y, v.z)
    })
    if (sign < 0) for (let i = first; i < triangles.length; i += 3)
      [triangles[i], triangles[i + 1]] = [triangles[i + 1], triangles[i]]
  }
  // Wet coats. A young or female sea lion is a warm, dark tan under water,
  // never the ginger of a dry animal on the beach.
  const back = vec(seal ? 0x7b7d76 : bull ? 0x35261b : 0x5a4330),
    flank = vec(seal ? 0xa09f93 : bull ? 0x3f2d21 : 0x71563f),
    belly = vec(seal ? 0xbbb7a8 : bull ? 0x35281f : 0x574233),
    throat = vec(seal ? 0xb5b1a3 : bull ? 0x4c392c : 0x83674e),
    tan = vec(bull ? 0x957754 : 0x93785a),
    hide = vec(seal ? 0x625e56 : bull ? 0x2c2522 : 0x302824)
  function pelt(x: number, a: number) {
    const up = cos(a)
    const c = flank.clone().lerp(back, smooth(up, -.1, .75)).lerp(belly, smooth(-up, .15, .85))
    c.lerp(throat, smooth(x, .34, .6) * smooth(-up, -.15, .6) * (bull ? .7 : .85))
    if (!seal) {
      // The muzzle and brow are paler than a wet back.
      c.lerp(tan, (bull ? .4 : .42) * smooth(x, .7, .79))
      if (bull) c.lerp(tan, .88 * bell(x, .65, .06) * Math.max(0, up) ** 2.4)
    }
    // Soft contact shade in the hollows, a little lift on the high points.
    return c.multiplyScalar(1 + T.MathUtils.clamp(body.relief(x, a) * 20, -.26, .1))
  }
  // Extra stations round the face and shoulders at High quality.
  const rows = (seal ? spotted : bull ? male : cow).map(row => row[0])
  const stations: number[] = []
  rows.forEach((x, i) => {
    if (low && (x < .05 && x > -.5 && !(i % 2) || i === 2)) return
    stations.push(x)
    if (!low && i < rows.length - 3 && x > -.12) stations.push((x + rows[i + 1]) / 2)
  })
  const sides = low ? 18 : 36
  // Distance along the back in units of the local radius keeps spots and
  // fur clumps the same shape from the pelvis to the crown.
  const along = [0]
  stations.forEach((x, i) => {
    if (!i) return
    const [, top, , under, w] = section((x + stations[i - 1]) / 2)
    along.push(along[i - 1] + (x - stations[i - 1]) / Math.max(.03, (top - under + 2 * w) / 4))
  })
  const alongAt = (x: number) => {
    let i = 1
    while (i < stations.length - 1 && x > stations[i]) i++
    return T.MathUtils.mapLinear(x, stations[i - 1], stations[i], along[i - 1], along[i])
  }
  sheet(stations.length - 1, sides, 0, (j, k) => {
    const a = (k / sides - .5) * tau
    return [point(stations[j], a), pelt(stations[j], a), along[j], a]
  })

  for (const side of [-1, 1]) {
    // The eyeball and both lids are one swelling in the skin. The shader
    // draws the opening, so its outline is never a polygon. The skirt keeps
    // the coordinates of the fur it lies on and has no seam.
    const at = skinFrame(face.eye, side * face.lift)
    const lids = low ? [0, .7, 1, 1.22, 2.3] : [0, .42, .76, 1, 1.17, 1.55, 2.3]
    const lift = low ? [.0047, .0034, .0011, .0021, -.0009] : [.0048, .0042, .0029, .0010, .0024, .0014, -.0009]
    const around = low ? 10 : 16
    const spot = (j: number, k: number) => {
      const r = lids[j], t = (k / around) * tau
      return [face.eye + r * cos(t) * face.wide * at.u.x, face.lift - r * sin(t) * face.tall / at.reach, r, t]
    }
    sheet(lids.length - 1, around, 0, (j, k) => {
      const [x, a, r, t] = spot(j, k)
      const brow = .0013 * bell(r, 1.35, .35) * Math.max(0, sin(t))
      const p = point(x, side * a, lift[j] * (seal ? 1.2 : bull ? .8 : 1) + brow)
      return [p, pelt(x, a), alongAt(x), side * a, 1 + r]
    }, at.n, (j, k) => {
      const [x, a, r] = spot(j, k), share = smooth(r, 1.15, 1.6)
      return [share ? skinFrame(x, side * a).n : at.n, share]
    })
    if (!seal) {
      // Small rolled ear flaps lie back along the head. Seals have none.
      const x = bull ? .64 : .646, rows = low ? 3 : 5, around = low ? 5 : 8
      const ear = skinFrame(x, side * 1.4), size = bull ? .86 : 1
      const axis = V().addScaledVector(ear.u, -.95).addScaledVector(ear.v, -.27).normalize()
      const wide = V().crossVectors(ear.n, axis).normalize()
      sheet(rows, around, 0, (j, k) => {
        const u = j / rows, t = (k / around) * tau
        // The root is a low fold in the skin. The tip is blunt and stands clear.
        const grow = smooth(u, 0, .55), tip = sqrt(Math.max(0, 1 - u ** 5)) * (1 - .3 * u)
        const p = ear.p.clone().addScaledVector(axis, size * .05 * u)
          .addScaledVector(ear.n, size * (-.0026 + .0092 * smooth(u, .08, .85) + .0041 * (.32 + .68 * grow) * tip * cos(t)))
          .addScaledVector(wide, size * .0062 * (.3 + .7 * grow) * tip * sin(t))
        return [p, pelt(x, 1.4).lerp(hide, .55 * smooth(u, .12, .8)), u, t, 4]
      }, undefined, j => [ear.n, 1 - smooth(j / rows, 0, .5)])
    }
    // Vibrissae: every vertex starts at the follicle. The shader draws the
    // curve, so a hair can bend in the current without changing length.
    function hair(root: T.Vector3, dir: T.Vector3, length: number, limp: number, shade: number, seed: number, segments: number) {
      const start = loose.points.length / 3
      for (let j = 0; j <= segments; j++) for (const edge of [-1, 1]) {
        thread(root, dir, [length, limp, shade], [edge, seed], -j / segments - .001)
        if (!j || edge < 0) continue
        const d = start + 2 * j
        loose.triangles.push(d - 2, d - 1, d, d, d - 1, d + 1)
      }
    }
    // Low draws the long rear hairs and a few short ones.
    const plan = low ? [[0, 5], [1, 5], [2, 5], [3, 5], [4, 4], [1, 3], [2, 3], [3, 3], [2, 1], [3, 0]] :
      [0, 1, 2, 3, 4].flatMap(row => [5, 4, 3, 2, 1, 0].map(col => [row, col])).filter(([row, col]) => row % 4 || col > 2 || col && row)
    for (const [row, col] of plan) {
      const a = face.pad[1] + (row - 2) * bed.row
      const x = face.pad[0] + .0215 - bed.column * col - bed.lag * (row % 2)
      const root = skinFrame(x, side * a), f = col / 5, i = 7 * row + col
      const length = (.018 + .112 * f ** 1.5) * (1 - .07 * (row - 2.3) ** 2) * (.92 + .13 * sin(i * 3.31)) * (bull ? 1.22 : seal ? .84 : 1)
      // They stand out from the pad and fan from the cheek to the chin.
      const dir = root.n.clone().multiplyScalar(.72 - .1 * f).addScaledVector(root.u, .1 - .62 * f)
        .addScaledVector(root.v, .17 - .19 * row + .05 * sin(i * 4.7)).normalize()
      // The lowest row grows where the skin already turns in to the lips.
      dir.z += side * Math.max(0, .34 - side * dir.z)
      dir.normalize()
      hair(root.p.addScaledVector(root.n, -.0008), dir, length, .5 + .55 * f + .12 * sin(i * 2.3), .82 + .18 * sin(i * 11.3), (i * .618) % 1,
        (low ? [2, 2, 2, 3, 4, 4] : [3, 3, 4, 6, 7, 7])[col])
    }
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const root = skinFrame(face.eye - .002 - .009 * i, side * (face.lift - .4))
      hair(root.p, root.n.clone().addScaledVector(root.u, -.75).normalize(), .026 + .006 * i, .5, .45, .3 + .4 * i, low ? 2 : 3)
    }
    limb(side)
  }

  // Fore and hind flippers. Coordinates run chordwise from the trailing to
  // the leading edge and outward from the joint. The shader cuts the toes.
  function limb(side: number) {
    const girth = section(.2)[4]
    const span = low ? 8 : 12, half = low ? 4 : 7
    sheet(span, 2 * half, side, (j, k) => {
      const q = j / span, u = q + .3 * q * (1 - q), top = k <= half
      // The upper and lower skin meet all the way round the blade.
      const rim = j === span || k % half === 0
      const c = cos((k / half) * PI) // +1 at the leading edge
      if (seal) {
        // A short furred paw. The first digit is the longest.
        const reach = .2 * u, width = .046 + .006 * smooth(u, .1, .6) - .008 * smooth(u, .75, 1)
        const thick = rim ? 0 : (.026 * (1 - u) ** 1.3 + .007 * (1 - u * .6)) * sqrt(1 - c * c)
        const p = V(.335 + width * c - .05 * u * u, -.066 + (top ? 1 : -1) * thick,
          side * (.62 * section(.33)[4] + reach))
        return [p, pelt(.335, 1.95).lerp(flank, smooth(u, .2, .6)).lerp(hide, .45 * smooth(u, .4, 1)), c, u, u]
      }
      const long = bull ? .55 : .5
      // Straight, heavy leading edge. The bare blade bends back at the tip.
      const lead = .06 + .02 * smooth(u, 0, .3) - .012 * u - .125 * u ** 3
      const width = (bull ? 1.1 : 1) * (.078 + .006 * bell(u, .24, .2) - .012 * smooth(u, .5, .95)) * (1 - .5 * smooth(u, .66, 1) ** 1.5)
      const loft = (.034 * (1 - smooth(u, 0, .34)) + .0125 * (1 - u) ** .7 + .0025)
      // Blunt in front, where the arm bones run, and thin along the back.
      const thick = rim ? 0 : loft * sqrt(1 - abs(c) ** (c > 0 ? 3.4 : 2)) * (.42 + .58 * smooth(c, -1, .55))
      // A fold of skin ties the back of the arm to the ribs and fans out
      // where it reaches them.
      const web = (.07 * (1 - smooth(u, -.2, .66)) + .06 * (1 - smooth(u, .1, .42)) ** 2) * ((1 - c) / 2) ** 2
      const p = V(.2 + lead - width + width * c - web, -.045 + (top ? 1 : -1) * thick,
        side * (.42 * girth + (long + .18 * girth) * u))
      // Short fur reaches the wrist above and thins out sooner on the palm.
      const colour = pelt(T.MathUtils.clamp(p.x, .04, .3), top ? 1.7 : 1.95)
        .lerp(flank.clone().lerp(belly, top ? 0 : .3), smooth(u, .12, .4))
        .lerp(hide, smooth(u - .06 * c, .36, top ? .72 : .7))
      return [p, colour, c, u, u]
    })
    // Hind feet: three flexible inner toes between two broad outer ones.
    const across = low ? 4 : 6, length = low ? 5 : 8
    sheet(length, 2 * across, side * 2, (j, k) => {
      const u = j / length, top = k <= across
      const c = cos((k / across) * PI) * -1
      const wide = seal ? .036 + .056 * smooth(u, .15, .95) : .036 + .03 * smooth(u, .2, .9)
      const thick = ((seal ? .034 : .042) * (1 - smooth(u, -.1, .55)) + .0052 * (1 - .72 * u)) * sqrt(Math.max(0, 1 - c * c))
      const reach = seal ? -.5 - .36 * u : -.5 - .425 * u
      const t = j === length || k % across === 0 ? 0 : (top ? 1 : -1) * Math.max(.0004, thick)
      const p = seal
        ? V(reach, c * wide, side * (.026 + .03 * u) + t)
        : V(reach, -.004 + t, side * (.034 + .03 * u) + c * wide)
      // The ankle wears the coat of the pelvis it slides out of.
      const colour = pelt(-.53, seal ? Math.atan2(abs(p.z), p.y) : top ? 1.2 : 1.9).lerp(hide, smooth(u, .2, .62))
      return [p, colour, c, u, u]
    })
  }
  // Air let go through the nostrils. Quads wait inside the snout and are
  // set free along the path of the nose.
  const rand = randGen(817), count = low ? 11 : 28, snout = V(face.nose[0] - .03, face.nose[1], 0)
  for (let i = 0; i < count; i++) {
    const start = loose.points.length / 3, release = (i + .7 * rand()) / count, size = .0021 + .0062 * rand() ** 2.3
    const seed = V(rand() - .5, rand() - .5, rand() - .5).normalize()
    for (const corner of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) thread(snout, seed, [release, size, i % 2 ? 1 : -1], corner, 5)
    loose.triangles.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }
  const reach = new T.Sphere(V(), 1.25)
  const [geometry, fringe] = [solid, loose].map(list => {
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.Float32BufferAttribute(list.points, 3))
    mesh.setAttribute('normal', new T.Float32BufferAttribute(list.normals, 3))
    mesh.setAttribute('coat', new T.Float32BufferAttribute(list.coat, 3))
    mesh.setAttribute('flipper', new T.Float32BufferAttribute(list.rig, 2))
    mesh.setAttribute('skin', new T.Float32BufferAttribute(list.skin, 2))
    mesh.setIndex(list.triangles)
    mesh.boundingSphere = reach
    return mesh
  })
  const ear = skinFrame(bull ? .611 : .614, 1.46)
  // How the fur coordinates of the trunk run past the shoulder.
  const joint = seal ? .335 : .2, pace = (alongAt(joint + .08) - alongAt(joint - .08)) / .16
  return {
    geometry, fringe, face, eye: skinFrame(face.eye, face.lift), ear: ear.p.addScaledVector(ear.v, -.003),
    fur: [alongAt(joint) - pace * joint, pace],
  }
}

// Twelve frames along the spine, blended with a quadratic B-spline. They
// are laid along the swimming path on the CPU, so the shoulders, hips and
// feet pass through the water the head has already turned into.
const joints = 12, gap = .2, tailmost = -1.15, breast = 6
// One breath leaves in this many seconds, sampled at this many moments.
const puff = 1.3, puffs = 6
const stroke = `
  uniform float t;
  uniform vec4 spine[${3 * joints}];
  // Stroke phase, roll rate, blades held out to steer, spread of the toes.
  uniform vec4 effort;
  uniform vec2 kick;
  uniform float texelAngle;
  // Water streaming past the whiskers, in the frame of the skull.
  uniform vec3 stream;
  // Swell of the ribs in metres, open nostrils, seconds since a breath began.
  uniform vec3 breath;
  uniform vec3 trail[${puffs}];
  const float PACE=${((puffs - 1)/puff).toFixed(4)};
  attribute vec2 flipper, skin;
  attribute vec3 coat;
  varying vec3 P,N,dye,local,grainAxis,rise;
  varying vec4 feature;
  // Contact shade, open sun, gathered skin, coverage.
  varying vec4 touch;
  mat2 turn(float a) {float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  vec3 swing(vec3 p,vec3 a,float side){
    p.xy=turn(-a.x)*p.xy;
    p.yz=turn(-side*a.y)*p.yz;
    p.xz=turn(side*a.z)*p.xz;
    return p;
  }
  // Twist, rise and sweep of a foreflipper at one station of the blade.
  vec3 oar(float side,float span){
    // The wrist and tip follow the elbow a moment later.
    float phase=fract(effort.x-.05*span*span);
    #ifdef HARBOR_SEAL
      // Short paws lie flat on the ribs and open to steer or brake.
      float open=clamp(effort.z+.35*side*effort.y,0.,1.);
      return (.8+.2*smoothstep(.0,.3,span))*vec3(mix(1.12,.45,open),mix(-.5,-.62,open),mix(1.3,.5,open));
    #else
      // Reach forward and up, pull down and back, press the palms
      // against the belly, then glide with the blades along the flanks.
      float reach=smoothstep(.0,.24,phase),drive=smoothstep(.262,.44,phase),tuck=smoothstep(.41,.62,phase);
      vec3 beat=vec3(1.-reach+tuck,reach-drive,drive-tuck);
      float open=beat.x*clamp(effort.z,0.,1.);
      float sweep=dot(beat,vec3(1.36,.02,.52))-.62*open;
      float lift=dot(beat,vec3(-.34,.5,-1.08))+.22*open+.34*side*effort.y*beat.x;
      float twist=dot(beat,vec3(1.02,-.2,.62))-.62*open;
      // Water load bows the thin outer blade against its motion.
      lift+=span*span*(.42*beat.z-.3*(reach-smoothstep(.12,.3,phase))+.1*beat.x);
      // The forearm is already swept back where it leaves the body.
      return (vec3(.3,.45,.62)+vec3(.7,.55,.38)*smoothstep(.0,.42,span))*vec3(twist,lift,sweep);
    #endif
  }
  // Centre of the blade, measured from the shoulder joint.
  vec3 arm(float side,float span){
    return swing(vec3(-.012-.05*span*span,0.,side*(OUTSET+REACH*span)),oar(side,span),side);
  }
  // Contact shade and shadow that both blades throw on the skin at p. Four
  // points down each blade stand in for it.
  vec2 shelter(vec3 p,vec3 n,vec3 sun){
    float near=0.,dark=0.;
    for(int i=0;i<8;i++){
      float s=i<4?-1.:1.;
      vec3 q=vec3(SHOULDER,s*.085)+arm(s,.24+.24*float(i%4))-p;
      float l=length(q),ahead=dot(q,sun);
      near+=smoothstep(.16,.03,l)*clamp(dot(n,q)/l+.3,0.,1.);
      dark=max(dark,smoothstep(.1,.035,length(q-sun*ahead))*smoothstep(.0,.05,ahead));
    }
    return vec2(1.-.42*min(1.,.6*near),1.-.8*dark);
  }
  void main(){
    vec3 p=position,n=normal,along=vec3(1.,0.,0.);
    vec3 sun=normalize(vec3(-.32,1.,-.27)*mat3(modelMatrix));
    dye=coat;
    local=position;
    touch=vec4(1.,1.,0.,1.);
    float side=sign(flipper.x),axis=abs(flipper.x),span=flipper.y;
    feature=vec4(axis<.5?span:0.,skin,axis);
    #ifdef FRINGE
    if(span>4.5){
      // A bead of air leaves where the nose was at that moment. It keeps
      // a little of the swimmer's speed, then wobbles towards the light.
      float age=breath.z-${puff.toFixed(1)}*coat.x,late=max(0.,age),life=1.7+1.2*fract(coat.x*7.3);
      float place=min(.999,coat.x)*${(puffs - 1).toFixed(1)};
      int j=int(place);
      vec3 from=trail[j],next=trail[j+1];
      // The newest step of the trail ends at the nose, not at a full step.
      float pace=min(1.,breath.z*PACE-float(j));
      vec3 q=mix(from,next,min(1.,fract(place)/max(.001,pace)))+(next-from)/max(.05,pace)*.3*(1.-exp(-6.*late));
      // Air slips up over the brow and streams along the back instead of
      // passing through the animal.
      float passed=length(next-from)/max(.05,pace)*PACE*late;
      vec3 aside=normalize(vec3(.75*normal.x,1.,.75*normal.z));
      q+=aside*(BARREL.x*SIZE+.02+.03*abs(normal.y))*smoothstep(0.,.62*SIZE,passed);
      q+=normal*(.004+.04*(1.-exp(-1.3*late)));
      q.y+=(.19+13.*coat.y)*(late-.12*(1.-exp(-8.*late)));
      q.xz+=min(1.,2.*late)*(.003+.9*coat.y)*vec2(sin(19.*late+40.*coat.x),cos(17.*late+23.*coat.x));
      float size=coat.y*SIZE*smoothstep(0.,.08,age)*(1.-smoothstep(life-.55,life,age))*smoothstep(-.03,-.12,q.y);
      grainAxis=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      rise=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      P=q+size*(skin.x*grainAxis+skin.y*rise);
      N=normalize(cameraPosition-q);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      return;
    }
    #endif
    float station=p.x;
    #ifdef FRINGE
      // A stiff, tapered hair bends in an even curve and never stretches.
      vec3 pull=coat.y*(stream+.055*sin(2.6*t+40.*skin.y+vec3(0.,1.7,3.1)));
      pull-=n*dot(pull,n);
      float force=length(pull)+1e-4,bend=1.3*(1.-exp(-force/1.3));
      vec3 way=pull/force;
      float a=-bend*span;
      p+=coat.x*(n*sin(a)+way*(1.-cos(a)))/bend;
      n=n*cos(a)+way*sin(a);
      along=n;
      dye=vec3(coat.z);
    #else
    if(axis>.5&&axis<1.5){
      vec3 root=vec3(SHOULDER,side*.085),pose=oar(side,span);
      station=root.x;
      p=swing(p-root,pose,side)+root;
      n=swing(n,pose,side);
      along=swing(vec3(0.,0.,-side),pose,side);
      // Where the arm leaves the body it takes on the roundness of the
      // flank, so fur and light run out along it without an edge.
      float girth=BARREL.x-BARREL.y*(p.x-BARREL.z)*(p.x-BARREL.z);
      float clear=length(p.yz+vec2(.005,0.))-girth;
      float merge=(1.-smoothstep(.01,.17,clear))*(1.-smoothstep(.5,.85,span));
      vec3 flank=normalize(vec3(2.*BARREL.y*(p.x-BARREL.z),p.y+.005,p.z));
      p+=n*.007*merge;
      n=normalize(mix(n,flank,.94*merge));
      float raised=smoothstep(.45,.85,1.-along.x*along.x);
      along=mix(along,vec3(1.,0.,0.),merge);
      // The trunk keeps the sun off a blade tucked under the belly.
      vec2 up=normalize(sun.yz+1e-4);
      float ahead=-dot(p.yz,up),aside=length(p.yz+up*ahead);
      touch.y=1.-.8*smoothstep(1.02,.7,aside/girth)*smoothstep(.0,.07,ahead)*step(-.45,p.x);
      touch.xy=mix(touch.xy,shelter(p,flank,sun),merge);
      // The hairs of the flank run on over the shoulder of a raised arm. On
      // a blade laid back along the body they already lie the same way.
      local=vec3(FUR.x+FUR.y*p.x,side*atan(max(1e-4,side*p.z),p.y+.005),merge*raised*(1.-smoothstep(.2,.6,span)));
    } else if(axis>1.5){
      local.z=0.;
      float fold=smoothstep(.12,.7,span);
      #ifdef HARBOR_SEAL
        // One webbed foot opens and pushes while the other folds past it.
        float push=clamp(.5+side*kick.x,0.,1.);
        float fan=mix(.42,1.34,push*kick.y+(1.-kick.y)*.18);
        p.y*=mix(1.,fan,fold);
        p.z+=side*span*.016+fold*(1.3-fan)*.012*side*skin.x*skin.x;
      #else
        float fan=.74+.62*effort.w;
        float middle=side*(.034+.03*span);
        p.z=mix(p.z,middle*(.72+.5*effort.w)+(p.z-middle)*fan,fold);
        // The web sags between the outer toes as the foot narrows.
        p.y+=-fold*(1.25-fan)*.016*skin.x*skin.x+.12*fold*side*effort.y*(p.z-middle);
      #endif
      vec3 hip=normalize(vec3(-.24*length(p.yz),2.1*p.y,p.z));
      n=normalize(mix(hip,n,smoothstep(.2,.52,span)));
    } else {
      // The rib cage narrows as the air in it is squeezed or let go.
      vec2 rib=vec2((p.x-.1)/.19,(abs(skin.y)-1.6)/1.1);
      if(span==0.)p+=n*breath.x*exp(-dot(rib,rib));
      if(span==0.&&p.x>SHOULDER_X-.52&&p.x<SHOULDER_X+.3){
        #ifndef HARBOR_SEAL
          // Chest and shoulder muscles gather on the pull.
          float work=smoothstep(.2,.36,effort.x)-smoothstep(.42,.66,effort.x);
          vec2 q=vec2((p.x-.2)/.11,(abs(skin.y)-1.7)/.62);
          p+=n*work*.0085*exp(-dot(q,q));
        #endif
        touch.xy=shelter(p,n,sun);
        vec3 slant=vec3(0.);
        float heap=0.;
        for(int i=0;i<2;i++){
          float s=float(2*i)-1.;
          vec3 w=p-vec3(SHOULDER,s*.085),elbow=arm(s,.3);
          // Loose skin rolls over the upper arm and moves with it.
          vec3 off=w-elbow*clamp(dot(w,elbow)/dot(elbow,elbow),0.,1.);
          float r=length(off)+1e-4,k=clamp((ROLL.x-r)/(ROLL.x-.03),0.,1.);
          heap+=k*k*(3.-2.*k);
          slant-=6.*k*(1.-k)/(ROLL.x-.03)*off/r;
        }
        p+=n*ROLL.y*heap;
        slant*=ROLL.y;
        n=normalize(n-slant+n*dot(slant,n));
      }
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
    if(axis<.5&&span==0.){
      // Length of the skin along the back. It gathers on the inside of a
      // bend and draws smooth on the outside.
      vec3 dw=vec3(f-.5,-2.*f,f+.5)/${gap};
      vec3 run=vec3(dot(spine[k-3]*dw.x+spine[k]*dw.y+spine[k+3]*dw.z,q)+r0.x,
        dot(spine[k-2]*dw.x+spine[k+1]*dw.y+spine[k+4]*dw.z,q)+r1.x,
        dot(spine[k-1]*dw.x+spine[k+2]*dw.y+spine[k+5]*dw.z,q)+r2.x);
      touch.z=1.-length(run);
    }
    p=vec3(dot(r0,q),dot(r1,q),dot(r2,q));
    n=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
    along=vec3(dot(r0.xyz,along),dot(r1.xyz,along),dot(r2.xyz,along));
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    grainAxis=normalize(mat3(modelMatrix)*along);
    rise=normalize(mat3(modelMatrix)*vec3(r0.y,r1.y,r2.y));
    #ifdef FRINGE
      // True width, down to a pixel. Thinner than that the hair fades.
      float texel=distance(P,cameraPosition)*texelAngle;
      float wide=THICK*(1.+.84*span)*(.45+.55*smoothstep(.02,.07,coat.x)),shown=max(wide,.9*texel);
      float order=fract(skin.y*37.),seen=1.-smoothstep(1.8+2.*order,3.4+3.*order,texel/.0008);
      touch.w=wide/shown*seen;
      vec3 across=cross(N,cameraPosition-P);
      P+=skin.x*shown*step(.02,seen)*across/max(1e-5,length(across));
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const skylight =
  common +
  `
  varying vec3 P,N,dye,local,grainAxis,rise;
  varying vec4 feature,touch;
  // Overhead light through a rippled surface, seen in wet skin and eyes.
  vec3 window(vec3 r,float gloss){
    float disc=smoothstep(.66-gloss,.66+gloss,r.y+.05*sin(9.*r.x+t)*sin(7.*r.z-.7*t));
    return mix(vec3(.02,.07,.085),vec3(.19,.36,.39),smoothstep(-.4,.6,r.y))+vec3(.42,.66,.68)*disc;
  }`
const wisps =
  skylight +
  `
  void main(){
    vec3 v=normalize(cameraPosition-P),key=normalize(vec3(-.32,1.,-.27));
    vec2 uv=feature.yz;
    if(feature.x>4.5){
      // Air in water is a mirror at the rim and clear in the middle.
      float r=dot(uv,uv);
      if(r>1.)discard;
      vec3 b=normalize(N*sqrt(1.-r)+grainAxis*uv.x+rise*uv.y);
      float rim=smoothstep(.12,.9,r);
      vec3 air=mix(deep(-v)*1.12,1.3*window(reflect(-v,b),.3),.2+.8*rim);
      air+=vec3(.7,.86,.85)*smoothstep(.93,.985,dot(b,normalize(key+.8*v)));
      gl_FragColor=vec4(fogMix(air*(1.-.69*dusk),P),(1.-smoothstep(.82,1.,r))*(.5+.5*rim));
    } else {
      // Whiskers are translucent horn, a little darker at the root.
      float lit=dot(normalize(grainAxis),key);
      vec3 horn=vec3(.66,.6,.5)*dye.x*(.5+.5*smoothstep(0.,.4,-feature.x));
      horn*=vec3(.52,.61,.61)+vec3(.5,.47,.42)*sqrt(max(0.,1.-lit*lit));
      gl_FragColor=vec4(fogMix(horn*(1.-.69*dusk),P),touch.w);
    }
  }`
const wetCoat =
  skylight + diffuseCaustic +
  `
  uniform vec3 eyeAt,eyeU,eyeV,eyeN,earAt,breath;
  uniform vec4 lips,muzzle,iris;
  uniform float blink;
  float band(float x,float w){x/=w;return exp(-x*x);}
  // Noise in long strands. Every row starts somewhere else, so the ends of
  // neighbouring hairs never line up.
  float strand(float x,float row){
    x+=31.*hash(vec2(row,7.));
    float i=floor(x),f=x-i;
    return mix(hash(vec2(i,row)),hash(vec2(i+1.,row)),f*f*(3.-2.*f));
  }
  float pile(vec2 p){
    float row=floor(p.y),f=p.y-row;
    return mix(strand(p.x,row),strand(p.x,row+1.),f*f*(3.-2.*f));
  }
  void main(){
    vec3 v=normalize(cameraPosition-P),key=normalize(vec3(-.32,1.,-.27));
    float mark=feature.x,limb=feature.w;
    vec2 uv=feature.yz;
    vec3 n=normalize(N);
    vec3 axis=normalize(grainAxis-n*dot(grainAxis,n)),across=cross(axis,n);
    vec3 c=dye;
    float wet=0.,shade=touch.x,alpha=1.;
    vec2 slope=vec2(0.);
    // Relief in metres, broad and fine. One pair of derivatives at the end
    // turns all of it into a normal.
    float broad=0.,fine=0.;
    float texel=max(fwidth(uv.x),fwidth(uv.y)),pixel=.6*length(fwidth(P));
    vec3 at=vec3(local.xy,abs(local.z));
    float open=0.;
    vec3 lens=vec3(0.);
    // Wet guard hairs lie back in soft, tapering clumps, along the body and
    // out along the arms.
    vec2 lie=limb>.5?uv.yx*LAY:mark>3.5?local.xy*vec2(16.,24.):uv;
    float hairs=max(fwidth(lie.x),fwidth(lie.y)),close=1.-smoothstep(.006,.03,hairs);
    float clump=pile(lie*vec2(4.4,15.)),strands=0.;
    if(close>0.)strands=close*(pile(vec2(lie.x*11.,lie.y*88.+1.6*clump))-.5);
    // At the shoulder they still follow the flank, then turn into the arm.
    float join=limb>.5?max(0.,local.z):0.;
    if(join>0.){
      float lock=pile(local.xy*vec2(4.4,15.)),even=1./length(vec2(join,1.-join));
      strands=even*mix(strands,close*(pile(vec2(local.x*11.,local.y*88.+1.6*lock))-.5),join);
      clump=.5+even*(mix(clump,lock,join)-.5);
    }
    slope.y=.15*(clump-.5)*(1.-smoothstep(.03,.12,hairs))+.3*strands;
    float coated=1.+.24*(clump-.5)*(1.-.75*smoothstep(.02,.07,hairs))+.2*strands;
    if(limb>.5){
      // Five digits. The outline is cut here, so every toe has a round tip.
      float k=.5-.5*uv.x,d=5.*k,id=min(4.,floor(d)),f=2.*(d-id)-1.;
      float lobe=1.-sqrt(max(0.,1.-f*f)),reach,claw=0.;
      #ifdef HARBOR_SEAL
        if(limb<1.5){
          claw=.062*sqrt(max(0.,1.-22.*f*f));
          reach=.88-.15*k-.06*lobe+claw;
        } else reach=.82+.16*pow(abs(uv.x),1.5)-.055*lobe;
      #else
        if(limb<1.5)reach=.99-.13*k*k-.009*lobe*smoothstep(.15,.5,k)-.07*band(k,.09);
        else reach=.9+.085*uv.x*uv.x-.075*lobe;
      #endif
      // The edge is one pixel soft, also on a blade seen from the side.
      float rest=reach-uv.y;
      alpha=clamp(.5+rest/(length(vec2(dFdx(rest),dFdy(rest)))+1e-5),0.,1.);
      if(alpha<.04)discard;
      float bare=smoothstep(.36,.66,uv.y-.05*uv.x+.09*(noise(uv*vec2(7.,23.))-.5));
      float web=smoothstep(.3,.7,uv.y),bone=limb>1.5?1.:.42;
      // Finger bones under leather. The grooves between them are round, so
      // the light never breaks up along a crease.
      broad+=bone*web*.0021*(1.-f*f)*(1.-f*f)*(1.-.5*smoothstep(.75,1.,uv.y));
      float grain=noise(vec2(uv.x*9.+3.*uv.y,uv.y*(limb>1.5?39.:74.)));
      fine+=bare*.0003*grain;
      c*=1.+bare*(.07*(grain-.5)-.15*bone*web*f*f);
      c*=mix(coated,1.,bare);
      slope*=mix(.55,1.,join)*(1.-bare);
      #ifdef HARBOR_SEAL
        c*=1.-.27*smoothstep(.46,.74,noise(uv*vec2(6.,17.)+3.))*(1.-.6*bare)*smoothstep(limb<1.5?.3:.1,.5,uv.y);
        c=mix(c,vec3(.19,.172,.155),smoothstep(.006,.03,claw)*smoothstep(reach-claw-.075,reach-claw-.03,uv.y));
      #else
        // Small nails sit well back from the soft tips of the inner toes.
        if(limb>1.5&&dot(n,rise)>0.){
          float nail=1.-smoothstep(.5,1.05,length(vec2(f/.17,(uv.y-.7)/.024)));
          nail*=1.-step(1.2,abs(id-2.));
          c=mix(c,vec3(.15,.13,.11),.6*nail);
          fine+=.0007*nail;
        }
      #endif
      wet=bare*.6;
    } else {
      float cloud=noise(uv*vec2(1.6,2.3)+3.7);
      // Skin folds only where the back is actually shortened by a bend.
      float gather=max(0.,FOLDS*(.13+smoothstep(.03,.24,touch.z))-.05);
      if(gather>0.){
        float run=uv.x*3.6+1.5*noise(vec2(uv.y*.9,uv.x*.7))+.16*uv.y*uv.y;
        float ring=floor(run),f=run-ring-.5;
        float broken=smoothstep(.22,.6,noise(vec2(uv.y*1.5+7.3*ring,ring)));
        float crease=.5+.5*cos(6.2832*f);
        broad-=gather*.0062*broken*crease;
        shade*=1.-.17*gather*broken*crease*crease;
      }
      #ifdef HARBOR_SEAL
        // Small slate spots, some fused, on a silver ground. They crowd
        // together along the back and thin out below and on the face.
        float facial=smoothstep(.6,.72,local.x);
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
          float size=(.14+.52*fract(h*7.3)*fract(h*7.3))*(.5+.72*mantle)*(1.-.42*facial);
          float r=length(d)+.12*(strands+.5*clump-.25);
          float aa=.07+7.*texel;
          ink=max(ink,(1.-smoothstep(size-aa,size+aa,r))*(.55+.45*h2));
          halo=max(halo,step(.72,h2)*(1.-smoothstep(.07,.2+aa,abs(r-size-.2))));
        }
        c*=1.+.26*(cloud-.5)-.16*mantle;
        c+=.09*halo*(1.-ink)*mantle*(1.-facial);
        c=mix(c,vec3(.17,.175,.17),.86*ink*mix(.3+.7*smoothstep(.02,.55,mantle),.26,facial));
        c=mix(c,c*vec3(.72,.73,.74),facial*smoothstep(.62,.95,mantle));
      #else
        c*=.85+.3*cloud;
      #endif
      c*=coated;
      #ifndef HARBOR_SEAL
        // Shade under the ear flap, which lies back along the head.
        if(abs(local.x-earAt.x)<.05){
          vec3 e=(at-earAt)*vec3(.5,1.,1.);
          e.y-=.14*(at.x-earAt.x);
          c*=1.-.5*exp(-dot(e,e)*5200.)*(mark>3.5?smoothstep(.45,.05,uv.x):1.);
        }
      #endif
      if(local.x>.6&&mark<3.5){
        // The eye, in metres from its centre on the skin.
        vec3 e=at-eyeAt;
        vec2 q=vec2(dot(e,eyeU),dot(e,eyeV));
        float s=max(0.,1.-q.x*q.x/(OPENING.x*OPENING.x)),bow=pow(s,.62);
        // The front corner dips towards the nose.
        float tilt=-.12*q.x,shut=.94*blink;
        float under=tilt-OPENING.y*.86*bow,over=mix(tilt+OPENING.y*bow,under,shut);
        float corner=max(0.,abs(q.x)-OPENING.x);
        float edge=corner>0.?-length(vec2(corner,q.y-tilt)):min(over-q.y,q.y-under),beyond=max(0.,-edge);
        if(beyond<.03&&at.z>.012){
          float aa=.6*pixel+.00012,crisp=1.-smoothstep(.0005,.0013,pixel);
          open=smoothstep(-aa,aa,edge);
          // Dark, hairless lid margins, always wet.
          float margin=smoothstep(.0034,.0014,beyond)*(1.-open);
          c*=1.-SOCKET*smoothstep(.018,.001,beyond);
          c=mix(c,vec3(.098,.082,.074),.88*margin);
          wet=max(wet,margin);
          broad+=.0012*crisp*band(beyond-.0019,.0016);
          // A fold above the upper lid, a softer one under the eye.
          float fold=band(q.y-over-.0052-.0025*blink,.0013)*bow;
          float bag=band(under-q.y-.0053,.0017)*bow;
          c*=1.-.32*fold-.16*bag;
          broad-=crisp*(.001*fold+.0006*bag);
          // The wet corner runs on towards the nose.
          vec2 tear=q-vec2(OPENING.x+.004,-.0035);
          c*=1.-.45*exp(-dot(tear*tear,vec2(17000.,170000.)));
          if(open>0.){
            vec3 rest=normalize(eyeN+(q.x*eyeU+q.y*eyeV)/.0205);
            rest.z*=sign(local.z);
            vec3 ahead=normalize(grainAxis),up=normalize(rise-ahead*dot(rise,ahead));
            vec3 ball=normalize(ahead*rest.x+up*rest.y+cross(ahead,up)*rest.z);
            vec2 gaze=q-(local.z>0.?iris.xy:iris.zw);
            float ring=length(gaze)/IRIS;
            // Dark brown iris round a wide pupil, and a muted white that
            // shows only when the eye turns.
            float fibre=noise(vec2(9.*atan(gaze.y,gaze.x),2.5*ring));
            vec3 brown=mix(vec3(.115,.066,.038),vec3(.045,.029,.021),smoothstep(.55,.98,ring))*(.75+.5*fibre);
            lens=mix(brown,vec3(.135,.108,.096),smoothstep(.95,1.1,ring));
            lens*=1.-.4*band(ring-1.,.1);
            lens=mix(vec3(.011,.013,.016),lens,smoothstep(PUPIL-.09,PUPIL+.07,ring));
            // The upper lid shades the ball.
            float lash=over-q.y;
            lens*=mix(.22,1.,smoothstep(.0002,.0062,lash));
            vec3 r=reflect(-v,ball);
            float fresnel=pow(1.-clamp(dot(ball,v),0.,1.),3.);
            float seen=smoothstep(.0008,.004,lash);
            lens+=window(r,.12)*(.055+.34*fresnel)*seen;
            // The surface makes one soft, broken catchlight.
            vec3 glint=normalize(key+.85*v);
            float spark=dot(r,glint)+.03*sin(9.*r.x+2.1*t)*sin(7.*r.z-1.7*t);
            lens+=vec3(.5,.64,.65)*smoothstep(.955,1.,spark)*seen;
            // Tears gather along the lower lid.
            float line=max(.0006,1.2*pixel);
            lens+=vec3(.2,.27,.27)*.0006/line*band(q.y-under-.0007,line)*(.35+.65*bow);
          }
        }
        // Lips. The crease fades into the cheek below the eye.
        if(local.x>lips.x-.03){
          float f=clamp((local.x-lips.x)/(lips.z-lips.x),0.,1.),front=smoothstep(.74,1.,f);
          float line=mix(lips.y,lips.w,f)-.0025*sin(3.14159*f);
          // Parted under the nose, hanging below each pad.
          line+=front*(.0052*band(at.z,.0095)-.0042*band(at.z-.021,.0125));
          float d=local.y-line,lip=smoothstep(lips.x-.02,lips.x+.03,local.x);
          c*=1.-lip*(1.-.25*front)*(.7*band(d,.0009)+.3*band(d+.0016,.0042));
          shade*=1.-.3*lip*smoothstep(-.017,-.001,d)*step(d,0.);
          broad+=lip*(.0016*band(d-.0052,.0042)+.0011*band(d+.0056,.0036)-.0026*band(d,.0016));
          // Follicles sit in rows on the pads, one under every whisker.
          float row=(abs(uv.y)-PAD.y)/${bed.row}+2.,near=floor(row+.5);
          float col=(PAD.x+.0215-${bed.lag}*mod(near,2.)-local.x)/${bed.column};
          float spot=length(vec2((fract(col+.5)-.5)*${bed.column},(row-near)*.0068));
          float pad=smoothstep(-.7,-.4,row)*smoothstep(4.7,4.4,row)*smoothstep(-.7,-.4,col)*smoothstep(5.8,5.4,col)*step(0.,d);
          float follicle=pad*(1.-smoothstep(.0003,.0015,spot));
          c*=1.-.3*follicle*(1.-smoothstep(.0008,.0024,pixel));
          fine-=.0003*follicle;
          // Nose leather: a broad top, narrower where it meets the lip.
          vec2 pq=vec2(at.z/muzzle.z,(local.y-muzzle.y)/muzzle.w);
          pq.x/=1.+.2*pq.y;
          float rim=pow(pow(abs(pq.x),2.5)+pow(abs(pq.y),2.5),.4);
          float leather=(1.-smoothstep(.8,1.06,rim+.1*(clump-.5)))*smoothstep(muzzle.x-.034,muzzle.x-.016,local.x);
          float pebble=noise(at.zy*820.);
          c=mix(c,NOSE*(.9+.3*pebble+.22*pq.y),leather);
          wet=max(wet,.85*leather);
          // Slits curl outwards at the top and close tight under water.
          float slit=pq.x-(NOSTRIL),tall=smoothstep(-.62,-.3,pq.y)*smoothstep(.72,.4,pq.y);
          float part=(.075+.05*pq.y)*(1.+1.6*breath.y),hole=leather*tall*band(slit,part);
          c*=1.-.9*hole;
          wet*=1.-.8*hole;
          broad+=leather*tall*(.0017*band(slit-.27,.2)-.0022*band(slit,1.25*part));
          // Groove from the nose down to the lip.
          float cleft=front*band(at.z,.0013)*smoothstep(muzzle.y+.1*muzzle.w,muzzle.y-.7*muzzle.w,local.y)*step(0.,d);
          c*=1.-.42*cleft;
          broad-=.0011*cleft;
          fine+=leather*.00022*pebble;
          slope*=1.-.85*leather;
        }
        #ifdef HARBOR_SEAL
          // The ear is just a small opening behind the eye.
          float ear=length((at-EAR)*vec3(1.,1.5,1.));
          c*=1.-.8*(1.-smoothstep(.0012,.0045,ear));
          broad-=.0012*band(ear,.0035);
        #endif
      }
      if(mark>3.5){
        // The flap is rolled. Its slit faces down and back.
        float slot=band(uv.y-(local.z>0.?EARSLOT:6.2832-EARSLOT),.42)*smoothstep(.2,.5,uv.x)*smoothstep(1.,.8,uv.x);
        c*=1.-.6*slot;
        broad-=.0012*slot;
        shade*=.68;
      }
    }
    // Sum of the relief, faded out before it can crawl.
    float bump=broad*(1.-smoothstep(.0022,.007,pixel))+fine*(1.-smoothstep(.0005,.0016,pixel));
    vec3 px=dFdx(P),py=dFdy(P),rx=cross(py,n),ry=cross(n,px);
    float area=dot(px,rx);
    vec3 grade=sign(area)*SIZE*(dFdx(bump)*rx+dFdy(bump)*ry);
    n=normalize(max(1e-9,abs(area))*n-grade*smoothstep(.04,.3,dot(n,v)));
    n=normalize(n-axis*slope.x-across*slope.y);
    float facing=dot(n,key),top=max(0.,facing);
    float net=top*(1.-smoothstep(3.,16.,-P.y))*touch.y;
    if(net>.01){float ripple=shelfCaustic(P*1.7);net*=ripple*(.45+.75*ripple);}
    float ndv=clamp(dot(n,v),0.,1.),upward=smoothstep(-.5,.8,n.y);
    // Bright water above, a dim teal floor below, one soft key.
    vec3 light=mix(vec3(.37,.46,.47),vec3(.70,.84,.86),smoothstep(-.85,.9,n.y))*shade;
    light+=vec3(.66,.64,.58)*pow(smoothstep(-.3,1.,facing),1.6)*touch.y*(.5+.5*shade)+vec3(.46,.5,.44)*net;
    if(limb>.5)light+=vec3(.05,.07,.07)*smoothstep(.15,.5,uv.y);
    vec3 col=c*light;
    // Wet fur shines in a band across the hairs, cool like the surface.
    vec3 h=normalize(key+v),lay=normalize(axis+n*(.5*slope.y+.12*slope.x));
    float th=dot(lay,h),satin=pow(max(0.,1.-th*th),12.)*pow(max(0.,dot(n,h)),7.);
    col+=vec3(.34,.5,.52)*GLOSS*(1.-wet)*shade*(satin*(.35+.65*touch.y)+.55*upward*pow(1.-ndv,2.6));
    // Bare skin takes a tighter highlight.
    float nh=max(0.,dot(n,h));
    col+=wet*shade*(vec3(.4,.54,.55)*.22*pow(nh,30.)*touch.y+(.03+.16*pow(1.-ndv,4.))*window(reflect(-v,n),.3));
    col=mix(col,lens,open);
    col*=1.-.69*dusk;
    gl_FragColor=vec4(fogMix(col,P),alpha);
  }`

// A broad pass on the edge of the kelp bed, well outside the vertical line.
// Sample from game time so a rewind restores both pose and position.
// The lenses stand on the +X and +Z sides of the line. Both animals pass
// on the other two, so they are seen beside or behind the athlete.
const track = new T.CatmullRomCurve3(
  [
    [6.4, -2, -9.4],
    [4.1, -2.77, -8.17],
    [2.48, -3.97, -6.35],
    [1.17, -5.42, -4.41],
    [-0.54, -6.78, -2.75],
    [-2.55, -7.36, -0.99],
    [-4.63, -7.76, 0.76],
    [-7.2, -8.34, 0.91],
    [-8.76, -8.74, -1.23],
    [-8.66, -8.72, -3.95],
    [-7.39, -8.31, -6.33],
    [-5.45, -7.62, -8.16],
    [-3.21, -6.67, -9.43],
    [-0.87, -5.44, -10.21],
    [1.57, -4.2, -10.5],
    [4.04, -3.01, -10.28],
  ].map(([x, y, z]) => V(x, y, z)),
  true,
)
// A mature male passes behind the line, higher in the water. Same period
// as the smaller swimmer so the two paths never intersect, different
// stroke and banking rhythms.
const outerPass = new T.CatmullRomCurve3(
  [
    [-9.2,-3.7,2.4], [-8.68,-3.3,4.6], [-7.2,-2.65,5.35], [-5.2,-2.8,4.52],
    [-3.56,-3.6,2.12], [-2.76,-4.47,-.73], [-1.34,-4.74,-3.45], [.91,-4.05,-5.2],
    [.06,-3.13,-7.91], [-2.31,-2.62,-9.4], [-5.1,-2.02,-10.2], [-7.85,-1.8,-9.57],
    [-9.4,-2.39,-7.89], [-9.16,-3.21,-5.5], [-8.62,-4.1,-2.89], [-8.84,-4.05,-.21],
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
  const stream = V(-.8, -.1, 0), breath = V(0, 0, -1), trail = Array.from({ length: puffs }, () => V()), iris = new T.Vector4()
  const { geometry, fringe, face, eye, ear, fur } = build(w.low, seal, bull)
  const f = (n: number) => n.toFixed(4), pair = (...n: number[]) => `vec${n.length}(${n.map(f).join()})`
  // 2.34 m from whisker pad to hind flippers, within the adult male range.
  // https://www.aquariumofpacific.org/onlinelearningcenter/species/california_sea_lion
  const size = bull ? 1.33 : 1
  const uniforms = {
    ...w.sea.u, gaze: { value: gaze }, lead: { value: lead }, spine: { value: spine },
    effort: { value: effort }, kick: { value: kick }, blink, texelAngle,
    stream: { value: stream }, breath: { value: breath }, trail: { value: trail }, iris: { value: iris },
    eyeAt: { value: eye.p }, eyeU: { value: eye.u }, eyeV: { value: eye.v }, eyeN: { value: eye.n }, earAt: { value: ear },
    lips: { value: new T.Vector4(face.corner[0], face.corner[1], face.lip[0], face.lip[1]) },
    muzzle: { value: new T.Vector4(...face.nose) },
  }
  const defines = {
    SIZE: f(size), PAD: pair(face.pad[0], face.pad[1]), OPENING: pair(face.wide, face.tall), FUR: pair(...fur),
    ...(seal ? {
      HARBOR_SEAL: 1, SHOULDER: '.335,-.066', SHOULDER_X: '.335', OUTSET: '.019', REACH: '.2',
      BARREL: pair(.183, .43, .12), ROLL: pair(.1, .006), THICK: '.00048', LAY: 'vec2(1.9,.36)',
      IRIS: '.0153', PUPIL: '.72', SOCKET: '.36', GLOSS: '.13', NOSE: 'vec3(.15,.145,.14)',
      FOLDS: '(.9*exp(-pow((local.x-.47)/.09,2.))+.4*exp(-pow((local.x+.5)/.1,2.)))',
      // Phocid nostrils close into a V.
      NOSTRIL: '.36+.44*pq.y+.12*pq.y*pq.y', EARSLOT: '0.', EAR: 'vec3(.642,.052,.099)',
    } : {
      SHOULDER: '.2,-.045', SHOULDER_X: '.2', OUTSET: bull ? '0.' : '-.02', REACH: bull ? '.5864' : '.5277',
      BARREL: bull ? pair(.206, .47, .22) : pair(.161, .42, .1), ROLL: bull ? pair(.17, .02) : pair(.14, .015), THICK: bull ? '.0007' : '.00056', LAY: 'vec2(4.4,.62)',
      IRIS: bull ? '.0113' : '.0137', PUPIL: '.62', SOCKET: bull ? '.36' : '.4', GLOSS: bull ? '.17' : '.14', NOSE: bull ? 'vec3(.145,.128,.118)' : 'vec3(.17,.15,.138)',
      FOLDS: '(exp(-pow((local.x-.46)/.12,2.))+.6*exp(-pow((local.x-.04)/.08,2.))*smoothstep(1.2,2.,abs(uv.y))+.5*exp(-pow((local.x+.52)/.09,2.)))',
      NOSTRIL: '.34+.2*pq.y+.34*pq.y*pq.y', EARSLOT: '1.',
    }),
  }
  // The cut toes use the samples of the antialiased frame.
  const animal = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, defines, vertexShader: stroke, fragmentShader: wetCoat, alphaToCoverage: true }))
  animal.add(new T.Mesh(fringe, new T.ShaderMaterial({
    uniforms, defines: { ...defines, FRINGE: 1 }, vertexShader: stroke, fragmentShader: wisps,
    side: T.DoubleSide, transparent: true, depthWrite: false,
  })))
  animal.name = seal ? 'Pacific harbor seal' : bull ? 'California sea lion bull' : 'California sea lion'
  animal.scale.setScalar(size)
  // Angular size of one pixel, for whiskers in close-ups and in split views.
  animal.onBeforeRender = (renderer, _, camera) => {
    if (camera instanceof T.PerspectiveCamera)
      texelAngle.value = 2/(camera.projectionMatrix.elements[5]*renderer.getDrawingBufferSize(pixels).y)
  }
  animal.userData.girth = seal ? { half: [.81, .24, .26], centre: -.07, pace: 1.5 }
    : { half: [.89, .24, .5], centre: -.05, pace: bull ? 1.4 : 1.5 }
  w.scene.add(animal)
  const pixels = new T.Vector2(), forward = V()
  const kind = seal ? 'seal' : bull ? 'bull' : 'sea lion'
  let met: Visit | null | undefined
  // A film may lead an animal round the diver. Nothing in play sets a route,
  // because the lenses there stand where such a loop would pass.
  const step = (at, p) => (animal.userData.route ?? habit)(at, p)
  const habit = (at, p) => {
    const t = met ? along(met, at) : at
    const clock = bull ? t*.78+.91+.078*sin(.79*t) : t
    const u = seal ? (t - .15*cos(.83*t+.37))/36 : (t - .083*sin((clock*.392 + .69)*tau))/32
    const course = seal ? reefPass : bull ? outerPass : track
    course.getPoint(u - Math.floor(u), p)
    // A second pass crosses a slightly different patch of kelp or reef.
    const spread = (.16 + .16*sin(.257*t+(bull?2.2:0)) + (met ? beyond(met, at, 1.25) : 0)) / Math.hypot(p.x, p.z + .49)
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
  // A point on the rigid skull, from the rest pose to the world.
  const skull = 12 * (joints - 2)
  function onSkull({ x, y, z }: T.Vector3, out: T.Vector3) {
    const e = spine, k = skull
    return out.set(e[k]*x + e[k+1]*y + e[k+2]*z + e[k+3], e[k+4]*x + e[k+5]*y + e[k+6]*z + e[k+7], e[k+8]*x + e[k+9]*y + e[k+10]*z + e[k+11])
      .multiplyScalar(size).applyQuaternion(animal.quaternion).add(animal.position)
  }
  const nose = V(face.nose[0] + .002, face.nose[1] - .004, 0), sight = V()
  const chance = (n: number) => { const f = sin(n*12.9898)*43758.5453; return 2*(f - Math.floor(f)) - 1 }
  // The eyes hold still, then flick to the next thing. Near a diver they
  // settle on the diver before the head has finished turning.
  function watch(t: number, target: T.Vector3, attention: number) {
    const i = Math.floor(t*.83), f = smooth(t*.83 - i, 0, .06)
    const wanderX = T.MathUtils.lerp(chance(i - 1), chance(i), f), wanderY = T.MathUtils.lerp(chance(i + 60), chance(i + 61), f)
    for (const s of [1, -1]) {
      sight.set(eye.p.x, eye.p.y, s*eye.p.z)
      onSkull(sight, sight).negate().add(target).normalize().applyQuaternion(inverse)
      const { x, y, z } = sight, e = spine, k = skull
      sight.set(e[k]*x + e[k+4]*y + e[k+8]*z, e[k+1]*x + e[k+5]*y + e[k+9]*z, s*(e[k+2]*x + e[k+6]*y + e[k+10]*z))
      const range = .0125*attention, idle = .0011*(1 - .7*attention)
      const u = T.MathUtils.clamp(.0011*(1 - attention) + range*sight.dot(eye.u) + idle*wanderX, -.0042, .0042)
      const v = T.MathUtils.clamp(range*.7*sight.dot(eye.v) + .5*idle*wanderY, -.0022, .0022)
      if (s > 0) iris.set(u, v, iris.z, iris.w)
      else iris.set(iris.x, iris.y, u, v)
    }
  }
  // Swimming underwater is one long held breath. Every so often a little of
  // it leaves through the nostrils, and the ribs settle behind it.
  const [first, every] = seal ? [7.4, 39] : bull ? [13.2, 33] : [16.3, 26]
  const linger = puff + 3
  let breathing = NaN, latest = 0, released = 0
  function pose(t: number, d: number) {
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
    // Drag lays the whiskers back. They swing out against a turn, and an
    // animal that is studying a diver brings them forward.
    stream.set(-Math.min(1.15, .34 + .42*speed/size)*(1 - .5*attention), -.1 - .9*lead.y, -.95*lead.x)
    if (w.player) sight.copy(w.player.root.position)
    else sight.set(0, -d, -.49)
    watch(t, look.copy(sight), attention)
    // Quick, uneven blinks.
    const wink = (t*(seal ? .27 : .2) + .15*sin(.37*t) + .2) % 1
    blink.value = smooth(wink, .9, .925) - smooth(wink, .94, .975)
  }
  return (time: number, d: number) => {
    met = visit(w, kind)
    if (met === null) { animal.visible = false; return }
    const t = met ? clock(met) : time
    const start = first + every*Math.floor((t - first)/every), since = t - start
    pose(t, d)
    const spent = smooth(since, 0, puff), refill = smooth(since, 6, every - 3)
    // Pressure squeezes the chest too. Ten metres down the air takes up half
    // the room it had at the surface.
    breath.set(.012/(1 + Math.max(0, -animal.position.y)/10) - .0075 - .0045*spent*(1 - refill) + .0006*sin(1.1*t),
      smooth(since, -.02, .12)*(1 - smooth(since, puff - .25, puff + .1)), since < linger ? since : -1)
    geometry.boundingSphere.radius = 1.25
    if (since >= linger || !animal.visible) return
    // Where the nose was at each moment of the breath. Air that has left
    // keeps its place. A rewind finds the same places from the same clock.
    if (start !== breathing || t < latest) released = 0
    breathing = start
    latest = t
    const before = released
    for (let at = start + puff*released/(puffs - 1); released < puffs && at < t; at += puff/(puffs - 1)) {
      pose(at, d)
      onSkull(nose, trail[released++])
    }
    if (released > before) pose(t, d)
    onSkull(nose, look)
    for (let i = released; i < puffs; i++) trail[i].copy(look)
    geometry.boundingSphere.radius = 1.25 + trail[0].distanceTo(animal.position)/size + 1
  }
}
