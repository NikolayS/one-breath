// A fictional Angelita resident, asleep on a partly submerged windfall.
// Geometry is built once and batched into one draw for the bank, one for Steve.
import * as T from 'three'
import { randGen, group, mesh, ell, line } from './ocean.ts'
import { batch } from './hardware.ts'
import { logAt } from './drift.ts'
import { mix } from './engine.ts'
const { sin, cos, PI } = Math
export function restingCroc(world) {
  const { scene, sea } = world,
    rand = randGen(9829)
  const bank = group(scene, logAt.x, 0, logAt.z)
  const wood = sea.mat(0x473725, 0.21),
    bark = sea.mat(0x2a291d, 0.21),
    lichen = sea.mat(0x776940, 0.24)
  const shades = [0x385123, 0x516927, 0x687a32, 0x2c4326].map((c) => sea.mat(c, 0.25))
  line(
    bank,
    wood,
    0.113,
    [
      [-1.84, -0.26, 0.28],
      [-1.15, 0.004, 0.02],
      [-0.27, 0.032, 0],
      [0.71, 0.016, 0.03],
      [1.28, 0.073, 0.12],
      [2.12, 0.18, 0.51],
    ],
    34,
    12,
  )
  line(bank, bark, 0.047, [
    [0.93, 0.04, 0.075],
    [1.26, 0.143, -0.014],
    [1.54, 0.22, -0.074],
    [1.63, 0.34, -0.12],
  ])
  line(bank, lichen, 0.021, [
    [-1.36, -0.07, 0.09],
    [-1.22, 0.103, 0.15],
    [-1.24, 0.25, 0.25],
  ])
  for (let i = 0; i < 38; i++) {
    const x = rand() * 2.92 - 1.44
    ell(
      bank,
      rand() > 0.65 ? lichen : bark,
      x,
      0.019 + rand() * 0.071,
      -0.073 + 0.079 * x * x,
      0.06 + rand() * 0.154,
      0.009 + rand() * 0.01,
      0.015,
      6,
    ).rotation.z = rand() * 0.12 - 0.06
  }
  // Broken roots and narrow fern fronds overlap the waterline. A broad
  // folded midrib catches the light on one side of each blade.
  for (let i = 0; i < 26; i++) {
    const x = rand() * 5.5 - 2.75,
      z = rand() * 0.47 + 0.73
    line(
      bank,
      i % 2 ? bark : wood,
      0.02 + 0.09 * rand(),
      [
        [x, -0.17, z - 0.45],
        [x + rand() * 0.27, 0.032, z - 0.26],
        [x + rand() * 0.4, 0.036 + 0.11 * rand(), z + 0.11],
        [x + 0.48, 0.05, z + 0.45],
      ],
      8,
      6,
    )
  }
  for (let i = 0; i < 30; i++) {
    const x = rand() * 5.23 - 2.61,
      z = 0.76 + rand() * 0.53
    for (let j = 0; j < 10; j++) {
      const a = rand() * PI * 2,
        h = 0.14 + rand() * 0.46,
        span = 0.22 + rand() * 0.38,
        width = 0.018 + rand() * 0.035
      const geometry = new T.PlaneGeometry(1, 1, 2, 9),
        p = geometry.attributes.position
      for (let n = 0; n < p.count; n++) {
        const f = Math.floor(n / 3) / 9,
          edge = (n % 3) - 1
        const off = width * Math.pow(sin(PI * f), 0.67) * edge
        const forward = f * span
        p.setXYZ(
          n,
          forward * cos(a) + off * sin(a),
          h * (1.91 * f - 1.47 * f * f) - Math.abs(off) * 0.67 + edge * 0.013 * f,
          forward * sin(a) - off * cos(a),
        )
      }
      geometry.computeVertexNormals()
      mesh(bank, geometry, shades[(j + i) % 4], x, rand() * 0.067, z)
    }
  }
  batch(bank, sea).material.defines.WINDFALL = 1
  // Centre the jaw on the crest of the curved trunk. Turning the head
  // across the trunk leaves daylight under the tip of the snout.
  const g = group(bank, 0, 0.139, .011)
  g.rotation.y = -.038
  g.rotation.z = -.041
  const hide = sea.mat(0x7d8250, 0.36),
    dark = sea.mat(0x4a5233, 0.32),
    belly = sea.mat(0xb7ac79, 0.26),
    scales = sea.mat(0x969560, 0.32),
    crease = sea.mat(0x2b2a1c, 0.1)
  // Smooth spine from the bent tail into the flat, rounded snout.
  const rows = [
    [-0.97, -0.123, 0.209, 0.003, 0.004],
    [-0.89, -0.064, 0.139, 0.014, 0.02],
    [-0.76, -0.014, 0.08, 0.024, 0.038],
    [-0.59, 0.007, 0.021, 0.039, 0.042],
    [-0.45, 0.029, 0, 0.055, 0.051],
    [-0.31, 0.046, -0.022, 0.071, 0.065],
    [-0.19, 0.073, -0.02, 0.09, 0.079],
    [0, 0.072, -0.015, 0.113, 0.092],
    [0.14, 0.068, 0, 0.104, 0.078],
    [0.245, 0.069, 0.008, 0.077, 0.071],
    [0.31, 0.082, 0.009, 0.089, 0.072],
    [0.375, 0.068, 0.012, 0.083, 0.058],
    [0.406, 0.053, 0.008, 0.076, 0.042],
    [0.49, 0.041, -0.001, 0.062, 0.033],
    [0.578, 0.036, -0.014, 0.048, 0.03],
    [0.61, 0.036, -0.016, 0.037, 0.027],
    [0.63, 0.037, -0.015, 0.021, 0.018],
    [0.638, 0.037, -0.015, 0.002, 0.002],
  ]
  // Sections between the rows, so neither the back nor the snout has corners.
  const section = (x: number) => {
    let i = 0
    while (i < rows.length - 2 && rows[i + 1][0] <= x) i++
    const [p, q] = [rows[i], rows[i + 1]], before = rows[Math.max(0, i - 1)], after = rows[Math.min(rows.length - 1, i + 2)]
    const span = q[0] - p[0], f = Math.min(1, Math.max(0, (x - p[0]) / span))
    return p.map((v, k) => {
      if (!k) return x
      // Limited tangents. The curve never leaves the range of its two rows.
      const slope = (q[k] - v) / span
      const bend = (u: number[], w: number[], s: number) => {
        const other = (w[k] - u[k]) / Math.max(.0001, w[0] - u[0])
        return other * s <= 0 ? 0 : 2 * other * s / (other + s)
      }
      const m0 = i ? bend(before, p, slope) : slope, m1 = i < rows.length - 2 ? bend(q, after, slope) : slope
      const f2 = f * f, f3 = f2 * f
      return (2 * f3 - 3 * f2 + 1) * v + (f3 - 2 * f2 + f) * span * m0 + (3 * f2 - 2 * f3) * q[k] + (f3 - f2) * span * m1
    })
  }
  // A point on the hide. 0 is the spine and PI the belly.
  const onHide = (x: number, a: number, side: number, lift = 0): [number, number, number] => {
    const [, y, z, w, h] = section(x)
    return [x, y + (h + lift) * cos(a), z + side * (w + lift) * sin(a)]
  }
  const geo = new T.BufferGeometry(),
    coords = [],
    indices = []
  const sides = 18, stations: number[] = []
  for (let i = 0; i < rows.length - 1; i++) {
    const parts = Math.max(1, Math.round((rows[i + 1][0] - rows[i][0]) / .035))
    for (let j = 0; j < parts; j++) stations.push(mix(rows[i][0], rows[i + 1][0], j / parts))
  }
  stations.push(rows[rows.length - 1][0])
  stations.forEach((x, i) => {
    for (let j = 0; j < sides; j++) {
      coords.push(...onHide(x, (j * 2 * PI) / sides, 1))
      if (i > 0) {
        const j0 = i * sides + j,
          j1 = i * sides + ((j + 1) % sides)
        indices.push(j0 - sides, j1 - sides, j0, j1 - sides, j1, j0)
      }
    }
  })
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(g, geo, hide)
  for (let i = 1; i < rows.length - 4; i++) {
    const [x, y, z, w, h] = rows[i]
    const next = rows[i + 1]
    const n = Math.ceil((next[0] - x) / 0.034)
    for (let a = 0; a < n; a++) {
      const [X, Y, Z, W, H] = rows[i].map((v, k) => v + ((next[k] - v) * a) / n)
      for (const side of [-1, 1]) {
        if (X < 0.28) {
          const size = 0.76 + 0.29 * rand()
          const bump = ell(
            g,
            a % 3 === 0 ? dark : scales,
            X,
            Y + H * 0.93,
            Z + side * W * 0.36,
            0.022 * size,
            (0.007 + H * 0.088) * size,
            0.21 * W,
            6,
          )
          // A swept ridge rising from each armour plate, tapering aft.
          const ridge = bump.geometry.attributes.position
          for (let v = 0; v < ridge.count; v++) {
            const h = Math.max(0, ridge.getY(v))
            ridge.setX(v, ridge.getX(v) - 0.46 * h * h)
            ridge.setZ(v, ridge.getZ(v) * (1 - 0.51 * h))
          }
          bump.geometry.computeVertexNormals()
          bump.rotation.z = 0.06 + rand() * 0.21
          ell(
            g,
            (i + a) % 3 === 1 ? dark : scales,
            X,
            Y + H * 0.52,
            Z + side * W * 0.835,
            0.018 * size,
            0.007 * size,
            0.008 * size,
            5,
          )
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    const z = 0.01 + side * 0.061
    ell(g, hide, 0.36, 0.106, z, 0.047, 0.038, 0.031, 14)
    ell(g, hide, 0.318, 0.108, z - side * 0.004, 0.052, 0.03, 0.026, 10)
    // Eyes shut. The lids meet in a curve that sags in the middle, with a
    // softer fold above it.
    const lid = (width: number, low: number, sag: number, r: number, thick: number) =>
      line(g, crease, thick, Array.from({ length: 7 }, (_, i) => {
        const a = (i / 3 - 1) * width, tilt = low + sag * (1 - cos(a * 1.25))
        return [0.361 + 0.047 * r * sin(a) * cos(tilt), 0.106 + 0.038 * r * sin(tilt),
          z + side * 0.031 * r * cos(a) * cos(tilt)] as [number, number, number]
      }), 12, 5)
    lid(1.12, -.30, .62, 1.015, .0036)
    lid(.86, .34, .30, 1.0, .0016)
    ell(g, dark, 0.603, 0.066, -0.014 + side * 0.021, 0.014, 0.008, 0.011, 8)
    // One closed line for the mouth. It turns up below the eye.
    line(g, crease, 0.0023, [0.318, 0.336, 0.366, 0.42, 0.49, 0.555, 0.605, 0.628].map((x, i) =>
      onHide(x, [1.40, 1.66, 1.83, 1.88, 1.86, 1.84, 1.80, 1.74][i], side, .0002)), 26, 5)
    for (const hind of [-1, 1]) {
      const x = hind === 1 ? 0.186 : -0.215
      const joints = [
        [x, 0.072, side * 0.044],
        [x - hind * 0.047, 0.049, side * 0.113],
        [x - hind * 0.041, 0.009, side * 0.148],
        [x + hind * 0.031, -0.039, side * 0.152],
      ]
      const round = 10
      const limb = line(g, hide, 0.028, joints, 12, round)
      const verts = limb.geometry.attributes.position
      const center = new T.Vector3(),
        point = new T.Vector3()
      for (let j = 0; j <= 12; j++) {
        const f = j / 12
        limb.geometry.parameters.path.getPointAt(f, center)
        // Shoulder and thigh swell where the limb leaves the body.
        const taper = (hind === 1 ? 0.94 : 1.15) * (1 - 0.57 * f * f + 0.14 * sin(2 * PI * f) + 0.42 * Math.exp(-9 * f))
        for (let i = 0; i <= round; i++) {
          const k = j * (round + 1) + i
          point.fromBufferAttribute(verts, k).lerp(center, 1 - taper)
          verts.setXYZ(k, point.x, point.y, point.z)
        }
      }
      limb.geometry.computeVertexNormals()
      // The first and last vertex of a ring coincide. Share their normal, or
      // an edge runs down the limb.
      const soft = limb.geometry.attributes.normal
      for (let j = 0; j <= 12; j++) {
        const k = j * (round + 1), l = k + round
        point.fromBufferAttribute(soft, k).add(center.fromBufferAttribute(soft, l)).normalize()
        soft.setXYZ(k, point.x, point.y, point.z)
        soft.setXYZ(l, point.x, point.y, point.z)
      }
      ell(g, hide, x + hind * 0.046, -0.044, side * 0.153, 0.026, 0.011, 0.021, 9).rotation.z = -hind * 0.32
      const toes = hind === 1 ? 5 : 4
      for (let digit = 0; digit < toes; digit++) {
        const i = digit - (toes - 1) / 2
        const base = x + hind * 0.048
        const reach = (0.054 - 0.006 * i * i) * hind
        line(
          g,
          hide,
          0.0068,
          [
            [base - hind * 0.012, -0.043, side * (0.153 + i * 0.006)],
            [base + reach * 0.52, -0.05, side * (0.154 + i * 0.0115)],
            [base + reach * 0.86, -0.061, side * (0.154 + i * 0.0155)],
          ],
          4,
          5,
        )
      }
    }
  }
  ell(g, belly, 0.49, 0.022, -0.001, 0.12, 0.014, 0.043, 12)
  batch(g, sea).material.defines.SCUTES = 1
  bank.traverse((o) => o.layers.enable(1))
  return (t, depth) => {
    bank.visible = depth < 8
    // Slow flank movement. The branch remains still.
    g.scale.y = 1 + 0.025 * sin(1.63 * t)
  }
}
