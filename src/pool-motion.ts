import { clamp, mix, smooth } from './engine.ts'
import { V } from './ocean.ts'
import { facing, floatPose } from './static.ts'
import { blockOffset, blockPose } from './block-start.ts'

const { PI, sin, cos, abs } = Math
const ramp = (v, a, b) => smooth((v - a) / (b - a))
export const wallHeading = 1.08
const finishHeading = .84
const startInset = .369
const finishInset = .394
// Apply the wall envelope to the stroke itself. Film previews can sample
// an isolated athlete without running lane placement or the wall solver.
export function laneStroke(d, water) {
  const left = clamp(50 * (d.laps + 1) - d.d, 0, 50)
  const finish = !d.sta && (d.sprint || d.target <= (d.laps + 1) * 50)
  const approach = d.sta || finish ? 0 : ramp(left, 2.4, .12)
  // Complete the no-fins recovery before reaching for the timing pad.
  const landing = finish && d.code === 'DNF' ? ramp(left, 3.3, 1.85) : 0
  const lift = d.sta ? water.air : water.rising
  const power = d.lanePower * (1 - approach) * (1 - lift) * (1 - landing)
  return { approach, finish, power }
}

// One common clock for motion, recorded races and backward replay seeks.
// Local +Y runs from pelvis to head, local +Z points out of the chest.
// A roll about Y takes both pockets with the hips, even at full tuck.
export function laneMotion(d, root, pose, lane, t, water) {
  const laps = water.pad?.laps ?? d.laps
  const along = water.pad ? 50 - water.pad.left : clamp(d.d - laps * 50, 0, 50)
  const left = 50 - along
  const dir = laps % 2 ? -1 : 1
  const start = !d.laps || d.sprint
  const push = water.pad ? water.depart - water.pad.setup : d.pushTime
  // The knees and ankles open over most of a second. Any faster and the hips
  // shoot off the wall ahead of the recorded speed.
  const drive = start || !d.calm ? push : (push + .1) / 1.7 - .1
  const age = water.pad ? water.depart : d.laps ? d.t - d.turnAt : d.t
  const setup = age - push
  const phase = clamp(age / setup)
  const lift = d.sta ? water.air : water.rising
  const first = start && !d.sta ? 1 - ramp(age, .03, .92) : 0
  const home = !d.laps && left > 25
  const side = dir * (left < 25 && !d.sta ? -1 : 1)
  const { finish, approach } = pose.laneStroke
  const pivot = start ? 0 : 1 - ramp(push, 0, .55)
  const turn = start ? 1 : ramp(phase, .035, .945)
  const reach = Math.max(approach, start ? 0 : 1 - ramp(phase, .11, .49))
  // With the palm on the pad, momentum carries the torso in a
  // little further. Fold the elbow, then release into the roll.
  const sinceTouch = d.t - (d.wallTouch ?? -1)
  const compression = clamp(sinceTouch / .26)
  const absorb = d.wallTouch != null && !d.sprint && (d.phase === 'wall' || (d.laps && phase < .5))
    ? (.038 + .098 * clamp(d.touchSpeed || 0, 0, 1.46)) * compression * (2 - compression) *
      (d.phase === 'wall' ? 1 : 1 - ramp(phase, .11, .43))
    : 0
  const draw = Math.max(approach, start ? 0 : 1 - ramp(phase, .4, .92))
  const fold = start ? 0 : ramp(phase, .07, .55) * (1 - ramp(drive, -.1, .41))
  const load = d.sta ? 0 : ramp(push, start ? -.76 : -.35, -.04) * (1 - ramp(drive, 0, .44))
  const poised = d.sta ? 0 : Math.max(first, pivot)
  const surface = Math.max(first, lift)
  // On the last length meet the vertical pad underwater, then slide
  // up onto the rim. A 25 m mid-lane finish has no wall to grasp.
  const landing = finish ? ramp(left, 1.96, .94) : 0
  const climb = landing * (1 - ramp(left, .89, .1))
  const deck = d.sta ? ramp(water.air, .55, 1) : Math.max(start ? 1 - ramp(age, .01, .31) : 0, landing)
  const away = d.drift?.away || 0
  pose.flow *= 1 - poised
  pose.turn = pose.entry = 0
  pose.pose = surface
  pose.glance *= .28
  const rotation = laps * PI - PI * (1 - turn)
  // Let the shoulders turn toward the officials without sweeping the
  // blade sideways. Retrace this stance on a sprint restart.
  const restart = laps && d.sprint
  const shoulderTurn = dir * .56 * (landing * lift - (restart ? first : 0))
  const float = d.sta ? floatPose(d, t, lift, pose.breath) : null
  const heading = rotation + dir * (first * (restart ? PI - finishHeading : wallHeading) +
    (float ? float.facing * facing(d) : lift * mix(.72, finishHeading, landing)))
  const roll = .61 * reach + 1.27 * (1 - reach) * fold * (1 - ramp(phase, .59, .95))
  const trim = (1 - .42 * d.drive) * (1 - surface) * (1 - poised) * (1 - approach)
  // The two halves of a flutter kick counterbalance one another.
  // Avoid rocking the entire swimmer once with only the left fin.
  const beat = d.cycle * PI * 2
  const flutter = d.e.style === 'bi'
  const heave = flutter ? .17 * sin(2 * beat - .7) : sin(beat)
  const pitch = (d.lane?.pitch || 0) * trim +
    (d.e.style === 'mono' ? .012 : .06) * pose.power * heave *
      (finish ? ramp(left, 1.96, 4.6) : 1)
  const level = -1.23 + (d.lane?.offset || 0) * trim +
    .048 * heave * pose.power + .14 * fold
  const y = mix(level, -.492 + .014 * sin(t * 2.25) + .028 * pose.breath, surface)
  const angle = mix(PI / 2 + pitch, -.068, surface)
  // Between the two end zones a metre of travel is a metre in the scene.
  // Ease out the feet-to-pelvis offset after release and bring the leading
  // hand to the actual wall as the distance counter reaches the next 50.
  const exit = d.e.style === 'bi' ? 1.48 : d.e.style === 'mono' ? 1.35 : .91
  const trailing = d.blockStart && !d.laps && !d.drift ? blockOffset(along) :
    mix(.60, exit, ramp(drive, -.10, .62)) * (1 - ramp(along, 1, 9))
  const lead = mix(1.228, finishInset, lift)
  let z = along - 25 + trailing - lead * ramp(left, 8, 1.3)
  if (finish) z = mix(z, 25 - finishInset - .52 * left, ramp(left, 4.6, .96))
  if (start) z = mix(z, -25 + (d.laps ? finishInset : startInset), first)
  // Tumble at arm's length and draw in to plant the feet once the blade has
  // swung past. Closer in, the wall would push the hips back out with a jolt.
  else z += d.calm ? (1 - ramp(phase, .66, 1)) * .46 : (1 - ramp(phase, 0, .64)) * .744
  if (float) z = -25 + float.away
  const x = float ? lane + float.side : lane + .042 * sin(t) * (1 - poised) * (1 - surface) * (1 - approach)
    - dir * .165 * sin(turn * PI)
  if (water.jumping) {
    const jump = blockPose(d, level, pitch)
    pose.lane = { jump, heading: 0, side, landing: 0, shoulderTurn: 0, first: 0,
      phase: 0, load: 0, brace: 0, draw: 0, fold: 0, reach: 0, pivot: 0, absorb: 0 }
    pose.pose = pose.glance = 0
    pose.flow *= 1 - jump.leave
    pose.tuckHead = -.25 * jump.crouch
    root.position.set(mix(x, lane, jump.leave), jump.y, jump.z)
    root.rotation.set(jump.angle, 0, 0, 'YXZ')
    return
  }
  root.position.set(x, float?.y ?? y, dir * z)
  // Keep the pelvis by the wall. A small lean away from the rim gives
  // the support shoulder room to rise with the incoming breath.
  root.rotation.set(float?.angle ?? angle, heading + (float?.turn || 0), home ? side * .046 * deck * surface + (float?.roll || 0) : 0, 'YXZ')
  if (roll) root.rotateY(roll)
  // Keep hold with the free hand until that hand has a job to do.
  const release = side < 0 ? ramp(pose.remove || 0, 0, .38) : ramp(pose.signal || 0, 0, .8)
  const brace = deck * (1 - release) * (1 - ramp(away, 0, .63))
  const edge = -side * 25
  const distance = abs(root.position.z - edge)
  const wristY = mix(.11895, -.23, climb) + .149 * sin(PI * climb)
  const pad = .034 + .176 * ramp(climb, 0, .32)
  const inverse = distance < 1 || brace ? root.quaternion.clone().invert() : null
  pose.lane = {
    pad: water.pad, phase, dir, side, brace, draw, reach, absorb, fold, load, first, push, climb, landing, static: d.sta,
    start, pivot, approach, left, along, heading, edge, shoulderTurn,
    wrist: brace ? root.worldToLocal(V(lane + mix(home ? .536 + (d.sta ? .19 * (wallHeading - facing(d)) : 0) : .435, .238, climb), wristY, edge + side * pad)) : null,
    // Use the wall normal and the level rim, independent of breathing.
    distance,
    outward: inverse && V(0, 0, -side).applyQuaternion(inverse),
    rail: brace ? V(1, 0, 0).applyQuaternion(inverse) : null,
    grip: (1 - climb) * 1.08,
  }
}

// Find the extremum of the animated foot and flexible blade along the
// lane. Only used near a wall. No mesh traversal or rigid bounding box.
export function finExtent(body, side) {
  const axis = V(0, 0, side).applyQuaternion(body.root.quaternion.clone().invert())
  let edge = -Infinity
  const checkBlade = (holder, mesh, offset?) => {
    const local = axis.clone().applyQuaternion(holder.quaternion.clone().invert())
    const base = holder.position.dot(axis) + (offset ? offset.dot(local) : 0)
    const { array: a } = mesh.geometry.attributes.position
    for (let j = 0; j < a.length; j += 3) {
      edge = Math.max(edge, base + local.x * a[j] + local.y * a[j + 1] + local.z * a[j + 2])
    }
  }
  for (const leg of body.legs) {
    edge = Math.max(edge, axis.dot(leg.b) + .062, axis.dot(leg.c) + .091, axis.dot(leg.toes.to) + .034)
    if (leg.blade.object.visible) checkBlade(leg.end, leg.blade.object)
  }
  if (body.monoRoot.visible) checkBlade(body.monoRoot, body.mono.object, body.mono.root.position)
  return edge
}

export function seatAtWall(body, pose) {
  const a = pose.lane
  const root = body.root
  if (!a || a.jump || pose.drift || abs(root.position.z) < 22.6) return
  const side = Math.sign(root.position.z)
  let inset = 25 - side * root.position.z
  const feet = finExtent(body, side)
  if (a.landing && a.climb) {
    // Reach the vertical timing pad first. Carry the body through the
    // last few centimetres of the touch, then unload as the hand rises.
    const arm = body.arms[a.side > 0 ? 1 : 0]
    const axis = V(0, 0, side).applyQuaternion(root.quaternion.clone().invert())
    let tip = -Infinity
    for (const digit of arm.fingers) tip = Math.max(tip, axis.dot(digit[2].to))
    const press = ramp(a.left, 1.14, .98) * ramp(a.climb, .66, .98)
    // Leave a visible closing gap on a slow coast until the official touch.
    const clear = a.pad ? .0007 + .22 * a.pad.gap : .004
    inset += clamp(tip + clear - inset, -.058, .058) * press
  }
  if (a.reach) {
    const tip = body.arms[0].fingers[2][2].to.clone().applyQuaternion(root.quaternion)
    const spacing = a.approach ? a.left : 0
    const contact = a.approach ? ramp(a.left, .7, .02) : 1 - ramp(a.phase, .13, .30)
    inset = mix(inset, spacing + side * tip.z + .004, contact)
  }
  if (a.load) {
    const plant = ramp(a.phase, .78, 1) * (1 - ramp(a.push, 0, .25))
    inset = mix(inset, feet + .006, plant)
  }
  if (a.reach || a.pivot) {
    for (const arm of body.arms) {
      for (const finger of arm.fingers) {
        const tip = finger[2].to.clone().applyQuaternion(root.quaternion)
        inset = Math.max(inset, side * tip.z + .005)
      }
    }
  }
  root.position.z = side * (25 - Math.max(inset, feet + .006))
}
