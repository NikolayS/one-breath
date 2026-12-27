// bun qa/first-visit.ts <site> <High|Low>
// Molokini, Es Vedrà and the walls off Sharm need more of the processor than
// other sites before they show. This counts, on a graphics context that draws
// nothing, what that work holds up. The first line also gives its time, which
// depends on the computer. bun qa/first-picture.ts <site> measures the whole
// wait in a real browser.
import assert from 'node:assert/strict'
import * as T from 'three'
import { openPage, work } from './counting-gl.ts'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { canvas } from '../src/islet-paint.ts'
import { islets } from '../src/islets.ts'
import { randGen, V } from '../src/ocean.ts'
import { beyond, indexed, rockAhead, rockAround, room } from '../src/reef-rock.ts'
import { DiveScene } from '../src/scene.ts'
import { sites } from '../src/world.ts'

const [place = '40', quality = 'High'] = process.argv.slice(2), id = Number(place), low = quality === 'Low', islet = islets[id]
const page = low ? openPage(390, 844, 2) : openPage(1280, 720, 2), state = { ...fresh(), quality, view: 0, lighting: 'Daylight' }
const dive = new Dive({ code: 'CWT', site: sites[id], target: 20, perks: loadout(state, events.CWT).perks }), label = sites[id].name + ' ' + quality

// Every time the land is painted: how many shaders the driver knew of by then.
const strokes: { programs: number, ms?: number }[] = []
if (islet) {
  const { work: paint } = islet
  islet.work = function (small, ms) {
    const { programs } = work, done = paint.call(this, small, ms)
    if (!ended) strokes.push({ programs, ms })
    ended = done
    return done
  }
}
let ended = false
const before = process.cpuUsage(), cpu = () => { const { user, system } = process.cpuUsage(before); return Math.round((user + system) / 1000) }
const world: any = new DiveScene(page.host, dive, state), asked = work.programs, setup = cpu()
assert(asked > 10, label + ' asks for no shaders')
if (islet) assert.equal(strokes.length, 0, label + ' paints the land before the driver has anything to do')
assert(await world.prepare(() => true))
console.log(`${label}: ${setup} ms of processor time before the driver has its shaders, ${cpu()} ms until the curtain`)
assert(!world.warmUp, label + ' leaves the warm-up unfinished')
// An early request for a cliff shader before the waterline goes in would
// link a second version that no draw ever uses.
const drawn = new Set(work.built.map(key => key.split('|')[0]))
assert.equal(drawn.size, asked, label + ' links a shader that never draws')
// One build of a program for each target. A small part without an attribute
// that others bring is a vertex of another shape, and costs a second one.
const builds = new Map<string, number>()
for (const pipeline of work.built) {
  const key = pipeline.split('|').slice(0, 4).join('|')
  builds.set(key, (builds.get(key) ?? 0) + 1)
}
const twice = [...builds].filter(([, times]) => times > 1).map(([key]) => key)
assert.deepEqual(twice, [], label + ' builds programs again for parts that lack an attribute')

if (islet) {
  // All of it behind the curtain, a little at a time while shaders link.
  assert(ended, label + ' leaves land to be painted during the dive')
  assert(strokes.every(({ programs }) => programs === asked), label + ' paints before every shader is asked for')
  assert(strokes.filter(({ ms }) => ms! < 20).length > 2, label + ' does not look after the driver while it paints')
  // The pixels don't depend on how the work was cut up.
  const { front, back, draw } = islet, { colour, form } = islet.picture(low)
  for (const ms of low ? [0, Infinity] : [Infinity]) {
    const brush = canvas(low, [front, back])
    draw(brush, low)
    while (!brush.work(ms));
    assert(Buffer.from(brush.colour).equals(Buffer.from(colour)) && Buffer.from(brush.form).equals(Buffer.from(form)), label + ' looks different when painted in one go')
  }
  // Whoever draws it without a warm-up still gets all of it.
  const { image } = world.horizon.image
  assert(image.data === colour && image.width * image.height * 4 === colour.length)
}
// Nothing of that size may reach the GPU once people are looking.
await page.settle()
const { uploadBytes, programs } = work
dive.start()
for (let i = 0; i < 40; i++) { dive.tick(1 / 60, true); world.render(1 / 60) }
assert(work.uploadBytes - uploadBytes < 200_000, `${label} uploads ${work.uploadBytes - uploadBytes} bytes after the curtain`)
assert.equal(work.programs, programs, label + ' links a shader after the curtain')

if (world.residents?.rocks) {
  // The short cuts through the rock find what a look at all of it finds.
  const { rocks } = world.residents, wall = rocks.find((o: any) => o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) as T.Mesh
  const { index, attributes: { position } } = wall.geometry, rng = randGen(4711), p = V(), normal = V(), other = V(), ways = [V(0, 0, 1), V(0, -1, 0)]
  wall.updateWorldMatrix(true, false)
  const at = new Float32Array(3 * position.count)
  for (let i = 0; i < position.count; i++) p.fromBufferAttribute(position, i).applyMatrix4(wall.matrixWorld).toArray(at, 3 * i)
  let found = 0, hits = 0
  for (let n = 0; n < 30; n++) {
    const middle = V(16 * (rng() - .5), -1 - 18 * rng(), 3 + 4 * rng()), reach = .6 + 4 * rng(), plain: number[] = []
    // At Dahab this mesh is the shallow Saddle, outside the Sharm wall's
    // sampling box. Centre the same random probes on its actual surface.
    if (id === 1) middle.fromArray(at, 3 * Math.floor(rng() * position.count))
    for (let i = 0; i < index!.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => 3 * index!.getX(i + k))
      if ([middle.x, middle.y, middle.z].some((v, k) => beyond(at[a + k], at[b + k], at[c + k], v, reach))) continue
      for (const k of [a, b, c]) plain.push(at[k], at[k + 1], at[k + 2])
    }
    const near = rockAround([wall], middle, reach, new Map())
    assert.deepEqual(near, plain, label + ': rock is missing')
    found += near.length / 9
    const cells = indexed(near.slice())
    for (let k = 0; k < 40; k++) {
      const from = middle.clone().add(V(rng() - .5, rng() - .5, -2 * rng())), way = ways[k] ?? V(rng() - .5, rng() - .5, rng()).normalize()
      const far = rockAhead(near, from, way, normal)
      assert.equal(rockAhead(cells, from, way, other), far, label + ': a ray misses the rock')
      if (far < Infinity) { hits++; assert(normal.equals(other)) }
      assert.equal(room(cells, from, .8), room(near, from, .8))
    }
  }
  assert(found > 300 && hits > 100, `${label}: only ${found} triangles and ${hits} hits to compare`)
}
console.log('PASS · first visit · ' + label)
