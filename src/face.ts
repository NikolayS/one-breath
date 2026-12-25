// The swimmer's face, fitted once in bind space over the CC0 body mesh.
// The body was built with the eyes and the mouth sealed behind a mask.
// Its hidden sockets and throat are traded for eyes that turn behind
// moving lids, lashes, teeth and the rolled edge of the hood, so a face
// costs no more triangles than before. Everything stays in the suit's
// single indexed mesh and follows the same head joint.
const { abs, min, max, sin, cos, sqrt, hypot, atan2, exp, PI, sign } = Math
const TAU = 2 * PI
const mm = .001

// What a fragment belongs to. Constant across each triangle.
export const CLOTH = 0, SKIN = 1, EYE = 2, LASH = 3, TOOTH = 4
export const kinds = 4

// Centre and radius of the eye. The lids slide over the same sphere.
export const globe = { x: .032, y: .7386, z: .1466, r: .0124 }
// Half-axes and centre of the opening in the hood.
export const opening = { x: .068, y: .081, at: .709 }
// Three millimetre neoprene over the skin.
const foam = .0033

export type HeadStreams = {
  position: Float32Array, joints: Uint8Array, weights: Uint8Array, detail: Uint8Array,
  index: Uint16Array, trait?: Int16Array, chart?: Float32Array,
  horizonA?: Uint8Array, horizonB?: Uint8Array
}

const ramp = (x: number, a: number, b: number) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
// Values at even steps with a smooth curve through all of them.
function spline(values: readonly number[], t: number) {
  const n = values.length - 1
  const at = min(n - 1e-6, max(0, t * n)), i = Math.floor(at), f = at - i
  const b = values[i], c = values[i + 1]
  const a = values[max(0, i - 1)], d = values[min(n, i + 2)]
  return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}

// Lid margins and lip borders in mm, measured on the skin texture at
// even angles from the outer to the inner corner of the eye.
const fissure = { from: 16.2, to: 44.1 }
const upperLid = [735.9, 736.55, 737.4, 738.85, 740.5, 741.85, 742.25, 741.4, 739.7, 737.7, 736.2, 735.2, 734.7]
const lowerLid = [735.9, 735.5, 735, 734.25, 733.55, 733.2, 733.15, 733.65, 734.15, 734.35, 734.35, 734.45, 734.7]
// Pixel rows of the lips on the 1254 px texture, from the midline to
// the corner in steps of 3.3 mm. Averaged over both sides.
const lipLine = [961, 959.5, 957.5, 956, 957, 961.5, 967, 970, 969]
const lipTop = [905, 895, 892, 899, 912, 929, 946, 959, 968]
const lipFoot = [1047, 1045, 1041, 1035, 1026, 1014, 1000, 984, 970]
const lipSpan = .0262

// Half-width of the hood over the ears. A fourth order surface through the
// scanned head, which leaves out the folds of the ear itself. In mm for
// each power of the height, then of the depth.
const side = [[82.7, 12.28, -18.09, 3.81, -2.45], [8.18, -3.13, 3.85, -2.26], [-21.46, 3.68, -6.16], [1.39, 1.52], [2.09]]
function temple(y: number, z: number) {
  const u = (y - .72) / .08, v = (z - .035) / .07
  let sum = 0
  for (let i = 4; i >= 0; i--) {
    let row = 0
    for (let j = side[i].length - 1; j >= 0; j--) row = row * v + side[i][j]
    sum = sum * u + row
  }
  return mm * sum
}

// Height of the wet surface behind the lids. Past the sphere it runs on
// towards the corners. The tear duct fills the gap beside the nose.
export function eyeSurface(x: number, y: number) {
  const dx = x - globe.x, dy = y - globe.y, r = globe.r
  const rho = hypot(dx, dy), k = .0107, zk = sqrt(r * r - k * k)
  const ball = globe.z + (rho < k ? sqrt(r * r - rho * rho) : zk - k / zk * (rho - k))
  const duct = .1531 + .0011 * exp(-(((x - .0188) / .0019) ** 2) - ((y - .7354) / .0016) ** 2)
  return x < .0235 ? max(ball, duct - .9 * max(0, x - .0205)) : ball
}

// Let the values at some vertices settle between their neighbours. Each
// pass steps a little past the mean, which converges in far fewer passes.
function relax(at: number[], near: number[][], value: Float32Array, size: number, passes: number, pull: (i: number) => number) {
  const start = new Int32Array(at.length + 1), force = new Float32Array(at.length)
  near.forEach((n, i) => {
    start[i + 1] = start[i] + n.length
    force[i] = pull(i) / n.length
  })
  const links = Int32Array.from(near.flat())
  for (let pass = 0; pass < passes; pass++) for (let i = 0; i < at.length; i++) {
    const from = start[i], to = start[i + 1], v = at[i] * size
    for (let k = 0; k < size; k++) {
      let sum = 0
      for (let j = from; j < to; j++) sum += value[links[j] * size + k]
      value[v + k] += force[i] * (sum - (to - from) * value[v + k])
    }
  }
}

export function sculptHead(body: HeadStreams) {
  const { index } = body
  const total = body.position.length / 3
  // Head quads. Each one was written as a pair of triangles, half the
  // list apart, which keeps the loops around the eyes and lips intact.
  const half = index.length / 6
  const quads: (number[] | null)[] = [], rest: number[] = []
  const members: number[] = [], fan: number[][] = new Array(total)
  const P = body.position
  for (let i = 0; i < half; i++) {
    const a = index[3 * i], b = index[3 * i + 1], c = index[3 * i + 2], d = index[3 * (i + half) + 2]
    if (P[3 * a + 1] < .56 || P[3 * b + 1] < .56 || P[3 * c + 1] < .56 || P[3 * d + 1] < .56) {
      rest.push(i)
      continue
    }
    const q = [a, b, c, d]
    for (let k = 0; k < 4; k++) {
      const v = q[k]
      if (fan[v]) fan[v].push(quads.length)
      else {
        fan[v] = [quads.length]
        members.push(v)
      }
    }
    quads.push(q)
  }
  const sides = (v: number) => {
    const found: number[] = [], own = fan[v]
    for (let i = 0; i < own.length; i++) {
      const q = quads[own[i]]
      if (!q) continue
      const k = q.indexOf(v), a = q[k + 1 & 3], b = q[k + 3 & 3]
      if (!found.includes(a)) found.push(a)
      if (!found.includes(b)) found.push(b)
    }
    return found
  }
  // Continue through a regular vertex along the same row of the mesh.
  const ahead = (a: number, b: number) => sides(b).find(v => v !== a &&
    !fan[b].some(i => quads[i]?.includes(a) && quads[i]!.includes(v)))!
  const loop = (a: number, b: number) => {
    const ring = [a, b]
    for (let c = ahead(a, b); c !== a; c = ahead(ring.at(-2)!, ring.at(-1)!)) ring.push(c)
    return ring
  }
  // Neighbouring loops with their columns aligned.
  const loops = (seeds: number[]) => {
    const across = (v: number) => sides(v).filter(w => !seeds.includes(w))
      .sort((a, b) => abs(P[3 * b]) - abs(P[3 * a]))[0]
    const all = [loop(seeds[0], across(seeds[0]))]
    for (const s of seeds.slice(1)) {
      const prev = all.at(-1)!
      all.push(loop(s, sides(s).find(v => v !== prev[0] && sides(prev[1]).includes(v))!))
    }
    return all
  }
  // Vertices enclosed by a ring, found from one of them.
  const inside = (ring: number[], seed: number) => {
    const fence = new Set(ring), found = new Set([seed]), queue = [seed]
    while (queue.length) for (const w of sides(queue.pop()!)) {
      if (fence.has(w) || found.has(w)) continue
      found.add(w)
      queue.push(w)
    }
    return found
  }

  // New vertices reuse the slots of the hidden ones before the buffers grow.
  const spare: number[] = []
  const room = total + 1200
  const position = new Float32Array(room * 3)
  const joints = new Uint8Array(room * 4), weights = new Uint8Array(room * 4)
  const detail = new Uint8Array(room * 4), trait = new Int16Array(room * 4)
  const chart = new Float32Array(room * 2).fill(NaN)
  position.set(P)
  joints.set(body.joints)
  weights.set(body.weights)
  detail.set(body.detail)
  let count = total
  const head = body.joints[4 * 6785]
  function vertex(x: number, y: number, z: number, from = -1) {
    const v = spare.pop() ?? count++
    position.set([x, y, z], 3 * v)
    for (let k = 0; k < 4; k++) {
      joints[4 * v + k] = from < 0 ? head : joints[4 * from + k]
      weights[4 * v + k] = from < 0 ? (k ? 0 : 255) : weights[4 * from + k]
      detail[4 * v + k] = from < 0 ? (k ? 0 : 255) : detail[4 * from + k]
      trait[4 * v + k] = from < 0 ? 0 : trait[4 * from + k]
    }
    chart[2 * v] = chart[2 * v + 1] = NaN
    return v
  }
  const kind = (v: number, k: number) => { trait[4 * v + 2] = 32767 * k / kinds }
  const lid = (v: number, a: number) => { trait[4 * v] = Math.round(32767 * a) }
  const jaw = (v: number, a: number) => { trait[4 * v + 1] = Math.round(32767 * a) }
  // Positive for the skin that folds above the eye, negative for moist linings.
  const wet = (v: number, a: number) => { trait[4 * v + 3] = -Math.round(32767 * a) }
  const shade = (v: number, a: number) => { detail[4 * v] = 255 * a }
  const drop = (gone: Set<number>) => {
    for (const v of gone) for (const i of fan[v]) quads[i] = null
    spare.push(...gone)
  }
  const tris: number[] = [], late: number[] = []
  // Two rings of any size, both running the same way round.
  function stitch(a: number[], ta: number[], b: number[], tb: number[], flip: boolean, out = tris) {
    let i = 0, j = 0
    while (i < a.length || j < b.length) {
      const nextA = i < a.length ? ta[i + 1] ?? ta[0] + TAU : Infinity
      const nextB = j < b.length ? tb[j + 1] ?? tb[0] + TAU : Infinity
      const p = a[i % a.length], q = b[j % b.length]
      const r = nextA < nextB ? a[++i % a.length] : b[++j % b.length]
      flip ? out.push(p, r, q) : out.push(p, q, r)
    }
  }

  // One vertex on each loop around the left eye, the right eye and the lips.
  const eyes = [
    { side: 1, pocket: 8030, seeds: [7774, 7748, 13352, 6785, 11465, 6787, 6789, 11515, 6874, 6930, 6947, 6953] },
    { side: -1, pocket: 1338, seeds: [1082, 1056, 6756, 1, 4847, 3, 5, 4897, 90, 152, 171, 177] },
  ].map(eye => ({ ...eye, rings: loops(eye.seeds) }))
  const lipSeeds = [571, 554, 537, 520, 474, 468, 509, 467, 466, 455, 362, 5342]
  const lips = loops(lipSeeds)
  const gum = loop(605, sides(605).find(v => v !== 588 && v !== 622)!)
  const throat = inside(gum, 673)

  // Lips. They meet along the line in the texture, then part around the
  // teeth. Loops keep the upper and lower lip apart where they touch.
  const columns = lips[0].length
  const hinge = new Map<number, number>()
  const mouthUV = (x: number, table: readonly number[]) =>
    spline(table, min(1, abs(x) / lipSpan)) / 1254
  // Corner columns share the movement of both lips.
  const lower = lips[9].map(v => 1 - ramp(P[3 * v + 1], .6644, .6686))
  for (const [k, ring] of lips.entries()) for (let c = 0; c < columns; c++) {
    const v = ring[c], down = lower[c]
    const x = P[3 * v], mid = 1 - ramp(abs(x), .012, .0245)
    // Close the gap at the front, then ease the fullness of both lips
    // towards the borders of the texture.
    const contact = ramp(k, 1.2, 3) * (1 - ramp(k, 4.4, 7.6))
    const border = ramp(k, 6, 9) * (1 - ramp(k, 9, 11.4))
    position[3 * v + 1] += mm * (.35 + .65 * mid) * lerp(-1.05 * contact - 1.15 * border, .55 * contact + 1.75 * border, down)
    position[3 * v + 2] += mm * mid * lerp(-.55 * border, 0, down)
    // The opening narrows to a point where the lips are joined.
    if (k < 10) hinge.set(v, lerp(down, .42, ramp(abs(x), .009, .0242)))
    wet(v, 1 - ramp(k, 2.2, 4.3))
  }
  // Follow the painted borders over the red of each lip.
  for (let c = 0; c < columns; c++) {
    const at = (k: number, axis: number) => position[3 * lips[k][c] + axis]
    const down = lower[c] > .5
    let run = 0
    const reach = [0]
    for (let k = 4; k <= 9; k++) {
      run += .45 * hypot(at(k, 1) - at(k - 1, 1), at(k, 2) - at(k - 1, 2)) + .55 * abs(at(k, 1) - at(k - 1, 1))
      reach.push(run)
    }
    for (let k = 0; k <= 9; k++) {
      const x = at(max(k, 3), 0), f = k < 3 ? -.03 * (3 - k) : reach[k - 3] / run
      const line = mouthUV(x, lipLine), edge = mouthUV(x, down ? lipFoot : lipTop)
      chart[2 * lips[k][c] + 1] = 1 - lerp(line, edge, f)
    }
  }
  drop(throat)
  const pit = vertex(0, .668, .139)
  wet(pit, 1)
  shade(pit, 0)
  hinge.set(pit, .4)
  gum.forEach((v, i) => {
    const w = gum[(i + 1) % gum.length]
    const a = (P[3 * v] - 0) * (P[3 * w + 1] - .668) - (P[3 * w] - 0) * (P[3 * v + 1] - .668)
    a > 0 ? tris.push(pit, v, w) : tris.push(pit, w, v)
  })
  for (const v of inside(lips[1], 588)) {
    wet(v, 1)
    hinge.set(v, ramp(.668 - P[3 * v + 1], -.004, .006))
  }

  // Ease the jaw through the cheeks on the mesh itself. A blend by height
  // alone drags the upper lip along with the lower one.
  const loose: number[] = []
  const ease = new Float32Array(count)
  for (const v of members) {
    const y = P[3 * v + 1], z = P[3 * v + 2], set = hinge.get(v)
    ease[v] = set ?? ramp(y, .602, .632) * (1 - ramp(y, .660, .682))
    if (set == null && y > .648 && y < .694 && z > .1 && !throat.has(v)) loose.push(v)
  }
  relax(loose, loose.map(v => sides(v).filter(w => !throat.has(w))), ease, 1, 14, () => 1.55)
  for (const v of members) if (ease[v] && P[3 * v + 2] > .1 && !throat.has(v))
    jaw(v, min(1, max(0, ease[v])) * ramp(P[3 * v + 2], .1, .152))

  // Upper and lower teeth, set back from the lips on one shallow arch.
  for (const up of [true, false]) {
    const rows: number[][] = []
    for (const [y, back] of up ? [[.6795, .0009], [.6722, 0], [.6664, .0004]] : [[.6618, .0004], [.6545, .0012]]) {
      rows.push(Array.from({ length: 11 }, (_, i) => {
        const x = .0235 * (i / 5 - 1), corner = (x / .0235) ** 2
        const v = vertex(x, y + (up ? .0012 : -.0007) * corner, (up ? .1642 : .1618) - 18.5 * x * x - back)
        kind(v, TOOTH)
        jaw(v, up ? 0 : 1)
        chart.set([x / .0235, up ? (.6795 - y) / .0131 : (y - .6545) / .0073], 2 * v)
        return v
      }))
    }
    for (let j = 1; j < rows.length; j++) for (let i = 1; i < 11; i++) {
      const a = rows[j - 1][i - 1], b = rows[j - 1][i], c = rows[j][i - 1], d = rows[j][i]
      tris.push(a, c, b, b, c, d)
    }
  }

  // Lids and eyes.
  const margin = (a: number) => {
    const t = a <= PI ? a / PI : (TAU - a) / PI
    const x = mm * (.5 * (fissure.from + fissure.to) + .5 * (fissure.to - fissure.from) * cos(a))
    return [x, mm * spline(a <= PI ? upperLid : lowerLid, t)]
  }
  const cols = 44
  // Height of the lid margins above and below a point on the eye, in mm.
  const lidAt = (table: readonly number[], x: number) =>
    spline(table, Math.acos(min(1, max(-1, (2 * x / mm - fissure.from - fissure.to) / (fissure.to - fissure.from)))) / PI)
  const between = (v: number, x: number, y: number) => {
    // Angles run from the outer corner, where the tables start.
    chart.set([lidAt(upperLid, x) - y / mm, y / mm - lidAt(lowerLid, x)], 2 * v)
  }
  for (const { side, rings, pocket } of eyes) {
    const outer = rings[10]
    // Fill the hollow below the lower lid that the mask used to cover.
    const bearing = (v: number) => atan2((P[3 * v + 1] - .7385) / .0145, (abs(P[3 * v]) - .0302) / .021)
    for (const [ring, rise] of [[outer, .0020], [rings[11], .0007]] as const)
      for (const v of ring) position[3 * v + 2] += rise * ramp(-sin(bearing(v)), .12, .92)
    drop(new Set([...inside(outer, pocket)]))
    // Start at the outer corner and run over the top of the eye.
    let first = 0
    const angles = outer.map(v => (bearing(v) + TAU) % TAU)
    angles.forEach((a, i) => { if (a < angles[first]) first = i })
    const step = (angles[(first + 1) % 28] - angles[first] + TAU) % TAU < PI ? 1 : -1
    const rim = outer.map((_, i) => outer[(first + step * i + 28) % 28])
    const turn = rim.map(v => (bearing(v) + TAU) % TAU)
    const edgeAt = (a: number) => {
      let i = turn.findIndex(t => t > a)
      if (i < 0) i = rim.length
      const lo = turn[(i + 27) % 28] - (i ? 0 : TAU), hi = turn[i % 28] + (i === 28 ? TAU : 0)
      const f = (a - lo) / (hi - lo), p = rim[(i + 27) % 28], q = rim[i % 28]
      return [0, 1, 2].map(k => lerp(position[3 * p + k], position[3 * q + k], f))
    }
    const turns = Array.from({ length: cols }, (_, c) => (c + .5) * TAU / cols)
    const rows: number[][] = Array.from({ length: 6 }, () => [])
    const plate = (s: number) => mm * lerp(.65, lerp(1.35, 1.55, ramp(s, -.25, .55)), sqrt(abs(s)))
    const closing = turns.map(a => {
      // Both lids meet a little above the resting lower lid and overlap by
      // a hair. Each margin turns at its own distance from the axis.
      const [x, y] = margin(a), s = sin(a), below = s < 0
      const seam = margin(below ? a : TAU - a)[1] + (below ? .0003 + .0008 * s * s : -.0002)
      const dy = y - globe.y, dz = eyeSurface(x, y) + plate(s) - globe.z
      return atan2(dy, dz) - Math.asin((seam - globe.y) / hypot(dy, dz))
    })
    turns.forEach((a, c) => {
      const [x, y] = margin(a), [x1, y1] = margin((a + .02) % TAU), [x0, y0] = margin((a - .02 + TAU) % TAU)
      const length = hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / length, ny = -(x1 - x0) / length
      const s = sin(a), arc = sqrt(abs(s)), up = ramp(s, -.25, .55)
      const [bx, by, bz] = edgeAt(a)
      const far = hypot(bx * side - x, by - y)
      const thick = plate(s)
      const zm = eyeSurface(x, y) + thick
      const f = up < 1 ? 1 - up : 0
      const reach = [0, lerp(.045, .17, f), lerp(.18, .34, f), lerp(.31, .51, f), lerp(.42, .67, f), lerp(.67, .83, f)]
      for (let k = 0; k < 6; k++) {
        // Leave the margin square to it, then bend towards the brow.
        const t = reach[k], bow = .8 * t * (1 - t)
        const px = lerp(x, bx * side, t) + bow * (nx * far - bx * side + x)
        const py = lerp(y, by, t) + bow * (ny * far - by + y)
        const flat = lerp(zm, bz, t)
        const shell = eyeSurface(px, py) + thick
        // Upper lid: a plate over the eye, a crease and the soft fold
        // under the brow. Lower lid: a single shallow roll.
        const high = [0, 0, lerp(flat, shell - .0001, .9), lerp(flat, shell - .0006, .85), flat - .0014, flat - .0005][k]
        const low = flat + mm * [0, 0, .8, 1, .85, .45][k]
        const z = k === 0 ? eyeSurface(x, y) - .00035 : k === 1 ? zm :
          lerp(flat, lerp(low, high, up), ramp(abs(s), 0, .7))
        const v = vertex(side * px, py, z)
        kind(v, SKIN)
        const share = up * [1, 1, 1, .72, .42, .16][k] + (1 - up) * [1, 1, .8, .5, .26, .1][k]
        lid(v, closing[c] * share)
        trait[4 * v + 3] = Math.round(32767 * share * up)
        // The colour map shows an open eye. Take the lid from the clear
        // skin above its painted lashes, which now have hairs of their own.
        if (up > 0) chart[2 * v + 1] = -.021 * up * arc * [.75, .85, 1, .8, .35, .06][k]
        if (k === 0) wet(v, 1)
        if (k === 1 && up < .5) wet(v, .3)
        rows[k].push(v)
      }
    })
    for (let k = 1; k < 6; k++) for (let c = 0; c < cols; c++) {
      const d = (c + 1) % cols, p = rows[k - 1][c], q = rows[k - 1][d], r = rows[k][c], s = rows[k][d]
      side > 0 ? tris.push(p, r, q, q, r, s) : tris.push(p, q, r, q, s, r)
    }
    stitch(rows[5], turns, rim, turn, side < 0)

    // The eye itself only needs to extend a little way under the lids.
    const spokes = 18, disc: number[][] = []
    const middle = vertex(side * .0302, .7382, eyeSurface(.0302, .7382))
    kind(middle, EYE)
    between(middle, .0302, .7382)
    for (const scale of [.36, .68, .95, 1.22]) disc.push(Array.from({ length: spokes }, (_, i) => {
      const a = i * TAU / spokes
      const x = .0302 + .0143 * scale * cos(a), y = .7382 + .0074 * scale * sin(a)
      const v = vertex(side * x, y, eyeSurface(x, y))
      kind(v, EYE)
      between(v, x, y)
      return v
    }))
    for (let i = 0; i < spokes; i++) {
      const j = (i + 1) % spokes
      side > 0 ? tris.push(middle, disc[0][i], disc[0][j]) : tris.push(middle, disc[0][j], disc[0][i])
      for (let k = 1; k < disc.length; k++) {
        const p = disc[k - 1][i], q = disc[k - 1][j], r = disc[k][i], s = disc[k][j]
        side > 0 ? tris.push(p, r, q, q, r, s) : tris.push(p, q, r, q, s, r)
      }
    }

    // Upper lashes. A curved sheet carries the hairs, drawn last so that
    // they blend over the eye and the cheek within the same draw call.
    const hairs: number[][] = [], across = 16
    let along = 0, lastX = 0, lastY = 0
    for (let i = 0; i <= across; i++) {
      const a = lerp(.02, PI - .55, i / across), [x, y] = margin(a)
      if (i) along += hypot(x - lastX, y - lastY)
      ;[lastX, lastY] = [x, y]
      const grow = lerp(.62, 1, ramp(i / across, 0, .3)) * lerp(1, .55, ramp(i / across, .55, 1))
      const fan = lerp(.62, -.3, i / across)
      const root = eyeSurface(x, y) + .0014
      const c = min(cols - 1, max(0, Math.round(a * cols / TAU - .5)))
      hairs.push([[0, -.25, 0], [2.8, .4, .22], [5.4, 1.9, .52], [7.2, 4.8, .92]].map(([out, rise, spread], k) => {
        const v = vertex(side * (x + mm * grow * spread * fan * 3.4), y + .0002 + mm * grow * rise, root + mm * grow * out)
        kind(v, LASH)
        lid(v, closing[c])
        trait[4 * v + 3] = Math.round(32767 * k / 3)
        chart.set([1000 * along, k / 3], 2 * v)
        return v
      }))
    }
    for (let i = 1; i <= across; i++) for (let k = 1; k < 4; k++) {
      const p = hairs[i - 1][k - 1], q = hairs[i][k - 1], r = hairs[i - 1][k], s = hairs[i][k]
      // Seen from above and from below.
      late.push(p, r, q, q, r, s, p, q, r, q, s, r)
    }
  }

  // Three millimetres of foam bridge the folds of the ear.
  const ears: number[] = [], beside: number[][] = [], hold: number[] = []
  for (const v of members) {
    const x = abs(P[3 * v]), y = P[3 * v + 1], z = P[3 * v + 2]
    if (x < .046 || y < .655 || y > .787 || z < -.008 || z > .095) continue
    const free = ramp(x, .046, .06) * ramp(y, .655, .68) * (1 - ramp(y, .765, .787)) *
      ramp(z, -.008, .014) * (1 - ramp(z, .078, .095))
    const near = free > .02 ? sides(v) : []
    if (!near.length) continue
    ears.push(v)
    beside.push(near)
    hold.push(.85 * free)
  }
  // Spread the folds out, then lay them on the round of the hood.
  const width = ears.map(v => position[3 * v])
  relax(ears, beside, position, 3, 16, i => 1.6 * hold[i])
  for (let i = 0; i < ears.length; i++) {
    const o = 3 * ears[i], x = width[i]
    position[o] = lerp(x, sign(x) * temple(position[o + 1], position[o + 2]), min(1, 1.18 * hold[i]))
  }
  for (let i = 0; i < ears.length; i++) shade(ears[i], lerp(detail[4 * ears[i]] / 255, .94, hold[i]))

  // Hood. Skin and neoprene used to be one surface with a painted border.
  // Split the triangles along the opening, seat the skin at the level of
  // the body and lift the foam over it with a rolled edge.
  for (const q of quads) if (q) tris.push(q[0], q[1], q[2], q[0], q[2], q[3])
  const brim = (x: number, y: number) => hypot(x / opening.x, (y - opening.at) / opening.y) - 1
  const front = (v: number) => position[3 * v + 2] > .1
  const level = (v: number) => {
    const y = position[3 * v + 1], z = position[3 * v + 2]
    return foam * (1 - ramp(z, .09, .15) * ramp(y, .59, .64))
  }
  const normal = new Float32Array(3 * count)
  for (let i = 0; i < tris.length; i += 3) {
    const a = 3 * tris[i], b = 3 * tris[i + 1], c = 3 * tris[i + 2]
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2]
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    normal[a] += nx, normal[a + 1] += ny, normal[a + 2] += nz
    normal[b] += nx, normal[b + 1] += ny, normal[b + 2] += nz
    normal[c] += nx, normal[c + 1] += ny, normal[c + 2] += nz
  }
  const facing = (v: number) => {
    const x = normal[3 * v], y = normal[3 * v + 1], z = normal[3 * v + 2], l = sqrt(x * x + y * y + z * z) || 1
    return [x / l, y / l, z / l]
  }
  // Skin is -1, cloth is 1 and the line between them 0.
  const unknown = 2, state = new Int8Array(room).fill(unknown), ring: number[] = []
  const place = (v: number) => {
    let s = state[v]
    if (s !== unknown) return s
    const x = position[3 * v], y = position[3 * v + 1]
    if (trait[4 * v + 2]) s = -1
    else if (!front(v) || y < .6) s = 1
    else {
      const d = brim(x, y)
      // A vertex close to the line moves onto it instead of leaving slivers.
      if (abs(d) < .017) {
        s = 0
        ring.push(v)
        const k = 1 / (1 + d)
        position[3 * v] = x * k
        position[3 * v + 1] = opening.at + (y - opening.at) * k
      } else s = sign(d)
    }
    return state[v] = s
  }
  const cuts = new Map<number, number>()
  const cut = (a: number, b: number) => {
    const key = min(a, b) * 65536 + max(a, b)
    let v = cuts.get(key)
    if (v != null) return v
    let lo = 0, hi = 1
    const at = (t: number, k: number) => lerp(position[3 * a + k], position[3 * b + k], t)
    const from = brim(at(0, 0), at(0, 1))
    for (let i = 0; i < 14; i++) {
      const t = .5 * (lo + hi)
      brim(at(t, 0), at(t, 1)) * from > 0 ? lo = t : hi = t
    }
    v = vertex(at(lo, 0), at(lo, 1), at(lo, 2), lo < .5 ? a : b)
    jaw(v, lerp(trait[4 * a + 1], trait[4 * b + 1], lo) / 32767)
    shade(v, lerp(detail[4 * a], detail[4 * b], lo) / 255)
    const n = facing(a), m = facing(b)
    grown.set(v, n.map((q, k) => lerp(q, m[k], lo)))
    state[v] = 0
    ring.push(v)
    cuts.set(key, v)
    return v
  }
  const grown = new Map<number, number[]>()
  const skin: number[] = [], cloth: number[] = []
  const fixed = tris.length
  for (let i = 0; i < fixed; i += 3) {
    const a = tris[i], b = tris[i + 1], c = tris[i + 2]
    if (!front(a) && !front(b) && !front(c)) {
      cloth.push(a, b, c)
      if (state[a] === unknown) state[a] = 1
      if (state[b] === unknown) state[b] = 1
      if (state[c] === unknown) state[c] = 1
      continue
    }
    const s = [place(a), place(b), place(c)]
    if (s[0] >= 0 && s[1] >= 0 && s[2] >= 0) { cloth.push(a, b, c); continue }
    if (s[0] <= 0 && s[1] <= 0 && s[2] <= 0) { skin.push(a, b, c); continue }
    // Rotate the vertex that is alone on its side to the front.
    const lone = s.findIndex((v, k) => v !== 0 && s.every((w, j) => j === k || w !== v))
    const t = [0, 1, 2].map(k => [a, b, c][(lone + k) % 3])
    const [, sb, sc] = [0, 1, 2].map(k => s[(lone + k) % 3]), own = s[lone] < 0 ? skin : cloth
    const other = own === skin ? cloth : skin
    const p = sb ? cut(t[0], t[1]) : t[1], q = sc ? cut(t[0], t[2]) : t[2]
    own.push(t[0], p, q)
    if (sb && sc) other.push(p, t[1], t[2], p, t[2], q)
    else if (sb) other.push(p, t[1], q)
    else other.push(q, p, t[2])
  }
  // The cut follows the facets of the mesh. Ease it into one sweep.
  const round = new Map(ring.map(v => [v, atan2(position[3 * v], position[3 * v + 1] - opening.at)]))
  ring.sort((a, b) => round.get(a)! - round.get(b)!)
  const depth = ring.map(v => position[3 * v + 2]), tilt = ring.map(v => grown.get(v) ?? facing(v))
  const gap = ring.map((v, i) => {
    const w = ring[(i + 1) % ring.length]
    return hypot(position[3 * w] - position[3 * v], position[3 * w + 1] - position[3 * v + 1])
  })
  for (let pass = 0; pass < 10; pass++) for (let i = 0; i < ring.length; i++) {
    const a = (i + ring.length - 1) % ring.length, b = (i + 1) % ring.length
    const f = gap[a] / (gap[a] + gap[i])
    depth[i] = lerp(depth[i], lerp(depth[a], depth[b], f), .55)
    for (let k = 0; k < 3; k++) tilt[i][k] = lerp(tilt[i][k], lerp(tilt[a][k], tilt[b][k], f), .55)
  }
  ring.forEach((v, i) => {
    position[3 * v + 2] = depth[i]
    const l = hypot(...tilt[i])
    grown.set(v, tilt[i].map(q => q / l))
  })
  // Seat each side on its own surface, using the shared normals.
  const seen = new Uint8Array(count)
  const lift = (v: number) => {
    if (seen[v]) return
    seen[v] = 1
    const s = state[v]
    if (!s || trait[4 * v + 2]) return
    // The foam stands proud of the mesh at the opening only. Away from
    // it the hood keeps the surface that the torch and straps sit on.
    const by = s < 0 ? -level(v) :
      (foam - level(v)) * (1 - ramp(brim(position[3 * v], position[3 * v + 1]), .12, .6))
    if (!by || !front(v) && s > 0 && by < 1e-6) return
    const n = facing(v)
    for (let k = 0; k < 3; k++) position[3 * v + k] += by * n[k]
  }
  for (const v of skin) lift(v)
  for (const v of cloth) lift(v)
  for (const v of skin) if (!trait[4 * v + 2]) kind(v, SKIN)
  // The roll: over the top of the foam, round its edge and down to the skin.
  const lipRows = new Map<number, number[]>()
  const edge = (v: number) => {
    let row = lipRows.get(v)
    if (row) return row
    const n = grown.get(v) ?? facing(v), base = level(v)
    const p = position.slice(3 * v, 3 * v + 3)
    let e = [p[0] / opening.x ** 2, (p[1] - opening.at) / opening.y ** 2, 0]
    const d = e[0] * n[0] + e[1] * n[1]
    e = e.map((q, k) => q - d * n[k])
    const l = hypot(...e)
    e = e.map(q => q / l)
    row = [[.0012, foam, 1], [0, .0021, .8], [.0002, -.0005, .3]].map(([out, up, light]) => {
      const w = vertex(p[0] + e[0] * out + n[0] * (up - base), p[1] + e[1] * out + n[1] * (up - base),
        p[2] + e[2] * out + n[2] * (up - base), v)
      kind(w, CLOTH)
      shade(w, light)
      return w
    })
    for (let k = 0; k < 3; k++) position[3 * v + k] -= base * n[k]
    lipRows.set(v, row)
    return row
  }
  const roll: number[] = []
  const seam = new Set<number>()
  for (let i = 0; i < skin.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = skin[i + k], b = skin[i + (k + 1) % 3]
    if (!state[a] && !state[b]) seam.add(b * 65536 + a)
  }
  for (let i = 0; i < cloth.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = cloth[i + k], b = cloth[i + (k + 1) % 3]
      if (state[a] || state[b] || !seam.has(a * 65536 + b)) continue
      const p = edge(a), q = edge(b)
      for (let j = 1; j < 3; j++) roll.push(p[j - 1], p[j], q[j - 1], q[j - 1], p[j], q[j])
    }
  }
  for (let i = 0; i < cloth.length; i++) if (!state[cloth[i]]) cloth[i] = edge(cloth[i])[0]

  // The scan left edges of up to 35 mm where there was hair. Halve those
  // along the curve between their normals to round the outline of the hood.
  const halves = new Map<number, number>()
  const halve = (a: number, b: number) => {
    if (state[a] !== 1 || state[b] !== 1 || position[3 * a + 1] < .66 || position[3 * b + 1] < .66) return 0
    if (weights[4 * a] < 255 || weights[4 * b] < 255 || joints[4 * a] !== joints[4 * b]) return 0
    const x = position[3 * b] - position[3 * a], y = position[3 * b + 1] - position[3 * a + 1], z = position[3 * b + 2] - position[3 * a + 2]
    if (x * x + y * y + z * z < .012 ** 2) return 0
    const key = min(a, b) * 65536 + max(a, b), known = halves.get(key)
    if (known != null) return known
    const n = facing(a), m = facing(b)
    const f = -.125 * (x * n[0] + y * n[1] + z * n[2]), g = .125 * (x * m[0] + y * m[1] + z * m[2])
    const off = n.map((q, k) => f * q + g * m[k])
    let v = 0
    if (f + g > .00046) {
      v = vertex(position[3 * a] + .5 * x + off[0], position[3 * a + 1] + .5 * y + off[1], position[3 * a + 2] + .5 * z + off[2], a)
      shade(v, (detail[4 * a] + detail[4 * b]) / 510)
    }
    halves.set(key, v)
    return v
  }
  const hood: number[] = []
  for (let i = 0; i < cloth.length; i += 3) {
    let [a, b, c] = [cloth[i], cloth[i + 1], cloth[i + 2]]
    let ab = halve(a, b), bc = halve(b, c), ca = halve(c, a)
    if (ab && bc && ca) {
      hood.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
      continue
    }
    // Turn the triangle until its first edge is split and its last is not.
    for (let k = 0; k < 2 && (!ab || ca); k++) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab]
    if (!ab) hood.push(a, b, c)
    else if (bc) hood.push(a, ab, c, ab, b, bc, ab, bc, c)
    else hood.push(a, ab, c, ab, b, c)
  }

  // Keep the original order of the rest of the body.
  const start = 6 * rest.length
  const all = new Uint16Array(start + hood.length + roll.length + skin.length + late.length)
  let end = 0
  for (const from of [0, half]) for (const i of rest) for (let k = 0; k < 3; k++) all[end++] = index[3 * (i + from) + k]
  for (const list of [hood, roll, skin, late]) {
    all.set(list, end)
    end += list.length
  }
  body.position = position.slice(0, 3 * count)
  body.joints = joints.slice(0, 4 * count)
  body.weights = weights.slice(0, 4 * count)
  body.detail = detail.slice(0, 4 * count)
  body.trait = trait.slice(0, 4 * count)
  body.chart = chart.slice(0, 2 * count)
  body.index = all
  relight(body, start)
  return castSafety(body, start)
}

// The safety diver has features of their own: a wide jaw, a square chin and
// full lips. The shift is kept in the channels that correct the shoulders,
// which are empty above the neck, so both divers share every buffer.
export const throatLine = .6135
function castSafety({ position: P, index, trait }: HeadStreams, start: number) {
  const moved = P.slice(), lump = (a: number, b: number) => exp(-a * a - b * b)
  const top = .73, solid = 32767 * (SKIN + .5) / kinds
  for (let i = 0; i < P.length; i += 3) {
    const y = P[i + 1], z = P[i + 2]
    if (y < throatLine || y > top || z < 0 || trait![4 * i / 3 + 2] > solid) continue
    const x = abs(P[i]), front = ramp(z, .08, .125)
    const fade = ramp(y, throatLine, .634) * (1 - ramp(y, .70, top))
    const jaw = lump((x - .058) / .019, (y - .657) / .024) * ramp(z, 0, .05)
    const chin = lump((x - .015) / .013, (y - .636) / .013) * front, tip = lump(x / .014, (y - .634) / .012) * front
    const cheek = lump((x - .041) / .013, (y - .690) / .013) * front
    const lips = lump(x / .021, (y - .6665) / .0115) * ramp(z, .135, .15)
    moved[i] += sign(P[i]) * fade * (.0044 * jaw + .0026 * chin + .0010 * cheek)
    moved[i + 1] += fade * (-.0016 * tip + lips * min(.0012, max(-.0014, .16 * (y - .6680))))
    moved[i + 2] += fade * (.0011 * jaw + .0010 * chin + .0014 * cheek + .0016 * lips)
  }
  // The change of the smooth normals goes with it.
  const normals = (at: Float32Array) => {
    const sum = new Float32Array(at.length)
    for (let i = start; i < index.length; i += 3) {
      const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2]
      if (P[a + 1] < .6 || P[a + 1] > top + .02 || P[a + 2] < -.02) continue
      const ux = at[b] - at[a], uy = at[b + 1] - at[a + 1], uz = at[b + 2] - at[a + 2]
      const vx = at[c] - at[a], vy = at[c + 1] - at[a + 1], vz = at[c + 2] - at[a + 2]
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      sum[a] += nx, sum[a + 1] += ny, sum[a + 2] += nz
      sum[b] += nx, sum[b + 1] += ny, sum[b + 2] += nz
      sum[c] += nx, sum[c + 1] += ny, sum[c + 2] += nz
    }
    return sum
  }
  const from = normals(P), turn = normals(moved)
  for (let i = 0; i < P.length; i += 3) {
    const l = 1 / (hypot(from[i], from[i + 1], from[i + 2]) || 1), m = 1 / (hypot(turn[i], turn[i + 1], turn[i + 2]) || 1)
    const still = P[i + 1] < throatLine || P[i + 1] > top
    for (let k = i; k < i + 3; k++) {
      moved[k] -= P[k]
      turn[k] = still ? 0 : turn[k] * m - from[k] * l
    }
  }
  return { shift: moved, turn }
}

// Record how high the face rises around every vertex in eight directions.
// The shader compares this with the sun to cast soft shadows from the
// brow, the nose, the lips and the hood, whichever way the head turns.
const cell = .00125, across = 142, down = 180, west = -.0888, south = .588
function relight(body: HeadStreams, start: number) {
  const { position: P, index, trait, detail } = body
  const count = P.length / 3
  const field = new Float32Array(across * down), normal = new Float32Array(3 * count)
  for (let i = start; i < index.length; i += 3) {
    const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2]
    const az = P[a + 2], bz = P[b + 2], cz = P[c + 2]
    if (P[a + 1] < south || az < .05 || bz < .05 || cz < .05) continue
    // Lashes and teeth cast nothing.
    if (trait![4 * index[i] + 2] > 32767 * (EYE + .5) / kinds) continue
    const ax = (P[a] - west) / cell, bx = (P[b] - west) / cell, cx = (P[c] - west) / cell
    const ay = (P[a + 1] - south) / cell, by = (P[b + 1] - south) / cell, cy = (P[c + 1] - south) / cell
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    const nx = ((by - ay) * (cz - az) - (bz - az) * (cy - ay)) / cell
    const ny = ((bz - az) * (cx - ax) - (bx - ax) * (cz - az)) / cell
    normal[a] += nx, normal[a + 1] += ny, normal[a + 2] += area
    normal[b] += nx, normal[b + 1] += ny, normal[b + 2] += area
    normal[c] += nx, normal[c + 1] += ny, normal[c + 2] += area
    if (abs(area) < 1e-7) continue
    const x0 = max(0, Math.ceil(min(ax, bx, cx))), x1 = min(across - 1, max(ax, bx, cx))
    const y0 = max(0, Math.ceil(min(ay, by, cy))), y1 = min(down - 1, max(ay, by, cy))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area
      const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue
      const z = u * az + v * bz + (1 - u - v) * cz, k = y * across + x
      if (z > field[k]) field[k] = z
    }
  }
  const steps = Float32Array.of(.0014, .0024, .0038, .0058, .0088, .013, .019, .028, .042)
  const horizons = [new Uint8Array(4 * count), new Uint8Array(4 * count)]
  ;[body.horizonA, body.horizonB] = horizons
  const compass = Float32Array.from({ length: 16 }, (_, i) => (i % 2 ? sin : cos)((i >> 1) * PI / 4))
  const right = across - 1.001, top = down - 1.001
  // Light from a slice of the sky up to a given height, for a surface that
  // leans towards that slice by `flat` and faces the viewer by `nz`.
  const sky = (h: number, flat: number, nz: number) =>
    .5 * (flat * (h * sqrt(max(0, 1 - h * h)) + Math.asin(h)) + nz * h * h)
  for (let i = 0; i < count; i++) {
    const kind = trait![4 * i + 2]
    if (!kind) continue
    const u0 = (P[3 * i] - west) / cell, v0 = (P[3 * i + 1] - south) / cell, z = P[3 * i + 2]
    const nx = normal[3 * i], ny = normal[3 * i + 1], nz = normal[3 * i + 2]
    let seen = 0, whole = 0
    for (let k = 0; k < 8; k++) {
      const c = compass[2 * k], s = compass[2 * k + 1]
      let slope = -4
      for (let j = 0; j < 9; j++) {
        const d = steps[j], far = d / cell
        let u = u0 + c * far, v = v0 + s * far
        u = u < 0 ? 0 : u > right ? right : u
        v = v < 0 ? 0 : v > top ? top : v
        const a = u | 0, b = v | 0, f = u - a, g = v - b, o = b * across + a
        const height = (field[o] * (1 - f) + field[o + 1] * f) * (1 - g) + (field[o + across] * (1 - f) + field[o + across + 1] * f) * g
        const t = (height - z) / d
        if (t > slope) slope = t
      }
      const rise = slope / sqrt(1 + slope * slope)
      horizons[k >> 2][4 * i + (k & 3)] = Math.round(127.5 * (rise + 1))
      // Leave out whatever lies behind the surface itself.
      const flat = nx * c + ny * s, limit = flat / (sqrt(flat * flat + nz * nz) || 1)
      const low = nz > 0 ? -limit : -1, high = nz > 0 ? 1 : limit
      const full = sky(high, flat, nz)
      whole += full - sky(low, flat, nz)
      if (rise < high) seen += full - sky(max(low, rise), flat, nz)
    }
    if (kind < 32767 * (EYE + .5) / kinds) detail[4 * i] = min(detail[4 * i], Math.round(255 * seen / whole))
  }
}
