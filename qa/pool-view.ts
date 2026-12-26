// On a phone nobody swims behind the readouts or between the lens and the
// athlete, on any length, at the wall or while the diver surfaces.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Vector3 } from 'three'
import { Athlete } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { Officials } from '../src/observer.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const material = new MeshBasicMaterial()
const body = (who: Athlete) => [...who.arms, ...who.legs].flatMap(({ lo, mid, end }: any) => [lo?.pos, mid?.pos, end?.position]).filter(Boolean)
  .concat(who.arms.flatMap(a => a.fingers.map(f => f[2].to))).map(p => who.root.localToWorld(p.clone()))
  .concat([new Vector3(0, .09, .1), new Vector3(0, .2, 0)].map(p => who.head.localToWorld(p)), who.root.position.clone())
// Text on a phone held upright: the site, the distance and time on the left,
// pulse, reserve and effort on the right. Pixels from the top, as measured.
const text = (x: number, w: number) => w > 380 ? (x < 207 ? 278 : 240) : x < 160 ? 257 : 222
let frames = 0, seen = 0
for (const [code, target, mode, race] of [['DNF', 100, 'Training'], ['DYN', 75, 'Training'], ['DYNB', 50, 'Training'],
  ['DNF', 100, 'Competition'], ['DYN', 100, 'Training', true]] as const) {
  const log = ascentDemo({ code, site: 4, target, system: 'AIDA' } as Parameters<typeof ascentDemo>[0])
  const rig: any = cameraScene(0, log.kit), scene = new Group()
  const d = rig.dive = new Dive({ site: sites[4], code, target, perks: log.kit, mode })
  if (race) d.race = { ghost: { gear: log.kit } } as any
  const movie = timeline(log)
  rig.officials = new Officials(scene, { ...rig.sea, mat: () => material }, d)
  for (const [w, h] of [[390, 844], [320, 690]]) for (const view of [0, 1]) {
    rig.state.view = view
    rig.w = rig.host.clientWidth = w
    rig.h = rig.host.clientHeight = h
    rig.camera.aspect = w / h
    rig.camera.updateProjectionMatrix()
    for (let t = movie.start; t < movie.finish + 1.5; t += .4) {
      movie.sample(d, t)
      rig.time = t - movie.start
      rig.render(0)
      rig.camera.updateMatrixWorld()
      scene.updateMatrixWorld(true)
      const eye = rig.camera.position, own = body(rig.player).map(p => ({ far: p.distanceTo(eye), at: p.clone().project(rig.camera) }))
      const box = ['x', 'y'].map(k => [Math.min(...own.map(o => o.at[k])), Math.max(...own.map(o => o.at[k]))])
      const near = Math.min(...own.map(o => o.far))
      for (const [i, who] of rig.officials.team.entries()) {
        if (!who.root.visible) continue
        for (const p of body(who)) {
          const at = p.clone().project(rig.camera)
          if (at.z > 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) continue
          seen++
          const label = `${code} ${target} ${mode}, view ${view}, ${w} px, person ${i} at ${t.toFixed(1)} s, ${d.d.toFixed(1)} m`
          const y = (1 - at.y) / 2 * h, x = (1 + at.x) / 2 * w
          if (eye.y < 0) assert(y > text(x, w), label + ' is behind the readouts, ' + y.toFixed(0) + ' px from the top')
          const over = at.x > box[0][0] && at.x < box[0][1] && at.y > box[1][0] && at.y < box[1][1]
          assert(!over || p.distanceTo(eye) > near, label + ' is in front of the athlete')
        }
      }
      frames++
    }
  }
}
assert(seen > frames, 'Nobody watches over the athlete')
console.log('PASS · ' + frames + ' frames on a phone, nobody in front of the athlete or the readouts')
