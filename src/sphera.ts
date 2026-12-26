// The curved mask, drawn after its real proportions. Two tall lenses lie on
// one barrel that is almost level in front of the eyes and turns back at the
// temples. They nearly meet above the nose. One slim ring in the colour of
// the mask runs round both of them and ends in an oval pod on either side.
// The skirt domes high over the brow and hangs in full cheeks around a
// narrow nose. Everything is in millimetres in the bind space.
import * as T from 'three'
import { along, bar, curve, foot as sole, keeper, lerp, Moulding, pocket, ramp, skirt, unit, type Point, type Rim } from './facemask.ts'
import { rimward } from './mist.ts'
import { mesh } from './ocean.ts'
const { PI, abs, acos, atan2, cos, hypot, max, min, sign, sin, sqrt } = Math

// Seen from above the barrel is part of an ellipse about the head.
const wide = 84, deep = 46, middle = 141, tilt = .05, end = .985 * wide
const depthAt = (x: number) => deep * sqrt(max(0, 1 - (x / wide) ** 2))
// Distance along the barrel from the bridge, so that rims and bevels keep
// their width where the lens turns away.
const steps = 300, run = [0]
for (let i = 1; i <= steps; i++)
  run.push(run[i - 1] + hypot(end / steps, depthAt(end * i / steps) - depthAt(end * (i - 1) / steps)))
const bent = (x: number) => {
  const t = min(steps - 1e-6, max(0, x / end * steps)), i = Math.floor(t)
  return lerp(run[i], run[i + 1], t - i)
}
function across(u: number) {
  let i = 1
  while (i < steps && run[i] < u) i++
  return end * (i - 1 + (u - run[i - 1]) / (run[i] - run[i - 1])) / steps
}
const facing = (x: number) => unit([x / depthAt(x) * (deep / wide) ** 2, -tilt, 1])
export function barrel(u: number, y: number): { at: Point, face: Point } {
  const x = across(u), z = depthAt(x)
  return { at: [x, y, middle + z + tilt * (y - 740)], face: facing(x) }
}

// Outline of a lens from the front: nearly straight above, close to upright
// at the outer end with a full lower corner, and cut away beside the nose.
const cut = [
  [7.4, 760.4], [10.6, 764.4], [18, 765.2], [30, 764.9], [44, 763.3], [57, 759.8], [64.8, 755.2], [70, 748.6], [73.3, 738.6],
  [75.2, 729], [73, 724], [63.6, 720.2], [51, 716.2], [40.8, 713.8], [33.6, 713.9], [28.4, 717.2], [23.2, 723.4], [16.4, 734.6], [10.2, 748.4],
]
type Flat = [number, number]
const heart: Flat = [bent(40), 739]
class Lens implements Rim {
  readonly flat: Flat[] = []
  readonly away: Flat[] = []
  readonly bearing: number[] = []
  readonly outer: Flat[] = []
  readonly joined: number[] = []
  // The skirt leaves straight back towards the face, all the way round.
  readonly face: Point = unit([.4, 0, 1])

  constructor(readonly columns: number) {
    const n = 480, dense = new T.CatmullRomCurve3(cut.map(([x, y]) => new T.Vector3(bent(x), y)), true, 'centripetal').getPoints(n)
    const tangent = (i: number) => new T.Vector3().subVectors(dense[(i + 1) % n], dense[(i + n - 1) % n]).normalize()
    const length = [0]
    for (let i = 1; i <= n; i++) length.push(length[i - 1] + dense[i].distanceTo(dense[i - 1]) +
      9 * acos(min(1, max(-1, tangent(i % n).dot(tangent(i - 1))))))
    const area = dense.reduce((s, p, i) => s + p.x * dense[(i + 1) % n].y - dense[(i + 1) % n].x * p.y, 0)
    // The columns run anticlockwise from outside, like those of the skirt.
    if (area < 0) dense.reverse()
    for (let i = 0, j = 0; i < columns; i++) {
      const goal = length[n] * i / columns
      while (length[j + 1] < goal) j++
      const p = dense[j].clone().lerp(dense[j + 1], (goal - length[j]) / (length[j + 1] - length[j])), d = tangent(j)
      this.flat.push([p.x, p.y])
      this.away.push([d.y, -d.x])
      this.bearing.push((atan2(p.y - 739, across(p.x) - 40) * 180 / PI + 360) % 360)
    }
    // Where the ring ends: one width all round, but between the lenses its
    // two halves meet on the midline as one solid stem. One column lands in
    // the corner under the cap, and there the halves of the skirt meet too.
    let corner = 0, miss = 99
    this.flat.forEach(([u, y], i) => {
      const [du, dy] = this.away[i], half = du < -.02 ? u / -du : 99, over = dy > .02 ? (top - y) / dy : 99
      if (half < 20 && abs(half - over) < miss) miss = abs(half - over), corner = i
      const stem = half < over ? ramp(y, 741, 748) : 0
      const width = du < 0 && min(half, over) < 20 ? lerp(band, min(half, over), half < over ? stem : 1) : band
      this.joined.push(stem)
      this.outer.push([max(0, u + du * width), y + dy * width])
    })
    this.outer[corner] = [0, top]
    this.joined[corner] = 1
    this.bearing[corner] = crown
  }
  // The rim follows the bend, so its section stays square to the glass.
  point(i: number, out: number, up: number) {
    const [u, y] = this.flat[i], [du, dy] = this.away[i], { at, face } = barrel(u + du * out, y + dy * out)
    return along(at, face, up)
  }
  outward(i: number) {
    const a = this.point(i, 0, 0), b = this.point(i, 1, 0)
    return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
  }
  // A point of the ring, from the edge of the glass (0) to its own edge (1).
  ring(i: number, share: number, up: number) {
    const [u, y] = this.flat[i], [a, b] = this.outer[i], { at, face } = barrel(lerp(u, a, share), lerp(y, b, share))
    return along(at, face, up)
  }
  // A smaller copy of the outline, bent like the lens itself.
  inset(share: number, edge: number): Point[] {
    return this.flat.map(([u, y], i) => {
      const [du, dy] = this.away[i]
      return barrel(lerp(heart[0], u - edge * du, share), lerp(heart[1], y - edge * dy, share)).at
    })
  }
}
// Bearing of the midline of the brow. The skirt seals high on the hood and
// low on the cheeks. Columns as in the seat of the first mask.
const crown = 142, band = 6.4, top = 771.4
export const seal = [
  [0, 71.2, 736, 124.1, .92, .01, .39, 0],
  [20, 69.6, 748, 127, .93, .05, .37, 0],
  [38, 64.4, 758.4, 138.4, .91, .10, .40, 0],
  [54, 56.8, 768.4, 149.3, .82, .22, .53, 0],
  [70, 47.5, 778.4, 156, .62, .32, .72, 0],
  [88, 36, 786.8, 161.1, .44, .28, .85, 0],
  [106, 23, 791.6, 164.6, .27, .20, .94, 0],
  [124, 11, 793.6, 165.6, .06, .09, .99, 0],
  [crown, 0, 794, 166.1, 0, .06, 1, 0],
  [crown + 2, 0, 794, 166.1, 0, .06, 1, 0],
  [147, 0, 768, 182.6, 0, 0, 1, 2],
  [163, 0, 755, 183.4, 0, 0, 1, 2],
  [168, 3.4, 748.6, 181.6, 0, 0, 1, 1],
  [178, 6, 741, 180.8, 0, 0, 1, 1],
  [192, 9, 732.8, 179.4, 0, 0, 1, 1],
  [208, 12.4, 725, 176.8, 0, 0, 1, 1],
  [221, 15.8, 717.8, 173.6, 0, 0, 1, 1],
  [231, 18.4, 710.4, 169.8, 0, 0, 1, 1],
  [239, 19.8, 702.4, 166, 0, 0, 1, 1],
  [245, 18.4, 692, 165.4, .30, 0, .95, .5],
  [250, 18.6, 685, 167.6, .50, .18, .85, 0],
  [256, 27.5, 683, 162.5, .50, .16, .85, 0],
  [264, 35.5, 681.6, 157.8, .53, -.07, .85, 0],
  [275, 44, 682.6, 151.6, .67, -.22, .71, 0],
  [288, 51.5, 687.8, 145.1, .82, -.21, .54, 0],
  [303, 58.4, 697, 136.9, .89, -.19, .41, 0],
  [321, 63.9, 710, 131, .90, -.12, .42, 0],
  [342, 70, 725, 126.4, .91, -.05, .42, 0],
]
// The pocket stays narrow between the lenses. A flat blade runs down its
// front and ends in a square foot.
export const foot = [
  [0, 0, 752, 183, 0, 0, 1, 0],
  [1, 2.6, 751, 182.6, 0, 0, 1, 0],
  [2, 4.2, 748.6, 182, 0, 0, 1, 0],
  [3, 5.4, 745, 181.6, 0, 0, 1, 0],
  [4, 7, 739.5, 181, 0, 0, 1, 0],
  [5, 9.2, 732.8, 179.6, 0, 0, 1, 0],
  [6, 12.4, 725.4, 177, 0, 0, 1, 0],
  [7, 16, 718.2, 173.6, 0, 0, 1, 0],
  [8, 18.8, 711.2, 170, 0, 0, 1, 0],
  [9, 20, 704.8, 167.4, .1, 0, 1, 0],
  [10, 20.8, 698.6, 165.3, .2, 0, .97, .08],
  [11, 21.8, 693.4, 163.5, .3, 0, .95, .5],
  [12, 20.8, 689.6, 163.8, .36, .03, .93, 1],
  [13, 16.6, 685.4, 168.4, .34, .05, .94, 1],
  ...sole.slice(14),
]
const crest = [
  [684, 196], [690, 198.4], [699.5, 199], [704, 198.8], [712, 196.6], [722, 192.4], [732, 188.4], [740, 185.8], [748, 184.4], [755, 183.6],
]
const blade = [[0, 0, 1], [1, .31, 1], [2, .43, .95], [3, .55, .68], [4, .70, .40], [5, .86, .15], [6, 1, 0]]
const under = [[0, 0, 1], [1, .40, 1], [2, .66, .95], [3, .86, .80], [4, .96, .48], [5, 1, .2], [6, 1, 0]]

// White all over with two gold plates, like the maker's lightest version. The
// strap is cast from the same silicone.
export const silicone = 0xd4d7d6

export function sphera(shell: T.Object3D, sea, kit) {
  const soft = sea.mat(silicone, .52, 0, 2.1)
  const plastic = sea.mat(0x262e34, .85, .03)
  const colour = sea.mat(kit.mask || 0xf3f1ea, .62, .04)
  const gold = sea.mat(0xe89c2c, .85, .26)
  const glass = sea.mat(0x9db4bd, 1, .12, 3)
  // The skirt leaves from under the edge of the ring.
  const hem: Rim = { columns: lens.columns, bearing: lens.bearing, face: lens.face, outward: i => lens.outer[i][0] ? lens.outward(i) : [0, 1, 0], point: i => {
    const stem = lens.joined[i], low = 1 - ramp(lens.outer[i][1], 750, 760)
    return lens.ring(i, lerp(.8 - .5 * ramp(lens.outer[i][0], 62, 76), 1, stem), lerp(-4.6, 1.4, stem * low))
  } }
  const rubber = skirt(new Moulding(), hem, seal, { saddle: 0, belly: -.1 })
  const nose = pocket(rubber, { foot, crest, section: (t, _lip, s) => {
    const [a, b] = curve(blade, 6 * t), [c, d] = curve(under, 6 * t), k = ramp(s, 9.5, 12.5)
    return [lerp(a, c, k), lerp(b, d, k)]
  } })
  mesh(shell, rubber.geometry(), soft)

  const ring = new Moulding(), dark = new Moulding(), trim = new Moulding(), pane = new Moulding(), ribs = new Moulding()
  const round = (share: number, up: number) => lens.flat.map((_, i): Point => {
    // Under the cap the ring closes behind itself like anywhere else.
    const flush = lens.bearing[i] === crown && up < 0 ? 0 : lens.joined[i] * ramp(share, .35, .69), k = share > .6 ? lerp(share, 1, flush) : share
    const p = k < 0 ? lens.point(i, band * k, up) : lens.ring(i, k, lerp(up, 2.2, flush))
    return [lens.outer[i][0] < .01 && k > .8 ? 0 : max(0, p[0]), p[1], p[2]]
  })
  const profile = [[-.07, .9], [.07, 2], [.35, 2.7], [.71, 2.2], [.94, .7], [1, -2], [.7, -6.6]]
  const seat = [round(-.3, -.6), round(-.25, .7), round(-.04, 1.1)]
  // Plates across the midline: the tab low on the bridge, the cap on the
  // ring above it, and the flat blade down the front of the nose.
  const plate = (rows: number[][], bulge = .8, sunk = .9) => rows.map(([y, half, z]) =>
    [-1, -.8, 0, .8, 1].map((k): Point => [half * k, y, z + bulge * (1 - k * k) - (abs(k) > .9 ? sunk : 0)]))
  const front = (y: number) => barrel(0, y).at[2]
  const tab = [[749.6, 4, 1.6], [748.6, 4.6, 3.6], [741, 7.6, 3.9], [733.6, 11, 3.6], [732.2, 11, 1], [732.6, 10, -3]].map(([y, half, up]) => [y, half, front(y) + up])
  // The cap is a long sliver that runs out along the ring on both sides.
  const cap = [[1, -7], [1, -2.4], [.84, 1.9], [.16, 3], [-.12, 1.5]].map(([t, up]) => [-30, -21, -13, 0, 13, 21, 30].map((x): Point => {
    const high = 1 - .92 * ramp(abs(x), 12, 31), [, , z] = barrel(bent(abs(x)), 771).at
    return [x, 771 - .8 * ramp(abs(x), 12, 31) + 5.2 * high * t, z + up * lerp(high, 1, up < 0 ? .7 : .25)]
  }))
  const strip = [[733, 4.4], [722, 6.2], [712, 8], [701, 9], [692, 9.8], [687.4, 9.8], [686.7, 9.6]].map(([y, half], i) => [y, half, curve(crest, y)[0] + (i < 6 ? 1 : -3)])
  for (const side of [1, -1]) {
    ring.sheet(profile.map(([share, up]) => round(share, up)), j => [.6, .95, 1, 1, .92, .7, .4][j], side, true)
    ring.sheet(seat, j => [.35, .55, .75][j], side, true)
    pane.sheet([lens.flat.map(() => barrel(...heart).at), ...[.55, 1].map(k => lens.inset(k, .4))], () => 1, side, true)
    // The pod carries on from the end of the ring and tapers to the strap.
    const from: Point = [79, 739.6, 158.4], to: Point = [82, 736.2, 121.5]
    const pod = [[1, -4], [1, 1], [.92, 4.2], [.66, 6.4], [0, 7]].map(([size, up]) => Array.from({ length: 18 }, (_, i): Point => {
      const a = 2 * PI * i / 18, c = sign(cos(a)) * abs(cos(a)) ** .66, s = sign(sin(a)) * abs(sin(a)) ** .66
      const t = .5 - .5 * size * c, high = size * s * lerp(18, 12.4, t)
      return [lerp(from[0], to[0], t) + up * lerp(.9, .8, t), lerp(from[1], to[1], t) + high, lerp(from[2], to[2], t)]
    }))
    dark.sheet(pod, j => [.4, .8, .95, 1, 1][j], side, true)
    // Four ridges give the finger and the thumb a grip on the nose.
    for (const y of [698.5, 703, 707.5, 712]) {
      const path = [3, 4, 5].flatMap(j => {
        const row = nose[j], s = row.findIndex((p, k) => k > 4 && p[1] < y)
        if (s < 1) return []
        const t = (row[s - 1][1] - y) / (row[s - 1][1] - row[s][1])
        return [[0, 1, 2].map(k => lerp(row[s - 1][k], row[s][k], t)) as Point]
      })
      // Both ends sink into the rubber.
      for (const end of [0, path.length - 1]) path[end] = along(path[end], [.8, 0, .6], -1.6)
      ribs.sheet(bar(path, () => .75, () => .8, [0, 1, 0], [.9, 0, .5], false, 3), () => .7, side, false)
    }
  }
  trim.sheet(plate(tab), j => [.7, 1, 1, .95, .6, .4][j], 1, false)
  trim.sheet(cap, j => [.4, .5, .95, 1, .7][j], 1, false)
  ribs.sheet(plate(strip, .3, 3), (_, i) => i % 4 ? 1 : .5, 1, false)
  mesh(shell, ring.geometry(), colour)
  mesh(shell, dark.geometry(), plastic)
  mesh(shell, trim.geometry(), gold)
  // Reflections slide over the bend without a trace of the triangles.
  const curved = rimward(pane.geometry(), lens.columns, [0, .55, 1]), { position, normal } = curved.attributes
  for (let i = 0; i < position.count; i++) normal.setXYZ(i, ...facing(position.getX(i) * 1000))
  mesh(shell, curved, glass)
  mesh(shell, ribs.geometry(), soft)
  for (const side of [-1, 1]) keeper(shell, plastic, [side * .0768, .7360, .1452], .0112)
}
export const lens = new Lens(44)
