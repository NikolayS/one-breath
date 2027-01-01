import * as T from 'three'
import type { DiveLine } from './dive-line.ts'
import { V, mesh, group, cyl, connect } from './ocean.ts'
import { turnAge, clamp, smooth, mix } from './engine.ts'
import { clipRadius, stopOffset, cableSpan } from './tether.ts'
import { floatCover, trainingTube } from './float-fit.ts'

// The carabiner turns around the rope. Keep the narrow end on the
// cable's actual contact point, with more clearance at the wide basket.
export function carabiner(parent: T.Object3D, steel: T.Material, lock: T.Material) {
  const slider = group(parent)
  const frame = group(slider)
  frame.rotation.x = Math.PI * .39
  const start = V(-.028, -.035), end = V(.026, -.02)
  const path = new T.CatmullRomCurve3([
    V(clipRadius, 0), V(.031, .019), V(-.027, .032),
    V(-.05, .023), V(-.056, 0), V(-.05, -.024), start,
    start.clone().lerp(end, .5), end, V(.038, -.013),
  ], true)
  mesh(frame, new T.TubeGeometry(path, 32, .006, 8, true), steel)
  connect(cyl(frame, lock, 0, 0, 0, .010, 1, .009, 12),
    start.clone().lerp(end, .17), start.clone().lerp(end, .83))
  return slider
}

// Resolve the upright cuff against the length available below the stopper.
// Remove the last few centimetres of idle bob before camera tracking.
// No render state feeds back into the fixed-step simulation.
const fitting = V()
export function settleRig(body, dive) {
  if (!dive.up || !dive.tag || dive.rig.onFloor) return
  const remaining = dive.atBottomStop ? 0 : dive.rig.limit - dive.d
  const blend = smooth(1 - remaining / .38) * smooth((turnAge(dive) - 1.25) / .48)
  if (!blend) return
  const { eye } = body.lineFittings[body.linePoint]
  eye.getWorldPosition(fitting)
  const span = cableSpan(dive.rig.length, Math.hypot(fitting.x, fitting.z + .49))
  const y = -dive.target + stopOffset - span + remaining
  body.root.position.y += (y - fitting.y) * blend
}

// Arc length of a quadratic bow P(t) = a + r*t + bow*t*(1-t).
// Solve for the bow rather than shrinking the cable as the ends approach.
function bowSize(chord, length) {
  if (chord >= length - 1e-6) return 0
  const slope = Math.sqrt((length - chord) * (4 * length + 2 * chord))
  const tip = Math.hypot(slope, chord)
  const arc = (tip + chord * chord * Math.asinh(slope / Math.max(.0001, chord)) / slope) / 2
  return slope * (1 + (length - arc) / (tip - arc))
}

// One deformable tube running from the fitted eye to the line slider.
// Use the sampled pose rather than frame history so scrubbing stays exact.
export function lanyard(parent, sheath) {
  const sides = 6,
    steps = 18
  const geo = new T.CylinderGeometry(0.0037, 0.0037, 1, sides, steps, true)
  const cord = mesh(parent, geo, sheath)
  cord.frustumCulled = false
  const { position, normal } = geo.attributes as Record<string, T.BufferAttribute>
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const a = V(),
    b = V(),
    center = V(),
    r = V(),
    tangent = V(),
    rimAxis = V(),
    bow = V(),
    side = V(),
    other = V()
  const rim = Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides
    return [Math.cos(angle), Math.sin(angle)]
  })
  cord.follow = (eye, slider, dive, turned, rest, line: DiveLine, braced = 0) => {
    const { target, e } = dive
    // The slider cannot pass a hand that is closed on the rope. In an unhurried
    // early turn it waits just above, and drops past once the fingers are open.
    const calm = dive.earlyTurn && dive.calm, age = turnAge(dive)
    const turn = calm ? smooth((age - .3) / 1.6) : turned
    const stopped = calm ? smooth((age - .3) / .3) * (1 - smooth((age - 1.2) / .3)) : 0
    eye.getWorldPosition(a)
    // The clip can trail a backslide even during ascent. Beside the plate
    // it settles on the stopper as the cuff sinks through the slack.
    const returning = smooth((turn - .65) / .35) * smooth((dive.d - 1.25) / 1.6)
    const reverse = smooth((dive.v - .04) / .63) * smooth((target - dive.d - .5) / 2)
    // Gravity stays in world space even when the diver is inverted.
    // Carry the clip's actual position into the turn, then hand it back
    // to the ascent rig as the cuff swings underneath.
    // A turn at the plate keeps the clip above the tag hand. When
    // turning early after a stop the wrist clip can already be below
    // the hand, so it stays on that side of the grip.
    const travel = dive.clipDrop * smooth((target - dive.best - .35) / 1.3)
    const below = e.lanyard === 'wrist' && dive.earlyTurn ? smooth((travel - .43) / .28) : 0
    const grasp = dive.earlyTurn ? smooth(age / .51) : 0
    const drop = travel * (dive.earlyTurn ? mix(1 - grasp, 1 - returning, below) : 1 - smooth(turn))
    // The slider trails the cuff. Re-evaluate lateral separation at the
    // trailing station so a moving rope does not stretch the cable.
    let height = a.y, horizontal = 0
    for (let i = 0; i < 3; i++) {
      line.sample(-height, b)
      horizontal = Math.hypot(a.x - b.x, a.z + .49 - b.z)
      const load = smooth((-a.y - .55) / 1.3) * (1 - smooth((horizontal - .55) / .45))
      const span = cableSpan(dive.rig.length, horizontal)
      const descent = mix(Math.min(.72, span) * (1 - 2 * turn), -(.99 - .14 * grasp * below) * span, drop)
      const trail = mix(descent, span * (1.98 * reverse - .99), returning)
      height = clamp(a.y + .17 * (1 - load) + trail * load, -target + stopOffset, -.59)
      if (stopped) height = mix(height, Math.min(Math.max(height, .12 - line.pivotDepth), a.y + .99 * span), stopped * (1 - below))
    }
    line.sample(-height, slider.position)
    b.copy(slider.position).z -= .49
    slider.rotation.y = -Math.atan2(a.z - b.z, a.x - b.x)
    r.subVectors(b, a)
    const sag = smooth((a.y + 0.57) / 0.5)
    // As the resting hand releases and sweeps across the rim, let
    // the cable peel out over the round tube before bending inwards.
    const lip = .96 * smooth((a.y + .07) / .16) * (1 - smooth((horizontal - .65) / .25))
    side.set(-r.z, 0, r.x)
    if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
    else side.normalize()
    // End on the near side of the line slider, outside its opening.
    b.x -= clipRadius * side.z
    b.z += clipRadius * side.x
    r.subVectors(b, a)
    // Let the first span clear the hip when reclining, or the elbow
    // during mask removal. Underway the waist line runs between the
    // pulling arms and a wrist lead stays outside the equalizing hand.
    // Relax that bow as the athlete pivots around the plate.
    const swim = smooth((dive.d - 1.1) / 1.4) * (smooth(1 - turn / .16) + smooth((turn - .85) / .15))
    // A smaller float brings the whole forearm nearer the line. Measure
    // the sleeve's travel from the edge, independent of the float size.
    const cover = floatCover(dive.gear)
    const edge = cover ? cover.outer / 2 : trainingTube[0] + trainingTube[1]
    // As the cuff lifts above a stiff cover, let the hanging span drop
    // past the outer seam before it curves back toward the slider.
    const shoulder = cover ? 2.08 - .365 * smooth((a.y - .035) / .155) : 1.2
    // The thighs fold up beside the harness at the plate. Bring the loose
    // span in front of them, on the diver's side of the rope.
    const tucked = Math.max(braced, smooth((turn + .05) / .13)) * (1 - smooth((turn - .45) / .3))
    // Short of the plate the tag arm has only just left the rope as the
    // slider drops past it. Keep the span on the near side of that elbow.
    const passing = dive.earlyTurn ? smooth((turn - .4) / .15) * (1 - smooth((turn - .9) / .08)) : 0
    const wrap = e.lanyard === 'waist' ? 1.5 * rest - .50 * swim * (1 - braced) + .9 * tucked + .8 * passing :
      // With a monofin both arms stay locked overhead. Clear the sleeve.
      e.lanyard === 'wrist' ? shoulder * smooth((horizontal - edge + .15) / .25) * sag + (e.style === 'mono' ? .6 : .27) * swim :
      // Lead slack away from the outside ankle before curving to the
      // slider, so the trailing toes can rotate with the pelvis.
      e.lanyard === 'ankle' ? .31 * swim : 0
    const chord = r.length()
    const hanging = mix(returning, 1, smooth(drop * 4))
    const slack = (1 - hanging) * (1 - sag) * Math.min(0.135, 0.19 * chord)
    // The loose loop bows down and outboard. Both the bow and the
    // routing around the arm disappear when the line takes the load.
    bow.crossVectors(side, r).normalize()
    if (bow.y > 0) bow.negate()
    const hauling = e.style === 'sled' || e.style === 'stone'
    if (drop > 0 && e.lanyard !== 'waist') {
      // Both the ankle eye and the wrist eye are outboard on the
      // right. A loop swinging across the centreline cuts the other
      // limb before it can reach the rope.
      const angle = e.lanyard === 'ankle' ? -1.76 : -1.43
      bow.multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
    } else if (e.lanyard === 'waist') {
      // As the slider falls below the harness, sweep the loop ahead of
      // the thighs, through the gap between the two recovering hands.
      const angle = mix(-.2, 3.45, smooth((.52 - r.y) / .85))
      bow.multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
    } else {
      // After an early turn the slider drops down the line past an arm
      // or foot on its way up. The loop follows it on the line's side of
      // them, then swings around to trail the diver as soon as it is by.
      const inboard = dive.earlyTurn && !hauling ? 1 - smooth((age - (calm ? 1.5 : 1.2)) / .5) : 0
      const angle = mix(Math.atan(hauling ? 3 : 1.2), 2.62, inboard)
      bow.multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
    }
    // Sweep a loaded wrist tether out past the edge of the rotating
    // cuff while the hand closes. Use the local tangent of the cuff.
    if (grasp && below && drop && chord > .001) {
      other.set(0, 0, -1).transformDirection(eye.matrixWorld)
      other.addScaledVector(r, -other.dot(r) / r.lengthSq()).normalize()
      bow.lerp(other, grasp * below)
    }
    bow.normalize()
      .multiplyScalar(hanging * bowSize(chord, dive.rig.length))
    // During the duck dive, the hand travels forward across the lip.
    // Let the first span trail it, then settle back under the wrist.
    const peel = e.lanyard === 'wrist' && !dive.sled && dive.t < .75
      ? smooth((dive.t - .06) / .16) * (1 - smooth((dive.t - .44) / .31)) : 0
    const route = wrap * (1 - hanging) * (1 - (cover ? .77 : .90) * peel)
    const aft = peel * sag * .39
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const u = f * (1 - f)
      const bend = u * sag, slope = (1 - 2 * f) * sag
      const outward = lip * (1 - f) ** 2
      const along = f - bend - outward * u, rate = 1 - slope - outward * (1 - 4 * f)
      center.set(
        a.x + r.x * along - route * u * (1 - f),
        a.y + r.y * (f + bend) - slack * u,
        a.z + r.z * along - aft * u * (1 - f),
      ).addScaledVector(bow, u)
      tangent.set(
        r.x * rate - route * (1 - f) * (1 - 3 * f),
        r.y * (1 + slope) - slack * (1 - 2 * f),
        r.z * rate - aft * (1 - f) * (1 - 3 * f),
      ).addScaledVector(bow, 1 - 2 * f).normalize()
      other.crossVectors(side, tangent).normalize()
      rimAxis.crossVectors(tangent, other)
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j
        const [c, s] = rim[j]
        const x = rimAxis.x * c + other.x * s,
          y = rimAxis.y * c + other.y * s,
          z = rimAxis.z * c + other.z * s
        normal.setXYZ(k, x, y, z)
        position.setXYZ(k, center.x + 0.0037 * x, center.y + 0.0037 * y, center.z + 0.0037 * z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  return cord
}
