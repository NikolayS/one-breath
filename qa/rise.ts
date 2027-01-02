// bun qa/rise.ts [CWTB CNF ...]
// Compare the moving skin and wrist lead against the inflated tube over
// the last part of the ascent and through the recovery signals. The same
// clock and replay samples drive qa/critique.html → Rise and Finish.
import assert from 'node:assert/strict'
import { Matrix4, Quaternion } from 'three'
import { Dive } from '../src/engine.ts'
import { breathProfile } from '../src/breath.ts'
import { demo, timeline } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { strokeSound } from '../src/sound.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { probePalm, tubeClearance } from './buoy-contact.ts'
import { skin } from './skin.ts'

const cases: [string, number, number, number?][] = [
  ...['CWT', 'CWTB', 'CNF', 'FIM', 'VWT', 'NLT', 'SKA'].map((code): [string, number, number] => [code, 2, 30]),
  ['CWT', 0, 20],
  ['CWTB', 30, 15],
  ['CWT', 31, 10],
  ['CNF', 70, 10],
  ['FIM', 2, 35, 2],
  ['CNF', 1, 30, 3],
  ['CWTB', 70, 10, 4],
]
const args = process.argv.slice(2)
for (const code of args) assert(cases.some(([name]) => code === name), 'No ascent fixture for ' + code)
const hz = 60
const point = V()
const inverse = new Matrix4()
const pose = new Matrix4()
const mm = (gap) => (gap * 1000).toFixed(1)
const failures = []
for (const [code, id, target, buoyModel = 0] of cases) {
  if (args.length && !args.includes(code)) continue
  const perks = { buoyModel }
  const w = cameraScene(0, perks)
  const d = (w.dive = new Dive({ code, site: sites[id], target, perks }))
  const clearance = tubeClearance(d.gear)
  const movie = timeline(demo(code, id, target, perks))
  assert(movie.hasSurface, 'Missing recovery phase for ' + code)
  const { root, suit } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const names = Array.from({ length: joints.count }, (_, i) => suit.list[joints.getX(i)].name)
  const vertices = new Float32Array(3 * names.length)
  const lead = w.cord.geometry.attributes.position
  const nearest = new Map()
  const support = w.player.arms[0]
  // Track relative to the moving cover. A collision-free wrist can still
  // look like it's trying several places before choosing where to land.
  const first = V(), previous = V(), planted = V()
  let path = 0, samples = 0, slip = 0, speed = 0
  let reaching = 0, raised = 0, bend = 0
  const segments = [support.hi, support.mid, support.lo]
  const previousRotation = segments.map(() => new Quaternion())
  let behind = 0, wristBend = 0, rotationStep = 0
  function record(part, gap, time) {
    const key = part.includes('Hand') ? 'hand' : part === 'Head' ? 'head' : part === 'lead' ? 'lead' : 'body'
    if (gap < (nearest.get(key)?.gap ?? Infinity)) nearest.set(key, { part, gap, time })
  }
  for (let frame = -4 * hz; frame <= (movie.end - movie.finish) * hz; frame++) {
    const t = movie.finish + frame / hz
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    if (frame < 0 && d.d <= 1.65) {
      // Check the whole lift, including the transition to contact. A
      // sudden axial twist can leave the wrist trajectory unchanged.
      for (const [i, segment] of segments.entries()) {
        rotationStep = Math.max(rotationStep, previousRotation[i].angleTo(segment.q))
      }
      if (d.d >= .45 && d.d <= 1.45) {
        // In diver space +Z is forward. Allow a little trailing elbow
        // after a pull, without winding the upper arm behind the back.
        behind = Math.max(behind, support.a.z - support.b.z)
        const forearm = support.c.clone().sub(support.b)
        const palm = V(0, 1, 0).applyQuaternion(support.end.quaternion)
        wristBend = Math.max(wristBend, palm.angleTo(forearm))
      }
    }
    if (frame < 0) segments.forEach((segment, i) => previousRotation[i].copy(segment.q))
    if (frame < 0 && d.d >= .9 && d.d <= 1.23) {
      // A vertical open palm here reads as a wave. The fingers should
      // lead out toward the tube without folding back at the wrist.
      const along = support.fingers[2][2].pos.clone().sub(support.c).normalize()
      bend = Math.max(bend, along.angleTo(support.c.clone().sub(support.b)))
      raised = Math.max(raised, along.applyQuaternion(root.quaternion).y)
      reaching++
    }
    w.buoy.updateWorldMatrix(true, false)
    inverse.copy(w.buoy.matrixWorld).invert()
    pose.multiplyMatrices(inverse, root.matrixWorld)
    if (frame <= 0 && d.d <= 1.03) {
      point.copy(support.c).applyMatrix4(pose)
      if (samples) {
        speed = Math.max(speed, previous.distanceTo(point) * hz)
        path += Math.hypot(point.x - previous.x, point.z - previous.z)
      } else first.copy(point)
      previous.copy(point)
      if (!frame) planted.copy(point)
      samples++
    } else if (frame > 0 && frame <= hz / 2) {
      slip = Math.max(slip, point.copy(support.c).applyMatrix4(pose).distanceTo(planted))
    }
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
  const label = code + ' ' + sites[id].name + ' ' + target + 'm · buoy ' + buoyModel
  const excess = path - Math.hypot(first.x - previous.x, first.z - previous.z)
  assert(samples > 15 && excess < .02 && speed < 1.75 && slip < .001,
    label + ' wrist detour ' + mm(excess) + ' mm, speed ' + speed.toFixed(2) + ' m/s, slip ' + mm(slip) + ' mm')
  assert(reaching >= 6 && raised < .82 && bend < .78,
    label + ' last reach ' + [reaching, raised, bend].join('/'))
  assert(behind < .04 && wristBend < .52 && rotationStep < .18,
    label + ' elbow behind shoulder ' + mm(behind) + ' mm, wrist bend ' + wristBend.toFixed(2)
      + ' rad, largest rotation per frame ' + rotationStep.toFixed(2) + ' rad')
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

// The demos glide home. Holding Pull or starting another stroke just
// before the surface used to close a fist in empty water. An active CNF
// finish can also bring the wrist in under the buoy at a different angle.
// The stroke, the swell and the drift along the line meet differently at each
// depth, so try the ones that bring the hand closest.
for (const [code, target, restart] of [
  ['FIM', 30, false], ['FIM', 30, true], ['CNF', 35, false], ['CNF', 35, true],
  ['CNF', 13.9, false], ['CNF', 26.6, false], ['CNF', 35.15, false],
] as const) {
  if (args.length && !args.includes(code)) continue
  const w = cameraScene(0)
  const d = w.dive = new Dive({ code, site: sites[code === 'FIM' ? 1 : 2], target, assist: true })
  const control = strokeControl(d), gap = probePalm(w), arm = w.player.arms[0]
  let frames = 0, peak = 0, nearest = Infinity
  d.start()
  for (let i = 0; i < 150 * 90 && !d.finished && d.phase !== 'protocol'; i++) {
    if (d.fillDue) d.chargeFill()
    if (d.ears > .71 || d.check > 1) d.equalize()
    if (d.phase === 'plate') d.turn()
    const press = d.up ? !restart || !d.finalGlide || d.v > -.14 || d.d < 2.9 : d.d < 17 || d.v < .41
    control.tick(d, 1 / 90, press)
    if (!d.up || d.d > 1.65) continue
    if (code === 'FIM') assert.equal(strokeSound(d).flow, 0, 'rope wash after the hand leaves the line')
    // The float bobs at its own pace. Any part of a swell can meet the hand.
    for (let swell = 0; swell < 16; swell += 2.1) {
      w.time = d.t + swell
      w.render(0)
      const fingers = arm.fingers[2][2].pos.clone().sub(arm.c)
      peak = Math.max(peak, fingers.angleTo(arm.c.clone().sub(arm.b)))
      nearest = Math.min(nearest, gap())
    }
    frames++
  }
  assert(d.phase === 'protocol' && frames > 60 && peak < .8 && nearest > -.001,
    [code, target, restart ? 'restart' : 'hold', frames, peak, mm(nearest)].join(' '))
}

// Releasing the button, holding it or tapping it after the last real
// catch must produce the same trajectory, cost, glide credit and result.
function coast(hz: number, input: 'release' | 'hold' | 'tap', rig: 'stock' | 'heavy' | 'early' | 'low') {
  const d = new Dive({ code: 'FIM', site: sites[2], target: 15, assist: true,
    ...(rig === 'heavy' && { breath: breathProfile(5.4, 0), perks: { suitMm: 1, beltKg: 5, neoprene: -2 } }) })
  const control = strokeControl(d)
  let cost: number, work: number, reserve: number
  const speeds: number[] = []
  d.start()
  for (let i = 0; i < 80 * hz && !d.finished && d.phase !== 'protocol'; i++) {
    if (d.phase === 'plate' || (rig === 'early' && d.phase === 'down' && !d.braking && d.d >= 1.6)) d.turn()
    if (d.lineReleased) {
      if (!speeds.length) {
        if (rig === 'low') d.energy = .09
        cost = d.strokeCost
        work = d.workSeconds
        reserve = d.energy
      }
      if (input === 'tap' && speeds.length % 3 === 0) control.press(d)
      assert.equal(control.until, 0, 'queued a draw after releasing the line')
      assert.equal(strokeSound(d).flow, 0)
      speeds.push(d.v)
    } else assert(!speeds.length, 'reconnected with the cable while reaching for the float')
    control.tick(d, 1 / hz, !speeds.length || input === 'hold')
  }
  assert(speeds.length > 2 && d.energy < reserve)
  assert.equal(d.strokeCost, cost, 'spent reserve on an empty grip')
  assert.equal(d.workSeconds, work, 'stroke cost continued after release')
  if (rig === 'low') assert(d.blackout && !d.intervention)
  else if (rig === 'heavy') assert(d.intervention && !d.blackout && d.failurePhase === 'up')
  else assert(d.phase === 'protocol' && d.tag === (rig !== 'early'))
  return { speeds, energy: d.energy, glide: control.result(d) }
}
for (const hz of [30, 60, 120]) for (const rig of ['stock', 'early', 'heavy', 'low'] as const) {
  const passive = coast(hz, 'release', rig)
  for (const input of ['hold', 'tap'] as const) assert.deepEqual(coast(hz, input, rig), passive)
}
