// bun qa/sea-lion-view.ts
// The sea lions of the Cove pass beside or behind the athlete. Whenever the
// dive begins, none of them swims between the lens and the athlete.
import assert from 'node:assert/strict'
import { Matrix4, Quaternion, Scene, Vector3 } from 'three'
import { Dive } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { seaLion } from '../src/sea-lion.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { hypot, max, min, abs } = Math
const step = .25, circuits = 10, period = 32, count = circuits * period / step
const animals = new Scene(), swim = seaLion({ scene: animals, sea: { u: {} }, low: true })
const names = ['California sea lion', 'California sea lion bull'], one = new Vector3(1, 1, 1)
// Where both are at every moment, seen from their own frame.
const courses = names.map(() => ({ y: new Float32Array(count), at: [] as Vector3[], inverse: [] as Matrix4[] }))
for (let i = 0; i < count; i++) {
  swim(i * step, 5)
  names.forEach((name, k) => {
    const { position, rotation } = animals.getObjectByName(name)!
    courses[k].y[i] = position.y
    courses[k].at.push(position.clone())
    courses[k].inverse.push(new Matrix4().compose(position, new Quaternion().setFromEuler(rotation), one).invert())
  })
}
const half = [[.89, .24, .5], [1.18, .32, .66]], from = new Vector3(), to = new Vector3()
// Does the straight look from `a` to `b` meet the body?
function covers(k: number, i: number, a: Vector3, b: Vector3) {
  from.copy(a).applyMatrix4(courses[k].inverse[i]); to.copy(b).applyMatrix4(courses[k].inverse[i]).sub(from)
  const [l, h, w] = half[k], ox = from.x / l, oy = from.y / h, oz = from.z / w, dx = to.x / l, dy = to.y / h, dz = to.z / w
  const s = max(0, min(1, -(ox * dx + oy * dy + oz * dz) / (dx * dx + dy * dy + dz * dz)))
  return s < .97 && hypot(ox + s * dx, oy + s * dy, oz + s * dz) < 1
}

const report: string[] = [], bad: string[] = []
for (const [target, code] of [[10, 'CWT'], [15, 'CWT'], [15, 'CNF'], [15, 'FIM']] as const) for (const [width, height] of [[1280, 720], [390, 844]]) for (const view of [0, 3]) {
  const scene: any = cameraScene(view), log = publicDemo({ code, site: 30, target, system: 'AIDA' }), movie = timeline(log)
  scene.w = scene.host.clientWidth = width; scene.h = scene.host.clientHeight = height
  scene.camera.aspect = width / height
  scene.camera.updateProjectionMatrix()
  scene.dive = new Dive({ code, target, site: sites[30], perks: log.kit, breath: log.breath, system: log.system })
  // The camera of the dive, once. It keeps its own path whoever swims by.
  const shots: { lens: Vector3, body: Vector3[], depth: number, seen(p: Vector3): boolean }[] = []
  for (let now = max(0, movie.start); now < movie.finish; now += step) {
    movie.sample(scene.dive, now)
    scene.time = now
    scene.render(0)
    scene.camera.updateMatrixWorld()
    const { x, y, z } = scene.player.root.position, lens: Vector3 = scene.camera.position.clone()
    if (lens.y > -.1) continue
    const m = new Matrix4().multiplyMatrices(scene.camera.projectionMatrix, scene.camera.matrixWorldInverse)
    shots.push({ lens, body: [-.9, -.45, 0, .45, .9].map(up => new Vector3(x, y + up, z)), depth: scene.dive.depth,
      seen(p) { to.copy(p).applyMatrix4(m); return to.z < 1 && abs(to.x) < .95 && abs(to.y) < .8 && p.distanceTo(lens) < 14 } })
  }
  let worst = 0, all = 0, dives = 0, met = 0
  for (let wait = 0; wait < count; wait += 4, dives++) {
    let covered = 0, inView = 0
    shots.forEach(({ lens, body, depth, seen }, j) => {
      const i = (wait + j) % count
      let hidden = 0, visible = false
      for (let k = 0; k < 2; k++) {
        if (abs(courses[k].y[i] + depth) >= 10) continue
        hidden = max(hidden, body.filter(b => covers(k, i, lens, b)).length)
        visible ||= seen(courses[k].at[i])
      }
      if (hidden) covered += step
      if (visible) inView += step
    })
    worst = max(worst, covered); all += covered
    if (inView > 2) met++
  }
  const text = `${target} m ${code} ${width}x${height} view ${view}: covered ${(all / dives).toFixed(2)} s a dive, at most ${worst.toFixed(2)} s; seen on ${(100 * met / dives).toFixed(0)}% of dives`
  report.push(text)
  if (worst > 0 || met / dives < .35) bad.push(text)
}
console.log(report.join('\n'))
assert(!bad.length, 'A sea lion between the lens and the athlete, or none in sight:\n  ' + bad.join('\n  '))
