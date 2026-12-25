import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from 'three'
import { sites } from '../src/world.ts'
import { shortcuts, matchesSite, tileIndex, previewTarget } from '../src/destinations.ts'
import { demo } from '../src/film.ts'
import { Dive, range } from '../src/engine.ts'
import { landmarks } from '../src/landmarks.ts'
import { cliff, fishSchool, releaseTree } from '../src/scene.ts'
import { benthos, optics } from '../src/seascape.ts'
import { littoral } from '../src/littoral.ts'
import { schools } from '../src/ecology.ts'
import { chamber } from '../src/architecture.ts'
import { shoreDepth } from '../src/habitat.ts'
import { coastalDepth } from '../src/bathymetry.ts'
import { Sea, waterTexture } from '../src/ocean.ts'
import { packaged } from './packaged.ts'
const real = sites.filter((x) => !x.pool)
assert.equal(real.length, 71)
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
  [2, 1, 1, 1, 3, 3, 3, 2, 4],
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
  [30, 31, 70],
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
  const bg = [30, 31, 70, 71].includes(s.id) ? s.hero : s.id < 4 ? 'locations' : 'places' + (1 + Math.floor(tileIndex(s.id) / 9))
  assert(packaged(bg), bg)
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
  if (s.pool) continue
  if (!s.indoor) {
    assert(schools[s.id],s.name)
    assert(optics[s.id] || [30,31,70].includes(s.id),s.name)
  }
  for (const low of [true, false]) {
    const scene = new T.Scene(),
      sea = Object.create(Sea.prototype)
    sea.mats = new Map()
    sea.u = {
      t: { value: 0 }, fade: { value: 0 }, dusk: { value: 0 },
      mirrorPass: { value: 0 }, lensPlane: { value: new T.Vector4(0, .115, 0, -1) },
    }
    // Renderer-independent geometry checks use the same material code without external images.
    sea.reefMaterial = () => new T.ShaderMaterial()
    const w: Partial<Pick<import('../src/scene.ts').DiveScene, 'chamber' | 'school' | 'animalPass' | 'shadows'>> & {
      scene: T.Scene, sea: typeof sea, low: boolean, dive: typeof d,
      bed?: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
    } = { scene, sea, low, dive: d }
    if (s.indoor) {
      chamber(w)
      assert(w.chamber.upper > 0 && w.chamber.upper < s.max)
      assert(w.chamber.radius > 2.5)
      assert(s.limit + 1.5 < s.max)
    } else {
      cliff(w)
      landmarks(w)
      const growth = benthos(w)
      const bank = littoral(w)
      const sandy = [0, 3, 9, 47].includes(s.id)
      assert.equal(!!bank?.userData.beach, sandy, s.name + ' sand sector')
      if ([1,3,7,25,28,41].includes(s.id)) assert(growth, s.name)
      if (bank) {
        assert(bank.layers.isEnabled(1))
        const {uniforms} = bank.material as T.ShaderMaterial
        assert.equal(uniforms.lensPlane, sea.u.lensPlane)
        assert.equal(uniforms.mirrorPass, sea.u.mirrorPass)
        const points = bank.geometry.attributes.position
        const beach = bank.userData.beach as T.Vector4 | undefined
        let bed = 0, left = 0, right = 0
        for(let i=0;i<points.count;i++){
          const x = points.getX(i), y = points.getY(i), z = points.getZ(i)
          assert(Math.hypot(x,z)>16 && Number.isFinite(y),'Shoreline inside swim area')
          if (!beach) continue
          const a = Math.atan2(x, -z)
          // Leave a short transition where boulders run out into sand.
          if (a > beach.x + .12 && a < beach.y - .12) {
            assert(y < -.028, s.name + ' raised breakwater in front of beach')
            bed++
          }
          if (a < beach.x) left = Math.max(left, y)
          if (a > beach.y) right = Math.max(right, y)
        }
        if (sandy) assert(bed > 110, s.name + ' missing submerged edge')
        if (s.id === 0) {
          assert(left > .75 && right > .75, 'missing limestone shoulders')
          // From a low camera both inlets must stay open to the sea.
          const ray = new T.Raycaster()
          for (const centre of [-.813, 1.09]) for (const da of [-.015, 0, .015]) {
            const a = centre + da
            ray.set(new T.Vector3(0, .005, 0), new T.Vector3(Math.sin(a), 0, -Math.cos(a)))
            assert.equal(ray.intersectObject(bank, false).length, 0, 'boulders closed an inlet')
          }
          assert(bank.geometry.index.count / 3 < (low ? 5000 : 10000), 'shore triangle budget')
        }
      }
      if (s.id === 40) {
        const wall = scene.children.find(o=>o instanceof T.InstancedMesh && o.count===216)
        assert(wall instanceof T.InstancedMesh)
        const m = new T.Matrix4()
        for(let i=0;i<wall.count;i++){
          wall.getMatrixAt(i,m)
          assert(m.elements[13]+m.getMaxScaleOnAxis() < -.3, 'Molokini basalt broke the waterline')
        }
      }
    }
    fishSchool(w)
    assert.equal(!!w.school, !s.indoor || s.design?.style === 'aquarium', 'Wildlife at ' + s.name)
    assert.equal(!!waterTexture(s.water), s.water === 'kelp', 'A picture behind open water at ' + s.name)
    if (s.water === 'kelp') {
      const backdrop = waterTexture(s.water)
      assert.notEqual(backdrop, s.hero, 'The menu close-up has a fish baked in')
      assert(existsSync(new URL('../docs/assets/' + backdrop + '.webp', import.meta.url)))
      const fish = scene.getObjectByName('Garibaldi')
      assert(fish instanceof T.InstancedMesh && fish.count > 0)
      const matrix = new T.Matrix4()
      const bounds = new T.Box3().setFromBufferAttribute(fish.geometry.attributes.position)
      const span = bounds.max.x - bounds.min.x
      for (const t of [0, 7.5, 20.1, 48]) {
        w.school(t, s.max)
        for (let i = 0; i < fish.count; i++) {
          fish.getMatrixAt(i, matrix)
          const length = span * new T.Vector3().setFromMatrixColumn(matrix, 0).length()
          assert(length >= 0.2 && length <= 0.3, s.name + ' garibaldi length ' + length)
          const [x, y, z] = new T.Vector3().setFromMatrixPosition(matrix).toArray()
          assert(Math.hypot(x, z + 0.49) > 1.4, 'Garibaldi too close to the line')
          assert(y < 0 && y > -s.max, 'Fish above surface or below the dive site')
        }
      }
    }
    if (s.id === 31) {
      assert.equal(s.water, 'open')
      assert.equal(s.vis, 6)
      assert.equal(target, 10)
      assert(w.bed && !w.bed.material.uniforms.rock)
      assert(sites[30].water === 'kelp', 'The Cove keeps its forest')
      const reefDepths = [10, 15, 20, 30, 65]
      for (const line of reefDepths) {
        assert(shoreDepth(0, -0.49, line) > line + 1.4, 'Buried the plate')
        assert(shoreDepth(0, -16, line) < shoreDepth(0, 16, line), 'Shore and offshore reversed')
        for (const z of [-14, -6, 0, 7, 15]) {
          const relief = shoreDepth(-8, z, line) - coastalDepth(31, line, -8, z)
          assert(Math.abs(relief) < 1.55, 'Local relief departed from the survey')
        }
      }
      for (let second = 0; second < 147; second++) {
        w.animalPass(second, 10)
        for (const p of w.shadows.slice(0, 2)) {
          const clearance = p.y + shoreDepth(p.x, p.z, target)
          assert(clearance > 0.3 && clearance < 0.5, 'Leopard shark left the bottom')
          assert(Math.hypot(p.x, p.z + 0.49) > 1.5, 'Shark too close to the line')
        }
      }
    }
    for (const t of [0, 7.5, 20.1]) {
      w.animalPass?.(t, 8)
      w.school?.(t, 9)
      scene.updateMatrixWorld(true)
      scene.traverse((obj) => {
        assert(obj.matrixWorld.elements.every(Number.isFinite), s.name)
        if (obj instanceof T.InstancedMesh) assert(obj.instanceMatrix.array.every(Number.isFinite))
      })
    }
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line)) return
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
