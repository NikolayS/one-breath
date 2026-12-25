import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'
import { Athlete } from '../src/diver.ts'
import { entryCloud } from '../src/effects.ts'
import { displacement } from '../src/swell.ts'
import { Group, MeshBasicMaterial, Frustum, Matrix4, Sphere } from 'three'

// A close portrait and a wide orbit should both cross the wave just
// after the hood. Measure relative to the wave under each camera.
for (const id of [1, 2, 31]) for (const aspect of [.48, 1.87]) {
  const w = cameraScene(0)
  w.host.clientWidth = w.w = aspect * 720
  w.camera.aspect = aspect
  w.camera.updateProjectionMatrix()
  for (const distance of [.75, 1, 1.76]) {
    const d = w.dive = new Dive({code: 'CWT', target: 15, site: sites[id]})
    d.phase = 'down'
    d.v = 1.15
    w.distance = distance
    w.yaw = (distance - 1) * 2.1
    let last, crossing, frames = 0
    for (let i = 0; i < 45; i++) {
      d.tick(1 / 60, true)
      if (d.t < .44 || d.t > .64) continue
      w.time = d.t
      w.render(0)
      const p = w.camera.position
      const offset = p.y - displacement(d.site, p.x, p.z, w.time)
      if (Math.abs(offset) < .055) frames++
      if (last > 0 && offset <= 0) crossing = d.t
      if (last != null) assert(last > offset && last - offset < .022, 'Waterline camera jump')
      last = offset
    }
    assert(frames >= 6 && crossing > .54 && crossing < .58, 'Camera missed hood entry')
  }
}

// Chase used to leave the water again between 0.90 and 1.61 s. At
// Dahab the diver disappeared behind the reflection for the second dip.
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  const w = cameraScene(1)
  for (const id of [0, 1, 2, 31]) {
    const playback = timeline(demo(code, id, 10))
    for (const aspect of [334 / 564, 16 / 9]) {
      const d = w.dive = new Dive({ code, target: 10, site: sites[id] })
      w.camera.aspect = aspect
      w.host.clientWidth = w.w = aspect * w.h
      w.camera.updateProjectionMatrix()
      const label = [code, id, aspect].join(' ')
      const height = (time: number) => {
        playback.sample(d, time)
        w.time = time - playback.start
        w.render(0)
        const p = w.camera.position
        return p.y - displacement(d.site, p.x, p.z, w.time)
      }
      let last = height(.5), crossings = 0, atOne = 0
      assert(last > 0, label)
      for (let frame = 31; frame <= 150; frame++) {
        const level = height(frame / 60)
        if (level * last < 0) crossings++
        if (frame === 60) atOne = level
        if (frame >= 40) {
          assert(level < -.08, label + ' chase resurfaced at ' + frame)
          w.camera.updateMatrixWorld()
          const face = w.player.head.getWorldPosition(V()).project(w.camera)
          assert(Math.abs(face.z) < 1 && Math.max(Math.abs(face.x), Math.abs(face.y)) < .8,
            label + ' head left chase frame at ' + frame)
        }
        assert(Math.abs(level - last) < .024, label + ' lens jumped at ' + frame)
        last = level
      }
      assert.equal(crossings, 1, label)
      assert(Math.abs(atOne - height(1)) < 1e-6, label + ' differed on rewind')
    }
  }
}
console.log('Chase camera crossed once in 32 entries and matched on rewind')

// The second wake follows the foot pockets. Seeking through the same
// time in either direction should restore its position and brightness.
for (const low of [true, false]) {
  const w = cameraScene(0)
  w.low = low
  w.scene = new Group()
  w.sea.u.dusk = {value: 0}
  w.renderer = {domElement: {height: 640}}
  const d = w.dive = new Dive({code: 'CWT', target: 30, site: sites[1]})
  d.phase = 'down'
  w.camera.position.y = -1
  const draw = entryCloud(w)
  const [film, cloud] = w.scene.children
  const seek = t => {
    d.t = t
    draw(d)
    return [film.visible, ...film.position.toArray(), ...film.material.uniforms.immersion.value.toArray()]
  }
  // The entry film is submitted before immersion so the first visible
  // wave does not coincide with the first draw. It must stay transparent
  // from above, then build smoothly as the eye goes under.
  w.camera.position.y = .15
  seek(.22)
  const strength = () => film.material.uniforms.immersion.value.x
  assert(film.visible && strength() === 0)
  seek(.6)
  assert.equal(strength(), 0)
  w.camera.position.y = -.0215
  seek(.6)
  assert(Math.abs(strength() - .5) < .001)
  w.camera.position.y = -1
  seek(.6)
  assert.equal(strength(), 1)
  const lift = seek(1.15)
  assert(film.visible && film.position.z < -.97)
  assert.equal(cloud.material.uniforms.kind.value, 3)
  assert.equal(cloud.geometry.drawRange.count, low ? 195 : 519)
  seek(1.9)
  assert(film.position.z > -.17)
  seek(3.5)
  assert(!film.visible && !cloud.visible)
  assert.deepEqual(seek(1.15), lift)
  w.state.motion = false
  seek(1.8)
  assert(!film.visible && !cloud.visible)
}
for (const [view, aspect] of [
  [0, 16 / 9],
  [0, 390 / 679],
  [3, 16 / 9],
  [3, 390 / 679],
]) {
  const w = cameraScene(view)
  w.host.clientWidth = w.w = aspect * 720
  w.camera.aspect = aspect
  w.camera.updateProjectionMatrix()
  const d = (w.dive = new Dive({ code: 'CWT', target: 30, site: sites[31] }))
  d.phase = 'down'
  d.v = 1.15
  const body = w.player,
    v = V()
  let clearance = 100,
    peak = -100,
    breach = 0,
    frame = 0,
    maxTime = 0,
    kick = 0,
    ankle = -1,
    head = -100,
    prev,
    topSpeed = 0
  for (let i = 0; i < 360; i++) {
    w.time = d.t
    w.render(0)
    w.camera.updateMatrixWorld()
    if (d.t > .21 && d.t < .71 && view === 0) {
      // The supporting arm can clear the rubber. The free arm should
      // never fly up above the diver's hood during the same reach.
      const arm = body.arms[1]
      const wrist = body.root.localToWorld(arm.c.clone())
      const tip = body.root.localToWorld(arm.fingers[2].at(-1).to.clone())
      assert(wrist.y < .038 && tip.y < .04, 'Free palm broke the surface at ' + d.t)
      if (d.t > .405 && d.t < .54)
        assert(body.root.localToWorld(body.arms[0].c.clone()).y < .055, 'Late hand entry')
    }
    if (d.t > 0.17 && d.t < 0.75 && view === 0) {
      for (const arm of body.arms)
        for (const finger of arm.fingers) {
          const q = body.root.localToWorld(finger.at(-1).to.clone()).project(w.camera)
          assert(Math.max(Math.abs(q.x), Math.abs(q.y)) < 0.98, 'Fingertip cropped at ' + d.t)
        }
    }
    if (d.t > 0.6 && d.t < 1.15 && view === 0) {
      for (const p of [body.head.position, body.arms[0].c, body.arms[1].c]) {
        const q = body.root.localToWorld(p.clone()).project(w.camera)
        assert(Math.max(Math.abs(q.x), Math.abs(q.y)) < 0.95, 'Wrist cropped during waterline crossing')
      }
      if (d.t > 0.66) assert(w.camera.position.y < -0.08, 'Lens looking through the boundary')
    }
    const blade = body.mono.object,
      verts = blade.geometry.attributes.position
    let highest = -10
    for (let j = 0; j < verts.count; j += 3) {
      v.fromBufferAttribute(verts, j).applyMatrix4(blade.matrixWorld)
      highest = Math.max(highest, v.y)
      if (v.y > -0.18 || (d.t > 1.28 && d.t < 2.35)) {
        const { x, y } = v.clone().project(w.camera)
        if (Math.max(Math.abs(x), Math.abs(y)) > frame) {
          frame = Math.max(Math.abs(x), Math.abs(y))
          maxTime = d.t
        }
      }
      const { x, y, z } = w.buoy.worldToLocal(v)
      clearance = Math.min(clearance, Math.hypot(Math.hypot(x, z) - 0.465, y - 0.014) - 0.154)
    }
    if (highest > 0) breach += 1 / 120
    peak = Math.max(peak, highest)
    ankle = Math.max(ankle, body.root.localToWorld(body.legs[0].c.clone()).y)
    const tip = body.monoRoot.localToWorld(V(0, 0.79, 0))
    if (prev) topSpeed = Math.max(topSpeed, prev.distanceTo(tip) * 120)
    prev = tip
    if (d.cycle > 0 && !kick) kick = d.t
    if (d.t > 1.38 && d.t < 1.45) head = Math.max(head, body.root.localToWorld(body.head.position.clone()).y)
    d.tick(1 / 120, true)
  }
  console.log(
    'Entry',
    view,
    aspect.toFixed(2),
    'blade',
    peak.toFixed(2),
    'clearance',
    clearance.toFixed(2),
    'frame',
    frame.toFixed(2),
    'at',
    maxTime.toFixed(2),
  )
  assert(clearance > 0.09, 'Blade must clear the float')
  assert(peak > 0.45 && peak < 0.9 && ankle > 0 && head < -0.9, 'Legs should rise after the head goes under')
  assert(breach > 0.45 && breach < 1 && kick > 1.7 && topSpeed < 7, 'Pivot first, then drive')
  assert(frame < 0.95, 'Blade cropped at ' + maxTime)
}

// Sample the real joints and the flexible trailing edge. A faster stroke
// must still reverse in sequence at the same places on the dive clock.
for (const hz of [30, 60, 90, 120]) {
  const w = cameraScene(0)
  const material = new MeshBasicMaterial()
  w.safety = new Athlete(new Group(), { mat: () => material }, {}, true)
  const d = (w.dive = new Dive({ code: 'CWT', target: 30, site: sites[1], assist: true }))
  d.phase = 'down'
  d.v = 1.15
  const actor = w.player,
    b = actor.suit.bones
  const probe = V()
  const peaks = [0, 0, 0, 0].map(() => ({ time: 0, value: -Infinity }))
  let lowest = 0,
    firstChest,
    firstHip,
    last,
    fastest = 0
  for (let i = 0; i < 4.5 * hz; i++) {
    d.tick(1 / hz, true)
    w.time = d.t
    w.render(0)
    const support = w.safety
    if (d.t >= 1.8 && d.t < 3.3) {
      const head = support.root.localToWorld(support.head.position.clone())
      assert.ok(head.y < -0.075, 'Safety swimmer is cut off by the surface')
    }
    if (d.t < 1.56 || d.t > 2.91) continue
    const blade = actor.mono.object
    const position = blade.geometry.attributes.position
    const tip = actor.root.worldToLocal(
      blade.localToWorld(probe.fromBufferAttribute(position, position.count - 1)),
    )
    if (b.Spine2.pos.z < -0.058 && !firstChest) firstChest = d.t
    if (b.Hips.pos.z > 0.055 && !firstHip) firstHip = d.t
    const z = [b.Hips.pos.z, b.LeftLeg.pos.z, b.LeftFoot.pos.z, tip.z]
    lowest = Math.min(lowest, z[0])
    for (const [j, value] of z.entries()) if (value > peaks[j].value) peaks[j] = { time: d.t, value }
    if (last) fastest = Math.max(fastest, Math.abs(z[0] - last) * hz)
    last = z[0]
  }
  assert.ok(firstHip - firstChest > 0.12 && firstHip - firstChest < 0.38, 'Chest should lead the hips')
  assert.ok(peaks[0].value - lowest > 0.17 && fastest < 0.9, 'Abrupt or rigid torso')
  for (let i = 1; i < peaks.length; i++)
    assert.ok(peaks[i].time > peaks[i - 1].time, 'First wave changed order')
  console.log(hz, 'Hz · hip, knee, ankle and fin tip peaks', peaks.map((p) => p.time.toFixed(2)).join(' '))
}

// The rig's skinned mesh has no usable static bounding box. Check
// the full extended bifins as the swimmer leaves and re-enters view.
{
  const w = cameraScene(0)
  const rig = (w.safety = new Athlete(new Group(), { mat: () => new MeshBasicMaterial() }, {}, true))
  w.escortView = new Frustum()
  w.escortMatrix = new Matrix4()
  w.escortBounds = new Sphere(V(), 1.96)
  const d = (w.dive = new Dive({ code: 'CWT', target: 30, site: sites[1], assist: true }))
  d.phase = 'down'
  d.v = 1.15
  const point = V()
  let hidden = 0
  for (let i = 0; i < 720 && d.d < 9.8; i++) {
    d.tick(1 / 60, true)
    w.time = d.t
    w.render(0)
    if (!rig.root.visible) hidden++
    for (const leg of rig.legs) {
      const blade = leg.blade.object
      blade.updateWorldMatrix(true, false)
      const vertices = blade.geometry.attributes.position
      for (let j = 0; j < vertices.count; j += 7) {
        point.fromBufferAttribute(vertices, j).applyMatrix4(blade.matrixWorld)
        assert.ok(point.distanceTo(rig.root.position) < w.escortBounds.radius)
        if (!rig.root.visible) assert.ok(!w.escortView.containsPoint(point))
      }
    }
  }
  assert.ok(hidden > 10, 'Never stopped drawing the out-of-frame swimmer')
  d.t = 2.6
  d.d = 2
  w.render(0)
  assert.ok(rig.root.visible, 'Replay seek did not restore the swimmer')
}

// At the back of the float, the lens used to travel through a thigh
// during the pike, and through the monofin of the swimmer before that. Then it
// leapt away. Check the camera itself, its pace and the path to the athlete.
{
  const w = cameraScene(0)
  const material = new MeshBasicMaterial()
  const s = w.safety = new Athlete(new Group(), { mat: () => material }, {}, true)
  const d = w.dive = new Dive({ code: 'CWT', target: 30, site: sites[1] })
  const track = timeline(demo('CWT', 1, 30))
  let lens = Infinity, tube = Infinity, sight = Infinity, blade = Infinity, pace = 0
  const ray = V(), rel = V(), pt = V(), before = V(), fins = []
  for (const aspect of [.57, 1.78]) for (const zoom of [.75, 1, 1.75]) {
    w.w = w.host.clientWidth = 720 * aspect
    w.camera.aspect = aspect
    w.camera.updateProjectionMatrix()
    w.distance = zoom
    for (const yaw of [160, 170, 180, 190, 210, 230, 250]) for (let i = 9; i <= 60; i++) {
      const t = i / 30
      track.sample(d, t)
      w.yaw = yaw * Math.PI / 180
      w.time = t + 3
      w.render(0)
      const camera = w.camera.position
      if (i > 9) pace = Math.max(pace, 30 * before.distanceTo(camera))
      before.copy(camera)
      if (!fins.length) w.player.monoRoot.traverse(o => o.geometry && fins.push(o))
      for (const fin of fins) {
        fin.updateWorldMatrix(true, false)
        const verts = fin.geometry.attributes.position
        for (let j = 0; j < verts.count; j += 9)
          blade = Math.min(blade, pt.fromBufferAttribute(verts, j).applyMatrix4(fin.matrixWorld).distanceTo(camera))
      }
      const local = w.buoy.worldToLocal(pt.copy(camera))
      tube = Math.min(tube, Math.hypot(Math.hypot(local.x, local.z) - .465, local.y - .014) - .154)
      ray.subVectors(w.player.root.localToWorld(V(0, .45, 0)), camera)
      const test = (p, r: number) => {
        rel.subVectors(p, camera)
        lens = Math.min(lens, rel.length() - r)
        if (yaw !== 180 || t < 1.12) return
        const u = Math.min(1, Math.max(0, rel.dot(ray) / ray.lengthSq()))
        sight = Math.min(sight, rel.addScaledVector(ray, -u).length() - r)
      }
      test(s.root.position, .16)
      test(s.root.localToWorld(pt.set(0, .34, 0)), .21)
      test(s.head.getWorldPosition(pt), .15)
      for (const limb of [...s.arms, ...s.legs]) {
        for (const joint of [limb.a, limb.b, limb.c]) test(s.root.localToWorld(pt.copy(joint)), .08)
        if (!limb.blade) continue
        const blade = limb.blade.object
        blade.updateWorldMatrix(true, false)
        const verts = blade.geometry.attributes.position
        for (let j = 0; j < verts.count; j += 6)
          test(pt.fromBufferAttribute(verts, j).applyMatrix4(blade.matrixWorld), .02)
      }
    }
  }
  console.log('Reverse entry', { lens, tube, sight, blade, pace })
  assert(lens > .3 && tube > .05 && sight > .05, 'Entry camera crossed the float or the escort')
  assert(blade > .6, `Entry camera came within ${blade.toFixed(2)} m of the swimmer's fin`)
  assert(pace < 26, `Entry camera leapt at ${pace.toFixed(0)} m/s`)
}

// A short dive on a long line used to teleport the escort directly
// beside the player on the first frame after an early turn.
for (const turnDepth of [3, 9.9, 10, 12, 15, 18, 20, 30, 55]) {
  const w = cameraScene(0)
  const d = (w.dive = new Dive({ code: 'CWT', target: 90, site: sites[1], assist: true }))
  d.phase = 'down'
  d.t = turnDepth + 2
  d.best = d.d = turnDepth
  d.turn()
  let previous,
    joined = false
  for (let k = 0; k < turnDepth * 30; k++) {
    d.t += 1 / 30
    d.d = Math.max(0, turnDepth - k / 30)
    w.time = d.t
    w.render(0)
    if (!w.safety.root.visible) continue
    const p = w.safety.root.position
    if (!previous)
      assert.ok(p.y + d.d > Math.min(2, turnDepth - 0.9), 'Escort appeared mid-frame at ' + turnDepth)
    if (previous) assert.ok(previous.distanceTo(p) < 0.11, 'Escort jumped after ' + turnDepth)
    if (Math.abs(p.y + d.d) < 1) joined = true
    previous = p.clone()
  }
  assert.ok(joined)
}
