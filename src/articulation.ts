import * as T from 'three'
import type { Joint } from './suit.ts'
import { floatCover } from './float-fit.ts'
import type { Bifin } from './diver.ts'
import { peelFrame, peelProgress, strapFall, strapSlack } from './strap.ts'
import { FLUID, MEMBRANE } from './eyewear.ts'
import { responseNod } from './resurface.ts'

interface Limb {
  side: number
  hi: Joint
  mid: Joint
  lo: Joint
  a: T.Vector3
  b: T.Vector3
  c: T.Vector3
  end: T.Group
  shoulder?: Joint
  fingers?: Joint[][]
  gripCurl?: readonly number[]
  cant?: number
  indexEase?: number
  span?: T.Vector3
  palm?: T.Vector3
  bind?: T.Quaternion
  hinge?: T.Vector3
  mount?: T.Group
  card?: { turn: T.Quaternion, at: T.Vector3 }
  toes?: Joint
  blade?: Bifin
  boot?: T.Group
}
import { V, group } from './ocean.ts'
import { clamp, smooth, mix, linePull } from './engine.ts'
import { ankleY, ankleZ, Monofin } from './monofin.ts'
import { surfaceStroke } from './surface-stroke.ts'
import { frogPose } from './cnf.ts'
import { finStroke } from './fin-stroke.ts'
import { blockLegs } from './block-start.ts'
import type { TagCarry } from './plate-turn.ts'
import { hold as tagHold, inHand, palmOn, pinch as tagPinch, take } from './tag-grip.ts'
const { cos, sin, PI, sqrt, atan2 } = Math,
  TAU = PI * 2
const X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1)
const q = () => new T.Quaternion()
const xyz = (x = 0, y = 0, z = 0) => q().setFromEuler(new T.Euler(x, y, z, 'YXZ'))
const around = (v, angle) => q().setFromAxisAngle(v, angle)
const align = (a, b) => q().setFromUnitVectors(a, b)
const flex = (v, base, peak) => smooth((v - base) / (peak - base))
const pulse = (t, a, b, c, d) => flex(t, a, b) * (1 - flex(t, c, d))

// Local X is across the palm toward the thumb. Y goes through the knuckles.
// The same basis builds both the hand and the watch frame.
const basis = new T.Matrix4()
const restingAxis = V(-.956, -.045, -.29).normalize()
function frame(along, across) {
  const z = V().crossVectors(across, along).normalize()
  const x = V().crossVectors(along, z)
  return q().setFromRotationMatrix(basis.makeBasis(x, along, z))
}

export function limb(body, index, arm) {
  const s = index ? 1 : -1,
    suffix = index ? 'Left' : 'Right',
    b = body.suit.bones
  const hi = b[suffix + (arm ? 'Arm' : 'UpLeg')],
    mid = b[suffix + (arm ? 'ForeArm' : 'Leg')],
    lo = b[suffix + (arm ? 'Hand' : 'Foot')]
  const end = group(body.root)
  const limb: Limb = { side: s, hi, mid, lo, a: hi.pos, b: mid.pos, c: lo.pos, end }
  if (arm) {
    limb.shoulder = b[suffix + 'Shoulder']
    limb.gripCurl = floatCover(body.kit)?.curl
    limb.fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map((digit) =>
      [1, 2, 3].map((i) => b[suffix + 'Hand' + digit + i]),
    )
    const [thumb, index, middle, ring, pinky] = limb.fingers
    limb.span = index[0].start.clone().sub(pinky[0].start).normalize()
    limb.palm = middle[0].start.clone().sub(lo.start).normalize()
    limb.bind = frame(limb.palm, limb.span).invert()
    limb.hinge = hi.unit.clone().cross(mid.unit).normalize()
    limb.mount = group(body.root)
  } else {
    limb.toes = b[suffix + 'ToeBase']
  }
  return limb
}

// A blade at the buoy gives way to the treading leg, to the small movements
// of a leg at rest and the body rocking on the water, and to the swell that
// passes along its normal. Loads on different clocks add up as phasors.
function loosen(p, fin, phase, force, sway, scull, treading, resting) {
  let a = force * sin(phase), b = force * cos(phase)
  for (const [load, clock] of [[scull, treading], [.06, resting], [.04, .89 * p.time - 3.06]]) {
    a += p.idle * load * sin(clock)
    b += p.idle * load * cos(clock)
  }
  if (p.wash) sway += 1.6 * p.idle * p.wash.dot(V(0, 0, 1).applyQuaternion(fin.quaternion))
  return [atan2(a, b), sqrt(a * a + b * b), sway]
}

// Axis through the pelvis stays level across both pockets of a monofin.
// The spine changes curvature ahead of the hips, with progressively delayed
// knee, heel and blade peaks, and independent scissoring for separate fins.
function lowerBody(body, p) {
  const { phi, mono, bare, power, turn, pose, style, entry, time, f } = p
  const kicking = p.drift && !mono && style !== 'bi'
  // Ease the blade out of its last stroke before the body rolls
  // inwards toward the tag. Let the ankles trail the bracing hand.
  const legPower = power * (mono || style === 'bi' ? 1 : 0) * p.legs *
    (p.finnedDepth || p.brace ? 1 - flex(p.reach, 0, .75) : 1)
  // At the deep turn, lead with the trunk, then snap the ankles through
  // the sweep. The blade bends behind the foot and recoils on reversal.
  const load = p.kick * legPower
  const snap = (mono ? 0.16 : 0.105) + 0.067 * load
  const coast = p.flow * (1 - power) * (1 - entry) * (1 - turn)
  const tuck = turn * 0.82 + (p.duck ? 0 : entry * 0.94)
  const floating = pose * (1 - p.trim) * (1 - p.snorkel)
  const sink = floating * 0.47 * (1 - p.rest * 0.72)
  const frog = p.frog
  const recovery = !frog && (bare || kicking) ? power * pulse(f, 0.37, 0.605, 0.632, 0.82) : 0
  const sweep = !frog && (bare || kicking) ? power * pulse(f, 0.5, 0.64, 0.69, 0.83) : 0
  const rest = style === 'static' ? 1 : 0.19
  const hips = body.suit.bones.Hips
  const shod = mono || style === 'bi'
  const pocketAngle = 1.025
  body.suit.fitFeet(shod ? style : null, pocketAngle)
  const hang = Math.max(0, p.supportLoad)
  // The hips ride across the swimming axis while the upper chest stays
  // comparatively quiet. Translate both legs and the waist together.
  // Hauling on the line sends the hips back beneath a steady head.
  const center = V(0, 0, 0.119 * p.pelvis * sin(p.trunkPhase + 1.1) - .013 * p.beat * cos(2 * phi - 1.75) -
    .034 * p.haul + .015 * p.follow)
  const H = hips.start.clone().applyQuaternion(hips.q).add(center)
  hips.set(H, hips.q)
  for (let i = 0; i < 2; i++) {
    const leg = body.legs[i],
      { side: s, hi, mid, lo } = leg
    // The extension is quicker than the recovery. Both ankles stay locked
    // together in a monofin, while each bifin trails its own leg.
    // A slow return leaves time for a glide between corrections.
    // Carry the outside fin a little longer before changing legs.
    const delay = p.escortGlide ? p.escortGlide * (.34 * s * sin(.93 * time) + .24 * sin(p.paddle - .43 * s)) : 0
    const cycle = phi * (p.drift && !mono ? 2 : 1) + (mono ? 0 : i * PI) - delay
    const tread = p.drift * (1 - p.trim) + (mono ? .38 : .78) * p.balance
    const paddle = p.paddle + (mono ? 0 : i * PI)
    // A short, accelerating downbeat followed by a softer return.
    // Keep the stroke clock common to both blades. Only the local
    // load changes which way the flexible tip is catching up.
    const ph = cycle + snap * sin(cycle - .63) + .052 * sin(2 * cycle - 1.07) * legPower
    const pause = p.escortGlide ? p.escortGlide * smooth((sin(.79 * time + .33 * s) - .13) / .76) : 0
    const fin = legPower * p.unfurl * (1 - turn * .76) * (1 - entry * .58) *
      (1 - p.drift * (mono ? .23 : .31)) * (1 - .85 * pause)
    const travel = mono ? 0.354 * sin(ph - 0.59) + 0.103 +
      p.surge * (.033 * sin(ph - .42) + .022 * sin(2 * ph - 1.52)) : (.308 + .04 * load) * sin(ph - .43) + .059 + .017 * sin(2 * ph - .95)
    // As the blade loads, a practised swimmer keeps the knees closer
    // to the centre line. Share the change between the thigh and shin
    // so the feet keep their sweep and the blade keeps its pitch.
    const extend = mono ? .108 * fin * (1 - p.drift) * (1 - p.learning) *
      (.5 + .5*sin(ph + .5))**2 * (1 - (p.lane?.fold || 0)) : 0
    // The line pull travels down the body. Knees soften after the hips
    // and toes follow last, with slight independent drift on the coast.
    const trail = p.lineTrail
    const follow = 2 * phi - .23 * s
    // The pelvis leads the turn onto the next shoulder. Let the lower
    // legs follow through as the open hand reaches, then stream out.
    const carry = trail * p.flow * (1 - p.freefall)
    const driftAngle = trail * ((.024 + .029 * coast) * sin(time * 1.37 + .48 * s) + .016 * s)
    // The unloaded leg unfurls a little later as the torso rolls.
    // Both ankles are passive in free immersion.
    const trailing = .5 + .5 * s * cos(phi - 1.68)
    const kneeLag = carry ? pulse(f % .5, .175 + .043 * trailing, .298 + .064 * trailing, .368, .5) *
      carry * (.52 + .98 * trailing) : 0
    let hip =
      // Keep the blade loaded below the surface as the ribs rise.
      driftAngle - .046 * p.lengthen - .078 * p.haul + (.112 + .03 * s * p.tone) * p.follow - (.105 - .068 * p.freefall) * (frog?.trail || 0) + .05 * p.ebb * (1 + .35 * s) +
      p.coasting * (.01 + .085 * p.ebb) * sin(.94 * time - 1.1 + .22 * s) + (shod ? .05 * p.trim * p.flow : 0) +
      trail * (.032 + power * (.068 * sin(follow - 1.38) - .027 * s * sin(phi))) +
      fin * travel * (1 + load * (mono ? 0.085 : 0.053)) - .5 * extend +
      recovery * (0.59 + 0.26 * p.drift) + (frog ? frog.lift - .043 * frog.drive : 0) +
      0.056 +
      sink +
      tread * (0.067 * sin(paddle) - 0.068) +
      coast * 0.027 * sin(1.72 * time + 0.25) +
      hang * (.093 + .033 * sin(time * .93 + .55)) +
      tuck * 0.93 + p.gather * .39 + p.settle * (.088 + .021 * sin(.71 * time + .4 * s)) +
      (p.duck ? p.duck.hip * p.duck.blend : 0) +
      (mono ? 0 : rest * 0.094 * sin(time * 0.77 + i * PI))
    let knee =
      0.094 - .056 * p.lengthen + .155 * kneeLag + (.115 + s * (.035 * p.lead + .04 * p.tone)) * p.follow + trail * (.044 + .027 * cos(1.37 * time + s * .56) +
        power * (.08 * sin(follow - 2.42) + .021 * cos(phi + .45) * s)) +
      fin * (mono ? 0.274 + 0.253 * sin(ph + 0.5) +
        p.surge * (.037 * sin(ph + .11) - .042 * cos(2 * ph + .89)) : .17 + .157 * sin(ph + .43) + .026 * sin(2 * ph - 1.1)) +
      1.53 * recovery + (frog ? frog.heel : 0) - extend + .15 * p.ebb * (1 + .3 * s) +
      p.coasting * (.01 + .065 * p.ebb) * (1 + sin(.94 * time - 1.9 + .3 * s)) +
      0.71 * floating * (1 - 0.74 * p.rest) +
      0.124 * tread * sin(paddle + 0.94) +
      hang * (.194 + .06 * sin(time * .93)) +
      0.83 * turn + .56 * p.fold + p.settle * (.152 + .035 * sin(.71 * time - .8 + .5 * s)) +
      (p.duck ? 0.026 : 0.24) * entry
    // Bring the second heel through after the leading leg on entry.
    // A single pocket keeps both feet together for the entire pike.
    // The escort paddles on one side while watching the athlete. The
    // loaded thigh leads the blade, with a pause on alternate strokes.
    // Leave the towed swimmer's feet streaming behind the scooter.
    const trimKick = p.safety && !p.scooter ? (1-pose)*(1-p.watch) : 0
    const tow = p.scooter ? p.tow : 0
    const wake = .97*time+.37*sin(.74*time)+1.21*s
    if (trimKick) {
      const phase = ph + .17*sin(time*1.73)
      const brake = .5+.5*sin(phase+.75)
      const tuck = p.escortTurn * (.85 - .15 * s)
      hip += trimKick * (.088 * power * sin(phase - .24) + .031 * s + .084 + .68 * tuck)
      knee += trimKick * (.047 + .112 * power * brake + .024 * s + .93 * tuck)
    } else if (tow) {
      // A loaded scooter pulls from the hands. The legs trail in its
      // wake with small, delayed trim corrections, not a second kick.
      hip += tow*(.053+.061*sin(wake)-.017*s)
      knee += tow*(.105+.067*sin(wake-.62)+.035*s)
    }
    if (p.duck && !mono && shod) {
      const split = p.duck.blend * pulse(p.duck.time, .57, 1.03, 1.14, 1.86)
      hip += s * .159 * split
      knee += (s > 0 ? .20 : .035) * split
    }
    if (style === 'bi' && p.pivot != null) {
      // One knee leads the fold. The other leg follows onto the first kick.
      hip += s * (.078 * p.gather - .048 * p.fold)
      knee -= s * .119 * p.fold
    }
    if (p.handle) {
      // Only separate fins settle independently behind the load.
      // A monofin holds both ankles in pockets on the same blade.
      const lag = time * 1.46 + (mono ? 0 : s * .91)
      hip += p.handle.load * (.025 * sin(lag) + .049 * (1 - p.flow))
      knee += p.handle.load * (.049 + .038 * sin(lag - .74) + .09 * (1 - p.flow))
    }
    if (p.stepOff) {
      const drift = time * 2.56 + s * 1.35
      hip += p.stepOff * (.083 + .125 * sin(drift))
      knee += p.stepOff * (.16 + .128 * sin(drift - .8))
    }
    if (p.plant) {
      // Knees come up under the chest while the hand holds the line. The
      // thighs open first and the heels follow them down.
      hip += (mono ? .50 : bare ? .74 : .78) * p.plant.fold
      knee += (mono ? .20 : bare ? .35 : .85) * p.plant.fold
      // As the supporting arm crosses the lap, leave room under its cuff.
      // Open the hip and knee together to keep the shin and blade aligned.
      if (mono || (style === 'bi' && s < 0)) {
        const room = (mono ? .035 : .16) * pulse(p.plant.age, .48, .72, 1.06, 1.32)
        hip -= room
        knee -= room
      }
    }
    if (p.reverse) {
      // The hips fold first. Long blades trail the heels through the
      // arc. Start opening the hip while the heel is still coming in.
      hip += .47 * p.reverse.curl + .12 * p.reverse.heels - .34 * turn * p.reverse.rotation
      knee += (bare ? .37 : .87) * p.reverse.heels
      // The feet keep moving after the thighs have opened. Let the
      // blades separate when the feet are in independent pockets.
      if (!bare) {
        const split = mono ? 0 : s * (shod ? .135 : .08)
        const lag = p.reverse.trail * (1 - fin)
        hip += split * p.reverse.curl - (.054 + split) * lag
        knee -= split * p.reverse.heels
        knee += .078 * lag
      }
    }
    // Less experienced swimmers drive more of a fin stroke from the knees.
    // As the wave moves to the hips the two fin tips trace a narrower path.
    // Let the ankles trail the chest as the hands load. The thighs
    // ease back toward the line before the heels fold for the kick.
    if (frog && !p.pool && p.armStroke) {
      const carry = p.armStroke * pulse(f, .089, .253, .274, .452)
      hip += .079 * carry
      knee += .067 * carry
    }
    if (p.learning) {
      const trim = p.learning * (1 - fin)
      if (shod) {
        const pedal = p.learning * fin * (.5 + .5 * sin(ph + .75))
        knee += (mono ? .245 : .32) * pedal + (.105 + .105 * p.rideBlend) * trim
        hip += .12 * pedal + .035 * trim
      } else if (bare) {
        const heels = p.learning * (1 - (frog?.heel ?? recovery))
        knee += .17 * heels
        hip += .044 * heels
      } else {
        // The free leg trails a little lower until the line pull or
        // assisted ride settles. Keep the ankle cuff on its normal side.
        const settle = .5 + .5 * sin(time * 1.9 + s)
        knee += trim * (.115 + .093 * settle)
        hip += trim * (.038 + .05 * settle)
      }
    }
    // Ease into a straight leg without snapping or hyperextending the knee.
    if (trail) knee = .025 + .016 * Math.log1p(Math.exp((knee - .025) / .016))
    const a = p.lane
    const start = a?.jump
    const jump = start?.leave ? blockLegs(start, hi.length * cos(.055), mid.length * .999,
      body.kit.finVariant ?? body.kit.finModel) : null
    if (jump) {
      hip = mix(hip, jump.hip, start.leave)
      knee = mix(knee, jump.knee, start.leave)
    } else if (a) {
      // The knees lead the pivot. Bring the heels up behind the pelvis,
      // then extend against the wall before the blade trails the ankles.
      const fold = a.fold * (1 - a.load)
      hip = mix(mix(hip, 1.51, fold), 1.08, a.load)
      knee = mix(mix(knee, 2.25, fold), 2.11, a.load)
      if (a.start) {
        hip += .4 * a.first * (1 - a.load)
        knee += .55 * a.first * (1 - a.load)
      }
    }
    if (shod) hip += p.finTuck
    // Keep both carbon rails outside the centre plane, even when the
    // tips overtake the ankles and pass each other on the return sweep.
    const bifins = style === 'bi'
    const spread =
      (mono ? -0.055 : bifins ? 0.017 : -0.015 + .012 * trail * sin(follow - 1.14) * power) +
      sweep * 0.39 + (frog ? frog.knee - .022 : 0) + (mono ? 0 : 0.062 * pose + 0.028 * turn)
    const hipPos = hi.start.clone().applyQuaternion(hips.q).add(center)
    const width = spread + (mono ? 0 : p.learning * (bare ? .061 : .042 + .048 * p.rideBlend)) +
      trimKick * (.026 + .012 * sin(ph - .49)) + tow * (.048 + .024 * sin(time * 1.27 + .86 * s))
    const d = V(s * sin(width), -cos(hip) * cos(width), sin(hip) * cos(width))
    // Pass both feet to one side of the slab or sled cable. Keep the
    // paired boots the same distance apart across the whole sweep.
    if (p.sledEntry) d.addScaledVector(X, (mono ? .29 : .18) * p.sledEntry).normalize()
    // The pull is on one side of the body, so the free end swings to the
    // other. The shins arrive after the thighs.
    const sway = p.lead * (.047 * p.follow - .021 * p.haul)
    if (trail) d.applyAxisAngle(Z, sway).applyAxisAngle(Y, p.hipRoll)
    const thigh = align(hi.unit, d)
    hi.set(hipPos, thigh)
    const drift = mono
      ? (s * 0.067 + .27 * (p.sledEntry || 0) - hi.to.x) / mid.length
      : s * ((bifins ? 0.024 : -0.046) + .014 * trail * sin(follow - 2.36) * power + 0.03 * pose + 0.27 * sweep +
        (frog ? frog.sweep - .025 * frog.close : 0))
    const c = sqrt(1 - drift * drift)
    const shin = V(drift, -cos(hip - knee) * c, sin(hip - knee) * c)
    if (p.sledEntry && !mono) shin.addScaledVector(X, .18 * p.sledEntry).normalize()
    if (trail) shin.applyAxisAngle(Z, 1.6 * sway).applyAxisAngle(Y, p.hipRoll)
    mid.set(hi.to, align(mid.unit, shin))
    // Water lengthens a relaxed ankle on the downbeat. On the way back the
    // calf holds the foot, so the blade bends instead of the heel hinging.
    const press = sin(ph - (mono ? 1.97 : 2.15))
    const ankleSwing = mono ? press - .2 * p.shaped * press * press : press
    // The boot axis and the foot axis differ by the pocket rake.
    let pitch =
      trail * (.102 * power * sin(follow - 3.28) + .042 * sin(time * 1.69 + s)) - (hip - knee) - .08 * kneeLag -
      0.056 + .5 * extend -
      fin * (mono ? .226 : .093) * (1 + load * .14) * ankleSwing +
      hang * .038 * sin(time * .93 - .78) - .074 * (frog?.trail || 0) +
      coast * (0.024 * sin(1.72 * time - 0.84) + 0.012 * sin(time * 3.26))
    if (p.reverse && shod) pitch -= .115 * p.reverse.trail * (1 - fin)
    if (tow) pitch += tow*(.045*sin(time*.97+1.21*s-1.34) + .023*s)
    // Let the blades follow the hips while the chest turns toward
    // the athlete. The outer ankle responds slightly later.
    const feather = tow * (.17 + .056 * sin(.83 * time - 1.27 - .55 * s))
    if (jump) pitch = mix(pitch, jump.pitch, start.leave)
    else if (a && !a.static && !start) pitch = mix(pitch, bare ? .99 : 1.54,
      flex(a.phase, a.start ? .2 : .54, .83) * (1 - flex(a.push, .12, .65)))
    const yaw = mono || bifins ? s * trimKick * (.071 + .038 * sin(ph - 1.3)) : s * (0.03 + 0.95 * sweep + .92 * (frog?.toe || 0))
    const ankle = xyz(
      // The pocket turns with the foot. Only an unshod foot can flex
      // independently of that angle while treading or loading the wall.
      pitch + pocketAngle - (shod ? 0 : 0.84 * recovery + 1.08 * (frog?.flex || 0) +
        0.58 * floating * (1 - p.rest) + .75 * (a?.load || 0)),
      yaw + p.hipRoll + feather,
      s * (mono ? 0 : 0.21 * sweep + .27 * (frog?.toe || 0)),
    )
    if (frog) {
      // When the heels are tucked the shins are nearly horizontal.
      // Turning about the body axis there leaves both feet pointing
      // down. Roll around each shin instead, loading the inside edges
      // before the knees extend, then lengthen through the toes.
      const swim = (1 - pose) * (1 - entry) * (1 - (a?.load || 0)) * (1 - (a?.fold || 0))
      const out = s * (p.pool ? .83 : 1.05) * frog.toe
      const across = V(0, sin(hip - knee), cos(hip - knee)).cross(shin).normalize()
      const aligned = frame(shin.clone().negate(), across)
      // The model's toes already make a 7.7° angle with the shin at
      // full extension. Add 83° of flex while the inside edge is loaded.
      aligned.multiply(around(Y, out)).multiply(around(X, 1.15 - 1.45 * frog.flex))
      ankle.slerp(aligned, swim)
      // Carry some of the outward rotation through the lower leg so
      // the ankle doesn't twist abruptly at the wetsuit cuff.
      mid.q.premultiply(around(shin, -.46 * out * swim))
    }
    if (p.stoneRide?.plant) {
      const { plant, base } = p.stoneRide
      // The knees track forward and slightly out as the feet find the
      // rounded slab, either side of its eye. Keep both bone lengths fixed.
      const step = flex(plant, s > 0 ? .08 : 0, s > 0 ? 1 : .9)
      const reach = base.clone().add(V(s * .084, .119 + .153 * sin(PI * step), -.136 + s * .014)).sub(hipPos)
      const length = clamp(reach.length(), .15, hi.length + mid.length - .002)
      reach.normalize()
      const along = (hi.length ** 2 - mid.length ** 2 + length ** 2) / (2 * length)
      const forward = V(s * .16, 0, 1).projectOnPlane(reach).normalize()
      const upper = reach.clone().multiplyScalar(along)
        .addScaledVector(forward, sqrt(Math.max(0, hi.length ** 2 - along ** 2)))
      const lower = reach.multiplyScalar(length).sub(upper)
      hi.set(hipPos, thigh.slerp(align(hi.unit, upper.normalize()), step))
      mid.set(hi.to, mid.q.clone().slerp(align(mid.unit, lower.normalize()), step))
      ankle.slerp(xyz(-.036, s * .083), flex(step, 0, .56))
    }
    lo.set(mid.to, ankle)
    leg.toes.child(lo)
    leg.end.position.copy(lo.pos)
    leg.end.rotation.set(pitch, yaw, PI, 'YXZ')
    leg.end.visible = !mono
    const show = style === 'bi'
    leg.blade.object.visible = show
    leg.boot.visible = show
    for (const edge of leg.blade.stripes) edge.visible = show
    // The tip keeps bending briefly after the leg unloads, then follows
    // the passing water. Compute from pose only so scrubbing stays exact.
    if (show) {
      let phase = ph - 2.3 - load * .075,
        force = fin * p.blade * (1 + .56 * (1 - power) + load * .11 + .27 * p.escortGlide)
      if (p.safety) {
        // Treading at the float and trailing behind the scooter move the
        // feet on clocks of their own. Each loads the blade with the same
        // delay, and the loads add up as the diver changes from one to the
        // next.
        const scull = .46 * tread * (1 - power), trail = .16 * tow
        const a = force * sin(phase) + scull * sin(paddle - 2.3) + trail * sin(wake),
          b = force * cos(phase) + scull * cos(paddle - 2.3) + trail * cos(wake)
        phase = atan2(a, b)
        force = sqrt(a * a + b * b)
      }
      let sway = turn + coast * 0.085 * sin(1.72 * time - 1.83 + s * 0.31)
      if (p.idle) [phase, force, sway] = loosen(p, leg.end, phase, force, sway,
        .46 * tread * (1 - power), paddle - 2.3, .77 * time + i * PI - .93)
      leg.blade.flex(phase, force, sway)
    }
    leg.pitch = pitch
  }
  body.monoRoot.visible = mono
  if (mono) {
    if (!body.mono) {
      body.mono = new Monofin(body.monoRoot, body.sea, body.kit)
      body.mono.root.position.set(0, -ankleY, -ankleZ)
    }
    body.monoRoot.position.copy(body.legs[0].c).lerp(body.legs[1].c, 0.5)
    body.monoRoot.rotation.set(body.legs[0].pitch, 0, PI)
    if (p.sledEntry) {
      // The ankles bank as they pass the bridle. Carry both pockets
      // around that same axis so neither heel slips out of the blade.
      const tilt = align(X, V().subVectors(body.legs[1].c, body.legs[0].c).normalize())
      body.monoRoot.quaternion.premultiply(tilt)
      for (const { lo, toes } of body.legs) {
        lo.set(lo.pos, lo.q.premultiply(tilt))
        toes.child(lo)
      }
    }
    // Water resists the trailing edge before the heels leave the surface.
    const drag = p.duck ? (p.duck.flex * .84 + .91 * pulse(p.duck.time, .24, .58, .86, 1.23)) * p.duck.blend : 0
    let phase = phi + snap * sin(phi - .63) + .052 * sin(2 * phi - 1.07) * legPower - 2.06 - load * .093,
      force = legPower * (1 + 0.6 * (1 - power) + load * 0.145) * (1 - turn * 0.73) * p.bladeLoad * p.unfurl * p.blade,
      sway = turn + .42 * p.gather - .63 * p.fold + coast * .106 * sin(1.72 * time - 1.83) - drag
    if (p.idle) [phase, force, sway] = loosen(p, body.monoRoot, phase, force, sway,
      .4 * (p.drift * (1 - p.trim) + .38 * p.balance) * (1 - power), p.paddle - 2.11, .77 * time - .69)
    if (p.lane?.jump) {
      const { fly } = p.lane.jump
      sway -= 1.26 * pulse(fly, 0, .16, .21, .48) - .32 * pulse(fly, .35, .49, .53, .82)
    }
    body.mono.flex(phase, force, sway, !!p.idle)
  }
}

function upperBody(body, p) {
  const { mono, phi, power, turn, pose, entry, time, eq, reach, pool, pull, bare, f, signal } = p
  const { Hips, Spine, Spine1, Spine2, Neck, Head } = body.suit.bones
  const wave = p.wave
  // Transfer the reach from one shoulder to the other before the next
  // catch. Keep the lead side long while the pelvis finishes its roll.
  // The legs park at contact. Settle the hips and shoulder roll with
  // them before the kick clock resets for the first ascent stroke.
  const flutter = Number(p.style === 'bi') * (1 - p.rideBlend) * power * (1 - turn) * (1 - pose) *
    (1 - entry) * (p.finnedDepth ? 1 - reach : 1)
  // In depth bifins the hip travels forward with its own thigh and the
  // shoulders answer the other way. The twist runs through the whole spine.
  const { beat } = p
  const swivel = beat * .118 * sin(phi + .22)
  const rock = pull ? p.shoulderRoll : .073 * sin(phi - .57) * (flutter - beat) - .058 * beat * sin(phi - .35)
  const draw = p.lineTrail * linePull(f) * power
  // The breastbone leads the catch. As the hands press back the
  // rib cage settles first and the bend travels toward the waist.
  const sweep = p.frog && !pool ? p.armStroke : 0
  const press = sweep && sweep * pulse(f, .018, .145, .158, .313)
  const finish = sweep && sweep * pulse(f, .155, .288, .308, .48)
  const drive = sweep && sweep * pulse(f, .052, .191, .206, .398)
  const arch = .082 * draw - .046 * p.lengthen + .098 * p.haul - .05 * p.follow + (p.frog ? (.108 + .063 * p.frog.span) * p.frog.pull -
    .13 * p.frog.lift + .074 * p.frog.release :
    bare ? 0.084 * sin(TAU * f) * power : 0) + (p.duck ? 0.59 : 0.47) * entry +
    0.24 * turn + .16 * p.gather + .285 * (p.reverse?.curl || 0) + .255 * (p.lane?.fold || 0)
  // These are absolute bone orientations, not additive local rotations.
  // A travelling curvature leads the pelvis by progressively larger angles.
  const pitch = (lag, gain, amplitude = gain) => arch - wave * amplitude * sin(p.trunkPhase + lag) - 0.043 * pose +
    p.coasting * .02 * sin(.94 * time + .5) * (1 - 2 * gain) + press * (.183 - .461 * gain) + finish * (gain * .33 - .172) + drive * (.057 + gain * .13)
  // Let the rib cage follow a glance toward the safety diver. The
  // shoulder stays mobile while the far hand supports the torso.
  const support = p.gripFrame ? smooth((pose - 0.68) / 0.32) * (1 - p.drift) * (1 - p.rest) * (1 - p.snorkel) : 0
  const orient = support * (.19 * p.glance - .19 + .044 * sin(time * 1.27))
  // Let the shoulder follow the scull. The chest rotates after the
  // palm changes direction and the neck compensates to hold a sightline.
  const rockBack = p.balance * (.053 * sin(p.paddle - .65) + .036 * sin(time * .84))
  // The swimmer rocks across the leading hip while sculling.
  // The head still follows the athlete independently of the shoulders.
  const scullRoll = p.escortGlide ? p.escortGlide * sin(p.paddle - 1.1) : 0
  const lean = .037 * p.heave - .028 * p.balance * cos(p.paddle) +
    (p.escortGlide ? p.escortGlide * (.139 * sin(p.paddle - .85) + .068 * sin(phi - 1.04)) : 0)
  const escortRoll = p.scooter ? p.tow * (.13*sin(time*.83-.6) + .048*cos(time*.55)) :
    p.safety ? (1 - pose) * (.062 + .078 * sin(phi - .62) + .096 * sin(p.paddle - .81)) + .185 * scullRoll : 0
  const yaw =
    rock + rockBack + escortRoll + .043 * (press - finish) + 0.016 * sin(time * 0.67) + orient - .18 * p.gather + 0.094 * p.drift * power * sin(phi - 0.76) -
    .145 * p.bank + (p.lane?.shoulderTurn || 0) - p.coil
  const curl = p.frog ? .17 * p.frog.lift - .085 * p.frog.trail - .074 * p.frog.span * p.frog.pull : 0
  const skim = p.trim * p.flow * (1 - p.snorkel)
  // Carry the lift past the waist after the shoulders have started
  // their return. Keep the snorkel and stationary tread independent.
  const trail = skim * cos(phi - .83)
  Hips.q.copy(xyz(
    .094 * trail - p.pelvis * (.267 * sin(p.trunkPhase + .22) + .04 * p.surge) +
      entry * .18 - .19 * p.gather + curl + p.coasting * (.01 + .035 * p.ebb) * sin(.94 * time - .3) - .063 * draw - .10 * p.haul + .094 * p.follow - .036 * p.settle -
      .074 * beat * cos(2 * phi - 1.26),
    pull ? p.hipRoll : -.05 * (flutter - beat) * sin(phi - .08) + swivel - .031 * (press - finish),
    .046 * beat * sin(phi - .3) + .21 * p.stretch,
  ))
  lowerBody(body, p)
  // During a surface pull the breastbone rises first. Dip the face
  // into the reach and allow the pelvis to respond a beat later.
  const rise = cos(phi + .41)
  const lift = p.trim * (.3 - .061 * p.flow * cos(phi + .16)) + skim * (.074 - .108 * rise)
  // The abdominal tuck and opposing upper-back movement keep the
  // shoulder over the tag. No air is added to the simulated lungs.
  const tuck = p.contraction
  // Share the monofin wave between the lumbar and thoracic joints.
  // Keep the shorter no-fins press independent of the travelling wave.
  // The waist gives a beat after each kick tilts the pelvis. It takes up
  // the travel of the hips, so the neck and hands stay on the line.
  const ripple = (lag, gain) => beat * gain * cos(2 * phi - lag)
  // Round the back over the knees while the hands take the lip.
  const crouch = p.lane?.jump?.crouch || 0
  Spine.child(Hips, xyz(pitch(.73, .423, .409) * .78 - lift * .29 + .053 * trail - .065 * tuck +
    ripple(1.5, .098) - .13 * p.haul - .19 * crouch, yaw * .25 + .52 * swivel, .017 * beat * sin(phi - .5) + .09 * p.stretch))
  Spine1.child(Spine, xyz(pitch(1.19, .303, .288) - lift * .65 + .048 * tuck + .028 * p.settle +
    ripple(1.75, .104) - .072 * crouch, yaw * .7 + .16 * swivel, -.008 * beat * sin(phi - .7) - .25 * p.stretch))
  Spine2.child(
    Spine1,
    xyz(
      pitch(1.48, .098, .128) - lift + .026 * tuck + (p.finish?.lean ?? 0) + .062 * p.settle + .166 * crouch,
      yaw,
      -lean - .22 * p.shoulderRoll - .03 * p.stretch - support * (0.048 - 0.104 * p.breath) -
        .071 * p.supportLoad,
    ),
  )
  // Look along the next reach after the catch, while the lower
  // body is still finishing its rotation.
  const sight = -.29 * p.shoulderRoll * (1 - eq)
  // Look ahead to find the plate, then follow the tag into reach.
  // A forward-facing light follows this glance over the forehead.
  // Hold that sightline while the hips drift over the hand at the plate.
  const hang = p.checkTag * (p.plant?.hang || 0)
  const tagPitch = p.checkTag * mix(-.44, mono || p.style === 'bi' ? -.31 : -.21, reach * reach) +
    (mono || p.style === 'bi' ? .75 : 1) * hang - .09 * power * p.checkTag
  const look = sight - 0.053 + 0.16 * eq + 0.095 * reach + 0.107 * signal + p.glance + 0.3 * p.bank +
    .24 * (p.lane?.reach || 0) - .17 * (p.lane?.fold || 0) - .59 * p.lineSight +
    (mono ? .4 : p.style === 'bi' ? .5 : 0) * hang + (mono ? .34 * p.checkTag * (p.plant?.out || 0) : 0)
  const nod = responseNod(p.voice) + .131 * pulse(p.acknowledge, .59, .87, .89, 1.27)
  const chin =
    nod + (p.finish?.nod ?? 0) + .351 * skim * cos(phi - .064) -
    1.178 * p.trim * (1 - p.snorkel) + .073 * p.snorkel + p.tuckHead +
    .27 * p.watch + .025 * p.balance * cos(p.paddle - .7) +
    0.061 +
    0.29 * entry +
    0.27 * turn + .15 * p.gather -
    .11 * (p.fold - p.gather) +
    0.086 * power -
    0.064 * pose -
    0.135 * reach + tagPitch -
    0.13 * p.breath * (1 - p.snorkel) -
    0.072 * p.rest + .085 * p.settle
  Neck.child(Spine2, xyz(pitch(2.8, 0.083) * 0.59 + chin * 0.63, yaw - .32 * rockBack - .45 * p.shoulderRoll + look * 0.5, -0.17 * p.bank * p.trim))
  Head.child(
    Neck,
    xyz(
      chin + 0.055 * wave * sin(phi + 3.31) - .075 * p.lineSight + .038 * (press - finish),
      yaw - .135 * scullRoll - .77 * rockBack - .72 * p.shoulderRoll + look + .116 * support + .05 * sin(time * .76),
      0.038 * sin(time * 0.51) - 0.079 * eq - 0.29 * p.bank * p.trim,
    ),
  )
  if (p.focus && p.finish) {
    // Share the turn with the eyes, without taking the nod out of the
    // spoken reply. Ease into it with the first breath.
    const to = p.focus.clone().sub(Head.pos).applyQuaternion(Head.q.clone().invert())
    const yaw = clamp(.65 * atan2(to.x, to.z), -.4, .4)
    Head.set(Head.pos, Head.q.multiply(around(Y, yaw * p.attention)))
  } else if (p.focus) {
    // Both shoulders and the neck have already turned. Follow the
    // athlete with the remaining comfortable range of head movement.
    const axis = Z.clone().applyQuaternion(Head.q)
    const toMask = p.focus.clone().sub(Head.pos).normalize()
    const angle = axis.angleTo(toMask)
    const follow = q().slerp(align(axis, toMask), p.attention * Math.min(.57, .34 / (angle + .001)))
    Head.set(Head.pos, follow.multiply(Head.q))
  }
  body.head.position.copy(Head.pos)
  body.head.quaternion.copy(Head.q)
  // Follow the suit at the iliac crest. A spine-only mount swings through
  // the lower back when the hips lead the monofin stroke.
  Hips.point(body.beltAt, body.waist.position).lerp(Spine.point(body.beltAt), .14)
  body.waist.quaternion.slerpQuaternions(Hips.q, Spine.q, .14)
  // The rubber gives a little when the thighs fold and the ribs turn.
  const stretch = 1 + .016 * (p.plant?.fold || 0)
  body.waist.scale.set(stretch, 1, stretch)
  body.neck.position.copy(Neck.pos)
  // The yoke rests on the shoulders. Turning the head must not lift
  // the weighted segments off the swimmer's back.
  body.neck.quaternion.copy(Spine2.q)
  body.suit.uniforms.inhale.value = (p.chest ?? (0.01 * Math.sin(time * 1.6) + p.breath)) - .36 * tuck
  body.suit.uniforms.mouth.value = p.mouth
  body.suit.uniforms.rounded.value = p.rounded
  body.suit.uniforms.relief.value = p.finish?.release ?? smooth((p.voice - 0.62) / 0.44)
  body.suit.uniforms.expression.value.set(p.finish?.blink ?? 0, p.finish?.eyes ?? 0,
    p.finish?.strain ?? 0, p.finish?.drainage ?? 0)
  body.suit.uniforms.focus.value.set(p.finish?.eyeDrop ?? 0, p.finish?.squint ?? 0, 0)
}

// How much of the no-fins arm stroke one arm still swims. On approach the near
// arm only reaches ahead for the tube. Completing another insweep would hook
// the waist line, and a palm that keeps sculling would cut into the float.
const pulling = (p, s: number) => p.armStroke * (s < 0 ? 1 - flex(p.arrival, .065, .425) : 1)

// Split the breaststroke into outsweep, pull, folded recovery and a long
// extension. Defining a continuous wrist path before IK keeps length fixed.
function stroke(arm, p) {
  const { side: s } = arm
  const {
    power,
    pool,
    pose,
    style,
    bare,
    pull,
    mono,
    rideBlend: ride,
    eq,
    turn,
    reach,
    signal,
    remove,
    entry,
    time,
    f,
    up,
  } = p
  const resting = V(s * 0.216, -0.043, 0.128)
  // Offset each wrist by half the thickness of the stacked palms.
  // The thumbs meet first as the hands close over the crown.
  const stack = p.frog ? .033 : mono || style === 'bi' ? .026 : .023
  const high = V(s * 0.021, 1.14, 0.103 + s * stack)
  // Let the streamline follow the sideways glance. This keeps the
  // forearms either side of the hood when the bifin diver sights the line.
  // Speed holds a no-fins swimmer long. Squeeze the elbows in behind the
  // reach, then let them soften as the glide dies away.
  if (p.frog) high.y += .036 * (1 - p.learning) - .062 * p.ebb
  if (style === 'bi') high.x -= .058 * p.lineSight + .012 * p.checkTag
  const hand = resting.clone()
  let stretch = pool || mono || style === 'bi' || s < 0 ? 1 : 0,
    grip = 0,
    quit = 0,
    spent = 0,
    freed = 0,
    lowDraw = 0,
    palmUp = 0,
    open = 0,
    sweep = 0
  if (style === 'static') {
    const shift = p.learning * sin(1.66 * time + .67 * s)
    // Float quietly between checks. One wrist lifts to acknowledge
    // the judge and the fingers open a little behind the wrist.
    const answer = s < 0 ? pulse(p.response, 0, .3, .42, .91) : 0
    hand.set(s * (.40 + .025 * sin(time * .6 + .4 * s) - .06 * p.learning + .10 * answer),
      .665 + .035 * sin(time * .45 + .7 * s) + .049 * shift + .16 * answer,
      .425 + .06 * shift + .019 * sin(time * .92 - s) - .02 * p.contraction - .26 * answer)
    stretch = .47
    open = .55 - .43 * answer
  } else if (pull) {
    const pullPhase = (f + (s > 0 ? 0.5 : 0)) % 1
    const draw = flex(pullPhase, .012, .317)
    // Start folding the trailing elbow before the other hand loads
    // the line. The open palm comes past the ribs during the draw
    // and finishes extending into the glide.
    const forward = flex(pullPhase, .445, .886)
    const extension = 1 - draw + forward
    const recovery = sin(PI * forward)
    // A held Pull must not close an empty fist once the body has
    // moved away from the line to meet the buoy.
    const onLine = 1 - flex(p.arrival, .08, .68)
    const working = Math.max(p.lineTrail, smooth((power - .08) / .83) * onLine)
    // Keep the current grip through an early reversal. The event changes
    // direction before the hand and shoulders have rotated with it.
    const ascending = p.rope ? p.rope.axis.y > 0 : up
    const closingTurn = p.reverse && ascending ? p.firstPull * p.reverse.trail : 0
    // The hand is already level with its station when the reach ends.
    // Close early, then follow the line down to the ribs or the hip.
    const { carry } = p
    const close = pulse(pullPhase, 0, ascending ? .096 - .042 * closingTurn : .090, .214 + carry, .375 + carry)
    const travel = p.rope ? p.rope.axis.y * p.rope.offset + p.rope.point.y : 0.55
    // Let go part way through a pull and the hand leaves the line in order.
    // The palm stays until the fingers are off. A catch loads through the
    // same low power, so this only counts once the hand is on the line.
    const easing = p.lineTrail * (1 - (1 - p.easing) * (1 - flex(pullPhase, .07, .13)))
    const slack = flex(1 - power, .1, 1) * (1 - flex(pullPhase, .44, .5))
    quit = Math.max(easing * slack, p.leaveLine)
    // As the last pull unloads, ease the fingers off before the
    // shoulder moves out toward the buoy.
    const loading = p.lineTrail * (1 - flex(pullPhase, .19, .23))
    // Buoyancy can carry the rising swimmer past the hand in a few
    // frames. Start to open at the same point but follow the grip
    // farther down the ribs until the arm starts its recovery.
    lowDraw = ascending ? 1 - flex(pullPhase, .15, .34) : 0
    const follow = .18 * lowDraw
    grip = close * smooth((travel + .12 + .015 * loading + follow) / (.256 + follow)) * (1 - flex(p.arrival, .116, .362)) *
      mix(smooth((power - 0.19) / 0.5), 1 - flex(slack, .35, 1), easing)
    // The first pull off the plate brings the shoulder level with the hand
    // early in the stroke. Ease the fingers open as the arm runs out of line.
    // The thumb and the palm hold on while the pull still loads them.
    spent = p.lineTrail * (1 - flex(travel, 0, .3))
    freed = p.lineTrail * (1 - flex(travel + .05 * loading, 0, .2))
    // A slow pull ends with the hand still well ahead of the chest. Lift the
    // palm there too, so the fingertips clear the line on the way back.
    palmUp = freed + p.lineTrail * flex(travel, .36, .5) * flex(pullPhase, .2 + carry, .3 + carry)
    // Open the fingers on release before the forearm comes in.
    const peel = pulse(pullPhase, .221 + carry, .31 + carry, .388 + .5 * carry, .49) * working
    open = (.3 * extension + .43 * peel) * (1 - grip) * p.lineTrail
    // Fold the recovering elbow and feather the palm past the working
    // hand. Let one arm lengthen toward the next catch during the glide.
    hand.copy(s < 0 ? high : resting)
    hand.lerp(V(s * (.076 + .142 * (1 - extension) + .111 * recovery),
      -.097 + 1.26 * extension, .073 + .157 * extension + .143 * recovery), working)
    // The fingertips are still ahead of the forearm when the other
    // hand lets go. Pass inside the line before reaching out to catch.
    hand.z -= .063 * pulse(pullPhase, .672, .753, .766, .855) * p.lineTrail
    hand.z += .12 * sin(PI * working)
    hand.x += s * .038 * peel * p.lineTrail
    hand.z += .042 * peel * p.lineTrail
    // The elbow draws first. After the fingers peel off, the palm still
    // has to pass the ribs before it streams back along the thigh. Give
    // the forearm its own follow-through, independent of shoulder lift.
    const finish = pulse(pullPhase, .213 + carry, .281 + carry, .291 + carry, .47) * p.lineTrail
    hand.y += .157 * finish
    hand.z += .081 * finish
    stretch = mix(s < 0 ? 1 : 0, extension, working)
  } else if (bare) {
    const pullAngle = p.frog?.outsweep ?? PI * flex(f, 0.034, 0.357)
    const recover = p.frog?.recover ?? flex(f, 0.414, 0.752)
    const arc = sin(PI * recover)
    const path = V(
      s * (0.064 + 0.144 * 0.5 * (1 - cos(pullAngle)) + 0.514 * sin(pullAngle)),
      0.522 + 0.624 * cos(pullAngle),
      0.129 + 0.157 * sin(pullAngle),
    )
    if (p.frog) {
      // Catch wide, then bend the elbows and sweep the forearms
      // underneath the ribs. The hands finish close to the outer hip.
      const { span, insweep, novice } = p.frog
      path.x -= s * ((.064 - (span < 0 ? .045 : .078) * span + .05 * novice) * sin(pullAngle) + .21 * insweep)
      path.y -= (.02 + .035 * Math.max(0, span)) * insweep - .085 * novice * p.frog.arc
      path.z += .1 * insweep - .022 * flex(f, .27, .34)
    }
    path.lerp(high, Math.max(1 - (p.frog ? flex(f, .017, .086) : flex(f, 0.034, 0.106)), recover))
    // Slide the hands up the midline, close to the ribs and the chin.
    path.z += (p.frog ? .2 + .04 * p.frog.novice : .23) * arc
    // Keep a palm-width lane between the recovering hands. Closing
    // early crosses both wrists while the elbows are still flared.
    path.x += s * (p.frog ? .03 + .055 * p.frog.novice : -.064) * arc
    // Stack one hand over the other before the thumbs cross. Let the
    // palms settle together when both elbows have finished extending.
    if (p.frog) {
      path.x += s * .02 * p.frog.slide
      // The right hand stacks closest to the face. As the stroke
      // narrows with practice, carry that thumb around the temple.
      if (s < 0) {
        const room = .022 * (1 - p.learning) * p.frog.slide
        path.x -= room
        path.z += room
      }
      // Separate the stacked hands in depth before turning the palms
      // out. Leave a small gap in streamline, even at full extension.
      const gap = .022 * pulse(f, .522, .584, .645, .723) -
        .004 * p.frog.streamline + .02 * pulse(f, .006, .033, .06, .115)
      path.z += s * gap - .034 * p.frog.foldElbows
    }
    // Recover around the slack loop hanging from the waist harness.
    if (p.frog) {
      const clear = pulse(f, .24, .355, .54, .735) * p.harnessClearance
      const loop = pulse(f, .097, .175, .205, .35) * p.stopperClearance
      const hip = pulse(f, .385, .433, .468, .55) * (1 - p.harnessClearance)
      path.x += s * (.14 * Math.max(clear, loop) + .064 * hip)
      path.z -= Math.max(.09 * clear, .142 * loop) + .034 * hip
    }
    // The lead angles across the right hip as the no-fins swimmer
    // moves out to the float. Recover the wrist outside that span.
    if (s < 0 && p.arrival) {
      const clear = pulse(f, .145, .223, .54, .69) * smooth(p.arrival / .42)
      path.x -= 0.218 * clear
      path.z -= 0.21 * clear
    }
    const effort = p.frog ? pulling(p, s) : power
    hand.copy(high).lerp(path, effort)
    stretch = 1 - effort * (1 - recover) * (0.5 - 0.5 * cos(pullAngle))
    // Keep a re-started stroke in front of the shoulders.
    hand.z += 0.38 * sin(effort * PI) * (1 - recover) * (0.5 - 0.5 * cos(pullAngle))
    sweep = sin(pullAngle) * effort
    open = 0.31 * effort * arc
  } else hand.lerp(high, stretch)
  // Hands converge progressively in a streamlined glide. Leave the
  // line grip, mask, and wall contacts to their dedicated constraints.
  if (p.learning && (bare || mono || style === 'bi')) {
    hand.x += s * .092 * p.learning * stretch
    hand.y -= .032 * p.learning * stretch
  }
  if (mono) {
    // The shoulders slide under the streamlined hands. Keep the
    // knuckles quiet as the rib cage starts each new undulation.
    hand.z -= .061 * p.wave * stretch * sin(p.trunkPhase - 2) * (1 - p.drift)
  }
  if (p.freefall) {
    const rest = p.freefall
    // Fold in front of the ribs on the way down. The elbows follow the
    // water once the hands arrive along the thighs.
    const fold = sin(PI * rest) * stretch
    const float = sin(1.32 * time + .53 * s)
    hand.lerp(V(s * (.233 + .014 * float), -.057 + .009 * float,
      .082 + .023 * cos(1.32 * time + .53 * s)), rest)
    hand.x += s * 0.204 * fold
    // Hauling along the line leaves it right in front of that fold.
    hand.z += 0.242 * fold * (1 - .6 * p.lineTrail)
    stretch *= 1 - rest
    grip *= 1 - rest
    open += 0.22 * rest
  }
  if (ride > 0) {
    hand.lerp(V(s * 0.18, 0.25, 0.462), ride)
    stretch *= 1 - ride
    grip = mix(grip, 1, ride)
    if (p.stepOff) {
      // Open each hand as the rope slips away, then scull toward the
      // float. Keep the wrist with the lanyard closer to the line.
      const sweep = time * 2.79 + s * .8
      hand.lerp(V(s * (.326 + .111 * sin(sweep)), .171 + .094 * cos(sweep),
        .289 + .073 * cos(sweep * 2)), p.stepOff)
      grip *= 1 - p.stepOff
      open += .53 * p.stepOff
    }
  }
  const tuck = turn * (s < 0 ? 0.74 : 1)
  // The free arm sculls past the ribs as the other hand takes
  // the rope. Its elbow opens first as the feet swing through.
  const sculling = p.reverse && s > 0 ? p.reverse.heels : 0
  hand.lerp(V(s * (.23 + .08 * sculling), .49 - (pull ? .40 : .22) * sculling, .45 - .18 * sculling), tuck)
  stretch *= 1 - 0.77 * tuck
  if (p.gather || p.fold) {
    // Sweep the empty hand past the ribs. Send it into streamline
    // before the cuffed hand, keeping the tag clear of the mask.
    const draw = s > 0 ? p.gather : p.fold
    hand.x += s * .082 * draw
    hand.y += s > 0 ? -.14 * p.gather + .18 * p.fold : -.04 * p.fold
    hand.z += .048 * draw
    open += s > 0 ? .36 * draw : 0
  }
  if (p.plant && s < 0) {
    // Carry the tag back to the hip while the body swings under the other
    // hand. It stays there until the chest is up, then passes in front of
    // the ribs. The straight way overhead goes through the shoulder joint.
    const { stow, over } = p.plant
    if ((pull || bare) && p.plant.age) {
      // The last stroke can have stopped anywhere when the plate came up.
      // Leave the tag from one known reach, whatever that hand did before.
      // It is still pinned to the tag as this takes over.
      const known = 1 - flex(p.plant.age, .85, 1.15)
      hand.lerp(V(-.18, .5, .32), known)
      stretch = mix(stretch, .3, known)
      grip *= 1 - known
    }
    const trail = flex(p.plant.age, .85, 1.25)
    hand.lerp(V(-.26 + .03 * trail, .08 - .15 * trail, -.05 + .10 * trail), stow)
    // Fins leave time for a wide arc past the face. Bare hands stay closer
    // to the chest, inside the rope that hangs in front of it.
    const wide = p.pull || p.bare ? .46 : 1
    hand.z += .27 * wide * over
    hand.x -= .11 * wide * over
    // The palm straightens after the forearm points up.
    stretch *= (1 - stow) ** 1.7
    open *= 1 - stow
    // A pull turn starts nearer the line. Lift the loose hand as it lets go
    // of the slot, so the fingers swing out above the edge of the disc.
    if (p.pull && p.braceAxis) hand.addScaledVector(p.braceAxis, -.18 * pulse(p.plant.age, .22, .36, .42, .60))
  }
  if (p.plant?.age && s > 0 && !p.pull && !p.bare) {
    // The thighs are still folded across the way to the hip. Finish the pull over
    // the lap. Then send the hand up in front of the ribs, a little ahead of the
    // one with the tag.
    const rise = smooth(clamp((p.plant.age - .84) / 1.25) ** 1.4)
    const arc = sin(PI * rise ** 1.5)
    hand.lerp(V(.15, .13, .31), 1 - rise)
    hand.z += .16 * arc
    hand.x += .06 * arc
    stretch *= rise
    open *= rise
  }
  if (p.pivot != null) {
    // Avoid swinging both arms overhead on the same frame as the
    // spine opens. The lead arm lengthens while the other still folds.
    const lead = pulse(p.pivot, .49, .86, .91, 1.37)
    const follow = pulse(p.pivot, 1.05, 1.36, 1.39, 1.78)
    hand.y += s > 0 ? .105 * lead : .09 * lead - .08 * follow
    hand.z += s > 0 ? -.175 * lead - .075 * pulse(p.pivot, .42, .85, .93, 1.32) : .064 * follow
    hand.x += s * (s > 0 ? .008 * lead : .067 * follow)
  }
  const scull = sin(time * 2.83 + (s > 0 ? 1.5 : 0))
  // The escort keeps the near palm available and trims with the other
  // arm. Lead with an open hand instead of mirroring the racer's kick.
  if (p.safety) {
    const seek = .5 + .5 * sin(p.paddle - .37)
    if (s > 0) {
      // Keep a bent elbow when following the athlete. Open the hand
      // toward the approaching shoulder as both heads rise to the float.
      const ready = (1 - pose) * (1 - p.watch)
      hand.set(.29 + .079 * scull - (.139 + .043 * scull) * ready, .21 + .07 * seek - .013 * ready,
        .44 - .06 * scull - .165 * ready)
    } else {
      // Scull with the outboard arm while keeping the inside hand
      // available. The wrist leads a shallow oval ahead of the shoulder.
      const sweep = (1-pose)*(1-p.watch)
      hand.set(-.245-.034*seek-sweep*(.103+.087*sin(p.paddle)),
        -.04+.018*scull+sweep*(.119+.078*cos(p.paddle)),
        .14+.065*seek+sweep*(.142-.059*sin(2*p.paddle+.47)))
    }
    stretch = 0
    // Brake with the outside palm while the knees collect under
    // the hips. The other hand stays open toward the athlete.
    if (p.escortTurn) {
      hand.z += (s < 0 ? .171 : .06) * p.escortTurn
      hand.y += (s < 0 ? .327 : .14) * p.escortTurn
    }
    open = .43 + .23 * seek + .22 * (1 - pose) * (1 - p.watch)
  }
  const settle = smooth((remove - 1.14) / 0.77)
  const restingHand =
    s < 0 && !pool && !p.safety
      ? V(
          // Lower the mask to the water between the ribs and the float with the
          // elbow half open. Drawn in any closer the arm folds shut and stays so.
          -0.43 + 0.11 * smooth((remove - 0.8) / 0.44) + 0.053 * settle,
          0.582 - p.breath * 0.022 - 0.121 * settle,
          0.185 + 0.171 * smooth((remove - 0.81) / 0.43) + 0.064 * settle,
        )
      : V(s * (0.372 + 0.057 * scull), 0.263 + 0.031 * sin(time * 1.72), 0.286 + 0.055 * scull)
  if (pool && s < 0 && remove > 0) {
    // Keep the goggles beside the shoulder while the other hand signals.
    // Dropping straight to a sculling pose made the wrist dive underwater.
    restingHand.lerp(V(-.31 + .025 * scull, .52 - .1 * settle,
      .38 + .022 * settle), flex(remove, .33, .83))
  }
  if (p.balance && (p.safety || s > 0)) {
    // The free hand traces a flattened figure eight. Feather the palm
    // before it reverses so the fingers do not paddle straight backwards.
    const a = p.paddle + (s < 0 ? .67 : 0)
    const open = p.safety ? 0 : 1
    const spread = .388 + .107 * sin(a) + .012 * open
    const reach = .32 - .056 * cos(2 * a - .38) - .041 * sin(a) + .034 * open
    const depth = .335 + .029 * sin(2 * a + .82) - .024 * cos(a) + .006 * open
    restingHand.lerp(V(s * spread, depth, reach), p.balance)
  }
  if (p.watch) {
    // One hand trails the suit while the other sculls below the mask.
    const sweep = s > 0
      ? V(.29 + .061 * scull, .33 + .039 * sin(time * 1.82), .53 - .056 * scull)
      : V(-.29 - .057 * scull, -.034, .147 + .06 * sin(time * 1.7))
    restingHand.lerp(sweep, p.watch)
  }
  if (p.drift) {
    // Keep the sculling target near the chest while pitching forward.
    // Once horizontal the elbow and wrist follow the stroke below.
    const idle = V(s * (0.389 + 0.093 * scull), 0.298 + 0.022 * cos(time * 2.2 + s), 0.327 - 0.041 * scull)
    idle.lerp(V(s * (.32 - .05 * s * p.bank), .79, .39), p.trim)
    // Folding from a long reach into the vertical tread takes the wrists
    // down around the chin. A straight interpolation lifts them into air.
    const fold = sin(PI * p.trim)
    idle.y -= 0.106 * fold
    idle.z += 0.076 * fold
    restingHand.lerp(idle, p.drift)
  }
  if (p.snorkel)
    restingHand.lerp(V(s * (.36 + .057 * scull), .032, .17 + .03 * sin(time * 1.7)),
      p.snorkel * (s > 0 ? 1 : p.drift) * (1 - p.trim))
  if (p.rest && s > 0)
    restingHand.lerp(V(0.41 + 0.059 * scull, 0.023, 0.075 + 0.028 * sin(time * 1.71)), p.rest)
  // Once the mask is off, the free hand floats a little lower. At the inner end
  // of its slow sway the elbow would otherwise fold.
  if (s > 0) restingHand.y -= .06 * settle
  // Break streamline with the free arm first. Sweep out into a scull
  // while the other arm reaches over the tube for support.
  // Unfold the supporting palm beside the tube before reaching over it.
  // Holding streamline here put the wrist above water ahead of the hood.
  // In FIM a trailing hand can go straight from the hip toward the
  // tube instead of racing to full extension and then folding back.
  const openArm = s > 0 ? flex(p.arrival, .26, .90) : flex(p.arrival, pull ? .19 : .625, .965)
  const catchUp = Math.max(smooth(pose), openArm)
  if (s < 0 && p.arrival) hand.x -= .25 * smooth((p.arrival - .22) / .52) * stretch
  hand.lerp(restingHand, catchUp)
  if (p.arrival) {
    const sweepOut = sin(PI * catchUp) * smooth(p.arrival / .28)
    if (s > 0) {
      hand.x += .18 * sweepOut
      hand.z += .1 * sweepOut
    } else {
      hand.x += (.086 - .157 * stretch) * sweepOut
      hand.y += .052 * sweepOut
      hand.z -= .045 * pulse(pose, .15, .38, .68, .9)
    }
  }
  stretch *= 1 - catchUp
  if (p.drift) stretch += p.trim * .32 * (1 - pulse(p.f, .07, .28, .61, .88))
  if (p.duck && p.duck.release > 0 && !bare) {
    // Hands enter ahead of the crown. One palm slips off the float
    // slightly later, then both lengthen into the vertical streamline.
    const extend = p.duck.release * (1 - p.duck.kick) * p.duck.blend
    hand.lerp(V(s * (0.044 + 0.157 * (1 - p.duck.release)), 1.115, 0.164 + s * (pull ? .016 : .024)), extend)
    if (pull && s > 0) {
      // The trailing arm sweeps around the shoulder on entry. A straight
      // path from overhead to the thigh folds the elbow back on itself.
      const sweep = sin(PI * extend)
      hand.x += .134 * sweep
      hand.z += .191 * sweep
    }
    stretch = mix(stretch, 1, extend)
  }
  if (p.lane) {
    // Reach with one hand and sweep the opposite arm back. Bring both
    // wrists past the face to form a streamline before pushing off.
    const a = p.lane
    const sweepBack = s > 0 ? a.draw : a.fold * (1 - a.reach) * (1 - flex(a.phase, .55, .96))
    const arc = sin(PI * sweepBack)
    hand.lerp(s > 0 ? V(.228, .025, .127) : V(-.245, .41, .348), sweepBack)
    hand.x += s * .29 * arc
    hand.z += .128 * arc
    stretch *= 1 - sweepBack
    if (s < 0) {
      hand.lerp(V(-.126 - .22 * a.absorb, 1.12 - a.absorb, .115), a.reach)
      stretch = mix(stretch, 1, a.reach)
    }
    if (s === a.side) stretch *= 1 - a.brace
    if (a.jump) stretch *= a.jump.arms
  }
  // Raise the bar clear of the face before letting thrust load both shoulders.
  if (p.scooter) {
    const load = p.tow
    hand.set(s * (.213 - .033 * load), .252 + .953 * load, .40 + .211 * sin(PI * load) - .18 * load)
    stretch = .62 * load
    open = 0
  }
  grip *= 1 - smooth(pose)
  open += pose * 0.39
  return { hand, stretch, grip, quit, spent, freed, lowDraw, palmUp, open, sweep }
}

// Centre of the bent index joint. Allow for the pad between the bone
// and the lip of the frame as the mask moves from the face to the hand.
const lensEdge = V(-.049, .779, .1905)
const goggleEdge = V(-.043, .767, .194)
// The membrane frame protrudes further at the temple. Leave room
// for the pad of the index finger as the hand rolls off the hood.
const membraneEdge = V(-.043, .767, .196)
const carryFrame = frame(V(.3, .954, 0).normalize(), V(-.39, 0, -.935)).invert()
function browEdge(optic: number) {
  return optic === MEMBRANE ? membraneEdge : optic ? goggleEdge : lensEdge
}
function maskContact(body) {
  return browEdge(body.kit.optic).clone().sub(body.suit.bones.Head.start)
}

// Curl over the brow and oppose the thumb against the outside, below
// the lens. This runs after the wrist solve, so both contact points
// follow the frame through the change of parent at handover.
function frameGrip(body, remove: number) {
  const weight = flex(remove, .25, .405)
  const arm: Limb = body.arms[0]
  const [thumb, index] = arm.fingers
  const basis = body.heldMask.visible ? body.heldMask.quaternion :
    body.head.quaternion.clone().multiply(body.facegear.quaternion)
  // The pane shades the fingers as they close over the frame. Work
  // in the same space as the palm throughout the change of parent.
  const { frame, maskGrip, gripNormal } = body.suit.uniforms
  const origin = body.heldMask.visible ? body.heldMask.position :
    body.facegear.position.clone().applyQuaternion(body.head.quaternion).add(body.head.position)
  const pane = V(-frame.value.x, frame.value.y, body.kit.optic ? .178 : .181)
    .sub(body.suit.bones.Head.start).applyQuaternion(basis).add(origin)
  maskGrip.value.set(pane.x, pane.y, pane.z, weight)
  gripNormal.value.set(-.31, -.06, 1).normalize().applyQuaternion(basis)
  function aim(joint: Joint, parent: Joint, direction: T.Vector3) {
    const from = joint.unit.clone().applyQuaternion(joint.q)
    const bend = q().slerp(align(from, direction.normalize()), weight)
    const rotation = bend.multiply(joint.q)
    if (parent !== arm.lo) {
      // Once the grip closes, bend in the preceding joint's frame.
      // Keep the fingertip path unchanged through the handover.
      const along = joint.unit.clone().applyQuaternion(parent.q)
      const target = joint.unit.clone().applyQuaternion(rotation)
      rotation.slerp(align(along, target).multiply(parent.q), weight)
    }
    joint.child(parent, rotation)
  }
  aim(index[1], index[0], V(.91,.15,-.36).applyQuaternion(basis))
  // The finger lies along the top of the frame until the seal breaks, then its tip
  // hooks behind. Before that there is no room between the rubber and the forehead.
  const behind = flex(peelProgress(remove), .005, .08)
  aim(index[2], index[1], V(.93, -.17, -.05).lerp(V(.25,-.365,-.9), behind).applyQuaternion(basis))
  // The thumb opposes the fingers on the lower rim. Allow for the
  // raised dome of fluid goggles and the flatter membrane flange.
  const optic = body.kit.optic
  const pad = !optic ? V(-.026,.721,.1887)
    : optic === FLUID ? V(-.021,.720,.1856)
    : optic === MEMBRANE ? V(-.021,.7225,.1847)
    : V(-.021,.724,.186)
  pad.sub(browEdge(body.kit.optic)).applyQuaternion(basis).add(index[1].pos)
  const pole = V(0,-.59,1).applyQuaternion(basis)
  // Let the base of the thumb oppose the fingers before flexing
  // the tip. Share the available curl between both knuckles.
  const reach = pad.clone().sub(thumb[0].pos)
  const bend = clamp((reach.length() - thumb[1].length) / (thumb[0].length + thumb[2].length), 0, 1)
  reach.normalize()
  const oppose = pole.clone().addScaledVector(reach, -pole.dot(reach)).normalize()
  aim(thumb[0], arm.lo, reach.multiplyScalar(bend).addScaledVector(oppose, sqrt(1-bend*bend)))
  const axis = pad.clone().sub(thumb[0].to)
  const a = thumb[1].length, b = thumb[2].length
  const distance = clamp(axis.length(),a-b+.001,a+b-.0001)
  axis.normalize()
  pole.addScaledVector(axis,-axis.dot(pole)).normalize()
  const along = (a*a - b*b + distance*distance)/(2*distance)
  aim(thumb[1], thumb[0], axis.multiplyScalar(along).addScaledVector(pole,sqrt(Math.max(0,a*a-along*along))))
  aim(thumb[2], thumb[1], pad.sub(thumb[1].to))
}

// Reconstruct the grip from the action clock so a backwards seek also
// returns the clip to the nose. The buoy hand stays put until goggle removal.
function positionClip(body, p, t) {
  const { Head, Spine2 } = body.suit.bones
  const { position, quaternion } = body.clipMount
  // On an even length the left hand is already supporting the swimmer
  // at the wall. Leave it planted and use the other hand for both tasks.
  p.clipSide = p.lane?.side === 1 ? -1 : 1
  // The other hand goes straight on to the goggles.
  p.clipGrip = p.clipSide < 0 ? pulse(t, 0, .43, 1.04, 1.66) : pulse(t, 0, .43, .9, 1.68)
  p.clipPinch = 1 - flex(t, .86, 1.12)
  // Off the nose the wrist unwinds as the elbow drops. Locked to the face it
  // would fold back on the forearm.
  p.unwind = flex(t, .38, .8)
  position.copy(Head.point(V(0, .703, .195)))
  quaternion.copy(Head.q)
  p.clipPoint = position.clone()
  if (t > .46) {
    const pull = flex(t, .46, .9), drop = flex(t, .9, 1.39)
    position.lerp(V(p.clipSide * .07, .445, .37), pull)
    position.z += .1 * sin(PI * pull)
    // Let go in front of the chest. The cord takes the clip back, not the hand.
    p.clipPoint.copy(position)
    position.lerp(Spine2.point(V(p.clipSide * .037 + .018 * sin(4.1 * t), .421, .165)), drop)
    quaternion.slerp(xyz(-.51, .14, .27), pull).slerp(xyz(-1.22, .36, .2 * sin(5 * t)), drop)
  }
  // Two slack strands of a neck keeper. Update only in close surface views.
  body.clipCord.visible = p.pose > .5
  if (!body.clipCord.visible) return
  const points = body.clipCord.geometry.attributes.position
  for (const side of [-1, 1]) {
    const collar = Spine2.point(V(side * .102, .527, .067))
    const slack = Math.max(0, .35 - collar.distanceTo(position)) * .46
    for (let i = 0; i <= 4; i++) {
      const f = i / 4, mid = sin(PI * f)
      points.setXYZ(4 + side * i, mix(position.x, collar.x, f) + side * .026 * mid,
        mix(position.y, collar.y, f) - slack * mid, mix(position.z, collar.z, f) + .053 * mid)
    }
  }
  points.needsUpdate = true
}

// Directions of the upper arm and forearm as a hand comes off the line in an
// early turn, evenly spaced in time. The palm backs away from the rope while the
// body lifts, the arm trails beside the ribs and then sweeps out and overhead.
const offLine = {
  upper: through([[-.01, -1.51, -.28], [-.63, -1.42, -.12], [-1.77, -.37, -.26], [-1.10, .87, -.07], [-.30, .11, -.52]]),
  lower: through([[-.71, .13, -.81], [-.76, .80, -.91], [-1.03, 1.07, -.29], [-.64, 1.29, .26], [.71, .12, -.20]]),
}
// A smooth direction through a row of keys. A longer key holds the path closer.
function through(keys: number[][]) {
  const n = keys.length - 1, out = V()
  const key = (i: number) => keys[clamp(i, 0, n)]
  return (at: number) => {
    const u = clamp(at, 0, .9999) * n, i = Math.floor(u), t = u - i
    const [a, b, c, d] = [key(i - 1), key(i), key(i + 1), key(i + 2)]
    const on = (k: number) => b[k] + .5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] +
      t * (3 * (b[k] - c[k]) + d[k] - a[k])))
    return out.set(on(0), on(1), on(2)).normalize()
  }
}
// Transport shoulder landmarks with the ribcage. The scapula upwardly
// rotates and elevates during reach, before solving the humerus and radius.
// How the hand with the tag gets back to the hip in the turn at the plate: a
// guide for the elbow, then a detour that takes the wrist wide of the shoulder.
// Straight past it the elbow would have to close further than an arm can.
type Span = [number, number, number, number]
const tagReturn: Record<string, { elbow: [number, number, number], load: number, fold: Span, wide: [number, number, number], pass: Span }> = {
  fins: { elbow: [-1.14, -.55, -.22], load: .81, fold: [.15, .61, 1.15, 1.64], wide: [-.10, -.12, .04], pass: [.15, .5, .84, 1.21] },
  pull: { elbow: [-.54, .36, -.13], load: .87, fold: [.12, .45, .8, 1.7], wide: [.06, -.11, -.12], pass: [.31, .6, .77, 1.29] },
  bare: { elbow: [-.49, -.39, -.39], load: .72, fold: [.28, .53, 1.15, 1.45], wide: [.06, .09, .16], pass: [.34, .6, .95, 1.3] },
}
// The thighs are still folded across the way as both hands come off the plate. The
// hand from the rope passes over the lap, the one with the tag stays outside its own
// thigh. Returns how far the wrist has to move for that, measured at the bones of the
// hand itself, or nothing where they are clear.
// Measured on the mesh from the bone out, with half a hand on top: in front of the hip,
// less of it towards the knee, and at the side.
const lap = { front: .163, taper: .42, side: .098 }
function pastThighs(body, arm: Limb, age: number) {
  const s = arm.side, [right, left] = body.legs[0].side < 0 ? body.legs : [...body.legs].reverse()
  const across = left.a.clone().sub(right.a).normalize(), push = V(), room = (s > 0 ? flex(age, .92, 1.2) : flex(age, .5, .95)) * (1 - flex(age, 1.75, 2.08))
  if (!room) return null
  const bones = [arm.lo.pos, ...[1, 2, 4].flatMap(i => [arm.fingers[i][0].pos, arm.fingers[i][2].to]), arm.fingers[0][2].to]
  let over = 0, beside = 0
  for (const leg of s > 0 ? [right, left] : [right]) {
    const way = leg.b.clone().sub(leg.a), length = way.length(), up = way.divideScalar(length).clone().cross(across).normalize()
    for (const bone of bones) {
      const at = bone.clone().sub(leg.a), along = at.dot(way) / length
      // Past the hip and the knee there is less and less to go round.
      const near = flex(along, -.3, .02) * (1 - flex(along, 1, 1.3))
      if (!near) continue
      const x = at.dot(across), y = at.dot(up), bell = (v: number) => .5 + .5 * cos(PI * clamp(Math.abs(v) / (1.9 * lap.side)))
      if (s > 0) over = Math.max(over, near * flex(bell(x), 0, .15) * (lap.front * (1 - lap.taper * clamp(along)) * bell(x) - y))
      else beside = Math.max(beside, near * flex(bell(y), 0, .5) * (lap.side * bell(y) + x))
    }
    push.add(up)
  }
  if (over <= 0 && beside <= 0) return null
  return s > 0 ? push.normalize().multiplyScalar(over * room) : across.multiplyScalar(-beside * room)
}
// After a pull the hand comes to rest at the hip, on its own thigh and not in it.
// Returns the way out to the front and the side. It follows from where the hand would
// be, and from nothing else, so that the hand gives way at the pace of the arm.
function onThigh(body, arm: Limb, room: number) {
  if (room <= 0) return null
  const s = arm.side, leg = body.legs.find(l => l.side === s), other = body.legs.find(l => l.side !== s)
  const out = leg.a.clone().sub(other.a).normalize(), way = leg.b.clone().sub(leg.a), length = way.length()
  const front = way.divideScalar(length).clone().cross(out).multiplyScalar(s).normalize()
  const bones = [arm.lo.pos, ...[1, 2, 4].flatMap(i => [arm.fingers[i][0].pos, arm.fingers[i][2].to]), arm.fingers[0][1].to, arm.fingers[0][2].to]
  let clear = 1
  for (const bone of bones) {
    const at = bone.clone().sub(leg.a), along = at.dot(way) / length, y = at.dot(front)
    const near = flex(along, -.9, .2) * (1 - flex(along, 1, 1.5))
    const deep = 1 - (at.dot(out) / lap.side) ** 2 - (y / (y > 0 ? lap.front * (1 - lap.taper * clamp(along)) : lap.side)) ** 2
    clear *= 1 - near * flex(deep, -2, .6)
  }
  return clear < 1 ? out.multiplyScalar(.6).addScaledVector(front, .8).multiplyScalar(.065 * room * (1 - clear)) : null
}
function arms(body, arm, p, correction = null, pass = 0, aside: T.Vector3 | null = null, tries = 0) {
  const { side: s, hi, mid, lo, shoulder } = arm
  const { Head, Spine2 } = body.suit.bones
  const { pose, remove, signal, eq, turn, reach, time, pool, entry } = p
  const { hand, stretch, grip, quit: interrupted, spent, freed, lowDraw, palmUp, open, sweep } = stroke(arm, p)
  // The tag hand has to open before it can reach across the rope. The
  // other hand can finish a draw above the stopper, or go straight to
  // the turn grip below it if the next catch would meet the ball.
  const atPlate = p.pull && !p.up && reach > 0 && !p.reverse
  const handCycle = (p.f + (s > 0 ? .5 : 0)) % 1
  // Decide from the planted station. If there is room above the ball,
  // the tag hand can still carry the last loaded part of the pull.
  const tagDraw = atPlate && s < 0 && !p.plateGrip
  const anchor = atPlate && s > 0 && p.shortCatch
  let quit = interrupted
  if (atPlate) {
    const { easing } = p
    const letGo = anchor ? .762 : p.shortCatch ? .735 - .035 * easing : .68
    let release = tagDraw || anchor
      ? Math.max(flex(reach, letGo, .98), flex(handCycle, .247 - .026 * easing, .39))
      : clamp((reach - (s > 0 ? .35 * (1 - p.plateGrip) : 0)) / .38)
    if ((tagDraw || anchor) && p.shortCatch) {
      // A loaded upper grip must finish the draw before the tag hand
      // sweeps across. Let the other palm make room for the ball first.
      const clear = Math.max(flex(reach, anchor ? .797 : .93, 1), flex(handCycle, .187, .367))
      release = mix(release, clear, p.tension * (1 - easing) * flex(reach, .64, .76))
    }
    // The swimmer can enter tag range halfway through a release.
    // Blend the new path in instead of snapping the wrist to it.
    quit = Math.max(quit, release * flex(reach, 0, .024))
  }
  const freeReach = atPlate ? reach * (1 - grip * (1 - quit)) : reach
  // The support arm can take weight on either half-cycle. The other
  // wrist is already on its way to the tag.
  const turnCatch = atPlate && s > 0 && p.plateGrip
    ? Math.max(grip, pulse(p.f % .5, 0, .09, .215 + p.carry, .375 + p.carry) * smooth((p.power - .19) / .5))
    : 0
  const thumbOff = flex(quit, 0, .25), fingersOff = anchor ? flex(quit, 0, .19) : flex(quit, .06, .4)
  const clipGrip = s > 0 && p.tubePoint ? p.grasp : s === p.clipSide ? p.clipGrip : 0
  const contactPoint = p.tubePoint || p.clipPoint
  // Clear the mask before curling the same hand around the cable.
  // An EQ at the end of a coast can otherwise pull bent fingers
  // through the line for a few frames just before the grip sets.
  // At the other end of the pull, finish letting go of it first.
  // A reach for the plate fades body roll before the hand is free.
  const clearMask = p.lineTrail && s === p.pinchSide && eq
    ? (atPlate ? 1 : p.lineTrail) * (1 - p.freefall) * smooth(p.power / .65) *
      pulse((p.f + (s < 0 ? .13 : .63)) % 1, .025, .15, .384 + p.carry, .5 + p.carry)
    : 0
  // At the plate the support hand can take the line on either beat.
  // Let go of the mask during the reach, before this short catch loads.
  // Waiting for turnCatch would hurry the wrist across in a few frames.
  const clearForTag = s < 0 ? reach : atPlate
    ? flex(reach, .27, .71) * pulse((p.f + .2) % 1, .06, .226, .44, .57) : 0
  const pinch = clipGrip || (s === p.pinchSide ? eq * (1 - clearMask) * (1 - clearForTag) : 0)
  const unwind = clipGrip && !p.tubePoint
    ? around(X, -.35 * p.unwind).multiply(around(Y, s * p.unwind)).multiply(around(Z, .6 * s * p.unwind)) : null
  const face = unwind ? Head.q.clone().premultiply(unwind) : Head.q
  const ok = s > 0 ? signal : 0
  const lift = peelProgress(remove)
  const doff = s < 0 ? pulse(remove, 0, .435, .84, pool ? 1.28 : 1.18) : 0
  const tag = s < 0 ? freeReach : 0
  const deck = p.lane?.side === s ? p.lane.brace : 0
  const rim = deck ? flex(deck, .48, 1) * (1 - flex(p.lane.climb, 0, .38)) : 0
  const catching = s < 0 && p.reverse?.hand
  const unload = catching ? p.reverse.unload : 0
  // A reversal can interrupt a loaded FIM pull. In that case roll onto
  // the same closed hand instead of letting go and reaching back for it.
  const retained = catching && p.pull
    ? grip * (1 - flex(p.f, .21, .29)) * (1 - pinch) * (1 - tag) * (1 - flex(p.reverse.heels, .2, .7))
    : 0
  const rideGrip = p.stoneRide ? flex(p.stoneRide.catch, s < 0 ? 0 : .19, s < 0 ? .86 : 1) : 0
  // As the glide stalls, lead the brace with the palm so the fingers
  // stay around the line while the body changes direction.
  const earlier = .027 * (1 - flex(p.flow, .02, .14)) * (1 - flex(reach, .642, .69))
  const supportReach = p.lineHold ?? mix(freeReach, 1, turnCatch * flex(reach, .34, .74 - earlier))
  const brace = Math.max(rideGrip, s < 0 ? catching || 0 : supportReach * (1 - (p.reverse?.hand || 0))) * (1 - pinch)
  const high = mix(stretch, 0.63, tag) * (1 - brace) * (1 - pinch) * (1 - doff) * (1 - ok)
  body.suit.uniforms.reach.value.setComponent(s < 0 ? 0 : 1, high * high)
  const shrug = around(Z, s * (0.879 * high + 0.085 * tag + .215 * rim))
  shoulder.child(Spine2, Spine2.q.clone().multiply(shrug))
  const shift = V(-s * 0.068, -0.022, 0.017)
    .applyQuaternion(Spine2.q)
    .multiplyScalar(high)
  if (p.lineTrail) {
    // The scapula slides up and forward as the elbow opens. Keep the
    // opposite hand trailing clear of the turning hip.
    const glide = p.lengthen * high
    shift.add(V(0, .028 * glide, .019 * glide).applyQuaternion(Spine2.q))
    // Retract the loaded shoulder as the forearm passes the chest.
    // This keeps the humerus from closing onto the forearm when the
    // cable bows toward the athlete, without displacing the grip.
    const plant = grip * p.lineTrail * (1 - pinch) * (1 - brace)
    const depth = p.rope ? p.rope.axis.y * p.rope.offset + p.rope.point.y : .55
    // Give a high catch the last centimetre of shoulder travel.
    shift.y += .013 * plant * (p.shortCatch ? 1 : p.tension) * flex(depth, .78, .95)
    const draw = plant * (1 - flex(depth, .555, .86))
    // Let the rising swimmer's shoulder follow the hand down and
    // forward. Otherwise the arm runs out of reach and drags the
    // fingertips back through the cable.
    const drop = .04 * draw * lowDraw * (1 - flex(depth, .03, .44))
    shift.z += drop - .039 * draw
    shift.y += .024 * plant - .033 * draw - drop
    // The blade gives toward the hand as it takes the weight, before the
    // back starts to draw the shoulder down against it.
    shift.y += .021 * plant * p.effort * pulse(p.f % .5, .03, .09, .10, .19)
    // Reach up and forward to the straight line. Let the shoulder settle
    // back as the line bows, keeping the closing fingers around it.
    const extend = plant * pulse(p.f % .5, .015, .074, .086, .15)
    shift.y += .03 * extend
    shift.z += .05 * extend
  }
  if (p.frog && !p.lane?.pivot) {
    // Let the shoulder blade travel around the rib cage. It leads the
    // narrow recovery and rides the kick a beat before the feet close.
    const scull = pulling(p, s) * (1 - pinch) * (1 - brace) * (1 - tag)
    shift.y += scull * (.025 * p.frog.release - .019 * p.frog.pull)
    shift.z += scull * .025 * pulse(p.f, .42, .52, .58, .685)
    if (!pool) shift.z -= scull * .014 * pulse(p.f, .089, .202, .245, .395)
  }
  if (p.trim) {
    // Slide the shoulder blade forward along the rib cage on extension
    // and draw it back as the hand loads. The elbow leads the insweep.
    const slide = .031 * p.trim * cos(p.phi + .43)
    shift.add(V(-s * slide * .46, slide, .28 * slide - .010 * p.press).applyQuaternion(Spine2.q))
  }
  if (p.balance && !p.safety) {
    if (s < 0) {
      // Lift the scapula against the planted hand before opening the
      // elbow. Leave the palm entirely in the moving float frame.
      shift.y += .011 * (p.balance + p.heave)
      shift.z += .012 * p.balance
    } else {
      shift.z += .016 * p.balance * sin(p.paddle + .59)
    }
  }
  shoulder.pos.addScaledVector(shift, 0.48)
  shoulder.to.add(shift)
  const origin = shoulder.to
  const target = Spine2.point(hand)
  // The right hand passes the rope leaving and rejoining the float.
  // Narrow the first outsweep as the body rolls. On return, tuck the
  // wrist only through the pull, releasing it before the thumb passes
  // the hood. Work after chest rotation but before solving the elbow.
  if (p.frog && !pool && s < 0 && (p.duck || p.arrival)) {
    const beside = p.duck ? 4 * p.duck.exit * (1 - p.duck.exit) * p.duck.blend
      : pulse(p.arrival, .01, .12, .29, .44) * pulse(p.f, .045, .13, .46, .55)
    if (p.duck) target.x += .055 * beside * sweep
    // Ease into the last 8 cm of forward reach to leave room for the fingers.
    const over = Math.max(0, target.z - (p.duck ? .33 : .17))
    target.z -= beside * over * over / (over + .08)
  }
  const pole = V(s * (1.06 + 0.35 * sweep), -0.39 - 0.31 * pinch, -0.21 + 0.38 * pinch - 0.49 * sweep)
  if (p.frog && !p.lane?.pivot) {
    // Lead the catch with a high elbow. On the return, fold behind
    // the wrists so the forearms slide past the ribs before extending.
    const stroke = pulling(p, s) * (1 - pinch) * (1 - tag) * (1 - brace)
    pole.y += .47 * p.frog.loadElbows * stroke
    // Keep that fold square to the arm. The elbow trails behind a low
    // hand, hangs under it at the chest and leads it past the chin.
    const u = target.clone().sub(origin).normalize()
    pole.lerp(V(s * (.62 + .3 * p.learning), -u.z, u.y), p.frog.foldElbows * stroke)
  }
  // Upright in the water the free elbow hangs beside the ribs, level with the
  // hand. Held out at shoulder height the forearm dangles from it.
  const floating = s > 0 && !pool && !p.safety
    ? smooth(pose) * (1 - p.drift) * (1 - p.rest) * (1 - p.snorkel) * (1 - pinch) : 0
  if (floating) pole.lerp(V(s * .66, -.92, -.36), floating)
  if (p.safety) pole.set(s * .44, -.96, -.24)
  if (p.scooter) pole.set(s * .83, -.96, -.24)
  if (p.drift) {
    const lead = p.trim * pulse(p.f, .11, .31, .47, .71)
    const outward = V(s * (.72 + .12 * lead), -.79 + .13 * lead, .04 - .72 * lead)
    pole.lerp(outward.applyQuaternion(Spine2.q), p.drift)
  }
  const hold = p.pull
    ? (p.duck ? smooth((p.duck.time - 2.09) / 0.68) : 1) *
      grip *
      (1 - pose) *
      (1 - pinch) *
      (1 - tag) *
      (atPlate ? 1 - brace : 1) *
      (1 - turn * (1 - (s > 0 && p.reverse?.meets || 0)))
    : 0
  if (p.lineTrail) {
    // Slip the empty hand forward past the ribs with the elbow tucked in,
    // then let it swing out again under the long reach.
    const tuck = pulse((p.f + (s > 0 ? .5 : 0)) % 1, .47, .60, .68, .86) *
      p.lineTrail * (1 - p.freefall) * (1 - pinch) * (1 - tag) * (1 - brace)
    pole.lerp(V(s * .62, -.92, -.38), .8 * tuck)
  }
  // Wind the forearm into the catch across the cycle boundary. Start
  // outside the line, then roll the thumb in as the hand closes.
  const windup = p.lineTrail ? (p.f + (s < 0 ? .1 : .6)) % 1 : 0
  if (p.lineTrail && p.rope) {
    // Follow just inside the cable with the reaching hand, then close on
    // the planted station below. Compensate for the turning rib cage.
    const lead = p.rope.lead.clone()
    const shorten = p.learning * (1 - hold) ** 2
    lead.y -= .044 * shorten
    // Keep both open palms on the body side of the line. Too much
    // lateral offset projects the far hand straight onto the cable.
    const prepare = pulse(windup, .048, .11, .117, .18)
    // Let the reaching hand track inside the shoulder. Keep a
    // sliver of water between an open palm and the line on the glide.
    const narrow = p.rope.axis.y < 0 ? pulse((p.f + .224) % .5, .003, .09, .202, .296) : 0
    lead.x += s * (.064 - .024 * narrow + .044 * shorten + .017 * prepare)
    // Approach the cable late in the glide. A constant clearance can
    // look like a sliding grip when viewed down the far forearm.
    const approach = pulse(p.f % .5, .25, .342, .39, .5)
    lead.z -= .099 + .011 * narrow + .044 * approach - .008 * prepare
    lead.y += .018 * approach
    // Bring the open palm in to the line as the glide dies, so the grip
    // closes around it rather than being thrown at it.
    const meet = pulse(windup, .076, .14, .15, .22)
    lead.z += .02 * meet
    // The ribs turn less behind a weak pull, and off the plate they are still
    // unrolling. Swing the fingers around the line with the room that a full
    // stroke gives them. An arm at rest needs none.
    const weak = (1 - p.power) * flex(p.power, 0, .3)
    const swing = pulse(windup, .06, .1, .135, .17)
    lead.x += s * .05 * (p.firstPull + weak) * swing
    lead.z -= .07 * weak * swing
    target.lerp(lead, p.lineTrail * high * high * p.rope.grip)
    // Once the reach is spent the hand waits at its station in the water
    // and the shoulder comes to it. It must not overrun and slide back.
    // A larger gap belongs to an earlier pull or to the turn at the plate.
    const past = target.y - p.rope.axis.y * p.rope.offset - p.rope.point.y + .06
    if (past < .5) target.y -= Math.log1p(Math.exp(past / .012)) * .012 * p.lineTrail * p.rope.grip *
      pulse(windup, .1, .155, .17, .23) * (1 - flex(past, .18, .5)) * (1 - p.firstPull)
  }
  // Lead the return with the elbow while the shoulder rotates.
  // The reaching fingers pass the goggles, then unfurl toward the
  // next station once the chest is facing the rope again.
  const returning = p.pull && p.reverse ? p.reverse.clear * p.reverse.rotation * high : 0
  // After a shallow turn the first recovery already passes the bridle.
  // Keep the trailing wrist behind the line as the chest turns outward.
  if (p.pull && p.reverse && p.arrival && s < 0)
    target.z -= .075 * pulse(p.arrival, .085, .21, .35, .55) * pulse(p.reverse.age, 1.18, 1.46, 1.77, 2.15)
  if (returning) {
    target.y -= .214 * returning
    target.x += s * .124 * returning
    target.z -= .032 * returning
  }
  if (p.pull && p.reverse && s > 0) {
    // This hand was reaching ahead or hauling when the turn began. Draw it
    // back past the shoulder before the rolling chest takes it into the rope.
    const back = .12 * pulse(p.reverse.age, 0, .2, .3, .55)
    target.x += back
    target.z -= back
  }
  const bearing = (p.handle?.load || 0) * (1 - pinch)
  const stone = p.style === 'stone'
  const barRoll = bearing && !stone ? -.29 * flex(p.handle.center.y, .26, .5) : 0
  if (bearing) {
    // The stone rests between two open hands. For a horizontal
    // crossbar place the wrists behind it and curl over the grips.
    const support = p.handle.center.clone().addScaledVector(p.handle.axis, s * (stone ? .264 : .22))
    // Roll the heel of the hand around the bar as it meets the body.
    // Bound the reach before blending so a distant handle cannot yank
    // the elbow straight at the start of the roll.
    support.add(V(0, stone ? -.035 : .051, -.113).applyAxisAngle(X, barRoll))
    if (stone) support.x += s * .054 * flex(support.distanceTo(origin), .52, .64)
    support.sub(origin).clampLength(0, .64).add(origin)
    target.lerp(support, bearing)
    pole.lerp(V(s * (stone ? .58 : .29), -.87, -.28), bearing)
  }
  // On the way to the float the body moves sideways while the thumb
  // is still hooked. Keep the grip registered until the hand opens.
  // A shallow reversal can enter the float approach before the shoulders
  // finish turning. Ease the far hand into that reach as the line comes
  // alongside instead of snapping it onto the rope at 3.14 m.
  const lineGrip = p.rope && p.arrival
    ? mix(p.rope.grip, 1, flex(p.arrival, 0, .075) * (1 - flex(p.arrival, .14, .27))) : p.rope?.grip
  // Rotate the wrist and palm together about the contact point as
  // the forearm passes the face. The grip stays on its station.
  const purchase = hold && p.rope ? s * .21 * (1 - flex(p.f % .5, .108, .194)) : 0
  // A hand hanging from a line takes it diagonally across the palm. That
  // spares the wrist while the forearm still points up the pull.
  // The grip at the plate is square to the line. In an early turn the hand
  // squares up as the body rolls, and is set again for the first pull.
  const square = p.reverse ? flex(p.reverse.age, 0, .2) - flex(p.reverse.age, 1.2, 1.5) : p.brace && s > 0 ? brace : 0
  const cant = arm.cant = hold && p.rope
    ? .34 * flex(p.rope.axis.y * p.rope.offset + p.rope.point.y, .52, .98) * (1 - square) : 0
  const diagonal = around(V(-.508, 0, -s * .86).applyAxisAngle(Y, purchase), cant)
  // Give the returning wrist room in front of the shoulder before
  // blending in the grip. Folding right onto it flips the elbow.
  if (lowDraw && freed) target.z += .03 * lowDraw * freed * (1 - flex(target.distanceTo(origin), .12, .32))
  if (hold > 0 && p.rope) {
    const { point, axis, offset } = p.rope
    const station = point.clone().addScaledVector(axis, offset)
    // Put the cable in the hollow of the closing fingers. Aligning it
    // with the base of the middle finger put it inside the knuckles.
    // A hand that lets go backs out along its open fingers and lifts the
    // palm. Only then does it follow the forearm.
    const back = flex(quit, .2, .6), clear = .03 * (back + palmUp)
    station.add(V(s * (.1065 - .008 * cant + .0774 * back + .52 * clear), 0, -.0165 - .0457 * back + .86 * clear)
      .applyAxisAngle(Y, purchase).applyQuaternion(diagonal).applyQuaternion(p.rope.tilt))
    // Leave space for the thumb as that shoulder comes under the float.
    if (p.arrival && p.reverse && s > 0) station.z += .007 * pulse(p.arrival, .05, .103, .13, .2)
    target.lerp(station, hold * lineGrip)
    // Approach from the side of the line, then turn the palm in. On
    // release, clear the fingertips before drawing the wrist back.
    const arc = sin(PI * hold) * lineGrip
    const hook = arc * (1 - flex(p.f % .5, .092, .184))
    target.x += s * .016 * p.tension * hook * (1 - flex(p.f % .5, .02, .046))
    // At entry the shoulders are still coming across from the float.
    // Lead with the wrist so the line passes outside the fingertips.
    const first = p.duck ? (1 - lineGrip) * hook : 0
    // At the float, clear the cable before crossing to the buoy. Once
    // the hand has started its normal recovery it needs no second sweep.
    const last = arc * p.leaveLine * (1 - flex(p.f % .5, .215, .30))
    target.y -= .028 * hook
    if (atPlate && p.shortCatch) {
      // The wrist rounds the ball from the side. Allow the fingers
      // to uncurl before reaching down to the brace or over to the tag.
      const bend = anchor ? flex(reach, .14, .30) : 1
      const closing = anchor ? 1 - flex(handCycle, .115, .17) : 0
      target.y -= .14 * hook * reach * bend
      const room = .049 + (.025 + .015 * flex(reach, .51, .67)) * (1 - flex(handCycle, .054, .073))
      if (anchor) target.x += arc * closing * (.022 * pulse(handCycle, .012, .035, .04, .065) * (1 - flex(reach, .33, .49)) -
        .005 * flex(handCycle, .065, .075) * flex(reach, .52, .68))
      else target.z += .004 * arc * flex(handCycle, .178, .23) * flex(p.flow, .52, .75)
      const tuck = anchor ? .015 + (.035 - room * p.tension + .12 * reach) * closing : .046 * p.tension * flex(reach, .70, .85)
      target.x += bend * (s * .16 * hook * reach - arc * tuck)
      target.z += .127 * arc * p.easing * (1 - flex(handCycle, .235, .335))
      target.x += s * .032 * arc * p.easing * flex(handCycle, .18, .23)
      target.z += arc * (anchor ? bend * (.04 - .007 * closing) : (.058 + .022 * p.tension) * flex(reach, .57, .72))
    } else if (tagDraw) target.y -= .08 * hook * reach
    // Clear the opening fingers on a low release. After a long glide
    // the wrist can already be moving up past the old grip. Give
    // the fingers room to straighten before bringing them back in.
    const wide = lowDraw * freed * (.022 + .06 * flex(target.y - station.y, .15, .42))
    target.x += s * ((.059 + wide) * arc + .022 * hook + .62 * first + .22 * last)
    // Once the thumb is clear, lead the open hand back inside the
    // line. A symmetric arc swings the wrist back across the rope.
    const inside = flex(p.f % .5, .224 + p.carry, .303 + p.carry)
    target.z += (.037 - .068 * inside) * arc + .009 * hook + .05 * first - .16 * last
    // Hang from the hand at the catch with the elbow below it, so the
    // forearm lies along the pull. The elbow opens out to the side as the
    // shoulder draws level, then rides up behind the hand to press past.
    const above = flex(station.y, .5, .98), below = 1 - flex(station.y, .22, .56)
    pole.lerp(V(s * (.84 - .16 * above), -.13 - .62 * above + .34 * below, -.34 - .12 * below), hold)
  }
  if (s > 0 && p.reverse?.meets) {
    // The rolling body carries the rope past the far shoulder and back. Wait for
    // it low on the near side, or the sleeve sweeps right in front of the mask.
    const { age } = p.reverse, short = .2 - target.x
    target.x += (short + Math.hypot(short, .04)) / 2 * (1 - smooth((age - 1.33) / .17))
    target.y -= .2 * smooth((age - 1.1) / .2) * (1 - smooth((age - 1.3) / .19))
  }
  // Release early, then decelerate before the torso turns away. A late
  // release drags the wrist sharply across the chest on the return.
  const slip = 1 - (1 - smooth(p.drift / 0.61)) ** 3
  const release = Math.max(smooth(remove / 0.4), slip, p.unhook)
  const carrying = s < 0 ? smooth((remove - 0.85) / 0.39) : 0
  const support = s < 0 && !pool && !p.safety ? pose * (1 - release) : 0
  // The supporting wrist travels out around the tube before the palm
  // rolls onto it. Guide the elbow out beside the ribs so it folds
  // below the hand instead of swinging behind the shoulder.
  const approach = p.arrival && !pool && !p.safety && !p.drift
    ? flex(p.arrival, .55, .84) * (1 - flex(pose, .55, .88)) * (1 - brace) * (1 - turn) * (1 - hold) * (1 - bearing) : 0
  const leadHand = s < 0 ? approach : 0
  if (leadHand) {
    pole.lerp(V(-.23, -.55, -.83), leadHand)
    // The stone haul leaves this wrist close to the shoulder. Keep the
    // elbow out as the hand lifts past it, especially after an early turn.
    if (stone) pole.x -= .52 * pulse(p.arrival, .50, .64, .73, .91)
  } else if (approach) {
    pole.lerp(V(.54, -.91, -.21), approach * .8)
  }
  if (s < 0 && !pool && !p.safety && p.anchor && release < 1) {
    // Measure the shoulder below one fixed landing point on the moving
    // cover. Fold the elbow as the body rises and come in over the edge
    // before the fingers curl. A sideways search is especially visible
    // here, when the camera is level with the wrist.
    const lock = p.arrival && !p.drift ? flex(pose, .68, .99) : flex(pose, .62, .97)
    const guide = p.arrival && p.tubeBasis && lock < 1 && !p.drift
      ? flex(p.arrival, .54, p.pull ? .88 : .775) * (1 - brace) * (1 - turn) * (1 - hold) * (1 - bearing) : 0
    if (guide) {
      const rise = Y.clone().applyQuaternion(p.tubeBasis)
      const height = rise.dot(p.anchor.clone().sub(origin))
      const extension = .235 + .29 * flex(height, .39, 1.5)
      const below = .045 * Math.log1p(Math.exp((height - extension) / .045))
      const outside = flex(height, .09, .50)
      const arc = V(.098, 0, -.167).multiplyScalar(outside).applyQuaternion(p.tubeBasis)
      // Keep space for the last finger to roll onto the cover even
      // when a wave lifts the shoulder ahead of the hand.
      const lift = .014 * pulse(height, .08, .19, .32, .50) + .023 * flex(pose, .48, .75)
      arc.addScaledVector(rise, lift - below)
      target.lerp(arc.add(p.anchor), guide * (1 - release))
    }
    target.lerp(p.anchor, lock * (1 - release))
  }
  if (support > 0) {
    pole.lerp(V(-0.55, -1, -0.46), smooth((pose - 0.32) / 0.68) * (1 - release))
    pole.y -= 0.63 * sin(PI * pose) * (1 - release)
    pole.x -= 0.41 * sin(PI * pose) * (1 - release)
    pole.x += .085 * p.heave + .067 * p.balance * cos(p.paddle - .32)
    if (p.gripFrame) {
      // The elbow can travel around the shoulder-to-wrist axis. Bias
      // its bend plane toward an unbroken forearm and palm, leaving
      // room for the weight shift onto the tube.
      const neutral = restingAxis.clone().applyQuaternion(p.gripFrame).negate()
      pole.lerp(neutral, .87 * smooth((support - .65) / .35) * (1 - p.rest) * (1 - p.snorkel))
      if (p.drift && p.snorkel && p.tubeBasis && p.anchor) {
        // Approach the same point on the cover from just outside the rim.
        // A lift added to the swimming stroke sent the hand in, out and
        // back in again as the body turned. Reverse the path on release.
        const k = p.drift
        const guide = p.snorkel * (1 - flex(k, .37, .61))
        const over = flex(k, 0, .42)
        const path = V(.173 * over + .046 * pulse(k, .10, .25, .26, .405), -.46 * flex(k, .066, .57),
          -.18 * flex(k, 0, .48)).applyQuaternion(p.tubeBasis)
        target.lerp(path.add(p.anchor), guide)
        pole.lerp(V(-.31, -1, -.19), p.snorkel * pulse(k, 0, .192, .273, .54))
      }
    }
    if (p.rest) pole.applyAxisAngle(X, 1.19 * p.rest)
    if (p.snorkel) pole.applyAxisAngle(X, -1.5 * p.snorkel * (1 - slip))
  }
  if (s < 0 && p.unhook > 0 && p.unhook < 1) {
    // Lift off the tube before rolling over the sled. Taking a short
    // outside arc leaves room for the elbow as the hand comes forward.
    const arc = sin(PI * p.unhook)
    target.x += .052 * arc
    target.y += .055 * arc
    target.z -= .057 * arc
    pole.lerp(V(-.23, -1, -.5), arc)
  }
  // Lead with the elbow, following an arc around the shoulder. Lerping
  // straight from the buoy through the shoulder made the elbow whip round.
  if (p.duck && s < 0 && p.duck.time < 0.85) {
    const a = p.duck.time
    const lift = smooth((a - .126) / .639)
    const blend = smooth((a - 0.079) / 0.115) * (1 - smooth((a - 0.58) / 0.27)) * p.duck.blend
    const axis = 1.701 * lift
    const path = V(-0.393 * cos(axis), 0.052 + 0.47 * sin(axis), 0.074 + 0.114 * sin(lift * PI) + 0.04 * lift)
    path.add(origin)
    // Lift the palm clear of the shoulder of the float before sweeping
    // forward. Crossing its crown too early puts fingers through the tube.
    const clear = pulse(a, .073, .182, .288, .56)
    path.x += .133 * clear
    path.y += .033 * clear
    path.z += .079 * clear - .121 * pulse(a, .178, .407, .43, .72)
    // Roll off the tube with the water, then follow the moving shoulder.
    // Starting in shoulder space alone pulls the fingers back through the
    // rubber as the torso hinges, especially when a wave lifts the float.
    if (p.anchor && a < .235) {
      const unweight = 1 - flex(a, .078, .235)
      const outward = V(.035, .032, .068)
      path.lerp(outward.add(p.anchor), unweight)
    }
    target.lerp(path, blend)
    pole.lerp(V(-0.45 - 0.59 * sin(axis), -cos(axis) - 0.24, -0.49), blend)
  }
  // The torso lifts and pitches over both hands. Slide the free palm
  // forward below the surface, then peel the other hand off the float.
  // A shoulder-relative reach alone throws both hands into the air.
  const surface = p.duck?.vertical
  const skimIn = surface ? p.duck.blend * (s > 0
    ? pulse(p.duck.time, .11, .28, .48, .78)
    : pulse(p.duck.time, .19, .43, .49, .73)) : 0
  if (skimIn) {
    const top = s > 0 ? -.103 : -.054
    const above = target.dot(surface) + p.duck.height - top
    // Ease the constraint off once the shoulder overtakes the palm.
    target.addScaledVector(surface, -skimIn * .057 * Math.log1p(Math.exp(above / .057)))
    pole.addScaledVector(surface, -.55 * skimIn)
  }
  if (s < 0 && remove > 0) pole.lerp(V(-0.67, -1, 0.13), release)
  if (tag > 0) {
    // Once the card is out the arm no longer reaches for the pinch, and passes a sled.
    const goal = p.tab ? p.tab.clone().sub(inGrip(cardFrame(body).multiply(palmOn(p.tagCode))).lerp(V(0.04, 0.13, 0.02), p.tagCarry ? 1 - p.tagCarry.kept : 0)) : V(-0.035, 0.74, 0.26)
    target.lerp(goal, tag)
    if (atPlate) target.x -= .08 * pulse(tag, 0, .1, .32, .7)
    // Raise the hand beside the crown before closing on the tab.
    if (p.checkTag && (p.pull || p.bare)) target.x -= .112 * sin(PI * tag) * p.checkTag
    if (correction) target.add(correction)
    pole.lerp(V(-0.77, 0.09, 0.46), tag)
  }
  let lineFrame
  if (brace > 0) {
    if (rideGrip) {
      const grip = s < 0 ? p.stoneRide.low : p.stoneRide.high
      const along = V(-s * .86, 0, .51).normalize()
      lineFrame = frame(along, Y)
      const peel = sin(PI * brace)
      const palm = V(0, -.099, s * (.0378 + .16 * peel)).applyQuaternion(lineFrame).add(grip)
      target.lerp(palm, brace)
      target.x += s * .179 * peel
      target.z -= .082 * pulse(brace, 0, .105, .24, .62)
      // Feed the line between the thumb and fingertips as they curl.
      target.z += .007 * pulse(brace, .82, .92, .975, 1)
      target.x += s * (.004 * pulse(brace, .91, .938, .954, .969) - .004 * pulse(brace, .967, .978, .989, 1))
      pole.lerp(V(s * .82, s > 0 ? -.08 : -.45, -.32), brace)
    } else if (catching && p.turnGrip) {
      // Approach the cable from the near shoulder. Put the elbow
      // outside the trunk while the forearm swings over the catch.
      const dir = p.turnGrip.clone().sub(origin)
      const radius = mid.length + .099, span = hi.length + radius
      // The line can start out of reach. Ease up to that limit, or the elbow
      // jerks as soon as the hand gets there.
      const len = Math.max(.14, span - .015 * Math.log1p(Math.exp((span - dir.length()) / .015)))
      dir.normalize()
      const half = clamp((hi.length ** 2 - radius ** 2 + len ** 2) / (2 * len), -hi.length, hi.length)
      const swivel = sqrt(Math.max(0, hi.length ** 2 - half ** 2))
      // Of all the places the elbow could go, take the one level with the
      // hand. The forearm then meets the line square and the wrist stays
      // straight, whether the shoulder is still below the grip or past it.
      const level = p.braceAxis.clone().addScaledVector(dir, -p.braceAxis.dot(dir))
      const tip = .95 * Math.tanh((len - half) * dir.dot(p.braceAxis) / Math.max(.02, swivel * level.length()) / .95)
      level.normalize()
      // Keep the elbow on the same side of the grip as the shoulders
      // turn through it. A projected reference can change sign as the
      // torso passes the rope, flipping the forearm in a single frame.
      const out = V().crossVectors(dir, level).normalize()
      const bend = level.multiplyScalar(tip).addScaledVector(out, sqrt(1 - tip * tip))
      const elbow = origin.clone().addScaledVector(dir, half).addScaledVector(bend, swivel)
      const along = p.turnGrip.clone().sub(elbow).projectOnPlane(p.braceAxis)
      // Hanging upright below the shoulder the forearm runs along the line and
      // points nowhere around it. The hand then keeps to the shoulder's side.
      const parallel = 1 - flex(along.length(), .07, .2)
      if (parallel) along.addScaledVector(p.turnGrip.clone().sub(origin).projectOnPlane(p.braceAxis), 1.2 * parallel)
      along.normalize()
      lineFrame = frame(along, p.braceAxis)
      // The right thumb closes from the opposite side of the line
      // to the left hand used in a tagged turn.
      target.lerp(V(0, -.099, -.0378).applyQuaternion(lineFrame).add(p.turnGrip), brace)
      // Let the fingers open on the cable, then draw the heel of the
      // hand back. Keep the elbow outside the chest on the way out.
      const exit = p.reverse.heels
      const release = sin(PI * brace) * exit
      const peel = sin(PI * brace) * flex(brace, .22 + .20 * exit, .88) * (1 - retained)
      target.add(V(0, -.25 + .05 * exit, -.20 + .04 * exit).applyQuaternion(lineFrame).multiplyScalar(peel))
      // If the arm was extended for a fresh pull, sweep around the
      // cable before closing. The planted palm stays on its station.
      target.x -= .104 * p.lineTrail * (1 - retained) * pulse(brace, 0, .32, .46, .74)
      target.y += .17 * release
      target.z += .06 * release
      target.addScaledVector(V(-.15, .02, -.03), exit * pulse(brace, .01, .20, .38, .69))
      // As the shoulder rises above the grip, the wrist bends towards
      // the index finger. Allow for the angle before lifting away.
      const { feed, back, lift } = p.reverse
      if (feed || back || lift) {
        const slide = feed * flex(dir.dot(p.braceAxis), .58, .81) - back
        target.add(V(0, slide, -lift).applyQuaternion(lineFrame))
      }
      pole.lerp(bend, p.pull && p.reverse.turned ? flex(brace, 0, .4) : brace)
    } else if (p.brace && !catching) {
      // Lay the thumb edge along the line. Offset the heel of the palm
      // from the centre of the grip before solving the two arm bones.
      const along = p.pivotPalm || V(-.74, 0, .67).projectOnPlane(p.braceAxis).normalize()
      lineFrame = frame(along, p.braceAxis)
      target.lerp(V(0, -.099, .0378).applyQuaternion(lineFrame).add(p.brace), brace)
      if (atPlate) {
        // Pass beside the stopper, then catch just below it as the
        // body draws level. The turn takes the same hand from here.
        target.x += .055 * pulse(brace, 0, .12, .3, .54) * (1 - hold)
        target.addScaledVector(p.braceAxis, p.braceShift * turnCatch)
      }
      // Come in beside the line with an open hand and close on it from the
      // swimmer's side. Going straight to or from the grip sweeps the
      // fingers through the rope. A hand still hauling keeps its own path.
      const leaving = !!p.plant?.age
      const peel = sin(PI * brace) * (leaving ? 1 - flex(brace, .85, 1) : 1 - hold)
      const away = leaving
        ? V(0, -.019, .06 + .20 * brace)
        : V(0, -.07 - .14 * (1 - flex(brace, .72, .92)), .05 + .12 * brace)
      target.add(away.applyQuaternion(lineFrame).multiplyScalar(peel))
      if (leaving) target.addScaledVector(V(0, 0, .068).applyQuaternion(lineFrame), p.plant.away)
      pole.lerp(p.pivotPole || V(.73, -.285, .25), brace)
    } else {
      target.lerp(p.rideBlend ? V(.18, .33, .25) : V(0.095, 0.391, 0.385), brace)
      pole.lerp(V(0.97, -0.47, 0.12), brace)
    }
  }
  if (p.plant?.age && s < 0) {
    // Fold the elbow out to the side of the ribs. Mid-turn the chest faces
    // the rope, so any other way round takes the forearm through it. The
    // guide has to turn with the ribs: a fixed one lines up with the forearm
    // on the way past and the elbow flips over.
    const { elbow, load, fold, wide, pass } = tagReturn[p.pull ? 'pull' : p.bare ? 'bare' : 'fins']
    pole.lerp(V(...elbow).applyQuaternion(Spine2.q), load * pulse(p.plant.age, ...fold))
    target.addScaledVector(V(...wide), pulse(p.plant.age, ...pass))
  }
  if (p.plant?.age && s > 0 && (p.pull || p.bare)) {
    // A bare hand has the next stroke to catch, so it goes overhead without
    // a rest. Lead with a high elbow out to the side. Tucked against the
    // ribs it would whip around as the forearm comes up.
    const { age } = p.plant
    const lead = p.pull ? .98 * pulse(age, .9, 1.2, 1.31, 1.71) : .65 * pulse(age, .9, 1.26, 1.34, 1.66)
    pole.lerp((p.pull ? V(1, .87, .26) : V(1, .67, -.12)).applyQuaternion(Spine2.q), lead)
    if (p.pull) target.addScaledVector(V(-1, 0, -1), .06 * pulse(age, .93, 1.34, 1.39, 1.54))
    else target.z += .11 * pulse(age, 1, 1.2, 1.25, 1.86)
  }
  if (p.plant && p.pivotPalm && s > 0) {
    // The empty hand leaves on the swimmer's side of the rope. Without this
    // the fingers brush back through it as the arm swings to the front.
    target.addScaledVector(p.pivotPalm, -.14 * pulse(p.plant.age, 1, 1.12, 1.16, 1.36))
  }
  // What is left of a reach to the clip or the rim. The contact passes only
  // trim the aim. Pulling the hand all the way over, they would make it lunge.
  let toClip, toRim
  if (pinch > 0) {
    const aim = Head.point(V(s * 0.079, 0.605, 0.251))
    if (clipGrip) {
      aim.sub(Head.point(V(0, .703, .195)))
      if (unwind) aim.applyQuaternion(unwind)
      aim.add(contactPoint)
      pole.lerp(V(s * .52, unwind ? mix(-1, -.85, p.unwind) : -1, .13), clipGrip)
      if (unwind) {
        toClip = aim.clone().sub(target).multiplyScalar(1 - pinch)
        toClip.z -= .097 * sin(PI * pinch)
        toClip.multiplyScalar(1 - p.unwind)
      }
    }
    target.lerp(aim, pinch)
    // Keep the equalizing hand on the diver's side of the loaded rope.
    const nearLine = p.pull && !p.drift && !clipGrip
    if (p.handle) {
      // Move around the outside edge before bringing the hand to
      // the face. A direct sweep crosses the stone or the ballast.
      const w = flex(p.handle.load, 0, .65), arc = sin(PI * pinch)
      target.x += s * w * (stone ? .18 : .066) * arc
      if (!stone) target.y += w * .062 * arc
      target.z += mix(.153, stone ? -.16 : -.076, w) * arc
    } else if (clipGrip) target.z += .097 * sin(PI * pinch)
    else if (!nearLine) {
      // Fold the arm down beside the temple before coming in under
      // the lenses. A direct path from streamline puts the entire
      // palm over both eyes on approach and again on release.
      const arc = sin(PI * pinch * pinch)
      target.x += s * .183 * arc
      target.y -= .043 * arc
      target.z += .092 * sin(PI * pinch)
    }
    if (nearLine) {
      target.x += s * .032 * sin(PI * pinch)
      target.z -= .078 * sin(PI * pinch) * high
    }
    if (clipGrip && correction && !doff) target.add(correction)
  }
  // Unload sideways, then draw the hands towards the torso. Keep
  // this clear of the separate release for an interrupted entry.
  if (p.handle && (reach || p.handle.returning)) {
    const away = sin(PI * p.handle.load) * (1 - pinch)
    target.x += s * .16 * away
    target.z -= .14 * away
  }
  if (p.rideBlend && p.up && reach) {
    const exit = sin(PI * reach) * p.rideBlend
    target.z -= .19 * exit
    target.x += s * .12 * exit
  }
  if (doff > 0) {
    const edge = body.facegear.position
    // Head straight for the wrist position that puts the index on the rim. A
    // rougher aim leaves the contact passes to jerk the hand over at the end.
    const rim = Head.point(V(-.142 + edge.x - .044 * lift, .684 + edge.y - .04 * lift, .262 + edge.z - .106 * lift))
    const arc = (pool && remove > .84 ? .016 : .092) * sin(PI * doff)
    toRim = rim.clone().sub(target).multiplyScalar(1 - doff)
    toRim.z -= arc
    // Stay on the frame until it is off the face, then leave without a tug.
    // Beside a pool wall leave sooner, while there is room for the elbow.
    toRim.multiplyScalar(remove < .5 ? 1 - lift : pool ? flex(remove, .86, .93) : flex(remove, .9, 1.16))
    target.lerp(rim, doff)
    if (correction) target.add(correction)
    target.z += arc
  }
  if (ok > 0) {
    // Bring the circle forward of the shoulder, clear of the cheek.
    // When this shoulder is against the gutter, reach along the rim
    // instead of folding the wrist back against the face.
    const rail = p.lane?.side === 1 ? p.lane.landing : 0
    const arc = sin(PI * ok)
    pole.lerp(V((p.answering ? .35 : pool ? .24 : .72) + .26 * arc, -1, .23), ok)
    // Leave a strip of open water between the raised forearm and the
    // shoulder. At a lane edge keep the hand inside the gutter.
    const span = pool ? 0 : .034
    // The safety answers just beside the cheek with the elbow under the
    // hand. The athlete reaches farther to present the sign to the judges.
    const mark = p.answering ? V(.304, .596, .212) : V(.209 + span - .112 * rail, .628, .407 + .121 * rail)
    mark.x += .011 * sin(time * 2)
    mark.y -= .012 * cos(time * 2.4)
    target.lerp(mark, ok)
    target.z += .063 * arc
    target.x += .042 * arc
  }
  if (p.lane?.outward && !p.lane.pivot) {
    // Keep the lowered arm and the signalling hand on the pool side.
    const { outward, distance } = p.lane
    const near = 1 - flex(p.drift, 0, .36)
    // Above the deck the wrist can reach over the gutter. Keeping the
    // underwater clearance here breaks the grip on the far-wall lift.
    const intrusion = target.dot(outward) + .221 - distance - .24 * doff
    target.addScaledVector(outward, -near * .037 * Math.log1p(Math.exp(intrusion / .037)))
    const wall = near * (1 - flex(distance, .38, .86))
    if (remove < .84) target.z += wall * .045 * sin(PI * doff)
    pole.lerp(V(s * .58, -1, .07), wall)
    // The hand can pass above the lip but the lower elbow must stay
    // in the lane. Lead it away from the wall as the wrist lifts.
    if (doff && p.lane.side === s) {
      const clear = .16 + .66 * lift + .27 * flex(remove, .88, 1.12) + .4 * pulse(remove, .1, .3, .34, .56)
      pole.addScaledVector(outward, -clear * wall * doff)
    }
  }
  if (deck) {
    target.lerp(p.lane.wrist, deck)
    // Lift the fingertips clear of the gutter before the elbow drops.
    target.y += .128 * sin(PI * deck) * (1 - p.drift) * (1 - .68 * doff)
    target.z += .047 * sin(PI * deck) * (1 - doff)
    target.addScaledVector(p.lane.outward, -.05 * sin(PI * deck))
    const elbowGuide = V(0, -1, 0).addScaledVector(p.lane.outward, .09).addScaledVector(p.lane.rail, .08)
    // Below the rim, lead the reach with a dropped elbow. Let it
    // float clear of the wall only once the hand is on the gutter.
    elbowGuide.lerp(V(s * .33, -.95, .29), flex(p.lane.climb, .04, .92))
    pole.lerp(elbowGuide, deck)
  }
  const launch = p.lane?.jump
  if (launch?.wrist) {
    const lift = sin(PI * launch.arms)
    target.lerp(launch.wrist.clone().multiply(V(s, 1, 1)), 1 - launch.arms)
    target.x += s * .135 * lift
    target.z += .165 * lift
    pole.lerp(V(s * .54, -.87, -.22), 1 - launch.arms)
  }
  if (aside) target.add(aside)
  // Smoothly saturate the reach and leave a few degrees of elbow flex.
  const u = target.sub(origin)
  const A = hi.length,
    B = mid.length,
    L = A + B - 0.0009
  const intended = u.length()
  const len = Math.max(0.085, L - 0.015 * Math.log1p(Math.exp((L - intended) / 0.015)))
  u.normalize()
  const wrist = origin.clone().addScaledVector(u, len)
  pole.addScaledVector(u, -pole.dot(u)).normalize()
  const along = (A * A - B * B + len * len) / (2 * len)
  const elbow = origin
    .clone()
    .addScaledVector(u, along)
    .addScaledVector(pole, sqrt(Math.max(0, A * A - along * along)))
  const d = elbow.clone().sub(origin).normalize()
  const fore = wrist.clone().sub(elbow).normalize()
  // Travel equal angles through the switch between treading and a pull.
  // A normalized linear blend whips through the middle of a wide turn.
  const swimming = p.drift ? flex(p.trim, .48, .97) * p.drift : 0
  const paddleStroke = swimming ? surfaceStroke(p.f, s, p.bank) : null
  if (paddleStroke) {
    if (swimming === 1) {
      d.copy(paddleStroke.upper)
      fore.copy(paddleStroke.fore)
    } else {
      d.applyQuaternion(q().slerp(align(d, paddleStroke.upper), swimming))
      fore.applyQuaternion(q().slerp(align(fore, paddleStroke.fore), swimming))
    }
    elbow.copy(origin).addScaledVector(d, A)
    wrist.copy(elbow).addScaledVector(fore, B)
  }
  if (unload > 0) {
    // With the fingers off the line there is no fixed wrist target.
    // Continuing the grip solve as the shoulder passes the cable
    // used to fold the elbow through the ribs and snap it back out.
    // Let the elbow lead a single arc into the first upward reach.
    // Let go upright in FIM, the hand is at the hip already and needs no arc.
    // A higher shoulder needs more time to draw the wrist away.
    const lead = p.reverse.turned ? .14 : .107
    const free = p.pull && p.reverse.turned ? 0 : pulse(unload, 0, lead, .24, .44)
    const upper = offLine.upper(unload / .44), lower = offLine.lower(unload / .44)
    d.applyQuaternion(q().slerp(align(d, upper), free))
    fore.applyQuaternion(q().slerp(align(fore, lower), free))
    elbow.copy(origin).addScaledVector(d, A)
    wrist.copy(elbow).addScaledVector(fore, B)
  }
  const sideAxis = V(s, 0, 0)
  const humerus = align(sideAxis, d).multiply(align(hi.unit, sideAxis))
  // Point the elbow hinge perpendicular to the actual bend plane. Merely
  // aiming the upper arm leaves the sleeve free to rotate inside out.
  // A nearly straight arm has no bend plane to follow, so ease in with the
  // elbow as the hand comes down to the float.
  const supportHinge = p.safety ? rim : Math.max(rim, (1 - slip) * (1 - p.unhook) *
    Math.max(p.gripFrame && s < 0 ? smooth((pose - .7) / .28) : 0,
      Math.max(smooth((pose - .66) / .28), .76 * flex(p.arrival, .2, .5)) * flex(d.angleTo(fore), .3, .95)))
  if (supportHinge > 0) {
    const normal = d.clone().cross(fore).normalize()
    const current = arm.hinge.clone().applyQuaternion(humerus)
    const correction = atan2(d.dot(current.clone().cross(normal)), current.dot(normal))
    humerus.premultiply(around(d, correction * supportHinge))
  }
  hi.set(origin, humerus)
  // Let go of the float while the forearm still points toward it.
  const resting = smooth((pose - 0.64) / 0.33) * (1 - release) * (s < 0 && !pool && !p.safety ? 1 : 0)
  const ending = p.pull ? Math.max(flex(p.f % .5, .199 + p.carry, .257 + p.carry),
    p.reverse && !retained ? pulse(p.reverse.age, 0, .12, .5, .8) : 0) : 0
  const peel = Math.max(spent, ending)
  const wrap = p.stoneRide ? grip * (1 - flex(p.stoneRide.catch, 0, .33)) : p.lineTrail ? mix(grip, grip * grip, p.lineTrail) : grip
  const closing = rideGrip ? flex(brace, .91, 1) : catching ? Math.max(retained, flex(brace, .97, 1)) * (1 - p.reverse.loosen) :
    (p.pivotPalm && !p.bare ? flex(brace, .805, 1) : p.brace ? flex(brace, .94, 1) : 1) * (1 - (p.plant?.fingers || 0))
  // Feather the returning palm through the water, relaxing the fingers
  // just before the thumb rotates into the next catch.
  const freePalm = p.lineTrail * (1 - p.freefall) * (1 - pinch) * (1 - brace)
  const recoveryPalm = freePalm ? pulse(handCycle, .58, .744, .827, .985) * freePalm : 0
  // Relax the fingers as they clear the line. Straighten them once
  // the wrist levels out alongside the thigh.
  const uncurl = freePalm ? pulse(handCycle, .261, .321, .36, .478) * freePalm : 0
  // A hand gliding ahead of the crown hangs in a loose curve.
  const loose = freePalm ? pulse((handCycle + .25) % 1, .02, .15, .22, .31) * freePalm : 0
  const closed = wrap * .96 * (1 - reach) * (1 - fingersOff) * (1 - (stone ? .94 : .14) * bearing) * (1 - brace)
  let curl = clamp(
    closed * (1 - peel) +
      pinch * 0.83 +
      doff * .56 +
      tag * 0.53 +
      brace * (lineFrame ? .99 * closing : .76) +
      0.112 * resting + .085 * leadHand + .11 * recoveryPalm + .118 * uncurl + .13 * loose +
      .56 * carrying * (1 - doff) + (p.scooter ? .97 : 0) + .24 * returning * (1 - hold),
  )
  // The last haul can still be under way as the plate comes up. That hand
  // stays closed and runs down the line to its station.
  if (s > 0 && p.pull && p.brace && !p.plant?.age) curl = Math.max(curl, .96 * hold * grip * (1 - peel) * (1 - fingersOff))
  // The free hand passes the shoulder during a short turn. Let the
  // fingers trail until the wrist finishes its wait outside the mask.
  // Otherwise they close on empty water and go through the cable.
  if (s > 0 && p.reverse?.meets) curl *= 1 - .81 * pulse(p.reverse.age, .9, 1.16, 1.43, 1.565)
  // At the chest the no-fins swimmer is still folding the elbows.
  // Keep the hand in line with the forearm until the fingers point
  // forward, then bring them together in the final extension.
  const feather = p.frog ? pulse(p.f, .379, .521, .615, .72) * pulling(p, s) : 0
  const point = fore.clone().lerp(V(-s * 0.052, 1, 0.027), p.scooter ? 0 : high * (.78 - .32 * feather))
  if (launch?.wrist) {
    // The first knuckles clear the rubber, the last two hook the lip.
    const rest = 1 - smooth(launch.arms / .36)
    point.lerp(V(-s * .04, .50, 1), rest)
    curl += .19 * rest
  }
  const paddle = p.balance * (!p.scooter && (p.safety || s > 0) ? 1 - Math.max(pinch, ok) : 0)
  if (paddle) point.lerp(V(s * .26 * sin(p.paddle), -.07, 1), .34 * paddle)
  if (p.drift) point.lerp(V(s * 0.18 * sin(2.83 * time), -0.072, 1), 0.39 * (1 - p.trim) * p.drift)
  if (p.trim) point.lerp(V(-s * 0.18, 0.93, 0.33).applyQuaternion(Spine2.q), 0.47 * p.trim * (1 - swimming))
  const softCatch = freePalm ? freePalm * pulse(windup, .044, .125, .13, .175) : 0
  const grasp = hold || softCatch ? mix(hold, 1, .166 * softCatch) *
    (1 - .62 * pulse(p.f % .5, .212 + p.carry, .278 + p.carry, .30 + p.carry, .365 + p.carry)) : 0
  if (grasp > 0) point.lerp(V(-s * .86, .054, .508), grasp)
  if (pinch > 0) point.lerp(V(-s * 0.68, 0.72, -0.13).applyQuaternion(Head.q), pinch)
  if (doff > 0) {
    // The fingers trace the rim while the elbow opens. Let the wrist
    // straighten as the seal clears the nose and the mask moves away.
    const alongRim = V(.62, .71, -.39)
    if (p.lane?.shoulderTurn) alongRim.applyAxisAngle(Y, p.lane.shoulderTurn)
    point.lerp(alongRim, (.735 - .365 * lift) * doff)
  }
  if (ok > 0) {
    // Settle the wrist behind the raised palm. The fingers reach the
    // sign first and the trailing elbow straightens into it.
    const arc = sin(PI*ok)
    point.lerp(V(.015+.08*arc, .995, .048-.13*arc), flex(ok,.07,.99))
  }
  if (s < 0 && p.style === 'static') point.lerp(V(-.64, .51, -.58), .72 * pulse(p.response, .055, .32, .46, .82) * (1 - pose))
  // Let the elbow carry the reach. A fixed palm direction forces the wrist
  // sideways as the body turns past the tag, especially with a short pull.
  if (tag > 0) point.lerp(fore.clone().lerp(V(0.11, 0.96, 0.22), 0.28), tag)
  if (brace > 0 && !catching) point.lerp(V(-0.52, 0.2, 0.83), brace)
  if (carrying > 0) point.lerp(V(0.16, 0.77, 0.6), 0.27 * carrying)
  if (skimIn) point.lerp(fore, .85 * skimIn)
  if (leadHand) point.lerp(V(-.82, .27, .5), leadHand * .29)
  point.normalize()
  // Parallel transport from a forward palm instead of projecting an arbitrary
  // pole onto the wrist. The projection could flip through 180° in recovery.
  // A stowed tag hand lies with its thumb along the ribs in every rig.
  let twist = -s * (1 - high) * (1 - pose) * mix(p.bare ? 0.5 : p.pull ? 1.12 : 1.3, .5, s < 0 && p.plant?.stow || 0)
  if (launch) twist *= launch.arms
  if (paddle) twist += s * paddle * .38 * cos(p.paddle + (s < 0 ? .67 : 0) + .23)
  // Set the palms outwards during the catch. On recovery turn
  // the hands edge-on beside the ribs before sliding them forward.
  const scull = p.frog ? pulling(p, s) * (1 - pinch) * (1 - tag) * (1 - brace) : 0
  if (scull) twist += s * scull * (.29 * pulse(p.f, .014, .083, .108, .19)
    - .328 * pulse(p.f, .123, .195, .218, .3) - 1.16 * pulse(p.f, .319, .445, .522, .745))
  if (p.lineTrail) {
    // Start rotating the forearm while the hand is still reaching.
    // A last-instant half turn at the rope looks like a wrist flick.
    const ahead = (p.f + (s < 0 ? .12 : .62)) % 1
    twist -= s * (.53 * recoveryPalm + .57 * returning)
    if (s > 0 && p.tension) twist -= .72 * pulse(p.f, .33, .487, .488, .537) * p.tension
    twist -= s * .94 * pulse(ahead, 0, .116, .178, .225) * p.lineTrail *
      (1 - p.freefall) * (1 - pinch) * (1 - brace)
  }
  twist = mix(twist, -s * 1.51, grasp)
  twist = mix(twist, -s * 2.93, pinch)
  // Oppose the thumb below the lens. The support hand rolls inward to
  // trap the rim between the index and thumb, then keeps that grip.
  twist = mix(twist, .92 + (p.lane?.shoulderTurn || 0), doff) + .54 * carrying
  // Open the circle towards the officials along the deck even when
  // the wall is on the signalling side of the body.
  if (ok) {
    // The circle now sits diagonally across the palm. Turn the wrist
    // farther toward the deck to keep the opening visible at the wall.
    // Open the palm as the shoulders turn across the far gutter.
    const wall = p.lane?.side === -1 ? p.lane.landing : 0
    const roll = pool ? mix(.49, .11, wall) : .097
    twist += ((p.lane?.shoulderTurn || 0) - roll - .045 * sin(time * 3.8) + p.signalRoll) * ok
  }
  if (p.drift) twist += s * .31 * cos(2.83 * time + (s > 0 ? 1.5 : 0)) * p.drift * (1 - p.trim)
  if (leadHand) twist = mix(twist, -.85, leadHand * (1 - flex(pose, .72, 1)))
  if (p.scooter) twist = 0
  else if(p.safety && s<0) twist+=.44*cos(p.paddle+.31)*(1-pose)*(1-p.watch)
  // Change the reference meridian near the face. This avoids the
  // antipodal direction as the wrist rolls back to unseal the mask.
  const ref = V(0, pose * 0.89, 1).normalize()
  const radial = V(-s, 0, 0).applyQuaternion(align(ref, point)).applyAxisAngle(point, twist)
  const palm = frame(point, radial)
  if (unwind) palm.premultiply(q().slerp(unwind, pinch))
  if (scull) palm.multiply(around(X, -s * scull * (pool ? .29 : .43) * pulse(p.f, .035, .128, .184, .235)))
  const loaded = hold && p.rope ? flex(hold, .84, 1) * lineGrip * (1 - flex(handCycle, .184 + p.carry, .218 + p.carry)) *
    (1 - thumbOff) : 0
  if (hold && p.rope) {
    // Align the closed palm with the rope. Use the eventual grip as
    // the reference even on approach so the wrist rolls in smoothly.
    const axis = p.rope.axis.clone().multiplyScalar(p.rope.axis.y > 0 ? 1 : -1)
    const closed = V(-s * .86, .054, .508).normalize()
    const across = V(-s, 0, 0).applyQuaternion(align(Z, closed)).applyAxisAngle(closed, -s * 1.51)
    const correct = align(across, axis)
    correct.premultiply(around(Y, purchase))
    correct.premultiply(diagonal).premultiply(p.rope.tilt)
    palm.premultiply(q().slerp(correct, hold * lineGrip))
  }
  if (paddleStroke) {
    const thumb = V(-s, 0, 0).applyQuaternion(align(Y, fore))
      .applyAxisAngle(fore, s * paddleStroke.roll)
    const catchPose = frame(fore, thumb).multiply(around(X, -s * paddleStroke.flex))
    palm.slerp(catchPose, swimming)
  }
  if (bearing) {
    const across = stone ? Y : p.handle.axis.clone().multiplyScalar(-s)
    const direction = stone ? V(-.151 * s, .31, 1).normalize() : Z.clone().applyAxisAngle(X, barRoll)
    palm.slerp(frame(direction, across), bearing)
  }
  // Let go upright, the hand has half a turn to make. Take it the way round
  // the forearm, never across it.
  const upright = catching && unload > 0 && (p.reverse.turned ?? 0) || 0
  if (lineFrame) {
    if (p.pivotPalm) {
      // Roll the thumb towards the head first. Blending directly to
      // the resting palm can flip as the wrist passes a half turn.
      // In FIM the elbow folds close to the ribs on the way off the
      // plate. Bias the thumb out toward the shoulder as the forearm
      // approaches vertical, giving the palm the full release to unwind.
      const lift = p.pull && p.up
      const guide = frame(fore, lift ? V(-.5, 1, .2) : Y)
      palm.slerp(guide, flex(brace, 0, lift ? .6 : .62)).slerp(lineFrame, flex(brace, lift ? .15 : .32, 1))
    } else {
      // Release thumb rotation before the cable passes behind the hand.
      const follow = upright && !p.pull ? (p.bare ? .31 : .33) : .29
      const weight = unload > 0 ? 1 - smooth(unload / follow) : flex(brace, catching ? .08 : .28, 1)
      if (unload > 0 && upright > 0) palm.slerp(frame(fore, V(1, 0, 0)), upright * flex(weight, 0, .5))
      palm.slerp(lineFrame, mix(weight, flex(weight, .3, 1), upright))
    }
  }
  // Let the wrist settle through the first catch. The shoulder can
  // still be rotating after the whole-body pivot has finished.
  if (p.firstPull && !tag) {
    const bend = Math.asin(clamp(fore.dot(X.clone().applyQuaternion(palm)), -1, 1))
    const excess = bend - clamp(bend, -.48, .48)
    if (excess) palm.multiply(around(Z, -excess * p.firstPull))
  }
  const contactAmount = p.gripFrame ? resting : 0
  if (deck) {
    const { outward, rail, grip } = p.lane
    const toward = outward.clone().multiplyScalar(cos(grip)).addScaledVector(rail, sin(grip))
    const across = rail.clone().multiplyScalar(cos(grip)).addScaledVector(outward, -sin(grip))
    // Pass through a thumb-up release. A direct half-turn of the palm
    // can choose opposite arcs on consecutive frames as the elbow drops.
    const openHand = frame(V(s * .82, .38, .42).normalize(), V(-s * .3, .68, .66))
    const onLedge = frame(toward, across).multiply(around(X, s * .11 * rim))
    // On its way up to the goggles or the sign the hand turns in one move.
    const upward = palm.clone().slerp(onLedge, deck)
    palm.slerp(openHand, flex(deck, 0, .55))
    palm.slerp(onLedge, flex(deck, .55, 1))
    palm.slerp(upward, smooth((s < 0 ? remove : signal) / .15))
  }
  const nosing = unwind ? pinch * (1 - p.unwind) : 0
  if (deck || lineFrame || scull || bearing || doff || ok || nosing) {
    // Let the fingers slide up the timing pad without folding the hand
    // back on itself. Soften side bend separately as the elbow leads
    // away from the rim toward the mask or OK signal.
    const influence = flex(lineFrame ? brace : Math.max(deck, doff, ok, scull, bearing, nosing), 0, .1) *
      (stone ? 1 : 1 - flex(bearing, .97, 1))
    const local = fore.clone().applyQuaternion(palm.clone().invert())
    const bend = atan2(local.x, local.y)
    const spare = Math.max(0, Math.abs(bend) - (bearing ? .33 : .22))
    const give = doff && !pool ? .11 : .166
    const excess = Math.sign(bend) * (spare - give * Math.tanh(spare / give))
    palm.multiply(around(Z, -excess * influence))
    const fold = atan2(local.z, local.y * cos(excess * influence) + local.x * sin(excess * influence))
    // The hand trails the forearm on its way up and settles upright with it.
    const extra = Math.max(0, Math.abs(fold) - (bearing || rideGrip ? .425 : ok ? .47 : .57))
    if (extra > 0) palm.multiply(around(X, Math.sign(fold) * (extra - .15 * Math.tanh(extra / .15)) * influence))
  }
  // Turn the open palm into its landing plane before the elbow comes
  // underneath. Only the fingers wait for contact to close on the tube.
  let facing = contactAmount
  if (s < 0 && p.gripFrame && !p.safety && !pool) {
    if (p.arrival && !p.drift) facing = flex(pose, .34, .955) * (1 - release)
    else if (p.snorkel && p.drift)
      facing = Math.max(facing, p.snorkel * (1 - flex(p.drift, .14, .55)))
  }
  if (facing > 0) {
    const radial = V(-0.29, 0.054, 0.956).normalize()
    const contact = frame(restingAxis, radial).premultiply(p.gripFrame)
    palm.slerp(contact, facing)
  }
  // Lead with the knuckles from the start of the reach. Keep the hand
  // in line with the forearm while allowing it to roll onto the tube.
  if (leadHand && release < 1) {
    const follow = flex(leadHand, .01, .59) * (1 - flex(pose, .62, .90)) * (1 - release)
    const along = Y.clone().applyQuaternion(palm)
    const bend = along.angleTo(fore)
    if (bend > .15) palm.premultiply(q().slerp(align(along, fore), follow * (1 - .15 / bend)))
  }
  if (s < 0 && tag > 0 && !p.reverse && (p.tab || p.tagCarry)) {
    // The same hold on the card from whichever side the arm comes in. The hand
    // turns into it on the way, and with the body again once the card is out.
    const kept = flex(tag, .15, .85) * (p.tagCarry ? p.tagCarry.kept : 1)
    palm.slerp(cardFrame(body).multiply(palmOn(p.tagCode)), kept)
    // It stays in line with the forearm. The arm does the reaching, not the wrist.
    const straight = fore.clone().applyQuaternion(palm.clone().invert())
    const bent = Math.acos(clamp(straight.y, -1, 1)), spare = Math.max(0, bent - .30)
    if (spare) palm.multiply(around(V(straight.z, 0, -straight.x).normalize(), (spare - .11 * Math.tanh(spare / .11)) * flex(tag, 0, .3)))
  }
  const handQ = palm.clone().multiply(arm.bind)
  const pronation = align(mid.unit.clone().applyQuaternion(handQ), fore).multiply(handQ)
  mid.set(elbow, pronation)
  lo.set(wrist, handQ)
  arm.end.position.copy(wrist)
  arm.end.quaternion.copy(palm)
  arm.mount.position.copy(wrist).addScaledVector(fore, -0.048)
  arm.mount.quaternion.copy(frame(fore, X.clone().applyQuaternion(palm)))
  // Uncurl the fingers to clear the tube before drawing the hand in.
  // The same motion runs in reverse when arriving back at the buoy.
  const skim = s < 0 && !pool && !p.safety ? Math.max(pulse(p.drift, 0, 0.16, 0.22, 0.58),
    p.duck ? .38 * pulse(p.duck.time, .088, .19, .24, .41) : 0) : 0
  const scoop = p.trim * (0.5 + 0.5 * sin(p.phi - 0.54))
  const ropeGrip = Math.max(hold, retained, rideGrip ? closing : catching ? flex(brace, .90, 1) * (1 - p.reverse.loosen) :
    p.brace && !p.reverse ? p.pull && p.pivotPalm ? brace : flex(brace, .82, 1) : 0)
  const bar = stone ? 0 : bearing
  const openGrip = bar ? Math.max(flex(pinch, 0, .12), flex(intended - len, 0, .043),
    1 - flex(p.handle.load, .965, 1)) : 0
  arm.seated = p.plant && s > 0
  // Clear of the line the thumb falls back in as the hold fades. Left open to
  // the end, it would snap shut in the one frame in which the hold runs out.
  arm.leaving = arm.seated && p.pivotPalm ? Math.max(1 - flex(brace, .84, .99), p.plant.thumb) * flex(brace, 0, .3) :
    catching ? 1.15 * p.reverse.thumb * brace : hold * Math.max(.9 * thumbOff, .4 * freed)
  // While the four fingers ease open, the thumb keeps its loaded shape.
  // It would cross the line on the way to its open pose.
  // The last pull rolls onto the turning grip. Let the index uncurl
  // a few degrees before the other fingers and curl last over the line.
  // Roll the thumb off before the palm follows the tag.
  if (tagDraw) arm.leaving += hold * Math.max(.32 * flex(handCycle, .178, .245), .27 * flex(reach, .23, .62))
  arm.indexEase = s > 0 && atPlate ? .055 * pulse(reach, .08, .22, .76, .96) : 0
  // Loosen the index finger as the palm rolls off the line.
  if (p.reverse?.meets && s > 0) arm.indexEase += .10 * hold * pulse(p.reverse.age, 1.38, 1.46, 1.56, 1.68)
  arm.eased = spent
  arm.hook = closed * (peel - ending)
  fingers(arm, palm, open, curl, unwind ? pinch * p.clipPinch : pinch, ok, high, face, contactAmount, skim, scoop, rim, ropeGrip, bar, openGrip,
    stone ? bearing : 0, time, s < 0 ? remove : 0, p.brace && s > 0 ? loaded * (1 - brace) : loaded, p.lane?.side === 1 && !!p.lane.landing, p.lowering)
  if (p.pull && !tries) {
    const rest = onThigh(body, arm, (1 - clamp(hold)) * p.laps)
    if (rest) return arms(body, arm, p, correction, pass, rest, 1)
  }
  if (p.plant?.age && tries < 7) {
    const push = pastThighs(body, arm, p.plant.age)
    // Moving out can bring more of the hand beside the leg. Give way at the
    // pace of an arm, never from one frame to the next.
    if (push && push.length() > .0004) return arms(body, arm, p, correction, pass,
      push.add(aside ?? V()).clampLength(0, s < 0 ? .36 * flex(p.plant.age, .5, 1.2) : 1), tries + 1)
  }
  // Follow the clip exactly while the fingers hold it, no longer.
  const holding = unwind ? p.clipPinch : 1
  const near = toClip ? 0 : .4
  if (clipGrip > near && holding && pass < 2) {
    const [thumb, index] = arm.fingers
    const grip = thumb.at(-1).to.clone().lerp(index.at(-1).to, .5)
    const offset = contactPoint.clone().sub(grip)
    if (toClip) offset.sub(toClip)
    offset.multiplyScalar(flex(clipGrip, near, 1) * holding)
    if (correction) offset.add(correction)
    return arms(body, arm, p, offset, pass + 1, aside, tries)
  }
  // Re-solve for the curved index finger as the wrist rolls into contact.
  // The sled holds the shoulder farther back in variable weight. Ease in
  // the extra passes at full reach to avoid a jerk on release.
  const extended = p.rideBlend && (p.style === 'bi' || p.mono)
  // On a rope pivot guide the hand farther into the lift so that it
  // does not snap back as the elbow begins to fold.
  // Let the free arm swing into range before pulling the fingertips to the tab.
  const releaseAt = p.plant?.age ? .38 : p.pivotPalm ? .55 : atPlate ? .85 : .72
  if (tag > releaseAt && p.tab && pass < (extended ? 12 : 4)) {
    const ease = smooth((tag - releaseAt) / (1 - releaseAt))
    // Spread the final correction over all four passes. Keep this curve
    // for the whole FIM reach. The other hand can change from a short
    // catch to a brace while these fingertips are already moving.
    const gain = atPlate ? 1 - (1 - .995 * ease) ** .25 : .74 * ease
    const offset = p.tab
      .clone()
      .sub(inGrip(palm).add(wrist))
      .multiplyScalar(gain * (1 - (p.reverse?.withdraw || 0)))
    if (pass >= 4) offset.multiplyScalar(smooth((tag - .77) / .23) ** 4)
    if (correction) offset.add(correction)
    return arms(body, arm, p, offset, pass + 1, aside, tries)
  }
  // The wrist is registered now. Only the final pose needs a pinch.
  if (s < 0 && !p.reverse && (p.tagCarry || p.tab && tag))
    gripTag(arm, palm, cardFrame(body), p.tagCode, p.tagCarry, flex(tag, .3, .85), p.tagClose ?? 1)
  if (doff > 0 && pass < (p.lane?.side === s ? 4 : 3)) {
    const fix = smooth((remove - 0.19) / 0.215) * (pool ? doff : 1 - smooth((remove - 0.86) / .26))
    if (fix > 0) {
      const edge = maskContact(body).applyQuaternion(body.facegear.quaternion).add(body.facegear.position)
      edge.applyQuaternion(body.head.quaternion).add(body.head.position)
      const offset = edge.sub(arm.fingers[1][1].pos).sub(toRim)
      offset.multiplyScalar(pool || pass < 2 ? fix : fix * lift)
      // Decay the accumulated correction as well. Otherwise three
      // contact passes can hold the goggles in place until the last
      // few frames of the downward sweep from the pool wall.
      if (correction) offset.addScaledVector(correction, pool ? doff : 1)
      arms(body, arm, p, offset, pass + 1, aside, tries)
    }
  }
}

// The card in its slot, in the axes of the body.
const cardFrame = (body): T.Quaternion => body.root.quaternion.clone().invert().multiply(around(X, .12))
// From the wrist to the middle of the pinch.
const inGrip = (palm: T.Quaternion) => tagPinch.clone().applyQuaternion(palm)
// Close the hand on the card. From then on the card belongs to the hand, and the two
// sides of the pinch stay on it wherever the arm goes.
function gripTag(arm: Limb, palm: T.Quaternion, plane: T.Quaternion, code: string | undefined, carry: TagCarry | null | undefined, shaped: number, close: number) {
  if (carry) arm.card = { turn: plane.slerp(palm.clone().multiply(inHand(code)), carry.held), at: inGrip(palm).add(arm.lo.pos) }
  function pointTo(parent: Joint, bone: Joint, direction: T.Vector3, weight: number) {
    // Each joint is a hinge on the one before it, so that no bone rolls about itself.
    const target = align(bone.unit.clone().applyQuaternion(parent.q), direction.normalize()).multiply(parent.q)
    bone.child(parent, bone.q.clone().slerp(target, weight))
  }
  const [thumb] = arm.fingers, open = 1 - close
  for (let j = 1; j < 5; j++) for (let k = 0; k < 3; k++) {
    // On its way the hand is a little more open, the index most of all.
    const direction = V(...tagHold[j - 1][k]).applyAxisAngle(X, -open * [.30, .22, .20, .18][j - 1] * (1 + .35 * k))
    pointTo(k ? arm.fingers[j][k - 1] : arm.lo, arm.fingers[j][k], direction.applyQuaternion(palm), carry ? carry.index : shaped)
  }
  // The pad comes down on the printed side last, and lifts off first as the card
  // folds away under it.
  const lift = .030 * open + (carry ? .055 * carry.open : 0)
  const pad = take.pad.clone().addScaledVector(take.out, lift).applyQuaternion(palm).add(arm.lo.pos)
  const [first, middle, last] = thumb, base = arm.lo.point(first.start)
  const out = take.out.clone().applyQuaternion(palm), way = pad.sub(base)
  // Three bones in an arc over the card. It is as deep as they are too long for the way.
  const arch = Math.acos(clamp((way.length() - middle.length) / (first.length + last.length), .3, .995))
  const lean = atan2((first.length - last.length) * sin(arch), middle.length + (first.length + last.length) * cos(arch))
  const hinge = V().crossVectors(way.normalize(), out).normalize()
  for (let k = 0; k < 3; k++)
    pointTo(k ? thumb[k - 1] : arm.lo, thumb[k], way.clone().applyAxisAngle(hinge, (1 - k) * arch - lean), carry ? carry.thumb : shaped)
}

// Art-direct the distal phalanges in palm space. Tip-to-tip contact
// between thumb and index is solved separately from a rope grip.
const pinchShape = [
  [
    [0.05, 0.82, -0.56],
    [-0.33, 0.51, -0.8],
    [-0.74, -0.22, -0.62],
  ],
  [
    [-0.81, 0.49, -0.31],
    [-0.79, -0.21, -0.59],
    [-0.012, -0.66, -0.76],
  ],
  [
    [-0.79, 0.23, -0.48],
    [-0.84, -0.41, -0.36],
    [0.15, -0.89, -0.032],
  ],
  [
    [-0.81, 0.09, -0.38],
    [-0.73, -0.51, -0.26],
    [0.12, -0.8, -0.15],
  ],
  [
    [-0.85, 0.21, -0.17],
    [-0.87, -0.32, -0.32],
    [0.12, -0.86, -0.31],
  ],
]
// Joint angles around the 42 mm rubber grip. The shorter outer
// digits have less purchase on the far side of the bar.
const barBend = [[.58, 1.60, .53], [.67, 1.24, 2.11], [.84, 1.21, 2.33], [.626, 1.24, 1.91], [.38, .8, 1.14]]
// Arch the fingers over the rubber pad and soften the last joint over
// the crown. The last number is the spread across the handle.
const floatBend = [
  [-.1135, .087, .14, .16],
  [-.1131, .044, .173, .057],
  [-.0249, .122, .216, 0],
  [-.0851, .114, .22, -.017],
  [-.086, .009, .048, -.038],
]
// The open side of the OK sign, middle through little finger. Segment
// directions in radians, from base to tip. The middle joint bends most.
// The outer fingers curl towards the palm, each in its own plane.
const signalFan = [
  { bend: [.01, .42, .655], spread: .187, inward: -.117 },
  { bend: [.12, .61, .865], spread: -.082, inward: .069 },
  { bend: [.065, .52, .76], spread: -.34, inward: .15 },
]
function fingers(arm, palm, open, curl, pinch, ok, high, head, contact, skim, scoop, rim, hold, bar, openGrip, edge, time, remove: number, loaded: number, nearWall: boolean, lowering: boolean) {
  const s = arm.side
  for (let i = 0; i < 5; i++) {
    const chain = arm.fingers[i]
    // The pads meet while the hand is travelling up. The last three
    // digits fan out a little later. Hold the seal until it drops.
    // On the way down the circle springs open first and the arm follows.
    const signal = ok ? flex(ok, i < 2 ? (lowering ? .2 : .076) : .03 * i, i < 2 ? .68 : 1) : 0
    const thumb = i === 0,
      index = i === 1
    // The last two fingers close after the middle finger. Let them
    // soften again, in sequence, when the mask returns to the water.
    const outer = i - 2
    const carrying = remove > .28 && outer >= 0 ? flex(remove, .3 + .04*outer, .54 + .072*outer) : 0
    const ease = carrying && outer > 0 ? flex(remove, 1.32 + .11*outer, 1.83 + .12*outer) : 0
    let parent = arm.lo
    for (let k = 0; k < 3; k++) {
      const bone = chain[k]
      const load = thumb ? loaded : loaded * (1 - arm.eased)
      const bend = (0.135 - 0.103 * high + 0.043 * open) * (k + 1) + curl * [0.84, 1.64, 2.16][k]
      // The index leads the reach. The shorter digits keep more curl.
      // The little finger is shorter. Reach around the far side of the
      // line before curling the tip, instead of closing through the cord.
      const wrap = hold && i === 4 ? hold * curl * [.62, .63, .16][k] * (arm.seated ? 1.3 : 1) : 0
      const angle = bend - wrap + (k + 1) * ((0.025 + i * 0.012) * scoop - (0.18 - i * 0.025) * skim)
      const desired = V((i - 2.2) * (0.06 - 0.121 * open), cos(angle), -s * sin(angle))
      if (thumb) {
        desired.set(0.41 - 0.212 * k + 0.28 * open, 1, -s * (0.41 - 0.12 * high))
        desired.x += skim * 0.22
        desired.lerp(V(0.24 - 0.48 * k, 0.84, -s * (0.92 - 0.26 * k)), Math.min(1, curl + arm.hook))
        // Let the line enter the web of the hand before opposing the thumb.
        if (hold) desired.applyAxisAngle(X, -s * (.34 * hold + .38 * sin(PI * hold)))
        // Let go of the line thumb first, so it slides out past it.
        if (arm.leaving) desired.applyAxisAngle(X, -s * arm.leaving)
        desired.z -= 0.176 * contact
        desired.lerp(V([.79,.69,-.089][k], [.32,.51,.98][k], -s * [.559,.485,.110][k]), signal)
      } else if (index) {
        desired.lerp(V([.745,.87,.367][k], [.618,-.164,-.84][k], -s * [.51,.53,.48][k]), signal)
      } else if (signal) {
        // The ulnar fingers retain a little more bend. Open the base
        // joints before the tips and let the little finger lag.
        const settle = .024*cos(4.1*time-.57*outer)
        const lift = flex(signal,.016*k,.88+.06*k)
        if (nearWall) {
          // With the elbow against the near wall, let the middle finger
          // curl inwards and the outer knuckles fan away from the face.
          const relax = [.28, .075, -.16][outer] + (.175 + .007*outer + settle)*k
          const spread = (.166-.222*outer) * (1-.085*k) + settle*.34
          desired.lerp(V(spread,cos(relax),-s*sin(relax)), lift)
        } else {
          const { bend, spread, inward } = signalFan[outer]
          const relax = bend[k] + settle * [0, 1, 1.6][k]
          desired.lerp(V(0,cos(relax),-s*sin(relax))
            .applyAxisAngle(Y, -s*inward).applyAxisAngle(Z, -spread-.34*settle), lift)
        }
      }
      if (carrying) {
        const close = [.61,1.58,2.14][k] + [.144,.146,.133][k]*outer -
          ease * outer * [.068,.128,.149][k]
        const offset = [.025,.097,.041][outer] - .034 * ease * outer
        desired.lerp(V(offset, cos(close), sin(close)), carrying)
      }
      if (contact > 0) {
        desired.x += contact * floatBend[i][3]
        const bend = floatBend[i][k] + (arm.gripCurl?.[i] ?? 0)
        desired.applyAxisAngle(X, contact * bend)
      }
      if (rim && !thumb) {
        const bend = [.225, .496, .802][k] + [0, .010, .049, .069, .126][i]
        desired.lerp(V((i - 2.2) * .033, cos(bend), -s * sin(bend)), rim)
      }
      if (edge) {
        // Follow the broad side of the slab with the pads of the fingers.
        desired.lerp(V(thumb ? .23 : (i - 2.2) * .03, 1, -s * (thumb ? .14 : i > 2 ? .11 : .21)), edge)
      }
      if (bar) {
        // Keep the hand open until the grip is within actual arm reach.
        const turn = mix(barBend[i][k], thumb ? .94 : -.27, openGrip)
        desired.lerp(V(thumb ? [.09, -.11, -.42][k] : (i - 2.2) * .03, cos(turn), -s * sin(turn)), bar)
      }
      if (load) {
        // Oppose the thumb and seat the three long fingers first.
        // Leave the shorter little finger on the side of the line.
        const angle = thumb ? [-.309,.295,.394][k] : [0,.231,.331,.127,.063][i]
        desired.applyAxisAngle(X, -s * angle * load)
      }
      if (arm.indexEase && index) desired.applyAxisAngle(X, s * arm.indexEase * (k === 0 ? .8 : 1))
      if (arm.cant && !thumb) {
        // On a diagonal grip the line crosses nearer the heel of the hand
        // below each knuckle. Open the index and close the outer fingers.
        desired.applyAxisAngle(X, -s * .38 * (i - 2.5) * arm.cant * mix(1.5 * hold, 1, load))
      }
      desired.normalize().applyQuaternion(palm)
      if (pinch > 0)
        desired
          .lerp(
            V(...pinchShape[i][k])
              .multiply(V(s, 1, 1))
              .normalize()
              .applyQuaternion(head),
            pinch,
          )
          .normalize()
      const worldAxis = bone.unit.clone().applyQuaternion(arm.lo.q)
      const quat = align(worldAxis, desired).multiply(arm.lo.q)
      // Roll from the base knuckle as the thumb comes across. Carry
      // that frame into the next two hinges. A separate rotation from
      // the palm at each joint spun the last segment by over 40°.
      if (load && k) {
        const along = bone.unit.clone().applyQuaternion(parent.q)
        quat.slerp(align(along, desired).multiply(parent.q), load)
      }
      if (signal && index && !k) quat.premultiply(around(desired, -.41 * signal))
      // Carry the hinge from the previous segment as the fingers fan
      // out. Keep the near-wall hand in its clearance pose.
      if (signal && k && !thumb && (index || !nearWall)) {
        const along = bone.unit.clone().applyQuaternion(parent.q)
        quat.slerp(align(along, desired).multiply(parent.q), signal)
      }
      bone.child(parent, quat)
      parent = bone
    }
  }
}

export function articulate(body, params) {
  const {
    style = 'bi',
    cycle = 0,
    time = 0,
    power = 0,
    flow = 0,
    turn = 0,
    pose = 0,
    eq = 0,
    reach = 0,
    mask = true,
    pool = false,
    up = false,
    remove = 0,
    signal = 0,
    rideBlend = 0,
    entry = 0,
    breath = 0,
  } = params
  const base = {
    style,
    lane: params.lane,
    finnedDepth: params.finnedDepth,
    learning: params.learning || 0,
    coil: params.coil || 0,
    reverse: params.reverse,
    laps: params.laps ?? 1,
    plant: params.plant,
    supportLoad: params.supportLoad || 0,
    balance: params.balance || 0,
    heave: params.heave || 0,
    idle: params.idle || 0,
    wash: params.wash,
    paddle: time * (body.safety ? 2.17 : 2.32) + .48 * sin(.81 * time) + .16 * sin(time * 1.41),
    contraction: params.contraction || 0,
    firstPull: params.firstPull || 0,
    easing: params.easing || 0,
    carry: params.haul?.carry ?? 0,
    effort: params.haul?.effort ?? .5,
    plateGrip: params.haul?.plateGrip ?? 0,
    tension: params.haul?.tension ?? 0,
    shortCatch: params.haul?.short,
    tone: params.haul?.tone ?? 0,
    haul: 0, follow: 0, stretch: 0, lead: 1,
    kick: params.kick || 0,
    duck: params.duck,
    drift: params.drift || 0,
    trim: params.trim || 0,
    bank: params.bank || 0,
    rest: params.rest || 0,
    snorkel: params.snorkel || 0,
    tuckHead: params.tuckHead || 0,
    finTuck: params.finTuck || 0,
    checkTag: params.checkTag || 0,
    lineSight: params.lineSight || 0,
    freefall: params.freefall || 0,
    pinchSide: params.pinchSide || 1,
    rope: params.rope,
    handle: params.handle,
    stoneRide: params.stoneRide,
    sledEntry: params.sledEntry,
    stepOff: params.stepOff || 0,
    unhook: params.unhook || 0,
    tab: params.tab,
    tagCarry: params.tagCarry,
    tagCode: params.tagCode,
    tagClose: params.tagClose,
    brace: params.brace,
    turnGrip: params.turnGrip,
    braceAxis: params.braceAxis,
    braceShift: params.braceShift ?? 0,
    pivotPalm: params.pivotPalm,
    pivotPole: params.pivotPole,
    lineHold: params.lineHold,
    glance: params.glance || 0,
    arrival: params.arrival || 0,
    leaveLine: params.arrival ? clamp((params.arrival - .09) / .18) : 0,
    harnessClearance: params.harnessClearance || 0,
    stopperClearance: params.stopperClearance || 0,
    acknowledge: params.acknowledge || 0,
    finish: params.finish,
    anchor: params.anchor,
    tubeBasis: params.tubeBasis,
    gripFrame: params.gripFrame,
    voice: params.voice || 0,
    safety: body.safety,
    scooter: !!params.scooter,
    tow: params.tow ?? 0,
    watch: params.watch || 0,
    escortTurn: params.escortTurn || 0,
    escortGlide: params.escortGlide || 0,
    focus: params.focus,
    attention: params.attention,
    response: params.response || 0,
    mouth: params.mouth || 0,
    rounded: params.rounded || 0,
    phi: TAU * cycle,
    f: cycle - Math.floor(cycle),
    time,
    power,
    flow,
    turn,
    pose,
    eq,
    reach,
    pool,
    up,
    remove,
    signal: signal * (1 - (params.handRelease || 0)),
    signalRoll: params.signalRoll || 0,
    answering: params.answering,
    lowering: params.handRelease > 0,
    rideBlend: style === 'sled' || style === 'stone' ? 1 : rideBlend,
    entry,
    breath,
    chest: params.chest,
    mono: style === 'mono',
    wave:
      style === 'mono'
        ? power * (1 + 0.14 * (params.kick || 0) * power) * (1 - 0.86 * turn) * (1 - pose + 0.49 * (params.trim || 0)) * (1 - entry) * (1 - reach)
        : 0,
    bare: style === 'bare',
    pull: style === 'pull',
  }
  const p: typeof base & {
    ebb?: number, coasting?: number
    legs?: number, blade?: number, shaped?: number, beat?: number, settle?: number
    lineTrail?: number, shoulderRoll?: number, hipRoll?: number, lengthen?: number, armStroke?: number, frog?: ReturnType<typeof frogPose>
    pivot?: number, gather?: number, fold?: number, unfurl?: number, surge?: number
    trunkPhase?: number, pelvis?: number, bladeLoad?: number, press?: number
    grasp?: number, tubePoint?: T.Vector3, unwind?: number, clipPinch?: number, clipPoint?: T.Vector3
  } = base
  // Depth fins shape every stroke to the load. Pools, sled rides, escorts and
  // the surface swim keep their own rhythm.
  const shaped = p.shaped = params.effort == null || p.safety ? 0 : (1 - p.drift) * (1 - pose)
  p.legs = p.blade = 1
  p.ebb = p.coasting = 0
  let pelvis = 1
  if (shaped) {
    const s = finStroke(cycle, power, params.effort, p.mono, p.learning)
    p.phi += shaped * s.shift
    p.wave *= mix(1, s.ribs, shaped)
    pelvis = mix(1, s.pelvis / s.ribs, shaped)
    p.legs = mix(1, s.legs, shaped)
    p.blade = mix(1, s.blade, shaped)
  }
  // The hips and the spine that steadies them have to fade as one, or the
  // eyes swing as the hand reaches for the plate.
  p.beat = p.mono ? 0 : shaped * power * p.legs * (1 + .3 * p.learning) * (1 - turn) * (1 - entry) * (1 - reach) ** 2
  // Unlock the knees and round the shoulders a little in freefall. The
  // body hangs in the flow instead of lying at attention.
  p.settle = shaped && p.freefall * shaped * (1 - turn) * (1 - reach) * (1 - .7 * power)
  // Finish the last long reach below the float so the buoy-side arm
  // can sweep around the tube, whichever hand made the last pull.
  p.lineTrail = p.pull && !p.drift
    ? (1 - turn) * (1 - pose) * (1 - entry) * (1 - reach) * (1 - flex(p.arrival, .08, .68)) : 0
  // Shoulder, rib cage and pelvis share the same hand phase. Ease into
  // a sustained glide instead of rocking continuously past the catch.
  const phase = p.f % .5
  const lead = p.lead = p.f < .5 ? 1 : -1
  const lineMotion = p.lineTrail * (1 - p.freefall) * (.42 + .58 * Math.max(p.flow, power))
  p.shoulderRoll = lineMotion * lead * (.36 - .116 * p.learning) * (1 - 2 * flex(phase, .064, .375))
  p.hipRoll = lineMotion * lead * (.131 - .069 * p.learning) * (1 - 2 * flex(phase, .145, .476))
  // Between two catches the load runs down the body: ribs, pelvis, legs.
  // Reaching then opens the ribs on the leading side into one long line.
  // A beginner hangs off the arm and leaves the trunk behind it.
  const work = lineMotion * power * (.62 + .55 * p.effort) * (1 - .38 * p.learning)
  p.haul = work * pulse(phase, .045, .135, .175, .315)
  p.follow = work * pulse(phase, .125, .245, .275, .46)
  p.stretch = p.shoulderRoll * (1 + .12 * p.tone)
  p.lengthen = lineMotion * (1 - .44 * p.learning) * (1 - pulse(phase, .006, .135, .204, .385))
  // Open water dolphin kick. The chest starts the wave, the pelvis
  // follows and only then does the carbon blade take the full load.
  // Gate the first wave on input, so a passive entry stays quiet.
  const swimming = p.mono && !pool && !p.drift && !p.safety
  if (p.bare && !p.drift && !p.safety) {
    const pivotTime = params.noFinsTurn
    // Fold over the tag before changing stroke phase. The feet
    // already have a head start on the first extension from the tuck.
    const parked = pivotTime != null && pivotTime >= .54 && pivotTime < 1.5
    // A freefall correction keeps both hands low throughout the kick.
    const legs = smooth(power / .89) * (1 - pose)
    const powered = legs * (1 - p.freefall)
    p.armStroke = powered * (pivotTime == null ? 1 : 1 - pulse(pivotTime, .06, .50, 1.36, 1.55))
    // The last kick runs out as the arm reaches for the plate. The legs
    // come over trailing, and gather again for the push.
    const resting = p.plant?.age ? 1 - flex(p.plant.age, .54, .91) :
      Math.max(flex(p.reach, 0, .75), pivotTime == null ? 0 : pulse(pivotTime, .05, .49, .54, .91))
    const effort = legs * (1 - .18 * p.freefall) * (1 - resting)
    // Between strokes the body rides its own speed. It stays taut while
    // the water is fast, then loosens and starts to drift as that ebbs.
    p.coasting = (1 - power) * (1 - pose) * (1 - turn) * (1 - entry) * (1 - p.freefall) * (1 - reach)
    p.ebb = (1 - p.flow) * p.coasting
    p.frog = frogPose(parked ? 0 : p.f, effort, pivotTime, p.kick, params.noFinsSpan, p.learning)
  }
  // Pull the thighs in before the heels. Resist the blade's inertia
  // until the legs unfold, even when Kick was pressed on the plate.
  const pivot = swimming ? params.pivot : null
  p.pivot = pivot
  p.gather = pivot == null ? 0 : pulse(pivot, .14, .73, .76, 1.32)
  p.fold = pivot == null ? 0 : pulse(pivot, .28, .87, .93, 1.52)
  if (params.gatherLoad && !p.drift) {
    p.gather += .42 * params.gatherLoad * (1 - p.gather)
    p.fold += .23 * params.gatherLoad * (1 - p.fold)
  }
  p.unfurl = pivot == null ? 1 : 1 - pulse(pivot, 0, .17, .8, 1.43)
  if (pivot != null) p.wave *= 1 - pulse(pivot, 0, .17, .51, 1.25)
  const anticipation = swimming ? params.preload || 0 : 0
  const start = p.duck?.time ?? 3
  p.surge = swimming ? (1 - pose) * (1 - reach) * (1 - turn) : 0
  p.trunkPhase = p.phi + p.surge * (.135 * sin(p.phi + .61) - .36 * anticipation)
    + (pool && p.mono ? .115 * sin(p.phi + .61) * power : 0)
  p.pelvis = p.wave * pelvis * (1 - .32 * p.learning) * (1 + .15 * p.surge + (pool ? .10 : 0)) + anticipation * .92 * flex(start, 1.71, 2.16)
  p.wave = p.wave * (1 - .21 * p.learning) * (1 + .22 * p.surge + (pool ? .115 : 0)) + anticipation * .99
  p.bladeLoad = swimming && p.duck ? 1 - .58 * (1 - flex(start, 2.09, 2.53)) * p.duck.blend : 1
  p.press = p.drift ? p.trim * pulse(p.f, .09, .29, .4, .6) : 0
  body.suit.uniforms.cheek.value = params.cheek || 0
  upperBody(body, p)
  // Use the same thumb/index contact solver as the nose clip. Follow
  // the lower elbow of the snorkel, including while seeking a replay.
  if (params.grasp && body.tube) {
    p.grasp = params.grasp
    p.tubePoint = V(.079,.013,.138).applyQuaternion(body.tube.quaternion).add(body.tube.position)
      .applyQuaternion(body.head.quaternion).add(body.head.position)
  }
  if (body.clipMount) positionClip(body, p, params.unclip || 0)
  const lift = peelProgress(remove)
  const slack = strapSlack(remove)
  body.facegear.visible = mask
  body.suit.uniforms.masked.value = mask ? 1 - lift : 0
  const frame = lift || body.facegear.position.y ? peelFrame(lift, !!body.kit.optic) : null
  if (frame) {
    body.facegear.position.set(frame.x,frame.y,frame.z)
    body.facegear.rotation.y = frame.yaw
  }
  // Ease the returning arm through the tightest part of its arc. Its
  // phase rejoins the stroke before the next catch. The planted hand
  // and the line keep their original timing.
  for (const arm of body.arms) {
    const f = p.f % .5
    if (p.tension && !p.plateGrip && f > .25 && (arm.side > 0) === (p.f > .5)) {
      const ease = arm.side > 0 && !p.shortCatch ? -.022 * pulse(f, .313, .418, .43, .498)
        : -.014 * pulse(f, arm.side > 0 ? .253 : .28, .389, .422, .498)
      arms(body, arm, { ...p, f: p.f + ease * p.tension })
    } else arms(body, arm, p)
  }
  if (body.heldMask) {
    const held = body.heldMask
    held.visible = !mask && remove >= 0.86
    if (held.visible) {
      const arm = body.arms[0],
        release = smooth((remove - .86) / .41)
      // Once the rubber clears the hood, carry the frame in palm
      // space. A separate swing used to drive it through the fingers.
      const swing = arm.end.quaternion.clone().multiply(carryFrame)
      const gripPoint = arm.fingers[1][1].pos
      held.quaternion.multiplyQuaternions(body.head.quaternion, body.facegear.quaternion)
      held.quaternion.slerp(swing, release)
      held.position.copy(gripPoint).sub(maskContact(body).applyQuaternion(held.quaternion))
    }
    if (remove > .25) frameGrip(body, remove)
    else body.suit.uniforms.maskGrip.value.w = 0
    if (frame) body.moveStrap(lift, params.torch, slack, frame,
      strapFall(remove, body.root.quaternion, held.quaternion))
  }
  body.suit.upload()
}
