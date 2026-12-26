// bun qa/breach.ts [-v]
// The hood breaks the surface, and the water answers there and then: a splash as
// hard as the rise, drops and rings while it runs off, and a shine that dries.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Points, Scene, type ShaderMaterial, Texture, TextureLoader, Vector4 } from 'three'
import { drainCount } from '../src/drainage.ts'
import { surfaceSpray } from '../src/effects.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const verbose = process.argv.includes('-v'), failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }

for (const [site, code, target] of [[0, 'CWT', 30], [2, 'FIM', 30], [31, 'CWTB', 15], [4, 'DYN', 50]] as const) {
  const w = cameraScene(0), rings = Array.from({ length: drainCount }, () => new Vector4())
  w.horizon.uniforms = { drips: { value: rings } }
  w.scene = new Group()
  w.sea.u.dusk = { value: 0 }
  w.renderer.domElement = { height: 720 }
  const d = w.dive = new Dive({ code, site: sites[site], target, perks: {}, system: 'AIDA' })
  const film = timeline(demo(code, site, target, {}, 'AIDA'))
  w.spray = surfaceSpray(w)
  const drops = w.scene.children.find(o => o instanceof Points) as Points
  const { material, geometry } = drops as Points<any, ShaderMaterial>, fly = shader(material.vertexShader)
  const seeds = geometry.attributes.position.array.slice(0, 132 * 3)
  // The highest drop of the splash above the water at this moment, in metres.
  const peak = () => {
    if (!drops.visible || geometry.drawRange.start) return 0
    let top = 0
    for (let i = 0; i < 132; i++) {
      const [, y, z] = fly(material.uniforms, { position: [...seeds.slice(3 * i, 3 * i + 3)], bead: [0, 0],
        modelViewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, -2, 1]], viewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]],
        projectionMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] }).vertex().gl_Position
      if (z !== 2) top = Math.max(top, y)
    }
    return top
  }
  const sample = (time: number, risen?: number) => {
    film.sample(d, film.finish + time)
    if (risen) Object.assign(d, { risen })
    w.time = film.finish + time - film.start
    w.render(0)
    const water = w.player.suit.uniforms.waterY.value, crown = w.player.head.localToWorld(V(0, .17, .02))
    const { start, count } = geometry.drawRange, falling: number[][] = []
    if (drops.visible) for (let i = Math.max(132, start); i < start + count; i++) falling.push([...geometry.attributes.position.array.slice(3 * i, 3 * i + 3)])
    return { above: w.camera.position.y > -.15 ? crown.y - water : -1, off: Math.hypot(drops.position.x - crown.x, drops.position.z - crown.z), visible: drops.visible,
      falling, water, rings: rings.map(r => r.w ? r.toArray() : []), hit: w.impact.toArray(), top: peak(), wet: (w.player.suit.uniforms as any).runoff?.value }
  }
  let through: number, splash: number, off = 0, drip = 0, late = 0, circles = 0, spread = 0, highest = 0
  for (let time = -1.3; time < 4.6; time += 1 / 30) {
    const now = sample(time)
    if (now.above > 0) through ??= time
    if (now.visible && now.top > .004 && splash == null) { splash = time; off = now.off }
    if (now.hit[3]) spread++
    // Taking the mask off lets out water of its own.
    if (through == null || time > through + 1.5) continue
    highest = Math.max(highest, now.top)
    drip = Math.max(drip, now.falling.length)
    if (time > through + 1.25) late = Math.max(late, now.falling.length)
    if (now.rings.some(r => r.length)) circles++
    for (const [, y] of now.falling) assert(y > now.water - 1e-4 && y < now.water + .55, `${code}: a drop at ${y - now.water} m`)
  }
  const lag = splash - through
  console.log(`${code} ${target} m · hood through at ${through?.toFixed(2)} s, splash ${lag.toFixed(2)} s later and ${(100 * off).toFixed(0)} cm off, ${(100 * highest).toFixed(0)} cm high · up to ${drip} falling drops, ${late} at the end · rings for ${(spread / 30).toFixed(1)} s`)
  expect(Math.abs(lag) < .16, `${code}: the splash comes ${lag.toFixed(2)} s after the hood`)
  expect(off < .12, `${code}: the splash is ${(100 * off).toFixed(0)} cm away from the hood`)
  expect(drip >= 4 && late < drip && circles > 12, `${code}: ${drip} drops fall from the head, ${late} at the end, with rings in ${circles} frames`)
  expect(spread / 30 > 2.5, `${code}: rings spread on the water for only ${(spread / 30).toFixed(1)} s`)
  // A fast rise throws the water higher than a slow one.
  const heights = [.5, .9, 1.5].map(speed => { let top = 0; for (let t = -1; t < .6; t += .05) top = Math.max(top, sample(t, speed).top); return top })
  if (verbose) console.log('  height of the splash at .5, .9 and 1.5 m/s', heights.map(h => h.toFixed(3)).join(' '))
  expect(heights[1] > 1.25 * heights[0] && heights[2] > 1.25 * heights[1] && heights[2] < .6, `${code}: the splash is ${heights.map(h => (100 * h).toFixed(0)).join(', ')} cm high at .5, .9 and 1.5 m/s`)
  // The same moment looks the same, however the film got there.
  const there = sample(through + .6)
  sample(4)
  sample(5 - film.finish)
  assert.deepEqual(sample(through + .6), there, code + ': a seek moved the water')
  w.state.motion = false
  const still = sample(through + .6)
  assert(!still.visible && !still.hit[3] && still.rings.every(r => !r.length), code + ': reduced motion still splashes')
}

// The game's own shader on a wet forehead and on the hood above it, in the sun.
const sea = new Sea(new Scene(), sites[30]), camera = new PerspectiveCamera(), suit = new Suit(new Group(), sea, {}, false)
camera.position.set(.05, .3, .5)
camera.updateMatrixWorld()
sea.update(3, 0, camera)
suit.uniforms.masked.value = 0
const paint = shader((suit.mesh.material as ShaderMaterial).fragmentShader)
const pixel = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? 1e-4 : 0) : 0
const look = (age: number, hood: boolean) => {
  const seen: number[] = []
  const { runoff } = suit.uniforms as { runoff?: { value: number } }
  if (runoff) runoff.value = age
  for (let i = 0; i < 12; i++) for (let j = 0; j < 20; j++) {
    const at = hood ? V(-.04 + .0067 * i, .775 + .0026 * j, .11) : V(-.04 + .0067 * i, .745 + .0016 * j, .135)
    const c = paint({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] } }, { local: at.toArray(), P: [at.x, at.y - .55, at.z], N: V(-.35, .45, .85).normalize().toArray(), fabric: [.95, 0, 0, 0], compression: 0,
      feature: hood ? [0, 1, 0, 0] : [1, .7, .7, 0], faceUV: hood ? [0, -8] : [.5, .75], portrait: () => [.77, .494, .362, 1], hasPortrait: 1,
      modelMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], viewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [-.05, -.3, -.5, 1]],
      cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1],
    }, { dFdx: pixel(0), dFdy: pixel(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, k) => k < 2 ? 1e-4 : 0) : 0 }).pixel()
    seen.push(.2126 * c[0] + .7152 * c[1] + .0722 * c[2])
  }
  assert(seen.every(Number.isFinite))
  return seen
}
// What the eye takes for wet are the highlights, the brightest tenth.
const gleam = (list: number[]) => mean(list.toSorted((a, b) => b - a).slice(0, list.length / 10))
const mean = (list: number[]) => list.reduce((a, b) => a + b) / list.length
const moved = (a: number[], b: number[]) => mean(a.map((v, i) => Math.abs(v - b[i])))
for (const hood of [false, true]) {
  const part = hood ? 'hood' : 'forehead', shine = [.5, 4, 12, 30].map(age => gleam(look(age, hood)))
  const early = moved(look(.8, hood), look(1, hood)), dry = moved(look(30, hood), look(30.2, hood))
  console.log(`${part}: light ${shine.map(v => v.toFixed(3)).join(' → ')} at .5, 4, 12 and 30 s · water moves ${early.toFixed(4)} early, ${dry.toFixed(4)} late`)
  expect(shine.every((v, i) => !i || v < shine[i - 1]) && shine[0] > 1.05 * shine[3], `the wet shine of the ${part} does not dry (${shine.map(v => v.toFixed(3)).join(' ')})`)
  expect(early > .003 && dry < early / 8, `no water runs down the ${part}`)
}
assert.deepEqual(failed, [])
