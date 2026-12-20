import assert from 'node:assert/strict'
import * as T from '../docs/assets/three.module.min.js'
import { animalAt, reserves, wildlife } from '../docs/wildlife.js'
import { CameraReef, Swim, fitsFrame, photoSubject } from '../docs/survey.js'
import { bottom } from '../docs/habitat.js'

const vec = () => new T.Vector3()
const swim = { subject: 0, swim: 1, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: true }
const portrait = 393 / 682
let frames = 0
let mantaMin = Infinity
for (let zone = 0; zone < reserves.length; zone++) {
  const view = Object.assign(Object.create(CameraReef.prototype), {
    zone, scene: new T.Scene(), sea: { u: {}, mat: () => new T.MeshBasicMaterial() },
    shadows: [vec(), vec(), vec()], sight: new T.Raycaster(), camera: new T.PerspectiveCamera(74, portrait, .035, 160),
  })
  wildlife(view)
  const camera = view.camera
  function pose(time) {
    view.swim(time)
    view.scene.updateMatrixWorld()
  }
  // Check the full flipper, wing and tail stroke, including nested meshes.
  const point = vec()
  for (let j = 0; j < 55; j++) {
    pose(j * .14)
    for (const a of view.animals) {
      let farthest = 0
      a.root.traverse(part => {
        const vertices = part.geometry?.attributes.position
        if (!vertices) return
        for (let k = 0; k < vertices.count; k++) {
          point.fromBufferAttribute(vertices, k).applyMatrix4(part.matrixWorld)
          farthest = Math.max(farthest, point.distanceTo(a.root.position))
        }
      })
      assert(farthest <= a.reach, a.name + ' exceeds clearance at ' + farthest)
    }
  }

  for (const [subject, animal] of view.animals.entries()) {
    for (const [aspect, dt] of [[portrait, 1/60], [16/9, 1/30], [320/568, .11]]) {
      const s = new Swim(zone, { speed: .12, glide: .05 })
      s.resize(aspect)
      const input = { ...swim, subject }
      const a = s.subjects[subject]
      let best = 0
      for (let j = 0; j < 43/dt; j++) {
        s.tick(dt, input)
        frames++
        for (const body of s.subjects)
          assert(s.pos.distanceTo(body.pos) >= body.clearance - .03, 'Contact with wildlife')
        if (zone === 2 && subject === 0 && aspect === portrait)
          mantaMin = Math.min(mantaMin, s.pos.distanceTo(a.pos))
        if (j % 18 || aspect !== portrait) continue
        pose(s.t)
        camera.position.copy(s.pos)
        camera.lookAt(point.copy(s.pos).add(s.forward))
        camera.updateMatrixWorld()
        const result = photoSubject(view, subject, true)
        assert.equal(result.i, subject)
        best = Math.max(best, result.stars)
      }
      if (aspect === portrait) assert(best >= 2, animal.name + ' unreachable')
      const distance = s.pos.distanceTo(a.pos)
      for (let i = 0; i < 2/dt; i++) s.tick(dt, { ...input, swim: 0, back: 1 })
      assert(s.pos.distanceTo(a.pos) > distance, animal.name + ' failed to back up')
    }
  }

  // Exercise non-selected wildlife, drifting, changing direction and surfacing.
  const s = new Swim(zone, {})
  for (let j = 0; j < 4500; j++) {
    const manual = j % 600 > 320
    s.tick(1/30, { ...swim, subject: Math.floor(j/600) % 3, track: !manual,
      swim: j % 600 < 460, right: manual, down: manual && j % 600 < 420 })
    frames++
    assert(s.pos.y >= -bottom(s.pos.x, s.pos.z, zone) + 1.819)
    for (const [i, a] of s.subjects.entries())
      assert(s.pos.distanceTo(animalAt(zone, i, s.t)) > view.animals[i].reach + .2)
  }

  if (zone === 2) {
    pose(4)
    const manta = view.animals[0]
    // Broadside projected tail and another animal hidden behind the body.
    camera.position.copy(manta.root.position).add(point.set(0, 0, 8).applyQuaternion(manta.root.quaternion))
    camera.lookAt(manta.root.position)
    camera.updateMatrixWorld()
    assert(fitsFrame(manta, camera))
    camera.zoom = 1.4
    camera.updateProjectionMatrix()
    assert(!fitsFrame(manta, camera))
    assert.equal(view.inspect(0).stars, 0)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    view.animals[1].root.position.copy(camera.position).lerp(manta.root.position, 1.32)
    view.scene.updateMatrixWorld()
    assert(view.inspect(1).blocked)
    assert.equal(photoSubject(view, 1, true).stars, 0)
    assert.equal(photoSubject(view, 1, false).i, 0)
  }
}
assert(mantaMin > 7 && mantaMin < 9)
console.log('PASS · ' + frames + ' free swim frames, 12 animated bounds, reverse, occlusion, framing and a ' +
  mantaMin.toFixed(2) + ' m closest tracked portrait manta pass')
