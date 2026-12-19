import { Monofin, ankleY, ankleZ } from './monofin.js'
import * as T from './assets/three.module.min.js'
import { V, group, mesh, ell, cyl, cube, line } from './ocean.js'
import { clamp, smooth, mix } from './engine.js'
const { sin, cos, PI, sqrt } = Math,
  TAU = 2 * PI,
  Y = V(0, 1, 0),
  Z = V(0, 0, 1),
  X = V(1, 0, 0)
function grid(rows, cols) {
  const geo = new T.BufferGeometry(),
    pos = new Float32Array(rows * cols * 3),
    uv = [],
    ix = []
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      uv.push(j / (cols - 1), i / (rows - 1))
      const k = i * cols + j
      if (j && i) ix.push(k - cols - 1, k - 1, k, k - cols - 1, k, k - cols)
    }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ix)
  return geo
}
function updateGeo(geo) {
  geo.attributes.position.needsUpdate = true
  geo.computeVertexNormals()
}
function cubic(a, b, c, d, t) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
function profile(rows, segments) {
  const out = []
  for (let i = 0; i < (rows.length - 1) * segments; i++) {
    const j = (i / segments) | 0
    out.push(
      rows[j].map((b, k) =>
        cubic(
          rows[Math.max(0, j - 1)][k],
          b,
          rows[j + 1][k],
          rows[Math.min(rows.length - 1, j + 2)][k],
          i / segments - j,
        ),
      ),
    )
  }
  return out.concat([rows.at(-1)])
}
// Elliptic sections from pelvis to neck or chin to crown. Curved front and back
// centre lines let the suit follow the ribcage without rigid joint seams.
function shell(parent, mat, rows, crease = false) {
  const rings = profile(rows, 4),
    cols = 41,
    geo = grid(rings.length, cols),
    p = geo.attributes.position
  rings.forEach(([y, rx, rz, z], i) => {
    for (let j = 0; j < cols; j++) {
      const a = (j * TAU) / (cols - 1)
      let fold = crease ? 0.0027 * sin(y * 145 + sin(4 * a) * 1.4) * Math.exp(-((y - 0.19) ** 2) / 0.012) : 0
      let cleft = crease ? 0.01 * Math.exp(-(sin(a) ** 2 * 45)) * Math.exp(-((y - 0.43) ** 2) / 0.025) : 0
      p.setXYZ(i * cols + j, (rx + fold) * sin(a), y, z + (rz + fold - cleft) * cos(a))
    }
  })
  updateGeo(geo)
  return mesh(parent, geo, mat)
}
const armRings = [
  [0, 0.038, 0.043],
  [0.055, 0.06, 0.062],
  [0.137, 0.065, 0.068],
  [0.22, 0.056, 0.057],
  [0.31, 0.05, 0.055],
  [0.405, 0.04, 0.042],
  [0.482, 0.036, 0.039],
  [0.55, 0.038, 0.04],
  [0.623, 0.043, 0.044],
  [0.717, 0.039, 0.038],
  [0.825, 0.031, 0.03],
  [0.96, 0.026, 0.024],
  [1, 0.026, 0.023],
]
const legRings = [
  [0, 0.065, 0.075],
  [0.06, 0.088, 0.104],
  [0.135, 0.091, 0.097],
  [0.24, 0.082, 0.088],
  [0.33, 0.07, 0.075],
  [0.414, 0.055, 0.058],
  [0.485, 0.048, 0.053],
  [0.537, 0.047, 0.051],
  [0.61, 0.051, 0.057],
  [0.692, 0.052, 0.061],
  [0.79, 0.043, 0.047],
  [0.92, 0.03, 0.031],
  [0.971, 0.028, 0.03],
  [1, 0.03, 0.033],
]
class Limb {
  constructor(body, limb, side) {
    this.side = side
    this.rings = profile(limb === 'arm' ? armRings : legRings, 3)
    this.geo = grid(this.rings.length, 21)
    this.mesh = mesh(body.root, this.geo, body.rubber)
    this.mesh.frustumCulled = false
    this.trim = mesh(body.root, grid(this.rings.length, 2), body.trim)
    this.trim.frustumCulled = false
    this.end = group(body.root)
    this.a = V()
    this.b = V()
    this.c = V()
  }
  bend(a, b, c) {
    this.a.copy(a)
    this.b.copy(b)
    this.c.copy(c)
    const pos = this.geo.attributes.position,
      linePos = this.trim.geometry.attributes.position
    const u = V().subVectors(b, a).normalize(),
      v = V().subVectors(c, b).normalize()
    const y = V(),
      x = V(),
      z = V(),
      p = V(),
      pt = V()
    const angle = this.side * PI * 0.49
    this.rings.forEach(([f, rx, rz], i) => {
      const blend = smooth((f - 0.39) / 0.22)
      y.copy(u).lerp(v, blend).normalize()
      if (i === 0) x.set(1, 0, -0.54)
      z.crossVectors(x, y).normalize()
      x.crossVectors(y, z).normalize()
      p.copy(a)
        .lerp(b, f * 2)
        .lerp(pt.copy(b).lerp(c, 2 * f - 1), smooth((f - 0.4) / 0.2))
      for (let j = 0; j <= 20; j++) {
        const rad = (j * TAU) / 20
        pt.copy(p)
          .addScaledVector(x, rx * sin(rad))
          .addScaledVector(z, rz * cos(rad))
        pos.setXYZ(i * 21 + j, pt.x, pt.y, pt.z)
      }
      for (let j = 0; j < 2; j++) {
        const rad = angle + (j - 0.5) * 0.059
        pt.copy(p)
          .addScaledVector(x, (rx + 0.0009) * sin(rad))
          .addScaledVector(z, (rz + 0.0009) * cos(rad))
        linePos.setXYZ(i * 2 + j, pt.x, pt.y, pt.z)
      }
    })
    updateGeo(this.geo)
    updateGeo(this.trim.geometry)
    this.end.position.copy(c)
    this.end.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
  }
}
class Bifin {
  constructor(body, foot) {
    this.geo = grid(33, 17)
    this.model = body.kit.finModel || 0
    this.stiffness = body.kit.flex || 0
    const color = [0x0b2539, 0x151f2b, 0x171522, 0x9dbac7, 0x0c2342, 0x192427, 0x305163, 0x15141e][this.model]
    this.rail = body.kit.livery ? 0.015 : 0.005
    this.object = mesh(foot, this.geo, body.sea.mat(color, 0.8, 0.067, 1))
    this.object.frustumCulled = false
    this.stripes = [-1, 1].map(() => {
      const m = mesh(foot, grid(33, 2), body.finTrim)
      m.frustumCulled = false
      return m
    })
  }
  flex(phase, force, turn) {
    const L = 0.745 * (1 + (this.model % 4) * 0.022)
    let y = 0.084,
      z = -0.019
    for (let j = 0; j <= 32; j++) {
      const t = j / 32
      const bend =
        0.11 -
        0.21 * t +
        force * (0.24 + (0.61 - 0.016 * this.model - 0.126 * this.stiffness) * t) * sin(phase - 2.28 * t) +
        turn * t * 0.48
      y += (L / 32) * cos(bend)
      z += (L / 32) * sin(bend)
      const w = 0.048 + 0.057 * smooth(t * 3) + 0.006 * sin(t * PI)
      for (let col = 0; col <= 16; col++) {
        const a = col / 8 - 1
        const dy = t ** 9 * (-0.032 * (1 - Math.abs(a)))
        const x = w * a,
          py = y + dy,
          pz = z + 0.011 * a * a
        this.geo.attributes.position.setXYZ(j * 17 + col, x, py, pz)
        if (col === 0 || col === 16) {
          const pos = this.stripes[col / 16].geometry.attributes.position
          pos.setXYZ(2 * j, x, py, pz - 0.001)
          pos.setXYZ(2 * j + 1, x + this.rail * Math.sign(x), py, pz + 0.001)
        }
      }
    }
    updateGeo(this.geo)
    for (const edge of this.stripes) updateGeo(edge.geometry)
  }
}
function hand(body, limb, side) {
  const p = limb.end,
    skin = body.sea.mat(0x97837c, 0.27, 0.04)
  ell(p, skin, 0, 0.042, 0, 0.04, 0.064, 0.021)
  const digits = []
  for (let i = 0; i < 4; i++) {
    const length = [0.078, 0.084, 0.078, 0.061][i]
    const digit = ell(
      p,
      skin,
      side * (i - 1.5) * 0.018,
      0.076 + length * 0.42,
      -0.005,
      0.0102,
      length * 0.59,
      0.011,
      10,
    )
    digit.rotation.z = side * (1.5 - i) * 0.042
    digit.rotation.x = -0.12
    digits.push(digit)
  }
  const thumb = ell(p, skin, -side * 0.039, 0.05, -0.008, 0.013, 0.043, 0.014, 12)
  thumb.rotation.z = 0.49 * side
  cyl(p, body.black, 0, -0.007, 0, 0.028, 0.028, 0.029)
  if (side === 1) {
    const loop = mesh(p, new T.TorusGeometry(0.028, 0.009, 8, 26, PI * 1.64), skin, -0.04, 0.085, 0)
    loop.rotation.z = -PI * 0.38
    loop.visible = false
    body.fingers = (amount) => {
      for (let i = 1; i < 4; i++) digits[i].rotation.z = (1.5 - i) * (0.042 + 0.154 * amount)
      digits[0].scale.y = 0.078 * 0.59 * (1 - 0.89 * amount)
      thumb.scale.y = 0.043 * (1 - 0.84 * amount)
      loop.visible = amount > 0.06
      loop.scale.setScalar(amount)
    }
    cyl(p, body.watch, 0, -0.048, 0, 0.031, 0.029)
    const dial = cyl(p, body.black, 0.028, -0.048, 0, 0.029, 0.017)
    dial.rotation.z = -PI / 2
    const glass = cyl(p, body.sea.mat(0x004c67, 1, 0.52), 0.037, -0.048, 0, 0.023, 0.003)
    glass.rotation.z = -PI / 2
    cube(p, body.glint, 0.039, -0.045, 0, 0.001, 0.003, 0.028)
  } else {
    cyl(p, body.black, 0, -0.055, 0, 0.032, 0.043)
    cube(p, body.sea.mat(body.kit.strap || 0x50ffee, 0.43, 0.39), -0.03, -0.055, 0, 0.009, 0.032, 0.013)
  }
}
function hood(body) {
  const p = group(body.root, 0, 0.608, 0.012)
  shell(p, body.rubber, [
    [-0.045, 0.058, 0.059, -0.01],
    [-0.01, 0.065, 0.074, 0.001],
    [0.027, 0.078, 0.088, 0.003],
    [0.091, 0.092, 0.107, -0.002],
    [0.154, 0.094, 0.109, -0.004],
    [0.203, 0.08, 0.091, -0.01],
    [0.236, 0.044, 0.057, -0.012],
    [0.245, 0.001, 0.001, -0.014],
  ])
  const skin = body.sea.mat(0xb79887, 0.25, 0.05)
  shell(p, skin, [
    [0.006, 0.016, 0.023, 0.073],
    [0.017, 0.038, 0.041, 0.069],
    [0.068, 0.061, 0.046, 0.065],
    [0.093, 0.066, 0.043, 0.062],
    [0.13, 0.058, 0.042, 0.057],
    [0.15, 0.01, 0.01, 0.083],
  ])
  ell(p, body.black, 0, 0.04, 0.112, 0.022, 0.002, 0.002)
  ell(p, skin, 0, 0.072, 0.11, 0.014, 0.019, 0.016)
  const mask = group(p, 0, 0.111, 0.102)
  for (let side of [-1, 1]) {
    const g = group(mask, 0.039 * side, 0, 0)
    g.rotation.y = side * 0.32
    g.rotation.z = side * 0.14
    ell(g, body.black, 0, 0, 0.003, 0.045, 0.04, 0.026)
    ell(g, body.mask, 0, 0, 0.022, 0.037, 0.032, 0.011)
    ell(g, body.sea.mat(0x031523, 1.8, 0.09), 0, 0, 0.027, 0.034, 0.029, 0.01)
    line(p, body.trim, 0.0019, [
      [0.076 * side, 0.023, 0.014],
      [0.094 * side, 0.096, 0.006],
      [0.072 * side, 0.189, 0.042],
      [0.02 * side, 0.236, 0.017],
    ])
  }
  ell(mask, body.black, 0, -0.016, 0.014, 0.019, 0.031, 0.023)
  if (body.kit.clip) {
    const clip = body.sea.mat(body.kit.clip, 0.51, 0.4)
    for (let side of [-1, 1]) ell(mask, clip, side * 0.019, -0.034, 0.026, 0.009, 0.016, 0.011)
    cube(mask, clip, 0, -0.032, 0.04, 0.054, 0.007, 0.008)
  }
  const belt = cyl(p, body.black, 0, 0.116, -0.004, 0.098, 0.021)
  belt.scale.z = 1.17
  body.strap = belt
  for (const side of [-1, 1]) {
    ell(p, body.black, 0.026 * side, 0.113, 0.107, 0.011, 0.003, 0.003)
    ell(p, body.black, 0.026 * side, 0.126, 0.102, 0.017, 0.003, 0.004)
  }
  body.head = p
  body.facegear = mask
}
const neutralHand = new T.Quaternion()
export class Athlete {
  constructor(scene, sea, kit = {}, safety = false) {
    this.sea = sea
    this.kit = kit
    this.safety = safety
    this.root = group(scene)
    this.rubber = sea.mat(
      safety ? 0x14202a : kit.suitModel === 3 ? 0x8daabc : kit.suitModel === 2 ? 0x290f1e : 0x0c1622,
      0.79,
      0.02,
    )
    this.black = sea.mat(0x080e14, 0.38)
    this.trim = sea.mat(safety ? 0xffde4c : kit.suit || 0x46edee, 0.65, 0.44)
    this.finTrim = sea.mat(safety ? 0xffcf21 : kit.fin || 0x8dfaff, 0.47, kit.livery ? 0.8 : 0.52)
    this.glint = sea.mat(0xb5ffff, 0.78, 0.7)
    this.mask = sea.mat(kit.mask || 0x37f1ea, 0.85, 0.39)
    this.watch = sea.mat(kit.watch || 0xfbc42f, 0.68, 0.56)
    shell(
      this.root,
      this.rubber,
      [
        [-0.104, 0.034, 0.04, 0],
        [-0.083, 0.124, 0.086, -0.022],
        [-0.023, 0.166, 0.116, -0.024],
        [0.045, 0.168, 0.12, -0.02],
        [0.112, 0.151, 0.102, -0.002],
        [0.208, 0.13, 0.094, 0.009],
        [0.291, 0.145, 0.108, 0.008],
        [0.376, 0.173, 0.126, 0.003],
        [0.444, 0.186, 0.127, 0.005],
        [0.495, 0.205, 0.102, 0.001],
        [0.53, 0.196, 0.082, 0.002],
        [0.56, 0.15, 0.065, 0],
        [0.592, 0.073, 0.06, 0.002],
        [0.647, 0.065, 0.068, 0.006],
      ],
      true,
    )
    for (let side of [-1, 1]) {
      line(this.root, this.trim, kit.livery ? 0.009 : 0.0034, [
        [side * 0.149, 0.076, 0.06],
        [side * 0.126, 0.203, 0.035],
        [side * 0.165, 0.38, 0.04],
        [side * 0.108, 0.493, 0.09],
        [side * 0.136, 0.556, 0.034],
      ])
      line(this.root, kit.livery ? this.trim : this.black, kit.livery ? 0.009 : 0.003, [
        [side * 0.152, 0.046, -0.07],
        [side * 0.126, 0.202, -0.024],
        [side * 0.151, 0.36, -0.05],
        [side * 0.159, 0.514, -0.066],
        [side * 0.1, 0.572, -0.043],
      ])
    }
    const belt = cyl(
      this.root,
      sea.mat(kit.belt || 0x060b0e, 0.37, 0.13),
      0,
      0.101,
      0,
      0.156,
      0.045,
      0.166,
      38,
    )
    belt.scale.z = 0.706
    cube(this.root, sea.mat(0x8093a4, 0.9), 0, 0.102, 0.111, 0.074, 0.038, 0.01)
    cube(this.root, this.black, 0, 0.102, 0.117, 0.045, 0.022, 0.005)
    for (let x of [-0.087, 0.087])
      cube(this.root, sea.mat(0x273641, 0.27), x, 0.106, -0.115, 0.072, 0.052, 0.052)
    if (kit.collar) {
      const neckband = mesh(
        this.root,
        new T.TorusGeometry(0.103, 0.026, 10, 38, PI * 1.6),
        this.black,
        0,
        0.585,
        0,
      )
      neckband.rotation.set(PI / 2, 0, PI * 0.7)
      for (let side of [-1, 1])
        ell(this.root, sea.mat(kit.collar, 0.48, 0.35), side * 0.061, 0.585, 0.082, 0.028, 0.028, 0.027)
    }
    if (safety) {
      const band = cyl(this.root, sea.mat(0xffc500, 0.4, 0.58), 0, 0.358, 0, 0.185, 0.09, 0.16)
      band.scale.z = 0.825
    }
    hood(this)
    this.arms = []
    this.legs = []
    for (let side of [-1, 1]) {
      const arm = new Limb(this, 'arm', side),
        leg = new Limb(this, 'leg', side)
      this.arms.push(arm)
      this.legs.push(leg)
      hand(this, arm, side)
      const boot = leg.end
      ell(boot, this.black, 0, 0.049, 0, 0.051, 0.129, 0.047)
      ell(boot, this.rubber, 0, 0.119, -0.018, 0.055, 0.094, 0.036)
      const heel = cyl(boot, this.black, 0, -0.008, 0, 0.038, 0.026)
      heel.scale.z = 1.06
      line(boot, this.finTrim, 0.0026, [
        [side * 0.026, 0, -0.034],
        [side * 0.044, 0.069, -0.032],
        [side * 0.048, 0.119, -0.028],
        [side * 0.052, 0.18, -0.018],
      ])
      leg.blade = new Bifin(this, boot)
    }
    this.monoRoot = group(this.root)
    this.mono = null
    this.wrist = V()
  }
  animate({
    style = 'bi',
    cycle = 0,
    power = 0,
    time = 0,
    eq = 0,
    reach = 0,
    pose = 0,
    up = false,
    turn = 0,
    mask = true,
    pool = false,
    rideBlend = 0,
    signal = 0,
    remove = 0,
  }) {
    const phi = cycle * TAU,
      mono = style === 'mono',
      bare = style === 'bare',
      pull = style === 'pull',
      ride = style === 'sled' || style === 'stone'
    this.head.rotation.x = 0.035 + 0.14 * power + 0.17 * reach - 0.17 * eq + 0.09 * pose
    this.head.rotation.y = -0.07 + 0.14 * eq + 0.09 * sin(time * 0.6)
    this.facegear.visible = mask
    this.strap.visible = mask
    this.fingers(signal)
    const lift = smooth((remove - 0.45) / 0.55)
    this.facegear.position.set(-0.14 * lift, 0.111 + 0.095 * lift, 0.102 + 0.126 * lift)
    this.strap.position.set(-0.14 * lift, 0.116 + 0.095 * lift, -0.004 + 0.126 * lift)
    this.facegear.rotation.y = -lift * 0.6
    const f = cycle % 1
    for (let i = 0; i < 2; i++) {
      const leg = this.legs[i],
        arm = this.arms[i],
        sign = leg.side
      const ph = phi + (mono ? 0 : i * PI)
      const flutter = power * (style === 'bi' || mono ? 1 : 0.035) + 0.125
      const fold = bare ? power * (0.5 - 0.5 * cos(TAU * clamp((f - 0.45) / 0.46))) : 0
      const hip = (0.3 * sin(ph) + 0.076) * flutter + 0.26 * fold + 0.28 * pose + 0.55 * turn
      const knee = (0.245 + 0.26 * sin(ph - 1.02)) * flutter + fold * 1.28 + 0.52 * pose + 0.5 * turn
      const spread = mono ? -0.019 : 0.024 + fold * 0.49
      const pelvis = V(sign * 0.084, 0.011, -0.023)
      const joint = V(
        pelvis.x + sign * 0.444 * sin(spread),
        pelvis.y - 0.444 * cos(hip) * cos(spread),
        pelvis.z + 0.444 * sin(hip),
      )
      const ankle = V(
        mono ? sign * 0.067 : joint.x + sign * (0.017 + 0.025 * fold),
        joint.y - 0.435 * cos(hip - knee),
        joint.z + 0.435 * sin(hip - knee),
      )
      leg.bend(pelvis, joint, ankle)
      leg.end.rotateX(0.06 + 0.13 * flutter * sin(ph - 1.9) + 0.47 * fold)
      leg.end.visible = !mono
      const show = style === 'bi'
      leg.blade.object.visible = show
      leg.blade.stripes.forEach((m) => (m.visible = show))
      if (show) leg.blade.flex(ph - 1, flutter, turn)
      const shoulder = V(sign * 0.178, 0.495, 0.0)
      let elbow = V(sign * 0.211, 0.198, 0.046),
        hand = V(sign * 0.189, -0.092, 0.037)
      // Hand targets are blended before solving the two-segment arm.
      let extension = (pool || mono || i === 0 ? 1 : 0) * (1 - smooth(pose) * 0.68)
      if (style === 'static') extension = 0.73
      let target = V(sign * 0.056, 1.075, 0.115),
        pole = V(sign * 0.245, 0.62, 0.08)
      if (pull) {
        const angle = ph
        extension = 1
        target.set(
          sign * 0.043,
          0.51 + power * 0.415 * cos(angle),
          0.455 - 0.19 * power * Math.max(0, sin(angle)),
        )
        pole.set(sign * 0.48, 0.54 + 0.22 * cos(angle), 0.09)
      }
      if (ride || rideBlend) {
        const blend = ride ? 1 : rideBlend
        const grip = V(sign * 0.14, 0.315, 0.46)
        target.lerp(grip, blend)
        hand.lerp(grip, blend)
      }
      if (bare) {
        const stroke = smooth((f - 0.03) / 0.43),
          returning = smooth((f - 0.5) / 0.44)
        const angle = PI * (stroke - returning) * power
        target.set(
          sign * (0.065 + 0.464 * sin(angle) * (1 - returning)),
          0.49 + 0.556 * cos(angle),
          0.11 + 0.261 * sin(PI * returning),
        )
        extension = 1
        pole.set(sign * 0.49, 0.44, 0.027)
      }
      hand.lerp(target, extension)
      if (i === 1 && eq > 0) {
        const startZ = hand.z
        hand.lerp(V(0.091, 0.738, 0.188), eq)
        hand.z += (1 - Math.min(1, startZ / 0.43)) * 0.37 * sin(PI * eq)
      }
      if (i === 0 && reach > 0) {
        hand.lerp(V(-0.012, 0.986, 0.29), reach)
        pole.lerp(V(-0.13, 0.61, 0.47), reach)
      }
      if (pose > 0) hand.lerp(V(sign * 0.38, 0.35, 0.34), smooth(pose) * 0.79)
      if (i === 0 && remove > 0) {
        const contact = smooth(remove / 0.45) * (1 - smooth((remove - 0.85) / 0.15))
        hand.lerp(V(-0.1 - 0.16 * lift, 0.696 + 0.095 * lift, 0.17 + 0.13 * lift), contact)
      }
      if (i === 1 && signal) hand.lerp(V(0.36, 0.65, 0.32), signal)
      const to = hand.clone().sub(shoulder)
      const length = Math.max(0.11, 0.582 - 0.019 * Math.log1p(Math.exp((0.582 - to.length()) / 0.019)))
      to.normalize()
      hand.copy(shoulder).addScaledVector(to, length)
      // Keep the elbow pole off the shoulder-wrist axis throughout a pull.
      // A backward component avoids a singularity during the lateral sweep.
      pole.set(sign * 0.93, -0.24, -0.53 + 0.79 * (i === 1 ? eq : 0))
      pole.addScaledVector(to, -pole.dot(to)).normalize()
      elbow
        .copy(shoulder)
        .addScaledVector(to, length * 0.5)
        .addScaledVector(pole, sqrt(Math.max(0, 0.294 ** 2 - length * length * 0.25)))
      arm.bend(shoulder, elbow, hand)
      if (i === 1 && signal) arm.end.quaternion.slerp(neutralHand, signal)
      if (i === 1 && eq > 0.05) arm.end.rotateZ(-0.52 * eq)
    }
    this.monoRoot.visible = mono
    if (mono) {
      this.monoRoot.position.copy(this.legs[0].c).lerp(this.legs[1].c, 0.5)
      if (!this.mono) {
        this.mono = new Monofin(this.monoRoot, this.sea, this.kit)
        this.mono.root.position.set(0, -ankleY, -ankleZ)
      }
      // Match the common ankle axis. A single boot's orientation also
      // carries a roll around the shin, which twists a shared blade.
      const { b, c } = this.legs[0]
      const pitch = -Math.atan2(c.z - b.z, b.y - c.y) - 0.055 - 0.175 * power * sin(phi - 1.9)
      this.monoRoot.rotation.set(pitch, 0, PI)
      this.mono.flex(phi - 1.95, power, turn)
    }
  }
}
// Derive the pose directly from simulation time, including the independently
// timed surface protocol. Sampling an earlier frame does not carry residual state.
export function strokePose(d, cycle, time) {
  const ready = d.phase === 'ready' || d.phase === 'count'
  const surface = d.phase === 'protocol' || (d.finished && d.deadline < 15)
  const surfaced = surface
    ? d.pool
      ? smooth((15 - d.deadline) / 1.12)
      : 1
    : d.up
      ? smooth(1 - d.d / 1.7)
      : 0
  const up = d.up || (surface && !d.pool),
    turn = d.t - d.turnAt,
    eq = d.t - d.lastEq
  const remove = d.protocol > 0 ? Math.max(0, (d.maskAt - d.deadline) / 1.02) : 0
  return {
    style: d.e.style,
    rideBlend: d.code === 'VWT' ? (up ? 1 - smooth(turn / 1.22) : 1) : 0,
    signal: d.protocol >= 2 ? smooth((d.signalAt - d.deadline) / 0.56) : 0,
    cycle,
    power: surface ? (d.finalDrive ?? 0) * (1 - smooth((15 - d.deadline) / 0.88)) : d.drive,
    time,
    up,
    eq: !d.pool && !up && eq < 1.5 ? sin(PI * smooth(eq / 1.5)) : 0,
    turn: sin(PI * smooth(turn / 1.73)),
    pose: Math.max(ready ? 0.22 : 0.22 * (1 - smooth(d.t / 0.56)), surfaced),
    reach: d.pool ? 0 : smooth((d.d - d.target + 1.3) / 1.3),
    pool: d.pool,
    mask: remove < 0.86,
    remove,
  }
}
