// bun qa/lamp-skin.ts
// A lamp shows the skin of a hand as well as the day does. The game's own shader
// draws a patch of palm and of the back, near the lens: the grain may not drown in
// the light, the palm is paler than the back, and its folds are darker than both.
// A nail is paler than the finger, has a light edge, and mirrors the lamp.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const failed: string[] = [], expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
let paint: ReturnType<typeof shader>
type Nail = { bed: [number, number], back: number, tilt: number }
function hand(depth: number, dusk: number, site: number, palm: boolean, nail?: Nail) {
  const sea = new Sea(new Scene(), sites[site]), camera = new PerspectiveCamera(), p = V(0, -depth, 0), pixel = 1.5e-4
  camera.position.copy(p).add(V(.03, .05, .42))
  camera.updateMatrixWorld()
  sea.evening = sea.u.dusk.value = dusk
  sea.update(3, depth, camera)
  const suit = new Suit(new Group(), sea, {}, false)
  paint ??= shader((suit.mesh.material as ShaderMaterial).fragmentShader)
  const side = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? pixel : 0) : 0
  const seen: number[] = []
  let red = 0
  const [rows, columns] = nail ? [3, 3] : [22, 26], tilt = nail?.tilt ?? 0
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
    const at = V(.51543, .15066, .22695).add(V(-.5065, .5785, .6394).multiplyScalar(-.024 + .0022 * i)).add(V(.428, -.475, .769).multiplyScalar(.034 + .0021 * j)).add(V(.749, .663, -.007).multiplyScalar(palm ? -.014 : .012))
    const c = paint({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] } }, {
      local: at.toArray(), P: p.toArray(), N: nail ? [.05, Math.sin(tilt), Math.cos(tilt)] : [.05, .1, .99], fabric: [.94, 1, nail?.back ?? 0, 0], compression: 0, feature: [0, .1, .5, palm ? .05 : 1], faceUV: nail?.bed ?? [0, -8], portrait: () => [.77, .494, .362, 1],
      modelMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], viewMatrix: camera.matrixWorldInverse.elements.reduce((m, v, k) => (m[k >> 2] = [...m[k >> 2] ?? [], v], m), [] as number[][]),
      cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1],
    }, { dFdx: side(0), dFdy: side(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, k) => k ? 0 : pixel) : 0 }).pixel()
    seen.push(.2126 * c[0] + .7152 * c[1] + .0722 * c[2])
    red += c[0] / c[1] / 572
  }
  assert(seen.every(Number.isFinite))
  const mean = seen.reduce((a, b) => a + b) / seen.length, rank = seen.toSorted((a, b) => a - b)
  return { mean, red, grain: Math.sqrt(seen.reduce((s, v) => s + (v - mean) ** 2, 0) / seen.length) / mean, fold: rank[6] / mean }
}
for (const palm of [true, false]) {
  const day = hand(6, 0, 30, palm), night = hand(19, 1, 39, palm), part = palm ? 'palm' : 'back'
  console.log(`The ${part}: grain ${(100 * day.grain).toFixed(1)}% by day, ${(100 * night.grain).toFixed(1)}% under a lamp · darkest lines ${(100 * day.fold).toFixed(0)}% and ${(100 * night.fold).toFixed(0)}% of the skin around`)
  expect(day.grain > .035, `By day the ${part} is as even as plastic (${(100 * day.grain).toFixed(1)}%)`)
  expect(night.grain > .75 * day.grain, `The lamp wipes the grain off the ${part} (${(100 * night.grain).toFixed(1)}% of ${(100 * day.grain).toFixed(1)}%)`)
  if (palm) expect(night.fold < .84, `The folds of the palm drown in the lamp (${(100 * night.fold).toFixed(0)}%)`)
}
const palm = hand(19, 1, 39, true), back = hand(19, 1, 39, false)
console.log(`The palm is ${(100 * palm.mean / back.mean - 100).toFixed(0)}% lighter than the back, and ${(100 - 100 * palm.red / back.red).toFixed(0)}% less red against green`)
expect(palm.mean > 1.015 * back.mean && palm.mean < 1.25 * back.mean, `The palm is ${(100 * palm.mean / back.mean - 100).toFixed(0)}% lighter than the back`)
for (const [when, depth, dusk, site] of [['day', 6, 0, 30], ['lamp', 19, 1, 39]] as const) {
  const light = (bed: [number, number], back: number, tilt = .1) => hand(depth, dusk, site, false, { bed, back, tilt }).mean
  const skin = light([0, 0], 0), bed = light([0, 0], 1) / skin, edge = light([0, .97], 1) / skin
  // Turned through the light, a nail flares up more than the skin around it does.
  const turns = Array.from({ length: 21 }, (_, i) => .06 * (i - 10)), swing = (back: number) => { const all = turns.map(a => light([0, 0], back, a)); return Math.max(...all) / all.toSorted((a, b) => a - b)[10] }
  const gloss = swing(1) / swing(0)
  console.log(`A nail by ${when}: bed ${(100 * bed - 100).toFixed(0)}% and free edge ${(100 * edge - 100).toFixed(0)}% lighter than the finger, flares ${(100 * gloss - 100).toFixed(0)}% more as it turns`)
  expect(bed > 1.08 && bed < 1.35, `By ${when} the bed of a nail is ${(100 * bed - 100).toFixed(0)}% lighter than the finger`)
  expect(edge > 1.18 * bed && edge < 1.6 * bed, `By ${when} the free edge is ${(100 * edge / bed - 100).toFixed(0)}% lighter than the bed`)
  expect(gloss > 1.1 && gloss < 1.9, `By ${when} a nail shines ${(100 * gloss - 100).toFixed(0)}% more than skin as it turns`)
}
assert.deepEqual(failed, [])
