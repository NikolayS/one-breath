import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { Dive } from '../src/engine.ts'
import { strokePose, Athlete } from '../src/diver.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { resurface } from '../src/resurface.ts'
import { finishLoad, breathingRate, recoveryPhase } from '../src/vitals.ts'
import { cameraScene } from './camera-scene.ts'

const easy = { t: 18, energy: 81, phase: 'protocol' }
const hard = { t: 181, energy: 6, phase: 'protocol' }
const easyPose = resurface(easy, .30, Infinity, Infinity, 0)
const hardPose = resurface(hard, .30, Infinity, Infinity, 0)
assert(hardPose.chest > easyPose.chest + .27)
assert(hardPose.breathing > easyPose.breathing + .2)
for (const finish of [easy, hard]) {
  const load = finishLoad(finish)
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
let frames = 0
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
    }
    assert(poseAt(movie.end - movie.finish).finish.acknowledged >= 1)
    assert.deepEqual(poseAt(.51).finish, first.finish)
    for (const [width, height] of [[320, 568], [390, 800], [1280, 720]]) {
      scene.w = scene.host.clientWidth = width
      scene.h = scene.host.clientHeight = height
      scene.camera.aspect = width / height
      scene.camera.updateProjectionMatrix()
      for (let frame = -120; frame <= 90; frame++) {
        const time = frame / 30
        poseAt(time)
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
        frames++
        if (time < 0) continue
        assert(Math.abs(guard.x) < .97 && Math.abs(guard.y) < .78, 'escort outside frame ' + label)
        assert((swimmer.x - guard.x) * width / 2 > height * .095, 'faces overlap ' + label)
      }
    }
  }
}
console.log(frames, 'finish frames · breathing, signal timing, backward seek and escort framing')
