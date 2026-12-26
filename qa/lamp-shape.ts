// bun qa/lamp-shape.ts
// By night a lamp models the back of a hand. It stands beside the lens, so one side
// of the hand is bright and the other falls away and turns to the colour of the water.
// The knuckles catch it and there is shadow between the fingers. Seen by the game's
// own shader, near the lens.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const failed: string[] = [], expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
let paint: ReturnType<typeof shader>
// A patch of the back of the hand: turned to the right and up by so many degrees, so
// far along its finger (0 is the knuckle), so far across it (-1 to 1), at arm's length.
function patch(right: number, up: number, along: number, across: number, gap = .6) {
  const sea = new Sea(new Scene(), sites[39]), camera = new PerspectiveCamera(), p = V(0, -19, 0), pixel = 2.5e-4
  camera.position.copy(p).add(V(0, 0, gap))
  camera.updateMatrixWorld()
  sea.evening = sea.u.dusk.value = 1
  sea.update(3, 19, camera)
  const suit = new Suit(new Group(), sea, {}, false)
  paint ??= shader((suit.mesh.material as ShaderMaterial).fragmentShader)
  const side = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? pixel : 0) : 0
  const a = right * Math.PI / 180, b = up * Math.PI / 180, sum = [0, 0, 0]
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const at = V(.51543, .15066, .22695).add(V(-.5065, .5785, .6394).multiplyScalar(-.012 + .0061 * i)).add(V(.428, -.475, .769).multiplyScalar(.05 + .0063 * j)).add(V(.749, .663, -.007).multiplyScalar(.012))
    const c = paint({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] } }, {
      local: at.toArray(), P: p.toArray(), N: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], fabric: [.94, 1, 0, 0], compression: 0,
      feature: [0, (along + .5) / 3.6, .5 + .5 * across, 1], faceUV: [0, -8], portrait: () => [.77, .494, .362, 1],
      modelMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], viewMatrix: camera.matrixWorldInverse.elements.reduce((m, v, k) => (m[k >> 2] = [...m[k >> 2] ?? [], v], m), [] as number[][]),
      cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1],
    }, { dFdx: side(0), dFdy: side(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, k) => k ? 0 : pixel) : 0 }).pixel()
    for (let k = 0; k < 3; k++) sum[k] += Math.min(1, c[k]) / 16
  }
  assert(sum.every(Number.isFinite))
  return { light: .2126 * sum[0] + .7152 * sum[1] + .0722 * sum[2], cool: sum[2] / sum[0], rgb: sum.map(v => Math.round(255 * v)).join(' ') }
}
const percent = (v: number) => (100 * v).toFixed(0) + '%'
const palm = -.35
const near = patch(38, 25, palm, 0), away = patch(-58, -12, palm, 0), front = patch(0, 0, palm, 0)
console.log('Towards the lamp', near.rgb, '· at the lens', front.rgb, '· away from it', away.rgb)
expect(away.light < .55 * near.light, `The far edge of the hand has ${percent(away.light / near.light)} of the light of the near one`)
expect(away.light > .12 * near.light, `The far edge of the hand is lost in the dark (${percent(away.light / near.light)})`)
expect(away.cool > 1.25 * near.cool, `The far edge is as warm as the near one (blue to red ${away.cool.toFixed(2)} and ${near.cool.toFixed(2)})`)
const knuckle = patch(12, 14, 0, 0), beside = patch(12, 14, palm, 0)
console.log('On a knuckle', knuckle.rgb, '· behind it', beside.rgb)
expect(knuckle.light > 1.08 * beside.light && knuckle.light < 1.5 * beside.light, `A knuckle is ${percent(knuckle.light / beside.light - 1)} brighter than the skin behind it`)
const top = patch(8, 14, .7, 0), between = patch(-30, 14, .7, -1)
console.log('On a finger', top.rgb, '· between two', between.rgb)
expect(between.light < .5 * top.light, `Between the fingers there is ${percent(between.light / top.light)} of the light on them`)
// From across the plate the lamp stands as good as behind the lens.
const far = patch(38, 25, palm, 0, 6).light / patch(-38, 25, palm, 0, 6).light
expect(far < 1.35, `From 6 m the hand is still lit from one side (${far.toFixed(2)})`)
for (const text of failed) console.error('FAIL', text)
assert.equal(failed.length, 0, failed.length + ' faults in the light on the hand')
