// bun qa/clear-water.ts
// Clear sea by day against measured water. Smith and Baker (1981), table I,
// give the loss of downwelling light in the clearest ocean, close to Jerlov's
// type I: https://doi.org/10.1364/AO.20.000177
// Stambler (2005) measured 0.054 per metre for all visible light over the top
// 100 m of the Gulf of Aqaba and 1% of it at 86 m, so Dahab is nearly as clear:
// https://cris.bgu.ac.il/en/publications/bio-optical-properties-of-the-northern-red-sea-and-the-gulf-of-ei-2/
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Texture, TextureLoader } from 'three'
import { common, Sea } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { luma, pictures, type Picture, type Shot } from './picture.ts'
import { shader } from './shader.ts'

const failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const text = (c: number[]) => '(' + c.map(Math.round).join(', ') + ')'
const measured = { blue: .0176, green: .0568 } // 460 and 540 nm

const load = TextureLoader.prototype.load
TextureLoader.prototype.load = () => new Texture()
const water = shader(common)
// Mean display colour of open water at one angle. A lens at rest just under
// the surface belongs to a swimmer who lies there and looks down.
function look(id: number, depth: number, pitch: number, hour = 0) {
  const sea = new Sea(new Scene(), sites[id]), camera = new PerspectiveCamera(), a = pitch * Math.PI / 180
  const lens = depth || .07
  camera.position.y = -lens
  sea.evening = sea.u.dusk.value = hour
  Object.assign(sea, { adapted: depth ? 0 : 1 })
  sea.update(3, depth, camera)
  const run = water(sea.u, { cameraPosition: [0, -lens, 0], gl_FragCoord: [0, 0, 0, 1], viewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] })
  const views = Array.from({ length: 8 }, (_, i) => run.underwater([Math.cos(a) * Math.cos(i * Math.PI / 4 + .3), Math.sin(a), Math.cos(a) * Math.sin(i * Math.PI / 4 + .3)]))
  return [0, 1, 2].map(c => views.reduce((sum: number, v: number[]) => sum + 255 * v[c] / 8, 0))
}
try {
  // A display value falls with the 2.2nd root of the light, and an eye or a
  // camera that adapts gives part of that back. Nothing makes clear water
  // darker than measured, but the open sky does shrink over a hole.
  for (const id of [6, 8, 11, 40, 45]) {
    const [near, far] = [10, 40].map(depth => look(id, depth, 0)), rate = Math.log(near[2] / far[2]) / 30 * 2.2 / measured.blue
    console.log(`  ${sites[id].name.padEnd(17)} level at 10 and 40 m ${text(near)} ${text(far)} · blue is lost ${rate.toFixed(1)} times as fast as measured`)
    expect(rate < 1.6 && rate > .5, `${sites[id].name}: blue is lost ${rate.toFixed(1)} times as fast as in clear ocean water`)
    expect(far[2] / far[1] > 1.25 * near[2] / near[1], `${sites[id].name}: the water does not turn bluer with depth, ${text(near)} to ${text(far)}`)
  }
  const down = look(1, 0, -80), beside = look(1, 20, 0), twilight = look(1, 50, 0), glow = look(1, 77, 88)
  console.log(`  Dahab · face down at the surface ${text(down)} · level at 20 m ${text(beside)}, at 50 m ${text(twilight)} · overhead at 77 m ${text(glow)}`)
  expect(down[2] > 125 && down[1] > 55, 'The Blue Hole is dark from the surface at noon ' + text(down))
  expect(beside[2] > 145, 'No bright blue at 20 m ' + text(beside))
  expect(twilight[2] > 80, 'No blue twilight at 50 m ' + text(twilight))
  expect(glow[2] > 145, 'Hardly a glow above the diver at 77 m ' + text(glow))
  // Murky water, caves and California keep the light they have.
  const kept: [number, number, number[]][] = [[12, 20, [11, 51, 41]], [19, 20, [5, 42, 47]], [20, 20, [2, 48, 59]], [31, 10, [64, 115, 82]], [70, 9, [8, 72, 125]], [2, 15, [19, 66, 62]], [35, 20, [2, 24, 35]]]
  for (const [id, depth, was] of kept) {
    const now = look(id, depth, 0)
    expect(now.every((v, i) => Math.abs(v - was[i]) < 7), `${sites[id].name} at ${depth} m changed from ${text(was)} to ${text(now)}`)
  }
  for (const id of [0, 1, 40]) for (const depth of [6, 30]) expect(luma(look(id, depth, 0, 1)) < 22, `${sites[id].name} at night, ${depth} m: ${text(look(id, depth, 0, 1))}`)
} finally {
  TextureLoader.prototype.load = load
}

// The rock and the sun, in the real scenes.
const turn = Math.PI / 180, clear: Shot = { site: 1, target: 80 }
const shots: Shot[] = [{ ...clear, depth: 20, yaw: 1.1, pitch: -.12 }, { ...clear, depth: 50, yaw: 1.1, pitch: .1 }, { ...clear, depth: 20, up: true, yaw: -135 * turn, pitch: 60 * turn },
  { site: 0, target: 60, depth: 40, yaw: 1 }, { site: 0, target: 60, depth: 20, up: true, yaw: -135 * turn, pitch: 60 * turn }]
const taken = await pictures([...shots, ...shots.map(shot => ({ ...shot, quality: 'Low' as const }))], [360, 225])
if (!taken) console.log('NOT RENDERED · Clear water · no Chromium, see CHROME_BIN')
else for (const [q, quality] of ['High', 'Low'].entries()) {
  const part = taken.slice(q * shots.length)
  // The brightest hundredth of the picture, and how much its cells differ.
  // Cells overlap by half, or a fin at the edge of one would dim the sun.
  const cells = (p: Picture) => Array.from({ length: 39 * 19 }, (_, i) => p.mean([(i % 39) / 40, (i / 39 | 0) / 20, (i % 39 + 2) / 40, ((i / 39 | 0) + 2) / 20]))
  const brightest = (p: Picture) => cells(p).sort((a, b) => luma(b) - luma(a))[0]
  const side: [number, number, number, number] = [.55, .15, .95, .85]
  const [wall, deep, sun, deans, sun2] = part, at20 = wall.mean(side), at50 = deep.mean(side), chamber = deans.mean([.55, .5, .95, .95])
  const peaks = [sun, sun2].map(brightest)
  console.log(`  ${quality} · Dahab wall at 20 m ${text(at20)}, at 50 m ${text(at50)} · sun from 20 m ${peaks.map(text).join(' and at Dean’s ')} · Dean’s at 40 m ${text(chamber)}`)
  expect(at20[2] > 105 && luma(at20) > 58, `${quality}: the wall at 20 m is dark ${text(at20)}`)
  expect(at50[2] > 60 && luma(at50) > 24, `${quality}: the wall at 50 m is black ${text(at50)}`)
  for (const [i, name] of ['Dahab', 'Dean’s'].entries()) expect(Math.min(...peaks[i]) > 225, `${quality}: the sun over ${name} is dim from 20 m ${text(peaks[i])}`)
  expect(chamber[2] > 60, `${quality}: Dean’s is black at 40 m ${text(chamber)}`)
}
assert(!failed.length, failed.length + ' faults in clear water by day\n  ' + failed.join('\n  '))
console.log('PASS · Clear water · bright at 20 m, readable at 50 m, and murky water as it was')
