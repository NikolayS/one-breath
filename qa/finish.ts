import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, type ShaderMaterial } from 'three'
import { Dive } from '../src/engine.ts'
import { strokePose, Athlete } from '../src/diver.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { resurface, responseNod } from '../src/resurface.ts'
import { finishLoad, breathingRate, recoveryPhase } from '../src/vitals.ts'
import { cameraScene } from './camera-scene.ts'
import { shader } from './shader.ts'
import { Officials } from '../src/observer.ts'
import { globe } from '../src/face.ts'
import { FLUID, MASK, SWIM } from '../src/eyewear.ts'

const easy = { t: 18, energy: 81, phase: 'protocol' }
const hard = { t: 181, energy: 6, phase: 'protocol' }
const easyPose = resurface(easy, .30, Infinity, Infinity, 0)
const hardPose = resurface(hard, .30, Infinity, Infinity, 0)
assert(hardPose.chest > easyPose.chest + .27)
assert(hardPose.breathing > easyPose.breathing + .2)
for (const finish of [easy, hard]) {
  // The first breath is a gasp: wide open at once, the ribs still filling after
  // it, then a short fall. The second one is calmer.
  const at = (t: number) => resurface(finish, t, Infinity, Infinity, 0)
  let second = 0, deepest = 0
  for (let t = 2.4; t < 6; t += .02) second = Math.max(second, at(t).breathing), deepest = Math.max(deepest, at(t).chest)
  assert(at(0).breathing === 0 && at(.25).breathing > 1.2, 'the first breath should open the mouth wide')
  assert(second > .2 && second < .6 * at(.25).breathing, 'the second breath should be calmer')
  assert(at(1.3).chest > at(.4).chest && at(1.3).chest > deepest && at(1.95).chest < .6 * at(1.3).chest)
}
for (const finish of [easy, hard]) {
  const load = finishLoad(finish)
  for (const pool of [true, false]) {
    // A long wait at the buoy should allow a glance, a quick signal
    // should interrupt it, and looking ahead in a replay mustn't change it.
    const mask = 1.1, midLook = mask + 2.32 + .43 * load
    const glance = (at: number, hand = Infinity) => resurface({ ...finish, pool }, at, mask, hand, 0)
    assert(glance(midLook).eyes * (pool ? 1 : -1) > .19)
    assert(Math.abs(glance(midLook + .43).eyes) < .05)
    assert.deepEqual(glance(midLook, midLook + .4), glance(midLook))
    assert(glance(midLook + .23, midLook).eyes > .3)
    assert.deepEqual(glance(midLook, midLook), glance(midLook))
    const second = mask + 7.1 + .37 * load
    assert(glance(second).eyes * (pool ? 1 : -1) > .11)
    assert.equal(glance(second, midLook).eyes, 0)
    // An unseen face (mask never removed) has no recovery glance.
    assert.equal(resurface({ ...finish, pool }, second, Infinity, Infinity, 0).eyes, 0)
  }
  // Check a hurried signal, the usual timing and a long wait for
  // the judge. A late blink should never freeze on the last frame.
  for (const handOnly of [true, false]) for (const delay of [.9, 1.4, 6.1, 10]) {
    const hand = 1.02 + delay
    const answer = handOnly ? hand : hand + .51
    let last = 0, peak = 0
    for (let frame = 0; frame <= (answer + 1.31) * 120; frame++) {
      const time = frame / 120
      const { blink } = resurface(finish, time, handOnly ? Infinity : 1.02,
        time >= hand ? hand : Infinity, handOnly ? 0 : Math.max(0, time - answer), handOnly)
      assert(blink >= 0 && blink <= 1 && Math.abs(blink - last) < .17, 'abrupt eyelid movement')
      if (time >= hand + .17 && time < answer + .73) assert.equal(blink, 0)
      if (time > answer + .73) peak = Math.max(peak, blink)
      last = blink
    }
    assert(peak > .99 && last === 0, 'eyes should reopen after the acknowledgement')
    for (const pool of [false, true]) {
      const reply = (age: number) => resurface({ ...finish, pool }, answer + age,
        handOnly ? Infinity : 1.02, hand, handOnly ? 0 : age, handOnly)
      if (!handOnly) {
        assert(responseNod(.21) < 0 && reply(.21).eyeDrop > 0)
        assert(responseNod(.65) > 0 && reply(.65).eyeDrop < -.3)
      }
      const side = pool ? 1 : -1
      assert(Math.abs(reply(.72).glance) < .005, 'turned before finishing the signal')
      const lead = reply(1.06), follow = reply(1.31)
      assert(lead.eyes * side > .3 && Math.abs(lead.glance) < .02, 'eyes should turn first')
      assert(follow.glance * side > .045 && follow.blink === 0, 'head should follow the glance')
      assert.deepEqual(reply(1.06), lead)
    }
  }
  for (let frame = 0; frame <= 20 * 30; frame++) {
    const t = frame / 30
    const pose = resurface(finish, t, 1.1, 2.6, Math.max(0, t - 3.4))
    assert(Object.values(pose).every(Number.isFinite))
    assert(t === 0 ? pose.drainage === 0 : t < 3.6 ? pose.drainage > 0 && pose.drainage < 1 : pose.drainage === 1)
    const rate = breathingRate({ ...finish, surfaceTime: t }, t)
    const measured = (recoveryPhase(t + .001, load) - recoveryPhase(t, load)) * 60000 / (2 * Math.PI)
    assert(Math.abs(rate - measured) < .51)
  }
}

const scene = cameraScene(0)
const material = new MeshBasicMaterial()
scene.safety = new Athlete(new Group(), { mat: () => material }, {}, true)
const head = (who: Athlete) => who.root.localToWorld(who.suit.bones.Head.point(V(0, .728, .124)))
let frames = 0, signals = 0
for (const [code, id] of [['FIM', 2], ['CWTB', 0], ['CNF', 1], ['CWT', 31]] as const) {
  for (const system of ['AIDA', 'CMAS']) {
    const d = scene.dive = new Dive({ code, site: sites[id], system, target: 10 })
    const movie = timeline(demo(code, id, 10, undefined, system))
    const poseAt = (at: number) => {
      movie.sample(d, movie.finish + at)
      return strokePose(d, d.filmPhase, movie.finish + at)
    }
    const first = poseAt(.51)
    assert(first.finish.glance < -.1)
    if (system === 'AIDA') {
      assert(poseAt(1.75).finish.blink > .96)
      assert(poseAt(1.22).finish.blink === 0)
      const lift=poseAt(1.99).finish, lower=poseAt(2.26).finish, sign=poseAt(2.91).finish
      assert(lift.eyes<-.75 && lift.eyeDrop<0 && lift.squint>.4)
      assert(lower.eyeDrop>.32 && lower.eyes<-.3)
      const noSign=resurface(d,2.91,1.02,Infinity,0)
      assert(sign.eyes>.15 && sign.breathing<noSign.breathing*.5)
      assert.deepEqual(poseAt(1.99).finish,lift)
    }
    const final = poseAt(movie.end - movie.finish).finish
    assert(final.acknowledged >= 1)
    assert.equal(final.blink, 0)
    assert.deepEqual(poseAt(.51).finish, first.finish)
    for (const [width, height] of [[320, 568], [390, 800], [1280, 720]]) {
      scene.w = scene.host.clientWidth = width
      scene.h = scene.host.clientHeight = height
      scene.camera.aspect = width / height
      scene.camera.updateProjectionMatrix()
      for (let frame = -120; frame <= 90; frame++) {
        const time = frame / 30
        const pose = poseAt(time)
        scene.time = movie.finish + time
        scene.render(0)
        const drainage = scene.player.suit.uniforms.expression.value.w
        if (time < 0) assert.equal(drainage, 0)
        if (time > .1) assert(drainage > 0 && drainage <= 1)
        scene.camera.updateMatrixWorld()
        const guard = head(scene.safety).project(scene.camera)
        const swimmer = head(scene.player).project(scene.camera)
        const label = [code, system, width, time, guard.x.toFixed(3), guard.y.toFixed(3)].join(' ')
        const gap = Math.hypot((swimmer.x - guard.x) * width, (swimmer.y - guard.y) * height)
        assert(gap > height * .088, 'faces merge on approach ' + label)
        const arm = scene.player.arms[0]
        const project = v => scene.player.root.localToWorld(v.clone()).project(scene.camera)
        if (pose.signal * (1 - pose.handRelease) > .98) {
          // The water hides the join when the elbow folds directly
          // under the shoulder. Check the gesture at its full extension.
          const raised = scene.player.arms[1]
          assert(raised.mid.pos.x - raised.hi.pos.x > .09, 'Raised elbow folded into torso ' + label)
          assert(raised.mid.pos.x - raised.lo.pos.x > .025, 'Wrist folded outwards ' + label)
          for (const finger of raised.fingers) {
            const tip=project(finger[2].to)
            assert(Math.abs(tip.x)<.98 && Math.abs(tip.y)<.98, 'Cropped OK sign ' + label)
          }
          signals++
        }
        if (time < 0 && d.d >= .9 && d.d <= 1.35) {
          const elbow = project(arm.b), wrist = project(arm.c)
          for (let i = 0; i <= 6; i++) {
            const p = V().lerpVectors(elbow, wrist, i / 6)
            const clearance = Math.hypot((guard.x - p.x) * width, (guard.y - p.y) * height) / 2
            assert(clearance > height * .04, 'forearm hides the safety diver ' + label)
          }
        }
        if (time >= -.11 && time <= .20) {
          for (const finger of arm.fingers)
            assert(project(finger[2].pos).x > -.93, 'supporting hand out of shot ' + label)
        }
        frames++
        if (time < 0) continue
        assert(Math.abs(guard.x) < .97 && Math.abs(guard.y) < .78, 'escort outside frame ' + label)
        assert((swimmer.x - guard.x) * width / 2 > height * .095, 'faces overlap ' + label)
      }
    }
  }
}
assert(signals > 50)
console.log(frames, 'finish frames ·',signals,'OK gestures, breathing, backward seek and escort framing')

// Trace each iris axis from the actual eyeball to the person getting the
// sign. A single ray from the bridge of the nose misses crossed eyes. A
// fixed direction misses both a judge at the float and a buddy at a wall.
let fixations = 0, worstGaze = 0
const iris = shader((scene.player.suit.mesh.material as ShaderMaterial).fragmentShader)
const eye = (who: Athlete, side: number) =>
  who.root.localToWorld(who.suit.bones.Head.point(V(side * globe.x, globe.y, globe.z)))
for (const [id, code, target, optic] of [
  [0, 'CWTB', 10, MASK], [0, 'CWTB', 10, FLUID], [30, 'FIM', 10, MASK], [30, 'FIM', 10, FLUID],
  [30, 'CWT', 10, MASK], [1, 'CWT', 80, MASK], [2, 'FIM', 25, MASK],
  [4, 'DYN', 50, SWIM], [4, 'DYN', 100, SWIM], [4, 'DNF', 75, SWIM], [4, 'STA', 45, SWIM],
] as const) {
  for (const system of ['AIDA', 'CMAS']) for (const mode of ['Training', 'Competition']) {
    const perks = optic ? { optic, clip: 0x48e0e0 } : {}
    const rig = cameraScene(0, perks), sea = { ...rig.sea, mat: () => material }
    const d = rig.dive = new Dive({ code, site: sites[id], target, system, mode, perks })
    const movie = timeline(demo(code, id, target, perks, system))
    if (!d.pool) rig.safety = new Athlete(new Group(), sea, {}, true)
    if (d.pool || mode === 'Competition') rig.officials = new Officials(new Group(), sea, d)
    const label = [code, target, system, mode, optic ? 'goggles' : 'mask'].join(' ')
    let seen = 0, worst = 0
    for (let tick = 0; tick < 6 * 60; tick++) {
      const t = movie.finish + tick / 60
      movie.sample(d, t)
      rig.time = t + 3
      const pose = strokePose(d, d.filmPhase, rig.time)
      if (pose.signal < .52 || pose.finish.acknowledged > .73) continue
      rig.render(0)
      const { player, answering } = rig
      const face = eye(answering, 0), axis = iris(player.suit.uniforms)
      for (const side of [-1, 1]) {
        const ray = V().fromArray(axis.irisAxis(side)).transformDirection(player.head.matrixWorld)
        const to = face.clone().sub(eye(player, side))
        worst = Math.max(worst, ray.angleTo(to) * 180 / Math.PI)
      }
      seen++
    }
    assert(seen >= 24, label + ' never held the sightline of the person in front')
    assert(worst < 1.5, label + ' gaze wandered ' + worst.toFixed(2) + '° during the sign or nod')
    worstGaze = Math.max(worstGaze, worst)
    fixations += 2 * seen
  }
}
console.log(fixations, 'sightline samples · peak error', worstGaze.toFixed(2), 'degrees')

// Sample the moving blades, forearms and the two faces during the
// approach, including a short dive where the escort starts at the buoy.
const { safety, player, camera } = scene
const width = 390, height = 679
scene.w = scene.host.clientWidth = width
scene.h = scene.host.clientHeight = height
camera.aspect = width / height
camera.updateProjectionMatrix()
let watched = 0, paired = 0, below = 0, finGap = Infinity, hands = Infinity, margin = Infinity
const pixel = V(width / 2, height / 2, 0)
const point = V()
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) for (const target of [10, 30]) {
  const id = target === 30 ? 1 : code === 'FIM' ? 2 : 0
  const d = scene.dive = new Dive({ code, site: sites[id], target })
  const film = demo(code, id, target)
  const movie = timeline(film)
  const start = film.film.find(row => row[6] === 2)[0] / 1000
  for (let i = 0; start + i / 24 < movie.finish; i++) {
    const t = start + i / 24
    movie.sample(d, t)
    scene.time = t + 3
    scene.render(0)
    if (!safety.root.visible) continue
    camera.updateMatrixWorld()
    const swimmer = head(player), guard = head(safety)
    const projected = swimmer.clone().project(camera).multiply(pixel)
    // Compare the two open hands with the opposing forearms, including
    // the near hand at the end of a no-fins sweep.
    for (const arm of player.arms) {
      const a = player.root.localToWorld(arm.b.clone())
      const b = player.root.localToWorld(arm.fingers[2][2].pos.clone())
      for (const support of safety.arms) {
        const finger = safety.root.localToWorld(support.fingers[2][2].pos.clone())
        for (let j = 0; j <= 10; j++) hands = Math.min(hands, finger.distanceTo(point.lerpVectors(a, b, j / 10)))
      }
    }
    if (d.d > 7.2 || d.d < .93) continue
    const gaze = safety.head.getWorldDirection(V())
    if (gaze.dot(swimmer.clone().sub(guard).normalize()) > .94) watched++
    paired++
    for (const leg of safety.legs) {
      const blade = leg.blade.object
      blade.updateWorldMatrix(true, false)
      const pos = blade.geometry.attributes.position
      for (let j = 0; j < pos.count; j += 6) {
        point.fromBufferAttribute(pos, j).applyMatrix4(blade.matrixWorld).project(camera).multiply(pixel)
        finGap = Math.min(finGap, point.distanceTo(projected))
      }
    }
    if (d.d < 6) margin = Math.min(margin, (1 - Math.abs(guard.clone().project(camera).x)) * width / 2)
    if (d.d > 1.12) continue
    below++
    assert(guard.y < -.12 && player.arms[0].end.getWorldPosition(point).y < -.05,
      code + ' escort or wrist emerged before the swimmer')
  }
}
console.log('Escort', { paired, watched, below, finGap, hands, margin })
assert(below >= 12 && paired > 600 && watched / paired > .85)
assert(finGap > 45 && margin > 32 && hands > .1, 'Escort overlaps the swimmer or the frame edge')
