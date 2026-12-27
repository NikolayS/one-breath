// bun qa/one-skin.ts [-v]
// One person has one skin. The game's own shader paints a cheek and the back of
// a hand at the same place, turned the same way, in every light of the game.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const luma = ([r, g, b]: number[]) => .2126 * r + .7152 * g + .0722 * b
const rgb = (c: number[]) => c.map(v => Math.round(255 * v)).join(' ')
// The mean of both cheeks on the map of the face.
const cheek = [.77, .494, .362, 1]

type Light = { name: string, site?: number, depth: number, dusk?: number, torch?: boolean, air?: boolean, shade?: boolean }
const lights: Light[] = [
  { name: 'shade, in the air', depth: 0, air: true, shade: true }, { name: 'shade, 4 m', depth: 4, shade: true },
  { name: 'Cove catch', site: 30, depth: 7, shade: true },
  { name: 'Casino Point sweep', site: 39, depth: 8, shade: true },
  { name: 'day, 4 m', depth: 4 }, { name: 'day, 18 m', depth: 18 }, { name: 'day, green water', site: 31, depth: 6 },
  { name: 'dusk, 6 m', depth: 6, dusk: .5, site: 31 }, { name: 'night, 19 m', depth: 19, dusk: 1, site: 39 },
  { name: 'own torch', depth: 19, dusk: 1, site: 39, torch: true },
  { name: 'day, in the air', depth: 0, air: true }, { name: 'dusk, in the air', depth: 0, dusk: .5, site: 31, air: true },
]
const program = new Map<string, ReturnType<typeof shader>>()
for (const safety of [false, true]) for (const { name, site = 30, depth, dusk = 0, torch, air, shade } of lights) {
  const sea = new Sea(new Scene(), sites[site]), camera = new PerspectiveCamera()
  const p = V(0, air ? .16 : -depth, 0)
  camera.position.copy(p).add(V(.05, .06, .7))
  camera.updateMatrixWorld()
  sea.evening = sea.u.dusk.value = dusk
  sea.update(3, depth, camera)
  if (torch) {
    sea.u.torchSource.value.set(p.x + .1, p.y + .25, p.z + .42, 1)
    sea.u.torchAxis.value.set(-.18, -.46, -.87, 1)
  }
  const suit = new Suit(new Group(), sea, {}, safety), { fragmentShader } = suit.mesh.material as ShaderMaterial
  suit.uniforms.masked.value = 0
  if (!program.has(fragmentShader)) program.set(fragmentShader, shader(fragmentShader))
  // A pixel of a tenth of a millimetre.
  const pixel = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? 1e-4 : 0) : 0
  // Turn both patches away from direct sunlight while the lens can still
  // see them. Only the sky and the water light that side of the swimmer.
  const normals = shade
    ? [[1, -1], [1, -1.3], [1.3, -1.1], [.8, -1.2], [1.2, -.95]]
    : [[0, .1], [.5, .3], [-.5, .35], [.2, -.5], [-.3, .8]]
  const paint = (hand: boolean) => {
    const sum = [0, 0, 0]
    let n = 0
    for (const [a, b] of normals) for (let k = 0; k < 6; k++) {
      const N = V(a, b, 1).normalize(), u = .008 * (k % 3) - .008, h = .045 + .011 * (k >> 1)
      // The back of the hand runs from the wrist to the knuckles.
      const at = hand ? V(.51543, .15066, .22695).add(V(-.5065, .5785, .6394).multiplyScalar(u)).add(V(.428, -.475, .769).multiplyScalar(h)).add(V(.749, .663, -.007).multiplyScalar(.012))
        : V(.043 + .004 * (k % 3), .690 + .004 * (k >> 1), .125)
      const run = program.get(fragmentShader)(suit.uniforms, {
        local: at.toArray(), P: p.toArray(), N: N.toArray(), fabric: hand ? [.94, 1, 0, 0] : [.94, 0, 0, 0], compression: 0,
        feature: hand ? [0, .1, .5, 1] : [1, .7, .7, 0], faceUV: hand ? [0, -8] : [.28, .5], portrait: () => cheek, hasPortrait: 1,
        modelMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], viewMatrix: camera.matrixWorldInverse.elements.reduce((m, v, i) => (m[i >> 2] = [...m[i >> 2] ?? [], v], m), [] as number[][]),
        cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1],
      }, { dFdx: pixel(0), dFdy: pixel(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i < 2 ? 1e-4 : 0) : 0 })
      const c = run.pixel()
      for (let i = 0; i < 3; i++) sum[i] += Math.min(1, c[i])
      n++
    }
    return sum.map(v => v / n)
  }
  const face = paint(false), hand = paint(true), who = safety ? 'Safety' : 'Diver'
  assert([...face, ...hand].every(Number.isFinite), 'No colour in ' + name)
  const warm = (c: number[]) => [c[0] / c[1], c[1] / c[2]], [a, b] = [warm(face), warm(hand)]
  const hue = Math.max(Math.abs(b[0] / a[0] - 1), Math.abs(b[1] / a[1] - 1)), light = luma(hand) / luma(face) - 1
  console.log(`${who} · ${name.padEnd(17)} face ${rgb(face)} · hand ${rgb(hand)} · hue ${(100 * hue).toFixed(0)}% · light ${(100 * light).toFixed(0)}%`)
  expect(hue < .08, `${who}, ${name}: the hand (${rgb(hand)}) has another colour than the face (${rgb(face)})`)
  expect(Math.abs(light) < .16, `${who}, ${name}: the hand (${rgb(hand)}) is ${light > 0 ? 'brighter' : 'darker'} than the face (${rgb(face)})`)
  // A lamp is white. It shows the colour of the skin and never bleaches it.
  if (dusk === 1) for (const [part, c] of [['face', face], ['hand', hand]] as const)
    expect(c[0] / c[2] > (safety ? 1.7 : 1.62) && Math.max(...c) < .8, `${who}, ${name}: the lamp bleaches the ${part} (${rgb(c)})`)
}
assert.deepEqual(failed, [])
