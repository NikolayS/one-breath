// bun qa/cenote-cloud.ts
// Angelita's bank, timber and hydrogen sulfide layer, without a GL context.
// The rendered cloud has its own browser check in qa/browser/cloud.ts.
import assert from 'node:assert/strict'
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Texture, TextureLoader, Triangle, Vector3 } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { daylightLeft, thermalBand, waterColumn } from '../src/layers.ts'
import { Sea } from '../src/ocean.ts'
import { releaseTree } from '../src/scene.ts'
import { landmarks } from '../src/landmarks.ts'
import { stirredField, Strata } from '../src/strata.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const profile = waterColumn(2)

// The optical layer follows the surveyed column. A change to the picture
// must not move the interface away from the depths in the field study.
{
  const { top, bottom } = thermalBand(sites[2])
  assert.equal(profile.salt - profile.half, top)
  assert.equal(profile.salt + profile.half, bottom)
  assert(profile.cloud > 29 && profile.cloud + profile.width < bottom)
}

function build(id: number, low: boolean) {
  const scene = new Scene()
  const stone = Object.assign(new MeshBasicMaterial({ side: DoubleSide }), { fragmentShader: '', uniforms: {}, defines: {} })
  const sea = { u: { layered: { value: 0 } }, rimMaterials: new Set(), reefMaterial: () => stone, mat: () => stone }
  const layer = new Strata({ scene, low, sea, dive: { site: { id }, target: 40 } }, waterColumn(id))
  scene.updateMatrixWorld()
  return { layer, scene, sea }
}

// Room to dive, and no more triangles than the two meshes replaced.
const line = new Vector3(0, 0, -.49)
for (const low of [false, true]) {
  const { layer: { bank } } = build(2, low)
  const tri = new Triangle(), near = new Vector3()
  let triangles = 0, clear = Infinity, where = 0
  bank.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return
    const { index, attributes: { position } } = mesh.geometry
    const n = index ? index.count : position.count
    triangles += n / 3
    for (const value of position.array) assert(Number.isFinite(value))
    for (let i = 0; i < n; i += 3) {
      const corners = [tri.a, tri.b, tri.c]
      let depth = 0
      corners.forEach((corner, k) => {
        corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld)
        depth -= corner.y / 3
        corner.y = 0
      })
      // The dive ends at 40 m. The lens may follow a little below.
      if (depth > 43) continue
      const range = tri.closestPointToPoint(line, near).distanceTo(line)
      if (range < clear) { clear = range; where = depth }
    }
  })
  const budget = low ? 9776 : 36312
  assert(triangles <= budget, triangles + ' triangles in the bank, over ' + budget)
  assert(clear > 2.1, 'Timber or soil ' + clear.toFixed(2) + ' m from the line at ' + where.toFixed(1) + ' m')
  console.log(low ? 'Low ' : 'High', triangles, 'triangles · nearest', clear.toFixed(2), 'm from the line at', where.toFixed(1), 'm')
}

// Follow whole dives through the layer. Twigs may cross a sight line, but
// the lens must never enter the soil or lose the diver behind the bank.
{
  const ray = new Raycaster(), aim = new Vector3(), way = new Vector3()
  let frames = 0, following = 0
  for (const [code, view, width, height, low] of [
    ['CWT', 0, 1512, 861, false], ['CWT', 1, 1512, 861, false], ['FIM', 0, 390, 844, true], ['CNF', 1, 390, 844, true],
  ] as const) {
    const { layer } = build(2, low), { bank } = layer
    const soil = bank.children.find((mesh) => mesh instanceof Mesh && mesh.material.defines?.SUBMERGED_REEF)
    assert(soil, 'Missing bank')
    const bounds = new Box3().setFromObject(soil)
    const w = cameraScene(view)
    Object.assign(w.host, { clientWidth: w.w = width, clientHeight: w.h = height })
    w.camera.aspect = width / height
    w.camera.updateProjectionMatrix()
    w.low = low
    const d = w.dive = new Dive({ code, target: 40, site: sites[2] })
    const movie = timeline(demo(code, 2, 40, {}))
    const previous = new Map<number, number>()
    for (let t = 0; t < movie.finish; t += view === 1 ? .25 : .9) {
      movie.sample(d, t)
      if (d.d < 19) continue
      w.time = t - movie.start
      for (const yaw of [0, -.78, .78]) for (const distance of yaw ? [1] : [.57, 1, 1.65]) {
        w.yaw = yaw
        w.distance = distance
        w.render(0)
        w.camera.updateMatrixWorld()
        w.player.root.getWorldPosition(aim)
        ray.far = way.subVectors(aim, w.camera.position).length()
        ray.near = 0
        ray.set(w.camera.position, way.normalize())
        frames++
        // A following lens loses the diver within the length of an arm or
        // two. It has to come in close before the cloud is between them.
        if (view === 1 && width > height && !yaw && distance === 1 && d.d > profile.cloud - .5 && d.d < profile.cloud + profile.width + 1.4)
          following = Math.max(following, ray.far)
        // Even a nearby lens can have the whole layer between it and
        // the diver. Follow both ways, including the longest phone boom.
        if (view === 1) {
          const lens = -w.camera.position.y
          assert(layer.found(lens, -aim.y) > .7,
            `${code} chase lost the swimmer at ${d.d.toFixed(1)} m, lens at ${lens.toFixed(1)} m, distance ${distance}`)
          if (!yaw) {
            const last = previous.get(distance)
            if (last !== undefined && d.d < d.target - 4)
              assert((lens - last) * (d.up ? -1 : 1) >= 0, 'Chase camera reversed at ' + d.d.toFixed(1) + ' m')
            previous.set(distance, lens)
          }
        }
        if (!ray.ray.intersectsBox(bounds)) continue
        const hit = ray.intersectObject(soil, false)[0]
        assert(!hit, [code, 'view', view, 'yaw', yaw, 'distance', distance, 'blocked at', d.d.toFixed(1), 'm'].join(' '))
      }
    }
  }
  assert(following > 1 && following < 3.2, 'The chase camera stays ' + following.toFixed(1) + ' m away in the cloud')
  console.log(frames, 'lens positions between 19 and 40 m · bank never in the way · chase camera within', following.toFixed(1), 'm in the cloud')
}

// The field repeats every few metres, so a seam would draw a line across
// the whole cloud.
{
  const texture = stirredField(), { data, width: n } = texture.image
  assert.equal(data.length, 4 * n * n)
  for (let channel = 0; channel < 4; channel++) {
    let inside = 0, across = 0, low = 255, high = 0, total = 0
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = data[4 * (i * n + j) + channel]
      low = Math.min(low, v)
      high = Math.max(high, v)
      total += v / (n * n)
      const right = Math.abs(v - data[4 * (i * n + (j + 1) % n) + channel])
      const down = Math.abs(v - data[4 * ((i + 1) % n * n + j) + channel])
      if (j === n - 1) across += right / (2 * n); else inside += right / (2 * n * (n - 1))
      if (i === n - 1) across += down / (2 * n); else inside += down / (2 * n * (n - 1))
    }
    assert(across < 1.6 * inside + .5, 'Seam in channel ' + channel + ': ' + across.toFixed(2) + ' against ' + inside.toFixed(2))
    assert(high - low > 120 && total > 90 && total < 165, 'Flat or clipped channel ' + channel)
  }
  const again = stirredField()
  assert.deepEqual(again.image.data, data)
  console.log('Stirred field tiles without a seam and bakes the same way twice')
}

// The soft shadow travels with the timber. Its density should agree
// across the two meshes, and the other cenotes need no extra texture.
function shade(id: number, low: boolean) {
  const { layer } = build(id, low)
  layer.setup({}, low)
  const shadow = layer.u.timber.value
  if (id !== 2) assert.equal(shadow, null)
  let released = false
  shadow?.addEventListener('dispose', () => { released = true })
  layer.dispose()
  if (!shadow) return 0
  assert(released, 'The bank shadow stayed resident after leaving the site')
  const { width, height, data } = shadow.image
  assert.equal(data.length, width * height)
  let sum = 0
  for (const c of data) sum += c
  return sum / (255 * data.length)
}
const fine = shade(2, false), coarse = shade(2, true)
console.log('Angelita projected shadow', fine, coarse)
assert(fine > .002 && fine < .25 && Math.abs(coarse/fine - 1) < .15)
shade(35, false)

// The dimple and the drawn column depend only on the pose. Scrubbing a
// replay must give the same water as playing it.
{
  const { layer } = build(2, true)
  layer.setup(layer.u ?? {}, true)
  const movie = timeline(demo('CWT', 2, 40, {}))
  const d = new Dive({ code: 'CWT', target: 40, site: sites[2] })
  const player = { root: { position: new Vector3() } }
  const wake = (t: number) => {
    movie.sample(d, t)
    player.root.position.set(.2, -d.d, 0)
    layer.stir({ player, dive: d })
    return layer.u.wake.value.clone()
  }
  const step = 1 / 60, record = []
  let push = 0, pull = 0
  for (let t = 0; t < movie.finish; t += step) {
    const now = wake(t), before = record.at(-1)
    if (before) assert(Math.abs(now.z - before.z) < .09 && Math.abs(now.w - before.w) < .06,
      'Wake jumped at ' + d.d.toFixed(2) + ' m')
    push = Math.min(push, now.z)
    pull = Math.max(pull, now.z)
    if (d.d < 18) assert(now.z === 0, 'Wake above the layer')
    record.push(now)
  }
  assert(push < -.3 && pull > .4, 'The swimmer leaves the layer undisturbed')
  for (let i = record.length - 1; i > 0; i -= 97) {
    const seek = wake(i * step).sub(record[i])
    assert(seek.length() < 1e-6, 'Seeking changed the wake')
  }
  console.log('Wake', push.toFixed(2), 'to', pull.toFixed(2), '· continuous, and the same after a seek')
}

// Daylight changes hands gradually in Angelita. The narrower caves keep
// the open-water light, and no site carries it back to the surface.
for (const id of [2, 35, 37]) {
  const { layer, sea } = build(id, true)
  let last = 0
  for (let depth = -1; depth < 42; depth += .02) {
    layer.active(depth)
    const now = sea.u.layered.value
    assert(now >= last && now - last < .012, 'Daylight stepped at ' + depth.toFixed(2) + ' m')
    if (id !== 2 || depth < 7) assert.equal(now, 0)
    last = now
  }
  if (id === 2) assert.equal(last, 1)
  assert.equal(layer.active(-.3), false)
  assert.equal(sea.u.layered.value, 0)
}

// Below the cloud it is night at any hour. The place of the lens alone
// decides, so it must be the same after a seek, continuous on the way
// through, and gone without a trace above the layer.
{
  const load = TextureLoader.prototype.load
  TextureLoader.prototype.load = () => new Texture()
  const scene = new Scene(), camera = new PerspectiveCamera()
  try {
    for (const id of [2, 35, 37, 36]) {
      const layer = waterColumn(id), sea = new Sea(scene, sites[id])
      const { dusk, fade, shroud } = sea.u
      assert.equal(shroud.value.w, layer ? 1 : 0)
      const at = (depth: number) => {
        camera.position.y = -depth
        sea.update(0, depth, camera)
        return [dusk.value, fade.value]
      }
      for (const hour of [0, .53, 1]) {
        sea.evening = dusk.value = hour
        const record = []
        for (let depth = -1; depth < 46; depth += .02) {
          const [now, faded] = at(depth), before = record.at(-1)
          assert(now >= hour - 1e-9 && now <= 1)
          if (!layer || depth < layer.cloud - .2) assert.equal(now, hour, 'Site ' + id + ' darkens at ' + depth.toFixed(1) + ' m')
          if (before) assert(now >= before[0] - 1e-9 && now - before[0] < .04 && Math.abs(faded - before[1]) < .03,
            'Site ' + id + ' steps at ' + depth.toFixed(2) + ' m')
          record.push([now, faded])
        }
        if (id === 2) assert(at(profile.cloud + profile.width + .8)[0] > .95, 'Daylight below the cloud at ' + hour)
        for (const i of [2200, 1500, 1620, 40, 1558, 0]) {
          const [now, faded] = at(-1 + .02 * i)
          assert(Math.abs(now - record[i][0]) < 1e-6 && Math.abs(faded - record[i][1]) < 1e-6, 'A seek changed the light')
        }
      }
    }
  } finally {
    TextureLoader.prototype.load = load
    releaseTree(scene)
  }
  // Display values back to light: under a thousandth is left of the day.
  const below = [31.4, 32.2, 33.5, 36, 40, 45].map(depth => daylightLeft(profile, depth) ** 2.2)
  assert.equal(daylightLeft(profile, 28), 1)
  assert(below[1] < .001 && below.every((v, i) => !i || v < below[i - 1]), 'Light below the cloud ' + below)
  console.log('Daylight below the cloud, per mille of the light above:', below.map(v => (1000 * v).toFixed(2)).join(' / '))
}

// The outline that a following lens may keep in the murk ends where the
// layer itself lies in between. Looking back up, the cloud has to be shut.
{
  const { layer } = build(2, true)
  let last = layer.found(26, 26)
  assert.equal(last, 1)
  for (let depth = 26; depth < 40; depth += .02) {
    assert(layer.found(depth, depth + .4) > .98)
    assert.equal(layer.found(depth, 27), layer.found(27, depth))
    const now = layer.found(27, depth)
    assert(now <= last + 1e-9 && last - now < .04, 'Outline steps at ' + depth.toFixed(2) + ' m')
    last = now
  }
  assert.equal(last, 0, 'The swimmer shows through the whole cloud')
}

// The driver starts on the shaders of the cloud before anything is drawn.
{
  const { layer, sea } = build(2, true)
  const asked: object[] = []
  layer.request({ sea, low: true, renderer: {
    domElement: { width: 960, height: 540 }, extensions: { has: () => true }, compile: (pass: object) => asked.push(pass) } })
  assert(asked.length === 2 && asked[0] === layer.soft && asked[1] === layer.quad)
  assert.equal(layer.buffer.width, 960)
}
// The upper cap of each volume must stay submerged. A cap through the
// surface depth buffer cuts a dark disc in the rays when seen from below.
for (const id of [32,33,35,37,38]) for (const low of [true,false]) {
  const scene = new Scene(), site = sites[id]
  const mat = () => new ShaderMaterial()
  const sea = { u: {}, rimMaterials: new Set(), reefMaterial: mat, mat }
  landmarks({ scene, low, sea, dive: { site, target: site.limit } })
  const lights = scene.getObjectsByProperty('name','Cavern sunlight')
  assert.equal(lights.length,1,site.name+' sunlight pass count')
  const volume = lights[0] as Mesh
  const top = new Box3().setFromObject(volume,true).max.y
  assert(top < -.2 && top > -1.1,site.name+' aperture at '+top+' m')
  assert(!(volume.material as ShaderMaterial).depthWrite)
  assert(volume.geometry.index.count/3 <= 100)
}
// In a narrow cave the day reaches the cloud through a small opening. The
// bright patch has to lie where the beams of the scene come down.
{
  const { layer: wide } = build(2, true)
  assert.equal(wide.reaches, 1)
  assert.equal(wide.foot.z, 0)
  for (const id of [35, 37]) {
    const scene = new Scene(), site = sites[id], cloud = waterColumn(id)
    const mat = () => new ShaderMaterial()
    const sea = { u: { layered: { value: 0 } }, rimMaterials: new Set(), reefMaterial: mat, mat }
    const layer = new Strata({ scene, low: false, sea, dive: { site, target: site.limit } }, cloud)
    assert(layer.reaches > .3 && layer.reaches < .7, site.name + ' lights its cloud by ' + layer.reaches.toFixed(2))
    landmarks({ scene, low: false, sea, dive: { site, target: site.limit } })
    scene.updateMatrixWorld()
    const feet: Vector3[] = [], axis = new Vector3()
    scene.traverse(item => {
      if (!(item instanceof Mesh) || !item.material.uniforms || item.name !== 'Cavern sunlight') return
      item.geometry.computeBoundingBox()
      const { min, max } = item.geometry.boundingBox, half = (max.y - min.y) * item.scale.y / 2
      axis.set(0, 1, 0).applyQuaternion(item.quaternion)
      const along = (-cloud.cloud - item.position.y) / axis.y
      if (Math.abs(along) <= half) feet.push(item.position.clone().addScaledVector(axis, along))
    })
    assert.equal(layer.foot.z > 0, feet.length > 0, site.name + ' has light without a beam, or a beam without light')
    if (!feet.length) continue
    const middle = feet.reduce((sum, foot) => sum.add(foot), new Vector3()).divideScalar(feet.length)
    const off = Math.hypot(middle.x - layer.foot.x, middle.z - layer.foot.y)
    assert(off < .5, site.name + ' lights the cloud ' + off.toFixed(2) + ' m beside its beams')
    console.log(site.name, '·', feet.length, 'beams land', off.toFixed(2), 'm from the middle of the patch · day on the cloud', (100 * layer.reaches).toFixed(0) + '%')
  }
}

// The unseen first draw must reach every hidden or distant mesh, and leave
// no trace in the renderer even when a driver gives up halfway.
for (const fail of [Infinity, 1, 2, 3]) {
  const { layer, scene, sea } = build(2, true)
  const far = new Mesh(layer.bank.children[0].geometry, new MeshBasicMaterial())
  far.position.set(0, 0, 500)
  const free = far.clone()
  free.frustumCulled = false
  scene.add(far, free)
  const start = {}, home = { x: 0, y: 0, z: 960, w: 540 }
  let target: unknown = start, port = home, draws = 0
  const reached = new Set<object | null>()
  const renderer = {
    domElement: { width: 960, height: 540 },
    extensions: { has: () => true },
    getViewport: () => home,
    setViewport: (x: number | typeof home, y = 0, z = 0, w = 0) => { port = typeof x === 'object' ? x : { x, y, z, w } },
    getRenderTarget: () => start,
    setRenderTarget: (next: unknown) => { target = next },
    compile: () => {},
    render(what: object) {
      if (++draws === fail) throw Error('lost')
      if (what !== scene) return
      reached.add(target === layer.buffer ? layer.buffer : null)
      assert(!far.frustumCulled, 'A distant mesh missed the first draw')
      const small = target ? layer.buffer.viewport : port
      assert.equal(small.z * small.w, 9)
    },
  }
  const prime = () => layer.prime({ renderer, scene, sea, low: true, camera: {} })
  if (fail === Infinity) {
    prime()
    assert.equal(reached.size, 2, 'Prime both the canvas and the layered target')
  } else assert.throws(prime, /lost/)
  assert.equal(target, start)
  assert.equal(port, home)
  assert(far.frustumCulled && !free.frustumCulled)
  assert.equal(layer.buffer.viewport.z, 960)
}
console.log('First draw covers both targets and restores the renderer')
console.log('Cenote cloud passed')
