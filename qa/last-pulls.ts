// A free immersion diver keeps pulling after the water starts to lift. The last
// pulls end about 5 m down, no harder than the deep ones, and a short glide follows.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const failures: string[] = []
const check = (ok: boolean, text: string) => { if (!ok) failures.push(text) }
for (const [site, target] of [[0, 40], [1, 100]]) {
  const log = ascentDemo({ code: 'FIM', site, target, system: 'AIDA' }), movie = timeline(log)
  const w = cameraScene(0), d = w.dive = new Dive({ code: 'FIM', site: sites[site], target })
  let cycle = -1, moved = 0, still = 0, ends = 99, deep = 0, light = 0, open = 0, loose = 0
  for (let t = movie.finish - 45; t < movie.finish; t += .1) {
    movie.sample(d, t)
    if (!d.up || d.d > 28) continue
    if (d.d > 18) deep = Math.max(deep, -d.v)
    else if (d.d > 7 && d.d < 14) light = Math.max(light, -d.v)
    if (cycle < 0 || Math.abs(d.cycle - cycle) > .004) {
      if (cycle >= 0 && d.d < 20) ends = d.d
      cycle = d.cycle
      moved = t
    } else if (d.d > 6.5) still = Math.max(still, t - moved)
    if (d.d < 7 || d.d > 20) { open = t; continue }
    // Some hand closes on the rope in every pull.
    w.time = t
    w.render(0)
    const held = w.player.arms.some(({ fingers }: typeof w.player.arms[0]) => {
      const palm = w.player.root.localToWorld(fingers[2][0].pos.clone().lerp(fingers[0][2].pos, .5))
      return palm.distanceTo(w.diveLine.sample(-palm.y, V()).add(w.lineGroup.position)) < .02
    })
    if (held) open = t
    loose = Math.max(loose, t - open)
  }
  const name = `FIM ${target}`
  console.log(name, { still: +still.toFixed(1), ends: +ends.toFixed(1), deep: +deep.toFixed(2), light: +light.toFixed(2), loose: +loose.toFixed(1) })
  check(still < 2, `${name}: hangs in one pose for ${still.toFixed(1)} s on the way up`)
  check(ends > 3.2 && ends < 6.5, `${name}: the last pull ends at ${ends.toFixed(1)} m`)
  check(light < deep * 1.1, `${name}: the last pulls are harder than the deep ones`)
  check(loose < 2.6, `${name}: ${loose.toFixed(1)} s without a hand on the rope`)
}
assert.equal(failures.length, 0, '\n' + failures.join('\n'))
