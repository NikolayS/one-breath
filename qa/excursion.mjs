import assert from 'node:assert/strict'
import { SurfaceSwim, forestSites, bankRadius, logAt } from '../docs/drift.js'
import { forestBank } from '../docs/bank.js'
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

// Compare the real wrist and heel trajectories with the local waterline.
// The neck is the tracking point through the transition to a vertical tread.
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const w = cameraScene(0)
  w.time = 0
  const d = (w.dive = new Dive({ code, site: sites[2], target: 10 }))
  const s = (d.drift = new SurfaceSwim(d))
  const { root, suit, arms, legs } = w.player
  const point = (p) => root.localToWorld(p.clone())
  let high = -Infinity,
    slip = 0,
    wide = 0,
    narrow = 10,
    last,
    fastest = 0,
    lowest = 0,
    kick = 0
  for (let i = 0; i < 520; i++) {
    s.step(1 / 60, i < 240, 0)
    w.render(1 / 60)
    const jaw = point(suit.bones.Head.point(V(0, 0.648, 0.11)))
    high = Math.max(high, jaw.z)
    slip = Math.max(slip, high - jaw.z)
    assert(jaw.y > 0.03, code + ' submerged face')
    if (i < 110 || i >= 240) continue
    const [a, b] = arms.map((arm) => point(arm.fingers[2][2].pos))
    const [left, right] = legs.map((leg) => point(leg.c))
    const hip = point(suit.bones.Hips.pos)
    assert(jaw.z - hip.z > 0.52 && hip.y > -0.25, code + ' vertical torso')
    assert(Math.max(a.y, b.y) < 0.025 && Math.min(a.y, b.y) > -0.32, code + ' hand depth')
    wide = Math.max(wide, b.x - a.x)
    narrow = Math.min(narrow, b.x - a.x)
    if (last) fastest = Math.max(fastest, a.distanceTo(last) * 60)
    last = a
    lowest = Math.min(lowest, left.y, right.y)
    kick = Math.max(kick, Math.abs(left.y - right.y))
  }
  assert(wide > 0.88 && narrow > 0.045 && narrow < 0.2 && fastest < 3, code + ' uneven sweep')
  assert(lowest > -0.55 && lowest < -0.21, code + ' trailing feet')
  if (code === 'CWT') assert(kick < 0.015, 'Monofin feet separated')
  if (code === 'CWTB') assert(kick > 0.14, 'Bifins moving together')
  assert(slip < 0.025 && s.speed < 0.001 && s.trim < 0.02, code + ' sliding backward on release')
}

for (const id of forestSites) {
  const d = new Dive({ code: 'CWTB', site: sites[id], target: 10 })
  for (const low of [false, true]) {
    const bank = forestBank({ scene: new Group(), dive: d, low, sea: { u: {} } })
    assert(bank.layers.isEnabled(1), 'Missing shore reflection')
    const g = bank.geometry
    for (const attribute of Object.values(g.attributes)) assert(attribute.array.every(Number.isFinite))
    assert(g.index.count / 3 < (low ? 65000 : 125000))
    bank.geometry.dispose()
    bank.material.dispose()
  }
  for (let i = 0; i < 36; i++) {
    const s = (d.drift = new SurfaceSwim(d))
    const angle = (i * Math.PI) / 18
    for (let j = 0; j < 1100; j++) {
      s.step(1 / 60, true, angle)
      assert(s.bankDistance >= bankRadius - s.limit - 0.00001)
      if (id === 2) assert(Math.hypot(Math.max(0, Math.abs(s.x - logAt.x) - 1.37), s.z - logAt.z) > 1.159)
    }
    assert(s.atBank || (id === 2 && s.logDistance < 2.22), 'Stuck before reaching the bank')
    assert(s.speed < 0.01 && s.trim < 0.035, 'Stroke continued into a stationary obstacle')
    const oldX = s.x,
      oldZ = s.z
    for (let j = 0; j < 210; j++) s.step(1 / 60, true, angle + Math.PI)
    assert(Math.hypot(s.x - oldX, s.z - oldZ) > 1.6, 'Unable to swim away from the shore')
    s.returnHome()
    for (let j = 0; j < 850 && !s.done; j++) s.step(1 / 60, false, 0)
    assert(s.done && s.distance < 0.001)
  }
}
console.log('Surface glide, kicks, sculling and 144 shore approaches passed.')

// Reproduce the portrait view, including steering during the initial
// orbit and looking back from an obstacle before pressing Return.
for (const id of [2, 4, 31]) {
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ site: sites[id], code: id === 4 ? 'DYN' : 'CWT', target: 10 }))
  w.camera.aspect = 390 / 679
  w.w = w.host.clientWidth = 390
  w.h = w.host.clientHeight = 679
  for (let i = -18; i < 18; i++) {
    w.time = 0
    w.reset()
    const s = (d.drift = new SurfaceSwim(d))
    let lastView, lastPose
    for (let j = 0; j < 1700 && !s.done; j++) {
      if (j === 774) s.returnHome()
      w.yaw = (i * Math.PI) / 18 + (Math.max(0, j - 600) / 60) * 1.28
      s.step(1 / 60, true, w.yaw)
      w.render(1 / 60)
      if (lastView) {
        assert(lastView.angleTo(w.camera.quaternion) < Math.PI / 18, 'Abrupt camera turn')
        assert(lastPose.angleTo(w.player.root.quaternion) < Math.PI / 18, 'Abrupt body turn')
      }
      lastView = w.camera.quaternion.clone()
      lastPose = w.player.root.quaternion.clone()
    }
    assert(s.done)
  }
}
console.log('108 portrait camera paths passed.')
