// bun qa/orbit.ts
// Orbit the live replay camera against the generated cliff and boulders.
// A camera can still point at a perfectly centred swimmer from inside a rock.
import assert from 'node:assert/strict'
import { Box3, DoubleSide, ShaderMaterial, Raycaster, Scene } from 'three'
import { previewTarget } from '../src/destinations.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { cliff } from '../src/scene.ts'
import { landmarks } from '../src/landmarks.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

// Compare the rendered sightline to the original camera's right axis.
// Azimuth signs vary between the orbit, mask and fin cameras.
for (const mode of ['buoy', 'mask', 'mask descent', 'descent', 'fin', 'pool', 'photo', 'look', 'swim photo']) {
  for (const side of [-1, 1]) {
    const w = cameraScene(mode.startsWith('mask') ? 2 : 0)
    w.time = 4
    const d = w.dive = new Dive(mode === 'pool'
      ? { site: sites[4], code: 'DYN', target: 100 }
      : { site: sites[2], code: 'CWT', target: 40 })
    if (mode.endsWith('descent') || mode === 'fin')
      Object.assign(d, { phase: 'down', t: 20, d: 15, best: 15 })
    w.followFin = mode === 'fin'
    w.render(0)
    if (mode === 'swim photo') {
      const s = d.drift = new SurfaceSwim(d, w)
      for (let i = 0; i < 180; i++) s.step(1 / 60, true, 0)
    }
    if (mode.includes('photo') || mode === 'look')
      w.framing = { yaw: 0, pitch: 0, orbit: 0, zoom: 2, free: mode === 'look' }
    w.render(0)
    const right = V(1, 0, 0).applyQuaternion(w.camera.quaternion)
    const original = w.camera.getWorldDirection(V())
    w.rotate(60 * side, 0)
    w.render(0)
    const moved = w.camera.getWorldDirection(V()).dot(right)
    assert(moved * side > .04, mode + ' turned the wrong way for a drag of ' + side * 60 + ' px')
    if (d.drift) assert.equal(w.yaw, 0, 'Composing a photo changed the swim heading')
    w.rotate(-60 * side, 0)
    w.render(0)
    assert(w.camera.getWorldDirection(V()).distanceTo(original) < .00001, mode + ' failed to recenter')
    if (mode === 'mask descent') {
      const eye = w.camera.position.clone()
      w.rotate(side * 1200, 450)
      w.render(0)
      assert(w.camera.position.distanceTo(eye) < 1e-6 && !w.player.head.visible)
      assert(w.camera.getWorldDirection(V()).dot(original) > .37)
      for (let frame = 0; frame < 90; frame++) w.recenter(1 / 60)
      w.render(0)
      assert(w.camera.getWorldDirection(V()).distanceTo(original) < .003)
      w.switchView(1)
      w.switchView(2)
      assert.equal(w.outsideView, 1)
      assert.equal(w.yaw, 0)
    }
  }
}
console.log('Left and right camera drags passed at the buoy, in the pool, underwater and in photos')

// Check the actual projected picture during a passive descent. Chase used to
// ignore pitch, and the broadcast cut used to discard all manual input.
for (const view of [0, 1, 3]) for (const aspect of [390 / 844, 16 / 9]) {
  const w = cameraScene(view), cam = w.camera
  w.time = 31
  cam.aspect = aspect
  cam.updateProjectionMatrix()
  w.dive = new Dive({ site: sites[1], code: 'CWT', target: 60 })
  Object.assign(w.dive, { phase: 'down', t: 31, d: 34, best: 34, drive: 0, v: .94 })
  const shot = () => {
    w.render(0)
    cam.updateMatrixWorld()
    assert.equal(w.state.view, view)
    assert.equal(w.feed, view === 3 ? 'Diveye' : '')
    return cam.getWorldDirection(V())
  }
  const original = shot(), right = V(1, 0, 0).applyQuaternion(cam.quaternion)
  const up = V(0, 1, 0).applyQuaternion(cam.quaternion)
  w.rotate(75, 0)
  assert(shot().dot(right) > .1, 'Horizontal drag in view ' + view)
  w.rotate(-75, -60)
  assert(shot().dot(up) > .1, 'Vertical drag in view ' + view)
  w.rotate(0, 60)
  assert(shot().distanceTo(original) < 1e-5)
  const span = (distance: number) => {
    w.distance = distance
    shot()
    const p = w.player.root.position.clone()
    return p.clone().add(up).project(cam).distanceTo(p.project(cam))
  }
  const normal = span(1)
  assert(span(.7) > normal * 1.2 && span(1.4) < normal * .85, 'Zoom in view ' + view)
}
console.log('Freefall orbit, tilt and zoom passed in Track, Chase and Broadcast')

// Only the live portrait side camera should make room for the gauges.
// Respect an orbit chosen before the turn. A first drag afterwards should
// move from the current shot, without snapping back to replay framing.
const ascent = timeline(demo('FIM', 0, 10, {}))
for (const [width, height, view, yaw, pitch, zoom] of [
  [760, 390, 0, 0, 0, 1], [390, 760, 2, 0, 0, 1], [390, 760, 1, 0, 0, 1],
  [390, 760, 0, .3, 0, 1], [320, 568, 0, 0, -.1, 1], [320, 568, 0, 0, 0, .8],
  [320, 568, 0, 0, 0, 1],
]) {
  const w = cameraScene(view), { camera } = w
  const d = w.dive = new Dive({ code: 'FIM', site: sites[0], target: 10 })
  w.w = w.host.clientWidth = width
  w.h = w.host.clientHeight = height
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  Object.assign(w, { yaw, pitch, distance: zoom })
  w.time = ascent.finish - 4
  ascent.sample(d, w.time)
  assert(d.up)
  const shot = () => {
    w.render(0)
    return [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov]
  }
  const replay = shot()
  w.instruments = true
  const live = shot()
  if (width > height || view || yaw || pitch || zoom !== 1) assert.deepEqual(live, replay)
  else {
    assert.notDeepEqual(live, replay)
    const mask = () => {
      camera.updateMatrixWorld()
      return w.player.head.localToWorld(V(0, .1, .04)).project(camera).multiply(V(width / 2, height / 2, 0))
    }
    const before = mask(), facing = camera.quaternion.clone()
    w.rotate(1, 0)
    shot()
    assert(camera.quaternion.angleTo(facing) > .004, 'Ignored the first drag')
    assert(mask().distanceTo(before) < 2, 'Mask jumped on the first pixel of a drag')
  }
}

const ray = new Raycaster()
const sight = new Box3()
const direction = V()
const head = V()
const failures = []
const angles = [
  // Angelita → Preview → Turn → drag right 102px and up 60px.
  [-0.612, -0.3],
  [0.612, -0.3],
  [0, 0],
  [0.25, 0.26],
  [0.52, 0],
  [0.8, -0.35],
  [0.98, 0],
  [1.05, 0.4],
  [1.4, 0],
  [1.8, -0.35],
  [2.55, 0],
  [-1.66, 0.42],
  [-0.78, 0],
]
let frames = 0
for (const id of [2, 9, 1, 0, 35, 3, 24, 42, 37, 38, 33, 32, 36, 21, 28, 29, 43, 46]) {
  const site = sites[id]
  const target = previewTarget(site)
  const code = 'CWTB'
  const log = demo(code, id, target, {})
  const movie = timeline(log)
  const plate = log.film.find((row) => row[6] === 1)[0] / 1000
  const samples = [plate, 5, 0.55 * plate, plate - 2, 0.5 * (plate + movie.finish), movie.finish - 4]
  if (id === 42) samples.push(0.79 * plate, 0.88 * plate, plate - 1)
  for (const [width, height, low] of [
    [1512, 861, false],
    [390, 844, true],
  ] as const) {
    const w = cameraScene(Bun.argv.includes('--broadcast') ? 3 : Bun.argv.includes('--chase') ? 1 : 0)
    const { camera, player } = w
    w.host.clientWidth = w.w = width
    w.host.clientHeight = w.h = height
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const d = (w.dive = new Dive({ code, target, site }))
    w.low = low
    w.scene = new Scene()
    const stone = new ShaderMaterial({ side: DoubleSide })
    w.sea.reefMaterial = () => stone
    w.sea.mat = () => stone
    cliff(w)
    if ([9, 35, 37, 38, 42, 33, 32, 36, 28, 29, 43, 46].includes(id)) landmarks(w)
    w.scene.updateMatrixWorld()
    // Ignore plants. Their thin branches can legitimately cross a sight line.
    const terrain = w.scene.children
      .filter((child) => child.material === stone || child === w.bed || child.name === 'Amed sand')
      .map((mesh) => ({ mesh, bounds: new Box3().setFromObject(mesh) }))
    assert(
      terrain.some(({ mesh }) => mesh.isInstancedMesh),
      site.name + ' missing boulders',
    )
    assert(
      terrain.some(({ mesh }) => !mesh.isInstancedMesh),
      site.name + ' missing terrain',
    )
    let blocked = 0
    for (const t of samples) {
      movie.sample(d, t)
      for (const distance of [1, 0.57, 1.65]) {
        w.distance = distance
        for (const [yaw, pitch] of angles) {
          w.time = t - movie.start
          w.yaw = yaw
          w.pitch = pitch
          w.render(0)
          camera.updateMatrixWorld()
          if (w.shoreFloor) {
            const {x, y, z} = camera.position
            assert(y + w.shoreFloor(x, z) >= .56, 'Camera below the sand at ' + site.name)
          }
          assert(Number.isFinite(camera.position.length()) && camera.fov > 0 && camera.fov < 160)
          frames++
          player.head.getWorldPosition(head)
          for (const aim of [player.root.position, head]) {
            sight.makeEmpty().expandByPoint(camera.position).expandByPoint(aim)
            direction.subVectors(aim, camera.position)
            ray.far = direction.length()
            ray.near = camera.near
            ray.set(camera.position, direction.normalize())
            for (const { mesh, bounds } of terrain) {
              if (!bounds.intersectsBox(sight)) continue
              const hit = ray.intersectObject(mesh, false)[0]
              if (!hit) continue
              if (blocked === 0) {
                failures.push(
                  site.name +
                    ' ' +
                    width +
                    'px ' +
                    t.toFixed(3) +
                    's ' +
                    'yaw ' +
                    yaw +
                    ' pitch ' +
                    pitch +
                    ' distance ' +
                    distance +
                    ' · ' +
                    (mesh.isInstancedMesh ? 'boulder' : 'wall') +
                    ' at ' +
                    hit.distance.toFixed(3) +
                    'm',
                )
              }
              blocked++
              break
            }
          }
        }
      }
    }
    if (blocked) console.log(site.name, width + 'px', blocked, 'obstructed rays')
  }
}
assert.equal(failures.length, 0, failures.join('\n'))
console.log(frames, 'orbit frames · desktop and phone · near, default and far zoom · unobstructed')
