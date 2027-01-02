import * as T from 'three'
import { common } from './ocean.ts'
import { bone, joints, armStep, legStep } from './team-motion.ts'

const { sin, cos, PI, max, min, abs, sign, pow, hypot, floor } = Math
const TAU = 2 * PI
type P3 = [number, number, number]
type Row = number[]
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const ramp = (a: number, b: number, x: number) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

// What a surface is made of. The palette row of each diver fills in the
// colours, so two buddies share one mesh and one draw.
export const cloth = { suit: 0, hood: 1, glove: 2, vest: 3, rubber: 4, tank: 5, metal: 6, blade: 7, plastic: 8,
  glass: 9, hair: 10, lead: 11, float: 12, rope: 13, flag: 14, marker: 15 }
// Two of the colours above can carry a second one.
export const palette = ['suit', 'accent', 'skin', 'hood', 'glove', 'vest', 'tank', 'blade', 'plastic', 'hair'] as const
export const rowLength = joints.length * 2 + palette.length

// Cross-sections of the neutral body in millimetres, measured from the
// athlete's own proportions: height, depth of the axis, then the radius
// from the breastbone round to the spine in eight equal steps.
const torso: Row[] = [
  [-92, 24, 24,30,44,58,64,60,46,34,26], [-66, 22, 86,92,112,138,150,138,112,86,60],
  [-22, 20, 122,125,142,168,168,154,134,112,90], [20, 20, 124,128,143,165,163,151,134,117,101],
  [60, 25, 119,123,138,156,159,148,133,117,101], [100, 30, 115,120,134,150,153,142,124,107,92],
  [150, 32, 109,118,130,146,147,132,107,91,79], [200, 32, 107,117,126,139,137,131,114,97,84],
  [250, 30, 113,122,131,140,139,137,128,109,95], [300, 28, 119,127,137,147,150,148,135,113,98],
  [350, 25, 122,135,152,162,167,159,142,114,96], [400, 20, 123,140,161,172,174,166,143,110,90],
  [450, 17, 117,130,149,167,176,170,139,103,83], [490, 15, 103,113,131,157,174,162,127,90,73],
  [520, 12, 87,92,109,136,156,141,106,75,62], [550, 10, 72,75,85,101,112,98,77,59,50],
  [580, 8, 61,62,65,69,72,66,56,48,45], [612, 8, 57,57,57,57,57,54,49,45,43],
  [640, 13, 63,62,61,59,56,53,49,46,45],
]
const skull: Row[] = [
  [640, 13, 62,61,60,58,55,52,48,45,44], [656, 26, 104,95,78,67,59,55,54,54,55],
  [674, 34, 134,116,94,79,71,68,69,72,75], [698, 40, 131,119,101,87,80,77,80,85,88],
  [724, 40, 127,120,104,91,84,81,84,90,94], [750, 40, 124,121,104,91,84,82,85,92,95],
  [776, 40, 126,122,101,88,81,79,83,89,92], [802, 38, 120,113,93,80,73,72,76,79,81],
  [826, 34, 109,99,79,66,58,55,56,57,57], [846, 32, 86,77,59,45,39,33,31,30,30],
  [859, 30, 51,44,30,19,14,9,8,7,7], [866, 30, 6,5,4,4,4,4,4,4,4],
]
// Fraction along the arm, then ten radii starting in front.
const upperArm: Row[] = [
  [.05, 57,62,67,71,71,66,59,54,51,52],
  [.2, 48,54,60,65,65,61,57,51,47,46], [.4, 46,45,47,55,57,53,49,43,40,43],
  [.62, 51,48,47,51,52,48,44,40,40,46], [.85, 50,50,47,45,43,39,36,36,41,46],
]
const lowerArm: Row[] = [
  [0, 52,51,47,41,36,31,29,32,42,50], [.12, 50,49,48,42,38,35,33,36,42,49],
  [.28, 45,46,47,43,40,38,37,38,40,44], [.5, 36,38,39,38,38,36,35,33,33,35],
  [.72, 31,30,30,30,32,32,30,29,29,30], [.9, 29,28,26,25,26,27,27,26,25,27], [1, 28,26,23,22,24,26,25,23,22,25],
]
// Axis of the leg, then twelve radii from the front round the outside.
const limb: Row[] = [
  [114,2,2, 106,92,70,55,50,52,62,82,96,100,104,107], [119,-50,4, 111,98,76,59,53,55,65,88,106,112,114,114],
  [124,-100,8, 117,105,81,63,55,54,59,72,89,103,113,117], [131,-170,14, 122,106,82,64,55,53,56,66,84,105,116,120],
  [139,-250,21, 111,95,73,57,53,53,57,67,83,97,102,108], [147,-330,27, 86,74,59,51,48,49,55,64,75,81,83,87],
  [153,-390,32, 70,61,51,50,50,52,57,63,70,71,71,72], [158,-440,36, 57,52,48,53,60,67,71,67,64,59,56,58],
  [164,-490,35, 44,47,49,58,70,80,81,67,55,42,38,39], [170,-550,33, 34,42,52,65,80,88,87,71,50,35,28,28],
  [178,-620,31, 29,38,50,63,77,85,83,72,55,36,27,25], [187,-700,29, 27,36,45,56,63,69,66,55,44,32,24,23],
  [196,-780,26, 28,36,41,45,51,54,53,42,30,24,22,23], [204,-850,24, 36,41,40,39,42,45,47,34,25,23,24,29],
  [209,-893,20, 47,49,43,41,42,44,49,40,32,32,34,40],
]

// Radius at any angle from a table with even steps. Half tables are
// mirrored from front to back.
function radius(row: Row, first: number, turn: number, half = false) {
  const n = row.length - first
  let u = turn - floor(turn)
  if (half) { if (u > .5) u = 1 - u; u *= 2 * (n - 1) } else u *= n
  const i = floor(u), k = u - i
  return mix(row[first + (half ? min(i, n - 1) : i % n)], row[first + (half ? min(i + 1, n - 1) : (i + 1) % n)], k) / 1000
}
// Surface of the ribs, waist and hips at a height and an angle (0 in
// front, a quarter turn at the left side), pushed out by `off`.
function body(y: number, turn: number, off = 0): P3 {
  const mm = y * 1000
  let i = 1
  while (i < torso.length - 1 && torso[i][0] < mm) i++
  const a = torso[i - 1], b = torso[i], k = min(1, max(0, (mm - a[0]) / (b[0] - a[0])))
  const r = mix(radius(a, 2, turn, true), radius(b, 2, turn, true), k) + off, z = mix(a[1], b[1], k) / 1000
  return [r * sin(turn * TAU), y, z + r * cos(turn * TAU)]
}
// Front of the face at a point of the mask.
function face(x: number, y: number) {
  const mm = y * 1000
  let i = 1
  while (i < skull.length - 1 && skull[i][0] < mm) i++
  const a = skull[i - 1], b = skull[i], k = min(1, max(0, (mm - a[0]) / (b[0] - a[0])))
  let z = mix(a[1], b[1], k) / 1000 + mix(a[2], b[2], k) / 1000
  for (let u = 0; u <= .25; u += .0125) {
    const r = mix(radius(a, 2, u, true), radius(b, 2, u, true), k)
    if (r * sin(u * TAU) <= abs(x)) z = mix(a[1], b[1], k) / 1000 + r * cos(u * TAU)
  }
  return z
}

type Tie = [number, number, number]
export class Weaver {
  position: number[] = []; coat: number[] = []; tie: number[] = []; index: number[] = []
  // A vertex: place, material, two coordinates for its pattern, how much
  // light reaches it, and the bones it follows.
  put(p: P3, kind: number, u: number, v: number, open: number, [a, b, w]: Tie) {
    this.coat.push(kind, u, v, open)
    this.tie.push(a, b, w)
    return this.position.push(...p) / 3 - 1
  }
  get size() { return this.position.length / 3 }
  // Join two rows of n points. A closed row wraps round.
  sew(a: number, b: number, n: number, closed = true, flip = false) {
    for (let j = 0; j < (closed ? n : n - 1); j++) {
      const k = (j + 1) % n
      if (flip) this.index.push(a + j, b + k, a + k, a + j, b + j, b + k)
      else this.index.push(a + j, a + k, b + k, a + j, b + k, b + j)
    }
  }
  fan(centre: number, row: number, n: number, flip = false) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      this.index.push(centre, flip ? row + k : row + j, flip ? row + j : row + k)
    }
  }
  // A lofted tube through rows of points that share a count.
  loft(rows: { ring: P3[], tie: Tie | ((p: P3, j: number) => Tie), kind: number, u?: number, open?: number }[], flip = false, cap = 0) {
    let last = -1
    rows.forEach(({ ring, tie, kind, u = 0, open = 1 }, k) => {
      const start = this.size
      ring.forEach((p, j) => this.put(p, kind, u, j / ring.length, open, typeof tie === 'function' ? tie(p, j) : tie))
      if (k) this.sew(last, start, ring.length, true, flip)
      last = start
      const end = k === rows.length - 1
      if ((cap & 1 && !k) || (cap & 2 && end)) {
        const middle = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length, s[2] + p[2] / ring.length], [0, 0, 0] as P3)
        const rim = this.size
        ring.forEach((p, j) => this.put(p, kind, u, j / ring.length, open, typeof tie === 'function' ? tie(p, j) : tie))
        const c = this.put(middle, kind, u, 0, open, typeof tie === 'function' ? tie(middle, 0) : tie)
        this.fan(c, rim, ring.length, end === flip)
      }
    })
  }
  // A hose or strap along a smooth curve. `flat` squeezes its section.
  hose(points: P3[], r: number | ((s: number) => number), kind: number, tie: (s: number) => Tie, steps: number, sides: number,
    flat = 1, wide = new T.Vector3(0, 1, 0), open = 1, cap = 0) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal')
    const side = new T.Vector3(), up = new T.Vector3(), d = new T.Vector3(), c = new T.Vector3()
    const rows = []
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, w = typeof r === 'number' ? r : r(s)
      curve.getPoint(s, c); curve.getTangent(s, d)
      side.copy(wide).addScaledVector(d, -wide.dot(d)).normalize()
      up.crossVectors(d, side)
      const ring: P3[] = []
      for (let j = 0; j < sides; j++) {
        const a = (j + .5) / sides * TAU, x = cos(a) * w, y = sin(a) * w * flat
        ring.push([c.x + side.x * x + up.x * y, c.y + side.y * x + up.y * y, c.z + side.z * x + up.z * y])
      }
      rows.push({ ring, tie: tie(s), kind, u: s, open })
    }
    this.loft(rows, false, cap)
  }
  // A block with hard edges, turned by three axes.
  block(c: P3, x: P3, y: P3, z: P3, kind: number, tie: Tie, open = 1, taper = 1) {
    for (const [a, b, n] of [[x, y, z], [y, z, x], [z, x, y]]) for (const s of [-1, 1]) {
      const at = (i: number, j: number): P3 => [0, 1, 2].map(k => c[k] + n[k] * s + (a[k] * i + b[k] * j) * (s > 0 && n === z ? taper : 1)) as P3
      const first = this.size
      this.put(at(-1, -1), kind, 0, 0, open, tie); this.put(at(1, -1), kind, 1, 0, open, tie)
      this.put(at(1, 1), kind, 1, 1, open, tie); this.put(at(-1, 1), kind, 0, 1, open, tie)
      if (s > 0) this.index.push(first, first + 1, first + 2, first, first + 2, first + 3)
      else this.index.push(first, first + 2, first + 1, first, first + 3, first + 2)
    }
  }
  // Turned parts: [radius, height along the axis] from one end to the other.
  lathe(profile: [number, number][], n: number, kind: number, tie: Tie, axis: 'x' | 'y' | 'z', at: P3, open = 1, cap = 3, face = 1) {
    this.loft(profile.map(([r, h]) => ({
      ring: Array.from({ length: n }, (_, j): P3 => {
        const a = j / n * TAU, c = cos(a) * r, s = sin(a) * r
        return axis === 'y' ? [at[0] + s, at[1] + h, at[2] + c] : axis === 'z' ? [at[0] + c, at[1] + s, at[2] + h * face]
          : [at[0] + h * face, at[1] + c, at[2] + s]
      }), tie, kind, u: h, open,
    })), face < 0, cap)
  }
  finish(rims: [number, number][]) {
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    g.setAttribute('coat', new T.Float32BufferAttribute(this.coat, 4))
    g.setAttribute('tie', new T.Float32BufferAttribute(this.tie, 3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    // Round off the rails of a fin, where its two faces meet.
    const n = g.attributes.normal
    for (const [i, side] of rims) {
      const x = n.getX(i) + side, y = n.getY(i), z = n.getZ(i), r = hypot(x, y, z)
      n.setXYZ(i, x / r, y / r, z / r)
    }
    return g
  }
}

const trunkTie = (y: number): Tie => y < .165 ? [bone.pelvis, bone.waist, ramp(.0, .15, y)]
  : y < .45 ? [bone.waist, bone.chest, ramp(.17, .35, y)] : [bone.chest, bone.head, ramp(.575, .668, y)]
const solid = (i: number): Tie => [i, i, 0]

function wetsuit(b: Weaver, low: boolean) {
  const step = low ? 2 : 1
  const ring = (row: Row, n: number): P3[] => Array.from({ length: n }, (_, j) => {
    const a = j / n, r = radius(row, 2, a, true)
    return [r * sin(a * TAU), row[0] / 1000, row[1] / 1000 + r * cos(a * TAU)]
  })
  const n = 16 / step
  const trunk = low ? [0, 1, 2, 4, 6, 8, 10, 12, 13, 14, 15, 16, 18] : torso.map((_, i) => i)
  // The first row closes under the hips, between the thighs.
  b.loft(trunk.map(i => ({ ring: ring(torso[i], n), tie: trunkTie(torso[i][0] / 1000), kind: cloth.suit,
    open: torso[i][0] < 0 ? .72 : 1 })), false, 1)
  const cap = low ? [0, 1, 2, 3, 5, 7, 8, 9, 11] : skull.map((_, i) => i)
  b.loft(cap.map(i => ({ ring: ring(skull[i], n), tie: i ? solid(bone.head) : trunkTie(.64), kind: cloth.hood })), false, 2)

  const [S, E, R] = [bone.arm, bone.forearm, bone.hand].map(i => new T.Vector3(...joints[i][1]))
  for (let side = 0; side < 2; side++) {
    const s = side ? -1 : 1, shift = side * armStep, flip = side === 1
    const at = (v: T.Vector3): P3 => [v.x * s, v.y, v.z]
    const section = (a: T.Vector3, d: T.Vector3, f: number, row: Row, m: number): P3[] => {
      const front = new T.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), across = new T.Vector3().crossVectors(d, front)
      const c = a.clone().addScaledVector(d, f)
      return Array.from({ length: m }, (_, j) => {
        const u = j / m, r = radius(row, 1, u)
        return at(c.clone().addScaledVector(front, r * cos(u * TAU)).addScaledVector(across, r * sin(u * TAU)))
      })
    }
    const m = 10 / step, d1 = E.clone().sub(S), l1 = d1.length(), d2 = R.clone().sub(E), l2 = d2.length()
    d1.normalize(); d2.normalize()
    const middle = d1.clone().add(d2).normalize()
    const rows: Parameters<Weaver['loft']>[0] = []
    // The deltoid closes in over the collarbone and stays with the ribs.
    const inner = new T.Vector3(1, .10, 0).normalize()
    for (const [x, y, z, r, turn, w] of low ? [[.112, .486, .012, .020, 0, 0], [.160, .494, .020, .053, .45, .10]]
      : [[.098, .480, .010, .014, 0, 0], [.126, .487, .014, .041, .1, 0], [.156, .494, .019, .052, .4, .06], [.182, .493, .023, .0585, .75, .22]]) {
      const d = inner.clone().lerp(d1, turn).normalize(), front = new T.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize()
      const across = new T.Vector3().crossVectors(d, front)
      rows.push({ ring: Array.from({ length: m }, (_, j) => {
        const u = j / m, k = r * (1 + .06 * cos(u * TAU))
        return at(new T.Vector3(x, y, z).addScaledVector(front, k * cos(u * TAU)).addScaledVector(across, k * sin(u * TAU)))
      }), kind: cloth.suit, u: 0, open: .9, tie: [bone.chest, bone.arm + shift, w] })
    }
    for (const row of low ? [0, 2, 4].map(i => upperArm[i]) : upperArm) rows.push({
      ring: section(S, d1, row[0] * l1, row, m), kind: cloth.suit, u: row[0], open: row[0] < .1 ? .8 : 1,
      tie: (row[0] > .5 ? [bone.arm + shift, bone.forearm + shift, row[0] > .8 ? .15 : 0]
        : [bone.chest, bone.arm + shift, ramp(-.18, .30, row[0])]) as Tie,
    })
    for (const row of low ? [0, 2, 4, 6].map(i => lowerArm[i]) : lowerArm) rows.push({
      ring: section(E, row[0] ? d2 : middle, row[0] * l2, row, m), kind: cloth.suit, u: 1 + row[0], open: 1,
      tie: (row[0] < .5 ? [bone.arm + shift, bone.forearm + shift, ramp(-.22, .22, row[0])]
        : [bone.forearm + shift, bone.hand + shift, row[0] > .8 ? (row[0] < 1 ? .2 : .55) : 0]) as Tie,
    })
    b.loft(rows, flip)

    // A gloved hand, fingers together and loosely curled, thumb apart.
    const along = new T.Vector3(.428, -.475, .769), thumb = new T.Vector3(-.5065, .5785, .6394), palm = new T.Vector3(-.749, -.663, .007)
    const place = (h: number, u: number, q: number): P3 => at(R.clone().addScaledVector(along, h).addScaledVector(thumb, u).addScaledVector(palm, q))
    const bend = (h: number) => h < .085 ? 0 : 3.1 * (h - .085) ** 2
    const hand: [number, number, number, number][] = low ? [[-.012, .027, .022, 0], [.060, .044, .017, 0], [.120, .038, .013, 0], [.180, .021, .008, .002]]
      : [[-.012, .028, .023, 0], [.024, .036, .020, 0], [.060, .044, .017, .001], [.092, .045, .0155, 0], [.126, .041, .0135, 0], [.158, .034, .011, .001], [.182, .021, .007, .003]]
    const k = low ? 6 : 8
    b.loft(hand.map(([h, w, t, u]) => ({
      ring: Array.from({ length: k }, (_, j) => {
        // The middle finger reaches farthest, the little one falls short.
        const a = j / k * TAU, c = cos(a), q = sin(a), short = ramp(.10, .18, h) * (.008 * c * c + .010 * (1 - c))
        return place(h - short, u + w * sign(c) * pow(abs(c), .8), bend(h) + t * q)
      }), tie: solid(bone.hand + shift), kind: cloth.glove, u: h,
    })), flip, 2)
    const pollex: [number, number, number, number][] = low ? [[.018, .026, .004, .014], [.102, .070, .016, .008]]
      : [[.012, .022, .003, .015], [.046, .050, .008, .0145], [.080, .066, .014, .0125], [.108, .072, .019, .007]]
    b.loft(pollex.map(([h, u, q, r]) => ({
      ring: Array.from({ length: low ? 4 : 6 }, (_, j) => {
        const a = j / (low ? 4 : 6) * TAU
        return place(h - .55 * r * cos(a), u + .8 * r * cos(a), q + r * sin(a))
      }), tie: solid(bone.hand + shift), kind: cloth.glove, u: h,
    })), flip, 2)

    const legs = low ? [0, 2, 4, 6, 7, 9, 11, 13, 14].map(i => limb[i]) : limb, q = 12 / step
    const down = side * legStep
    b.loft(legs.map(row => {
      const y = row[1] / 1000
      return { ring: Array.from({ length: q }, (_, j): P3 => {
        const a = j / q, r = radius(row, 3, a)
        return [s * (row[0] / 1000 + r * sin(a * TAU)), y, row[2] / 1000 + r * cos(a * TAU)]
      }), kind: cloth.suit, u: 2 + y, open: y > -.06 ? .66 : 1,
        tie: (y > -.2 ? [bone.pelvis, bone.thigh + down, ramp(.02, -.12, y)] : y > -.7 ? [bone.thigh + down, bone.shin + down, ramp(-.33, -.55, y)]
          : [bone.shin + down, bone.foot + down, .5 * ramp(-.82, -.90, y)]) as Tie }
    }), !flip)
  }
}

// A foot or its pocket: ellipses along the sole.
function sole(b: Weaver, side: number, rows: [number, number, number, number][], kind: number, n: number, cap: number, open = 1) {
  const s = side ? -1 : 1, foot = bone.foot + side * legStep
  b.loft(rows.map(([z, w, h, y]) => ({
    ring: Array.from({ length: n }, (_, j): P3 => {
      const a = j / n * TAU, c = cos(a), q = sin(a)
      // Flat underneath and round over the instep.
      return [s * (.2085 + w * sign(c) * pow(abs(c), .85)), y + h * (q < 0 ? .72 * -pow(-q, .6) : q), z]
    }), tie: solid(foot), kind, u: z, open,
  })), side === 1, cap)
}

type Cut = { from: number, long: number, root: number, tip: number, slope: number, rail: number, thick: number, notch: number, wing: number }
const paddle: Cut = { from: .150, long: .455, root: .070, tip: .108, slope: .14, rail: .0125, thick: .0032, notch: .012, wing: .42 }
const longBlade: Cut = { from: .175, long: .700, root: .068, tip: .100, slope: .27, rail: .0075, thick: .0018, notch: -.030, wing: .74 }
// Both faces of a fin, with raised rails along its edges.
function fin(b: Weaver, side: number, cut: Cut, low: boolean) {
  const s = side ? -1 : 1, down = side * legStep, foot = bone.foot + down
  const stations = low ? 5 : 8
  const across = low ? [-1, 0, 1] : [-1, -.87, -.80, 0, .80, .87, 1]
  const rims: [number, number][] = []
  for (const top of [1, -1]) {
    let last = -1
    for (let i = 0; i <= stations; i++) {
      const f = i / stations, d = f * cut.long
      const half = mix(cut.root, cut.tip, ramp(0, cut.wing, f)) * (f > .93 ? 1 - 1.4 * (f - .93) : 1)
      const start = b.size
      for (let j = 0; j < across.length; j++) {
        const c = across[j], end = f * f * f * cut.notch * (1 - c * c)
        const z = cut.from + (d + end) * cos(cut.slope), drop = (d + end) * sin(cut.slope)
        const fade = 1 - .8 * ramp(.55, 1, f)
        const railed = low ? .5 : abs(c) > .84 ? 1 : 0
        const spine = !low && c === 0 ? cut.rail * .32 * (1 - ramp(.2, .9, f)) : 0
        const h = cut.thick + railed * cut.rail * fade + spine
        // Bend from the toes, then again half way along the blade.
        const k = ramp(.10, .55, f), e = ramp(.52, 1.05, f)
        let tie: Tie = f < .53 ? [foot, bone.blade + down, k] : [bone.blade + down, bone.tip + down, e]
        if (cut === longBlade) {
          // Two straight joints that meet at the start of a quarter, mixed
          // like this, put every row on a parabola between them.
          const n = min(3, Math.floor(4 * f)), x = 4 * f - n, b = bone.bend + down + n
          tie = n ? [b - 1, b, .5 + .5 * x] : [foot, b, x]
        }
        b.put([s * (.2085 + c * half), -.968 - drop + top * h, z], cloth.blade, f, c, top > 0 || i ? 1 : .8, tie)
      }
      if (i) b.sew(last, start, across.length, false, (top > 0) === (side === 0))
      last = start
      rims.push([start, -s], [start + across.length - 1, s])
    }
  }
  return rims
}

function mask(b: Weaver, low: boolean, scale: number) {
  const n = low ? 10 : 18, head = solid(bone.head), y0 = .738
  const rim = (k: number, push: number, wall: number): P3[] => Array.from({ length: n }, (_, j) => {
    const a = j / n * TAU, c = cos(a), q = sin(a)
    const x = .0765 * scale * k * sign(c) * pow(abs(c), .62)
    // Two lenses: the lower edge rises over the nose.
    const y = y0 + .041 * scale * k * sign(q) * pow(abs(q), .72) + (q < 0 ? .010 * (1 - min(1, abs(x) / .03)) : 0)
    return [x, y, mix(face(x, y) - .004, .187 - 3.1 * x * x + push, wall)]
  })
  const row = (ring: P3[], kind: number, open: number) => ({ ring, tie: head, kind, u: 0, open })
  b.loft([row(rim(1.10, 0, 0), cloth.rubber, .7), row(rim(1.06, 0, .42), cloth.rubber, .9), row(rim(1, .002, 1), cloth.rubber, 1), row(rim(.93, .006, 1), cloth.rubber, 1)])
  // One smooth sheet of glass. The frame and bridge are drawn on it.
  const glass = b.size, edge = rim(.93, .006, 1), inner = rim(.5, .0085, 1)
  for (const ring of [edge, inner]) for (const p of ring) b.put(p, cloth.glass, p[0] / (.0765 * scale), (p[1] - y0) / (.041 * scale), 1, head)
  b.sew(glass, glass + n, n)
  b.fan(b.put([0, y0 + .003, .1965], cloth.glass, 0, 0, 1, head), glass + n, n)
  // Nose pocket.
  const m = low ? 4 : 7
  b.loft([[.158, .024, .027], [.181, .021, .024], [.200, .015, .016], [.207, .006, .006]].slice(low ? 1 : 0).map(([z, w, h]) => ({
    ring: Array.from({ length: m }, (_, j): P3 => [w * cos(j / m * TAU), .708 + h * sin(j / m * TAU), z]), tie: head, kind: cloth.rubber, open: .9,
  })), false, 2)
  // Strap, split round the back of the head.
  const wraps = low ? 8 : 16, y = .744
  for (const [rise, tall] of low ? [[0, .013]] : [[.012, .0085], [-.012, .0085]]) {
    let last = -1
    for (let i = 0; i <= wraps; i++) {
      const u = mix(.128, .872, i / wraps), split = rise * sin(PI * i / wraps), start = b.size
      for (const e of [-1, 1]) {
        const h = y + split + e * tall, k = min(skull.length - 2, max(1, skull.findIndex(r => r[0] > h * 1000)))
        const p = skull[k - 1], q = skull[k], f = (h * 1000 - p[0]) / (q[0] - p[0])
        const r = mix(radius(p, 2, u, true), radius(q, 2, u, true), f) + .0045
        b.put([r * sin(u * TAU), h, mix(p[1], q[1], f) / 1000 + r * cos(u * TAU)], cloth.rubber, 3 + i / wraps, e, 1, head)
      }
      if (i) b.sew(last, start, 2, false, true)
      last = start
    }
  }
}

// Two divers in the same class of kit share this geometry.
export function scubaDiver(low: boolean) {
  const b = new Weaver(), chest = solid(bone.chest), head = solid(bone.head)
  wetsuit(b, low)
  mask(b, low, 1)
  const seams: [number, number][] = []
  for (let side = 0; side < 2; side++) {
    // Neoprene boots in open heels.
    sole(b, side, low ? [[-.072, .026, .034, -.938], [0, .040, .062, -.938], [.10, .050, .040, -.955]]
      : [[-.078, .018, .022, -.940], [-.066, .032, .042, -.936], [-.030, .040, .058, -.936], [.020, .043, .064, -.938], [.070, .048, .050, -.948], [.120, .052, .038, -.957]],
      cloth.glove, low ? 6 : 10, 1)
    sole(b, side, low ? [[.030, .062, .050, -.950], [.200, .066, .030, -.968], [.252, .064, .012, -.980]]
      : [[.034, .058, .060, -.947], [.040, .064, .062, -.947], [.100, .067, .048, -.956], [.160, .069, .036, -.964], [.215, .069, .024, -.973], [.258, .066, .009, -.982]],
      cloth.rubber, low ? 6 : 10, 2)
    if (!low) {
      const s = side ? -1 : 1, foot = solid(bone.foot + side * legStep)
      b.hose([[s * .270, -.940, .052], [s * .256, -.928, -.030], [s * .2085, -.922, -.088], [s * .161, -.928, -.030], [s * .147, -.940, .052]],
        .0125, cloth.rubber, () => foot, 6, 4, .30, new T.Vector3(0, 1, 0))
    }
    seams.push(...fin(b, side, paddle, low))
  }

  // Aluminium cylinder with a rubber boot, on its back between the
  // shoulders, valve level with the neck.
  const tank: P3 = [0, .02, -.196]
  b.lathe(low ? [[.078, -.128], [.0925, -.108], [.0925, .430], [.070, .492], [.028, .528]]
    : [[.066, -.130], [.086, -.126], [.0935, -.112], [.0935, -.058], [.0925, -.054], [.0925, .425], [.0895, .452], [.078, .480], [.058, .504], [.034, .520], [.027, .534]],
    low ? 8 : 14, cloth.tank, chest, 'y', tank, 1, 1)
  b.lathe([[.0165, .528], [.0165, .590]], low ? 5 : 8, cloth.metal, chest, 'y', tank, 1, 2)
  b.lathe([[.016, -.068], [.0195, -.062], [.0195, -.030], [.013, -.022]], low ? 5 : 8, cloth.rubber, chest, 'x', [0, .585, -.196], 1, 3)
  // Yoke, first stage and its dust cap.
  b.block([0, .588, -.176], [.018, 0, 0], [0, .026, 0], [0, 0, .044], cloth.metal, chest)
  if (!low) b.lathe([[.0215, -.030], [.0235, -.024], [.0235, .012], [.020, .020]], 8, cloth.metal, chest, 'x', [.004, .588, -.136], 1, 3)

  // A jacket with a lifted rim. Its lobes fill out over the ribs and
  // close in under the arms, with a gap down the front.
  const columns = low ? 12 : 22, rows = low ? 3 : 6
  let last = -1
  for (let i = 0; i <= columns; i++) {
    const u = mix(.047, .953, i / columns), q = min(u, 1 - u), start = b.size
    const back = ramp(.25, .42, q), front = 1 - ramp(.10, .22, q)
    const high = mix(mix(.352, .468, front), .530, back), foot = mix(mix(.078, .105, front), .060, back)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows, y = mix(foot, high, v)
      const edge = min(1, 7 * min(v, 1 - v)) ** .5 * min(1, 12 * min(i / columns, 1 - i / columns)) ** .5
      // Full pockets low on either side, a flat pack behind.
      const lobe = .021 + .026 * ramp(.09, .2, q) * (1 - ramp(.33, .44, q)) * (1 - .55 * ramp(.42, .95, v)) + .004 * sin(9 * v + 14 * q)
      const p = body(y, u, -.004 + (lobe + .004) * edge)
      b.put(p, cloth.vest, q * 2, v, .62 + .38 * edge, y < .3 ? trunkTie(y) : [bone.waist, bone.chest, ramp(.17, .35, y)])
    }
    if (i) b.sew(last, start, rows + 1, false, true)
    last = start
  }
  for (const s of [-1, 1]) {
    // Padded shoulder straps.
    b.hose([[s * .074, .432, .150], [s * .092, .500, .108], [s * .100, .562, .030], [s * .094, .548, -.050], [s * .070, .470, -.104]],
      .030, cloth.vest, () => chest, low ? 4 : 8, low ? 4 : 6, .36, new T.Vector3(1, 0, 0), .95)
  }
  // Waist and chest straps with a buckle each.
  for (const [y, reach, tall] of low ? [[.128, .10, .020]] : [[.128, .115, .023], [.395, .075, .011]]) {
    const n = low ? 4 : 8
    let from = -1
    for (let i = 0; i <= n; i++) {
      const u = mix(-reach, reach, i / n), start = b.size
      for (const e of [-1, 1]) b.put(body(y + e * tall, u, .0085), cloth.rubber, i / n, e, 1, trunkTie(y))
      if (i) b.sew(from, start, 2, false, true)
      from = start
    }
    if (!low) { const p = body(y, 0, .013); b.block(p, [.024, 0, 0], [0, tall * .9, 0], [0, 0, .006], cloth.plastic, trunkTie(y)) }
  }

  // Second stage, exhaust tee and purge cover at the mouth.
  const n = low ? 6 : 12
  b.lathe([[.021, -.034], [.031, -.026], [.0365, -.008], [.0365, .010], [.031, .019]], n, cloth.rubber, head, 'z', [0, .667, .207], 1, 0)
  b.lathe([[.030, .0185], [.025, .0235], [.008, .025]], n, cloth.plastic, head, 'z', [0, .667, .207], 1, 2)
  b.block([0, .636, .196], [.043, -.004, 0], [0, .011, 0], [0, 0, .017], cloth.rubber, head)
  const hoses = low ? 6 : 11, sides = low ? 3 : 6
  // The primary comes over the right shoulder to the mouth.
  b.hose([[-.028, .592, -.140], [-.098, .640, -.090], [-.150, .660, .012], [-.122, .668, .132], [-.036, .667, .206]],
    .0062, cloth.rubber, s => [bone.chest, bone.head, ramp(.25, .85, s)], hoses, sides)
  // The bright spare second stage clips below the right collarbone.
  b.hose([[-.026, .580, -.150], [-.130, .520, -.138], [-.214, .380, -.052], [-.212, .285, .060], [-.150, .270, .148], [-.096, .322, .172]],
    .0062, cloth.plastic, () => chest, hoses, sides)
  b.lathe([[.020, -.016], [.032, -.010], [.034, .008], [.025, .017]], low ? 6 : 10, cloth.plastic, chest, 'z', [-.084, .340, .172], 1, 2)
  // Ribbed inflator hose over the left shoulder.
  b.hose([[.066, .520, -.088], [.100, .598, -.014], [.114, .560, .086], [.104, .450, .166], [.090, .350, .180]],
    low ? .013 : s => .0135 + .0016 * cos(s * 74), cloth.rubber, () => chest, low ? 5 : 16, sides, 1, new T.Vector3(1, 0, 0))
  b.block([.090, .335, .182], [.014, 0, 0], [0, .034, 0], [0, 0, .013], cloth.plastic, chest)
  if (!low) {
    // Gauge console under the left arm, computer on the wrist.
    b.hose([[.026, .580, -.150], [.140, .490, -.140], [.206, .310, -.060], [.200, .175, .060], [.150, .105, .148]],
      .0056, cloth.rubber, s => [bone.chest, bone.waist, ramp(.5, .95, s)], 9, 5)
    b.block([.142, .078, .152], [.027, -.006, -.010], [.008, .050, 0], [.006, 0, .013], cloth.rubber, solid(bone.waist), 1, .86)
  }
  timepiece(b, low)
  ponytail(b, low)
  if (!low) housing(b)
  return b.finish(seams)
}

export function freediver(low: boolean, filming = false) {
  const b = new Weaver()
  wetsuit(b, low)
  mask(b, low, .93)
  const seams: [number, number][] = []
  for (let side = 0; side < 2; side++) {
    sole(b, side, low ? [[-.076, .022, .026, -.944], [0, .046, .052, -.943], [.120, .053, .038, -.957], [.250, .055, .010, -.976]]
      : [[-.080, .016, .018, -.944], [-.070, .031, .034, -.944], [-.030, .043, .050, -.942], [.020, .048, .054, -.944], [.080, .052, .043, -.952], [.150, .056, .033, -.961], [.215, .058, .020, -.970], [.262, .058, .008, -.978]],
      cloth.rubber, low ? 6 : 10, 3)
    seams.push(...fin(b, side, longBlade, low))
  }
  // Rubber belt low on the hips, with the weights behind.
  const n = low ? 10 : 20
  let last = -1
  for (let i = 0; i <= n; i++) {
    const start = b.size
    for (const [h, off] of [[-.024, .001], [-.021, .0075], [.021, .0075], [.024, .001]]) b.put(body(.048 + h, i / n, off), cloth.rubber, i / n, h, 1, solid(bone.pelvis))
    if (i) b.sew(last, start, 4, false, true)
    last = start
  }
  for (const u of low ? [.41, .59] : [.335, .418, .5, .582, .665]) {
    const p = body(.048, u, .021), a = u * TAU
    b.block(p, [.026 * cos(a), 0, -.026 * sin(a)], [0, .029, 0], [.013 * sin(a), 0, .013 * cos(a)], cloth.lead, solid(bone.pelvis), 1, .86)
  }
  // A snorkel, tucked in the strap beside the left ear.
  const tube = solid(bone.snorkel)
  b.hose([[.012, .672, .186], [.066, .656, .170], [.101, .684, .118], [.108, .755, .080], [.108, .870, .022], [.097, .990, -.056]],
    .0112, cloth.rubber, () => tube, low ? 7 : 16, low ? 4 : 7, 1, new T.Vector3(1, 0, 0), 1, 2)
  if (!low) b.hose([[.1055, .896, .006], [.1005, .958, -.035], [.0972, .990, -.0555]], .0124, cloth.plastic, () => tube, 3, 7, 1, new T.Vector3(1, 0, 0), 1, 2)
  timepiece(b, low)
  ponytail(b, low)
  if (filming) housing(b)
  return b.finish(seams)
}

function timepiece(b: Weaver, low: boolean) {
  if (low) return
  const d: P3 = [.5025, -.4812, .7183], out: P3 = [.749, .663, -.007], across: P3 = [-.5065, .5785, .6394]
  const c: P3 = [0, 1, 2].map(i => joints[bone.hand][1][i] - d[i] * .050 + out[i] * .034) as P3
  const scale = (v: P3, k: number): P3 => [v[0] * k, v[1] * k, v[2] * k]
  b.block(c, scale(across, .025), scale(d, .021), scale(out, .0085), cloth.rubber, solid(bone.forearm), 1, .86)
}
function ponytail(b: Weaver, low: boolean) {
  const width = (s: number) => .0235 * (1 - .62 * s) * (.62 + .75 * sin(PI * min(1, .18 + s))) * (s > .97 ? .3 : 1)
  b.hose([[0, .792, -.040], [0, .800, -.082], [0, .742, -.124], [.004, .650, -.134], [.002, .560, -.120]],
    width, cloth.hair, () => solid(bone.hair), low ? 4 : 7, low ? 4 : 6, .74, new T.Vector3(1, 0, 0), 1, 2)
}
// A housed camera with a strobe on either arm, held out in both hands.
function housing(b: Weaver) {
  const rig = solid(bone.rig)
  b.block([0, .56, .470], [.068, 0, 0], [0, .046, 0], [0, 0, .040], cloth.rubber, rig, 1, .94)
  b.lathe([[.030, .0], [.042, .010], [.047, .040], [.018, .070]], 8, cloth.glass, rig, 'z', [0, .562, .508], 1, 2)
  for (const s of [-1, 1]) {
    b.block([s * .088, .556, .462], [.011, 0, 0], [0, .046, 0], [0, 0, .013], cloth.rubber, rig)
    b.hose([[s * .080, .604, .462], [s * .165, .668, .458], [s * .232, .640, .492]], .0085, cloth.metal, () => rig, 4, 4, 1, new T.Vector3(0, 0, 1))
    b.lathe([[.020, -.046], [.029, -.040], [.037, .044]], 7, cloth.rubber, rig, 'z', [s * .240, .632, .500], 1, 3)
  }
}

// Bones of the floats: the ring, the weight under it, a towed marker and
// the points its line passes through on the way down to a diver.
export const tackle = { ring: 0, weight: 1, marker: 2, line: 3, points: 6 }
export function floats(low: boolean) {
  const b = new Weaver(), ring = solid(tackle.ring), weight = solid(tackle.weight), marker = solid(tackle.marker)
  const at: P3 = [0, 0, 0], n = low ? 12 : 32, m = low ? 6 : 14
  b.loft(Array.from({ length: n + 1 }, (_, i) => {
    const a = i / n * TAU
    return { ring: Array.from({ length: m }, (_, j): P3 => {
      const k = j / m * TAU, r = .345 + .135 * cos(k)
      return [r * sin(a), .118 * sin(k) + .012, r * cos(a)]
    }), tie: ring, kind: cloth.float, u: i / n }
  }), true)
  // The bag slung across the middle of the ring.
  const disc = b.size
  for (let i = 0; i < n; i++) b.put([.235 * sin(i / n * TAU), .035, .235 * cos(i / n * TAU)], cloth.float, 2, 0, .8, ring)
  b.fan(b.put([0, .012, 0], cloth.float, 2, 0, .7, ring), disc, n)
  if (!low) for (let i = 0; i < 4; i++) {
    const a = (i + .5) / 4 * TAU, c = cos(a), s = sin(a), side = new T.Vector3(c, 0, -s)
    const on = (d: number, r: number, y: number): P3 => [s * r + c * d, y, c * r - s * d]
    b.hose([on(-.085, .425, .085), on(-.055, .452, .125), on(.055, .452, .125), on(.085, .425, .085)], .011, cloth.rubber, () => ring, 5, 4, .5, side)
  }
  // Weighted line, with a plate to touch at the end.
  b.loft([[-.03, ring], [.02, weight]].map(([y, tie]) => ({
    ring: Array.from({ length: 5 }, (_, j): P3 => [.0055 * sin(j / 5 * TAU), y as number, .0055 * cos(j / 5 * TAU)]), tie: tie as Tie, kind: cloth.rope, u: 0,
  })))
  b.lathe([[.02, -.016], [.135, -.010], [.135, .006], [.02, .014]], low ? 8 : 14, cloth.plastic, weight, 'y', at)
  b.lathe([[.030, -.300], [.040, -.285], [.040, -.060], [.012, -.030]], low ? 6 : 10, cloth.lead, weight, 'y', at)
  // A low round marker towed behind a scuba pair.
  b.lathe([[.03, -.098], [.150, -.074], [.215, -.012], [.215, .018], [.150, .074], [.03, .096]], low ? 9 : 16, cloth.marker, marker, 'y', at, 1, 3)
  b.lathe([[.012, -.27], [.030, -.255], [.030, -.20], [.009, -.17], [.009, -.09]], low ? 5 : 7, cloth.lead, marker, 'y', at, 1, 1)
  for (const [tie, x, z, high] of [[ring, 0, -.345, .98], [marker, 0, 0, .86]] as [Tie, number, number, number][]) {
    b.loft([.09, high].map(y => ({ ring: Array.from({ length: 5 }, (_, j): P3 => [x + .0058 * sin(j / 5 * TAU), y, z + .0058 * cos(j / 5 * TAU)]), tie, kind: cloth.rubber })), false, 2)
    const across = low ? 4 : 8, tall = low ? 2 : 3
    for (const face of [1, -1]) {
      let last = -1
      for (let i = 0; i <= across; i++) {
        const start = b.size
        for (let j = 0; j <= tall; j++) b.put([x + .006 + .37 * i / across, high - .29 + .28 * j / tall, z + face * .0008], cloth.flag, i / across, j / tall, 1, tie)
        if (i) b.sew(last, start, tall + 1, false, face > 0)
        last = start
      }
    }
  }
  const rows = low ? 6 : 15, points = tackle.points - 1
  b.loft(Array.from({ length: rows + 1 }, (_, i) => {
    const s = i / rows * points, k = min(points - 1, floor(s))
    return { ring: Array.from({ length: 4 }, (_, j): P3 => [.0026 * sin(j / 4 * TAU), i * -.0002, .0026 * cos(j / 4 * TAU)]),
      tie: [tackle.line + k, tackle.line + k + 1, s - k] as Tie, kind: cloth.rope, u: 1 }
  }), true)
  return b.finish([])
}

const vertexShader = `
attribute vec4 coat;
attribute vec3 tie;
uniform highp sampler2D pose;
uniform float t;
varying vec3 P,N,Q,dye,trim;
varying vec4 cover;
varying float veil,bare;
vec4 cell(int i){ return texelFetch(pose,ivec2(i,gl_InstanceID),0); }
vec3 turn(vec3 p,vec4 q){ return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
void main(){
  int a=2*int(tie.x+.5), b=2*int(tie.y+.5);
  vec4 qa=cell(a), ta=cell(a+1);
  P=turn(position*ta.w,qa)+ta.xyz;
  N=turn(normal,qa);
  if(tie.z>0.){
    vec4 qb=cell(b), tb=cell(b+1);
    P=mix(P,turn(position*tb.w,qb)+tb.xyz,tie.z);
    N=mix(N,turn(normal,qb),tie.z);
  }
  Q=position; cover=coat;
  const int row=${joints.length * 2};
  int kind=int(coat.x+.5);
  float reach=distance(cameraPosition,P);
  // Keep a thin line at least a pixel wide on its way into the haze.
  if(kind==${cloth.rope})P+=N*max(0.,.00050*reach-.0045);
  if(kind==${cloth.flag}){
    float s=coat.y, beat=9.*s-4.6*t;
    vec3 fly=turn(vec3(0.,0.,1.),qa);
    P+=fly*(.032*s*sin(beat)+.012*s*sin(1.9*beat+2.4*coat.z));
    P.y-=.028*s*s;
    N=normalize(N-turn(vec3(1.,0.,0.),qa)*sign(dot(N,fly))*.30*cos(beat)*s);
  }
  // Suit, hood, glove, vest and so on, in the order of the palette.
  int slot=kind==0?0:kind==1?3:kind==2?4:kind==3||kind==15?5:kind==5?6:kind==7?7:kind==8||kind==13?8:kind==10?9:0;
  vec4 colour=cell(row+slot);
  dye=colour.rgb;
  trim=cell(row+(kind==1?2:1)).rgb;
  bare=cell(row+3).a;
  veil=cell(row).a;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = `
${common}
varying vec3 P,N,Q,dye,trim;
varying vec4 cover;
varying float veil,bare;
float band(float d,float w){ float aa=max(.0006,fwidth(d)); return 1.-smoothstep(w-aa,w+aa,abs(d)); }
void main(){
  // Neighbours thin out before they can fill the lens.
  if(veil<1.&&hash(gl_FragCoord.xy)>veil)discard;
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  if(dot(n,v)<0.&&(cover.x==7.||cover.x==9.))n=-n;
  float kind=cover.x, x=abs(Q.x), y=Q.y, z=Q.z;
  float px=length(fwidth(Q));
  vec3 paint=dye;
  // Gloss, and how much of the sheen of wet cloth a surface has.
  float gloss=.30, nap=1., skin=0.;
  if(kind<.5){
    // Side panels, knee pads and the seams that shape them.
    float arm=step(.24,x)*step(.0,y);
    // The sleeves run up to the collar.
    float line=x-.100-.065*smoothstep(.12,.42,y)+.50*max(0.,y-.42)+.26*(abs(z-.02)-.04)*(1.-smoothstep(.36,.46,y));
    line=mix(line,.1,arm);
    if(y<-.03)line=x-.149+.066*(y+.44)+.39*(abs(z-.022)-.058);
    float panel=smoothstep(-.0015,.0015,line);
    paint=mix(paint,trim,panel*.88);
    float pad=smoothstep(.022,.050,z)*(1.-smoothstep(.085,.10,abs(y+.44)));
    paint=mix(paint,vec3(.028,.034,.042),pad*.85);
    float seam=band(line,.0014);
    paint*=1.-.45*seam*(1.-smoothstep(.003,.012,px));
    paint*=.94+.12*noise(Q.xy*41.+Q.z*23.)*(1.-smoothstep(.004,.02,px));
  }else if(kind<1.5){
    // Skin inside the edge of the hood, or a face below the hairline.
    float opening=length(vec2(x/.066,(y-.704)/.078));
    float edge=max(.012,fwidth(opening));
    skin=(1.-smoothstep(1.-edge,1.+edge,opening))*step(.085,z);
    if(bare>.5){
      float hairline=max(y-.822,.066+1.02*(y-.752)-z);
      hairline+=.006*(noise(Q.xy*90.)-.5);
      skin=1.-smoothstep(-.003,.003,hairline)*step(.664,y+.34*max(0.,-z));
      paint*=.72+.56*noise(vec2(atan(Q.x,Q.y-.78)*17.,z*13.));
      nap=.5;
    }else{
      paint=mix(paint,vec3(.026,.031,.038),(1.-smoothstep(1.02,1.05+edge,opening))*(1.-skin)*step(.08,z));
      paint=mix(paint,dye*.55,band(x-.047,.0013)*(1.-skin));
    }
    paint=mix(paint,trim,skin);
    // The jaw closes round the mouthpiece.
    paint*=1.-.40*skin*(1.-smoothstep(.012,.034,length(vec2(x,1.3*(y-.668)))));
  }else if(kind<2.5){
    float finger=band(fract((cover.z*2.-.5)*4.)-.5,.10)*smoothstep(.088,.11,cover.y)*step(.0,y);
    paint*=1.-.38*finger*(1.-smoothstep(.002,.007,px));
    gloss=.22;
  }else if(kind<3.5){
    // Coated nylon with piping, a pocket flap and a reflective tab.
    float q=cover.y, u=cover.z;
    float flap=band(u-.52,.012)*smoothstep(.22,.26,q)*(1.-smoothstep(.56,.60,q));
    float pipe=band(u-.94,.018)+band(u-.055,.016);
    paint*=.86+.24*noise(Q.xy*36.+Q.z*31.);
    paint=mix(paint,trim,clamp(pipe,0.,1.)*.75*step(.001,q));
    paint*=1.-.5*flap;
    paint=mix(paint,trim,smoothstep(.25,.27,q)*(1.-smoothstep(.40,.42,q))*smoothstep(.60,.62,u)*(1.-smoothstep(.70,.72,u))*.85);
    paint*=1.-.30*band(fract(cover.z*5.)-.5,.06)*smoothstep(.72,.8,q);
    gloss=.24; nap=.55;
  }else if(kind<4.5){
    // The strap of the mask has a band of colour down the middle.
    paint=mix(vec3(.030,.034,.040),trim*.85+.03,step(2.5,cover.y)*(1.-smoothstep(.45,.75,abs(cover.z)))*.85);
    gloss=.42; nap=.7;
  }else if(kind<5.5){
    // Painted barrel, bare shoulder, rubber boot and two cam bands.
    float shoulder=smoothstep(.452,.458,cover.y);
    paint=mix(paint,vec3(.50,.53,.55),shoulder*.55);
    float boot=1.-smoothstep(-.058,-.054,cover.y);
    float strap=band(cover.y-.215,.024)+band(cover.y-.355,.024);
    float label=smoothstep(.385,.389,cover.y)*(1.-smoothstep(.424,.428,cover.y));
    paint=mix(paint,trim*.9+.04,label*.8);
    paint=mix(paint,vec3(.026,.030,.036),clamp(boot+strap,0.,1.));
    gloss=mix(.95,.28,clamp(boot+strap,0.,1.)); nap=.35;
  }else if(kind<6.5){
    paint=vec3(.52,.55,.57); gloss=1.25; nap=.2;
  }else if(kind<7.5){
    // Rails and ribs in black, the channel between them in colour.
    float rail=smoothstep(.80,.86,abs(cover.z));
    paint=mix(paint,vec3(.030,.034,.040),rail*.92);
    paint*=1.-.30*band(abs(cover.z)-.42,.018)*(1.-smoothstep(.55,.8,cover.y));
    paint*=.93+.10*smoothstep(.1,.9,cover.y);
    gloss=.62; nap=.6;
  }else if(kind<8.5){ gloss=.55; nap=.4;
  }else if(kind<9.5){
    // Tempered glass: dark, with the sky and the surface lying on it.
    vec2 g=vec2(abs(cover.y),cover.z);
    float frame=max(smoothstep(.83,.87,length(vec2(pow(g.x,1.6),g.y*.94))),1.-smoothstep(.075,.10,g.x-.05*max(0.,-g.y)));
    if(y<.62||z>.45)frame=0.;
    vec3 r=reflect(-v,n);
    float lift=smoothstep(-.12,.62,r.y);
    vec3 glass=mix(vec3(.020,.045,.055),mix(tint,vec3(.56,.92,1.),.55),.10+.62*lift*lift);
    glass+=vec3(.55,.80,.85)*pow(max(0.,dot(r,normalize(vec3(-.47,1.,-.26)))),24.)*.8;
    paint=mix(glass,vec3(.028,.032,.038),frame); gloss=mix(1.1,.4,frame); nap=0.;
    if(frame<.5){
      vec3 c=glass*(1.-.45*fade)*(1.-.9*dusk)*mix(vec3(.30,.70,.80),vec3(1.),exp(.055*min(0.,P.y)));
      gl_FragColor=vec4(fogMix(c,P),1.); return;
    }
  }else if(kind<10.5){
    paint*=.70+.55*noise(vec2(cover.z*23.,cover.y*5.)); gloss=.34; nap=.5;
  }else if(kind<11.5){ paint=vec3(.115,.125,.135); gloss=.30; nap=.4;
  }else if(kind<12.5){
    // Welded panels under four webbing bands, and a mesh bag inside.
    float u=fract(cover.y*4.), panel=step(.5,fract(cover.y*2.));
    paint=mix(paint,trim,panel*step(cover.y,1.5));
    float web=band(u-.5,.055);
    paint=mix(paint,vec3(.032,.036,.042),web*step(cover.y,1.5));
    paint*=1.-.32*band(u-.5,.075)*(1.-web)-.25*band(fract(u+.5)-.5,.012);
    if(cover.y>1.5)paint=vec3(.075,.085,.095)*(.7+.5*noise(Q.xz*90.));
    gloss=mix(.62,.2,step(1.5,cover.y)); nap=.3;
  }else if(kind<13.5){
    // White sheath, taped every five metres.
    float mark=1.-smoothstep(.035,.045,abs(fract(P.y*.2+.5)-.5)*5.);
    paint=mix(paint,vec3(.06,.065,.07),mark*step(cover.y,.5)); gloss=.2; nap=.3;
  }else if(kind<14.5){
    // The red and white diver-down flag here, the blue alpha flag abroad.
    vec2 f=cover.yz;
    if(bare>.5){
      if(f.x>1.-.27*(1.-abs(2.*f.y-1.)))discard;
      paint=mix(vec3(.86,.89,.90),vec3(.035,.165,.50),smoothstep(.40,.42,f.x));
    }else paint=mix(vec3(.80,.055,.045),vec3(.90,.92,.92),band((f.x-1.+f.y)*.70,.095));
    gloss=.16; nap=.3;
  #ifdef DIVE_LIGHTS
  }else if(kind>15.5){
    // Knotted mesh, fine enough to turn into a veil in the distance.
    vec2 g=abs(fract(vec2(cover.z*22.,cover.y*17.)*.5+vec2(cover.y,-cover.z)*8.)-.5);
    float knot=max(g.x,g.y), wide=fwidth(knot);
    if(knot<.36-wide&&wide<.2)discard;
    paint=vec3(.30,.28,.11)*(wide<.2?1.:.45); gloss=.2; nap=.5;
  #endif
  }else {
    float belt=band(Q.y-.002,.030);
    paint=mix(paint,trim,smoothstep(.030,.034,Q.y));
    paint=mix(paint,vec3(.035,.04,.045),belt*.9); gloss=.7; nap=.3;
  }

  float open=cover.w, front=max(0.,dot(n,v));
  float fres=1.-front; fres*=fres*fres;
  vec3 r=reflect(-v,n);
  if((cameraPosition.y>0.&&P.y>-.35)||mirrorPass>.5){
    // In the air: sun, sky and the bounce from the water.
    vec3 sun=normalize(vec3(-.55,.78,.53));
    float key=max(0.,dot(n,sun));
    float wet=1.-smoothstep(.0,.22,P.y);
    vec3 c=paint*(vec3(.46,.52,.60)+.17*n.y+vec3(.78,.68,.58)*key);
    c+=paint*(vec3(.08,.11,.14)+tint*.28)*clamp(.35-.7*n.y,0.,1.);
    c+=skin*vec3(.045,.014,.006)*(1.-key);
    float glint=pow(max(0.,dot(r,sun)),46.);
    c+=(vec3(.60,.78,.96)*(.17*smoothstep(-.1,.9,r.y)+.42*fres)+vec3(1.,.94,.84)*glint*.8)*gloss*(1.-.6*skin);
    c*=mix(1.,.74,wet*(1.-skin))*open;
    c*=1.-dusk*.55;
    gl_FragColor=vec4(fogMix(c,P),1.);
    return;
  }
  // Under water: a soft key from the surface, moving bands of sun, and a
  // cool return from the open side that outlines the wet cloth.
  vec3 key=normalize(vec3(-.47,1.,-.26));
  float nl=max(0.,dot(n,key)), sky=clamp(.56+.44*n.y,0.,1.);
  float air=exp(.043*min(0.,P.y));
  float patch_=isPool<.5&&dusk<.68?sunPatch(P):.4;
  float light=nl>.02?caustic(P):0.;
  vec3 env=mix(vec3(.48,.86,1.),tint,.28);
  vec3 c=paint*(vec3(.52,.59,.63)+.27*n.y+(.62+.46*patch_)*nl*mix(.60,1.,air));
  c+=env*light*air*nl*(.13+.40*nl)*(.30+.7*dot(paint,vec3(.33)));
  float sheen=pow(max(0.,1.-abs(r.y-.54)),3.);
  // Wet neoprene picks up the bright water above and around it, which
  // keeps dark suits from turning into holes.
  c+=env*nap*(.034+.100*sky*sky+.25*fres*(.35+.65*sky)+.085*sheen*sky)*(.62+.38*air);
  float spark=max(0.,dot(r,key)); spark*=spark; spark*=spark;
  c+=env*gloss*(.11*smoothstep(.1,1.,r.y)+.25*fres+.38*spark*spark*spark)*(.45+.55*air);
  c+=skin*vec3(.10,.085,.075)*(.5+.5*front)*air;
  c*=mix(1.,open,.8);
  c*=mix(vec3(.18,.63,.76),vec3(1.),exp(vec3(.105,.055,.045)*min(0.,P.y)));
  c*=(1.-.5*fade)*(1.-1.05*dusk+.26*dusk*dusk);
  float torch=lamp(P);
  if(torch>0.)c+=torch*(paint*(.22+.75*front)+.10*gloss*fres);
  #ifdef DIVE_LIGHTS
  // A pale tank in a beam keeps its shape instead of burning out.
  c+=diveLight(P,n)*(paint*1.25+.035+.16*gloss*fres);
  float peak=max(c.r,max(c.g,c.b));
  if(peak>.42)c*=(.42+.40*(1.-exp((.42-peak)/.40)))/peak;
  #endif
  gl_FragColor=vec4(fogMix(c,P),1.);
}`

// Colours are given as ordinary sRGB numbers, like the rest of the kit.
export type Look = Record<typeof palette[number], number> & { bare?: boolean, ponytail?: boolean, snorkel?: boolean, camera?: boolean, size?: number }

export function figureMaterial(sea, pose: T.DataTexture) {
  return new T.ShaderMaterial({
    uniforms: { ...sea.u, pose: { value: pose } }, vertexShader, fragmentShader,
  })
}
export function poseTexture(rows: number) {
  const map = new T.DataTexture(new Float32Array(rowLength * rows * 4), rowLength, rows, T.RGBAFormat, T.FloatType)
  map.minFilter = map.magFilter = T.NearestFilter
  map.generateMipmaps = false
  map.needsUpdate = true
  return map
}
const shade = new T.Color()
export function dress(out: Float32Array, start: number, look: Look, veil: number) {
  let k = start + joints.length * 8
  for (const name of palette) {
    shade.set(look[name]).convertLinearToSRGB()
    out[k++] = shade.r; out[k++] = shade.g; out[k++] = shade.b
    out[k++] = name === 'suit' ? veil : name === 'hood' ? Number(!!look.bare) : 1
  }
}
