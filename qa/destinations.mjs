import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from '../docs/assets/three.module.min.js'
import { sites } from '../docs/world.js'
import { shortcuts, matchesSite, tileIndex, previewTarget } from '../docs/destinations.js'
import { demo } from '../docs/film.js'
import { Dive, range } from '../docs/engine.js'
import { landmarks } from '../docs/landmarks.js'
import { fishSchool, releaseTree } from '../docs/scene.js'
import { chamber } from '../docs/architecture.js'
import { Sea } from '../docs/ocean.js'
const real = sites.filter((x) => !x.pool)
assert.equal(real.length, 69)
assert.equal(findIndoor().length, 26)
function findIndoor() {
  return sites.filter((s) => s.indoor)
}
assert.equal(sites.filter((s) => matchesSite(s, 'deep pools')).length, 26)
assert.deepEqual(
  sites.filter((s) => matchesSite(s, '딥스테이션')).map((s) => s.id),
  [52],
)
assert.equal(sites.filter((s) => matchesSite(s, 'new pools')).length, 4)
assert.equal(sites[4].name, 'Competition Pool')
assert.equal(new Set(sites.map((x) => x.name)).size, sites.length)
const first = ['Dean’s Blue Hole', 'Blue Hole', 'Cenote Angelita', 'West Bay', 'Competition Pool']
assert.deepEqual(
  sites.slice(0, 5).map((s) => s.name),
  first,
)
const find = (q) => sites.filter((s) => matchesSite(s, q))
assert.deepEqual(
  shortcuts.map((q) => find(q).length),
  [2, 1, 3, 2, 3, 2],
)
assert.deepEqual(
  find("Dean's blue hole").map((s) => s.id),
  [0],
)
assert.deepEqual(
  find('deans blue hole').map((s) => s.id),
  [0],
)
assert.deepEqual(
  find('cancun cenotes').map((s) => s.id),
  [37, 38],
)
assert.deepEqual(
  find('cenotes tulum').map((s) => s.id),
  [2, 35, 36],
)
assert.deepEqual(
  find('San Diego').map((s) => s.id),
  [30, 31],
)
assert.deepEqual(
  find('FlorÍda').map((s) => s.id),
  [32, 33, 34],
)
assert.equal(new Set(sites.slice(4).map((s) => tileIndex(s.id))).size, sites.length - 4)
let meshes = 0,
  previews = 0
for (const s of sites) {
  assert.equal(sites[s.id], s)
  const bg = s.id < 4 ? 'locations' : 'places' + (1 + Math.floor(tileIndex(s.id) / 9))
  assert(existsSync(new URL('../docs/assets/' + bg + '.webp', import.meta.url)), bg)
  assert.match(s.source, /^https:\/\//)
  const code = s.pool ? 'DYNB' : 'CWTB',
    target = previewTarget(s),
    [lo, hi, step] = range(code, s.limit)
  assert(target >= lo && target <= hi && target % step === 0)
  const movie = demo(code, s.id, target, {})
  assert(movie.film.length > 20)
  const frame = movie.film.at(-1)
  assert.equal(frame[6], 6, s.name + ' preview never surfaces')
  if (!s.pool) assert.equal(frame[10], 1, s.name + ' missing tag')
  previews++
  const d = new Dive({ site: s, code, target })
  if (s.layer && s.drop) {
    d.d = s.layer + 3
    assert.equal(d.temperature, s.temp + s.drop)
  }
  if (!s.indoor && !s.feature && s.id > 1) continue
  for (const low of [true, false]) {
    const scene = new T.Scene(),
      sea = Object.create(Sea.prototype)
    sea.mats = new Map()
    sea.u = { t: { value: 0 }, fade: { value: 0 } }
    // Renderer-independent geometry checks use the same material code without external images.
    sea.reefMaterial = () => new T.ShaderMaterial()
    const w = { scene, sea, low, dive: d }
    if (s.indoor) {
      chamber(w)
      assert(w.chamber.upper > 0 && w.chamber.upper < s.max)
      assert(w.chamber.radius > 2.5)
      assert(s.limit + 1.5 < s.max)
    } else landmarks(w)
    fishSchool(w)
    for (const t of [0, 7.5, 20.1]) {
      w.animalPass?.(t, 8)
      w.school(t, 9)
      scene.updateMatrixWorld(true)
      scene.traverse((obj) => {
        assert(obj.matrixWorld.elements.every(Number.isFinite), s.name)
        if (obj.instanceMatrix) assert(obj.instanceMatrix.array.every(Number.isFinite))
      })
    }
    scene.traverse((obj) => {
      if (!obj.geometry) return
      const p = obj.geometry.attributes.position
      assert(p.array.every(Number.isFinite))
      if (obj.geometry.index) assert(obj.geometry.index.array.every((j) => j < p.count))
      meshes++
    })
    releaseTree(scene)
  }
}
console.log(
  'PASS · ' +
    previews +
    ' completed venue previews, ' +
    meshes +
    ' 3D meshes, legacy site IDs and regional filters',
)
