// Depth fin technique on the live rig. Effort follows the real load, soft
// strokes glide, bifins move the trunk, and seeking repeats the same kick.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive, events } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { finStroke, strokeEffort } from '../src/fin-stroke.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

const range = (values: number[]) => Math.max(...values) - Math.min(...values)
const turnOf = q => 2 * Math.atan2(q.y, q.w)

function stroke(code: string, depth: number, cycle = 4, pose = {}) {
  const d = new Dive({ code, site: sites[2], target: 30, perks: { clip: 1 } })
  Object.assign(d, { t: 12, d: depth, phase: 'down', v: 1.08, form: 1, drive: 1 }, pose)
  d.equalized = Math.log(d.pressure)
  const w = cameraScene(0, d.gear)
  w.dive = d
  const { suit: { bones }, legs, arms } = w.player
  return Array.from({ length: 96 }, (_, i) => {
    d.t = w.time = 12 + events[code].period * i / 96
    d.cycle = cycle + i / 96
    w.render(0)
    return {
      hands: arms[0].c.z, chest: bones.Spine2.pos.z, waist: bones.Spine1.pos.z, hip: bones.Hips.pos.z,
      heel: legs[0].c.z, pelvisTurn: turnOf(bones.Hips.q), chestTurn: turnOf(bones.Spine2.q),
    }
  })
}
type Sample = ReturnType<typeof stroke>[number]
const travel = (rows: Sample[], key: keyof Sample) => range(rows.map(r => r[key]))

for (const code of ['CWT', 'CWTB']) {
  // Leaving the surface takes a full kick. Near neutral it softens, but a
  // correction with the arms down is still one deliberate movement.
  const [loaded, easing, neutral, trim] = [stroke(code, 4), stroke(code, 12), stroke(code, 16),
    stroke(code, 20, 4, { freefall: 1 })].map(rows => travel(rows, 'heel'))
  assert(loaded > easing * 1.05 && easing > neutral * 1.05, code + ' swims every depth at the same effort')
  assert(neutral > .34 && neutral < .87 * loaded, code + ' soft stroke is lost or still at full power')
  assert(trim > neutral * 1.05, code + ' freefall correction is half-hearted')

  // Neighbouring strokes differ a little, never enough to look like a mistake.
  const kicks = [3, 4, 5, 6, 7, 8].map(n => travel(stroke(code, 8, n), 'heel'))
  const spread = range(kicks) / Math.max(...kicks)
  assert(spread > .01 && spread < .12, code + ' strokes are identical or erratic: ' + spread)
  assert.deepEqual(stroke(code, 8, 5), stroke(code, 8, 5))
  console.log(code, 'heel travel at 4, 12, 16 m and trim (mm)', ...[loaded, easing, neutral, trim].map(n => Math.round(1000 * n)),
    'stroke spread', (100 * spread).toFixed(1) + '%')
}

// The pelvis drives each bifin while the ribs answer the other way. Travel
// has to die out along the spine or the hands leave the line.
{
  const rows = stroke('CWTB', 6)
  const [hip, waist, chest, hands] = (['hip', 'waist', 'chest', 'hands'] as const).map(k => travel(rows, k))
  assert(hip > .02 && waist > .015 && waist < hip * 1.1 && chest < waist * .6, 'Bifin trunk is rigid or sways as one block')
  assert(hands < .02, 'Bifin hands left the streamline')
  const twist = rows.reduce((sum, r) => sum + r.pelvisTurn * r.chestTurn, 0)
  assert(travel(rows, 'pelvisTurn') > .16 && travel(rows, 'pelvisTurn') < .32 && twist < 0, 'Hips and shoulders turned together')
  const lead = rows.reduce((sum, r) => sum + r.pelvisTurn * r.heel, 0)
  assert(lead > 0, 'Hip turned away from its own kick')
  console.log('CWTB hip, waist, chest and hand travel (mm)', ...[hip, waist, chest, hands].map(n => (1000 * n).toFixed(1)))
}

// The quiet part of a soft stroke travels down the body with the wave.
for (const mono of [true, false]) {
  const parts = ['ribs', 'pelvis', 'legs', 'blade'] as const
  const span = mono ? 1 : 2, steps = 400 * span
  const quiet = parts.map(part => {
    // Compare against full effort at the same instant to isolate the glide.
    const f = Array.from({ length: steps }, (_, i) => {
      const cycle = 4.5 + i / 400
      return finStroke(cycle, 1, 0, mono, 0)[part] / finStroke(cycle, 1, 1, mono, 0)[part]
    })
    return f.indexOf(Math.min(...f))
  })
  for (let i = 1; i < quiet.length; i++) assert(quiet[i] > quiet[i-1], 'Glide does not run from the ribs to the blade ' + quiet)
}

// Watch whole dives. No blade may come near the line, no joint may jump, and
// a backward seek must land on the frame that was drawn going forward.
for (const [code, target, form] of [['CWT', 30, 1], ['CWTB', 45, 1], ['CWTB', 30, .1], ['VWT', 30, 1]] as const) {
  const log = publicDemo({ code, site: 1, target, system: 'AIDA', vwtMono: code === 'VWT' ? 1 : 0 }), movie = timeline(log)
  const w = cameraScene(0, log.kit)
  const d = w.dive = new Dive({ code, site: sites[1], target, perks: log.kit })
  const { player } = w, p = V(), line = V()
  const drawn: [number, number[]][] = []
  let nearest = Infinity, last: number[], speed = 0
  const joints = () => [...player.arms, ...player.legs].flatMap(l => [...l.b.toArray(), ...l.c.toArray()])
  function pose(t: number) {
    movie.sample(d, t)
    d.form = form
    w.time = t - movie.start
    w.render(0)
    return joints()
  }
  movie.sample(d, movie.finish)
  const turn = d.turnAt, hz = 30
  // Include the roll onto the VWT sled. The blade used to cross the
  // line before the hands settled on the grips at around 1.6 seconds.
  for (let i = Math.ceil((d.sled ? .75 : 3) * hz); i < (movie.finish - 6) * hz; i++) {
    const t = i / hz
    const now = pose(t)
    if (d.sled) for (const leg of player.legs) {
      const pocket = V(-leg.side * .067, 0, 0).applyQuaternion(player.monoRoot.quaternion).add(player.monoRoot.position)
      assert(pocket.distanceTo(leg.c) < .003, 'Heel left the monofin pocket at ' + t + ' s')
    }
    // The tuck and its hand contacts have their own checks.
    const swimming = t >= 3 && (t < turn - 2 || t > turn + 3)
    if (swimming && last) for (let j = 6 * 2; j < now.length; j += 3)
      speed = Math.max(speed, hz * Math.hypot(now[j] - last[j], now[j+1] - last[j+1], now[j+2] - last[j+2]))
    last = swimming ? now : undefined
    if (i % 97 === 0) drawn.push([t, now])
    if (!d.sled && d.freefall === 1 && d.d < target - 3) continue
    for (const blade of d.e.style === 'mono' ? [player.mono.object] : player.legs.map(l => l.blade.object)) {
      blade.updateWorldMatrix(true, false)
      const points = blade.geometry.attributes.position
      for (let j = 0; j < points.count; j += 3) {
        p.fromBufferAttribute(points, j).applyMatrix4(blade.matrixWorld).sub(w.lineGroup.position)
        nearest = Math.min(nearest, p.distanceTo(w.diveLine.sample(-p.y, line)))
      }
    }
  }
  for (const [t, joint] of drawn.reverse()) assert.deepEqual(pose(t), joint, code + ' changed on a backward seek at ' + t)
  console.log(code, target + ' m, form', form, '· closest blade (mm)', Math.round(1000 * nearest), '· peak knee and heel speed (m/s)', speed.toFixed(2))
  assert(nearest > .11, code + ' blade came close to the line')
  assert(speed < 3.4, code + ' leg jumped between frames')
}

// The surface swim, pools, sleds and pulls keep their own motion.
for (const code of ['FIM', 'CNF', 'VWT', 'DYN', 'DYNB'])
  assert(!new Dive({ code, site: sites[events[code].pool ? 4 : 1], target: 30 }).finnedDepth)
{
  const d = new Dive({ code: 'CWT', site: sites[1], target: 60 })
  Object.assign(d, { phase: 'up', d: 58, best: 60 })
  const off = strokeEffort(d, true, 3)
  Object.assign(d, { d: 14 })
  assert(off > .9 && strokeEffort(d, true, 40) < .3, 'Ascent effort ignores the load')
}
console.log('PASS · fin effort, glide order, trunk rotation, line clearance and replay')
