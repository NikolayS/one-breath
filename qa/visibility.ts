import assert from 'node:assert/strict'
import * as T from 'three'
import { sceneryView } from '../src/visibility.ts'
import { lightMap } from '../src/ocean.ts'
import { Horizon } from '../src/horizon.ts'
import { DiveLine } from '../src/dive-line.ts'
import { Strata } from '../src/strata.ts'
import { waterColumn } from '../src/layers.ts'
import { lensHeight } from '../src/wave-optics.ts'
import { sites } from '../src/world.ts'
import { cliff } from '../src/scene.ts'
import { landmarks } from '../src/landmarks.ts'
import { archRimDepth, cliffRimDepth, splitCliff } from '../src/reef-light.ts'

// Match each split face to the original mesh in winding order. A
// straddling boulder needs the sky even when its centre is deep.
for (const id of [1, 2]) for (const low of [true, false]) {
  const scene = new T.Scene()
  const material = new T.ShaderMaterial({ side: T.DoubleSide })
  const formation = cliff({
    scene, low, dive: { site: sites[id], target: 40 },
    sea: { u: {}, reefMaterial: () => material },
  })
  assert(formation)
  const { wall, rocks } = formation
  const cutoff = id === 1 ? archRimDepth : cliffRimDepth
  const { position: pos, normal } = wall.geometry.attributes
  const faces = wall.geometry.index.array.slice()
  const stones = rocks.instanceMatrix.array.slice()
  splitCliff(wall, rocks)
  const lip = wall.children[0] as T.Mesh
  const fringe = rocks.children[0] as T.InstancedMesh
  assert(lip.material === material && fringe.material === material)
  assert(wall.material === rocks.material && wall.material.defines.SUBMERGED_REEF)
  assert(lip.geometry.index.count + wall.geometry.index.count === faces.length)
  let hi = 0, lo = 0
  const p = new T.Vector3(), q = new T.Vector3()
  for (let i = 0; i < faces.length; i += 3) {
    const high = Math.max(pos.getY(faces[i]), pos.getY(faces[i+1]), pos.getY(faces[i+2])) > -cutoff
    for (let j = i; j < i + 3; j++) {
      if (!high) {
        assert.equal(wall.geometry.index.getX(lo++), faces[j])
        continue
      }
      const k = lip.geometry.index.getX(hi++)
      assert(p.fromBufferAttribute(pos, faces[j]).equals(q.fromBufferAttribute(lip.geometry.attributes.position, k)))
      assert(p.fromBufferAttribute(normal, faces[j]).equals(q.fromBufferAttribute(lip.geometry.attributes.normal, k)))
    }
  }
  assert.equal(rocks.count + fringe.count, stones.length / 16)
  const m = new T.Matrix4(), actual = new T.Matrix4()
  hi = lo = 0
  for (let j = 0; j < stones.length; j += 16) {
    m.fromArray(stones, j)
    const span = rocks.geometry.boundingSphere.clone().applyMatrix4(m)
    if (span.center.y + span.radius > -cutoff) fringe.getMatrixAt(hi++, actual)
    else rocks.getMatrixAt(lo++, actual)
    assert(actual.equals(m))
  }
  assert.equal(hi, fringe.count)
  assert.equal(lo, rocks.count)
}

// The Angelita island should never need the wave or shoreline shader.
for (const low of [true, false]) {
  const island = new T.ShaderMaterial()
  const rimMaterials = new Set([island])
  const mat = new T.MeshBasicMaterial()
  const world = {
    low, scene: new T.Scene(), dive: { site: sites[2] },
    sea: { u: {}, rimMaterials, reefMaterial: () => island, mat: () => mat },
  }
  const layers = new Strata(world, waterColumn(2))
  assert.equal(island.defines.SUBMERGED_REEF, 1)
  assert(!rimMaterials.has(island))
  layers.bank.updateMatrixWorld()
  const bounds = new T.Box3().setFromObject(layers.bank.children[0], true)
  assert(bounds.max.y < -cliffRimDepth)
  for (const depth of [-.25,.3,7.1,15,30,5,0]) {
    layers.active(depth)
    assert.equal(layers.bank.visible, depth>7)
  }
}
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(47, 1.46, 0.05, 150)
const parent = new T.Group()
parent.rotation.y = 0.26
scene.add(parent)
const material = new T.MeshBasicMaterial()
const rocks = new T.InstancedMesh(new T.BoxGeometry(0.25, 0.3, 0.16), material, 96)
const reef = new T.Mesh(new T.PlaneGeometry(37, 19, 81, 54), material)
reef.position.set(0, 1, -9)
reef.rotation.x = 0.21
const fish = new T.InstancedMesh(new T.SphereGeometry(0.7, 6, 6), material, rocks.count)
fish.geometry.setAttribute('fishId', new T.InstancedBufferAttribute(new Float32Array(rocks.count), 1))
const transforms = []
for (let i = 0; i < rocks.count; i++) {
  const angle = (i * 2 * Math.PI) / rocks.count
  const m = new T.Matrix4().makeTranslation(7 * Math.cos(angle), 4 * Math.sin(angle * 4), 7 * Math.sin(angle))
  rocks.setMatrixAt(i, m)
  transforms.push(m)
}
for (const mesh of [rocks, reef]) {
  mesh.layers.enable(1)
  mesh.userData.sceneryMargin = 0.02
}
parent.add(rocks, reef, fish)
scene.updateMatrixWorld()
const original = reef.geometry.index.array.slice()
const update = sceneryView(scene)
let reflected = 0,
  visible = 0,
  total = 0
const point = new T.Vector3()
const view = new T.Matrix4()
const frustum = new T.Frustum()
for (let j = 0; j < 80; j++) {
  const yaw = j < 40 ? j : 79 - j
  camera.rotation.set(0.42 * Math.sin(0.34 * j), (yaw * Math.PI) / 20, 0, 'YXZ')
  // Each live animation starts from the original, complete school.
  transforms.forEach((m, i) => fish.setMatrixAt(i, m))
  const mirror = j % 3 !== 1
  update(camera, mirror)
  frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  function inView(v) {
    if (frustum.containsPoint(v)) return true
    if (!mirror) return false
    v.y = -v.y
    if (!frustum.containsPoint(v)) return false
    reflected++
    return true
  }
  const rockX = new Set()
  const matrix = new T.Matrix4()
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, matrix)
    rockX.add(matrix.elements[12])
  }
  const ids = new Set()
  for (let i = 0; i < fish.count; i++) {
    fish.getMatrixAt(i, matrix)
    const id = fish.geometry.attributes.fishId.getX(i)
    ids.add(id)
    assert.equal(matrix.elements[12], Math.fround(transforms[id].elements[12]))
  }
  for (const [i, m] of transforms.entries()) {
    point.setFromMatrixPosition(m).applyMatrix4(rocks.matrixWorld)
    if (frustum.containsPoint(point)) assert.ok(ids.has(i), 'missing fish')
    if (inView(point)) assert.ok(rockX.has(Math.fround(m.elements[12])), 'missing rock')
  }
  const g = reef.geometry
  const subset = g.index.array.subarray(0, g.drawRange.count)
  const vertices = new Set(subset)
  for (let i = 0; i < g.attributes.position.count; i++) {
    point.fromBufferAttribute(g.attributes.position, i).applyMatrix4(reef.matrixWorld)
    if (inView(point)) assert.ok(vertices.has(i), 'missing ledge')
  }
  let cursor = 0
  for (let i = 0; i < subset.length; i += 3) {
    while (
      cursor < original.length &&
      (original[cursor] !== subset[i] ||
        original[cursor + 1] !== subset[i + 1] ||
        original[cursor + 2] !== subset[i + 2])
    )
      cursor += 3
    assert.ok(cursor < original.length, 'corrupted triangle or changed order')
    cursor += 3
  }
  visible += subset.length
  total += original.length
}
assert.ok(reflected > 100)
assert.ok(visible > 0 && visible < total * 0.5)
// A dry camera can ignore the distant bottom. Leave enough room for
// refraction, and restore every submerged triangle on the first wet frame.
{
  const near = new T.Scene()
  const bed = new T.Mesh(new T.PlaneGeometry(5, 5, 50, 50), material)
  const stones = new T.InstancedMesh(new T.BoxGeometry(.3, .3, .3), material, 2)
  bed.rotation.x = -Math.PI / 2
  bed.position.set(0, -7, -6)
  stones.position.set(0, -2, -6)
  stones.scale.set(1, 2, 1)
  stones.setMatrixAt(0, new T.Matrix4().makeTranslation(0, -2.5, 0))
  stones.setMatrixAt(1, new T.Matrix4().makeTranslation(0, -.92, 0))
  bed.userData.sceneryMargin = stones.userData.sceneryMargin = .02
  near.add(bed, stones)
  const lens = new T.PerspectiveCamera(100, 1.5, .02, 120)
  lens.position.set(0, .25, 0)
  lens.lookAt(0, -5, -6)
  const cull = sceneryView(near)
  for (const air of [false, true, false, true, false]) {
    cull(lens, false, air)
    assert.equal(stones.count, air ? 1 : 2, 'submerged instances must return on immersion')
    assert.equal(bed.geometry.drawRange.count, air ? 0 : bed.geometry.index.count)
    if (air) assert.equal(stones.instanceMatrix.array[13], Math.fround(-.92), 'clipped a shallow rock')
  }
}
const field = lightMap()
const samples = field.image.data
for (let channel = 0; channel < 4; channel++) {
  const values = new Set()
  for (let i = channel; i < samples.length; i += 4) values.add(samples[i])
  assert.ok(values.size > 40, 'missing water texture channel ' + channel)
}
field.dispose()

// Exercise the real caching path with a counted renderer and deferred
// texture loads. Do not fetch any imagery or require a WebGL device.
for (const quality of ['Low', 'Balanced', 'Auto', 'High']) {
  const low = quality === 'Low'
  const supportsResolve = quality !== 'High'
  const native = quality === 'Auto' || quality === 'High'
  const u: Record<string, T.IUniform> = {}
  for (const k of ['t', 'dusk', 'mirrorPass']) u[k] = { value: 0 }
  u.lensPlane = { value: new T.Vector4(0, .115, 0, -1) }
  camera.position.y = .35
  const pending = []
  const solid = new T.ShaderMaterial()
  const cord = new T.Mesh(new T.CylinderGeometry(.0037, .0037), solid)
  const diveLine = new DiveLine(10), lineGroup = new T.Group()
  lineGroup.position.z = -.49
  diveLine.mount(lineGroup, solid)
  const rope = lineGroup.children[0] as T.Mesh<T.CylinderGeometry, T.ShaderMaterial>
  let drawnLine = solid
  const world = {
    state: { quality }, budget: { scale: 1 }, capturing: false, cord, diveLine, lineGroup,
    low, scene, camera, renderer: undefined, time: 0, dive: { site: sites[31], target: 10 },
    player: {
      root: new T.Group(), suit: { uniforms: { waterY: { value: .04 } } },
      arms: [0,1].map(() => ({ end: new T.Group(), mid: { pos: new T.Vector3() } })),
    },
    sea: { u, top: { material: new T.ShaderMaterial({uniforms:{...u}}), position: point }, back: {}, rimMaterials: [] },
  }
  const loader = T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load = (_, ready) => { pending.push(ready); return new T.Texture() }
  let horizon
  try {
    horizon = new Horizon(world)
    // Look away from the visible shore. The same bearing should meet
    // the reef at 30 m and pass through the opening at 68 m.
    const bay = {
      ...world, scene: new T.Scene(), dive: { site: sites[1], target: 68 },
      sea: { u, top: { material: new T.ShaderMaterial(), position: point }, rimMaterials: [], updateShore: undefined,
        mat: () => new T.MeshBasicMaterial(),
        reefMaterial: () => new T.ShaderMaterial({ side: T.DoubleSide }) },
    }
    const skyline = new Horizon(bay)
    const north = skyline.texture.north.value
    const land = new T.Vector3(Math.sin(north), 0, -Math.cos(north))
    const formation = cliff(bay)
    assert(formation)
    const { wall } = formation
    landmarks(bay)
    bay.scene.updateMatrixWorld()
    const reef = bay.scene.getObjectByName('Arch limestone')
    const sea = new T.Vector3(0, 0, -1).transformDirection(reef.matrixWorld)
    assert(land.dot(sea) < -.999, 'Arch faces away from the Gulf')
    const probe = new T.Raycaster(new T.Vector3(0, -30, 0), land.clone(), 0, 48)
    assert(probe.intersectObject(wall).length > 0)
    probe.ray.direction.copy(sea)
    assert(probe.intersectObject(reef).length > 0)
    probe.ray.origin.y = -68
    assert.equal(probe.intersectObjects([reef, wall]).length, 0)
    probe.ray.direction.copy(land)
    for (const depth of [68, 74, 88]) {
      probe.ray.origin.y = -depth
      assert(probe.intersectObject(wall).length > 0, 'Landward wall stops in the plate shot')
    }
    // A vertical cut showed in the orbit at 12 m. From the line, both
    // edges of the landward mesh must be buried in the seaward reef.
    // Check every submerged row of each of the two mesh resolutions.
    if (low || quality === 'High') {
      const rim = bay.scene.getObjectByName('Refracting rim')
      const grid = wall.geometry as T.PlaneGeometry
      const width = grid.parameters.widthSegments
      const pos = grid.attributes.position
      const p = new T.Vector3()
      let count = 0, cover = Infinity
      for (const col of [0, width]) for (let i = col; i < pos.count; i += width + 1) {
        p.fromBufferAttribute(pos, i)
        if (p.y > -archRimDepth || p.y < -100) continue
        probe.ray.origin.set(0, p.y, 0)
        const distance = p.setY(0).length()
        probe.ray.direction.copy(p.normalize())
        const [hit] = probe.intersectObjects([reef, rim], false)
        assert(hit, 'Missing Dahab reef at '+probe.ray.origin.y)
        cover = Math.min(cover, distance - hit.distance)
        count++
      }
      assert(count > 200 && cover > 1, quality+' Dahab wall edge cover '+cover+' m')
      console.log(quality, 'Dahab wall edges', count, 'minimum cover', cover.toFixed(2), 'm')
    }
    skyline.dispose()
    // The rock face ends below the horizon when looking from above.
    // Check both shores at the line and after swimming off the buoy.
    for (const id of [0, 1]) {
      const coast = new Horizon({ ...bay, dive: { site: sites[id], target: 10 } })
      const eye = coast.texture.coastalEye
      for (const surface of [coast.sheet, coast.skySheet, bay.sea.top]) {
        assert.equal(surface.material.uniforms.coastalEye, eye)
        assert.equal(surface.material.defines.SITE_BAHAMAS, id === 0)
      }
      for (const x of [0, 12]) for (const y of [-1, .18, 1.5, 30]) {
        bay.sea.updateShore(new T.Vector3(x, y, 0))
        const distance = Math.hypot(coast.shoreDistance, 2 * x)
        const height = distance * (eye.value.z - 1)
        assert(Math.abs(height - Math.max(0, Math.min(6, y))) < 1e-6, 'Shore projection lost eye height')
      }
      coast.dispose()
    }
  } finally {
    T.TextureLoader.prototype.load = loader
  }
  let bakes = 0, mirrors = 0, active = null, resolves = 0, fineDraws = 0, draws = 0
  const full = new T.Vector4(0, 0, 390, 812)
  const viewport = full.clone()
  const prepared = [], requested = []
  const passes: string[] = []
  let interrupt = false
  world.renderer = {
    domElement: { width: 390, height: 812 },
    getRenderTarget() { return active },
    getViewport(out) { return out.copy(viewport) },
    setViewport(x, y, width, height) {
      if (x.isVector4) viewport.copy(x)
      else viewport.set(x, y, width, height)
    },
    setRenderTarget(target) { active = target },
    setClearColor() {},
    // The first draw waits for its shader. Ask for all of them before that, so
    // the driver can work on several. Scenery outside the view needs one too.
    compile(object, eye) {
      assert.equal(draws, 0, 'A draw stopped the other shaders from starting')
      assert(eye !== camera)
      requested.push(object)
    },
    render(object, eye) {
      draws++
      if (object === scene && eye === camera) {
        assert.equal(active, horizon.cols)
        assert.equal(u.mirrorPass.value, 0)
        drawnLine = rope.material
        passes.push('colour')
      }
      if (object === scene && eye === horizon.cam) {
        assert.equal(active, horizon.mirror)
        assert.equal(u.mirrorPass.value, 1)
        passes.push('reflection')
      }
      if (object === horizon.scene) {
        assert.equal(active, null)
        assert.equal(u.mirrorPass.value, 0)
        passes.push('composite')
      }
      if (object === horizon.resolve) {
        resolves++
        assert.equal(active, null)
        assert.equal(cord.material, solid)
        assert.equal(rope.material, solid)
        assert.equal(horizon.resolve.material.uniforms.image.value, horizon.cols.texture)
      }
      if (object === scene && active === horizon.cols && cord.material !== solid) {
        assert(supportsResolve)
        fineDraws++
        assert.equal(cord.material.uniforms.frameHeight.value, world.renderer.domElement.height)
        assert.equal(cord.material.uniforms.cordRadius.value, .0037)
        assert.equal(cord.material.defines.FINE_CORD, 1)
        assert(!cord.material.depthWrite && cord.material.transparent)
      }
      if (object === scene && eye !== camera && eye !== horizon.cam) {
        assert.ok(eye.position.y < 0)
        eye.updateMatrixWorld()
        for (const p of [[0,0,0],[0,-5,-.49],[0,-11,-.49],[-3.89,-28.74,-.16]]) {
          const ndc = new T.Vector3(...p).project(eye)
          assert(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z)) < 1,
            'Setup missed ' + p)
        }
        assert.equal(viewport.z, 3)
        prepared.push(active)
        if (interrupt && active === horizon.cols) throw Error('test interrupted draw')
      }
      if (object === horizon.skySheet) { assert.equal(active, horizon.sky); bakes++ }
      if (active === horizon.mirror) mirrors++
    },
  }
  const before = camera.position.clone()
  for (const material of [horizon.sheet.material, horizon.skySheet.material, world.sea.top.material]) {
    assert.equal(material.defines.SITE_PACIFIC, '1.0')
    assert.equal(material.defines.SITE_SINAI, '0.0')
    assert.equal(material.defines.SITE_OPEN_SKY, true)
  }
  camera.up.set(0,0,-1)
  camera.zoom=2
  const cloud = { request(w) { assert.equal(w, world); w.renderer.compile(cloud, null) } }
  Object.assign(world, { strata: cloud })
  horizon.primeWater(world)
  assert.deepEqual(camera.up.toArray(),[0,0,-1])
  assert.equal(camera.zoom,2)
  camera.up.set(0,1,0)
  camera.zoom=1
  assert.deepEqual(prepared, native ? [null, horizon.cols] : [horizon.cols])
  assert.equal(resolves, Number(supportsResolve))
  assert.equal(fineDraws, Number(supportsResolve))
  assert.equal(requested.filter(part => part === scene).length, 1, 'The deep plate would compile its shader on arrival')
  const screens = [horizon.shelf?.quad, horizon.resolve, horizon.scene, horizon.skySheet, cloud].filter(Boolean)
  assert(requested.length === 1 + screens.length && screens.every(pass => requested.includes(pass)),
    'A screen pass compiles its shader on its own')
  assert.equal(horizon.useResolve(world), !native)
  world.budget.scale = .81
  assert.equal(horizon.useResolve(world), supportsResolve)
  world.capturing = true
  assert.equal(horizon.useResolve(world), false)
  world.capturing = false
  world.budget.scale = 1
  assert.equal(horizon.useResolve(world), !native)
  assert.equal(horizon.cols.width, 1)
  assert.ok(before.equals(camera.position))
  assert.ok(viewport.equals(full))
  assert.equal(active, null)
  interrupt = true
  draws = 0
  assert.throws(() => horizon.primeWater(world), /test interrupted draw/)
  assert.ok(viewport.equals(full))
  assert.equal(active, null)
  assert.equal(cord.material, solid)
  interrupt = false
  prepared.length = 0
  const render = () => {
    assert(horizon.expose(world))
    const ceiling = world.sea.top.position.y
    passes.length = 0
    horizon.render(world)
    assert.equal(drawnLine, solid, 'The waterline needs opaque depth')
    assert.deepEqual(passes, horizon.reflect ? ['colour','reflection','composite'] : ['colour','composite'])
    assert.equal(world.sea.top.position.y, ceiling, 'split shot moved the underwater ceiling')
  }
  // Left wrist raised above a submerged elbow, right wrist in the water.
  world.player.arms[0].end.position.set(.3,.19,-.04)
  world.player.arms[0].mid.pos.set(.1,-.11,.08)
  world.player.arms[1].end.position.set(-.16,.02,.01)
  for (let i = 0; i < 60; i++) {
    u.t.value = i / 60
    if (i === 5 || i === 8) pending.shift()()
    render()
    assert(horizon.uniforms.handL.value.distanceTo(new T.Vector3(.2,0,.02)) < 1e-6)
    assert(horizon.uniforms.handR.value.distanceTo(new T.Vector3(-.16,-.02,.01)) < 1e-6)
  }
  assert.equal(bakes, 3, 'one reflection per environment change')
  assert.equal(prepared.length, 0, 'normal surface frames should never redraw the preview')
  assert.equal(mirrors, low ? 0 : 60, 'live reflections must stay in step')
  horizon.texture.coastalEye.value.x += .021
  render()
  u.dusk.value = .53
  render()
  u.t.value = 90
  render()
  u.t.value = 10
  render()
  assert.equal(bakes, 7, 'parallax, lighting, skip and rewind must refresh the sky')
  assert.equal(horizon.sky.texture.generateMipmaps, true)
  assert.equal(horizon.sky.texture.wrapS, T.RepeatWrapping)
  assert.equal(horizon.sky.width, low ? 256 : 512)
  // Roll, pitch and zoom change which part of the housing is visible.
  // Compare against individual world rays before omitting a whole pass.
  const direction = new T.Vector3()
  let wet = 0, split = 0, dry = 0, mirrorOff = 0, spared = 0
  const sea = horizon.uniforms
  for (let frame = 0; frame < 240; frame++) {
    u.t.value = frame * .113
    camera.fov = 40 + frame % 42
    camera.aspect = frame % 2 ? .48 : 2.16
    camera.zoom = .82 + frame % 5 * .33
    camera.updateProjectionMatrix()
    camera.rotation.set(Math.sin(frame * .09), frame * .21, .38 * Math.cos(frame * .17), 'YXZ')
    const x = 4 * Math.cos(frame * .03), z = 1.8 * Math.sin(frame * .13)
    const distance = ((frame % 31) - 15) * .012
    const surface = (a, b) => lensHeight(world.dive.site, sea, a, b)
    const level = surface(x,z)
    camera.position.set(x, level + distance, z)
    u.t.value = -17
    sea.origin.value.set(4, 5)
    assert.equal(horizon.lensLevel(world.dive.site, world.player.root.position, camera.position,
      frame * .113), level, 'seek sampled the previous wave')
    const inAir = horizon.expose(world)
    if (!inAir) wet++
    else if (horizon.dry) dry++
    else split++
    if (!low && inAir && !horizon.reflect) mirrorOff++
    if (!inAir || low) assert(!horizon.reflect)
    if (inAir && !horizon.dry) assert(Math.abs(u.lensPlane.value.w - distance) < 1e-8)
    const dx = surface(x + .09, z) - surface(x - .09, z)
    const dz = surface(x, z + .09) - surface(x, z - .09)
    const span = Math.max(.18, Math.hypot(dx, dz) / .36)
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
      direction.set(i / 5, j / 5, .2).unproject(camera).sub(camera.position).normalize()
      const ray = distance + .115 * (direction.y - (direction.x*dx + direction.z*dz) / span)
      if (!inAir) assert(ray < -.00649, 'Omitted a visible part of the wet film')
      if (horizon.dry) assert(ray > .00149, 'Clipped an underwater ray')
      if (!low && !horizon.reflect && direction.y < 0) assert(ray < -.00149, 'Missing reflected swimmer')
    }
    if (low || !inAir || horizon.dry) continue
    // On the way out the swimmers are not drawn twice for rays beside the picture.
    // Neighbours on this grid are less than 5 mm apart on the housing.
    let highest = -Infinity
    for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) {
      direction.set(i / 40, j / 40, .2).unproject(camera).sub(camera.position).normalize()
      if (direction.y <= 0) highest = Math.max(highest, distance + .115 * (direction.y - (direction.x*dx + direction.z*dz) / span))
    }
    if (!horizon.reflect) assert(highest < -.00149, 'Missing reflected swimmer')
    if (distance < 0 && highest < -.0065) assert(!horizon.reflect, 'Mirrors swimmers that no ray can reach')
    if (!horizon.reflect && distance + .115 * Math.hypot(dx, dz) / span >= -.0015) spared++
  }
  assert(Math.min(wet, split, dry) > 8 && (low || Math.min(mirrorOff, spared) > 0))
  // A wet seek after a dry frame must restore the submerged ceiling.
  camera.position.y = -2
  assert.equal(horizon.expose(world), false)
  assert.equal(horizon.dry || horizon.reflect, false)
  assert.equal(world.sea.top.material.uniforms.lensPlane.value.w, -1)
  if (supportsResolve) {
    // Reorient a phone underwater then surface. The mirror starts at a
    // different size to the colour pass and must still follow the screen.
    world.renderer.domElement.width = 812
    world.renderer.domElement.height = 390
    horizon.submerged(world)
    assert.equal(resolves, 2)
    assert.equal(fineDraws, 3, 'setup, interrupted setup and wet frame')
    assert.equal(active, null)
    assert.equal(cord.material, solid)
    assert.equal(horizon.cols.width, 812)
    assert.equal(horizon.cols.height, 390)
    // Looking back from the Saddle, 21 mm of rope covers less than
    // half a pixel. A single sample drops long stretches of the line.
    const previous = camera.clone()
    camera.position.set(0, -2, 15)
    camera.fov = 72
    camera.zoom = 1
    camera.updateProjectionMatrix()
    horizon.submerged(world)
    assert.equal(drawnLine.defines.FINE_CORD, 1, 'Missing distant dive line coverage')
    assert.equal(drawnLine.uniforms.cordRadius.value, .0105)
    assert.equal(drawnLine.uniforms.frameHeight.value, 390)
    assert(drawnLine.depthTest && !drawnLine.depthWrite && drawnLine.transparent)
    camera.zoom = 5
    camera.updateProjectionMatrix()
    horizon.submerged(world)
    assert.equal(drawnLine, solid, 'Ignoring the camera zoom changed the rope width')
    camera.zoom = 1
    camera.updateProjectionMatrix()
    camera.position.z = 1
    horizon.submerged(world)
    assert.equal(drawnLine, solid, 'Padding reached the grip')
    camera.copy(previous)
  }
  camera.position.y = 2
  assert(horizon.expose(world) && horizon.dry)
  assert.equal(horizon.reflect, !low)
  if (supportsResolve) {
    render()
    assert.equal(horizon.mirror.width, Math.floor(812 * .45))
    assert.equal(horizon.mirror.height, Math.floor(390 * .45))
  }
  let disposed = 0
  horizon.sky.addEventListener('dispose', () => disposed++)
  horizon.resolve?.material.addEventListener('dispose', () => disposed++)
  horizon.dispose()
  assert.equal(disposed, 1 + Number(supportsResolve))
  rope.geometry.dispose()
  cord.geometry.dispose()
  solid.dispose()
}
console.log(
  'Visibility passed through 80 camera changes, including mirror-only details, animated fish and all four light channels',
)
