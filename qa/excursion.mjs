import assert from 'node:assert/strict'
import { SurfaceSwim } from '../docs/drift.js'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { reefGarden } from '../docs/architecture.js'
import { Group, Matrix4, MeshBasicMaterial } from '../docs/assets/three.module.min.js'
import { cameraScene } from './camera-scene.mjs'
import { cliff } from '../docs/scene.js'
import { V } from '../docs/ocean.js'
for (const site of sites.filter((s) => ['reef', 'dahab'].includes(s.water)))
  for (const low of [true, false]) {
    const scene = new Group()
    const world = {
      scene,
      low,
      dive: new Dive({ code: 'CWT', site, target: Math.min(30, site.max) }),
      sea: { mat: () => new MeshBasicMaterial(), reefMaterial: () => new MeshBasicMaterial() },
    }
    cliff(world)
    const { anchors, bushes } = reefGarden(world)
    assert(anchors.length > 18)
    const matrix = new Matrix4()
    let top = -10
    for (const { base, rock, part, first } of anchors) {
      assert(base.y <= -3.75, site.name + ' root is in translucent limestone')
      bushes[part].getMatrixAt(first, matrix)
      const planted = V(0, -0.5, 0).applyMatrix4(matrix)
      assert(planted.distanceTo(base) < 0.00001, 'Detached stem')
      world.reefRocks.getMatrixAt(rock, matrix)
      assert(planted.applyMatrix4(matrix.invert()).length() < 0.83, 'Coral hovering above rock')
    }
    for (const bush of bushes) {
      const position = bush.geometry.attributes.position
      for (let i = 0; i < bush.count; i++) {
        bush.getMatrixAt(i, matrix)
        for (let j = 0; j < position.count; j++)
          top = Math.max(top, V().fromBufferAttribute(position, j).applyMatrix4(matrix).y)
      }
    }
    assert(top < -0.57, 'Coral breaches the surface in the above-water camera')
  }
for (const site of sites) {
  const d = new Dive({ site, target: site.pool ? 50 : 10, code: site.pool ? 'DYN' : 'CWT' })
  const s = (d.drift = new SurfaceSwim(d))
  for (let j = 0; j < 1080; j++) {
    s.step(1 / 60, true, j < 445 ? 0 : (j - 445) * 0.018)
    if (site.id === 2 && j === 430) assert(s.nearSteve)
    if (d.pool) assert(Math.abs(s.x) < 0.85 && Math.abs(s.z) <= 23.1)
    else assert(Math.hypot(s.x, s.z + 0.49) > 1.22)
    assert(d.phase === 'ready' && d.t === 0 && d.energy === 100)
  }
  s.returnHome()
  for (let j = 0; j < 820 && !s.done; j++) s.step(1 / 60, false, 0)
  assert(s.done && s.distance < 0.001 && !s.away && !s.speed, 'Return failed for ' + site.name)
}
for (const [id, code] of [
  [2, 'CWT'],
  [31, 'CWTB'],
  [4, 'DYN'],
  [4, 'STA'],
  [16, 'FIM'],
]) {
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ code, site: sites[id], target: 10 }))
  const s = (d.drift = new SurfaceSwim(d))
  w.time = 0
  let min = 100
  for (let j = 0; j < 920; j++) {
    const dt = 1 / 60
    if (j === 485) s.returnHome()
    s.step(dt, j < 422, j < 380 ? 0 : 1.2)
    w.render(dt)
    const mouth = w.player.root.localToWorld(w.player.suit.bones.Head.point(V(0, 0.648, 0.11)))
    min = Math.min(min, mouth.y)
    assert(w.camera.position.y > 0.07 && w.camera.quaternion.toArray().every(Number.isFinite))
    if (!d.pool) assert(!w.cord.visible)
    if (s.done) break
  }
  console.log(id, code, 'min airway height', min.toFixed(3))
  assert(min > 0 && s.done)
  d.drift = null
  w.render(0)
  if (!d.pool) assert(w.cord.visible)
  d.start()
  assert.equal(d.phase, 'count')
}
console.log('Untimed swimming, steering, airway, return, reattachment and coral clearance passed.')
for (const angle of [-1.9, -0.7, 1.88, 3.13, -3.13, 0, 4.75]) {
  const w = cameraScene(0),
    d = (w.dive = new Dive({ code: 'CWT', site: sites[31], target: 10 }))
  const s = (d.drift = new SurfaceSwim(d))
  w.time = 0
  let previous,
    peak = 0,
    speed = 0,
    posePeak = 0,
    heading
  for (let j = 0; j < 2300 && !s.done; j++) {
    const dt = 1 / 90
    if (j === 615) s.returnHome()
    w.yaw = angle * Math.min(1, j / 60)
    const x = s.x,
      z = s.z
    s.step(dt, true, w.yaw)
    w.render(dt)
    if (previous) {
      peak = Math.max(peak, (previous.angleTo(w.camera.quaternion) * 180) / Math.PI)
      posePeak = Math.max(posePeak, (heading.angleTo(w.player.root.quaternion) * 180) / Math.PI)
    }
    if (s.returning) speed = Math.max(speed, Math.hypot(x - s.x, z - s.z) / dt)
    previous = w.camera.quaternion.clone()
    heading = w.player.root.quaternion.clone()
  }
  console.log(
    angle.toFixed(2),
    'max camera turn, body turn, speed',
    ...[peak, posePeak, speed].map((x) => x.toFixed(2)),
  )
  assert(s.done && speed < 1.56 && peak < 12 && posePeak < 12)
}
