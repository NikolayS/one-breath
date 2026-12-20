// bun qa/rise.ts [CWTB CNF ...]
// Compare the moving skin and wrist lead against the inflated tube over
// the last part of the ascent and through the recovery signals. The same
// clock and replay samples drive qa/critique.html → Rise and Finish.
import assert from 'node:assert/strict'
import { Matrix4 } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const cases: [string, number, number][] = [
  ...['CWT', 'CWTB', 'CNF', 'FIM', 'VWT', 'NLT', 'SKA'].map((code): [string, number, number] => [code, 2, 30]),
  ['CWTB', 30, 15],
  ['CWT', 31, 10],
  ['CNF', 70, 10],
]
const args = process.argv.slice(2)
for (const code of args) assert(cases.some(([name]) => code === name), 'No ascent fixture for ' + code)
const hz = 60
const point = V()
const inverse = new Matrix4()
const pose = new Matrix4()
const mm = (gap) => (gap * 1000).toFixed(1)
// Signed distance to the nylon, in the pitching float's own coordinates.
function clearance(p) {
  return Math.hypot(Math.hypot(p.x, p.z) - 0.465, p.y - 0.014) - 0.154
}
const failures = []
for (const [code, id, target] of cases) {
  if (args.length && !args.includes(code)) continue
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ code, site: sites[id], target }))
  const movie = timeline(demo(code, id, target, {}))
  assert(movie.hasSurface, 'Missing recovery phase for ' + code)
  const { root, suit } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const names = Array.from({ length: joints.count }, (_, i) => suit.list[joints.getX(i)].name)
  const vertices = new Float32Array(3 * names.length)
  const lead = w.cord.geometry.attributes.position
  const nearest = new Map()
  function record(part, gap, time) {
    const key = part.includes('Hand') ? 'hand' : part === 'Head' ? 'head' : part === 'lead' ? 'lead' : 'body'
    if (gap < (nearest.get(key)?.gap ?? Infinity)) nearest.set(key, { part, gap, time })
  }
  for (let frame = -4 * hz; frame <= (movie.end - movie.finish) * hz; frame++) {
    const t = movie.finish + frame / hz
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    w.buoy.updateWorldMatrix(true, false)
    inverse.copy(w.buoy.matrixWorld).invert()
    pose.multiplyMatrices(inverse, root.matrixWorld)
    skin(suit, null, vertices)
    for (let i = 0; i < names.length; i++) {
      point.fromArray(vertices, 3 * i).applyMatrix4(pose)
      if (Math.abs(point.y - 0.014) > 0.5) continue
      record(names[i], clearance(point), frame / hz)
    }
    if (w.cord.visible) {
      for (let i = 0; i < lead.count; i++) {
        point.fromBufferAttribute(lead, i).applyMatrix4(inverse)
        record('lead', clearance(point), frame / hz)
      }
    }
  }
  const label = code + ' ' + sites[id].name + ' ' + target + 'm'
  const report = []
  for (const key of ['head', 'hand', 'body', 'lead']) {
    const hit = nearest.get(key)
    assert(Number.isFinite(hit?.gap), label + ' missing ' + key)
    const { part, gap, time } = hit
    const description = part + ' ' + mm(gap) + 'mm @ ' + time.toFixed(3) + 's'
    report.push(description)
    // Allow a few mm of pressure on soft fabric at fingertip contact.
    if (gap < (key === 'hand' ? -0.004 : -0.001)) failures.push(label + ' ' + description)
  }
  console.log(label + ' · ' + report.join(' · '))
}
assert.equal(failures.length, 0, 'Buoy penetrations relative to surfacing\n' + failures.join('\n'))
