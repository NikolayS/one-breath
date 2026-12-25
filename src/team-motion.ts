import * as T from 'three'

const { sin, cos, PI, max, min, acos } = Math
const clamp = (x: number, lo = 0, hi = 1) => min(hi, max(lo, x))
const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }

// Joints of the neutral figure in metres, facing +Z with the head up. The
// left side of the body is +X. Limbs follow the proportions of the athlete.
type P3 = [number, number, number]
const left: [string, P3][] = [
  ['arm', [.197, .488, .026]], ['forearm', [.373, .287, .024]], ['hand', [.515, .151, .227]],
]
const lower: [string, P3][] = [
  ['thigh', [.105, -.008, .014]], ['shin', [.158, -.439, .030]], ['foot', [.209, -.897, .016]],
  ['blade', [.209, -.972, .245]], ['tip', [.209, -1.02, .50]],
  // A long blade has a joint at every quarter of its length.
  ...[0, .175, .35, .525].map((d, i): [string, P3] => ['bend' + i, [.209, -.968 - d * sin(.27), .175 + d * cos(.27)]]),
]
const mirror = ([x, y, z]: P3): P3 => [-x, y, z]
export const joints: [string, P3][] = [
  ['pelvis', [0, 0, .02]], ['waist', [0, .13, .012]], ['chest', [0, .30, -.004]], ['head', [0, .618, .006]],
  ...left, ...left.map(([n, p]): [string, P3] => [n, mirror(p)]),
  ...lower, ...lower.map(([n, p]): [string, P3] => [n, mirror(p)]),
  // Worn by some and not by others. A bone of no size hides its fitting.
  ['hair', [0, .785, -.055]], ['snorkel', [.098, .72, .09]], ['rig', [0, .60, .40]],
]
export const bone = { pelvis: 0, waist: 1, chest: 2, head: 3, arm: 4, forearm: 5, hand: 6,
  thigh: 10, shin: 11, foot: 12, blade: 13, tip: 14, bend: 15, hair: 28, snorkel: 29, rig: 30 }
export const armStep = 3, legStep = 9
const rest = joints.map(([, p]) => new T.Vector3(...p))

// One posture as plain numbers, so any two can be mixed. Angles are in
// radians. Hands are placed in the space of the ribs and the elbows follow.
export const field = {
  waistBend: 0, waistLean: 1, waistTwist: 2, chestBend: 3, chestLean: 4, chestTwist: 5,
  nod: 6, tilt: 7, turn: 8, leg: 9, arm: 25, size: 41,
}
// Offsets inside one leg and one arm.
export const leg = { flex: 0, spread: 1, twist: 2, knee: 3, ankle: 4, splay: 5, blade: 6, tip: 7, count: 8 }
export const arm = { x: 0, y: 1, z: 2, px: 3, py: 4, pz: 5, palm: 6, wrist: 7, count: 8 }
export type Stance = Float64Array
export const stance = () => new Float64Array(field.size)
export function blend(out: Stance, a: Stance, b: Stance, k: number) {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * k
  return out
}
export function setLeg(s: Stance, side: number, ...v: number[]) { for (let i = 0; i < v.length; i++) s[field.leg + side * leg.count + i] = v[i] }
export function setArm(s: Stance, side: number, ...v: number[]) { for (let i = 0; i < v.length; i++) s[field.arm + side * arm.count + i] = v[i] }
function spine(s: Stance, waist: number, chest: number, nod: number) {
  s[0] = waist; s[1] = s[2] = 0; s[3] = chest; s[4] = s[5] = 0; s[6] = nod; s[7] = s[8] = 0
}

// Arms, as [x outward, y towards the head, z in front], the way the elbow
// points, and the roll of the palm. Positions are relative to the ribs.
const reach = {
  clasped: [[.035, .520, .375, .75, -.6, .1, -.5, .1], [.030, .545, .345, .8, -.55, .1, -.5, .1]],
  folded: [[-.075, .245, .225, .9, -.3, -.15, .9, 0], [-.060, .205, .250, .9, -.3, -.1, .9, 0]],
  trailing: [[.262, -.045, .045, .45, .1, -1, 0, .05], [.262, -.045, .045, .45, .1, -1, 0, .05]],
  inflator: [[.105, .355, .235, .8, -.55, .1, .5, .1], [.020, .330, .345, .8, -.6, .1, -.6, .1]],
  camera: [[.122, .545, .392, .85, -.55, .05, .2, .1], [.122, .545, .392, .85, -.55, .05, .2, .1]],
  sides: [[.232, -.055, .062, .35, .05, -1, 0, .06], [.232, -.055, .062, .35, .05, -1, 0, .06]],
  above: [[.050, 1.035, .080, .9, 0, .5, .9, 0], [.030, 1.050, .062, .9, 0, .5, .9, 0]],
  float: [[.215, .640, .385, 1, -.42, -.1, -.9, -.25], [.190, .632, .392, 1, -.42, -.1, -.9, -.25]],
  loose: [[.300, .565, .500, .9, -.45, -.1, -.35, .12], [.285, .500, .505, .9, -.5, -.1, -.35, .16]],
  okay: [[.105, .355, .235, .8, -.55, .1, .5, .1], [.135, .665, .400, .8, -.7, 0, -1.4, 0]],
  point: [[.105, .355, .235, .8, -.55, .1, .5, .1], [.255, .640, .470, .7, -.7, 0, -.5, 0]],
}
export type Hold = keyof typeof reach
export function hands(s: Stance, pose: Hold, other: Hold = pose, k = 0) {
  for (let side = 0; side < 2; side++) {
    const a = reach[pose][side], b = reach[other][side]
    for (let i = 0; i < 8; i++) s[field.arm + side * arm.count + i] = a[i] + (b[i] - a[i]) * k
  }
}

// Alternating kick with the knees low. The blade bends away from the way
// it moves and the tip follows a little later. A short scuba fin is stiff:
// it gives less than a long blade and springs back sooner.
export function flutter(s: Stance, phase: number, effort: number, bent = .62) {
  spine(s, .02, -.12, -.72)
  s[field.waistTwist] = .05 * effort * sin(phase)
  for (let side = 0; side < 2; side++) {
    const p = phase + side * PI
    setLeg(s, side, .07 + .24 * effort * sin(p), .045, .05, bent + .27 * effort * sin(p - 1.5),
      1.05 + .13 * sin(p - 2.2), 0, .24 * effort * cos(p + .19), .27 * effort * cos(p - .34))
  }
}

// Frog kick: a long glide, heels drawn up, soles turned out, then both
// blades sweep back and close. Rows are phase, hip, spread, turnout,
// knee, ankle, splay, blade and tip. The soles push the water back, so
// the blades give towards the instep until the feet have closed.
const frog = [
  [0, -.10, .05, .04, .62, 1.12, .02, -.13, -.16],
  [.34, -.10, .05, .05, .78, 1.10, .02, -.02, -.02],
  [.50, .12, .18, .20, 1.42, .92, .20, -.09, -.09],
  [.61, .30, .36, .46, 1.78, .22, .72, .15, .11],
  [.70, .22, .47, .52, 1.36, .26, .90, .09, .12],
  [.80, .02, .36, .28, .74, .72, .55, -.07, -.03],
  [.89, -.10, .13, .08, .46, 1.10, .12, -.20, -.22],
  [1, -.10, .05, .04, .62, 1.12, .02, -.13, -.16],
]
export function frogKick(s: Stance, phase: number) {
  const u = phase - Math.floor(phase)
  spine(s, .0, -.15, -.78)
  let i = 1
  while (frog[i][0] < u) i++
  const a = frog[i - 1], b = frog[i], k = ease((u - a[0]) / (b[0] - a[0]))
  for (let side = 0; side < 2; side++) for (let j = 1; j < 9; j++)
    s[field.leg + side * leg.count + j - 1] = a[j] + (b[j] - a[j]) * k
}
// Metres gained on a steady swim. The surge follows the closing blades.
export const surge = (phase: number) => .055 * sin(2 * PI * (phase - .97))

// Long blades, driven from the hip with a nearly straight leg. The feet
// stay far enough apart for the blades to pass each other.
export function finning(s: Stance, phase: number, effort: number) {
  spine(s, .03 * effort * sin(phase + .4), -.03, .03)
  s[field.waistTwist] = .045 * effort * sin(phase)
  for (let side = 0; side < 2; side++) {
    const p = phase + side * PI, c = cos(p - .42)
    setLeg(s, side, .03 + .36 * effort * sin(p), .03, 0, .10 + .19 * effort * max(0, 1 + sin(p - 1.7)) * .8,
      1.28 + .10 * effort * sin(p - 1.9), 0, .345 * effort * c, .435 * effort * cos(p - 1.05))
  }
}
// Hanging upright at the float with an idle scull of the legs.
export function hanging(s: Stance, t: number, seed: number) {
  const a = 1.15 * t + seed, breath = sin(1.25 * t + seed)
  // Ribs and shoulders rise with each breath while the head stays level.
  spine(s, .05 + .016 * breath, .07 - .050 * breath, .10 + .034 * breath + .05 * sin(.31 * t + seed))
  s[field.turn] = .28 * sin(.23 * t + 1.9 * seed)
  for (let side = 0; side < 2; side++) {
    const p = a + side * 2.6
    setLeg(s, side, .20 + .16 * sin(p), .07, .06, .34 + .20 * sin(p - 1.1), .86 + .12 * sin(p - 1.7), 0,
      .12 * cos(p + .3), .15 * cos(p - .4))
  }
}
// Face down on the surface, legs loose behind. The arms hang in the water
// and swing a little with it.
export function floating(s: Stance, t: number, seed: number) {
  const a = .62 * t + seed
  spine(s, -.03, -.02 - .02 * sin(.95 * t + seed), -.10)
  hands(s, 'loose')
  for (let side = 0; side < 2; side++) {
    const p = a + side * 2.3
    setLeg(s, side, .13 + .05 * sin(p), .055, .05, .20 + .06 * sin(p - 1), 1.02, 0, .05 * cos(p), .06 * cos(p - .6))
    s[field.arm + side * arm.count] += .025 * sin(.8 * p)
    s[field.arm + side * arm.count + arm.y] += .055 * sin(p - .5)
  }
}
// Bend at the hips, both legs raised in line, arms swept down. The blades
// hang back as the legs whip up through the surface.
export function folding(s: Stance, fold: number, lift: number) {
  spine(s, .24 * fold, .16 * fold, .04)
  for (let side = 0; side < 2; side++) {
    const lag = side ? .10 : 0, sag = fold * (1 - lift * lift)
    setLeg(s, side, 1.18 * fold * (1 - ease(lift * 1.1 - lag)), .035, 0, .30 * fold * (1 - lift) + .06, 1.24, 0, -.15 * sag, -.18 * sag)
  }
}
// A tight tuck for the turn at the bottom.
export function tucked(s: Stance, k: number) {
  spine(s, .50 * k, .30 * k, .10 * k)
  for (let side = 0; side < 2; side++) setLeg(s, side, .06 + 1.42 * k, .035, 0, .14 + 1.30 * k, 1.16 - .2 * k, 0, .12 * k, .10 * k)
}

const qa = new T.Quaternion(), qb = new T.Quaternion(), m = new T.Matrix4()
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1)
const u = new T.Vector3(), w = new T.Vector3(), upper = new T.Vector3(), fore = new T.Vector3()
const hinge = new T.Vector3(), third = new T.Vector3(), target = new T.Vector3(), shoulder = new T.Vector3()
const scratch = new T.Vector3()

// The neutral directions of one arm, with the axis of its elbow.
const neutral = [0, 1].map(side => {
  const i = bone.arm + side * armStep
  const a = rest[i + 1].clone().sub(rest[i]), b = rest[i + 2].clone().sub(rest[i + 1])
  const lengths = [a.length(), b.length()]
  a.normalize(); b.normalize()
  const axis = a.clone().cross(b).normalize()
  const frame = (d: T.Vector3) => new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(d, axis, d.clone().cross(axis))).invert()
  return { lengths, first: frame(a), second: frame(b), axis: b.clone(), across: axis.clone() }
})

// Joint rotations and positions of one diver in the world.
export class Skeleton {
  readonly turn = joints.map(() => new T.Quaternion())
  readonly at = joints.map(() => new T.Vector3())
  readonly fitted = new Float32Array(joints.length).fill(1)
  size = 1

  private hang(child: number, parent: number, lift = 0) {
    const p = this.at[child].copy(rest[child]).sub(rest[parent])
    p.y += lift
    p.multiplyScalar(this.size).applyQuaternion(this.turn[parent]).add(this.at[parent])
  }
  private twist(q: T.Quaternion, axis: T.Vector3, angle: number) {
    if (angle) q.multiply(qa.setFromAxisAngle(axis, angle))
    return q
  }
  pose(root: T.Vector3, heading: T.Quaternion, s: Stance) {
    const { turn, at } = this
    at[0].copy(root)
    turn[0].copy(heading)
    for (let i = 1; i < 4; i++) {
      const q = turn[i].copy(turn[i - 1]), k = i === 3 ? field.nod : (i - 1) * 3
      this.hang(i, i - 1)
      this.twist(q, Y, s[k + 2]); this.twist(q, Z, s[k + 1]); this.twist(q, X, s[k])
    }
    for (let side = 0; side < 2; side++) {
      const sign = side ? -1 : 1
      this.reach(side, sign, s)
      const k = field.leg + side * leg.count, i = bone.thigh + side * legStep
      this.hang(i, 0)
      let q = turn[i].copy(turn[0])
      // The neutral legs stand apart. Zero spread brings them together.
      this.twist(q, Z, sign * (s[k + leg.spread] - .088))
      this.twist(q, X, -s[k + leg.flex])
      this.twist(q, Y, sign * s[k + leg.twist])
      this.hang(i + 1, i)
      q = turn[i + 1].copy(q); this.twist(q, X, s[k + leg.knee])
      this.hang(i + 2, i + 1)
      q = turn[i + 2].copy(q)
      this.twist(q, Y, sign * s[k + leg.splay]); this.twist(q, X, s[k + leg.ankle])
      this.hang(i + 3, i + 2)
      q = turn[i + 3].copy(q); this.twist(q, X, s[k + leg.blade])
      this.hang(i + 4, i + 3)
      q = turn[i + 4].copy(q); this.twist(q, X, s[k + leg.tip])
      // The same two angles, spread along a long blade as one curve. Each
      // joint takes the slope half way along its own quarter.
      const half = s[k + leg.blade], b = 2 * (s[k + leg.tip] - half), a = 3 * half - s[k + leg.tip]
      for (let n = 0, from = 0; n < 4; n++) {
        const f = n / 4 + .125, slope = (a + b * f) * f, j = i + 5 + n
        this.hang(j, n ? j - 1 : i + 2)
        q = turn[j].copy(turn[n ? j - 1 : i + 2]); this.twist(q, X, slope - from)
        from = slope
      }
    }
    for (const i of [bone.hair, bone.snorkel]) {
      this.hang(i, bone.head)
      turn[i].copy(turn[bone.head])
    }
    // Hair trails behind the way the head is moving.
    this.twist(turn[bone.hair], X, -.30 - .5 * s[field.nod])
    this.hang(bone.rig, bone.chest)
    turn[bone.rig].copy(turn[bone.chest])
  }
  // Two-bone reach from the shoulder to the hand.
  private reach(side: number, sign: number, s: Stance) {
    const k = field.arm + side * arm.count, i = bone.arm + side * armStep
    const chest = this.turn[bone.chest], base = neutral[side], [a, b] = base.lengths
    shoulder.copy(rest[i])
    target.set(sign * s[k + arm.x], s[k + arm.y], s[k + arm.z])
    // The collarbone lifts with a raised arm.
    const raise = ease((target.y - .52) / .42)
    shoulder.y += .050 * raise; shoulder.x -= sign * .028 * raise
    u.copy(target).sub(shoulder)
    const span = clamp(u.length(), .13, a + b - .004)
    u.normalize()
    w.set(sign * s[k + arm.px], s[k + arm.py], s[k + arm.pz])
    w.addScaledVector(u, -w.dot(u)).normalize()
    const angle = acos(clamp((a * a + span * span - b * b) / (2 * a * span), -1, 1))
    upper.copy(u).multiplyScalar(cos(angle)).addScaledVector(w, sin(angle))
    fore.copy(u).multiplyScalar(span / b).addScaledVector(upper, -a / b).normalize()
    hinge.crossVectors(w, u).normalize()
    const { turn, at, size } = this
    at[i].copy(shoulder).sub(rest[bone.chest]).multiplyScalar(size).applyQuaternion(chest).add(at[bone.chest])
    const align = (q: T.Quaternion, d: T.Vector3, from: T.Quaternion) => {
      m.makeBasis(d, hinge, third.crossVectors(d, hinge))
      q.setFromRotationMatrix(m).multiply(from).premultiply(chest)
    }
    align(turn[i], upper, base.first)
    align(turn[i + 1], fore, base.second)
    at[i + 1].copy(upper).multiplyScalar(a * size).applyQuaternion(chest).add(at[i])
    at[i + 2].copy(fore).multiplyScalar(b * size).applyQuaternion(chest).add(at[i + 1])
    const palm = turn[i + 2].copy(turn[i + 1])
    this.twist(palm, base.axis, sign * s[k + arm.palm])
    this.twist(palm, base.across, s[k + arm.wrist])
  }
  // Two texels per bone: a rotation, then an offset with the bone's size.
  write(out: Float32Array, start: number) {
    for (let i = 0; i < joints.length; i++) {
      const q = this.turn[i], k = start + i * 8, size = this.size * this.fitted[i]
      scratch.copy(rest[i]).multiplyScalar(size).applyQuaternion(q).negate().add(this.at[i])
      out[k] = q.x; out[k + 1] = q.y; out[k + 2] = q.z; out[k + 3] = q.w
      out[k + 4] = scratch.x; out[k + 5] = scratch.y; out[k + 6] = scratch.z; out[k + 7] = size
    }
  }
  // A fixed point on the body, such as the exhaust of a regulator.
  point(i: number, x: number, y: number, z: number, out = new T.Vector3()) {
    return out.set(x, y, z).sub(rest[i]).multiplyScalar(this.size).applyQuaternion(this.turn[i]).add(this.at[i])
  }
}

// Face `yaw` (0 looks along +Z). A pitch of zero stands upright, a quarter
// turn lies face down and half a turn points the head straight down.
export function attitude(out: T.Quaternion, yaw: number, pitch: number, roll = 0) {
  return out.setFromAxisAngle(Y, yaw).multiply(qb.setFromAxisAngle(X, pitch)).multiply(qa.setFromAxisAngle(Y, roll))
}
export { ease, clamp }
