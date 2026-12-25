import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { V } from '../src/ocean.ts'
import { Dive } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { Film, inspect } from '../src/film.ts'
import { sites } from '../src/world.ts'

// Follow whole dives hand over hand. The palm has to plant where the reach
// ended, carry a yielding arm past the shoulder, and pass the load on to the
// ribs, the pelvis and finally the passive legs.
const degrees = 180 / Math.PI
const w = cameraScene(0)
const bend = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b)) * degrees
const pitch = joint => {
  const y = V(0, 1, 0).applyQuaternion(joint.q)
  return Math.atan2(y.z, y.y) * degrees
}
const range = (v: number[]) => Math.max(...v) - Math.min(...v)

function look(d, side: number) {
  w.dive = d
  w.time = d.t
  w.render(0)
  const { arms, legs, suit, root, head } = w.player
  const arm = arms[side], { Hips, Spine2 } = suit.bones
  const palm = arm.fingers[2][0].pos.clone().lerp(arm.fingers[0][2].pos, .5)
  const hand = root.localToWorld(palm.clone())
  const line = w.diveLine.sample(w.lineGroup.position.y - hand.y, V()).add(w.lineGroup.position)
  return {
    f: d.cycle % .5, t: d.t, up: d.up, ahead: palm.y, station: -hand.y, gap: hand.distanceTo(line),
    elbow: bend(arm.a, arm.b, arm.c), wrist: bend(arm.b, arm.c, arm.fingers[2][0].pos),
    ribs: pitch(Spine2), hips: pitch(Hips), head: head.position.clone(),
    knees: legs.map(l => bend(l.a, l.b, l.c)), ankles: legs[1].c.x - legs[0].c.x,
  }
}

function dive(form: number, hz: number) {
  const d = new Dive({ code: 'FIM', site: sites[1], target: 40, assist: true, perks: { optic: 1, clip: 0x34afff } })
  const control = strokeControl(d), tape = new Film()
  const pulls: { depth: number, side: number, up: boolean, rows: ReturnType<typeof look>[] }[] = []
  let last = -1
  d.start()
  for (let i = 0; i < hz * 160 && d.phase !== 'protocol' && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate') d.turn()
    control.tick(d, 1 / hz, true)
    d.form = form
    tape.take(d, d.cycle)
    const n = Math.floor(2 * d.cycle)
    if (d.d < 4.5 || d.d > 37 || d.freefall || (d.up && d.t - d.turnAt < 2.4)) { last = -1; continue }
    if (n !== last) pulls.push({ depth: d.d, side: n % 2, up: d.up, rows: [] })
    last = n
    pulls.at(-1).rows.push(look(d, n % 2))
  }
  return { d, tape, pulls: pulls.filter(p => p.rows[0].f < .03 && p.rows.at(-1).f > .47) }
}

for (const form of [1, .1]) {
  const { d, tape, pulls } = dive(form, 60)
  assert(pulls.length > 25 && new Set(pulls.map(p => '' + p.side + p.up)).size === 4)
  const travel: number[] = [], load: number[] = [], folded: number[] = [], opening: number[] = []
  let slide = 0, wrist = 0, sway = 0
  for (const { rows, depth } of pulls) {
    const near = f => rows.reduce((a, b) => Math.abs(b.f - f) < Math.abs(a.f - f) ? b : a)
    const held = rows.filter(r => r.f > .1 && r.f < .2)
    // The reach used to overshoot by 15 cm and slide back along the line.
    slide = Math.max(slide, Math.abs(near(.03).station - near(.12).station))
    assert(range(held.map(r => r.station)) < .012, 'Loaded palm slid along the line at ' + depth)
    const loaded = rows.filter(r => r.gap < .012)
    assert(loaded[0].f < .115 && loaded.at(-1).f > .225, 'Grip did not cover the draw')
    travel.push(range(loaded.map(r => r.ahead)))
    // Catch long, yield, then open again as the hand presses past the ribs.
    folded.push(near(.09).elbow)
    assert(near(.09).elbow < 105, 'Caught the line with a folded arm at ' + depth)
    const most = rows.reduce((a, b) => b.f < .3 && b.elbow > a.elbow ? b : a)
    assert(most.f > .12 && most.elbow > 78 && most.elbow < 122, 'Elbow did not yield through the draw')
    opening.push(most.elbow - near(.25).elbow)
    wrist = Math.max(wrist, ...rows.map(r => r.wrist))
    // The ribs answer the hand first. The pelvis and knees follow.
    const peak = pick => rows.reduce((a, b) => pick(b) > pick(a) ? b : a).f
    assert(peak(r => r.ribs) < .23 && peak(r => r.hips) > peak(r => r.ribs) + .05, 'Trunk moved as one block')
    load.push(range(rows.map(r => r.hips)))
    for (const i of [0, 1]) {
      const knee = rows.map(r => r.knees[i])
      assert(peak(r => r.knees[i]) > .22 && Math.max(...knee) < 45 && range(knee) > 7, 'Legs kicked or locked')
    }
    for (const r of rows) assert(r.ankles > .1 && r.ankles < .24, 'Crossed or splayed ankles')
    sway = Math.max(sway, range(rows.map(r => r.head.x)), range(rows.map(r => r.head.z)))
  }
  console.log('FIM form', form, '·', pulls.length, 'pulls · planting slide (mm)', (1000 * slide).toFixed(0),
    'hand travel (cm)', [Math.min(...travel), Math.max(...travel)].map(v => (100 * v).toFixed(0)).join('–'),
    'pelvis (°)', [Math.min(...load), Math.max(...load)].map(v => v.toFixed(0)).join('–'), 'wrist', wrist.toFixed(0),
    'head travel (mm)', (1000 * sway).toFixed(0))
  folded.sort((a, b) => a - b)
  assert(folded[folded.length >> 1] < 85, 'Elbow collapsed before the draw')
  opening.sort((a, b) => a - b)
  assert(opening[0] > -.5 && opening[opening.length >> 1] > 8, 'Arm never opened behind the draw')
  assert(slide < .075, 'Hand slid back to its grip')
  assert(Math.min(...travel) > .44 && range(travel) > .04, 'Every pull is short or identical')
  assert(wrist < 46 && sway < .085)
  if (form === 1) {
    // Hard pulls off the surface work the trunk more than soft ones at neutral.
    const down = pulls.map((p, i) => ({ ...p, load: load[i] })).filter(p => !p.up)
    assert(down[0].load > 1.25 * down.at(-1).load, 'Effort does not reach the body')
  }
  // Seek backwards. Each pull keeps its own reach and length.
  const replay = new Dive(d.opts), frames = JSON.parse(JSON.stringify(tape.frames))
  let drift = 0
  for (const { rows, side } of pulls.reverse()) for (const r of rows.filter(r => r.f > .06 && r.f < .4).reverse().filter((_, i) => i % 6 === 0)) {
    inspect(replay, frames, r.t)
    replay.form = form
    const again = look(replay, side)
    drift = Math.max(drift, Math.abs(again.station - r.station), Math.abs(again.elbow - r.elbow) / 400)
  }
  console.log('FIM replay drift (mm)', (1000 * drift).toFixed(1))
  assert(drift < .03, 'Replay drew a different pull')
}

// After a long freefall the last planted hand is tens of metres behind. The
// pose through the plate and the first pull must ignore it and stay finite.
for (const target of [10, 60, 120]) {
  const d = new Dive({ code: 'FIM', site: sites[1], target, assist: true })
  const control = strokeControl(d)
  let frames = 0
  d.start()
  for (let i = 0; i < 60 * 260 && !(d.up && d.t - d.turnAt > 4) && !d.finished; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate') d.turn()
    control.tick(d, 1 / 60, d.up || d.v < .41 || d.d < 17)
    if (!d.up && d.target - d.d > 3) continue
    look(d, 0)
    for (const b of w.player.suit.list) assert(Number.isFinite(b.pos.x + b.pos.y + b.pos.z + b.q.w), 'Broken pose at ' + d.d)
    frames++
  }
  assert(d.up && frames > 200)
}
