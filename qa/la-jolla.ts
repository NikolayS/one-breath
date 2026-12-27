// Run with bun qa/la-jolla.ts from the repository root.
// Exercises the simulation geometry on both quality settings without a GPU.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from 'three'
import { sites } from '../src/world.ts'
import { Sea, V, common } from '../src/ocean.ts'
import { landmarks } from '../src/landmarks.ts'
import { habitat, shoreDepth } from '../src/habitat.ts'
import { coastalDepth, lineStation, shoresAngle, shoresView } from '../src/bathymetry.ts'
import { elevation } from '../src/assets/san-diego-dem.ts'
import { keyOver, pacificSwell, shoreViews } from '../src/horizon.ts'
import { ambientDusk } from '../src/head-torch.ts'
import { coastalView, coastLimit, coveBearing, coveSpan, pacificSky, shoreTravel } from '../src/pacific.ts'
import { coastMatte, coastPlates, matteStep } from '../src/coast-depth.ts'
import { SurfaceSwim, coastSites } from '../src/drift.ts'
import { plankton, releaseTree } from '../src/scene.ts'
import { ShelfLight, shelfEvening } from '../src/shelf-light.ts'
import { surfaceIndex } from '../src/window-optics.ts'
import { fitLanyard } from '../src/hardware.ts'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { ascentYaw } from '../src/broadcast.ts'
import { shoreAnimals } from '../src/wildlife.ts'

// Sample the actual lighting inputs in both directions without a wildlife
// callback. Replays can jump directly between the plate and the surface.
function checkShoresWater() {
  const load = T.TextureLoader.prototype.load
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  try {
    T.TextureLoader.prototype.load = () => new T.Texture()
    const sea = new Sea(scene, sites[31])
    const { tint, abyss, fog } = sea.u
    const shallow = abyss.value.clone()
    const near = tint.value.clone()
    const sample = (d) => {
      camera.position.y = -d
      sea.update(0, d, camera)
      for (const {value: c} of [tint, abyss]) {
        assert(c.g > Math.max(c.b, c.r), 'green shelf at ' + d + ' m')
      }
      return fog.value
    }
    const surface = sample(0)
    for (let d = 1; d <= sites[31].limit; d++) sample(d)
    assert(abyss.value.g < shallow.g && tint.value.g < near.g)
    assert(abyss.value.b / abyss.value.g > shallow.b / shallow.g)
    assert(sample(sites[31].layer) > surface * 1.15)
    sample(0)
    assert(abyss.value.equals(shallow) && tint.value.equals(near))
    // Casa Beach also uses the shelf geometry, without the Shores silt band.
    const casa = new Sea(scene, sites[70])
    casa.shelf = true
    const original = casa.u.abyss.value.clone()
    casa.update(0, 10, camera)
    assert(casa.u.abyss.value.equals(original))
  } finally {
    T.TextureLoader.prototype.load = load
    releaseTree(scene)
  }
}
checkShoresWater()

// The water column may run at a coarser resolution. A sample projected
// through it still needs to line up with the full-resolution view exactly.
function checkShelfLight(low) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(57, 1, .05, 160)
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = { sandyShelf: {value: 1}, t: {value: 0} }
  const world = { scene, camera, low, sea, dive: {site: sites[31]}, particles: undefined as T.Points | undefined, renderer: undefined }
  const mats = [sea.u, {...sea.u}, {}].map(uniforms => new T.ShaderMaterial({uniforms}))
  for (const m of mats) scene.add(new T.Mesh(new T.PlaneGeometry(), m))
  plankton(world)
  const grains = world.particles.geometry.attributes.position
  assert.equal(grains.count, low ? 960 : 3680)
  assert(grains.array.every(n => n >= -7 && n <= 7))
  const light = new ShelfLight(world, {value: new T.Vector2()}, {value: 0})
  assert(!sea.u.shelfLight && !mats[2].uniforms.shelfLight)
  // Unlike the bifins, the competition blade joins the scene on demand.
  const late = [sea.mat(0x222222), sea.laminate(0x181818, 0x00ffff, false)]
  for (const m of late) scene.add(new T.Mesh(new T.PlaneGeometry(), m))
  const body = {sea, waist: new T.Group(), kit: {}, lineFittings: {}}
  scene.add(body.waist)
  fitLanyard(body, 'waist')
  const strap = body.waist.getObjectByProperty('isMesh', true)
  assert(strap instanceof T.Mesh && strap.material instanceof T.ShaderMaterial)
  assert.equal(strap.material.uniforms.shelfLight.value, light.field.texture)
  for (const m of [...mats.slice(0, 2), ...late]) {
    assert.equal(m.uniforms.shelfLight.value, light.field.texture)
    assert.equal(m.uniforms.t, sea.u.t)
    assert.equal(m.defines.SHORES_LIGHT, 1)
  }
  const initial = {}
  let active = initial, calls = 0
  world.renderer = {
    domElement: {width: 390, height: 812},
    getRenderTarget: () => active,
    setRenderTarget: target => { active = target },
    render(quad) {
      assert.equal(active, light.field)
      assert(!quad.material.uniforms.shelfLight)
      calls++
    },
  }
  for (const [width, height] of [[390,812], [812,390], [3840,2160]]) {
    world.renderer.domElement = {width, height}
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    camera.position.set(1, -6, 3)
    camera.rotation.set(.57, calls * .56, -.35)
    light.render(world, false)
    assert.equal(active, initial)
    assert.equal(light.field.width, Math.min(264, Math.ceil(width / (low ? 10 : 6))))
    assert.equal(light.field.height, Math.ceil(height / Math.max(low ? 10 : 6, width / 264)))
    assert.deepEqual(light.scale.toArray(), [1 / width, 1 / height])
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const ray = V(x, y, 1).applyMatrix4(light.axes).normalize()
      const expected = V(x, y, 1).unproject(camera).sub(camera.position).normalize()
      assert(ray.distanceTo(expected) < 1e-10)
    }
    light.render(world, true)
    assert.equal(light.scale.x, 0)
  }
  assert.equal(calls, 3)
  let disposed = 0
  light.field.addEventListener('dispose', () => disposed++)
  light.field.texture.addEventListener('dispose', () => assert.fail('shared field freed by scene'))
  light.dispose()
  releaseTree(scene)
  assert.equal(disposed, 1)
}

function fixture(id, target, low) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {
    t: { value: 0 },
    fade: { value: 0 },
    sandyShelf: { value: 0 },
    tint: { value: new T.Color() },
    abyss: { value: new T.Color() },
  }
  sea.reefMaterial = () => new T.ShaderMaterial()
  const w = { zone: undefined as number | undefined, scene: new T.Scene(), sea, low, dive: { site: sites[id], target } }
  if (target) landmarks(w)
  else {
    w.zone = 3
    habitat(w)
  }
  return w
}

function geometry(w) {
  let triangles = 0,
    bytes = 0
  w.scene.traverse((o) => {
    if (!o.geometry) return
    // The kelp reads the light of the water in its vertex stage. Anything
    // only a pixel knows has to stay out of there, or it does not compile.
    for (const { vertexShader = '' } of [o.material].flat()) {
      const own = /#define VERTEX_LIGHT\b/.test(vertexShader)
      const stage = vertexShader.replace(/#ifdef VERTEX_LIGHT\n([^]*?)#else\n([^]*?)#endif/g, own ? '$1' : '$2')
      assert(!/\b(gl_FragCoord|gl_FragColor|discard|dFdx|dFdy|fwidth)\b/.test(stage), o.name + ' vertex stage')
    }
    const g = o.geometry
    triangles += ((g.index?.count ?? g.attributes.position.count) * (o.isInstancedMesh ? o.count : 1)) / 3
    for (const attr of Object.values((o.geometry as T.BufferGeometry).attributes)) {
      assert(attr.array.every(Number.isFinite), o.name + ' finite attributes')
      bytes += attr.array.byteLength
    }
    if (o.geometry.index) {
      bytes += o.geometry.index.array.byteLength
      const n = o.geometry.attributes.position.count
      assert(
        o.geometry.index.array.every((i) => i < n),
        o.name + ' face indices',
      )
    }
    if (o.instanceMatrix) {
      bytes += o.instanceMatrix.array.byteLength
      assert(o.instanceMatrix.array.every(Number.isFinite))
    }
  })
  if (!w.dive.target) return
  // Catch accidental multiplication of large meshes. This deliberately
  // counts all instances, even those hidden on the current frame.
  const limits = {
    30: [
      [175000, 5_000_000],
      [65000, 2_100_000],
    ],
    31: [
      [72000, 1_650_000],
      [43000, 1_050_000],
    ],
    70: [
      [80000, 1_200_000],
      [25000, 450_000],
    ],
  }
  const [tri, memory] = limits[w.dive.site.id][Number(w.low)]
  assert(triangles <= tri && bytes <= memory, w.dive.site.name + ' geometry regression')
}

function survey(w) {
  const { site, target } = w.dive
  const terrain = w.shoreFloor
  const tolerance = { 30: 2.89, 31: 1.58, 70: 0.29 }[site.id]
  for (let x = -15; x <= 15; x += 0.375)
    for (let z = -15; z <= 15; z += 0.375) {
      const d = terrain(x, z)
      const reference = coastalDepth(site.id, target, x, z)
      assert(Math.abs(d - reference) < tolerance, site.name + ' survey relief')
      if (Math.hypot(x, z + 0.49) < 1.05) assert(d > target + 1.8, site.name + ' plate clearance')
    }
  if (w.bed) {
    const p = w.bed.geometry.attributes.position
    for (let i = 0; i < p.count; i += 13) {
      assert(Math.abs(p.getY(i) + terrain(p.getX(i), p.getZ(i))) < 0.00001, 'terrain and camera agree')
    }
  }
}

// Check the projection against independent east/south samples, not a
// round trip through coastalDepth. Raster rows run south from the NW corner.
const pixels = Buffer.from(elevation, 'base64')
function axisCheck(id, target) {
  const line = lineStation(id, target)
  const at = (x, y) => {
    const b = pixels[(y - 90) * 340 + x - 80]
    return b < 128 ? b / 4 : b - 96
  }
  const origin = Math.floor(line.x)
  const f = line.x - origin
  for (const [east, south] of [
    [1, 0],
    [0, 1],
    [1, -1],
    [-2, 1],
    [0, 0],
  ]) {
    const a = at(origin + east, line.y + south)
    const b = at(origin + east + 1, line.y + south)
    const expected = a + (b - a) * f
    const x = -9.36 * east * line.cos + 11.09 * south * line.sin
    const z = -9.36 * east * line.sin - 11.09 * south * line.cos
    assert(Math.abs(coastalDepth(id, target, x, z) - expected) < 1e-7, 'DEM axes mirrored')
  }
}

function pinniped(w, seal) {
  const animal = w.scene.getObjectByName(seal ? 'Pacific harbor seal' : 'California sea lion')
  const fronds = w.scene.getObjectByName('Giant kelp')
  assert(animal?.isMesh)
  assert.equal(!!fronds?.isMesh, !seal)
  assert.equal(!!animal.material.defines.HARBOR_SEAL, seal)
  const bounds = new T.Box3().setFromBufferAttribute(animal.geometry.attributes.position)
  const length = bounds.getSize(V()).x
  assert(seal ? length > 1.4 && length < 1.7 : length > 1.7 && length < 1.95)
  const fin = animal.geometry.attributes.flipper
  const controls = new Set()
  for (let i = 0; i < fin.count; i++) controls.add(fin.getX(i))
  assert.deepEqual(controls, new Set([-2, -1, 0, 1, 2]))
  let prior,
    nearest = Infinity
  const duration = seal ? 36 : 32
  for (let frame = 0; frame <= duration * 60; frame++) {
    const t = frame / 60
    w.animalPass(t, 8)
    const p = animal.position
    const line = Math.hypot(p.x, p.z + 0.49)
    nearest = Math.min(nearest, line)
    assert(line > (seal ? 2.24 : 1.94) && p.y < -1 && p.y > -w.shoreFloor(p.x, p.z) + (seal ? 3 : 1))
    if (prior) assert(p.distanceTo(prior) * 60 < 2.8, animal.name + ' speed discontinuity')
    assert(animal.quaternion.toArray().every(Number.isFinite))
    prior = p.clone()
  }
  assert(nearest < 3.5)
  w.animalPass(9.7, 8)
  const sample = animal.position.clone()
  w.animalPass(12.6, 8)
  w.animalPass(9.7, 8)
  assert.deepEqual(sample.toArray(), animal.position.toArray(), 'rewind')
}

function casa(w) {
  assert.equal(w.sea.u.sandyShelf.value, 1)
  const slabs = w.scene.getObjectByName('Casa sandstone')
  assert(slabs?.isInstancedMesh)
  const pos = slabs.geometry.attributes.position,
    transform = new T.Matrix4(),
    p = V()
  for (let j = 0; j < slabs.count; j++) {
    slabs.getMatrixAt(j, transform)
    let highest = -Infinity,
      lowest = Infinity
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(transform)
      const h = p.y + w.shoreFloor(p.x, p.z)
      highest = Math.max(highest, h)
      lowest = Math.min(lowest, h)
      if (Math.hypot(p.x, p.z + 0.49) < 1.05) assert(-p.y > w.dive.target + 1.55)
    }
    assert(highest > 0 && lowest < 0, 'outcrop must intersect sand')
  }
  const uv = w.bed.geometry.attributes.uv
  let contacts = 0
  for (let i = 0; i < uv.count; i++) {
    assert(uv.getX(i) > 0.32 && uv.getX(i) <= 1)
    if (uv.getX(i) < 0.5) contacts++
  }
  assert(contacts > 20)
  pinniped(w, true)
}

function checkKelp(w) {
  const forest = w.scene.getObjectByName('Giant kelp')
  // Keep the whole moving patch in one draw and within 16-bit indices.
  assert(!Array.isArray(forest.material) && forest.geometry.groups.length === 0)
  assert(forest.geometry.index.array instanceof Uint16Array)
  const canopy = forest.geometry.attributes
  const { blade, position: p, uv } = canopy
  let caps = 0
  let base = 0, bladder = -1, lifted = 0, folded = 0, blades = 0, pairs = 0
  const end = V(), start = V()
  for (let i = 0; i < blade.count; i++) {
    const hue = blade.getY(i)
    if (hue < 0) continue // short ground cover
    const distance = Math.hypot(p.getX(i), p.getZ(i) + .49)
    if (hue > 2) {
      assert(p.getY(i) < .08 && p.getY(i) > -.18)
      assert(distance > 1.35, 'canopy crossed the line')
      caps++
      continue
    }
    assert(distance > 2.55, 'a stipe or blade has no room to sway beside the line')
    // Read one margin from base to tip. Near blades start at the end
    // of a modelled gas bladder, distant ones directly on a stipe.
    if (uv.getY(i) !== -1) continue
    if (uv.getX(i) === 0) {
      base = p.getY(i)
      if (bladder !== -1) {
        assert(hue < 1 && start.fromBufferAttribute(p, i).distanceTo(end.fromBufferAttribute(p, bladder)) < .012,
          'blade separated from its float')
        pairs++
        bladder = -1
      }
    } else if (uv.getX(i) === 1) {
      if (hue > 1) bladder = i
      else if (blade.getX(i) === 1) {
        blades++
        if (p.getY(i) > base + .09) lifted++
        if (p.getY(i) < base - .09) folded++
      }
    }
  }
  assert(caps > 1000)
  assert(pairs > 200 && bladder === -1 && blades > 950)
  assert(lifted > blades * .2 && folded > blades * .3, 'uniform blade direction')
}

// The strips stay cheap because the shader draws their round sections and
// their outlines. Check the data it relies on for every vertex.
function checkTissue(w) {
  const forest = w.scene.getObjectByName('Giant kelp')
  const { position: p, normal, uv, blade, trait } = forest.geometry.attributes
  assert(p.count <= (w.low ? 27220 : 62282), 'kelp vertices ' + p.count)
  assert(forest.geometry.index.count / 3 <= (w.low ? 26360 : 67608), 'kelp triangles')
  assert(forest.material.alphaToCoverage && !forest.material.transparent)
  const a = V(), b = V()
  let round = 0, tissue = 0, length = 0, widest = 0
  for (let i = 0; i < p.count; i++) {
    const seed = trait.getX(i)
    assert(Math.abs(a.fromBufferAttribute(normal, i).length() - 1) < .16, 'unusable normal or axis')
    if (seed === 0) {
      // Both edges share the centreline until the vertex shader opens them.
      if (uv.getY(i) === -1) {
        assert.equal(uv.getY(i + 1), 1)
        assert(a.fromBufferAttribute(p, i).distanceTo(b.fromBufferAttribute(p, i + 1)) < 1e-6)
      }
      const radius = trait.getW(i) * .04
      assert(radius > .002 && radius < .021, 'stipe or bladder radius ' + radius)
      assert.equal(blade.getX(i), 0)
      round++
      continue
    }
    tissue++
    if (uv.getY(i) !== -1 || blade.getY(i) < 0) continue
    if (uv.getX(i) === 0) length = widest = 0
    else {
      length += a.fromBufferAttribute(p, i).distanceTo(b)
      let j = i
      while (uv.getY(j) !== 1) j++
      widest = Math.max(widest, a.distanceTo(V().fromBufferAttribute(p, j)))
      if (uv.getX(i) === 1) {
        assert(length > .1 && length < 1.5, 'blade length ' + length)
        assert(widest < .32 && widest / length < .42, 'a paddle instead of a blade')
      }
    }
    b.fromBufferAttribute(p, i)
  }
  assert(round > 2000 && tissue > round)
}

function coveFloor(w) {
  checkKelp(w)
  checkTissue(w)
  const fish = w.scene.getObjectByName('California sheephead')
  assert(fish?.isInstancedMesh && fish.count === 3)
  const frame = new T.Matrix4(), prior = [V(), V(), V()], now = V(), face = V()
  for (let i = 0; i <= 900; i++) {
    w.animalPass(i / 10, 15)
    for (let k = 0; k < fish.count; k++) {
      fish.getMatrixAt(k, frame)
      now.setFromMatrixPosition(frame)
      const length = frame.getMaxScaleOnAxis()
      assert(length >= .34 && length <= .60)
      assert(now.y > -w.shoreFloor(now.x, now.z) + .33)
      if (i) {
        assert(now.distanceTo(prior[k]) < .107, 'sheephead velocity spike')
        const travel = prior[k].subVectors(now, prior[k]).normalize()
        face.set(1, 0, 0).transformDirection(frame)
        assert(face.dot(travel) > 0, 'sheephead swimming backwards')
      }
      prior[k].copy(now)
    }
  }
  w.animalPass(31, 15)
  const saved = fish.instanceMatrix.array.slice()
  w.animalPass(40, 15)
  w.animalPass(31, 15)
  assert.deepEqual(saved, fish.instanceMatrix.array)
  const floor = w.scene.children.filter(o => o.material?.defines?.COVE_FLOOR)
  const base = floor.find(o => !o.isInstancedMesh)
  const rocks = floor.find(o => o.isInstancedMesh)
  assert(base && rocks && floor.length === 2)
  // The floor shader depends on upward winding, a submerged patch and
  // a UV contact field registered to the stones, even at low detail.
  for (const o of floor) {
    assert.equal(o.material.side, T.FrontSide)
    assert(!o.layers.isEnabled(1), 'submerged terrain in surface reflection')
    const box = new T.Box3().setFromObject(o)
    assert(box.max.y < -10, 'Cove floor must stay below the surface layer')
  }
  const { uv, normal } = base.geometry.attributes
  for (let j = 0; j < uv.count; j++) {
    assert(normal.getY(j) > 0)
    assert(uv.getX(j) >= .319 && uv.getX(j) <= 1)
  }
  const grid = base.geometry.parameters.widthSegments
  const index = x => Math.round((x + 20) * grid / 40)
  const matrix = new T.Matrix4()
  const point = V(), local: T.Matrix4[] = []
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, matrix)
    point.setFromMatrixPosition(matrix)
    const k = index(point.z) * (grid + 1) + index(point.x)
    assert(uv.getX(k) < .95, 'contact shadow detached from rock')
    local.push(matrix.clone().invert())
  }
  // Circular shadows used to overlap across open slopes. Strong contact
  // shade belongs within two radii of a stone, measured in its own axes.
  for (let k = 0; k < uv.count; k++) if (uv.getX(k) < .65) {
    assert(local.some(inverse => point.fromBufferAttribute(base.geometry.attributes.position, k)
      .applyMatrix4(inverse).lengthSq() < 2.5 ** 2), 'open slope in deep contact shade')
  }
  assert.equal(uv.getX(0), 1)
  const stone = rocks.geometry.attributes
  for (let i = 0; i < stone.uv.count; i++) {
    const exposure = stone.uv.getX(i)
    assert(exposure >= .649 && exposure <= 1.171)
    if (stone.normal.getY(i) > .8) assert(exposure > 1.15)
  }
  // A portrait orbit used to put the lens inside three overlapping
  // boulders at the plate, even though it cleared the underlying DEM.
  if (w.dive.target === 15) {
    const eye = V(), aim = V(0, -15, -.49)
    const ray = new T.Raycaster()
    const dir = V()
    for (let i = 0; i < 180; i++) {
      const a = i * Math.PI / 90
      eye.set(5.96 * Math.sin(a), 0, 5.96 * Math.cos(a))
      eye.y = .57 - w.shoreFloor(eye.x, eye.z)
      const start = eye.y
      w.clearReef(eye, aim)
      assert(eye.y >= start && eye.y < -10)
      ray.far = eye.distanceTo(aim)
      ray.set(eye, dir.subVectors(aim, eye).normalize())
      assert.equal(ray.intersectObject(rocks, false).length, 0, 'Cove plate obscured by rock')
    }
  }
}

function surfaceTraffic(w) {
  const { scene, dive } = w
  const flock = scene.getObjectByName('Brown pelicans')
  const tandem = scene.getObjectByName('Tandem kayak')
  assert.equal(flock.count, 3)
  assert.equal(!!tandem, dive.site.id !== 70)
  const matrix = new T.Matrix4()
  const previous = [],
    point = V()
  // A complete orbit, including the angular wrap. Stay outside the
  // player's free-swim radius and keep the tips clear of the surface.
  for (let i = 0; i <= 1200; i++) {
    w.animalPass(i / 20, 0)
    assert(flock.visible)
    for (let j = 0; j < flock.count; j++) {
      flock.getMatrixAt(j, matrix)
      point.setFromMatrixPosition(matrix)
      assert(point.y > 1.2 && Math.hypot(point.x, point.z) > 20)
      if (previous[j]) {
        const speed = previous[j].distanceTo(point) * 20
        assert(speed > 6 && speed < 11)
      } else previous[j] = V()
      previous[j].copy(point)
    }
    if (tandem) {
      assert(tandem.visible && Math.hypot(tandem.position.x, tandem.position.z) > 35)
      assert(Math.abs(tandem.position.y) < 0.11)
    }
  }
  w.animalPass(22, 4)
  assert(!flock.visible && !tandem?.visible)
}

function shores(w) {
  const target = w.dive.target
  assert(!w.scene.getObjectByName('Giant kelp'))
  assert(!w.scene.getObjectByName('California sea lion'))
  assert(!w.scene.getObjectByName('California sheephead'))
  const shallow = target <= 15
  const dollars = w.scene.getObjectByName('Sand dollar bed')
  const crowns = w.scene.getObjectByName('Tube anemones')
  assert.equal(!!dollars, shallow)
  assert.equal(!!crowns, !shallow)
  const colony = shallow ? dollars : crowns
  assert(colony.isInstancedMesh && colony.count >= (shallow ? 75 : 4))
  const transform = new T.Matrix4(), anchor = V(), probe = new T.Raycaster()
  for (let i = 0; i < colony.count; i++) {
    colony.getMatrixAt(i, transform)
    anchor.setFromMatrixPosition(transform)
    probe.set(V(anchor.x, anchor.y + .5, anchor.z), V(0, -1, 0))
    const bed = probe.intersectObject(w.bed, false)[0]?.point
    assert(bed && Math.abs(bed.y - anchor.y) < (shallow ? .015 : .001), 'detached benthic colony')
  }
  const sharks = w.scene.getObjectsByProperty('name', 'Leopard shark')
  const fans = w.scene.getObjectByName('Canyon sea fans')
  assert.equal(sharks.length, target <= 15 ? 2 : 0)
  if (fans) {
    const m = new T.Matrix4(),
      p = V()
    for (let i = 0; i < fans.count; i++) {
      fans.getMatrixAt(i, m)
      p.setFromMatrixPosition(m)
      const d = w.shoreFloor(p.x, p.z)
      assert(d >= 19 && d <= 64)
      assert(Math.abs(p.y + d + 0.058) < 0.00001)
    }
  }
  for (let frame = 0; frame < 180; frame++) {
    w.animalPass(frame * 0.28, Math.min(target, frame * 0.28))
    for (const shark of sharks) {
      const p = shark.position
      const clearance = w.shoreFloor(p.x, p.z) + p.y
      assert(clearance > 0.3 && clearance < 0.5)
      assert(Math.hypot(p.x, p.z + 0.49) > 1.5)
    }
  }
}

// Replay the same dives as the phone viewer. Measure the projected body
// from snout to tail fork, excluding the header and transport controls.
// This checks framing only. Actual sightings depend on haze and occlusion.
function shelfPass(target: number, code: string, view: number) {
  const log = ascentDemo({ site: 31, target, code, system: 'AIDA' })
  const film = timeline(log)
  const world = cameraScene(view, log.kit)
  const { camera } = world
  const d = world.dive = new Dive({ code, site: sites[31], target, perks: log.kit, breath: log.breath })
  world.scene = new T.Scene()
  const material = new T.ShaderMaterial()
  world.sea.mat = () => material
  world.shadows = [V(), V(), V(), V()]
  world.sandHeading = [new T.Vector2(), new T.Vector2()]
  world.animalPass = shoreAnimals(world)
  const sharks = world.scene.getObjectsByProperty('name', 'Leopard shark')
  world.distance = view === 0 ? 1.01 : 1
  world.w = world.host.clientWidth = 390
  world.h = world.host.clientHeight = 764
  camera.aspect = world.w / world.h
  camera.updateProjectionMatrix()
  const turn = log.film.find(row => row[9] > 0)[9] / 100
  let run = 0, longest = 0
  // A first-person diver sees the bottom earlier than a side camera does.
  for (let i = -90; i <= 0; i++) {
    const time = turn + i / 15
    film.sample(d, time)
    world.time = time - film.start
    world.yaw = view === 0 && d.finnedDepth ? ascentYaw(d, film.finish - time, camera.aspect) : 0
    world.render(0)
    camera.updateMatrixWorld()
    const framed = sharks.some((shark: T.Object3D) => {
      if (!shark.visible) return false
      const ends = [V(.94, .01, 0), V(-1.04, 0, 0)].map(p => shark.localToWorld(p).project(camera))
      if (!ends.every(p => Math.abs(p.z) < 1 && Math.abs(p.x) < .98 && p.y < .72 && p.y > -.57)) return false
      const [a, b] = ends
      return Math.hypot((a.x - b.x) * world.w, (a.y - b.y) * world.h) / 2 > 53
    })
    run = framed ? run + 1 : 0
    longest = Math.max(longest, run)
  }
  releaseTree(world.scene)
  assert(longest >= 12, `${target} m ${code} view ${view} framed a shark for only ${longest} samples`)
  return longest
}

for (const view of [0, 2]) {
  const runs = [10, 15].flatMap(target => ['CWT', 'CWTB', 'FIM', 'CNF'].map(code => shelfPass(target, code, view)))
  console.log('PASS ·', view ? 'first person' : 'orbit', 'shark in frame, consecutive 15 Hz samples', runs.join(', '))
}

for (const low of [true, false]) {
  checkShelfLight(low)
  for (const id of [30, 31, 70])
    for (let line = 10; line <= sites[id].limit; line += 5) {
      const w = fixture(id, line, low)
      axisCheck(id, line)
      geometry(w)
      survey(w)
      if (line === 10) surfaceTraffic(w)
      if (id === 30) {
        pinniped(w, false)
        coveFloor(w)
      }
      if (id === 31) shores(w)
      if (id === 70) casa(w)
      releaseTree(w.scene)
    }
  const flats = fixture(31, 0, low)
  geometry(flats)
  const dollars = flats.scene.getObjectByName('Sand dollar bed')
  assert(dollars instanceof T.InstancedMesh && dollars.count > 100)
  const m = new T.Matrix4(),
    v = V()
  for (let i = 0; i < dollars.count; i++) {
    dollars.getMatrixAt(i, m)
    v.setFromMatrixPosition(m)
    assert(Math.abs(shoreDepth(v.x, v.z) + v.y) < 0.025)
  }
  releaseTree(flats.scene)
}

// Sweep the viewing cylinder across both joins and the back of the dome.
// Compare the angle correction used by shoreAngles with an independent
// ray hit in Cartesian coordinates. Horizontal motion must keep sea level
// fixed and the atlas mapping must remain monotone at grazing angles.
function checkView(id) {
  const offsets = new T.Vector4()
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
  const north = { 30: coveBearing, 31: 0.375, 70: -0.083 }[id]
  for (const radius of [0, 1.7, 15, 19, 120, 1000]) {
    for (let bearing = 0; bearing < 12; bearing++) {
      const a = (bearing * Math.PI) / 6
      coastalView(offsets, id, V(radius * Math.sin(a), 0.4, radius * Math.cos(a)))
      const near = Math.hypot(offsets.x, offsets.y)
      const far = Math.hypot(offsets.z, offsets.w)
      // Spectators stay well inside the cylinder however far they pull back.
      // The training float itself keeps its original, almost exact scale.
      assert(far <= near && near < coastLimit)
      if (radius <= 1.7) assert(near < .012, 'The coast slides beside the float')
      if (radius === 15) {
        assert(near > 0.035, 'No visible shoreline movement')
        if (id === 31) assert.equal(near, far, 'Pier separated from the cliffs')
        else assert(near > 2 * far, 'Foreground and distant town move together')
      }
      for (const [x, z] of [
        [offsets.x, offsets.y],
        [offsets.z, offsets.w],
      ]) {
        let last
        const step = Math.PI / 180
        for (let i = -180; i <= 180; i++) {
          const lon = i * step
          const dx = Math.sin(lon + north),
            dz = -Math.cos(lon + north)
          const side = dx * z - dz * x
          const range = Math.sqrt(1 - side * side) - (dx * x + dz * z)
          const angle = lon + Math.asin(side)
          const hitX = x + range * dx,
            hitZ = z + range * dz
          assert(Math.abs(Math.hypot(hitX, hitZ) - 1) < 1e-10)
          assert(Math.abs(wrap(Math.atan2(hitX, -hitZ) - north - angle)) < 1e-10)
          if (last != null) {
            const delta = wrap(angle - last)
            // Exact slope of the mapping at this offset, and never a fold.
            const offset = Math.hypot(x, z)
            assert(delta > (1 - offset) * .98 * step && delta < (1 + offset) * 1.02 * step, 'Coast folded during pan')
          }
          last = angle
          assert(range >= 1 - coastLimit && range <= 1 + coastLimit)
          // A fixed point on the shoreline must sample the same source
          // latitude from every viewing position, including sea level.
          for (const height of [-0.1, 0, 0.167]) {
            const latitude = Math.atan2(height, range)
            const source = Math.atan2(Math.sin(latitude) * range, Math.cos(latitude))
            assert(Math.abs(source - Math.atan(height)) < 1e-10)
          }
        }
      }
    }
  }
}
// Swimming in has to bring the shore closer all the way, without a lurch.
function checkApproach(id) {
  const offsets = new T.Vector4(), swim = new SurfaceSwim(new Dive({ code: 'CWTB', site: sites[id], target: 10 }))
  let last = 0, reach = 0
  for (let m = 0; m <= 32; m += .25) {
    coastalView(offsets, id, V(0, .4, -m), shoresView(10).shore)
    const near = -offsets.y
    assert(near >= last && near - last < .012, 'Shore lurches at ' + m + ' m')
    if (m <= 5) assert.equal(shoreTravel(id, m), m)
    last = near
  }
  assert(last > .42, sites[id].name + ' never draws near')
  for (let i = 0; i < 360; i++) {
    const a = i * Math.PI / 180, x = Math.sin(a), z = Math.cos(a)
    const edge = swim.edge(x, z)
    // Open water keeps the original circle. The kayak never comes inside 35 m.
    assert(edge >= 15 && edge <= 32)
    if (z > -.4) assert.equal(edge, 15)
    reach = Math.max(reach, edge)
  }
  assert.equal(reach, 32)
}
// Three nested distances. Hidden pixels must land on open scenery.
function checkMatte(id) {
  const { image } = coastMatte(id), { width: w, height: h } = image, data = image.data as Uint8Array
  assert.equal(w, Math.ceil(coastPlates[id].width / matteStep))
  assert(data.length < 720_000, 'coast matte memory')
  const seen = [0, 0, 0]
  let moved = 0
  for (let i = 0; i < data.length; i += 4) {
    assert(data[i] <= data[i + 1] && data[i + 1] <= data[i + 2], 'Nearer scenery missing from a farther mask')
    for (let k = 0; k < 3; k++) if (data[i + k] > 200) seen[k]++
    const shift = data[i + 3] - 128
    if (!shift) continue
    moved++
    const x = i / 4 % w + shift, row = Math.floor(i / 4 / w)
    assert(x >= 0 && x < w, 'Filled from outside the picture')
    assert.equal(data[4 * (row * w + x) + 3], 128, 'Palm filled from another palm')
  }
  assert(seen[0] > 2000 && seen[1] > seen[0] && seen[2] > seen[1])
  assert.equal(moved > 0, id === 31)
}
// The ray-traced deck joins the same two survey points as the painted bluff.
for (let target = 10; target <= 65; target += 5) {
  const { line: [x0, z0, x1, z1], end, base } = shoresView(target)
  assert(Math.abs(Math.hypot(x1 - x0, z1 - z0) - 1084 * .3048) < 1e-6)
  assert(Math.abs(Math.atan2(x0, -z0) - end) < 1e-9 && Math.abs(Math.atan2(x1, -z1) - base) < 1e-9)
}
for (const id of coastSites) {
  checkApproach(id)
  checkMatte(id)
}
// Protect the approach to the Cove from regressions to the generic cliffs.
// The tower spans columns 956–1044. Keep it and the beach stairs in the
// 39° vertical field at the default 0.236 rad orbit on a narrow phone.
const [cove, bay] = shoreViews(30)
assert.equal(cove.path, 'assets/la-jolla-cove.webp')
assert.equal(cove.path, 'assets/' + sites[30].hero + '.webp')
assert.equal(cove.horizon * 724, 497)
assert.equal(bay.path, 'assets/la-jolla-coast.webp')
const halfView = Math.atan(Math.tan(39 * Math.PI / 360) * 320 / 675)
const [park, bluffs] = shoreViews(31)
assert.equal(park.path, 'assets/kellogg-park.webp')
assert.equal(park.horizon * 724, 582)
assert.equal(bluffs.path, bay.path)
assert.notEqual(bluffs.strip, bay.strip)
// The wide ready camera has a narrower vertical field than portrait.
// Leave 2% of the half-width for the platform corners and the lens tilt.
const wideView = Math.atan(Math.tan(36 * Math.PI / 360) * 16 / 9 * .98)
for (let target = 10; target <= 65; target++) {
  const {base, end, shore} = shoresView(target)
  const parkBearing = -Math.atan2(83, shore + 96)
  for (const a of [base, end]) {
    assert(Math.abs(a + shoresAngle(target, false)) < halfView, 'Scripps Pier cropped in portrait')
    for (const aspect of [1.05, 4/3, 16/10, 16/9, 2]) {
      const half = Math.atan(Math.tan(36 * Math.PI / 360) * aspect * .98)
      assert(Math.abs(a + shoresAngle(target, true, aspect)) < half, 'Scripps Pier cropped at aspect ' + aspect)
    }
  }
  assert(Math.abs(parkBearing + shoresAngle(target, true)) < wideView, 'Shores station cropped')
}
for (const x of [924, 956, 1044, 1285]) {
  const bearing = coveBearing + (x / 2172 - .5) * coveSpan
  assert(Math.abs(bearing + .236) < halfView, 'Cove lookout or stairs cropped')
}
// One light at a time glitters on the water. It has to stand above the
// horizon, over the sea in the evening, and be out when the sun and moon swap.
function checkKeyLight() {
  const dir = V(), color = V()
  const seaward = { 30: 1.785, 31: Math.PI, 39: 1.24, 70: 2.54 }
  for (const id of [30, 31, 39, 70]) {
    let last = V(), bearing = V()
    for (let i = 0; i <= 1000; i++) {
      keyOver(id, 0, i / 1000, dir, color)
      assert(Math.abs(dir.length() - 1) < 1e-6 && dir.y > .04 && dir.y < .6)
      assert(Math.min(...color.toArray()) >= 0 && Math.max(...color.toArray()) <= 1)
      if (i) {
        if (dir.distanceTo(bearing) > .1) assert(color.length() < .02, 'light jumps while lit at ' + id)
        assert(color.distanceTo(last) < .05)
      }
      last.copy(color); bearing.copy(dir)
    }
    keyOver(id, 0, ambientDusk(sites[id], 'Dusk'), dir, color)
    assert(color.x > .9 && color.x > color.z * 2, 'warm evening light')
    assert(Math.abs(Math.atan2(dir.x, -dir.z) - seaward[id]) < 1e-6 || id === 31)
    keyOver(id, 0, ambientDusk(sites[id], 'Low light'), dir, color)
    assert(color.z > .7 && color.z > color.x, 'cool moonlight')
    assert(dir.z < 0, 'the moon stands on the shoreward side')
  }
  // Every other site keeps its own water.
  color.set(9, 9, 9)
  keyOver(0, 0, 1, dir, color)
  assert.equal(color.x, 9)
}
checkKeyLight()
// The low sun lights the waves at the Shores, which used to turn almost black
// at dusk. Run the formula of the shader itself, one colour channel at a time.
function checkLateWater() {
  const source = pacificSky.match(/vec3 lateWater\(vec3 body,float facing\)\{([^]*?)\n\}/)?.[1]
  assert(source, 'evening water not found')
  const channel = new Function('body', 'facing', 'dusk', 'atShores', 'i',
    'const mix=(a,b,u)=>a+(b-a)*u, clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));' + source
      .replace(/vec3\(([^()]*)\)/g, '[$1][i]').replace(/\bbody\b/g, 'body[i]').replace(/vec3 (\w+)=/g, 'const $1='))
  const late = (body, facing, dusk, shores = true) => [0, 1, 2].map(i => channel(body, facing, dusk, () => shores, i))
  const light = (c: number[]) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
  const near = (a, b, gap) => a.every((v, i) => Math.abs(v - b[i]) < gap)
  const evening = ambientDusk(sites[31], 'Dusk'), night = ambientDusk(sites[31], 'Low light')
  // How far the swell and the lean of the distant waves turn towards the sun.
  const sun = V(), color = V(), e = .01
  keyOver(31, 0, evening, sun, color)
  let most = 0
  for (let i = 0; i < 6000; i++) {
    const x = i * .37 % 41, z = i * .61 % 43, t = i * .083
    const dx = (pacificSwell(31, x + e, z, t) - pacificSwell(31, x - e, z, t)) / (2 * e)
    const dz = (pacificSwell(31, x, z + e, t) - pacificSwell(31, x, z - e, t)) / (2 * e)
    most = Math.max(most, sun.y - dx * sun.x - dz * sun.z)
  }
  assert(most > sun.y && most < .1, 'swell at ' + most)
  // Water in shade, a thin crest and the skyline, as they are by day.
  for (const body of [[.092, .246, .240], [.150, .362, .318], [.125, .300, .310]]) {
    const old = body.map((v, i) => v * [.66, .60, .66][i])
    let warmth = 0
    for (let facing = 0; facing <= most + .11; facing += .01) {
      const c = late(body, facing, evening)
      assert(light(c) > light(old) * 1.2, 'black water at dusk')
      assert(light(c) < light(body), 'brighter at dusk than by day')
      const green = c[1] / c[2] / (body[1] / body[2])
      assert(green >= 1 && c[1] > c[0] * 1.6, 'no longer green')
      assert(green < 1.15, 'neon green')
      assert(c[0] / c[2] > warmth, 'the low sun has to warm the water')
      warmth = c[0] / c[2]
      for (const dark of [.72, .91, night]) assert(near(late(body, facing, dark), old, 1e-9), 'night water changed')
      for (const dusk of [evening, night]) assert(near(late(body, facing, dusk, false), old, 1e-9), 'other sites changed')
    }
    for (let i = 1; i <= 1000; i++)
      assert(near(late(body, .1, i / 1000), late(body, .1, (i - 1) / 1000), .002), 'light jumps in the water')
  }
}
checkLateWater()
// Under water the evening kept the red and lost the green, so the first metres
// turned brown and almost black. Run the formula of the shader here as well.
function checkShelfEvening() {
  const { min, max, exp, sin, cos } = Math
  const mix = (a, b, u) => a * (1 - u) + b * u
  const smoothstep = (a, b, x) => { const u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u) }
  const weights = shelfEvening.match(/vec3 bright=vec3\((.*?)\)/)![1].split(',').map(Number)
  const light = (c: number[]) => c.reduce((sum, v, i) => sum + v * weights[i], 0)
  const share = shelfEvening.match(/lateSun\(float height\)\{([^]*?)\n\}/)![1]
  const body = shelfEvening.match(/vec3 shelfEvening\([^)]*\)\{([^]*?)\n\}/)![1]
    .replace(/const vec3 bright=.*/, '').replace(/dot\((\w+),bright\)/g, 'light($1)').replace(/water\.g/g, 'water[1]')
    .replace(/\b(water|dark)\b(?![)[])/g, '$1[i]').replace(/vec3\(([^()]*)\)/g, '[$1][i]').replace(/vec3 (\w+)=/g, 'const $1=')
  const channel = new Function('water', 'dark', 'height', 'sun', 'dusk', 'i', 'exp', 'max', 'mix', 'smoothstep', 'light',
    `const lateSun=height=>{${share}};${body}`)
  const evening = (water, dark, height, sun, dusk) =>
    [0, 1, 2].map(i => channel(water, dark, height, sun, dusk, i, exp, max, mix, smoothstep, light))
  const dusk = ambientDusk(sites[31], 'Dusk'), day = 1 - .79 * .5 * dusk
  // Water measured by day, less the share that every evening takes: down and
  // away from the light, up from 3.5 m, and against the sun near the surface.
  // Each with the part of the sky and the range of sun that this view can see.
  const views: [number[], number, number[]][] =
    [[[.114, .232, .188], .05, [0, .12]], [[.222, .390, .294], .9, [.35, .55]], [[.24, .46, .35], .8, [.9, 1.35]]]
  for (const [water, vertical, suns] of views) {
    const dark = height => water.map((v, i) => v * [.8, .57, .57][i] + [.11, .048, .028][i] * exp(-.083 * height) * vertical)
    for (const sun of suns) for (const hour of [.37, dusk]) {
      let last = Infinity, warmth = Infinity
      for (let height = 0; height <= 60; height += .05) {
        const old = dark(height), c = evening(water, old, height, sun, hour), seen = light(c)
        assert(seen < last + 1e-9 && (last === Infinity || last - seen < .004), 'light jumps at ' + height)
        last = seen
        if (height <= 3.6) {
          // Only straight at the sunset may the gold catch up with the green.
          assert(c[1] > c[0] * (sun < .6 ? 1.15 : 1) && c[1] > c[2] * 1.15, 'the sea is green, not brown: ' + c)
          assert(seen > light(old) * 1.2 && seen > .17, 'black water at dusk')
          if (sun < .6) assert(seen < light(water) / day * .92, 'as bright as by day')
          // Red goes first.
          assert(c[0] / c[1] <= warmth + 1e-9, 'red outlasts the green')
          warmth = c[0] / c[1]
        } else if (height >= 12) assert(Math.abs(seen - light(old)) < 1e-9, 'darkness of the depths changed')
        if (height >= 20) assert.deepEqual(c, old)
        for (const night of [.57, .72, .91, 1]) assert.deepEqual(evening(water, old, height, sun, night), old, 'night changed')
      }
      if (sun) {
        const near = evening(water, dark(.5), .5, sun, hour), away = evening(water, dark(.5), .5, 0, hour)
        assert(near[0] / near[2] > away[0] / away[2] && light(near) > light(away), 'no sunset in the water')
      }
    }
  }
  // Other places never see any of it, and here it is skipped by day.
  assert(common.includes(shelfEvening) && common.includes('if(dusk>0. && dusk<.57)evening=shelfEvening('))
  assert(!common.replace(/#ifdef SHORES_LIGHT[^]*?#endif/g, '').includes('shelfEvening'))
  // The light comes from the sun above the horizon, on the line and in the
  // wildlife camera, where the panorama is turned. It enters as low as it can.
  const sea = { u: {}, shelfLight: undefined }, north = { value: 0 }
  const shelf = new ShelfLight({ sea, camera: new T.PerspectiveCamera(), scene: new T.Scene() }, { value: new T.Vector2() }, north)
  assert.equal(shelf.quad.material.uniforms.north, north)
  const source = shelf.quad.material.fragmentShader
  const seaward = new Function('north', 'sin', 'cos', `return [${source.match(/vec2 seaward=vec2\((.*?)\);/)![1]}]`)
  const sun = V(), color = V()
  for (const turn of [0, -Math.PI / 2, .7]) {
    keyOver(31, turn, dusk, sun, color)
    const [x, z] = seaward(turn, sin, cos), flat = Math.hypot(sun.x, sun.z)
    assert(Math.hypot(x - sun.x / flat, z - sun.z / flat) < 1e-9, 'light from the wrong side')
    const lean = flat / surfaceIndex(sites[31]), slope = lean / Math.sqrt(1 - lean * lean)
    assert(Math.abs(+source.match(/([\d.]+)\*seaward/)![1] - slope) < .02, 'light bent the wrong way')
  }
  // The beams turn upright on the way out of the last light. Seen from the
  // lens they may not pass faster than when a diver sinks through real ones.
  const glsl = (name, args) => new Function(...args, 'i', 'smoothstep', 'return ' + source.match(`vec2 ${name}=(.*?);`)![1]
    .replace(/vec2\((-?[\d.]+,-?[\d.]+)\)/g, '[$1][i]').replace(/\b(seaward|turn)\b/g, '$1[i]')
    .replace(/(ray|eye)\.xz/g, '0').replace(/min\(eye\.y,0\.\)/g, '-height').replace(/ray\.y/g, 'up'))
  const lateSun = new Function('height', 'dusk', 'smoothstep', share), turn = glsl('turn', ['seaward', 'dusk', 'height', 'lateSun'])
  // Where the beam that a view meets four metres away came in.
  const across = glsl('across', ['up', 'turn']), lens = glsl('lens', ['height'])
  const beams = (range, up, height, turn, i, smoothstep) => lens(height, i, smoothstep) + range * across(up, turn, i, smoothstep)
  const at = (height, up) => [0, 1].map(i => beams(4, up, height,
    [0, 1].map(k => turn(seaward(0, sin, cos), dusk, height, h => lateSun(h, dusk, smoothstep), k, smoothstep)), i, smoothstep))
  for (let height = 0; height < 20; height += .1) for (const up of [-.8, -.3, 0, .3, .8]) {
    const [a, b] = [at(height, up), at(height + .01, up)]
    assert(Math.hypot(b[0] - a[0], b[1] - a[1]) / .01 < 1.2, 'beams sweep past the diver at ' + height)
  }
  shelf.dispose()
}
checkShelfEvening()
for (const id of [30, 31, 70]) {
  checkView(id)
  for (const { path } of shoreViews(id)) assert(existsSync(new URL('../docs/' + path, import.meta.url)))
  let max = 0,
    previous = 0
  for (let i = 0; i < 7200; i++) {
    const time = i / 60,
      h = pacificSwell(id, 0, 0, time)
    max = Math.max(max, Math.abs(h))
    assert(Math.abs(h - previous) < 0.003)
    previous = h
  }
  assert(max > 0.048 && max < 0.1)
}
assert.equal(pacificSwell(1, 0.4, -1, 23), 0)
console.log(
  'PASS · 15 La Jolla line stations at two quality levels, 360° parallax, survey terrain, offshore swell, kelp, sandstone, seal, sea lion, leopard sharks, pelicans and kayak',
)
