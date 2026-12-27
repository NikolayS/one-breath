// bun qa/opening.ts <site> <High|Low|Auto> [view] [mono] [night] [deep] [fog] [eyes]
// What a first visit asks of the graphics driver, counted without one. The
// time it takes depends on the computer. These numbers don't.
import assert from 'node:assert/strict'
import { downloaded, openPage, work } from './counting-gl.ts'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { demo, timeline } from '../src/film.ts'
import { outAtNight } from '../src/night-plan.ts'
import { torchPlan } from '../src/head-torch.ts'
import { mist } from '../src/mist.ts'
import { DiveScene } from '../src/scene.ts'
import { sites } from '../src/world.ts'

const [place = '1', quality = 'High', ...more] = process.argv.slice(2)
const id = Number(place), phone = quality === 'Low', view = Number(more.find(flag => /^\d$/.test(flag)) ?? 0), mono = more.includes('mono'), night = more.includes('night'), fog = more.includes('fog'), eyes = more.includes('eyes')
// Programs to link, builds behind the curtain, and for the worst frame of a
// dive draws and thousands of triangles. Then photographs in MB on the GPU
// and KB over the network, and KB sent again in a frame, such as the poses of
// the other divers. Raise a limit only for something players can see.
// The last to do so were the crown of water that the diver breaks through, one
// program, and hands without corners from close by, 900 triangles for a body.
type Limits = [programs: number, builds: number, draws: number, triangles: number, pictures: number, files: number, again: number]
const limits: Record<string, Limits> = {
  '1 High': [35, 66, 92, 289, 30, 2180, 4], '1 Low': [36, 36, 78, 145, 29, 2180, 2],
  '2 High': [29, 80, 71, 306, 36, 3480, .5], '2 Low': [30, 55, 52, 130, 36, 3480, .5],
  '24 High': [31, 58, 91, 270, 30, 2180, .5], '24 Low': [32, 32, 76, 149, 29, 2180, .5],
  '31 High': [28, 54, 73, 251, 30, 1900, 4.5], '31 Low': [30, 31, 54, 129, 30, 1900, 4],
  '39 High': [26, 49, 74, 275, 39, 2620, 3.5], '39 Low': [28, 29, 57, 126, 38, 2620, 3],
  '4 High': [20, 37, 42, 141, 20, 1740, .5], '4 Low': [20, 20, 36, 71, 20, 1740, .5],
}
const page = phone ? openPage(390, 844, 2) : openPage(1280, 720, 2)
const pool = id === 4, code = pool ? 'DYN' : 'CWT', target = pool ? 50 : more.includes('deep') ? Math.min(60, sites[id].limit) : 20
const state = { ...fresh(), quality, view, lighting: night ? 'Low light' : 'Daylight' }
if (mono) {
  state.owned.push('1-7')
  state.equipped[1] = '1-7'
}
const { perks } = loadout(state, events[code]), dive = new Dive({ code, site: sites[id], target, perks })
const world = new DiveScene(page.host, dive, state)
if (night) {
  assert.equal(world.sea.u.dusk.value, 1, 'Night did not fall')
  assert.equal(!!world.sea.diveLights, outAtNight(id, 0), 'Wrong night crew for the site')
}
await (world as { prepare?(wanted: () => boolean): Promise<boolean> }).prepare?.(() => true)
// The curtain rises on a picture that is there. Builds that are still queued
// would hold the first moments at the buoy.
assert.equal(work.queued, 0, 'The scene opens with draws still on their way')
await page.settle()
const label = [sites[id].name, quality, ...more].join(' · '), opening = { ...work }

// All photographs have arrived. A curtain that stays down now waits for one
// that nobody asked for, and only rises when its time runs out.
world.render(0)
assert(!world.opening, label + ' keeps the curtain down for nothing')

// The first picture must not stand still for a shader that is not linked yet.
// Everything is drawn as soon as the driver is done with it.
assert.deepEqual(work.late, [], label + ' stops the driver for an extension')
assert(work.waits <= 1, `${label} waits for ${work.waits} shaders one after another`)

// A driver builds the pool, the cloud and the kelp into every shader that asks
// whether they are there. Where they aren't, no shader may ask.
// By day the same goes for the evening. Only a cloud makes its own dusk.
const asks = new Set<string>(), { horizon, sea } = world
const drawn: any[] = horizon.materials.map((material: any) => ({ material }))
world.scene.traverse(object => drawn.push(object))
for (const material of drawn.map(object => object?.material)) {
  for (const [name, off] of [['dusk', !sea.cloud && !sea.u.dusk.value && material?.uniforms?.dusk === sea.u.dusk], ['isPool', !pool], ['kelpForest', id !== 39], ['shroud', id !== 2], ['skyOpening', id !== 1 && id !== 2]] as const)
    if (off && new RegExp(`uniform [^;]*\\b${name}\\b`).test((material?.vertexShader ?? '') + material?.fragmentShader)) asks.add(name)
}
assert.deepEqual([...asks], [], label + ' asks for what the place lacks')
// A fitted torch starts dark. Its beam has to survive the warm-up, while
// shallow daylight dives with no torch need no live lighting input.
const fitted = state.headTorch !== false && !!torchPlan(sites[id], target, sea.evening)
assert.equal(!!world.updateTorch, fitted, label + ' fitted the wrong torch')
const torch = new Set(drawn.map(o => o.material).filter(m => m?.uniforms?.torchSource === sea.u.torchSource))
const sources = [...torch].flatMap(m => [m.vertexShader, m.fragmentShader]).filter(s => /\btorchSource\b/.test(s))
assert(sources.length, label + ' has no torch shaders to check')
for (const source of sources)
  assert.equal(/uniform [^;]*\btorchSource\b/.test(source), fitted, label + ' has the wrong head torch program')

// From here on nothing may be left to build, through both crossings of the
// surface, at the plate and in the protocol. That would freeze the dive.
const late: string[] = [], lens = { waited: 0, luck: .97 }
// The lens can fog on a long wait. That takes a while, and by then it is ready.
if (fog) for (dive.lens = lens; lens.waited < 60; lens.waited += .1) {
  const before = { ...work }
  world.render(.1)
  if (mist(dive) && (work.programs > before.programs || work.pipelines > before.pipelines)) late.push(`fog after ${lens.waited.toFixed(1)} s`)
}
if (fog) assert(world.eyeMist?.dry.visible, 'No fog to look at')
// Whoever changes over to the diver's own eyes gets the drops on the glass then,
// one build in a frame, and nothing is left for the surface.
if (eyes) {
  assert(!world.paneUp && !work.late.length, 'The drops on the glass are built for a view from outside')
  world.switchView(2)
  world.render(1 / 60)
  assert(world.paneUp, 'Nobody asks for the drops on the glass')
  // The driver links in its own time, and no frame waits for it.
  for (let i = 0; world.paneUp.left && i < 120; i++) {
    const before = work.pipelines
    await new Promise(resume => setTimeout(resume))
    world.render(1 / 60)
    assert(work.pipelines - before <= 1, `${work.pipelines - before} builds in one frame for the drops on the glass`)
  }
  assert.equal(world.paneUp.left, 0, 'The drops on the glass are still on their way')
}
const reel = timeline({ ...demo(code, id, target, perks), ...(fog && { lens }) })
let draws = 0, triangles = 0, frames = 0, torchPower = 0
// People meet at the end, so the limits hold until the answer. Only the pool
// on High is counted up to the wall, where the water starts to mirror it all.
const counts = pool && !phone ? reel.finish : reel.end
for (let t = reel.start; t < reel.end; t += t > -.5 && t < 3 ? .1 : .5) {
  const before = { ...work }
  reel.sample(dive, t)
  world.time = t - reel.start
  world.render(0)
  frames++
  torchPower = Math.max(torchPower, sea.u.torchSource.value.w)
  if (work.programs > before.programs || work.pipelines > before.pipelines)
    late.push(`${t.toFixed(1)} s, lens at ${world.camera.position.y.toFixed(1)} m`)
  if (t >= counts) continue
  draws = Math.max(draws, work.draws - before.draws)
  triangles = Math.max(triangles, (work.triangles - before.triangles) / 1000)
}
assert.equal(torchPower > 0, fitted, label + ' has the wrong head torch power during the dive')
const counted: Limits = [opening.programs, opening.pipelines, draws, Math.round(triangles),
  Math.round(work.uploadBytes / 1e6), Math.round(downloaded() / 1024), Math.ceil(work.sentAgain / frames / 102.4) / 10]
console.log(label, JSON.stringify(counted))
assert.deepEqual(late, [], label + ' leaves shaders for the dive')
const most = limits[[id, quality].join(' ')]
if (most && !more.length) for (const [i, what] of ['programs', 'builds', 'draws', 'thousand triangles', 'MB of pictures', 'KB of files', 'KB sent again in a frame'].entries())
  assert(counted[i] <= most[i], `${label}: ${counted[i]} ${what}, at most ${most[i]}`)
process.exit(0)
