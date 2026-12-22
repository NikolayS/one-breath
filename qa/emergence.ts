// Follow the actual rig and lens through the waterline. Comparing the two
// endpoints alone misses a long orbit ending at the correct orientation.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { displacement } from '../src/swell.ts'
import { Dive, smooth } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { waterline } from '../src/surface.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'

const deg = 180 / Math.PI
let runs = 0, maxBody = 0, maxStep = 0, minGap = Infinity, minPlate = Infinity
const point = V(), centre = V()
function check(code, id, target, view, yaw = 0, phone = false, center = false, hz = 60) {
  const label = [code, id, target, view, yaw, phone, center, hz].join('/')
  const perks = phone ? { buoyModel: 2 } : {}
  const log = demo(code, id, target, perks)
  const movie = timeline(log)
  assert(movie.hasSurface, label)
  const w = cameraScene(view, perks)
  const d = (w.dive = new Dive({ code, site: sites[id], target, perks }))
  w.chamber = d.site.indoor ? d.site.design : null
  const { player, camera } = w
  const { root, head } = player
  const { position } = player.suit.mesh.geometry.attributes
  let top = 0
  for (let i = 1; i < position.count; i++) if (position.getY(i) > position.getY(top)) top = i
  const trackHood = !d.pool && view !== 2
  let crossed = false
  if (phone) {
    w.host.clientWidth = w.w = 390
    w.host.clientHeight = w.h = 844
    camera.aspect = w.w / w.h
    camera.updateProjectionMatrix()
  }
  w.yaw = yaw / deg
  let prev, lifted = false
  const total = [0, 0, 0], peak = [0, 0, 0]
  for (let i = -6 * hz; i <= hz / 4; i++) {
    const now = movie.finish + i / hz
    movie.sample(d, now)
    if (center && waterline(d).returning && d.phase !== 'protocol') w.recenter(1 / hz, true)
    w.time = now - movie.start
    w.render(0)
    // First person cuts directly to the judge on the protocol frame.
    if (view === 2 && d.phase === 'protocol') break
    if (i < -4 * hz) continue
    if (trackHood) {
      const eye = camera.position
      const height = eye.y - displacement(d.site, eye.x, eye.z, w.time)
      if (crossed) assert(height >= 0, label + ' lens submerged again')
      else {
        const crown = root.localToWorld(point.fromArray(skin(player.suit, [top]))).y -
          displacement(d.site, root.position.x, root.position.z, w.time)
        if (height < -.015) assert(crown < .065, label + ' submerged ceiling clips the hood')
        if (height >= 0) {
          assert(crown > .03 && crown < .12, label + ' lens missed hood at ' + crown)
          crossed = true
        }
      }
    }
    const lip = head.localToWorld(V(0, .029, .146)).y
    if (lifted) assert(lip > 0, label + ' submerged again')
    if (lip > .035) lifted = true
    if (d.pool && camera.position.y > 0) assert(lip > -.13, label + ' left swimmer underwater')
    const angles = [root.quaternion.clone(), camera.quaternion.clone(),
      camera.quaternion.clone().invert().multiply(root.quaternion)]
    if (prev) angles.forEach((q, j) => {
      const step = deg * q.angleTo(prev[j])
      total[j] += step
      peak[j] = Math.max(peak[j], step * hz / 60)
    })
    prev = angles
  }
  assert(lifted, label + ' never cleared the surface')
  if (trackHood) assert(crossed, label + ' camera stayed under')
  const report = label + ' total ' + total.map(Math.round) + ' peak ' + peak.map(v => v.toFixed(2))
  // The pool body pitches through 90 degrees to stand upright. On the
  // line it is already vertical, with only breathing and a small lean.
  assert(total[0] < (d.pool ? 120 : 30), report)
  assert(total[1] < 115, report)
  assert(total[2] < (d.pool ? 185 : center || view === 2 ? 115 : 75), report)
  assert(Math.max(...peak) < 3, report)
  if (!d.pool) maxBody = Math.max(maxBody, total[0])
  maxStep = Math.max(maxStep, ...peak)
  runs++

  // Sweep the deformed blades through the turn, including the wide
  // trailing edge and the line collar. The return lane is offset.
  if (!d.pool && !view && yaw === 0 && ['CWT', 'CWTB', 'VWT'].includes(code)) {
    const turn = log.film.find(row => row[6] === 2)[0] / 1000
    for (let frame = 0; frame < 4 * hz; frame++) {
      movie.sample(d, turn + frame / hz)
      w.time = turn + frame / hz - movie.start
      w.render(0)
      const blades = player.monoRoot.visible ? [player.mono.object] : player.legs.map(l => l.blade.object)
      for (const blade of blades) {
        if (!blade.visible) continue
        const pos = blade.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(blade.matrixWorld)
          // Cable clearance alone misses a blade sweeping into the
          // outside of the 568 mm tag plate on a deep departure.
          if (id === 1 && target >= 60) {
            const line = w.lineGroup.position
            const radial = Math.hypot(point.x - line.x, point.z - line.z)
            const vertical = point.y - line.y + target + .959
            const clearance = Math.hypot(Math.max(0, radial - .284), Math.max(0, Math.abs(vertical) - .027))
            minPlate = Math.min(minPlate, clearance)
            assert(clearance > .05, label + ' blade too close to the plate at frame ' + frame)
          }
          if (point.y < -target - .86 || point.y > 0) continue
          w.diveLine.sample(-point.y, centre).add(w.lineGroup.position)
          const gap = point.distanceTo(centre) - .033
          minGap = Math.min(minGap, gap)
          assert(gap > 0, label + ' blade touched the line at frame ' + frame)
        }
      }
    }
  }
}

// Interrupt both the launch and steady swimming. The live manual finish
// advances on the presentation clock while the dive time stays frozen.
let wristStep = 0, elbowStep = 0, palmStep = 0
function interrupt(code, at, yaw = 0) {
  const w = cameraScene(1)
  const pool = code === 'DYN'
  const d = (w.dive = new Dive({ code, site: sites[pool ? 4 : 0], target: pool ? 100 : 25, assist: true }))
  w.w = w.host.clientWidth = 390
  w.h = w.host.clientHeight = 844
  w.camera.aspect = w.w / w.h
  const dt = 1 / 90
  Object.assign(d, { phase: pool ? 'swim' : 'down', v: pool ? 2.55 : 1.15 } satisfies Pick<Dive, 'phase' | 'v'>)
  while (d.t < at) d.tick(dt, true)
  if (d.sled && at === 0) {
    for (let i = 0; d.d <= .8 && i < 100; i++) d.tick(dt, true)
    assert(d.d > .8, 'Sled never cleared the minimum turn depth')
  }
  w.time = d.t
  w.yaw = yaw / deg
  w.render(0)
  if (pool) d.emerging = 0
  else d.turn()
  const label = [code, at, yaw].join('/')
  const hands = () => w.player.arms.map(a => ({
    wrist: w.player.root.localToWorld(a.c.clone()),
    elbow: w.player.root.localToWorld(a.b.clone()),
    palm: a.end.quaternion.clone(),
  }))
  let previous = hands()
  for (let i = 0; i < 270; i++) {
    const before = w.camera.quaternion.clone()
    const hips = w.player.root.position.clone()
    if (waterline(d).returning && d.phase !== 'protocol') w.recenter(dt, true)
    if (d.emerging == null) d.tick(dt, true)
    else {
      d.emerging += dt
      d.exitBlend = smooth(d.emerging / .95)
      if (d.exitBlend >= 1) {
        d.emerging = null
        d.turn()
      }
    }
    w.render(dt)
    if (d.sled && i < 81) {
      const current = hands()
      current.forEach((hand, j) => {
        wristStep = Math.max(wristStep, hand.wrist.distanceTo(previous[j].wrist))
        elbowStep = Math.max(elbowStep, hand.elbow.distanceTo(previous[j].elbow))
        palmStep = Math.max(palmStep, hand.palm.angleTo(previous[j].palm) * deg)
      })
      previous = current
    }
    assert(before.angleTo(w.camera.quaternion) * deg < 2.6, label + ' lens snap at ' + i)
    assert(hips.distanceTo(w.player.root.position) < .08, label + ' body jump at ' + i)
  }
  assert.equal(d.phase, 'protocol')
}
for (const t of [.1, .56, 1, 1.5, 11]) interrupt('DYN', t)
for (const yaw of [-170, 170]) interrupt('DYN', 11, yaw)
// Also turn on the first permitted frame while clearing the buoy.
for (const code of ['VWT', 'SKA', 'NLT']) for (const t of [0, .8, 1.2, 1.5, 1.8]) interrupt(code, t)
console.log('Interrupted sled release at 90 Hz', { wristStep, elbowStep, palmStep })
assert(wristStep < .065 && elbowStep < .055 && palmStep < 10, 'Aborting the ride snapped the arm')

for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT', 'NLT', 'SKA']) check(code, 2, 30, 0)
for (const yaw of [70, -70, 130, -165]) {
  check('CWT', 2, 30, 0, yaw)
  check('CWTB', 31, 10, 0, yaw, true, true, 30)
}
check('CWT', 0, 30, 1, 0, true, false, 120)
check('FIM', 1, 30, 0)
check('CWT', 1, 68, 0, 0, true)
check('CWTB', 1, 65, 0)
assert(Number.isFinite(minPlate))
console.log('Deep turns · minimum plate clearance', Math.round(minPlate * 1000), 'mm')
check('FIM', 2, 35, 0, 0, true)
check('FIM', 31, 10, 0, 0, true)
check('CWT', 2, 30, 2)
check('CWT', 15, 25, 0, -35, true)
check('CWTB', 0, 15, 1, -70, false, true)
for (const distance of [50, 100]) {
  check('DYN', 4, distance, 1)
  check('DYNB', 4, distance, 0, -70, true)
  check('DNF', 4, distance, 0, 130, true, true)
}
assert(Number.isFinite(minGap))
console.log(runs, 'surface approaches · peak body rotation', maxBody.toFixed(1),
  'degrees · peak step at 60 Hz', maxStep.toFixed(2), 'degrees · blade clearance', (minGap * 1000).toFixed(1), 'mm')
