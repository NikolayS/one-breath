// bun qa/effort.ts
// What the lens can see of an effort. The game's own shader moves the skin of the
// face for a moment on the way down, near the end of the way up and after the
// first breath. Values in a uniform do not show. Millimetres do.
import assert from 'node:assert/strict'
import { Group, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { Sea } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const failed: string[] = [], expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const suit = new Suit(new Group(), new Sea(new Scene(), sites[30]), {}, false), { attributes } = suit.mesh.geometry
const vertex = shader((suit.mesh.material as ShaderMaterial).vertexShader)
const read = (name: string, i: number) => { const a = attributes[name]; return Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)) }
const skin = Array.from({ length: attributes.position.count }, (_, i) => ({ i, p: read('position', i), trait: read('trait', i) })).filter(({ p, trait }) => Math.floor(trait[2] * 4 + .5) === 1 && p[2] > .12)
const spot = (x: [number, number], y: [number, number]) => skin.filter(({ p, trait }) => Math.abs(p[0]) > x[0] && Math.abs(p[0]) < x[1] && p[1] > y[0] && p[1] < y[1] && Math.abs(trait[0]) < .1)
const brow = spot([.010, .024], [.750, .763]), upper = spot([0, .012], [.669, .674]), lower = spot([0, .012], [.659, .664])
assert(brow.length > 4 && upper.length > 1 && lower.length > 1, `Too little skin: ${[brow, upper, lower].map(s => s.length)}`)

for (const [code, site, target] of [['CWT', 30, 40], ['FIM', 9, 30]] as const) {
  const world = cameraScene(0), d = world.dive = new Dive({ code, site: sites[site], target, perks: {}, system: 'AIDA' }), film = timeline(demo(code, site, target, {}, 'AIDA')), { uniforms } = world.player.suit
  const face = (time: number) => {
    film.sample(d, time)
    world.time = time - film.start
    world.render(0)
    const values = Object.fromEntries(['expression', 'focus', 'mouth', 'rounded', 'relief'].map(k => [k, { value: uniforms[k].value.clone?.() ?? uniforms[k].value }]))
    values.expression.value.x = 0
    const at = ({ i, p }: { i: number, p: number[] }) => vertex({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] }, ...values }, { position: p, trait: read('trait', i) }).expressFace(p, read('normal', i)) as number[]
    const mean = (list: typeof skin, get: (p: number[]) => number) => list.reduce((s, v) => s + get(at(v)), 0) / list.length
    return { height: 1000 * mean(brow, p => p[1]), gap: 2000 * mean(brow, p => Math.abs(p[0])), lips: 1000 * (mean(upper, p => p[1]) - mean(lower, p => p[1])), mouth: uniforms.mouth.value }
  }
  // The hardest moment of the last seconds, and the mean of a calm stretch.
  const down = [6, 7, 8, 9].map(face), last = Array.from({ length: 40 }, (_, k) => face(film.finish - 4.6 + .1 * k)), hard = last.reduce((a, b) => b.height < a.height ? b : a)
  const calm = { height: down.reduce((s, f) => s + f.height, 0) / 4, gap: down.reduce((s, f) => s + f.gap, 0) / 4, lips: down.reduce((s, f) => s + f.lips, 0) / 4 }
  // Once the mask is off and the answer given.
  const ease = face(film.finish + 6)
  const drop = calm.height - hard.height, knit = calm.gap - hard.gap, press = calm.lips - hard.lips, lift = ease.height - hard.height
  console.log(`${code} ${target} m · on the way up the brows drop ${drop.toFixed(1)} mm and draw ${knit.toFixed(1)} mm together, the lips press ${press.toFixed(1)} mm · at rest again they rise ${lift.toFixed(1)} mm`)
  expect(drop > 1.6 && drop < 4.5, `${code}: the brows drop ${drop.toFixed(1)} mm with the effort`)
  expect(knit > .8 && knit < 5, `${code}: the brows draw ${knit.toFixed(1)} mm together`)
  expect(press > .5 && press < 2.5, `${code}: the lips press by ${press.toFixed(1)} mm`)
  expect(lift > 1.2, `${code}: after the first breath the brows rise only ${lift.toFixed(1)} mm`)
}
assert.deepEqual(failed, [])
