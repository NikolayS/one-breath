// A fictional Angelita resident, asleep on a partly submerged windfall.
// Geometry is built once and batched into one draw for the bank, one for Steve.
import * as T from 'three'
import { randGen, group, mesh, ell, line } from './ocean.ts'
import { batch } from './hardware.ts'
import { logAt } from './drift.ts'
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
  const hide = sea.mat(0x55593a, 0.36),
    dark = sea.mat(0x313927, 0.32),
    belly = sea.mat(0xa9a172, 0.26),
    scales = sea.mat(0x737348, 0.32),
    black = sea.mat(0x191b11, 0.25)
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
    [0.406, 0.052, 0.008, 0.07, 0.039],
    [0.49, 0.038, -0.001, 0.052, 0.029],
    [0.578, 0.035, -0.014, 0.046, 0.029],
    [0.613, 0.037, -0.016, 0.031, 0.03],
    [0.622, 0.038, -0.015, 0.002, 0.002],
  ]
  const geo = new T.BufferGeometry(),
    coords = [],
    indices = []
  for (const [i, [x, y, z, w, h]] of rows.entries()) {
    for (let j = 0; j < 14; j++) {
      const a = (j * PI) / 7
      coords.push(x, y + h * cos(a), z + w * sin(a))
      if (i > 0) {
        const j0 = i * 14 + j,
          j1 = i * 14 + ((j + 1) % 14)
        indices.push(j0 - 14, j1 - 14, j0, j1 - 14, j1, j0)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(g, geo, hide)
  for (let i = 1; i < rows.length - 3; i++) {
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
    ell(g, scales, 0.36, 0.108, z, 0.044, 0.039, 0.029, 10)
    line(
      g,
      black,
      0.003,
      [
        [0.339, 0.114, z + side * 0.027],
        [0.365, 0.11, z + side * 0.029],
        [0.387, 0.115, z + side * 0.023],
      ],
      7,
      4,
    )
    ell(g, dark, 0.59, 0.06, -0.014 + side * 0.024, 0.017, 0.011, 0.014, 7)
    const muzzle = [
      [0.34, 0.042, 0.01 + side * 0.08],
      [0.406, 0.036, 0.008 + side * 0.069],
      [0.49, 0.029, side * 0.052],
      [0.566, 0.028, -0.012 + side * 0.047],
      [0.617, 0.033, -0.016 + side * 0.018],
    ]
    line(g, black, 0.0027, muzzle, 13, 5)
    line(
      g,
      belly,
      0.005,
      muzzle.map(([x, y, z]) => [x, y - 0.009, z - side * 0.006]),
      12,
      4,
    )
    for (const hind of [-1, 1]) {
      const x = hind === 1 ? 0.186 : -0.215
      const joints = [
        [x, 0.072, side * 0.044],
        [x - hind * 0.047, 0.049, side * 0.113],
        [x - hind * 0.041, 0.009, side * 0.148],
        [x + hind * 0.031, -0.039, side * 0.152],
      ]
      const limb = line(g, hide, 0.028, joints, 12, 7)
      const verts = limb.geometry.attributes.position
      const center = new T.Vector3(),
        point = new T.Vector3()
      for (let j = 0; j <= 12; j++) {
        const f = j / 12
        limb.geometry.parameters.path.getPointAt(f, center)
        const taper = (hind === 1 ? 0.94 : 1.15) * (1 - 0.57 * f * f + 0.14 * sin(2 * PI * f))
        for (let i = 0; i <= 7; i++) {
          const k = j * 8 + i
          point.fromBufferAttribute(verts, k).lerp(center, 1 - taper)
          verts.setXYZ(k, point.x, point.y, point.z)
        }
      }
      limb.geometry.computeVertexNormals()
      ell(g, hide, x + hind * 0.046, -0.044, side * 0.153, 0.026, 0.011, 0.021, 9).rotation.z = -hind * 0.32
      const toes = hind === 1 ? 5 : 4
      for (let digit = 0; digit < toes; digit++) {
        const i = digit - (toes - 1) / 2
        const base = x + hind * 0.048
        const reach = (0.054 - 0.006 * i * i) * hind
        line(
          g,
          scales,
          0.004,
          [
            [base, -0.044, side * (0.153 + i * 0.006)],
            [base + reach * 0.58, -0.053, side * (0.153 + i * 0.012)],
            [base + reach, -0.065, side * (0.153 + i * 0.018)],
          ],
          4,
          4,
        )
      }
    }
  }
  ell(g, belly, 0.49, 0.022, -0.001, 0.12, 0.015, 0.045, 12)
  batch(g, sea).material.defines.SCUTES = 1
  bank.traverse((o) => o.layers.enable(1))
  return (t, depth) => {
    bank.visible = depth < 8
    // Slow flank movement. The branch remains still.
    g.scale.y = 1 + 0.025 * sin(1.63 * t)
  }
}
