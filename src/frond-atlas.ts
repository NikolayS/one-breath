import * as T from 'three'
import { randGen } from './ocean.ts'

const { PI, sin, cos, pow, hypot, min, max, floor } = Math

// Half-width of a mature blade along its length. It is rounded where it
// meets the gas bladder, broadest in the first third and drawn out to a
// point. The kelp shader cuts the same outline around every near blade.
export const outline = (a: number) => pow(max(0, sin(PI * pow(a, .6))), .8) * (1 - .3 * a * a)

// Metres of a frond shown by the full height of the texture.
export const frondSpan = 5.6
// The tallest leaves end inside this share of the half-width of a picture.
export const frondReach = .86

// Draw whole clusters of blades into one small texture. Plants too far
// away to resolve a leaf then cost one folded strip. The left half
// holds two tall fronds that repeat along the stipe. The right half holds a
// patch of the floating canopy and, above it, four bushes of low algae.
//   R light on the blade, G thickness, B stipe and floats, A coverage
const drawn: Record<number, Uint8Array> = {}
export function frondAtlas(low: boolean) {
  const n = low ? 256 : 512
  const map = new T.DataTexture(drawn[n] ??= draw(n), n, n)
  map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
function draw(n: number) {
  const metre = n / frondSpan
  const data = new Uint8Array(n * n * 4)
  // The colour under the gaps still reaches the smaller mip levels.
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 148
    data[i + 1] = 120
  }
  const random = randGen(77031)
  // Keep the filter footprint of one picture away from the next.
  let left = 0, right = 0, top = 0, bottom = 0, wraps = false
  function frame(a: number, b: number, c: number, d: number, repeat: boolean) {
    left = a; right = b; top = c; bottom = d; wraps = repeat
  }
  // One touch of a pen that moves along `way`, at `k` pixels beside its path.
  // Measure the edge from the middle of the pixel. A slanted leaf would
  // otherwise have stairs that show when the picture is enlarged.
  function pen(x: number, y: number, way: number, k: number, half: number, light: number, thick: number, float: number) {
    const across = -sin(way), down = cos(way)
    x += across * k
    y += down * k
    dab(x, y, half + .5 - Math.abs(k + (floor(x) + .5 - x) * across + (floor(y) + .5 - y) * down), light, thick, float)
  }
  function dab(x: number, y: number, cover: number, light: number, thick: number, float: number) {
    x = floor(x)
    y = floor(y)
    if (cover <= 0 || x < left || x >= right || (!wraps && (y < top || y >= bottom))) return
    const i = 4 * ((y + n) % n * n + x)
    if (cover > .45) {
      data[i] = max(0, min(255, 255 * light))
      data[i + 1] = 255 * thick
      data[i + 2] = 255 * float
    }
    data[i + 3] = max(data[i + 3], 255 * min(1, cover))
  }
  function leaf(x: number, y: number, angle: number, length: number, width: number, bend: number, tone: number) {
    const phase = 6 * random(), ripple = .5 + .8 * random()
    const heading = (a: number) => angle + bend * pow(a, .8) + .16 * sin(a * 7 + phase) * a
    if (wraps) {
      // End the longest leaves of a frond inside the strip that shows it.
      const from = Math.abs(x + cos(angle) * .06 * metre - (left + right) / 2)
      let out = 0, far = 0
      for (let a = .05; a < 1; a += .1) far = max(far, Math.abs(out += cos(heading(a)) * length * metre * .1))
      length *= min(1, (n / 8 * .97 * frondReach - 1.5 - from) / far)
    }
    const steps = Math.ceil(length * metre / .9)
    // Keep a continuous stroke through the float and blade base even
    // on Low, where a real stipe is narrower than a texel.
    const nose = .06 * metre
    for (let r = 0; r < nose; r += .5) {
      const half = max(.6, .016 * metre * sin(PI * pow((r + .5) / nose, 1.4)) + .3)
      for (let k = -half - 1; k <= half + 1; k += .5)
        pen(x + cos(angle) * r, y + sin(angle) * r, angle, k, half, .9, .35, 1)
    }
    x += cos(angle) * nose
    y += sin(angle) * nose
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      const way = heading(a)
      // Narrower edge-on. Stop a taper below one pixel across so isolated
      // texels at the tip cannot become detached specks on a swim past.
      const half = max(a < .2 ? .6 : 0, .5 * width * metre * outline(a) * (.72 + .28 * sin(a * 5 * ripple + phase)))
      if (wraps && a > .6 && half < .5) break
      const fold = .22 * cos(way + 1.1) / max(1, half), base = tone * (.84 + .12 * sin(a * 23 + phase))
      const thickness = .45 + .3 * (1 - a) + .48 * (.7 - tone)
      for (let k = -half - 1; k <= half + 1; k += .6) {
        const vein = .24 * (1 - min(1, 5 * Math.abs(k) / max(1, half)))
        pen(x, y, way, k, half, base + tone * (fold * k - vein), thickness, 0)
      }
      x += cos(way) * length * metre / steps
      y += sin(way) * length * metre / steps
    }
  }
  for (let column = 0; column < 2; column++) {
    const middle = (column + .5) * n / 4
    frame(column * n / 4 + 2, (column + 1) * n / 4 - 2, 0, n, true)
    const stem = (y: number) => middle + .07 * metre * sin(y / n * 2 * PI) + .03 * metre * sin(y / n * 6 * PI + column)
    // The first picture is a mature plant, the second a younger one.
    const twist = (y: number, k: number) => stem(y) + (k ? (.04 + .07 * k) * metre * cos(y / n * 4 * PI + 2 * k + column) : 0)
    // Several strips already wind around each other in the water. Give
    // the older one a companion stipe and leave the younger one single.
    const stipes = 2 - column
    for (let y = 0; y < n; y++) for (let k = 0; k < stipes; k++) {
      const x = twist(y, k)
      dab(x, y, 1, .42, .9, 1)
      dab(x + 1, y, x % 1, .42, .9, 1)
    }
    const count = column ? 41 : 57
    for (let i = 0; i < count; i++) {
      // Make room between tufts, keeping the same spacing at the seam.
      const u = (i + .8 * random()) / count
      const y = n * (u + .021 * sin(8 * PI * u) + .019 * sin((4 + 2 * column) * PI * u))
      const side = i % 2 ? 1 : -1
      // Seen end on, some blades look short. Atlas rows run up the plant.
      const reach = (.36 + .64 * pow(random(), .6)) * .7
      const lift = random() < .34 ? .1 + .6 * random() : -.2 - .95 * random()
      leaf(twist(y, (i >> 1) % stipes), y, side > 0 ? lift : PI - lift, reach, .07 + .045 * random(), side * -(.35 + .9 * random()), .4 + .6 * random())
    }
  }
  {
    frame(n / 2 + 2, n - 2, 2, n / 2 - 2, false)
    const cx = .75 * n, cy = n / 4
    // Several fronds run through the mat with the drift. Their blades lie in
    // heaps with holes between them, thinning towards a broken edge.
    const strand = (run: number, lane: number) => (lane - 3) * .33 + .11 * sin(run * 3.2 + lane * 1.7)
    for (let lane = 0; lane < 7; lane++) for (let r = -1.24; r < 1.24; r += .4 / metre) {
      if (Math.abs(r) > 1.24 - .14 * Math.abs(lane - 3)) continue
      const y = strand(r, lane), way = Math.atan((strand(r + .01, lane) - y) * 100)
      for (let k = -1.2; k <= 1.2; k += .6) pen(cx + r * metre, cy + y * metre, way, k, .6, .5, .9, 1)
    }
    for (let i = 0; i < 330; i++) {
      const lane = i % 7, run = 2.5 * (random() - .5), y = strand(run, lane)
      if (hypot(y * 1.1, run) > .8 + .47 * random()) continue
      if (sin(run * 3.9 + y * 5.8) + sin(run * 2.1 - y * 4.5) > 1.1) continue
      const heading = (random() < .5 ? -1 : 1) * (.3 + .95 * random())
      leaf(cx + run * metre, cy + y * metre, heading, .32 + .44 * random(), .07 + .05 * random(), 1.2 * (random() - .5), .4 + .6 * random())
    }
  }
  // The bushes are drawn at their own scale, a quarter of the width each.
  const box = n / 4, unit = box / 128
  function stroke(x: number, y: number, angle: number, length: number, thick: number, bend: number, light: number, round = false) {
    const steps = Math.ceil(length * 1.4)
    for (let j = 0; j <= steps; j++) {
      const a = j / steps, half = thick * (round ? outline(a) : 1 - .6 * a)
      for (let k = -half - 1; k <= half + 1; k += .6)
        pen(x, y, angle, k, half, light * (.8 + .35 * a + (round ? .3 * k / max(1, thick) : 0)), .5, 0)
      x += cos(angle) * length / (steps + 1)
      y += sin(angle) * length / (steps + 1)
      angle += bend / steps
    }
    return [x, y, angle]
  }
  function branch(x: number, y: number, angle: number, length: number, level: number, spread: number) {
    const [ex, ey, way] = stroke(x, y, angle, length, (.35 + .28 * level) * unit, .5 * (random() - .5), .45 + .5 * random())
    if (level) for (let k = 0; k < (level > 2 ? 3 : 2) + (random() < .5 ? 1 : 0); k++)
      branch(ex, ey, way + spread * (random() - .5) * 2, length * (.62 + .25 * random()), level - 1, spread)
  }
  for (let kind = 0; kind < 4; kind++) {
    const left = n / 2 + kind % 2 * box, base = n / 2 + (kind >> 1) * box + 2
    frame(left + 2, left + box - 2, base, base + box - 4, false)
    const middle = left + box / 2
    if (kind === 0) for (let k = 0; k < 13; k++)
      branch(middle + (k - 6) * 2.6 * unit, base, PI / 2 - (k - 6) * .1, (24 + 8 * random()) * unit, 3, .54)
    else if (kind === 1) for (let k = 0; k < 30; k++) {
      // The outer straps droop. Keep their tips inside the picture.
      const lean = 1.9 * (random() - .5), out = (cos(lean) - cos(2.5 * lean)) / (1.5 * lean)
      stroke(middle + 20 * (random() - .5) * unit, base, PI / 2 + lean, min(62 + 55 * random(), 44 / Math.abs(out)) * unit, (1.7 + 1.5 * random()) * unit,
        1.5 * lean + .3 * (random() - .5), .4 + .6 * random())
    } else if (kind === 2) for (let k = 0; k < 7; k++)
      branch(middle + (k - 3) * unit, base, PI / 2 - (k - 3) * .19, (29 + 6 * random()) * unit, 3, .36)
    else for (let k = 0; k < 11; k++) {
      // Sargassum. Soft stems thick with small leaves, darker inside.
      const side = (k * 4 % 11 - 5) / 5
      const long = (96 - 36 * side * side + 12 * random()) * unit
      let x = middle + 9 * side * unit, y = base, way = PI / 2 - .74 * side + .2 * (random() - .5)
      for (let j = 1; j <= 24; j++) {
        const a = j / 24
        ;[x, y, way] = stroke(x, y, way, long / 24, (1.1 - .5 * a) * unit, .16 * (random() - .5) + .02 * side, .3 + .3 * a)
        if (j > 1) for (const hand of [-1, 1])
          stroke(x, y, way + hand * (.45 + .6 * random()), (9 + 8 * random()) * (1.15 - .5 * a) * unit, (1.5 + 1.1 * random()) * unit,
            .8 * (random() - .5), .22 + .4 * a * (.6 + .4 * Math.abs(side)) + .42 * random(), true)
      }
    }
  }
  return data
}
