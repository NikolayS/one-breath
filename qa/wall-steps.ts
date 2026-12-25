// A swimmer turning at the wall is quick but never jumps. Follow the head, the
// hips and the feet from the last metres before the touch until the glide, and
// measure how far each of them gets between two frames.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const failures: string[] = []
const check = (ok: boolean, text: string) => { if (!ok) failures.push(text) }
// Centimetres in a sixtieth of a second. The head swings round the hips.
const limit = { head: 6.4, hips: 6, feet: 7 }
type Part = keyof typeof limit
for (const code of ['DYN', 'DYNB', 'DNF']) for (const target of [100, 150]) for (const rate of [1, 2]) {
  // The dive of 150 m turns at both ends of the pool.
  if (target === 150 && rate === 2) continue
  const log = demo(code, 4, target), movie = timeline(log)
  const w = cameraScene(0), d = w.dive = new Dive({ code, site: sites[4], target }), { root, head, legs } = w.player
  const turns = [...new Set<number>(log.film.map((f: number[]) => f[7] > 0 ? f[9] / 100 : 0))].filter(Boolean)
  assert.equal(turns.length, target / 50 - 1)
  for (const [n, turn] of turns.entries()) {
    const most = { head: 0, hips: 0, feet: 0 }, when = { head: 0, hips: 0, feet: 0 }, before = { head: 0, hips: 0, feet: 0 }
    let old: Record<Part, ReturnType<typeof V>> | undefined, spike = 0
    for (let i = -4 * 60 / rate; i < 7 * 60 / rate; i++) {
      const t = turn + i * rate / 60
      movie.sample(d, w.time = t)
      w.render(0)
      root.updateMatrixWorld(true)
      const now = {
        head: head.getWorldPosition(V()), hips: root.position.clone(),
        feet: root.localToWorld(legs[0].c.clone().lerp(legs[1].c, .5)),
      }
      if (old) for (const part of ['head', 'hips', 'feet'] as const) {
        const step = now[part].distanceTo(old[part]) * 100
        if (step > most[part]) [most[part], when[part]] = [step, t - turn]
        if (before[part]) spike = Math.max(spike, step - before[part])
        before[part] = step
      }
      old = now
    }
    const name = `${code} ${target}, wall ${n + 1}${rate > 1 ? ', double speed' : ''}`
    console.log(name.padEnd(32), Object.entries(most).map(([part, cm]) => `${part} ${cm.toFixed(1)} cm at ${when[part as Part].toFixed(2)} s`).join('  '), ' sudden', spike.toFixed(1))
    for (const part of ['head', 'hips', 'feet'] as const)
      check(most[part] < limit[part] * rate, `${name}: the ${part} moves ${most[part].toFixed(1)} cm between two frames`)
    check(spike < 2.6 * rate, `${name}: a step ${spike.toFixed(1)} cm longer than the one before`)
  }
}
assert.equal(failures.length, 0, '\n' + failures.join('\n'))
