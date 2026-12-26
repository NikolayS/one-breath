// A low-volume depth mask, modelled as it is moulded: one silicone skirt
// that seals on the brow, the temples, the cheeks and the upper lip, with
// the nose pocket drawn out of the same sheet, a slim frame and two flat
// panes. Everything is in millimetres in the bind space of the head.
import * as T from 'three'
import { rimward } from './mist.ts'
import { V, cube, cyl, group, mesh } from './ocean.ts'
const { PI, abs, acos, cos, hypot, max, min, sign, sin } = Math
const mm = .001

export type Point = [number, number, number]
export const ramp = (x: number, a: number, b: number) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const along = (p: Point, d: Point, by: number): Point => [p[0] + d[0] * by, p[1] + d[1] * by, p[2] + d[2] * by]
export const unit = (p: Point): Point => {
  const l = hypot(...p) || 1
  return [p[0] / l, p[1] / l, p[2] / l]
}
const cross = (a: Point, b: Point): Point =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

// A smooth curve through rows of numbers, addressed by their first column.
export function curve(rows: readonly (readonly number[])[], at: number, period = 0) {
  const n = rows.length
  let j = 0
  while (j < n && rows[j][0] <= at) j++
  const row = (k: number) => rows[period ? (k + n) % n : min(n - 1, max(0, k))]
  const key = (k: number) => row(k)[0] + (period ? Math.floor(k / n) * period : 0)
  const i = period ? j - 1 : min(n - 2, max(0, j - 1))
  const h = key(i + 1) - key(i), t = min(1, max(0, (at - key(i)) / h))
  const a = row(i), b = row(i + 1), before = row(i - 1), after = row(i + 2)
  const spanA = key(i + 1) - key(i - 1) || h, spanB = key(i + 2) - key(i) || h
  return a.slice(1).map((v, k) => {
    const w = b[k + 1], m = (w - before[k + 1]) / spanA * h, q = (after[k + 1] - v) / spanB * h
    return v + t * (m + t * (3 * (w - v) - 2 * m - q + t * (2 * (v - w) + m + q)))
  })
}

// Several sheets in one indexed mesh. Points that coincide share a normal,
// so the two mirrored halves and the pocket shade as one piece of rubber.
export class Moulding {
  private readonly at: number[] = []
  private readonly tone: number[] = []
  private readonly index: number[] = []

  // Rows run away from the wearer's nose, columns anticlockwise from outside.
  sheet(rows: Point[][], shade: (row: number, column: number) => number, side: number, closed: boolean) {
    const first = this.at.length / 3, n = rows[0].length
    rows.forEach((row, j) => row.forEach((p, i) => {
      this.at.push(mm * side * p[0], mm * p[1], mm * p[2])
      this.tone.push(shade(j, i))
    }))
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < (closed ? n : n - 1); i++) {
      const k = (i + 1) % n, a = first + n * (j - 1), b = first + n * j
      if (side > 0) this.index.push(a + i, b + i, b + k, a + i, b + k, a + k)
      else this.index.push(a + i, b + k, b + i, a + i, a + k, b + k)
    }
    return this
  }
  get size() {
    return this.at.length / 3
  }
  // Vertices from the seam on belong to a sheet that runs into the ones
  // before it. It takes on their slope as it nears them, so that the join
  // shades as the soft fillet of a mould and not as a crease.
  geometry(seam = 0) {
    const count = this.size, geo = new T.BufferGeometry()
    const same = new Map<string, number>(), root = new Uint32Array(count), sum = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) {
      const key = [0, 1, 2].map(k => Math.round(this.at[3 * i + k] * 2e4)).join()
      if (!same.has(key)) same.set(key, i)
      root[i] = same.get(key)!
    }
    const u = V(), v = V(), o = V()
    for (let i = 0; i < this.index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => this.index[i + k])
      o.fromArray(this.at, 3 * a)
      u.fromArray(this.at, 3 * b).sub(o)
      v.fromArray(this.at, 3 * c).sub(o)
      u.cross(v)
      for (const k of [a, b, c]) for (let j = 0; j < 3; j++) sum[3 * root[k] + j] += u.getComponent(j)
    }
    const normal = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) u.fromArray(sum, 3 * root[i]).normalize().toArray(normal, 3 * i)
    for (let i = seam; seam && i < count; i++) {
      const [px, py, pz] = [this.at[3 * i], this.at[3 * i + 1], this.at[3 * i + 2]]
      let total = 0, ox = 0, oy = 0, oz = 0, nx = 0, ny = 0, nz = 0
      for (let k = 0; k < 3 * seam; k += 3) {
        const x = this.at[k] - px, y = this.at[k + 1] - py, z = this.at[k + 2] - pz, gap = x * x + y * y + z * z
        // Only what is near counts, and not the rolled edge, which turns under.
        if (gap > 4e-4 || normal[k + 2] < .1) continue
        const w = 1 / (gap * gap + 1e-13)
        total += w
        ox += w * x, oy += w * y, oz += w * z
        nx += w * normal[k], ny += w * normal[k + 1], nz += w * normal[k + 2]
      }
      if (!total) continue
      const height = -o.set(ox, oy, oz).divideScalar(total).dot(v.set(nx, ny, nz).normalize())
      // Above the cheek the two form a narrow valley beside the glass. There
      // one can see what has passed through, in the dark.
      const valley = ramp(py, .708, .720)
      u.fromArray(normal, 3 * i).lerp(v, (1 - valley) * (1 - ramp(height, .0004, .0070))).normalize().toArray(normal, 3 * i)
      this.tone[i] *= 1 - .95 * valley * ramp(-height, 0, .0014)
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(this.at, 3))
    geo.setAttribute('normal', new T.BufferAttribute(normal, 3))
    geo.setAttribute('tone', new T.Float32BufferAttribute(this.tone, 1))
    geo.setIndex(this.index)
    return geo
  }
}

// What a skirt has to know about the glass it hangs on.
export interface Rim {
  readonly columns: number
  readonly bearing: number[]
  readonly face: Point
  outward(i: number): Point
  point(i: number, out: number, up: number): Point
}

// A pane and its rim. Points are given by their distance out from the edge
// of the glass, within its plane, and by their height in front of it.
export class Pane implements Rim {
  readonly at: Point[] = []
  readonly out: Point[] = []
  readonly bearing: number[] = []
  readonly face: Point

  constructor(outline: readonly (readonly number[])[], readonly centre: Point,
    readonly sweep: number, readonly tilt: number, readonly columns: number) {
    this.face = unit([sweep, -tilt, 1])
    const spline = new T.CatmullRomCurve3(outline.map(([x, y]) => V(x, y, 0)), true, 'centripetal')
    const dense = spline.getPoints(480), tangent = (i: number) => V().subVectors(dense[(i + 1) % 480], dense[(i + 479) % 480]).normalize()
    // Spend more of the columns on the corners than on the long edges.
    const run = [0]
    for (let i = 1; i <= 480; i++) {
      const bend = acos(min(1, max(-1, tangent(i % 480).dot(tangent(i - 1)))))
      run.push(run[i - 1] + dense[i].distanceTo(dense[i - 1]) + 9 * bend)
    }
    const area = dense.reduce((s, p, i) => s + p.x * dense[(i + 1) % 480].y - dense[(i + 1) % 480].x * p.y, 0)
    for (let i = 0, j = 0; i < columns; i++) {
      const goal = run[480] * i / columns
      while (run[j + 1] < goal) j++
      const p = dense[j].clone().lerp(dense[j + 1], (goal - run[j]) / (run[j + 1] - run[j]))
      const d = tangent(j).multiplyScalar(sign(area))
      this.at.push([p.x, p.y, this.plane(p.x, p.y)])
      this.out.push(unit([d.y, -d.x, -sweep * d.y - tilt * d.x]))
      this.bearing.push((Math.atan2(p.y - centre[1], p.x - centre[0]) * 180 / PI + 360) % 360)
    }
  }
  plane(x: number, y: number) {
    return this.centre[2] - this.sweep * (x - this.centre[0]) + this.tilt * (y - this.centre[1])
  }
  point(i: number, out: number, up: number) {
    return along(along(this.at[i], this.out[i], out), this.face, up)
  }
  ring(out: number, up: number) {
    return this.at.map((_, i) => this.point(i, out, up))
  }
  outward(i: number) {
    return this.out[i]
  }
}

// The edge of the glass from the front.
const glassEdge = [
  [67.3, 741], [65, 752.5], [56.5, 761], [44, 764.6], [31, 764.2], [20.5, 760.8], [15.2, 753.5],
  [17, 739], [20.6, 726.5], [25, 717.3], [32.5, 713.4], [43, 715], [54.5, 720.5], [63.5, 729.5],
]
export const pane = new Pane(glassEdge, [40.5, 740, 180], .325, .07, 48)

// Where the sheet leaves the glass and what it runs to. Bearing on the pane
// in degrees, then the point and the normal of the head there. The last
// column is 0 on the head, 1 at the foot of the nose pocket and 2 on the
// midline of the brow. Measured on the hood and on both divers' skin.
export const seat = [
  [0, 71.2, 736, 124.2, .92, .01, .39, 0],
  [20, 69.5, 746, 127.6, .92, .03, .39, 0],
  [40, 64, 758, 139.3, .90, .08, .42, 0],
  [60, 55.5, 768.5, 151.1, .75, .16, .64, 0],
  [78, 44, 774.5, 157.9, .48, .18, .86, 0],
  [95, 33, 776.6, 161.8, .32, .16, .93, 0],
  [110, 22, 775.9, 165.6, .16, .14, .97, 0],
  [124, 11, 774.4, 167.3, .05, .13, .99, 0],
  [136, 0, 774.5, 167.7, 0, .11, .99, 0],
  [143, 0, 769.4, 176.4, 0, .4, .92, 2],
  [150, 0, 762.6, 181, 0, .3, .95, 2],
  [157, 0, 755, 182.6, 0, .3, .95, 2],
  [164, 6.5, 752, 180, 0, 0, 1, 1],
  [170, 10, 749, 180, 0, 0, 1, 1],
  [177, 11.2, 744, 180, 0, 0, 1, 1],
  [190, 12.6, 735, 179, 0, 0, 1, 1],
  [204, 14.8, 726, 176.8, 0, 0, 1, 1],
  [217, 17.4, 717.4, 173.4, 0, 0, 1, 1],
  [229, 19.6, 709.5, 169.6, 0, 0, 1, 1],
  [238, 20.6, 702, 166, 0, 0, 1, 1],
  [244, 19.6, 693, 164.4, .30, 0, .95, .5],
  [249, 20.6, 688.4, 164.7, .36, .04, .93, 0],
  [256, 27.6, 692.2, 160.2, .36, 0, .93, 0],
  [266, 35.5, 697.8, 157, .36, -.04, .93, 0],
  [277, 43.5, 702, 154, .50, -.07, .86, 0],
  [290, 51.5, 705.6, 148.7, .66, -.12, .74, 0],
  [305, 59, 710.3, 140.5, .80, -.12, .58, 0],
  [322, 65.3, 717, 130.6, .90, -.07, .43, 0],
  [342, 70, 726.4, 126.4, .92, -.03, .39, 0],
]

// The edge of the sheet is rolled. It presses into the face and turns under
// itself, so no light shows below it from above or behind.
export function rolled(to: Point, normal: Point, rise: number, spread: number, about = [0, 730]): Point {
  const up = unit(normal), away: Point = [to[0] - about[0], (to[1] - about[1]) * 1.05, 0]
  const lean = away[0] * up[0] + away[1] * up[1]
  return along(along(to, up, rise), unit([away[0] - lean * up[0], away[1] - lean * up[1], -lean * up[2]]), spread)
}
const roll = [[4.6, 1.2], [2.3, 2.4], [.4, 2], [-2.4, .2]]

export function skirt(rubber: Moulding, pane: Rim, reach: readonly number[][] = seat, { saddle = .5, belly = .15 } = {}) {
  const n = pane.columns
  const station = pane.bearing.map(a => curve(reach, a, 360))
  const rows: Point[][] = Array.from({ length: 8 }, () => [])
  for (let i = 0; i < n; i++) {
    const [x, y, z, nx, ny, nz, kind] = station[i]
    const to: Point = [max(0, x), y, z], up: Point = [nx, ny, nz]
    const onHead = 1 - min(1, abs(kind)), middle = min(1, max(0, kind - 1))
    const from = pane.point(i, 2.3, -4.6)
    const deep = hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
    const temple = ramp(deep, 24, 40), brow = ramp(y, 750, 757) * (1 - ramp(from[0], 17, 34))
    const edge = ([rise, spread]: number[]): Point => {
      const rim = rolled(to, up, rise, spread - 1.1 * temple)
      // Under the pocket the sheet simply ends out of sight.
      const under: Point = [to[0] - .4 * (4.6 - rise) * (1 - middle), to[1], to[2] - .42 * (4.6 - rise) * (1 - middle)]
      const p = [0, 1, 2].map(k => lerp(under[k], rim[k], onHead)) as Point
      // The mirrored halves meet exactly, so no crack is left between them.
      return [middle > .5 ? 0 : max(0, p[0]) * (1 - middle), p[1], p[2]]
    }
    const brim = edge(roll[0])
    // Leave square to the glass, then settle on the head like a sheet. The
    // side wall stays flat, since the strap and its buckle lie against it.
    const lead = deep * lerp(lerp(.34, .46, temple), .06, brow), sink = deep * lerp(lerp(.30, belly, temple), .12, brow)
    const a = along(along(from, pane.face, -lead), pane.outward(i), .10 * deep * onHead)
    // Both halves of the brow arrive level at the midline and make a saddle.
    const level = max(middle, 2 * saddle * ramp(y, 764, 772) * (1 - ramp(x, 0, 17)))
    const b = along(along(brim, unit(up), sink * onHead * (1 - level)), [1, 0, 0], deep * saddle * level)
    rows[0].push(from)
    for (let j = 1; j < 4; j++) {
      const t = j / 4, s = 1 - t
      const p = [0, 1, 2].map(k => s * s * s * from[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t * t * t * brim[k]) as Point
      // What starts on the midline stays on it.
      rows[j].push([from[0] ? p[0] : 0, p[1], p[2]])
    }
    rows[4].push(brim)
    for (let j = 1; j < 4; j++) rows[4 + j].push(edge(roll[j]))
  }
  const shades = [.42, .86, 1, 1, .98, .86, .42, .2]
  for (const side of [1, -1]) rubber.sheet(rows, (j, i) => shades[j] * lerp(1, .72, min(1, station[i][6])), side, true)
  return rubber
}

// Foot of the nose pocket from the brow round to the upper lip. A point and
// a normal, then 0 where it runs into the skirt and 1 where it seals.
export const foot = [
  [0, 0, 754.6, 181.8, 0, 0, 1, 0],
  [1, 5, 753.8, 181.4, 0, 0, 1, 0],
  [2, 9.2, 751.4, 180.5, 0, 0, 1, 0],
  [3, 11.4, 747.6, 180, 0, 0, 1, 0],
  [4, 12.4, 740.8, 179.8, 0, 0, 1, 0],
  [5, 13.7, 733.4, 178.6, 0, 0, 1, 0],
  [6, 15.6, 725.8, 176.5, 0, 0, 1, 0],
  [7, 17.9, 718.4, 173.4, 0, 0, 1, 0],
  [8, 19.9, 711.4, 170, 0, 0, 1, 0],
  [9, 21.4, 704.8, 167, .1, 0, 1, 0],
  [10, 22.6, 698.6, 164.8, .2, 0, .97, .08],
  [11, 24.2, 693.4, 162.7, .3, 0, .95, .5],
  [12, 23.2, 690, 162.9, .36, .03, .93, 1],
  [13, 17.6, 686.6, 167.3, .32, .05, .95, 1],
  [14, 11, 684.7, 171.3, .18, .05, .98, 1],
  [15, 5.4, 684.2, 173.2, .05, .05, 1, 1],
  [16, 0, 684.1, 173.4, 0, .05, 1, 1],
]
// Height of the crest above the bridge and the tip of the nose.
export const crest = [
  [684, 195.6], [699.5, 196.6], [704, 196.8], [712, 194.8], [722, 191.6], [735, 188.6], [744, 187.6], [750, 186.4], [755, 184],
]

// How the pocket falls from the crest to its foot: the share of the way out
// and the share of the height left there, for each row.
export type Section = (t: number, lip: number, s: number) => readonly [number, number]
const soft: Section = (t, lip) => {
  const square = lerp(.90, .96, lip), a = PI / 2 * t
  return [sin(a) ** square, cos(a) ** square]
}

const nose = { foot, crest, section: soft }

export function pocket(rubber: Moulding, { foot, crest, section }: { foot: readonly number[][], crest: readonly number[][], section: Section } = nose) {
  const dome = 6, rows: Point[][] = Array.from({ length: dome + 5 }, () => [])
  const sealed: number[] = []
  for (let s = 0; s <= 16; s++) {
    const [x, y, z, nx, ny, nz, lip] = curve(foot, s)
    // Below the tip all the columns fan out from the ball of the nose, and at
    // the top from the bridge, so the foot runs up under the skirt.
    const low = min(1, max(0, (y - 684) / 28))
    const ridge = y > 712 ? min(y, 749) : 699.6 + 12.4 * low ** 1.55
    const top = curve(crest, ridge)[0]
    const length = hypot(x, y - ridge) || 1
    const dir = [x / length, (y - ridge) / length]
    const brim = rolled([x, y, z], [nx, ny, nz], roll[0][0], roll[0][1])
    const end = [x, y, z + 2.6].map((v, k) => lerp(v, brim[k], lip))
    sealed.push(lip)
    for (let j = 0; j <= dome; j++) {
      const [wide, high] = section(j / dome, lip, s)
      const p: Point = [end[0] * wide, ridge + (end[1] - ridge) * wide, lerp(end[2], top, high)]
      // Shallow wells on either side take the finger and the thumb.
      const well = 1.5 * Math.exp(-(((p[1] - 706.5) / 7) ** 2) - ((p[2] - 181) / 8.5) ** 2) * ramp(p[0], 6, 15)
      // The wings of the nostrils swell out below them.
      const wing = .9 * Math.exp(-(((p[1] - 696) / 5) ** 2) - ((p[2] - 176) / 8) ** 2) * ramp(p[0], 8, 16)
      p[0] += wing - well
      rows[j].push(p)
    }
    // Beside the glass the hem is short, since one looks in at it there.
    const spread = (1 - .45 * ramp(s, 8, 10)) * (.4 + .3 * min(2, s)) * (1 - .38 * ramp(s, 1, 3) * (1 - ramp(s, 6, 9)))
    const fillet = [[.55 * min(1, spread), 1.5], [1.7 * spread, .55], [3.2 * spread, -.1], [4.4 * spread, -1.8]]
    fillet.forEach(([out, up], k) => {
      const flank = [x + dir[0] * out, y + dir[1] * out, z + up]
      const lipped = rolled([x, y, z], [nx, ny, nz], ...(roll[min(3, k + 1)] as [number, number]))
      const p = flank.map((v, q) => lerp(v, lipped[q], lip)) as Point
      rows[dome + 1 + k].push([s % 16 ? max(0, p[0]) : 0, p[1], p[2]])
    })
  }
  const shade = (j: number, i: number) => {
    const crease = [.93, .72, .62, .56][j - dome - 1] ?? 1
    return j > dome ? lerp(crease, [.86, .42, .2, .2][j - dome - 1], sealed[i]) : lerp(1, .93, ramp(j, 3, 6))
  }
  for (const side of [1, -1]) rubber.sheet(rows.map(row => [...row].reverse()), (j, i) => shade(j, 16 - i), side, false)
  return rows
}

// A bar with a rounded section, swept along a path. Rows of the section are
// offsets across and above the path. It is open towards the face, unless
// one can see behind it.
export function bar(path: Point[], wide: (t: number) => number, thick: (t: number) => number, upward: Point, outward: Point, whole = false, steps = 8) {
  const section = [[-1, -.55], [-.92, .35], [-.62, 1], [.62, 1], [.92, .35], [1, -.55]]
  if (whole) section.push([.66, -1], [-.66, -1], section[0])
  const bend = new T.CatmullRomCurve3(path.map(p => V(...p)))
  const rows = section.map(() => [] as Point[])
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = bend.getPoint(t).toArray() as Point, d = bend.getTangent(t).toArray() as Point
    const rise = unit(cross(d, outward)), face = unit(cross(rise, d))
    const flip = sign(rise[0] * upward[0] + rise[1] * upward[1] + rise[2] * upward[2])
    section.forEach(([a, b], j) => rows[j].push(along(along(p, rise, flip * a * wide(t)), face, b * thick(t))))
  }
  // From the top edge down, which turns the triangles outwards.
  return rows.reverse()
}

// A block with rounded corners and bevelled faces, one unit from the centre
// to each side and flat across x.
let block: T.BufferGeometry
export function rounded() {
  if (!block) {
    const shape = new T.Shape(), r = .34
    shape.moveTo(-1 + r, -1)
    shape.lineTo(1 - r, -1).quadraticCurveTo(1, -1, 1, -1 + r)
    shape.lineTo(1, 1 - r).quadraticCurveTo(1, 1, 1 - r, 1)
    shape.lineTo(-1 + r, 1).quadraticCurveTo(-1, 1, -1, 1 - r)
    shape.lineTo(-1, -1 + r).quadraticCurveTo(-1, -1, -1 + r, -1)
    const raw = new T.ExtrudeGeometry(shape, { depth: 1.1, bevelSize: .10, bevelThickness: .45, bevelSegments: 2, curveSegments: 3 })
    raw.translate(0, 0, -.55)
    raw.rotateY(PI / 2)
    // Weld the corners, so the large faces stay flat and the bevels are soft.
    const { position } = raw.attributes, seen = new Map<string, number>(), at: number[] = [], index: number[] = []
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)], key = p.map(v => Math.round(v * 1e4)).join()
      if (!seen.has(key)) {
        seen.set(key, at.length / 3)
        at.push(...p)
      }
      index.push(seen.get(key)!)
    }
    block = new T.BufferGeometry()
    block.setAttribute('position', new T.Float32BufferAttribute(at, 3))
    block.setIndex(index)
    block.computeVertexNormals()
  }
  return block
}

// Straps end within this box, in the coordinates of the mask itself.
export function keeper(parent: T.Object3D, shell: T.Material, at: Point | number[], high: number) {
  const box = mesh(parent, new T.BufferGeometry(), shell, at[0], at[1], at[2])
  box.scale.set(.0055, 1.19 * high, .014)
  box.userData.keeper = true
  for (const key of ['position', 'normal']) box.geometry.setAttribute(key, new T.Float32BufferAttribute([], 3))
}

// The plate that carries the end of the strap, scaled to its half sizes so
// that the fit of the strap can be measured against it.
export function buckle(parent: T.Object3D, sea, side: number, shell: T.Material, at: Point, size: Point, yaw: number) {
  const [thick, high, long] = size
  const holder = group(parent, side * at[0], at[1], at[2])
  holder.rotation.y = -side * yaw
  mesh(holder, rounded(), shell).scale.set(thick, high, long)
  keeper(parent, shell, holder.position.toArray(), high)
  const well = sea.mat(0x04070a, .12), steel = sea.mat(0x6b7880, .9), grip = sea.mat(0x0d1318, .5)
  // The strap doubles back over a steel bar in a recess of the plate.
  const face = side * (thick + .0009)
  cube(holder, well, face, 0, -.31 * long, .0009, 1.56 * high, .92 * long)
  cyl(holder, steel, face + side * .0003, 0, -.45 * long, .0012, 1.58 * high, .0012, 8)
  // Pinch both release tabs to let the strap run.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    cube(holder, grip, face - side * .0002, s * (.63 * high + .0016 * i), .57 * long, .0010, .0008, .65 * long)
  return holder
}

export function depthMask(shell: T.Object3D, sea, kit) {
  const silicone = sea.mat(0x11181d, .52, 0, 2.1)
  const plastic = sea.mat(0x1b252d, .78, .02)
  const accent = sea.mat(kit.mask || 0x5aebf2, .74, .05)
  const glass = sea.mat(0x0c4b60, 1, .12, 3)
  const rubber = skirt(new Moulding(), pane), seam = rubber.size
  pocket(rubber)
  mesh(shell, rubber.geometry(seam), silicone)

  // The frame grips the edge of the glass and hides where the rubber starts.
  const frame = new Moulding(), inlay = new Moulding(), lens = new Moulding()
  const profile = [[-1.7, .1], [-1.5, 1.5], [.2, 2.3], [2.2, 2], [3.5, .6], [3.7, -2.4], [2.5, -5.2]]
  const lit = [.55, .9, 1, 1, 1, .85, .5]
  const middle = pane.at.reduce((s, p) => [s[0] + p[0] / pane.columns, s[1] + p[1] / pane.columns], [0, 0])
  for (const side of [1, -1]) {
    frame.sheet(profile.map(([out, up]) => pane.ring(out, up)), j => lit[j], side, true)
    inlay.sheet([pane.ring(.55, 2.5), pane.ring(1.65, 2.38)], () => 1, side, true)
    const centre: Point = [middle[0], middle[1], pane.plane(middle[0], middle[1])]
    lens.sheet([pane.at.map(() => centre), pane.ring(-1.1, 0)], () => 1, side, true)
    // An arm carries the buckle back over the side of the skirt.
    const arm = bar([[70, 740.6, 168.6], [73, 739.4, 164.5], [75.2, 737.8, 159], [76.6, 736.4, 151]],
      t => lerp(8.6, 7.6, t), t => lerp(1.9, 1.5, t), [0, 1, 0], [.95, 0, .3])
    frame.sheet(arm, j => [.5, .85, 1, 1, .85, .5][j], side, false)
  }
  // The bridge arches over the root of the nose pocket into both rims.
  const arch = bar([[-14.6, 753.4, 189.4], [-8, 751.8, 191.4], [0, 751.2, 192.2], [8, 751.8, 191.4], [14.6, 753.4, 189.4]],
    t => 4.3 + 1.1 * (2 * t - 1) ** 2, t => 1.8 - .5 * (2 * t - 1) ** 2, [0, 1, 0], [0, 0, 1])
  frame.sheet(arch, j => [.45, .85, 1, 1, .85, .45][j], 1, false)
  mesh(shell, frame.geometry(), plastic)
  mesh(shell, inlay.geometry(), accent)
  mesh(shell, rimward(lens.geometry(), pane.columns, [0, 1]), glass)
  // The buckles lie against the skirt, in line with the strap.
  for (const side of [-1, 1]) buckle(shell, sea, side, plastic, [.0764, .7360, .1488], [.0031, .0118, .0102], .19)
}
