import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from 'three'
import { sites } from '../src/world.ts'
import { matchesSite, shortcuts } from '../src/destinations.ts'
import { schools } from '../src/ecology.ts'
import { studies } from '../src/field-study.ts'
import { asset } from '../src/media.ts'
import { data } from '../src/guide/content.ts'
import { outdoor } from '../src/conditions.ts'
import { offshore, offshoreRelief } from '../src/offshore.ts'
import { Dive } from '../src/engine.ts'
import { Sea } from '../src/ocean.ts'
import { luma, pictures } from './picture.ts'

const find = (query: string) => sites.filter(s => matchesSite(s, query)).map(s => s.id)

// A player can find the island under any of its names.
for (const query of ['Ibiza', 'Eivissa', 'Es Vedra', 'Es Vedrà', 'Balearic'])
  assert.deepEqual(find(query), [71], 'Search for ' + query)
assert(find('Spain').includes(71))
assert(shortcuts.includes('Ibiza'))

// A saved dive keeps only the number of its site, so none may move.
assert.equal(Bun.hash(sites.slice(0, 71).map(s => s.id + ':' + s.name + ':' + s.limit).join('|')).toString(16), '4144ab1d2504cbbe')
const site = sites[71]
assert.equal(site.name, 'Es Vedrà')
assert(outdoor(site) && studies[71].length >= 2)

// The picture on the card travels inside the program.
const picture = asset('assets/' + site.hero + '.webp')
const bytes = Buffer.from(picture.split(',')[1] ?? '', 'base64')
assert.match(picture, /^data:image\/webp;base64,/)
assert.equal(bytes.subarray(0, 4).toString() + bytes.subarray(8, 12), 'RIFFWEBP')
assert(!existsSync(new URL('../docs/assets/' + site.hero + '.webp', import.meta.url)))
assert(data['All sites'].find(s => s.venue === 71).photo.includes(picture), 'Field guide picture')

// Heights in the outline follow the Balearic survey: 388 m for the peak.
const { vedra, vedranell } = await import('../src/vedra.ts')
const { skyline } = await import('../src/islet-paint.ts')
const { islets } = await import('../src/islets.ts')
const top = (outline: typeof vedra) => Math.max(...outline.map(([, height]) => height))
assert(Math.abs(top(vedra) - 388) < 1)
assert(top(vedranell) < .45 * top(vedra))
for (const outline of [vedra, vedranell]) {
  assert.equal(outline[0][1] + outline.at(-1)[1], 0, 'The islet floats')
  assert(outline.every(([x, y], i) => y >= 0 && (!i || x > outline[i - 1][0])))
}
// Open water between the two, a steep west face and the notch before the needle.
assert(skyline(vedranell, -430) + skyline(vedra, -430) === 0)
assert(skyline(vedra, -208) > 330 && skyline(vedra, -268) < 190)
assert(skyline(vedra, 236) < 125 && skyline(vedra, 280) > 155, 'Missing the needle')
for (const low of [true, false]) {
  const { width, height, colour, form } = islets[71].picture(low)
  assert.equal(colour.length, width * height * 4)
  assert.equal(form.length, colour.length)
  assert(colour.some((v, i) => i % 4 === 3 && v === 255) && colour.some((v, i) => i % 4 === 3 && v === 0))
}

// Only animals that live in the Mediterranean.
const { shoalFish, gorgonianDepth, hollow } = await import('../src/vedra-reef.ts')
assert.deepEqual(schools[71].slice(0, 2), ['salema', 'twoband'])
for (const low of [true, false]) for (const target of [30, 55]) {
  const scene = new T.Scene(), sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, dusk: { value: 0 } }
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const dive = new Dive({ site, code: 'CWTB', target })
  const world: any = { scene, sea, low, dive, camera: new T.PerspectiveCamera(), school() {} }
  offshore(world)
  const wall = scene.getObjectByName('Offshore relief') as T.Mesh<T.BufferGeometry>
  const roots = (name: string) => {
    const mesh = scene.getObjectByName(name) as T.InstancedMesh | undefined, at = new T.Matrix4()
    return Array.from({ length: mesh?.count ?? 0 }, (_, i) => {
      mesh.getMatrixAt(i, at)
      return new T.Vector3().setFromMatrixPosition(at)
    })
  }
  // Seagrass needs light. Red gorgonians keep to the dark below 35 m.
  const grass = roots('Posidonia'), fans = roots('Red gorgonians')
  assert(grass.length >= (low ? 110 : 280), 'Bare shelf')
  assert(grass.every(p => p.y < -5 && p.y > -13), 'Seagrass out of its depth')
  assert(gorgonianDepth >= 35 && fans.every(p => p.y < -35), 'Gorgonians in the light')
  if (target === 55) assert(fans.length >= (low ? 20 : 40), 'Bare wall')
  let triangles = 0
  scene.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    triangles += o.geometry.index.count / 3 * (o instanceof T.InstancedMesh ? o.count : 1)
  })
  assert(triangles <= (low ? 12_000 : 56_000), triangles + ' triangles on the shoal')
  // The extra fish stay in the water, off the rock and away from the line.
  shoalFish(world)
  const ray = new T.Raycaster(), at = new T.Matrix4(), p = new T.Vector3()
  const casts = scene.children.filter(o => o instanceof T.InstancedMesh && !['Posidonia', 'Red gorgonians'].includes(o.name)) as T.InstancedMesh[]
  assert.equal(casts.length, 2)
  for (const t of [0, 9.3, 31, 64, 118]) {
    world.school(t, 20)
    for (const cast of casts) for (let i = 0; i < cast.count; i++) {
      cast.getMatrixAt(i, at)
      p.setFromMatrixPosition(at)
      assert(p.y < -1 && Math.hypot(p.x, p.z + .49) > 1.4, 'Fish on the line')
      ray.set(new T.Vector3(0, p.y, p.z), new T.Vector3(-1, 0, 0))
      const rock = ray.intersectObject(wall, false)[0]
      if (Math.abs(p.z) < 18 && rock) assert(p.x > rock.point.x + .12, 'Fish inside the rock at ' + p.toArray().map(x => x.toFixed(2)))
    }
  }
  if (target === 30 && !low) assert(hollow.depth > 20 && hollow.depth < 30)
}

// The wall runs on both ways until the haze takes it.
for (const low of [true, false]) {
  const { z } = new T.Box3().setFromBufferAttribute(offshoreRelief(71, low).attributes.position as T.BufferAttribute).max
  assert(z > 1.6 * site.vis, `The wall ends ${z.toFixed(0)} m to the side`)
}

// Broken rock with life on it, measured in the real scene. Drawn beds make the
// light change far more from top to bottom than along the wall.
const seen = await pictures([{ site: 71, depth: 12, yaw: -Math.PI / 2 }, { site: 71, depth: 22, yaw: -Math.PI / 2 }])
if (seen) for (const p of seen) {
  let down = 0, along = 0
  const cell = (x: number, y: number) => luma(p.mean([x, y, x + .01, y + .01]))
  for (let x = .08; x < .66; x += .02) for (let y = .08; y < .62; y += .02) {
    const here = cell(x, y)
    down += Math.abs(here - cell(x, y + .015)); along += Math.abs(here - cell(x + .015, y))
  }
  assert(down < 1.15 * along, `Beds drawn as lines: ${(down / along).toFixed(2)}`)
} else console.log('Es Vedrà · no browser, so nobody looked at the rock')

// Close by, the crust on the rock has no grain. Noise squashed along the axes
// of the world once drew it as rows of dashes. In every small patch, compare
// the light across and down: 1 is pure stripes, 0 has no direction.
const near = await pictures([{ site: 71, depth: 14, yaw: -1.9, zoom: 2.6 }], [960, 540])
if (near) {
  const [{ w, h, pixels }] = near, found: number[] = [], cell = 24
  const light = (x: number, y: number) => { const i = 4 * (y * w + x); return luma([pixels[i], pixels[i + 1], pixels[i + 2]]) }
  for (let top = Math.round(.05 * h); top + cell < .68 * h; top += cell) for (let left = 20; left + cell < .62 * w; left += cell) {
    let xx = 0, yy = 0, xy = 0
    for (let y = top; y < top + cell; y++) for (let x = left; x < left + cell; x++) {
      const across = light(x + 1, y) - light(x - 1, y), up = light(x, y + 1) - light(x, y - 1)
      xx += across * across; yy += up * up; xy += across * up
    }
    // Haze and smooth patches say nothing about the crust.
    if (xx + yy > 8 * cell * cell) found.push(Math.hypot(xx - yy, 2 * xy) / (xx + yy))
  }
  const middle = found.sort((a, b) => a - b)[found.length >> 1]
  assert(found.length > 100 && middle < .42, `The crust runs in rows: ${middle?.toFixed(2)} in ${found.length} patches`)
}

// Brown algae in the light, sponges in the shade and a cloud of damselfish.
const { shoalGrowth } = await import('../src/vedra-growth.ts')
for (const low of [true, false]) {
  const scene = new T.Scene(), sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, dusk: { value: 0 } }
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const world: any = { scene, sea, low, dive: new Dive({ site, code: 'CWTB', target: 55 }), camera: new T.PerspectiveCamera(), school() {} }
  offshore(world)
  shoalGrowth(world)
  const at = new T.Matrix4(), p = new T.Vector3(), ray = new T.Raycaster(), wall = scene.getObjectByName('Offshore relief')
  const roots = (name: string) => {
    const mesh = scene.getObjectByName(name) as T.InstancedMesh | undefined
    return Array.from({ length: mesh?.count ?? 0 }, (_, i) => (mesh.getMatrixAt(i, at), new T.Vector3().setFromMatrixPosition(at)))
  }
  const algae = roots('Brown algae'), sponges = roots('Sponges')
  assert(algae.length >= (low ? 120 : 320) && algae.every(p => p.y < -6 && p.y > -30), 'Algae out of the light')
  assert(sponges.length >= (low ? 50 : 130) && sponges.every(p => p.y < -9), 'Bare rock in the shade')
  let triangles = 0
  scene.traverse(o => { if (o instanceof T.Mesh) triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3 * (o instanceof T.InstancedMesh ? o.count : 1) })
  assert(triangles <= (low ? 30_000 : 105_000), triangles + ' triangles at Es Vedrà')
  const cloud = scene.children.filter(o => o.name === 'School') as T.InstancedMesh[]
  assert(cloud.reduce((n, f) => n + f.count, 0) >= (low ? 40 : 90), 'Few damselfish')
  for (const t of [0, 9.3, 31, 64, 118]) {
    world.school(t, 20)
    for (const f of cloud) for (let i = 0; i < f.count; i++) {
      f.getMatrixAt(i, at)
      p.setFromMatrixPosition(at)
      assert(p.y < -1 && Math.hypot(p.x, p.z + .49) > 1.4, 'Damselfish on the line')
      ray.set(new T.Vector3(0, p.y, p.z), new T.Vector3(-1, 0, 0))
      const rock = ray.intersectObject(wall, false)[0]
      if (rock) assert(p.x > rock.point.x + .05, 'Damselfish inside the rock at ' + p.toArray().map(x => x.toFixed(2)))
    }
  }
}
console.log('Es Vedrà · outline, search names, card, broken rock, seagrass, algae, sponges, gorgonians and Mediterranean fish')
