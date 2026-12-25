import * as T from 'three'
import type { DiveLights } from '../src/dive-lights.ts'

const { max, min, exp, sqrt, atan, tan, cos, PI } = Math
const smooth = (a: number, b: number, x: number) => { const k = max(0, min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
const e = new T.Vector3(), ray = new T.Vector3(), a = new T.Vector3(), at = new T.Vector3()

// How bright the shaft of a torch is on screen where it is `out` metres
// from the bulb, seen from `lens`: the sum of the beam shader, with the
// clouds in the water at their mean. 0 is unlit water and 1 is white.
export function shaft(lights: DiveLights, i: number, out: number, lens: T.Vector3) {
  const { uniforms } = lights.beams.material, lamp = uniforms.beamAt.value[i], way = uniforms.beamWay.value[i], hue = uniforms.beamHue.value[i], loss = uniforms.beamLoss.value[i]
  if (lamp.w <= 0 || out > way.w) return 0
  a.set(way.x, way.y, way.z); at.set(lamp.x, lamp.y, lamp.z)
  e.copy(lens).sub(at)
  ray.copy(at).addScaledVector(a, out).sub(lens).normalize()
  const k = cos(15 * PI / 180) ** 2, m = ray.dot(a), n = e.dot(a), A = m * m - k, B = m * n - k * ray.dot(e), C = n * n - k * e.dot(e), root = B * B - A * C
  // A lens inside the shaft adapts to it.
  if (root <= 0 || C > 0 && n > 0) return 0
  const r0 = (-B - sqrt(root)) / A, r1 = (-B + sqrt(root)) / A
  let lo = min(r0, r1), hi = max(r0, r1)
  if (A >= 0) { if (m > 0) { lo = hi; hi = 60 } else { hi = lo; lo = 0 } }
  lo = max(lo, 0)
  if (m > 0) hi = min(hi, (way.w - n) / m); else if (m < 0) hi = min(hi, -n / m)
  if (hi <= lo) return 0
  const mid = -e.dot(ray), D = max(.012, sqrt(max(0, e.dot(e) - mid * mid))), ta = atan((lo - mid) / D), tb = atan((hi - mid) / D), steps = 24
  const sum = [0, 0, 0]
  // The eye settles on a white lamp. Of a red one it sees the true loss.
  const own = [loss.x, loss.y, loss.z], lost = hue.y > .5 ? own.map(l => .15 * l + .425 * (loss.y + loss.z)) : own
  for (let j = 0; j < steps; j++) {
    const s = D * tan(ta + (tb - ta) * (j + .5) / steps), d = mid + s, r = sqrt(D * D + s * s), axial = n + m * d, off = 1 - axial / r
    const rim = max(0, 1 - off / .034), wider = min(1, axial * .45)
    const lit = ((1 - wider) * exp(-off / .0030) + wider * .80 * exp(-off / .0040) + .27 * exp(-off / .02)) * rim * rim * smooth(0, .05, axial) * (r / (r + .28))
    for (let c = 0; c < 3; c++) sum[c] += lit * exp(-lost[c] * (r + .8 * d))
  }
  // Clouds and motes in the water, both at their mean.
  const gain = lamp.w * uniforms.murk.value * (1.17 / (1.17 + .8 * m)) ** 1.5 * 1.03 * 1.59 * (tb - ta) / (D * steps)
  return max(...[hue.x, hue.y, hue.z].map((h: number, c) => h * (1 - exp(-sum[c] * gain))))
}

// How bright glow `j` still is `px` pixels from its middle, on a screen
// with `pixels` to the metre at one metre.
export function bloom(lights: DiveLights, j: number, px: number, pixels: number, away: number) {
  const halo = lights.glows.geometry.getAttribute('halo'), size = max(halo.getW(j), 2.2 * away / pixels * 6), r = px * away / pixels / size
  if (r >= 1) return 0
  const edge = 1 - r * r
  return 1 - exp(-max(halo.getX(j), halo.getY(j), halo.getZ(j)) * (.30 * exp(-7 * r) + .055 * edge * exp(-2.6 * r)) * edge * edge)
}
