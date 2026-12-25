import * as T from 'three'
import { randGen } from './ocean.ts'

// Fine relief for the kelp and the reef under it, drawn once into two small
// tiling textures. One filtered lookup replaces a stack of noise functions
// in every pixel, and the detail settles instead of shimmering far away.
const n = 256

// Smooth noise on `cols` by `rows` knots that repeats across the texture.
function lattice(random: () => number, cols: number, rows: number) {
  return { knots: Float32Array.from({ length: cols * rows }, random), cols, rows }
}
type Lattice = ReturnType<typeof lattice>
const ease = (f: number) => f * f * (3 - 2 * f)
// Add the noise at every texel, one row of blended knots at a time.
function plane({ knots, cols, rows }: Lattice, gain: number, into = new Float32Array(n * n)) {
  const line = new Float32Array(cols + 1)
  const from = Uint8Array.from({ length: n }, (_, i) => i * cols / n)
  const part = Float32Array.from({ length: n }, (_, i) => ease(i * cols / n % 1))
  for (let j = 0; j < n; j++) {
    const row = Math.floor(j * rows / n), v = ease(j * rows / n % 1)
    const above = row * cols, below = (row + 1) % rows * cols
    for (let c = 0; c <= cols; c++) {
      const k = c % cols
      line[c] = gain * (knots[above + k] + (knots[below + k] - knots[above + k]) * v)
    }
    for (let i = 0; i < n; i++) into[j * n + i] += line[from[i]] + (line[from[i] + 1] - line[from[i]]) * part[i]
  }
  return into
}
// Rounded ridges along the middle level of the noise at one point. Writes
// the height and the two slopes, per metre of the blade, into `crest`.
const crest = [0, 0, 0]
function ridge({ knots, cols, rows }: Lattice, x: number, y: number) {
  x *= cols; y *= rows
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j
  const left = (i % cols + cols) % cols, right = (left + 1) % cols
  const above = (j % rows + rows) % rows * cols, below = (above + cols) % (rows * cols)
  const a = knots[above + left], b = knots[above + right] - a, c = knots[below + left] - a
  const d = knots[below + right] - a - b - c
  const u = ease(fx), v = ease(fy)
  const h = 2 * (a + b * u + c * v + d * u * v) - 1
  // Round the crest to avoid a hard crease along each ridge.
  const r = Math.sqrt(h * h + .012), slope = -12 * h / r
  crest[0] = 1 - r
  crest[1] = slope * fx * (1 - fx) * (b + d * v) * cols / tissueSpan[0]
  crest[2] = slope * fy * (1 - fy) * (c + d * u) * rows / tissueSpan[1]
}
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(255 * v)))
function upload(data: Uint8Array) {
  const map = new T.DataTexture(data, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Metres of a blade covered by the texture, along the midrib and across it.
export const tissueSpan = [.8, .19] as const
// Slopes stored by the full range of the first two channels.
export const tissueSlope = [110, 420] as const
let tissue: Uint8Array | undefined
// Rugae run along a blade, meander and meet. The tissue between them
// puckers on a broader scale.
//   RG slope along and across, B height, A worn and darker patches
export function tissueMap() {
  tissue ??= (() => {
    const random = randGen(9127)
    const warp = plane(lattice(random, 10, 7), 1), fine = lattice(random, 12, 16), broad = lattice(random, 7, 6)
    const worn = plane(lattice(random, 6, 4), .72)
    plane(lattice(random, 17, 11), .28, worn)
    const data = new Uint8Array(4 * n * n)
    for (let k = 0; k < n * n; k++) {
      const x = k % n / n, y = Math.floor(k / n) / n
      ridge(fine, x + .06 * warp[k], y + .11 * warp[k])
      const [height, along, across] = crest
      ridge(broad, x, y)
      data[4 * k] = byte(.5 + (along + 1.9 * crest[1]) / tissueSlope[0])
      data[4 * k + 1] = byte(.5 + (across + 1.9 * crest[2]) / tissueSlope[1])
      data[4 * k + 2] = byte((height + .55 * crest[0]) / 1.55)
      data[4 * k + 3] = byte(worn[k])
    }
    return data
  })()
  return upload(tissue)
}

let cover: Uint8Array | undefined
// Where life has settled on the rock.
//   R short turf, G coralline crust, B tufts and grit, A kind of weed
export function coverMap() {
  cover ??= (() => {
    const random = randGen(6143)
    const layer = (octaves: number[]) => {
      const total = octaves.reduce((sum, _, k) => sum + .58 ** k, 0), sum = new Float32Array(n * n)
      octaves.forEach((c, k) => plane(lattice(random, c, c), .58 ** k / total, sum))
      return sum
    }
    // Spread the narrow range of the sums over the whole byte.
    const fields: [Float32Array, number][] = [
      [layer([4, 11, 31, 64]), 1.5], [layer([7, 17, 43]), 1.5], [layer([37, 83]), 1.35], [layer([3, 5]), 1.4],
    ]
    const data = new Uint8Array(4 * n * n)
    fields.forEach(([field, gain], channel) => {
      for (let k = 0; k < n * n; k++) data[4 * k + channel] = byte(.5 + gain * (field[k] - .5))
    })
    return data
  })()
  return upload(cover)
}
