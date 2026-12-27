import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import assert from 'node:assert/strict'
import { Group, Quaternion } from 'three'
import { markerStrip } from '../src/tags.ts'
import { V } from '../src/ocean.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { Dive, events, smooth } from '../src/engine.ts'
import { strokePose } from '../src/diver.ts'
import { FLUID, SWIM } from '../src/eyewear.ts'
import { sites } from '../src/world.ts'

const scene = cameraScene(2)
scene.eyeShare = { value: 0 }
const actor = scene.player
const cam = scene.camera
const marker = markerStrip()
marker.computeBoundingBox()
let nearestMarker = Infinity
let frames = 0,
  gapMin = Infinity,
  gapMax = -Infinity,
  peak = 0,
  stamp = ''
for (const [code, event] of Object.entries(events)) {
  const site = sites[event.pool ? 4 : 0],
    target = event.pool ? (event.speedEvent || 2) * 50 : 25
  const d = (scene.dive = new Dive({ site, code, target }))
  const movie = timeline(demo(code, site.id, target))
  for (const flag of scene.labels) flag.removeFromParent()
  scene.labels = []
  if (!event.pool) for (let station = 5; station < target; station += 5) {
    const flag = new Group()
    flag.position.y = -station
    scene.labels.push(flag)
    scene.lineGroup.add(flag)
  }
  const from = -3,
    to = movie.finish
  const previous = new Quaternion()
  for (let i = 0; i < Math.round((to - from) * 60); i++) {
    const t = from + i / 60
    movie.sample(d, t)
    scene.time = t + 3
    scene.render(0)
    const id = code + ' at ' + t.toFixed(3)
    assert(Number.isFinite(cam.position.length() + cam.quaternion.length()), id)
    if (event.pool && !d.sta && t > 5 && Math.abs(actor.root.position.z) < 12 &&
        d.target - d.d > 6 && !d.recover) {
      assert(cam.getWorldDirection(V()).y < -.9, id + ' lost sight of pool floor')
    }
    for (const flag of scene.labels) {
      if (!flag.visible || Math.abs(cam.position.y - flag.position.y) > .4) continue
      const eye = flag.worldToLocal(cam.position.clone())
      const gap = marker.boundingBox!.distanceToPoint(eye)
      nearestMarker = Math.min(gap, nearestMarker)
      assert(gap > .055, id + ' depth marker across the lens')
    }
    const pose = strokePose(d, 0, scene.time)
    const eye = smooth((pose.eq - .28) / .54)
    const socket = V(-(pose.pinchSide || 1) * .027 * eye, .096 + .008 * eye, .155 + .033 * eye)
    assert(
      cam.position.distanceTo(actor.head.localToWorld(socket)) < 0.0001,
      id + ' detached camera',
    )
    if (i > 0) {
      const speed = (previous.angleTo(cam.quaternion) * 180) / Math.PI
      if (speed > peak) {
        peak = speed
        stamp = id
      }
    }
    previous.copy(cam.quaternion)
    if (t < 0) {
      assert(cam.position.y > 0.11, id + ' camera submerged')
      assert(actor.head.localToWorld(V(0, 0.029, 0.146)).y > 0.085, id + ' lip submerged')
      if (!event.pool) {
        for (const f of actor.arms[0].fingers) {
          const tip = scene.buoy.worldToLocal(actor.root.localToWorld(f.at(-1).to.clone()))
          const gap = Math.hypot(Math.hypot(tip.x, tip.z) - 0.465, tip.y - 0.014) - 0.154
          gapMin = Math.min(gapMin, gap)
          gapMax = Math.max(gapMax, gap)
          assert(gap > -0.003 && gap < 0.024, id + ' missed buoy ' + gap)
        }
      }
    }
    if (t > 1.05 && t < 1.84 && !event.pool) assert(cam.getWorldDirection(V()).y < -0.68, id + ' lost line')
    frames++
  }
  // Speed events finish at the submerged pad. Follow the camera through
  // emergence and keep the player's own face out of view on both sides.
  if (d.sprint) for (const delay of [-.15, 0, .01, .10, .20, .30]) {
    movie.sample(d, movie.finish + delay)
    scene.render(0)
    assert(!actor.head.visible, code + ' lost first person during the pad touch')
    if (delay <= .01) assert(cam.position.y < 0, code + ' emerged ahead of pad contact')
    if (delay >= .20) assert(cam.position.y > .10, code + ' did not rise from the pad')
  }
  movie.sample(d, movie.finish + (d.sprint ? .40 : .01))
  scene.render(0)
  assert(cam.position.y > 0.1 && !actor.head.visible, code + ' lost first person at the surface')
  if (code === 'CWT') {
    movie.sample(d, 9)
    for (const view of [2, 3, 2, 0, 2]) {
      scene.state.view = view
      scene.render(0)
      assert.equal(scene.eyeShare.value > 0, view === 2)
    }
    scene.state.motion = false
    scene.render(0)
    assert.equal(scene.eyeShare.value, 0)
    scene.state.motion = true
  }
}
console.log(
  frames,
  'first-person frames · fingertip centres',
  Math.round(gapMin * 1000),
  'to',
  Math.round(gapMax * 1000),
  'mm above float · peak degrees per frame',
  peak.toFixed(2),
  stamp,
)
assert(peak < 9, 'Unexpected camera rotation at ' + stamp)
assert(Number.isFinite(nearestMarker))
console.log('Closest depth marker', Math.round(nearestMarker * 1000), 'mm from lens')

// A vertical freefall leads with the crown. Keep the line in view on a
// narrow phone, including when the bifin swimmer moves alongside it.
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const film = ascentDemo({ site: 0, code, target: 60, system: 'AIDA' })
  const movie = timeline(film)
  const turn = film.film.find(f => f[9] > 0)[9] / 100
  for (const light of [false, true]) {
    const rig = cameraScene(2, film.kit)
    const d = rig.dive = new Dive({ site: sites[0], code, target: 60, perks: film.kit })
    if (light) rig.updateTorch = () => {}
    const lens = rig.camera
    lens.aspect = 390 / 764
    lens.updateProjectionMatrix()
    const id = code + (light ? ' lit' : ' unlit')
    function gaze(t: number) {
      movie.sample(d, t)
      rig.time = t - movie.start
      rig.render(0)
      lens.updateMatrixWorld()
      return lens.getWorldDirection(V()).applyQuaternion(rig.player.root.quaternion.clone().invert())
    }
    for (const t of [turn + 11, turn - 12, turn - 21]) {
      const rest = gaze(t)
      assert(Math.abs(rest.y) < .22 && rest.z > .6, id + ' neck extended at ' + t)
      const rope = rig.diveLine.sample(-lens.position.y, V()).add(rig.lineGroup.position).project(lens)
      assert(Math.abs(rope.x) < .9 && Math.abs(rope.z) < 1, id + ' rope out of frame at ' + t)
    }
    const resting = gaze(turn - 21)
    rig.rotate(0, -260)
    assert(gaze(turn - 21).y > .85, id + ' cannot glance toward plate')
    rig.recenter(3)
    assert(gaze(turn - 21).angleTo(resting) < .001, id + ' did not relax')
    assert(gaze(turn - 2.5).y > .85, id + ' missed plate check')
    // FIM and CNF are already holding at the plate by this point.
    gaze(turn - 1)
    const plate = V(0, -d.target - .959, 0).add(rig.lineGroup.position).project(lens)
    assert(Math.abs(plate.x) < .5 && Math.abs(plate.y) < .5 && Math.abs(plate.z) < 1,
      id + ' plate not visible during reach')
    assert(gaze(turn - 21).angleTo(resting) < .001, id + ' gaze changed on backward seek')
    rig.framing = { free: true, zoom: 1, pitch: 0, yaw: 0, orbit: 0 }
    rig.rotate(0, -300)
    assert(gaze(turn - 21).y > .75, id + ' photo glance reversed')
  }
}
console.log('Relaxed gaze, portrait framing, deliberate glance, plate and seek verified')

// Looking down is not enough on a narrow screen. Project the actual
// marked line, independently of the lanyard, before any occlusion.
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const log = ascentDemo({ site: 2, code, target: 40, system: 'AIDA' })
  const film = timeline(log)
  const rig = cameraScene(2, log.kit)
  const d = rig.dive = new Dive({ site: sites[2], code, target: 40, perks: log.kit, breath: log.breath })
  const lens = rig.camera
  rig.w = rig.host.clientWidth = 390
  rig.h = rig.host.clientHeight = 764
  lens.aspect = rig.w / rig.h
  lens.updateProjectionMatrix()
  const line = V(), last = new Quaternion()
  let entryMisses = 0, narrowMisses = 0, misses = 0, pulls = 0, rate = 0, nearest = Infinity
  // Probe the first 3 m ahead on entry. During a pull, only count
  // line within 90 cm of the eyes so the next catch is visible.
  function inFrame(start: number, step: number, steps: number, width: number) {
    for (let j = 0; j <= steps; j++) {
      rig.diveLine.sample(start + j * step, line).add(rig.lineGroup.position).project(lens)
      if (Math.abs(line.z) < 1 && Math.abs(line.x) < width && Math.abs(line.y) < .9) return true
    }
    return false
  }
  // The CNF swimmer takes a wider path off the buoy. Keep the 5 m
  // marker's line in sight through the first three kick cycles.
  const entryEnd = code === 'CNF' ? 540 : 168
  const end = code === 'FIM' ? film.finish * 60 : entryEnd + 1
  for (let i = 30; i < end; i++) {
    const t = i / 60
    film.sample(d, t)
    rig.time = 3 + t
    rig.render(0)
    lens.updateMatrixWorld()
    const depth = -lens.position.y
    if (i >= 31 && i <= entryEnd) {
      const start = Math.max(.33, depth - .6)
      if (!inFrame(start, .1, 36, .9)) entryMisses++
      if (!inFrame(start, .1, 36, .9 * (360/808) / lens.aspect)) narrowMisses++
    }
    if (code === 'FIM' && d.d >= 3 && d.d <= 37) {
      pulls++
      if (!inFrame(depth - .9, .045, 40, .9)) misses++
      rig.diveLine.sample(depth, line).add(rig.lineGroup.position)
      nearest = Math.min(nearest, line.distanceTo(lens.position))
      rate = Math.max(rate, last.angleTo(lens.quaternion) * 60 * 180 / Math.PI)
    }
    last.copy(lens.quaternion)
  }
  console.log(code, 'entry frames missing the line on portrait and narrow screens', entryMisses, narrowMisses)
  if (code === 'FIM') {
    console.log('FIM frames missing the line', misses, 'of', pulls, 'closest eye to line (mm)',
      (1000 * nearest).toFixed(1), 'peak pan (°/s)', rate.toFixed(1))
    assert(pulls > 5000 && misses === 0 && nearest > .11 && rate < 85)
  }
  assert.equal(entryMisses + narrowMisses, 0)
}

// The plate fills the view at the grab. Once the hand comes away,
// look for a nearby section of the actual rope through the reversal.
// Start the angular check before contact to catch any last kick that
// snaps the camera when the legs settle.
{
  const point = V(), previous = new Quaternion()
  let samples = 0, misses = 0, peak = 0, approach = 0
  let tagStep = 0, tagFrames = 0
  for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
    for (const [site, target] of [[0, 10], [2, 15], [1, 25], [2, 40], [1, 60], [0, 100], [1, 120]]) {
      const log = ascentDemo({ site, code, target, system: 'AIDA' })
      const film = timeline(log)
      const turn = log.film.find(row => row[9] > 0)[9] / 100
      const rig = cameraScene(2, log.kit)
      const d = rig.dive = new Dive({ site: sites[site], code, target, perks: log.kit, breath: log.breath })
      const lens = rig.camera
      rig.w = rig.host.clientWidth = 360
      rig.h = rig.host.clientHeight = 808
      lens.aspect = rig.w / rig.h
      lens.updateProjectionMatrix()
      let lastTag
      for (let i = -18; i < 324; i++) {
        const t = turn + i / 60
        film.sample(d, t)
        rig.time = 3 + t
        rig.render(0)
        lens.updateMatrixWorld()
        if (i > -18) {
          const rate = previous.angleTo(lens.quaternion) * 60 * 180 / Math.PI
          if (i <= 0) approach = Math.max(approach, rate)
          else peak = Math.max(peak, rate)
        }
        previous.copy(lens.quaternion)
        // The eyes can be smooth while the lifted tag flies past them.
        // Include the step that takes its centre out of the phone view.
        if (code === 'FIM' && d.tag && i <= 44) {
          const p = rig.player.root.localToWorld(rig.returnTag.position.clone()).project(lens)
          if (lastTag && Math.abs(lastTag.x) < 1 && Math.abs(lastTag.y) < 1) {
            const step = Math.hypot((p.x - lastTag.x) * rig.w / 2, (p.y - lastTag.y) * rig.h / 2)
            tagStep = Math.max(tagStep, step)
            tagFrames++
          }
          lastTag = p
        }
        if (i < 12) continue
        samples++
        const bottom = Math.min(-lens.position.y + 1.35, target + .8)
        let visible = false
        for (let j = 0; j < 82; j++) {
          rig.diveLine.sample(bottom - j * .04, point).add(rig.lineGroup.position).project(lens)
          if (Math.abs(point.x) < .9 && Math.abs(point.y) < .9 && Math.abs(point.z) < 1) {
            visible = true
            break
          }
        }
        if (!visible) misses++
      }
    }
  }
  console.log('First-person plate turns', { samples, misses, peak, approach, tagFrames, tagStep })
  assert(tagFrames >= 90 && tagStep < 120, 'FIM tag jumped across the view')
  assert.equal(misses, 0)
  assert(peak < 170 && approach < 70, 'Sudden head rotation at the plate')
}

// A palm used to pass directly across both eyes at 3.67 s. Check the
// approach and the release as well as the moment of full contact.
{
  const log = ascentDemo({ code: 'CWT', site: 1, target: 80, system: 'AIDA' })
  const rig = cameraScene(2, log.kit)
  const d = rig.dive = new Dive({ site: sites[1], target: 80, code: 'CWT', perks: log.kit })
  const movie = timeline(log)
  const arm = rig.player.arms[1]
  const point = V()
  const view = (start, end, amount) => {
    point.lerpVectors(start, end, amount)
    return rig.player.root.localToWorld(point).applyMatrix4(rig.camera.matrixWorldInverse)
  }
  let closed = 0
  for (let i = 144; i <= 1400; i++) {
    const t = i / 60
    movie.sample(d, t)
    rig.time = t - movie.start
    rig.render(0)
    rig.camera.updateMatrixWorld()
    if (strokePose(d, 0, rig.time).eq > .98) closed++
    const palm = view(arm.c, arm.fingers[2][0].pos, .65)
    assert(palm.z >= -.018 || Math.hypot(palm.x, palm.y) > .042 - .37 * palm.z, 'Palm across lens at ' + t)
    for (const finger of arm.fingers) for (const bone of finger) for (const a of [0,.5,1]) {
      const q = view(bone.pos, bone.to, a)
      assert(q.z >= -rig.camera.near || Math.hypot(q.x, q.y) > .009 - .34 * q.z, 'Finger across lens at ' + t)
    }
  }
  assert(closed > 0)
}

// The eyes stay on the rig through every action, even on the frame
// where the diver breaks the surface and the protocol timer starts.
for (const system of ['AIDA', 'CMAS']) {
  for (const [code, target, queued] of [
    ['CWT', 10], ['FIM', 25], ['DYN', 50], ['DYN', 100], ['STA', 50],
    ['CWT', 25, true], ['FIM', 25, true], ['DYN', 50, true], ['DYN', 100, true],
  ] as const) {
    if (queued && system !== 'AIDA') continue
    const site = sites[events[code].pool ? 4 : 0]
    const perks = events[code].pool ? { optic: SWIM, clip: 0x48e0e0 } :
      code === 'FIM' ? { optic: FLUID, clip: 0x34afff } : {}
    const movie = timeline(demo(code, site.id, target, perks, system))
    const rig = cameraScene(2, perks)
    const d = rig.dive = new Dive({ site, code, target, perks, system })
    const { player, camera } = rig
    rig.w = rig.host.clientWidth = 390
    rig.h = rig.host.clientHeight = 764
    camera.aspect = rig.w / rig.h
    camera.updateProjectionMatrix()
    const label = [code, target, system].join(' ') + (queued ? ' quick taps' : '')
    const previous = new Quaternion()
    let sawSignal = false, sawLift = false
    let lastEye, clearFrames = 0
    function sample(t: number) {
      movie.sample(d, t)
      // The player may tap the next button during the mask animation.
      if (queued && d.phase === 'protocol' && d.protocol > 0) {
        d.signalAt = d.maskAt
        d.protocol = 2
      }
      rig.time = t - movie.start
      rig.render(0)
      camera.updateMatrixWorld()
    }
    for (let i = -1; i <= Math.floor((movie.end - movie.finish) * 60); i++) {
      sample(movie.finish + i / 60)
      assert(!player.head.visible && player.suit.uniforms.firstPerson.value === 1, label)
      const pose = strokePose(d, 0, rig.time)
      const eye = player.head.worldToLocal(camera.position.clone())
      const lifting = pose.remove > .23 && pose.remove < .8
      const pinching = d.pool && !d.sta && target % 50 === 0 && pose.unclip > 0 && pose.unclip < .87
      assert(eye.distanceTo(V(0, .096, .155)) < (lifting || pinching ? .034 : .0001), label)
      if (pinching) {
        // At the wall favour the eye opposite the reaching hand, without
        // moving forward through the lens or losing the clip as it comes off.
        const across = d.laps % 2 ? eye.x : -eye.x
        assert(across > -.0001 && Math.abs(eye.z - .155) < .0001, label + ' eye crossed the grip')
        if (pose.unclip > .43 && pose.unclip < .54) assert(across > .028, label + ' palm across both eyes')
      }
      if (pose.unclip >= .48 && pose.unclip < .54) assert(player.clipMount?.visible, label + ' clip appeared late')
      if (lastEye) assert(eye.distanceTo(lastEye) < .0035, label + ' abrupt eye shift')
      lastEye = eye
      // The first clear view as the seal breaks should pass through a
      // pane. A centred camera would look into the nose pocket instead.
      if (pose.remove > .47 && pose.remove < .5) {
        assert(player.heldMask.visible, label + ' mask appears late')
        const local = (v) => player.heldMask.worldToLocal(v.applyMatrix4(camera.matrixWorld))
          .add(player.suit.bones.Head.start)
        const origin = local(V())
        const ray = local(V(0, 0, -1)).sub(origin)
        const pane = origin.addScaledVector(ray, (.171 - origin.z) / ray.z)
        assert(pane.x > .024 && pane.x < .049 && Math.abs(pane.y - .739) < .012,
          label + ' nose or rim obscures view')
        clearFrames++
      }
      if (i >= 0) assert(previous.angleTo(camera.quaternion) < .065, label + ' abrupt pan at ' + i)
      previous.copy(camera.quaternion)
      if (pose.remove > .61 && pose.remove < .80) {
        assert(player.heldMask.visible, label + ' mask vanished during lift')
        sawLift = true
      }
      if (pose.signal * (1 - pose.handRelease) > .98) {
        for (const finger of player.arms[1].fingers) {
          const tip = player.root.localToWorld(finger[2].to.clone()).project(camera)
          assert(Math.abs(tip.x) < .98 && Math.abs(tip.y) < .98 && Math.abs(tip.z) < 1,
            label + ' OK gesture cropped on phone')
        }
        sawSignal = true
      }
    }
    assert(sawSignal, label)
    assert.equal(clearFrames >= 2, system === 'AIDA', label)
    assert.equal(sawLift, system === 'AIDA', label)
    sample(movie.finish + .1)
    assert(!player.heldMask.visible, label + ' duplicate mask after seek')
    rig.switchView(0)
    sample(movie.finish + .1)
    assert(player.head.visible, label + ' unable to switch out')
    rig.switchView(2)
    sample(movie.finish + .1)
    assert(!player.head.visible, label + ' unable to return to first person')
  }
}
console.log('First-person protocol · mask lift, OK framing, continuity and manual switching')

// At the far end the goggle hand is also the bracing hand. Track the
// rendered frame across the transfer from the face to the fingertips.
for (const [width, height] of [[390, 764], [1280, 720]]) {
  for (const [code, target] of [
    ['DYN', 50], ['DYN', 100], ['DYNB', 100], ['DNF', 50], ['DNF', 25], ['STA', 45],
  ] as const) {
    const log = ascentDemo({ site: 4, code, target, system: 'AIDA' })
    assert(log.finishPreview && !log.ascentPreview)
    const rig = cameraScene(2, log.kit)
    const { camera, player } = rig
    const d = rig.dive = new Dive({ site: sites[4], code, target, perks: log.kit, system: 'AIDA' })
    const movie = timeline(log), label = code + ' ' + target + ' at ' + width
    rig.w = rig.host.clientWidth = width
    rig.h = rig.host.clientHeight = height
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const sample = (i: number) => {
      const t = movie.finish + i / 60
      movie.sample(d, t)
      rig.time = t - movie.start
      rig.render(0)
      camera.updateMatrixWorld()
    }
    let previous = null, count = 0
    const bridge = () => player.heldMask.localToWorld(V(0, .736, .17).sub(player.suit.bones.Head.start))
    const atLift = new Quaternion()
    for (let i = 160; i <= 221; i++) {
      sample(i)
      const { remove } = strokePose(d, 0, rig.time)
      if (i === 180) atLift.copy(camera.quaternion)
      if (remove < .53) continue
      assert(player.heldMask.visible, label)
      const center = bridge()
      if (previous) assert(previous.distanceTo(center) < .03, label + ' goggle jump at ' + i)
      previous = center
      const grip = player.root.localToWorld(player.arms[0].fingers[1][1].pos.clone())
      const elbow = player.root.localToWorld(player.arms[0].mid.pos.clone())
      assert(25 - Math.abs(elbow.z) > .06, label + ' elbow crossed gutter at ' + i)
      if (remove < .86) {
        const rim = player.heldMask.localToWorld(V(-.043, .767, .194).sub(player.suit.bones.Head.start))
        assert(grip.distanceTo(rim) < .003, label + ' goggle grip lost at ' + i)
      }
      if (remove > .64 && remove < .934) {
        for (const point of [center.clone(), grip]) {
          point.project(camera)
          assert(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1,
            label + ' goggle lift left view at ' + i)
        }
        count++
      }
    }
    assert(count >= 19, label)
    sample(180)
    assert(camera.quaternion.angleTo(atLift) < 1e-6, label + ' seek moved the gaze')
    if (code !== 'STA') {
      // A closed circle viewed edge-on reads as a vertical line.
      rig.switchView(1)
      sample(243)
      const joint = (i: number, j: number) =>
        player.root.localToWorld(player.arms[1].fingers[i][j].pos.clone())
      const index = joint(1, 1)
      const normal = joint(0, 1).sub(index).cross(joint(1, 2).sub(index)).normalize()
      const view = camera.position.clone().sub(index).normalize()
      assert(Math.abs(normal.dot(view)) > .55, label + ' edge-on signal from deck')
    }
  }
}
console.log('Pool finishes · both walls, mid-lane and static, handover, rewind and deck signal')

// A visible mesh can still be entirely off screen. Check the actual
// centre of the moving mask and all five fingers of the raised hand.
// At Dean's, the specialist removes a clip before the goggles, so the
// hand sign comes later than in the mask-only preview at Dahab.
for (const site of [0,1]) for (const [width,height] of [[390,764],[1280,720]]) {
  const log=ascentDemo({code:'CWT', site,target:80,system:'AIDA'})
  const rig=cameraScene(2,log.kit)
  const movie=timeline(log)
  const d=rig.dive=new Dive({site:sites[site],target:80,code:'CWT',perks:log.kit})
  rig.w=rig.host.clientWidth=width
  rig.h=rig.host.clientHeight=height
  const {camera,player}=rig
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  let masks=0, signs=0
  for(let i=80;i<(log.kit.clip ? 275 : 210);i++){
    const t=movie.finish+i/60
    movie.sample(d,t)
    rig.time=t-movie.start
    rig.render(0)
    camera.updateMatrixWorld()
    const pose=strokePose(d,0,rig.time)
    if(pose.remove>.60 && pose.remove<1.06){
      const lens=player.heldMask.localToWorld(V(0,.736,.17).sub(player.suit.bones.Head.start)).project(camera)
      assert(player.heldMask.visible && Math.max(Math.abs(lens.x),Math.abs(lens.y),Math.abs(lens.z))<1,
        'Mask left '+width+' px frame during lift at '+t)
      masks++
    }
    if (pose.signal*(1-pose.handRelease)>.98) {
      for (const finger of player.arms[1].fingers) {
        const tip=player.root.localToWorld(finger[2].to.clone()).project(camera)
        assert(Math.max(Math.abs(tip.x),Math.abs(tip.y),Math.abs(tip.z))<1,'OK out of shot at '+t)
      }
      signs++
    }
  }
  assert(masks>25 && signs>15, sites[site].name+' lift '+masks+' sign '+signs)
}

// The reaching wrists can be well apart even when the thumb pads are
// inside one another. Check the actual skin at the narrowest part of
// the stack, both in the duck dive and once a kick is underway.
for (const code of ['CWT', 'CWTB']) {
  const dive = new Dive({ code, site: sites[1], target: 80 })
  const movie = timeline(ascentDemo({ code, site: 1, target: 80, system: 'AIDA' }))
  const rig = cameraScene(2, dive.gear)
  rig.dive = dive
  const { suit } = rig.player
  const { joints } = suit.mesh.geometry.attributes
  const indices: number[] = [], left: number[] = [], right: number[] = []
  for (let i = 0; i < joints.count; i++) {
    const name = suit.list[joints.getX(i)].name
    if (!name.includes('Hand')) continue
    const offsets = name.startsWith('Left') ? left : right
    offsets.push(3 * indices.length)
    indices.push(i)
  }
  const xyz = new Float32Array(3 * indices.length)
  for (const t of [.95, 1.05, 1.14, 1.4, 1.8, 2.23, 2.44, 6, 104]) {
    movie.sample(dive, t)
    rig.time = t - movie.start
    rig.render(0)
    skin(suit, indices, xyz)
    // Compare signed front-to-back clearance at coincident points
    // in the diver's local XY plane, within 3 mm of mesh sampling.
    let gap = Infinity
    for (const a of left) for (const b of right) {
      const dx = xyz[a] - xyz[b]
      if (Math.abs(dx) > .003) continue
      const dy = xyz[a + 1] - xyz[b + 1]
      if (dx * dx + dy * dy < .003 ** 2)
        gap = Math.min(gap, xyz[a + 2] - xyz[b + 2])
    }
    assert(gap > -.001 && gap < .012, code + ' palm stack at ' + t + ' s, gap ' + gap + ' m')
  }
}
