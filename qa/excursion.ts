import assert from 'node:assert/strict'
import { SurfaceSwim, forestSites, bankRadius, logAt } from '../src/drift.ts'
import { forestBank } from '../src/bank.ts'
import { restingCroc } from '../src/steve.ts'
import { Dive } from '../src/engine.ts'
import { advanceRest } from '../src/surface.ts'
import { sites } from '../src/world.ts'
import { reefGarden } from '../src/architecture.ts'
import {
  DoubleSide,
  Group,
  Matrix4, Mesh, InstancedMesh, BufferGeometry,
  MeshBasicMaterial,
  Raycaster,
  ShaderMaterial,
} from 'three'
import { rootCurtain } from '../src/deadwood.ts'
import { landmarks } from '../src/landmarks.ts'
import { cameraScene } from './camera-scene.ts'
import { cliff } from '../src/scene.ts'
import { V } from '../src/ocean.ts'
for (const site of sites.filter((s) => ['reef', 'dahab'].includes(s.water)))
  for (const low of [true, false]) {
    const scene = new Group()
    const fixture = {
      scene,
      low,
      dive: new Dive({ code: 'CWT', site, target: Math.min(30, site.max) }),
      sea: { mat: () => new MeshBasicMaterial(), reefMaterial: () => new MeshBasicMaterial() },
    }
    const world: typeof fixture & {
      bed?: Mesh, shoreFloor?: (x: number, z: number) => number, reefRocks?: InstancedMesh
    } = fixture
    cliff(world)
    if (site.feature === 'lighthouse') {
      assert.equal(scene.children.length, 0, 'A vertical wall cuts through the Lighthouse sand slope')
      landmarks(world)
      assert(world.bed && world.shoreFloor(0, -8) < world.shoreFloor(0, 0))
      assert.equal(reefGarden(world), undefined)
      continue
    }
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
assert.equal(bankRadius(2), 15)
assert.equal(bankRadius(35), 9.45)
for (const site of sites) {
  const d = new Dive({ site, target: site.pool ? 50 : 10, code: site.pool ? 'DYN' : 'CWT' })
  const s = (d.drift = new SurfaceSwim(d))
  for (let j = 0; j < 1080; j++) {
    s.step(1 / 60, true, j < 760 ? 0 : (j - 760) * 0.018)
    if (site.id === 2 && j === 420) assert(!s.nearSteve && !s.atBank && s.logDistance > 4)
    if (site.id === 2 && j === 735) assert(s.nearSteve)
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
] as const) {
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
    pressFrames = 0,
    elbowLead = 0,
    peakSpeed = 0,
    peakAt = 0,
    kick = 0
  const previousHand = []
  const pitches: number[] = [], neck: number[] = [], depths: number[] = []
  let releases = 0, reachPitch = 0, pullPitch = -1, hipMin = 0, hipMax = -1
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
    const phase = s.cycle % 1
    const { Spine2, Head } = suit.bones
    pitches.push(Math.asin(V(0, 1, 0).applyQuaternion(Spine2.q).z))
    neck.push(Head.q.angleTo(Spine2.q))
    const gaze = V(0, 0, 1).applyQuaternion(Head.q).applyQuaternion(root.quaternion)
    if (phase < .09 || phase > .9) reachPitch = Math.min(reachPitch, gaze.y)
    if (phase > .4 && phase < .56) pullPitch = Math.max(pullPitch, gaze.y)
    hipMin = Math.min(hipMin, hip.y)
    hipMax = Math.max(hipMax, hip.y)
    // Measure in chest space so the body rising out of the water
    // cannot stand in for actually loading the hands.
    depths.push(arms[1].c.clone().sub(Spine2.pos).applyQuaternion(Spine2.q.clone().invert()).z)
    if (s.lastWake === s.age) {
      const i = (4 * s.nextWake + s.wakes.length - 4) % s.wakes.length
      const wrist = point(arms[1].c)
      assert(phase > .26 && phase < .54, 'Wake during glide')
      assert(Math.hypot(wrist.x - s.wakes[i], wrist.z - s.wakes[i + 1]) < .15, 'Wake missed the pull')
      releases++
    }
    if (s.pace > peakSpeed) {
      peakSpeed = s.pace
      peakAt = phase
    }
    for (const [k, arm] of arms.entries()) {
      const palm = arm.end.quaternion
      const fore = arm.c.clone().sub(arm.b).normalize().applyQuaternion(palm.clone().invert())
      assert(Math.abs(Math.atan2(fore.x, fore.y)) < .4, code + ' bent wrist during surface sweep')
      assert(Math.abs(Math.atan2(fore.z, fore.y)) < .44, code + ' flexed wrist during surface sweep')
      if (previousHand[k]) assert(previousHand[k].angleTo(palm) < .12, code + ' jerky palm rotation')
      previousHand[k] = palm.clone()
      if (phase > .29 && phase < .46) {
        const elbow = point(arm.b), wrist = point(arm.c)
        elbowLead += elbow.y - wrist.y
        pressFrames++
      }
    }
    assert(jaw.z - hip.z > 0.52 && hip.y > -0.25, code + ' vertical torso')
    // Only the catch and insweep have room for an almost vertical forearm.
    const loaded = phase > .26 && phase < .64
    assert(Math.max(a.y, b.y) < .025 && Math.min(a.y, b.y) > (loaded ? -.54 : -.32), code + ' hand depth')
    if (phase > .38 && phase < .45) assert(Math.max(a.y, b.y) < -.36, code + ' shallow press')
    wide = Math.max(wide, b.x - a.x)
    narrow = Math.min(narrow, b.x - a.x)
    if (last) fastest = Math.max(fastest, a.distanceTo(last) * 60)
    last = a
    lowest = Math.min(lowest, left.y, right.y)
    kick = Math.max(kick, Math.abs(left.y - right.y))
  }
  assert(releases >= 2, 'No pair of stroke wakes')
  assert(Math.max(...depths) - Math.min(...depths) > .10, code + ' flat sweep')
  if (code === 'CWTB') {
    const swing = Math.max(...pitches) - Math.min(...pitches)
    const bend = neck.reduce((a, b) => a + b, 0) / neck.length
    assert(reachPitch < -.55 && pullPitch > -.14, 'No head dip on reach or lift on the pull')
    assert(hipMax - hipMin > .065, 'Pelvis frozen under the chest')
    assert(swing > .24 && swing < .4 && bend < .76, 'Head-up swimming depends too much on the neck')
    console.log('Surface chest swing and mean neck angle (degrees)', (swing * 180 / Math.PI).toFixed(1),
      (bend * 180 / Math.PI).toFixed(1))
  }
  assert(wide > 0.88 && narrow > 0.045 && narrow < 0.2 && fastest < 3, code + ' uneven sweep')
  assert(pressFrames > 24 && elbowLead / pressFrames > .074, code + ' dropped elbows during catch')
  assert(peakAt > .46 && peakAt < .60, code + ' speed peak outside the pull')
  assert(lowest > -0.55 && lowest < -0.21, code + ' trailing feet')
  if (code === 'CWT') assert(kick < 0.015, 'Monofin feet separated')
  if (code === 'CWTB') assert(kick > 0.14, 'Bifins moving together')
  assert(slip < 0.025 && s.speed < 0.001 && s.trim < 0.02, code + ' sliding backward on release')
}

// Match the isolated swim sequence in the frame viewer. Look for a
// smooth gaze change just after the chest lifts.
for (const hz of [30, 60, 120]) {
  const w = cameraScene(0)
  w.time = 0
  const d = w.dive = new Dive({ site: sites[2], code: 'CWTB', target: 10 })
  const s = d.drift = new SurfaceSwim(d)
  const { root, head, suit } = w.player
  const { Head, Spine2 } = suit.bones
  let previous: number | undefined, peakSpeed = 0
  const strokes = Array.from({ length: 3 }, () => ({
    chest: -1, gaze: -1, chestAt: 0, gazeAt: 0, press: [0, 0],
  }))
  const lastZ: number[] = []
  for (let i = 0; i < 8 * hz; i++) {
    s.step(1 / hz, true, 0)
    w.render(1 / hz)
    const stroke = strokes[Math.floor(s.cycle) - 1]
    if (!stroke) continue
    // Water is stationary in this fixture. A hand moving
    // toward the chest can still slide forward if the swimmer is faster.
    const phase = s.cycle % 1
    let gap = 0
    for (const [k, arm] of w.player.arms.entries()) {
      const palm = root.localToWorld(arm.c.clone().lerp(arm.fingers[2][0].pos, .72))
      const facing = V(0, 0, -arm.side).applyQuaternion(arm.end.quaternion).applyQuaternion(root.quaternion)
      if (phase > .25 && phase < .43 && facing.z < -.55) {
        stroke.press[k] += Math.max(0, lastZ[k] - palm.z)
      }
      lastZ[k] = palm.z
      if (phase > .34 && phase < .38) {
        const height = root.localToWorld(arm.b.clone()).y - root.localToWorld(arm.c.clone()).y
        assert(height > .18 && facing.z < -.57, 'Set the forearm under a high elbow with palm facing back')
      }
      if (phase > .51 && phase < .6) assert(-arm.side * facing.x > .73, 'Palms should face each other on recovery')
      gap += Math.min(...arm.fingers.flat().map(joint => joint.to.x * arm.side))
    }
    assert(gap > .016, 'Hands crossed while gathering for recovery')
    const eye = head.localToWorld(V(0, .096, .155)).y
    if (previous !== undefined) peakSpeed = Math.max(peakSpeed, Math.abs(eye - previous) * hz)
    previous = eye
    const lift = -V(0, 1, 0).applyQuaternion(Spine2.q).z
    const gaze = V(0, 0, 1).applyQuaternion(Head.q).applyQuaternion(root.quaternion).y
    if (lift > stroke.chest) Object.assign(stroke, { chest: lift, chestAt: i })
    if (gaze > stroke.gaze) Object.assign(stroke, { gaze, gazeAt: i })
  }
  assert(peakSpeed > .17 && peakSpeed < .36, 'Abrupt or missing camera lift')
  for (const { gazeAt, chestAt, press } of strokes) {
    assert(press.every(distance => distance > .04), 'Each palm should press backward through the water')
    const delay = (gazeAt - chestAt) / hz
    assert(delay > .05 && delay < .18, 'The swimmer should look up just after the chest lifts')
  }
}

for (const id of forestSites) {
  const d = new Dive({ code: 'CWTB', site: sites[id], target: 10 })
  for (const low of [false, true]) {
    const stone = { value: null }
    const bank = forestBank({ scene: new Group(), dive: d, low, sea: { u: {} } }, stone)
    assert.equal(bank.material.uniforms.stone, stone)
    bank.updateMatrixWorld(true)
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      const outward = V(Math.sin(angle), 0, Math.cos(angle))
      const eye = outward.clone().multiplyScalar(bankRadius(id) - 1.15)
      eye.y = -.14
      const hit = new Raycaster(eye, outward, 0, 2.2).intersectObject(bank, false)[0]
      assert(hit && hit.distance > .05 && hit.distance < 2.15, 'Missing submerged bank at ' + [id, low, i])
    }
    assert(bank.layers.isEnabled(1), 'Missing shore reflection')
    const g: BufferGeometry = bank.geometry
    for (const attribute of Object.values(g.attributes)) assert(attribute.array.every(Number.isFinite))
    assert(g.index.count / 3 < (low ? 65000 : 125000))
    bank.geometry.dispose()
    bank.material.dispose()
  }
  for (let i = 0; i < 36; i++) {
    const s = (d.drift = new SurfaceSwim(d))
    const angle = (i * Math.PI) / 18
    for (let j = 0; j < 1390; j++) {
      s.step(1 / 60, true, angle)
      assert(s.bankDistance >= bankRadius(id) - s.limit - 0.00001)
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

// Long holds used to leave the player at rest against an invisible wall.
let routes = 0
for (const id of [2, 4, 16, 31, 35, 38]) {
  const d = new Dive({ site: sites[id], target: 10, code: id === 4 ? 'DYN' : 'CWT' })
  for (const hz of [30, 60, 120]) {
    for (let deg = 0; deg < 360; deg += 30) {
      const s = new SurfaceSwim(d)
      s.cruise = s.pool || s.forest || deg % 60 !== 0
      let yaw = (deg * Math.PI) / 180,
        length = 0
      for (let i = 0; i < 90 * hz; i++) {
        const x = s.x,
          z = s.z
        yaw = s.advance(1 / hz, !s.cruise, yaw)
        length += Math.hypot(s.x - x, s.z - z)
        if (i > 2 * hz) assert(s.speed > 0.08, 'Stalled swim ' + id + ' at ' + deg + '° ' + hz + ' Hz')
        if (s.forest) assert(s.bankDistance >= 1.149)
        if (s.angelita) assert(Math.hypot(Math.max(0, Math.abs(s.x - logAt.x) - 1.37), s.z - logAt.z) > 1.159)
      }
      assert(length > 95)
      assert(Math.abs(s.metres - length) < 1e-6)
      s.returnHome()
      assert(!s.cruise)
      for (let j = 0; j < 36 * hz && !s.done; j++) s.advance(1 / hz, false, yaw)
      assert(s.done && s.distance < 0.001)
      routes++
    }
  }
}
console.log(routes + ' long swims and returns across 30, 60 and 120 Hz passed.')

// Compare against screen right before the turn, since each camera uses a
// different yaw convention. A stationary wake should stay where it was shed.
for (const eyes of [true, false]) {
  for (const side of [-1, 1]) {
    const w = cameraScene(0)
    w.time = 0
    const d = (w.dive = new Dive({ site: sites[2], code: 'CWT', target: 10 }))
    const s = (d.drift = new SurfaceSwim(d, w))
    s.eyes = eyes
    const swim = (frames, held) => {
      for (let i = 0; i < frames; i++) w.yaw = s.advance(1 / 60, held, w.yaw)
    }
    swim(180, true)
    w.render(1 / 60)
    const right = V(1, 0, 0).applyQuaternion(w.camera.quaternion)
    const start = V(s.x, 0, s.z)
    const latest = ((s.nextWake + s.wakes.length / 4 - 2) * 4) % s.wakes.length
    const pair = s.wakes.slice(latest, latest + 8)
    assert(pair[3] > 0 && pair[7] > 0 && pair[2] === pair[6])
    assert(Math.hypot(pair[0] - pair[4], pair[1] - pair[5]) > 0.45)
    w.rotate(100 * side, 0)
    swim(60, true)
    assert(V(s.x, 0, s.z).sub(start).dot(right) * side > 0.25)
    assert.deepEqual(s.wakes.slice(latest, latest + 8), pair)
    swim(270, false)
    assert(s.speed < 0.01 && s.age - s.lastWake > 2.16)
  }
}
console.log('PASS · Screen-relative drag in both swim cameras and persistent, fading stroke wakes')

for (const id of [2, 4]) {
  const d = new Dive({ site: sites[id], code: id === 4 ? 'DYN' : 'CWT', target: 10 })
  const s = new SurfaceSwim(d)
  let yaw = 0
  for (let i = 0; i < 925; i++) yaw = s.advance(1 / 60, true, i === 360 && s.pool ? Math.PI / 2 : yaw)
  assert(s.pool ? s.atLaneLine : s.atLog)
  s.cruise = true
  for (let i = 0; i < 260; i++) yaw = s.advance(1 / 60, false, yaw)
  assert(s.speed > 0.85 && !s.atLog && !s.atLaneLine)
  s.cruise = false
  for (let i = 0; i < 220; i++) yaw = s.advance(1 / 60, false, yaw)
  assert(s.speed < 0.01 && s.pace < 0.05)
}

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

// Include the two frames that are outside SurfaceSwim itself. They exposed
// jumps between the saved surface camera and the orbit, particularly when
// cancelling a turn halfway through releasing the float.
for (const id of [2, 4, 31]) {
  for (const view of [0, 1, 2, 3]) {
    const w = cameraScene(view)
    const d = (w.dive = new Dive({ site: sites[id], code: id === 4 ? 'DYN' : 'CWTB', target: 10 }))
    w.camera.aspect = 390 / 679
    w.w = w.host.clientWidth = 390
    w.h = w.host.clientHeight = 679
    for (const [yaw, pitch, back, turn] of [
      [Math.PI, 0, 56, 1],
      [-1.96, 0.4, 36, 1],
      [-1.37, -0.15, 121, 1],
      [-2.88, 0.45, 111, -1],
      [0, 0, 111, 0],
    ] as const) {
      w.time = 5
      w.yaw = yaw
      w.pitch = pitch
      w.distance = 1.55
      d.rest = yaw === Math.PI && !d.pool ? 1 : 0
      w.render(0)
      const s = (d.drift = new SurfaceSwim(d, w))
      const dt = 1 / 60
      w.reset()
      for (let i = 0; i < 850 && !s.done; i++) {
        const q = w.camera.quaternion.clone()
        const pos = w.camera.position.clone()
        const root = w.player.root
        const body = root.quaternion.clone()
        const palms = () => w.player.arms.map((a) => root.localToWorld(a.fingers[2][2].pos.clone()))
        const old = palms()
        if (i === back) s.returnHome()
        if (i === 80) {
          w.pitch = 0.95
          w.distance = 1.65
        }
        d.rest = Math.max(0, d.rest - dt / 0.92)
        w.yaw = turn * Math.min(i * dt * 1.68, back === 56 ? 1.27 : 1.57)
        s.step(dt, true, w.yaw)
        if (s.done) {
          d.drift = null
          w.reset()
        }
        w.render(dt)
        const message = [id, view, yaw, back, i].join(' / ')
        if (i !== 80) assert(q.angleTo(w.camera.quaternion) < Math.PI / 18, 'Camera discontinuity ' + message)
        if (i === 0 || s.done)
          assert(pos.distanceTo(w.camera.position) < 0.1, 'Abrupt camera handoff ' + message)
        assert(body.angleTo(root.quaternion) < Math.PI / 18, 'Body discontinuity ' + message)
        assert(
          palms().every((p, j) => p.distanceTo(old[j]) < 0.09),
          'Palm discontinuity ' + message,
        )
      }
      assert(s.done)
    }
  }
}
console.log('60 complete camera handoffs and interrupted releases passed.')

{
  const w = cameraScene(0),
    d = (w.dive = new Dive({ site: sites[2], code: 'CWT', target: 10 }))
  w.time = 0
  const s = (d.drift = new SurfaceSwim(d, w))
  for (const [distance, direction] of [
    [-100, 1],
    [-8, 0],
    [0, 0],
    [7, 0],
    [95, -1],
  ] as const) {
    s.steer(distance)
    assert(s.rudder === direction)
  }
  s.steer(0)
  let last = s.shoreAhead
  for (let i = 0; i < 940; i++) {
    s.step(1 / 60, true, 0)
    assert(s.shoreAhead <= last + 1e-6)
    last = s.shoreAhead
    if (i < 85) continue
    s.eyes = true
    w.render(1 / 60)
    assert(!w.player.head.visible && w.camera.position.y > 0.09)
    assert(w.camera.position.distanceTo(w.player.head.localToWorld(V(0, 0.096, 0.155))) < 0.001)
  }
  assert(s.nearSteve)
  s.eyes = false
  w.render(0)
  assert(w.player.head.visible)
  const view = w.camera.quaternion.clone(),
    gaze = s.gaze
  w.framing = { orbit: 1.55, zoom: 1, free: false }
  w.render(0)
  assert(view.angleTo(w.camera.quaternion) > 1)
  w.framing = null
  w.render(0)
  assert(s.gaze === gaze && view.angleTo(w.camera.quaternion) < 1e-5)
}
console.log('Steering, distance ahead, first-person and paused orbit passed.')

// Swim out face down in Dahab, then look back past the rim. With the
// camera below the mask, aiming at the reef used to crop the whole head.
for (const [width, height] of [[960, 540], [390, 844], [844, 390]]) {
  const w = cameraScene(0), cam = w.camera
  const d = w.dive = new Dive({ code: 'CWTB', site: sites[1], target: 10 })
  w.w = w.host.clientWidth = width
  w.h = w.host.clientHeight = height
  cam.aspect = width / height
  cam.updateProjectionMatrix()
  w.time = 0
  w.render(0)
  const s = d.drift = new SurfaceSwim(d, w)
  w.reset()
  d.snorkeling = true
  const turn = (i: number) => .5 - .5 * Math.cos(Math.min(1, (i - 390) / 150) * Math.PI)
  const last = cam.quaternion.clone()
  const step = (swim: boolean) => {
    advanceRest(d, 1 / 30)
    w.yaw = s.advance(1 / 30, swim, w.yaw)
    w.render(1 / 30)
  }
  for (let i = 0; i < 75; i++) step(false)
  for (let i = 0; i < 555; i++) {
    if (i > 390) w.rotate(4.15 * (turn(i) - turn(i - 1)) / .006, 0)
    if (i) step(i <= 390)
    cam.updateMatrixWorld()
    const at = width + '×' + height + ' frame ' + i
    if (i) assert(last.angleTo(cam.quaternion) < Math.PI / 60, 'Sudden camera swing at ' + at)
    last.copy(cam.quaternion)
    for (const x of [-.1, .1]) for (const y of [0, .17]) for (const z of [-.09, .13]) {
      const p = w.player.head.localToWorld(V(x, y, z)).project(cam)
      assert(p.z < 1 && Math.abs(p.x) < .9 && Math.abs(p.y) < .82, 'Cropped hood at ' + at)
    }
  }
}

// A moving neck can stay clear while a long blade passes through the
// shoreline. Test the flexed vertices at full extension through a U-turn.
for (const code of ['CWT', 'CWTB']) {
  const w = cameraScene(0),
    d = (w.dive = new Dive({ site: sites[2], code, target: 10 }))
  const p = V()
  for (const back of [false, true])
    for (const degrees of [0, 80, 170, 200, 250, 310]) {
      const s = (d.drift = new SurfaceSwim(d, w))
      w.time = 0
      const yaw = (degrees * Math.PI) / 180
      for (let i = 0; i < 1040; i++) s.step(1 / 60, true, yaw)
      if (back) s.returnHome()
      for (let i = 0; i < 196; i++) {
        s.step(1 / 60, true, yaw + Math.PI)
        w.render(1 / 60)
        const meshes = code === 'CWT' ? [w.player.mono.object] : w.player.legs.map((l) => l.blade.object)
        for (const mesh of meshes) {
          const a = mesh.geometry.attributes.position
          for (let j = 0; j < a.count; j += 4) {
            p.fromBufferAttribute(a, j).applyMatrix4(mesh.matrixWorld)
            if (p.y < -0.48) continue
            assert(Math.hypot(p.x, p.z) < bankRadius(2), code + ' blade in shore at ' + degrees + '°')
          }
        }
      }
    }
}
console.log('24 turn and return blade checks passed.')

// Use the real batched meshes. Check support at both ends of the breath
// cycle, then project the eye and snout through both swimmer cameras.
const windfall = new Group()
const surface = new ShaderMaterial({ uniforms: {
  base: { value: { r: .5, g: .5, b: .5 } },
  shine: { value: 0 }, glow: { value: 0 }, pattern: { value: 0 },
} })
const breathe = restingCroc({ scene: windfall, sea: { u: {}, mat: () => surface } })
const [log, steve] = windfall.children[0].children
for (const t of [1, 3]) {
  breathe(t, 0)
  windfall.updateMatrixWorld()
  for (const [x, z] of [[.578, -.014], [.49, -.001], [0, -.015], [-.45, 0], [-.59, .021], [-.76, .08]]) {
    const ray = new Raycaster(steve.localToWorld(V(x, .12, z)), V(0, -1, 0))
    const crest = ray.intersectObject(log)[0]?.point.y
    const contact = ray.intersectObject(steve, true).at(-1)?.point.y - crest
    assert(contact < .008 && contact > (x === 0 ? -.024 : -.018), 'Log contact at ' + x + ' was ' + contact)
  }
}
let portraits = 0
for (const height of [679, 844]) for (const degrees of [-6.8, -6.5, -6, -5, -4, -3, -2, 0, 2, 4, 5]) {
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ site: sites[2], code: 'CWTB', target: 10 }))
  w.camera.aspect = 390 / height
  w.w = w.host.clientWidth = 390
  w.h = w.host.clientHeight = height
  w.time = 0
  const s = (d.drift = new SurfaceSwim(d, w))
  for (let i = 0; i < 1040; i++) s.step(1 / 60, true, (degrees * Math.PI) / 180)
  assert(s.nearSteve)
  for (const eyes of [false, true]) {
    s.eyes = eyes
    w.render(0)
    w.camera.updateMatrixWorld()
    const onScreen = (p) => Math.abs(p.project(w.camera).x) < 0.91 && Math.abs(p.y) < 0.88
    assert(onScreen(steve.localToWorld(V(.36, .108, -.051))), 'Cropped eye at ' + degrees)
    assert(onScreen(steve.localToWorld(V(.613, .037, -.016))), 'Cropped snout at ' + degrees)
    if (!eyes) assert(onScreen(w.player.head.localToWorld(V(0, .085, 0))), 'Cropped swimmer at ' + degrees)
    portraits++
  }
}
console.log(portraits + ' angled portrait approaches to the log passed.')

// At the jungle edge the old chase camera looked straight down at the
// hood. A half-turn should show both swimmer and float in one shot.
let largestMove = 0
for (const id of forestSites) for (const [width, height] of [[390, 844], [884, 455]]) {
  const w = cameraScene(0)
  const d = w.dive = new Dive({ site: sites[id], code: 'CWT', target: 10 })
  w.camera.aspect = width / height
  w.w = w.host.clientWidth = width
  w.h = w.host.clientHeight = height
  for (let i = 0; i < 9; i++) {
    w.time = 0
    const s = d.drift = new SurfaceSwim(d, w)
    const heading = i * Math.PI * 2 / 9
    for (let j = 0; j < 1020; j++) s.step(1 / 60, true, heading)
    w.time = 17
    for (let j = 0; j <= 220; j++) {
      s.step(1 / 60, false, heading + Math.min(Math.PI, 1.12 * j / 60))
      w.yaw = s.gaze
      const last = w.camera.position.clone()
      w.render(1 / 60)
      if (j) largestMove = Math.max(largestMove, last.distanceTo(w.camera.position))
    }
    w.camera.updateMatrixWorld()
    const buoy = w.buoy.getWorldPosition(V()).project(w.camera)
    const head = w.player.head.localToWorld(V(0, .085, 0)).project(w.camera)
    assert(Math.abs(buoy.x) < .92 && Math.abs(buoy.y) < .8 && buoy.z < 1, 'Missing float on turn at ' + id)
    assert(Math.abs(head.x) < .76 && Math.abs(head.y) < .67 && head.z < 1, 'Missing swimmer at ' + id)
  }
}
assert(largestMove < .2, 'Camera jumped at the bank by ' + largestMove)
console.log('72 views back to the buoy passed. Largest camera step', largestMove.toFixed(3), 'm at 60 Hz')

// Retain the lip in a snorkeler's view near shore, but keep the canopy
// out of the light shaft in a dive.
for (const id of forestSites) {
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ site: sites[id], code: 'CWT', target: 10 }))
  w.bank = new Group()
  w.time = 0
  w.render(0)
  assert(w.bank.visible)
  const s = (d.drift = new SurfaceSwim(d))
  s.eyes = true
  d.snorkel = 1
  d.snorkeling = true
  for (let j = 0; j < 1050; j++) s.step(1 / 60, true, .78)
  const expose = w.horizon.expose
  w.horizon.expose = () => false
  w.render(0)
  assert(w.camera.position.y < 0 && w.bank.visible, 'Missing bank beneath the surface at ' + id)
  w.horizon.expose = expose
  d.drift = null
  d.snorkel = 0
  d.snorkeling = false
  d.phase = 'down'
  d.t = 5
  d.d = 4
  w.render(1 / 60)
  assert(w.camera.position.y < -1 && !w.bank.visible, 'Dry bank blocking underwater light at ' + id)
  d.phase = 'protocol'
  d.t = 20
  d.d = 0
  d.exitBlend = 1
  w.render(1 / 60)
  assert(w.bank.visible, 'Missing bank on resurfacing at ' + id)
}
console.log('Four dry bank and underwater cliff transitions passed.')

// The water plane hides the tops of the roots from the dive camera. The
// open forest bank hides them for swimmers, but enclosed caves have no bank.
for (const site of sites.filter((s) => s.water === 'cenote')) {
  for (const low of [true, false]) {
    const mesh = rootCurtain({ scene: new Group(), low, sea: { u: {} }, dive: { site } })
    const pos = mesh.geometry.attributes.position
    let top = -Infinity,
      shallowRadius = Infinity
    for (let i = 0; i < pos.count; i++) {
      const v = V().fromBufferAttribute(pos, i)
      top = Math.max(top, v.y)
      if (v.y > -0.48) shallowRadius = Math.min(shallowRadius, Math.hypot(v.x, v.z))
    }
    if (forestSites.includes(site.id)) {
      assert(top > 0.065 && shallowRadius > bankRadius(site.id) - 0.45, site.name + ' roots in open water')
    } else assert(top < 0, site.name + ' roots protrude into air')
  }
}

// Probe the real, displaced triangles. A point buried in solid limestone
// has an odd number of crossings on the way out of the torus.
let bases = 0
for (const site of sites.filter((s) => ['bells', 'pit', 'kinha', 'belize'].includes(s.feature))) {
  for (const low of [true, false]) {
    const scene = new Group()
    const mat = () => new ShaderMaterial({ side: DoubleSide })
    landmarks({ scene, low, sea: { u: {}, mat, reefMaterial: mat }, dive: { site } })
    scene.updateMatrixWorld(true)
    const calcite = scene.children.find((o): o is InstancedMesh => o instanceof InstancedMesh && o.geometry.type === 'LatheGeometry')
    const ledge = scene.children.find((o) => o instanceof Mesh && o.geometry.type === 'TorusGeometry')
    const matrix = new Matrix4(),
      ray = new Raycaster()
    if (site.feature === 'belize') {
      const wall = scene.children.find(o => o instanceof Mesh && o.geometry.type === 'CylinderGeometry')!
      ray.ray.direction.set(-1, 0, 0)
      for (const z of [-7, -4, -.49, 2, 6]) {
        const at = (d: number) => {
          ray.ray.origin.set(0, -d, z)
          return ray.intersectObject(wall, false)[0].distance
        }
        // There has to be open water behind the pendant tips. A
        // nearly vertical chalk wall here swallows their silhouettes.
        assert(at(39) > at(33) + 6, 'No undercut at z = ' + z)
      }
    }
    ray.ray.direction.set(0, 1, 0)
    const { position, uv } = calcite.geometry.attributes
    for (let i = 0; i < calcite.count; i++) {
      calcite.getMatrixAt(i, matrix)
      matrix.premultiply(calcite.matrixWorld)
      for (let j = 0; j < position.count; j++) {
        if (uv.getY(j) !== 0) continue
        ray.ray.origin.fromBufferAttribute(position, j).applyMatrix4(matrix)
        assert(ray.intersectObject(ledge, false).length % 2, site.name + ' exposed calcite base ' + i)
      }
      bases++
    }
  }
}
console.log('Root clearance and ' + bases + ' embedded calcite bases passed.')
