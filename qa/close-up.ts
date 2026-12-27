// bun qa/close-up.ts [-v]
// What a lens sees from a hand's breadth: a wet point of light in every eye, a
// white that rounds off into its corners, lids that let light through, an ear
// under the hood and pores that are there only when the lens is near.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene, type ShaderMaterial, Texture, TextureLoader, type Vector3 } from 'three'
import { EYE, globe } from '../src/face.ts'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const verbose = process.argv.includes('-v'), failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const luma = ([r, g, b]: number[]) => .2126 * r + .7152 * g + .0722 * b
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
const spread = (list: number[]) => { const m = mean(list); return Math.sqrt(mean(list.map(v => (v - m) ** 2))) }
const programs = new Map<string, ReturnType<typeof shader>>()

type Light = { name: string, depth: number, dusk?: number, air?: boolean, site?: number, turned?: boolean }
// One face, at one place in the sea, seen from in front.
function person({ depth, dusk = 0, air, site = 30, turned }: Light, safety = false) {
  const sea = new Sea(new Scene(), sites[site]), camera = new PerspectiveCamera(), p = V(0, air ? -.45 : -depth, 0), up = turned ? -1 : 1
  camera.position.copy(p).add(V(.07, .74 * up, .6))
  camera.updateMatrixWorld()
  sea.evening = sea.u.dusk.value = dusk
  sea.update(3, depth, camera)
  const suit = new Suit(new Group(), sea, {}, safety), { fragmentShader } = suit.mesh.material as ShaderMaterial
  suit.uniforms.masked.value = air ? 0 : 1
  if (!programs.has(fragmentShader)) programs.set(fragmentShader, shader(fragmentShader))
  // Head down on the way down: the body turns about its own depth axis.
  const model = turned ? [[-1, 0, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [...p.toArray(), 1]] : [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [...p.toArray(), 1]]
  return (local: Vector3, n: Vector3, given: Record<string, any>, pixel = 1e-4) => {
    const at = turned ? V(-local.x, -local.y, local.z) : local.clone(), N = turned ? V(-n.x, -n.y, n.z) : n
    const step = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? pixel : 0) : 0
    const c = programs.get(fragmentShader)({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] } }, {
      local: local.toArray(), P: at.add(p).toArray(), N: N.toArray(), fabric: [.95, 0, 0, 0], compression: 0, faceUV: [0, -8], feature: [0, 1, 0, 0],
      portrait: () => [.77, .494, .362, 1], hasPortrait: 1, modelMatrix: model, viewMatrix: camera.matrixWorldInverse.elements.reduce((m, v, i) => (m[i >> 2] = [...m[i >> 2] ?? [], v], m), [] as number[][]),
      cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1], ...given,
    }, { dFdx: step(0), dFdy: step(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i < 2 ? pixel : 0) : 0 }).pixel()
    assert(c.every(Number.isFinite), 'No colour')
    return c.map((v: number) => Math.min(1, v))
  }
}

const centre = V(globe.x, globe.y, globe.z)
for (const safety of [false, true]) for (const light of [
  { name: 'day, in the air', depth: 0, air: true }, { name: 'day, 5 m, on the way up', depth: 5 }, { name: 'day, 20 m, head down', depth: 20, turned: true },
  { name: 'dusk, 6 m', depth: 6, dusk: .5, site: 31 }, { name: 'night, 19 m', depth: 19, dusk: 1, site: 39 }, { name: 'night, 19 m, head down', depth: 19, dusk: 1, site: 39, turned: true },
] as Light[]) {
  const paint = person(light, safety), points: { q: number, c: number[], x: number, y: number }[] = []
  for (let x = -.0125; x <= .0126; x += .0005) for (let y = -.0034; y <= .0037; y += .00035) {
    const q = Math.hypot(x + .0009, y + .001), e = V(x, y, Math.sqrt(globe.r ** 2 - x * x - y * y))
    // The lids meet in both corners, 25 mm apart.
    const lid = 1 - (x / .0128) ** 2, over = 1000 * (.0041 * lid - y), under = 1000 * (y + .0036 * lid)
    if (over < .15 || under < .15) continue
    points.push({ q, x, y, c: paint(centre.clone().add(e), e.clone().normalize(), { feature: [EYE, .8, .7, 0], faceUV: [over, under] }) })
  }
  const iris = points.filter(({ q }) => q < .0056), dark = iris.map(({ c }) => luma(c)).sort((a, b) => a - b)[iris.length >> 1]
  const wet = iris.filter(({ c }) => luma(c) > dark + .26), size = 1000 * Math.sqrt(wet.length * .0005 * .00035), top = Math.max(...iris.map(({ c }) => luma(c)))
  // White light stays white, so a point of it is not the brown of the iris.
  const point = wet.length ? mean(wet.map(({ c }) => c[0] / c[2])) : 9
  const white = points.filter(({ q }) => q > .0066), middle = mean(white.filter(({ x }) => Math.abs(x) < .0085).map(({ c }) => luma(c))), corner = mean(white.filter(({ x }) => Math.abs(x) > .0108).map(({ c }) => luma(c)))
  const who = safety ? 'Safety' : 'Diver'
  if (verbose || !wet.length) console.log(`${who} · ${light.name.padEnd(24)} iris ${dark.toFixed(2)}, brightest ${top.toFixed(2)}, ${size.toFixed(2)} mm · white ${middle.toFixed(2)}, in the corners ${corner.toFixed(2)}`)
  expect(size > .3 && size < 2.6 && point < 1.6, `${who}, ${light.name}: eye reflection outside the expected size or colour (iris ${dark.toFixed(2)}, brightest ${top.toFixed(2)}, ${size.toFixed(2)} mm wide)`)
  expect(corner < .90 * middle && middle < .86, `${who}, ${light.name}: the white of the eye is flat (${middle.toFixed(2)} in the middle, ${corner.toFixed(2)} in the corners)`)
}

// The sun behind a shut lid shines through it, red. A cheek is too thick for that.
{
  const paint = person({ name: '', depth: 0, air: true }), away = V(.62, -.30, .72).normalize()
  const lid = paint(V(.032, .742, .140), away, { feature: [1, .7, .5, .8], faceUV: [.28, .5] }), cheek = paint(V(.045, .700, .125), away, { feature: [1, .7, .5, 0], faceUV: [.28, .5] })
  const red = lid[0] / lid[1] / (cheek[0] / cheek[1])
  console.log(`Turned from the sun a lid is ${(100 * red - 100).toFixed(0)}% redder than the cheek (${lid.map(v => v.toFixed(2)).join(' ')} beside ${cheek.map(v => v.toFixed(2)).join(' ')})`)
  expect(red > 1.06 && red < 1.5, `no light comes through the lids (${(100 * red - 100).toFixed(0)}%)`)
}

// The side of the hood, a hand's breadth square, from near and from afar.
{
  const paint = person({ name: '', depth: 0, air: true })
  const side = (pixel: number, y0: number) => {
    const row: number[] = []
    // Neighbours are compared, so the broad light round the head does not count.
    const at = (z: number, y: number) => luma(paint(V(.082, y, z), V(.97, .05, .2).normalize(), {}, pixel))
    for (let z = .018; z < .078; z += .004) for (let y = y0 - .036; y < y0 + .036; y += .006) row.push(at(z, y))
    return spread(row)
  }
  const near = side(4e-4, .727), far = side(3e-3, .727)
  console.log(`An ear shows under the hood by ${near.toFixed(3)} from near and ${far.toFixed(3)} from afar`)
  expect(near > .010 && far < .6 * near, `the side of the hood is as smooth as an egg (${near.toFixed(3)}, from afar ${far.toFixed(3)})`)
}

// Pores and the grain of the skin.
{
  const paint = person({ name: '', depth: 0, air: true })
  const skin = (pixel: number) => { const row: number[] = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) row.push(luma(paint(V(.036 + .0007 * i, .700 + .0007 * j, .13), V(.2, .2, 1).normalize(), { feature: [1, .7, .7, 0], faceUV: [.28, .5] }, pixel))); return spread(row) }
  const near = skin(8e-5), far = skin(1.4e-3)
  console.log(`The grain of the skin is ${near.toFixed(4)} from near and ${far.toFixed(4)} from afar`)
  expect(near > .004 && far < .7 * near, `the skin has the same grain from near (${near.toFixed(4)}) and from afar (${far.toFixed(4)})`)
}
assert.deepEqual(failed, [])
