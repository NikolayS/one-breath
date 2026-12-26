// bun qa/low-skin.ts
// What only a close lens can see is not worked out on Low. Counts the
// dear steps (noise, exp and sin) of the game's own shader for one pixel of a hand
// and of the hood over the ear.
import assert from 'node:assert/strict'
import { openPage } from './counting-gl.ts'
import { Group, PerspectiveCamera, type ShaderMaterial } from 'three'
import { fresh, loadout } from '../src/equipment.ts'
import { Dive, events } from '../src/engine.ts'
import { V } from '../src/ocean.ts'
import { DiveScene } from '../src/scene.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

const page = openPage(390, 844, 2), failed: string[] = []
const work = (quality: string) => {
  const state = { ...fresh(), quality }, dive = new Dive({ code: 'CWT', site: sites[1], target: 20, perks: loadout(state, events.CWT).perks })
  const { sea } = new DiveScene(page.host, dive, state), suit = new Suit(new Group(), sea, {}, false), paint = shader((suit.mesh.material as ShaderMaterial).fragmentShader)
  const camera = new PerspectiveCamera(), p = V(0, -6, 0), pixel = 1.5e-4
  camera.position.copy(p).add(V(.03, .05, .42))
  camera.updateMatrixWorld()
  sea.update(3, 6, camera)
  const across = (axis: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, i) => i === axis ? pixel : 0) : 0
  const count = (at: number[], given: Record<string, number | number[]>) => {
    let steps = 0
    const counted = (f: (v: number) => number) => (v: number | number[]) => { steps++; return Array.isArray(v) ? v.map(f) : f(v) }
    paint({ ...suit.uniforms, headQ: { value: [0, 0, 0, 1] } }, {
      local: at, P: p.toArray(), N: [.05, .1, .99], compression: 0, faceUV: [0, -8], portrait: () => [.77, .494, .362, 1],
      modelMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], viewMatrix: camera.matrixWorldInverse.elements.reduce((m, v, k) => (m[k >> 2] = [...m[k >> 2] ?? [], v], m), [] as number[][]),
      cameraPosition: camera.position.toArray(), gl_FragCoord: [640, 360, 0, 1], ...given,
    }, {
      dFdx: across(0), dFdy: across(1), fwidth: (v: number | number[]) => Array.isArray(v) ? v.map((_, k) => k ? 0 : pixel) : 0,
      floor: counted(Math.floor), exp: counted(Math.exp), sin: counted(Math.sin),
    }).pixel()
    return steps
  }
  return {
    back: count([.51, .17, .27], { fabric: [.94, 1, 0, 0], feature: [0, .1, .5, 1] }),
    palm: count([.51, .15, .27], { fabric: [.94, 1, 0, 0], feature: [0, .1, .5, .05] }),
    hood: count([.075, .727, .046], { fabric: [.1, 0, 0, 0], feature: [0, 0, 0, 0], N: [.98, .1, .1] }),
  }
}
// As many as before any of this detail was there.
const most = { back: 23, palm: 23, hood: 16 }, low = work('Low'), high = work('High')
console.log('Dear steps for a pixel, Low:', low, '· High:', high)
for (const part of ['back', 'palm', 'hood'] as const) if (low[part] > most[part]) failed.push(`On Low a pixel of the ${part} takes ${low[part]} dear steps, ${most[part]} before`)
assert(high.back > low.back, 'High has lost the detail of the hand')
assert.deepEqual(failed, [])
process.exit(0)
