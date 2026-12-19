import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { V } from '../docs/ocean.js'
import { displacement } from '../docs/swell.js'
import { Dive, clamp } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { timeline, demo } from '../docs/film.js'

let lowest = 1,
  kink = 0,
  twist = 0,
  high = -1,
  slide = 0,
  hold,
  peak = 0
for (const [id, period, from] of [[1], [2], [31, 2.6, 132], [70, 3, 72], [30, 8, 0], [70, 12, 270]]) {
  const site = period ? { ...sites[id], weather: { period, from, wind: 12, height: 4.6 } } : sites[id]
  for (const view of [0, 2, 3]) {
    const w = cameraScene(view)
    const d = (w.dive = new Dive({ site, code: 'CWT', target: 15 }))
    const body = w.player,
      a = body.arms[0]
    let previous
    for (let j = 0; j < 750; j++) {
      const time = (w.time = j / 60)
      d.rest = clamp(time / 2.13)
      if (j >= 570) {
        d.phase = 'count'
        d.count = 3 - (j - 570) / 60
      }
      w.render(0)
      const lip = body.root.localToWorld(body.suit.bones.Head.point(V(0, 0.648, 0.11)))
      lowest = Math.min(lowest, lip.y - displacement(site, lip.x, lip.z, time))
      const chin = body.root.localToWorld(body.suit.bones.Head.point(V(0, 0.612, 0.079)))
      high = Math.max(high, chin.y - displacement(site, chin.x, chin.z, time))
      const hand = w.buoy.worldToLocal(body.root.localToWorld(a.fingers[2][0].pos.clone()))
      if (hold) slide = Math.max(slide, hold.distanceTo(hand))
      hold = hand
      kink = Math.max(
        kink,
        (a.lo.pos.clone().sub(a.mid.pos).angleTo(a.fingers[2][0].pos.clone().sub(a.lo.pos)) * 180) / Math.PI,
      )
      twist = Math.max(twist, (a.mid.q.angleTo(a.hi.q) * 180) / Math.PI)
      if (previous) peak = Math.max(peak, previous.distanceTo(lip) * 60)
      previous = lip
      assert(w.camera.position.y > 0)
    }
  }
}
console.log(
  'Recline · lowest lip, max chin, hand slip, kink, twist, peak speed',
  ...[lowest, high, slide, kink, twist, peak].map((n) => n.toFixed(4)),
)
assert(lowest > 0.025 && peak < 1.1 && slide < 0.004 && twist < 98 && kink < 27)
const movie = timeline({ ...demo('FIM', 9, 15, {}), rest: 1 })
const s = new Dive({ code: 'FIM', site: sites[9], target: 15 })
movie.sample(s, 14)
movie.sample(s, -2.9)
assert.equal(s.rest, 1)
