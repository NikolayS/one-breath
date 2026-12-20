import { Group, MeshBasicMaterial } from 'three'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { demo, inspect } from '../src/film.ts'
import { Athlete, strokePose } from '../src/diver.ts'
const mat = new MeshBasicMaterial()
const a = new Athlete(new Group(), { mat: () => mat })
const FPS = 60
for (const code of process.argv.length > 2
  ? process.argv.slice(2)
  : ['CWTB', 'CWT', 'FIM', 'CNF', 'DNF', 'DYN', 'NLT', 'STA']) {
  const event = events[code]
  const site = event.pool ? 4 : 1,
    target = event.pool ? 60 : 20
  const d = new Dive({ code, target, site: sites[site] })
  const r = demo(code, site, target, {})
  const bones = a.suit.list
  const prev = bones.map((b) => b.q.clone())
  const stats: Record<string, { angle: number, seg: string, t: number, phase: number, eq: number, turn: number }> = {}
  for (let i = 0; i < r.time * FPS; i++) {
    const t = i / FPS
    inspect(d, r.film, t)
    const p = strokePose(d, d.filmPhase, t)
    a.animate(p)
    for (let j = 0; j < bones.length; j++) {
      let b = bones[j]
      const angle = (prev[j].angleTo(b.q) * 180) / Math.PI
      const name = b.name.replace(/(Left|Right)/, '').replace(/Hand[A-Za-z]+\d/, 'Finger')
      if (i && angle > (stats[name]?.angle || 12)) {
        stats[name] = { angle, seg: b.name, t, phase: p.cycle % 1, eq: p.eq, turn: p.turn }
      }
      prev[j].copy(b.q)
    }
  }
  console.log(
    code,
    ...Object.values(stats).map(
      (j) =>
        j.seg +
        ' ' +
        j.angle.toFixed() +
        '°@' +
        j.t.toFixed(2) +
        ' p' +
        j.phase.toFixed(2) +
        ' e' +
        j.eq.toFixed(1),
    ),
  )
}
