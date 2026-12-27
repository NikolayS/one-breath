import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { ascentDemo, Film, timeline } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'

const scene = cameraScene(0)
const body = scene.player
const arm = body.arms[0]
const lineRadius = .0105
const { draw, gap, fromLine, replay, shock } = turnRig(scene, {
  hand: /^RightHand/, arm: /^Right(Hand|ForeArm)/, hands: /Hand/, body: /Leg|Foot|Toe|Hips|Spine|Head/,
})
let closest = Infinity, furthest = 0, slip = 0, peak = 0, samples = 0
let elbowSpeed = 0, wristSpeed = 0
function releaseMotion(hz: number) {
  let elbow, wrist
  return () => {
    const b = body.root.localToWorld(arm.b.clone())
    const c = body.root.localToWorld(arm.c.clone())
    if (elbow) {
      elbowSpeed = Math.max(elbowSpeed, b.distanceTo(elbow) * hz)
      wristSpeed = Math.max(wristSpeed, c.distanceTo(wrist) * hz)
    }
    elbow = b
    wrist = c
  }
}
function grip() {
  const cable = scene.diveLine.sample(scene.diveLine.pivotDepth, V()).add(scene.lineGroup.position)
  const palm = body.root.localToWorld(V(0, .099, .0378).applyQuaternion(arm.end.quaternion).add(arm.c))
  const offset = joint => {
    const p = body.root.localToWorld(joint.pos.clone()).sub(scene.lineGroup.position)
    return p.sub(scene.diveLine.sample(-p.y, V()))
  }
  const thumb = offset(arm.fingers[0][2]), finger = offset(arm.fingers[2][1])
  assert(thumb.dot(finger) < 0, 'Thumb and middle finger closed on the same side of the line')
  const fore = arm.c.clone().sub(arm.b).normalize().applyQuaternion(arm.end.quaternion.clone().invert())
  slip = Math.max(slip, palm.distanceTo(cable))
  // Check the actual animated hand too. A mirrored palm can look
  // correct against the centreline while gripping empty water.
  const distance = gap('hand')
  closest = Math.min(closest, distance)
  furthest = Math.max(furthest, distance)
  samples++
  assert(fore.y > Math.cos(.36), 'wrist folded over the grip')
  return palm
}

for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const options = { code, site: sites[0], target: 40, assist: true }
  for (const at of [12, 25, 39.1]) for (const hz of [30, 90, 120]) {
    const dt = 1 / hz
    const d = scene.dive = new Dive(options)
    const control = strokeControl(d)
    d.start()
    for (let i = 0; i < 120 * hz && d.d < at && !d.finished; i++) {
      if (d.fillDue) d.chargeFill()
      d.tick(dt, at < 20 || d.d < 16 || d.v < .3)
    }
    const start = d.d, incoming = d.v, time = d.t
    assert(start >= at && incoming > 0)
    d.requestTurn()
    assert(d.braking && d.v === incoming && !d.canQueueTag)
    control.press(d)
    let prev, powered = false
    const measure = releaseMotion(hz)
    let release = Infinity
    for (let i = 0; i < 2.1 * d.turnPace * hz; i++) {
      const elapsed = (d.t - time) / d.turnPace
      if (hz === 90) {
        scene.time = d.t
        scene.render(0)
        if (elapsed > .5 && elapsed < .69) grip()
        // The index can enter the line when the wrist bends. The last
        // three fingers can then cross it together as the arm lifts away.
        if (elapsed >= .86 && elapsed <= 1.45) release = Math.min(release, gap('hand'))
        if (elapsed >= .69 && elapsed <= 1.36) measure()
        if (elapsed > .84 && elapsed < .88) assert(Math.abs(body.root.rotation.x + Math.PI / 2) < .25)
        if (prev) peak = Math.max(peak, arm.lo.q.angleTo(prev) * hz * 180 / Math.PI)
        prev = arm.lo.q.clone()
      }
      const v = d.v
      if (d.braking) d.requestTurn()
      control.tick(d, dt, false)
      assert.equal(d.turnAt, time)
      if (d.braking) assert(d.v <= v && d.v > 0)
      else assert(d.up && d.v <= 0)
      if (elapsed > 1.4 && d.drive > .25) powered = true
    }
    if (hz === 90) assert(release > lineRadius, `${code} at ${at} m: releasing hand came within ${(1000 * release).toFixed(2)} mm of the line centre`)
    assert(d.up && !d.tag && !d.intervention && d.d < start)
    assert(d.turnDepth === d.best && d.best > start && d.best <= start + incoming * .17 + .0001)
    assert(powered && !control.queued, code + ' lost a tap while braking')
  }

  // Scrubbing backward must reconstruct the same anchor without a live brake object.
  const log = ascentDemo({ code, site: 0, target: 40, system: 'AIDA', early: 12 })
  const first = log.film.find(f => f[9] > 0)
  assert(first && first[6] === 0 && !first[10])
  const turn = first[9] / 100
  const track = timeline(log)
  const copy = scene.dive = new Dive(options)
  const seek = (time: number) => {
    track.sample(copy, time)
    scene.time = time
    scene.render(0)
  }
  const pace = copy.turnPace
  seek(turn + .1)
  assert(copy.braking)
  seek(turn + .6 * pace)
  const anchor = grip()
  seek(turn + 3 * pace)
  assert(!copy.earlyTurn)
  seek(turn + .6 * pace)
  assert(grip().distanceTo(anchor) < .001)
  // At the release the old pole solve crossed the torso in two
  // frames. A smooth wrist alone doesn't guarantee a smooth elbow.
  const measure = releaseMotion(240)
  for (let i = 0; i <= (1.36 - .69) * pace * 240; i++) {
    seek(turn + .69 * pace + i / 240)
    measure()
  }
}
console.log('Early turn', { samples, closest, furthest, slip, peak, elbowSpeed, wristSpeed })
assert(elbowSpeed < 5 && wristSpeed < 5, 'Arm reversed abruptly on release')
assert(samples > 200 && closest > .009 && furthest < .013, 'Loaded fingers missed or crossed the line')
assert(slip < .002, 'Palm left the cable during the catch')
assert(peak < 920, 'Wrist snapped on release')

// A physically correct catch can be invisible from the side camera.
// Check a midwater turn in each of the four line disciplines.
for (const [code, site, target, early] of [
  ['CWT', 0, 60, 25], ['CWTB', 2, 40, 12], ['FIM', 2, 40, 25], ['CNF', 1, 40, 12],
  ['CNF', 1, 40, 4], ['CNF', 1, 40, 6], ['CNF', 1, 40, 8], ['CNF', 1, 40, 10],
] as const) {
  const film = ascentDemo({ code, site, target, early, system: 'AIDA' })
  const clip = timeline(film)
  const pivot = film.film.find(f => f[9] > 0)[9] / 100
  const w = cameraScene(0, film.kit)
  const d = w.dive = new Dive({ code, site: sites[site], target, perks: film.kit })
  const { player, camera } = w
  w.w = w.host.clientWidth = 390
  w.h = w.host.clientHeight = 764
  camera.aspect = w.w / w.h
  camera.updateProjectionMatrix()
  const px = world => world.clone().project(camera).multiply(V(195, 382, 0))
  const point = v => player.root.localToWorld(v.clone())
  let speed = 0, previous, feet = Infinity, hand = Infinity, above = -Infinity
  clip.sample(d, pivot)
  const pace = d.turnPace
  for (let i = -2; i <= 210 * pace; i++) {
    const age = i / 60 / pace
    clip.sample(d, pivot + i / 60)
    w.time = pivot + i / 60 - clip.start
    w.render(0)
    camera.updateMatrixWorld()
    if (previous) speed = Math.max(speed, previous.angleTo(camera.quaternion) * 60 * 180 / Math.PI)
    previous = camera.quaternion.clone()
    const mask = player.head.localToWorld(V(0, .1, .04))
    if (age > .28 && age < 1.36) for (const leg of player.legs)
      feet = Math.min(feet, px(point(leg.c)).distanceTo(px(mask)))
    if (age > .465 && age < .7) {
      const knuckle = point(player.arms[0].fingers[2][0].pos)
      hand = Math.min(hand, px(knuckle).distanceTo(px(mask)))
    }
    if (code === 'FIM' && age > 1.4 && age < 2.2) {
      const fingers = player.arms[Math.floor(2 * d.cycle) % 2].fingers
      const palm = point(fingers[2][0].pos).lerp(point(fingers[0][2].pos), .5)
      const line = w.diveLine.sample(-palm.y, V()).add(w.lineGroup.position)
      if (palm.distanceTo(line) < .012) above = Math.max(above, palm.y - mask.y)
    }
  }
  console.log(code, 'max camera °/s, ankle and hand gaps to mask (px)', speed, feet, hand)
  assert(speed < 90, 'Camera jumped as the direction changed')
  assert(feet > 100 && hand > 17, 'The feet or the loaded hand overlap the mask')
  if (code === 'FIM') {
    console.log('Height of the first ascent catch over the mask (m)', above)
    assert(above > .12, 'The first pull closed at eye level')
  }
}
// Short of the plate everything hangs off one hand. The hips have to keep moving
// past it, and once it opens the whole arm has to come away from the rope.
const strand = scene.cord.geometry.attributes.position, point = V()
const cord = (ring: number) => V().fromBufferAttribute(strand, ring * 7).lerp(point.fromBufferAttribute(strand, ring * 7 + 3), .5)
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) for (const at of [6, 12, 24]) {
  const log = ascentDemo({ code, site: 0, target: 40, system: 'AIDA', early: at })
  const movie = timeline(log), turn = log.film.find(f => f[9] > 0)[9] / 100
  const d = new Dive({ code, site: sites[0], target: 40 }), hz = 90, name = `${code} ${at} m`
  let last, start, held = 0, sunk = 0, still = Infinity, spin = 0, near = Infinity, clear = Infinity, next = Infinity, thrown = 0, flick = 0
  let loop, whip = 0, arched = -Infinity, release = Infinity
  const closed: Record<string, number> = {}, open: Record<string, number> = {}, throwOf = shock(hz), flickOf = shock(hz)
  movie.sample(d, turn)
  const pace = d.turnPace
  for (let i = -3; i < 2.3 * pace * hz; i++) {
    const age = i / hz / pace
    movie.sample(d, turn + i / hz)
    const now = draw(d, turn + i / hz)
    start ??= now
    thrown = Math.max(thrown, throwOf(now.joints))
    flick = Math.max(flick, flickOf(now.tips))
    sunk = Math.max(sunk, start.pelvis.y - now.pelvis.y)
    if (age > 0) {
      spin = Math.max(spin, now.trunk.angleTo(last.trunk) * hz * 180 / Math.PI)
      if (age < 1.3) still = Math.min(still, now.pelvis.distanceTo(last.pelvis) * hz)
    }
    last = now
    const cable = scene.diveLine.sample(scene.diveLine.pivotDepth, V()).add(scene.lineGroup.position)
    const palm = body.root.localToWorld(V(0, .099, .0378).applyQuaternion(arm.end.quaternion).add(arm.c))
    if (palm.distanceTo(cable) < .003) held += 1 / hz
    if (age > .55 && age < 1.5) {
      // Each part of the hand has let go once it is 15 mm off its grip.
      const parts = { thumb: fromLine(arm.fingers[0].at(-1).to), fingers: fromLine(arm.fingers[2].at(-1).to), palm: gap('arm') }
      for (const key in parts) {
        closed[key] ??= parts[key]
        if (parts[key] > closed[key] + .015) open[key] ??= age
      }
      release = Math.min(release, parts.palm)
      if (open.palm) clear = Math.min(clear, parts.palm)
    }
    if (age > 1.5 && age < 2) next = Math.min(next, gap('hands'))
    near = Math.min(near, gap('body'))
    // The slack of the lanyard passes the arm on the line's side, then has
    // to come around and trail. It may not stand up over the rising hand.
    const slack = cord(9).sub(cord(0).add(cord(18)).multiplyScalar(.5))
    if (loop) whip = Math.max(whip, slack.distanceTo(loop) * hz)
    if (age > 1.8) arched = Math.max(arched, slack.y)
    loop = slack
  }
  console.log(name, { held, sunk, still, spin, thrown, flick, near, release, clear, next, whip, arched, ...open })
  assert(held > .36, name + ': let go before the hips had passed the hand')
  assert(open.thumb < open.fingers && open.fingers < open.palm, name + ': the hand let go in the wrong order')
  assert(sunk > .33 && still > .4 / pace, name + ': the body stopped before it turned')
  assert(spin < 176 && thrown < 115, name + ': snapped around, or a limb skipped a frame')
  // The hand snaps shut on the line over three frames. A finger that flips
  // in a single one is thrown half as hard again.
  assert(flick < 600, name + ': a finger skipped a frame')
  assert(release > lineRadius, name + ': the releasing arm went through the rope')
  assert(near > .13 && clear > .022, name + ': a leg or the free arm went through the rope')
  assert(next > .009, name + ': the first pull closed through the rope')
  assert(whip < 2.5, name + ': the lanyard jumped at ' + whip + ' m/s')
  assert(d.e.lanyard === 'waist' || arched < 0, name + ': the lanyard stood up over the hand')
}
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const options = { code, site: sites[0], target: 40, assist: true }
  const d = new Dive(options), film = new Film()
  d.start()
  while (d.d < 24) {
    film.take(d, d.cycle)
    if (d.fillDue) d.chargeFill()
    d.tick(1 / 90, d.d < 16 || d.v < .3)
  }
  d.requestTurn()
  film.take(d, d.cycle)
  const { off, when } = replay(d, new Dive(options), film)
  console.log(code, 'replay off by (m)', off, 'at', when)
  assert(off < .03, code + ': the replay shows a different turn')
}
console.log('PASS · early turn braking, line contact, swing, release, first ascent stroke and replay')
