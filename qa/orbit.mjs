// node qa/orbit.mjs
// Orbit the live replay camera against the generated cliff and boulders.
// A camera can still point at a perfectly centred swimmer from inside a rock.
import assert from 'node:assert/strict'
import { Box3, DoubleSide, MeshBasicMaterial, Raycaster, Scene } from '../docs/assets/three.module.min.js'
import { previewTarget } from '../docs/destinations.js'
import { Dive } from '../docs/engine.js'
import { demo, timeline } from '../docs/film.js'
import { V } from '../docs/ocean.js'
import { cliff } from '../docs/scene.js'
import { landmarks } from '../docs/landmarks.js'
import { sites } from '../docs/world.js'
import { cameraScene } from './camera-scene.mjs'

const ray = new Raycaster()
const sight = new Box3()
const direction = V()
const head = V()
const failures = []
const angles = [
  // Angelita → Preview → Turn → drag right 102px and up 60px.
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
for (const id of [2, 9, 1, 0, 35, 3, 24, 42, 37, 38, 33, 32, 36]) {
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
  ]) {
    const w = cameraScene(0)
    const { camera, player } = w
    w.host.clientWidth = w.w = width
    w.host.clientHeight = w.h = height
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const d = (w.dive = new Dive({ code, target, site }))
    w.low = low
    w.scene = new Scene()
    const stone = new MeshBasicMaterial({ side: DoubleSide })
    stone.fragmentShader = ''
    w.sea.reefMaterial = () => stone
    w.sea.mat = () => stone
    cliff(w)
    if ([9, 35, 37, 38, 42, 33, 32, 36].includes(id)) landmarks(w)
    w.scene.updateMatrixWorld()
    // Ignore plants. Their thin branches can legitimately cross a sight line.
    const terrain = w.scene.children
      .filter((child) => child.material === stone || child === w.bed)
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
