// bun qa/rig-audit.ts [CWT FIM ...] [--strict]
// Sample the actual skinned mesh after the camera scene has applied its
// float, line and plate constraints. Bone speeds alone miss blend flips.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'

const cases: [string, number, number][] = [
  ['CWT', 9, 30],
  ['CWT', 30, 15],
  ['CWT', 31, 10],
  ['CWT', 70, 10],
  ['CWTB', 30, 15],
  ['CNF', 2, 25],
  ['FIM', 9, 30],
  ['DYN', 4, 50],
  ['DYN', 4, 100],
  ['DYNB', 4, 100],
  ['DNF', 4, 150],
  ['2×50', 4, 100],
  ['STA', 4, 30],
  ['VWT', 0, 30],
  ['NLT', 0, 30],
  ['SKA', 0, 30],
]
const args = process.argv.slice(2)
const codes = args.filter((s) => s !== '--strict')
for (const code of codes) assert(cases.some(([c]) => c === code), 'No rig fixture for ' + code)
const hz = 60
const mm = (v) => (v * 1000).toFixed(1)
const threshold = 0.04 // 40 mm change in the frame step, not total travel
const ropeRadius = 0.0105

for (const [code, id, target] of cases) {
  if (codes.length && !codes.includes(code)) continue
  const d = new Dive({ code, target, site: sites[id] })
  const w = cameraScene(0, d.gear)
  w.dive = d
  const movie = timeline(demo(code, id, target, {}))
  const { suit } = w.player
  const { joints, weights } = suit.mesh.geometry.attributes
  const pair = (i) => [joints.getX(i), joints.getY(i)].map((j) => suit.list[j].name).sort().join('/')
  // Include the armpit where a third bone can affect a spine-dominated vertex.
  const ids = []
  for (let i = 0; i < weights.count; i++) {
    if (weights.getY(i) > 0.1 && /Arm|Shoulder|Spine2/.test(pair(i))) ids.push(i)
  }
  assert(ids.length, 'No blended upper-body vertices')
  let current = new Float32Array(ids.length * 3)
  let prev = current.slice()
  let older = current.slice()
  const stamp = (t) => t < movie.finish ? t.toFixed(3) : '+' + (t - movie.finish).toFixed(3)
  const hits = new Map()
  const point = V(), centre = V()
  let nearest = Infinity,
    nearestAt,
    collisions = 0,
    peak = 0
  for (let frame = 0; frame <= (movie.end - movie.start) * hz; frame++) {
    const t = movie.start + frame / hz
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    skin(suit, ids, current)
    // In body space, a fast reach may be smooth. A sudden reversal or
    // jump changes the displacement vector sharply between adjacent steps.
    if (frame >= 2) {
      for (let j = 0; j < current.length; j += 3) {
        const x = current[j] - 2 * prev[j] + older[j]
        const y = current[j + 1] - 2 * prev[j + 1] + older[j + 1]
        const z = current[j + 2] - 2 * prev[j + 2] + older[j + 2]
        const change = x * x + y * y + z * z
        peak = Math.max(peak, change)
        if (change <= threshold ** 2) continue
        const index = ids[j / 3]
        const label = d.phase + ' ' + pair(index)
        if ((hits.get(label)?.change ?? 0) >= change) continue
        const step = (a, b) => Math.hypot(a[j] - b[j], a[j + 1] - b[j + 1], a[j + 2] - b[j + 2])
        const now = step(current, prev)
        const last = step(prev, older)
        hits.set(label, {
          index,
          change,
          step: Math.max(now, last),
          t: now > last ? t : t - 1 / hz,
        })
      }
    }
    const tmp = older
    older = prev
    prev = current
    current = tmp

    // Measure both faces and the edge rails against the animated line.
    if (code === 'CWT') {
      let distance = Infinity
      for (const piece of w.player.mono.flexible) {
        const pos = piece.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(w.player.mono.object.matrixWorld)
          if (point.y > 0 || point.y < -target - 1) continue
          w.diveLine.sample(-point.y, centre).add(w.lineGroup.position)
          distance = Math.min(distance, (point.x - centre.x) ** 2 + (point.z - centre.z) ** 2)
        }
      }
      if (distance < ropeRadius ** 2) collisions++
      if (distance < nearest) {
        nearest = distance
        nearestAt = t
      }
    }
  }
  assert(Number.isFinite(peak))
  console.log(code, sites[id].name, target + 'm · peak step change', mm(Math.sqrt(peak)) + ' mm')
  for (const [label, { index, change, step, t }] of hits) {
    const info = 'step ' + mm(step) + ' mm, change ' + mm(Math.sqrt(change)) + ' mm'
    console.log(' ', stamp(t) + 's', label, 'vertex', index, info)
  }
  if (code === 'CWT') {
    assert(Number.isFinite(nearest))
    const gap = mm(Math.sqrt(nearest) - ropeRadius) + ' mm at ' + stamp(nearestAt) + 's'
    console.log('  blade clearance', gap, '·', collisions, 'intersecting frames')
  }
  if (args.includes('--strict') && (hits.size || collisions)) process.exitCode = 1
}
