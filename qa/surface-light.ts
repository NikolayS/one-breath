// Check the moving waterline at lens height and light on the sea below the disc.
import assert from 'node:assert/strict'
import { chopHeight, seaState } from '../src/swell.ts'
import { sites } from '../src/world.ts'
import { pictures, type Shot } from './picture.ts'

for (const id of [2, 4, 35]) assert.equal(chopHeight(sites[id], 0, 0, 2), 0)
const windy = { ...sites[31], weather: { wind: 18, height: 4, bearing: 230 } }
const { chop } = seaState(windy)
let peak = 0
for (let i = 0; i < 600; i++) {
  const x = .38, z = -.46, t = i / 30
  let exact = 0
  for (const [kx, kz, w, a] of chop) {
    const e = 3.6 * a * Math.hypot(kx, kz)
    const phase = kx*x + kz*z - w*t
    let p = phase
    for (let j = 0; j < 12; j++) p = phase - e*Math.cos(p)
    exact += a*(Math.sin(p) + .5*e)
  }
  const height = chopHeight(windy, x, z, t)
  assert(Math.abs(height - exact) < .0003, 'Gerstner approximation drifted from the lens')
  peak = Math.max(peak, height)
}
assert(peak > .018 && peak < .03, 'Short wind waves should cross the port by centimetres')

// Face the sun in Kalamata and Belize, then look towards it through the
// mountains of Dahab and Amed. Keep the sky itself out of the sample.
const shots: Shot[] = []
for (const [site, yaw] of [[5, 3.578], [42, 2.182], [1, .77], [28, .35]])
  for (const quality of ['Low', 'High'] as const)
    shots.push({ site, yaw, light: 'Dusk', quality, time: 6, pitch: .01 })
const frames = await pictures(shots)
frames?.forEach(({ pixels, w, h }, i) => {
  const { site, quality } = shots[i]
  let bright = 0, area = 0
  for (let y = Math.floor(.34*h); y < .467*h; y++)
    for (let x = Math.floor(.46*w); x < .54*w; x++) {
      const k = (y*w + x)*4
      if (pixels[k] > 221 && pixels[k+1] > 170 && pixels[k] - pixels[k+2] > 27) bright++
      area++
    }
  const visible = site === 5 || site === 42
  assert(visible ? bright / area > .08 : bright / area < .01,
    `${sites[site].name} ${quality} sunset glitter covered ${bright / area} of the water sample`)
})

// Through the old photographic join below the daytime sun. In clear
// air over the Gulf the glow must grow gradually, without first dimming
// or suddenly stepping up where the photographic sky runs out.
const gulf: Shot[] = []
for (const site of [1, 9, 24]) for (const quality of ['High', 'Low'] as const)
  gulf.push({ site, quality, time: 6, yaw: -Math.PI/4, pitch: .26 })
const noon = await pictures(gulf)
noon?.forEach((frame, i) => {
  const { site, quality } = gulf[i]
  const glow = Array.from({ length: 11 }, (_, j) => {
    const y = .42 + j*.02
    const [r, g, b] = frame.mean([.455, y-.01, .545, y+.01])
    return .21*r+.72*g+.07*b
  })
  const where = sites[site].name + ' ' + quality
  assert(glow.at(-1) > glow[0]+15, where + ' missing aureole')
  assert(glow.slice(1).every((v, j) => v > glow[j]-4 && v < glow[j]+15),
    where + ' horizontal seam below the sun ' + glow.map(Math.round))
})
