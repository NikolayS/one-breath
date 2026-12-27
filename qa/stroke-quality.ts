import assert from 'node:assert/strict'
import { Mesh } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Dive, events } from '../src/engine.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { Sea, V } from '../src/ocean.ts'
import { sledRig } from '../src/sled.ts'
import { sites } from '../src/world.ts'
import { skin } from './skin.ts'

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
    if (d.e.style === 'bi') {
      // The centre of the trailing edge follows the heel even when
      // the camera looks straight down one of the rails.
      const p = leg.blade.geo.attributes.position
      tip = V().fromBufferAttribute(p, p.count - 9).applyMatrix4(leg.end.matrix).z
    }
    rows.push({
      shoulder: suit.bones.Neck.pos.z, chest: suit.bones.Spine2.pos.z, waist: suit.bones.Spine1.pos.z,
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
    assert(range('hip') > .22 && range('hip') < .31 && range('wrist') < .055, code + ' lost streamline')
    assert(range('shoulder') > .05 && range('shoulder') < .08 &&
      range('chest') > .085 && range('chest') < .12, code + ' rigid or exaggerated chest motion')
    assert(max('flex') < .63 && range('tip') > .7, code + ' knee took over from the blade')
    // Follow each half of the wave across the cycle boundary. The
    // shoulders can be motionless even with a full sweep at the ankles.
    for (const extreme of [peak, key => values(key).indexOf(Math.min(...values(key)))]) {
      const start = extreme('shoulder')
      const delay = key => (extreme(key) - start + rows.length) % rows.length
      assert(delay('hip') > .12*rows.length && delay('hip') < .30*rows.length, code + ' lost chest lead')
      const sequence = ['shoulder','chest','waist','hip','knee','heel','tip'].map(delay)
      for (let i=1; i<sequence.length; i++)
        assert(sequence[i] > sequence[i-1], code + ' broken monofin wave at ' + sequence)
    }
    console.log(code, 'shoulder, wrist and tip travel (mm)', ...['shoulder','wrist','tip'].map(k => Math.round(1000*range(k))))
  } else if (d.e.style === 'bi') {
    assert(range('heel') > .4 && max('midpoint') < .04 && max('flex') < .47, code + ' flutter imbalance')
    const lead = (peak('heel') - peak('knee') + rows.length) % rows.length
    const lag = (peak('tip') - peak('heel') + rows.length) % rows.length
    assert(lead > 0 && lead < .15 * rows.length, code + ' knees and heels moved as one')
    assert(lag > .065 * rows.length && lag < .19 * rows.length, code + ' rigid or late blade recovery')
    assert(range('tip') > range('heel') && range('tip') < .87, code + ' missing or excessive blade sweep')
    if (d.pool) assert(range('level') < .02, 'Whole body bounced with the fins')
  } else {
    assert(max('width') > .75 && max('feet') > .78 && peak('feet') > peak('width'))
  }
}

// Follow three loaded kicks in the athlete's local frame. The travel
// check alone can pass with a sharp hinge on either side of the belt.
for (const [id, target] of [[1, 80], [0, 60], [2, 25]]) {
  const log = ascentDemo({ site: id, code: 'CWT', target, system: 'AIDA' })
  const movie = timeline(log)
  const w = cameraScene(0, log.kit)
  const d = w.dive = new Dive({ code: 'CWT', site: sites[id], target, perks: log.kit })
  movie.sample(d, movie.finish)
  const start = d.turnAt + 2.2 * d.turnPace
  const { arms, legs, suit } = w.player
  const { Hips, Spine, Spine1, Spine2, Neck } = suit.bones
  const peak = [0, 0, 0, 0, 0]
  const axis = V()
  const angle = p => Math.atan2(p.z, p.y) * 180 / Math.PI
  const reach: number[][] = [[], []]
  const heel: number[] = []
  const chain = [Hips, Spine, Spine1, Spine2, Neck]
  for (let i = 0; i <= 192; i++) {
    const t = start + i / 60
    movie.sample(d, t)
    w.time = t - movie.start
    w.render(0)
    const leg = legs[0]
    let previous = angle(axis.subVectors(leg.a, leg.b))
    for (const [k, bone] of chain.entries()) {
      const pitch = angle(axis.set(0, 1, 0).applyQuaternion(bone.q))
      peak[k] = Math.max(peak[k], Math.abs(pitch - previous))
      previous = pitch
    }
    heel.push(leg.c.z)
    for (const side of [0, 1]) reach[side].push(arms[side].c.z)
  }
  const range = (values: number[]) => Math.max(...values) - Math.min(...values)
  const wrists = Math.max(...reach.map(range))
  assert(peak[0] < 20 && Math.max(...peak.slice(1)) < 16.5 && peak[2] > 9, target + ' m monofin wave bunches at one joint')
  assert(range(heel) > .5 && wrists < .025, target + ' m check kick amplitude and hand stability')
  console.log(target, 'm · pitch changes (°)', peak.map(n => n.toFixed(1)), 'heel and wrist (mm)', Math.round(range(heel)*1000), Math.round(wrists*1000))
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
// The load waits below the float. Both hands need to register on it
// during the launch as well as at cruising speed.
let gripGap = Infinity, stoneGap = Infinity, parked = 0
const assisted = [['VWT', 0], ['VWT', 1], ['NLT', 0], ['SKA', 0]] as const
for (const [code, vwtMono] of assisted) {
  const clip = { clip: 1, vwtMono }
  const d = new Dive({ code, site: sites[0], target: 30, perks: clip })
  const w = cameraScene(0, d.gear)
  w.dive = d
  const sea = Object.assign(Object.create(Sea.prototype), { mats: new Map(), u: {} })
  const { sled, bag } = sledRig(w.lineGroup, sea, code)
  Object.assign(w, { sled, bag })
  let draws = 0
  sled.traverse(part => {
    if (!(part instanceof Mesh)) return
    draws++
    const points = part.geometry.attributes.position.array
    assert(points.length && points.every(Number.isFinite))
  })
  assert.equal(draws, code === 'NLT' ? 2 : 1)
  const log = demo(code, 0, 30, clip)
  const movie = timeline(log)
  const turn = log.film.find(row => row[6] === 2)[0] / 1000
  const { suit, root } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const hands = Array.from({length: joints.count}, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.includes('Hand'))
  for (const t of [.3, .9, 1.4, 1.8, 1.94, 2.36, 3.1, 8, 9, turn + 6]) {
    movie.sample(d, t)
    w.time = t
    w.render(0)
    if (t < 1.7) {
      assert(Math.abs(sled.position.y + 3.39) < .01, code + ' left before the hands reached it')
      parked++
      continue
    }
    if (!d.up || code === 'NLT') {
      // A knuckle can sit in the right place while fingers pass
      // through the steel. Check the deformed skin on each grip.
      const vertices = skin(suit, hands)
      const gap = [Infinity, Infinity]
      for (let j = 0; j < vertices.length; j += 3) {
        const p = sled.worldToLocal(root.localToWorld(V().fromArray(vertices, j)))
        const slot = +(p.x > 0)
        if (code === 'SKA')
          gap[slot] = Math.min(gap[slot], .054 * (Math.hypot(p.x / .22, p.y / .054, p.z / .32) - 1))
        else if (Math.abs(Math.abs(p.x) - .22) < .09)
          gap[slot] = Math.min(gap[slot], Math.hypot(p.y - .22, p.z) - .021)
      }
      if (code === 'SKA') stoneGap = Math.min(stoneGap, ...gap)
      else gripGap = Math.min(gripGap, ...gap)
      assert(gap.every(g => g > -.003 && g < .005), code + ' grip gap at ' + t + ' s ' + gap)
    }
    for (const arm of w.player.arms) {
      const joint = arm.fingers[2][1].pos
      const v = sled.worldToLocal(w.player.root.localToWorld(joint.clone()))
      if (code === 'VWT' && d.up) {
        assert(v.y > 2, 'Sled followed the swimmer')
      } else if (code === 'SKA' && d.up) {
        const axis = w.diveLine.sample(-sled.position.y - v.y, V()).sub(sled.position)
        assert(Math.abs(v.y - (arm.side < 0 ? 1.33 : 1.50)) < .01 &&
          Math.hypot(v.x - axis.x, v.z - axis.z) < .055, 'Lost the rope above the stone')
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
  // Seek back through inflation. The bag stays attached and the
  // returned equipment comes to rest beneath the buoy.
  for (const age of [2.5, 1.2, .1, 1.2, 2.5, movie.finish - turn]) {
    movie.sample(d, turn + age)
    w.time = turn + age
    w.render(0)
    assert(sled.position.y <= -3.389)
    if (!bag) continue
    assert.equal(bag.parent, sled)
    if (age === 2.5) assert(bag.scale.x > .98)
    else if (age === 1.2) assert(bag.scale.x > .25 && bag.scale.x < bag.scale.y)
    else assert(bag.scale.x < .21)
  }
}
console.log('Sled launch', { parked, gripGap, stoneGap })

// Once the teammate hauls, both feet support the diver while the
// hands close separately on the rope. A delayed haul used to let the
// wrist tether drag the whole body through the stationary slab.
let wire = Infinity, sole = 0, grip = 0, planted = 0
for (const [delay, early] of [[0, 0], [7, 0], [0, 16]]) {
  const perks = { clip: 1 }
  const w = cameraScene(0, perks)
  const d = w.dive = new Dive({ code: 'SKA', site: sites[1], target: 30, perks })
  const sea = Object.assign(Object.create(Sea.prototype), { mats: new Map(), u: {} })
  const { sled } = sledRig(w.lineGroup, sea, 'SKA')
  w.sled = sled
  const log = demo('SKA', 1, 30, perks, 'AIDA', undefined, delay, 0, early)
  const movie = timeline(log)
  const turn = log.film.find(row => row[9] > 0)[9] / 100
  assert(log.film.every(row => row[1] <= 3000))
  const { suit, root, arms } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const names = Array.from({ length: joints.count }, (_, i) => suit.list[joints.getX(i)].name)
  const ids = names.flatMap((name, i) => /Foot|Toe|Hand|Leg/.test(name) ? [i] : [])
  const slots = ids.map(i => +names[i].startsWith('Left'))
  const hand = ids.map(i => names[i].includes('Hand'))
  const vertices = new Float32Array(ids.length * 3)
  const p = V(), axis = V()
  const previous = arms.map(() => V())
  let last = -1, checks = 0, held = false
  function check(t: number) {
    movie.sample(d, t)
    w.time = t
    w.render(0)
    const age = t - turn
    const seated = age >= 2.4 && d.d > 4.7
    sled.updateWorldMatrix(true, false)
    const local = sled.matrixWorld.clone().invert().multiply(root.matrixWorld)
    const feet = [Infinity, Infinity, Infinity, Infinity], hands = [Infinity, Infinity]
    for (const [i, arm] of arms.entries()) {
      root.localToWorld(p.copy(arm.b))
      if (age > 0 && Math.abs(t - last - 1 / 60) < .0001)
        assert(p.distanceTo(previous[i]) < .115, 'Elbow jumped at ' + age)
      previous[i].copy(p)
    }
    last = t
    skin(suit, ids, vertices)
    for (let j = 0; j < ids.length; j++) {
      p.fromArray(vertices, 3 * j).applyMatrix4(local)
      w.diveLine.sample(-sled.position.y - p.y, axis).sub(sled.position)
      const distance = Math.hypot(p.x - axis.x, p.z - axis.z)
      const side = slots[j]
      if (hand[j]) {
        hands[side] = Math.min(hands[side], distance)
        continue
      }
      wire = Math.min(wire, distance)
      if (age < .95) continue
      const r = Math.hypot(p.x / .22, p.z / .32)
      if (r >= 1) continue
      const h = Math.sqrt(1 - r * r)
      const slot = side + (p.z < -.087 ? 0 : 2)
      feet[slot] = Math.min(feet[slot], p.y - h * (.054 - .011 * h ** 4))
    }
    assert(wire > .025 && Math.min(...feet) > -.003, 'Leg crossed rope or slab at ' + t)
    if (age > 1.3) assert(Math.min(...hands) > .0075, 'Hand crossed the rope at ' + t)
    if (!seated) return
    if (delay && age > 6 && age < 7) held ||= d.atBottomStop
    assert(Math.abs(root.position.y + d.d) < .025, 'Stone and depth gauge disagree')
    sole = Math.max(sole, ...feet.map(Math.abs))
    grip = Math.max(grip, ...hands.map(r => Math.abs(r - .0105)))
    assert(sole < .003 && grip < .002, 'Lost contact on the team haul at ' + t)
    checks++
  }
  for (let i = 26; i < 150; i++) check(i / 60)
  for (let i = 0; i / 60 < movie.finish - turn; i++) {
    if (i > 165 && d.d > 6 && i % 15) continue
    check(turn + i / 60)
  }
  assert(checks > 40 && (!delay || held))
  for (const age of [4, .9, 2.41, 7, 4]) check(turn + age)
  planted += checks
}
console.log('Standing haul', { wire, sole, grip, planted })

// The mask hand can cut through the ballast between two perfect
// holds. Sweep the animated skin through EQ, tag, pivot and release.
let intrusion = 0
for (const [code, vwtMono] of assisted) for (const clip of [0, 1]) {
  const perks = { clip, vwtMono }
  const w = cameraScene(0, perks)
  const d = w.dive = new Dive({ code, site: sites[1], target: 30, perks })
  const sea = Object.assign(Object.create(Sea.prototype), { mats: new Map(), u: {} })
  const rig = sledRig(w.lineGroup, sea, code)
  Object.assign(w, rig)
  const { suit, root } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const arm = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => /Arm|Hand|Spine/.test(suit.list[joints.getX(i)].name))
  const vertices = new Float32Array(arm.length * 3)
  const movie = timeline(demo(code, 1, 30, perks))
  const p = V()
  for (let i = 24; i < movie.finish * 24; i++) {
    movie.sample(d, i / 24)
    if (d.d > 6 && d.d < 26 && (d.up || clip)) continue
    w.time = d.t
    w.render(0)
    rig.sled.updateWorldMatrix(true, false)
    const local = rig.sled.matrixWorld.clone().invert().multiply(root.matrixWorld)
    skin(suit, arm, vertices)
    for (let j = 0; j < vertices.length; j += 3) {
      p.fromArray(vertices, j).applyMatrix4(local)
      // Conservative envelopes around the slab, bar and plate stack.
      if (code === 'SKA') {
        intrusion = Math.max(intrusion, .054 * (1 - Math.hypot(p.x / .22, p.y / .054, p.z / .32)))
      } else {
        const r = Math.hypot(p.x, p.z)
        intrusion = Math.max(intrusion,
          Math.min(.35 - Math.abs(p.x), .021 - Math.hypot(p.y - .22, p.z)),
          Math.min(.13 - r, .115 - Math.abs(p.y + .225)),
          Math.min(.04 - r, .32 - Math.abs(p.y)))
      }
    }
    assert(intrusion < .008, code + ' hand or arm through the load at ' + i / 24 + ' s')
  }
}
console.log('Maximum overlap with the sled envelope at 24 Hz', intrusion)
console.log('PASS · stroke timing, hand paths, fin flex, contact, rest and judge response')
