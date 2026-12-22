import assert from 'node:assert/strict'
import { Group } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Dive, events } from '../src/engine.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

function swimmer(code: string) {
  const pool = events[code].pool
  const d = new Dive({ code, site: sites[pool ? 4 : 2], target: pool ? 100 : 30, perks: { clip: 1 } })
  Object.assign(d, { t: 12, d: 12, phase: pool ? 'swim' : 'down', v: 1.08, form: 1 })
  d.equalized = Math.log(d.pressure)
  return d
}

// Measure in the moving rig's frame so the camera and forward travel
// cannot mask excessive motion of the hands or a rigid blade.
for (const code of ['CWT', 'DYN', 'CWTB', 'DYNB', 'CNF', 'DNF']) {
  const d = swimmer(code)
  const w = cameraScene(0, d.gear)
  w.dive = d
  const { root, arms, legs, suit } = w.player
  const [leg, far] = legs
  const rows = []
  d.drive = 1
  for (let i = 0; i < 120; i++) {
    const f = i / 120
    d.t = w.time = 12 + events[code].period * f
    d.cycle = 4 + f
    w.render(0)
    if (d.e.style === 'bare') {
      for (const a of arms) {
        const face = V(0, 0, -a.side).applyQuaternion(a.end.quaternion)
        if (f >= .16 && f <= .2) assert(face.y < -.53, code + ' lost the press')
        if (f >= .5 && f <= .56) assert(-a.side * face.x > .6, code + ' recovered palm first')
        if (f >= .87) assert(a.c.y > 1, code + ' failed to reach')
      }
    }
    let tip = 0
    if (d.e.style === 'mono') {
      const fin = w.player.mono.object
      fin.updateWorldMatrix(true, false)
      const toRig = root.matrixWorld.clone().invert().multiply(fin.matrixWorld)
      const pos = fin.geometry.attributes.position
      const pt = V()
      let low = Infinity
      for (let j = 0; j < pos.count; j += 16) {
        pt.fromBufferAttribute(pos, j).applyMatrix4(toRig)
        if (pt.y < low) { low = pt.y; tip = pt.z }
      }
    }
    rows.push({
      hip: suit.bones.Hips.pos.z, knee: leg.b.z, heel: leg.c.z, tip,
      wrist: arms[0].c.z, level: root.position.y, feet: leg.c.distanceTo(far.c),
      width: arms[0].c.distanceTo(arms[1].c), midpoint: Math.abs(leg.c.z + far.c.z) / 2,
      flex: leg.b.clone().sub(leg.a).angleTo(leg.c.clone().sub(leg.b)),
    })
  }
  const values = key => rows.map(r => r[key])
  const max = key => Math.max(...values(key))
  const range = key => max(key) - Math.min(...values(key))
  const peak = key => values(key).indexOf(max(key))
  if (d.e.style === 'mono') {
    assert(range('hip') > .22 && range('hip') < .31 && range('wrist') < .08, code + ' lost streamline')
    assert(peak('hip') < peak('knee') && peak('knee') < peak('heel') &&
      peak('heel') < peak('tip') && range('tip') > .7, code + ' blade led the wave')
  } else if (d.e.style === 'bi') {
    assert(range('heel') > .4 && max('midpoint') < .04 && max('flex') < .47, code + ' flutter imbalance')
    if (d.pool) assert(range('level') < .02, 'Whole body bounced with the fins')
  } else {
    assert(max('width') > .75 && max('feet') > .78 && peak('feet') > peak('width'))
  }
}

// Even a short tap commits the no-fins swimmer to one whole stroke.
for (const hz of [30, 60, 120]) {
  const d = swimmer('DNF')
  for (let i = 0; i < 6 * hz; i++) d.tick(1 / hz, i < .26 * hz)
  assert(d.settled && d.cycle === 1, 'DNF stopped short of extension or took another pull')
  const pull = swimmer('FIM')
  Object.assign(pull, { cycle: .35, settled: false, drive: .05 })
  pull.tick(1 / hz, true)
  assert((pull.cycle - .35) * hz > .15, 'Re-press stalled the returning arm')
  const s = new SurfaceSwim(pull)
  for (let i = 0; i < hz * 3; i++) s.step(1 / hz, false, 0)
  s.step(1 / hz, true, 0)
  assert(s.cycle % 1 >= .85 && s.cycle % 1 < .87, 'Restart did not open with a reach')
}

function velocity(f: number, power: number) {
  const d = swimmer('DNF')
  d.cycle = f
  d.motion(1 / 90, power)
  return d.v
}
for (const f of [.36, .85, .94]) assert.equal(velocity(f, 1), velocity(f, 0))
for (const f of [.18, .7]) assert(velocity(f, 1) > velocity(f, 0) + .005)

// Seek across the same gesture in both directions, including after
// serialisation has replaced the missing columns in a sparse row with null.
for (const code of ['DYN', 'DYNB', 'DNF', 'STA']) {
  const log = JSON.parse(JSON.stringify(demo(code, 4, code === 'STA' ? 60 : 100, {})))
  const movie = timeline(log)
  const d = new Dive({ code, site: sites[4], target: log.target })
  const w = cameraScene(0, d.gear)
  w.dive = d
  const { root, arms } = w.player
  function pose(t: number) {
    movie.sample(d, t)
    w.time = d.t
    w.render(0)
    const tip = root.localToWorld(arms[0].fingers[2][2].to.clone())
    return { hip: root.position.z, finger: tip.z, wrist: arms[0].c.z }
  }
  const at = d.sta ? 25 : log.film.find(r => r[6] === 4)[0] / 1000
  const start = pose(at)
  const mid = at + (d.sta ? .37 : .2)
  const flex = pose(mid)
  if (d.sta) assert(Math.abs(flex.wrist - start.wrist) > .12, 'Missing STA response')
  else {
    const carry = flex.hip - start.hip
    assert(carry > .06 && carry < .21 && Math.abs(25 - flex.finger) < .015, code + ' wall contact')
  }
  pose(at + 2)
  assert.deepEqual(pose(mid), flex, code + ' changed on backwards seek')
}
// The line moves under the sled. Check the actual hand bones against
// the prop in its own coordinates away from turns and equalizations.
for (const code of ['VWT', 'NLT', 'SKA']) {
  const clip = { clip: 1 }
  const d = new Dive({ code, site: sites[0], target: 30, perks: clip })
  const w = cameraScene(0, d.gear)
  w.dive = d
  const sled = new Group()
  Object.assign(w, { sled })
  w.lineGroup.add(sled)
  const log = demo(code, 0, 30, clip)
  const movie = timeline(log)
  const turn = log.film.find(row => row[6] === 2)[0] / 1000
  for (const t of [8, 9, turn + 6]) {
    movie.sample(d, t)
    w.time = t
    w.render(0)
    for (const arm of w.player.arms) {
      const joint = arm.fingers[2][1].pos
      const v = sled.worldToLocal(w.player.root.localToWorld(joint.clone()))
      if (code === 'VWT' && d.up) {
        assert(v.y > 2, 'Sled followed the swimmer')
      } else if (code === 'SKA') {
        const rim = .22 * Math.sqrt(1 - (v.y / .054) ** 2 - (v.z / .32) ** 2)
        const gap = v.x * arm.side - rim
        assert(gap > 0 && gap < .024, 'Lost the stone edge')
      } else {
        const radius = Math.hypot(v.y - .22, v.z)
        assert(radius > .025 && radius < .04 && Math.abs(v.x - .22 * arm.side) < .03,
          code + ' lost the bar')
      }
    }
  }
}
console.log('PASS · stroke timing, hand paths, fin flex, contact, rest and judge response')
