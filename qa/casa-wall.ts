import assert from 'node:assert/strict'
import { Vector4 } from 'three'
import { coastalView } from '../src/pacific.ts'
import { pictures, type Shot } from './picture.ts'

// Centre the lens on the sunlit end of the wall at Casa Beach. The old
// layers could put up to three more ends to its right on a lateral swim.
const positions: [number, number][] = [[15, -22], [-15, -22], [14, -28], [0, -32], [0, -6]]
const zoom = 2.5, pitch = .027
function tip([x, z]: [number, number]) {
  // Approximate bearing 0.15 rad, range 218 m on the 248 m beach scale.
  const eye = coastalView(new Vector4(), 70, { x, z }).multiplyScalar(248 / 218)
  const dx = Math.sin(.15) - eye.x, dz = Math.cos(.15) + eye.y
  return { yaw: Math.atan2(dx, dz), range: Math.hypot(dx, dz) }
}
const shots = (['High', 'Low'] as const).flatMap(quality => positions.map((swim): Shot => ({
  site: 70, target: 10, swim, yaw: tip(swim).yaw, pitch, quality, zoom,
})))
const frames = await pictures(shots, [720, 405])
if (!frames) console.log('Casa Beach · no browser, so nobody checked the seawall during a swim')
else for (const [i, { w, h, fov, pixels }] of frames.entries()) {
  const { swim, quality } = shots[i]
  const { range } = tip(swim)
  const f = zoom * h / (2 * Math.tan(fov * Math.PI / 360))
  const horizon = h / 2 - f * Math.tan(pitch)
  // Scan the warm concrete below the black railing and above the splash.
  // Skip the sunlit rocks on the left. Allow gaps for dark streaks.
  const y0 = Math.round(horizon + .012 * f / range), y1 = Math.round(horizon + .024 * f / range)
  const runs: { first: number, count: number }[] = []
  let last = -w
  for (let x = Math.floor(.4 * w); x < .8 * w; x++) {
    let warm = 0
    for (let y = y0; y < y1; y++) {
      const k = 4 * (y * w + x), r = pixels[k]
      if (r > 168 && r - pixels[k + 1] > 12 && r - pixels[k + 2] > 43) warm++
    }
    if (2 * warm < y1 - y0) continue
    if (x - last > .014 * w) runs.push({ first: x, count: 0 })
    runs[runs.length - 1].count++
    last = x
  }
  const ends = runs.filter(run => run.count >= .006 * w)
  const report = `Casa Beach ${quality} · swim ${swim} m · wall ends ${ends.length}, warm columns ${ends.map(run => run.count)}`
  assert.equal(ends.length, 1, report)
  assert(Math.abs(ends[0].first - w / 2) < .05 * w, report)
  console.log(report)
}
