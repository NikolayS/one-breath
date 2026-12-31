import { Matrix4, Quaternion, Vector3 } from 'three'
import type { DiveLine } from './dive-line.ts'
import type { Athlete } from './diver.ts'
import { fimRelease, smooth } from './engine.ts'
import { V } from './ocean.ts'

const ramp = (x: number, start: number, end: number) => smooth((x - start) / (end - start))
const aim = (from: Vector3, to: Vector3) => new Quaternion().setFromUnitVectors(from, to)

// Move the wrist with the elbow staying in the plane of the pull. Keep
// both sleeve lengths fixed even if the shoulder has passed the grip.
function bend(arm: Athlete['arms'][number], target: Vector3, bias: number) {
  const { hi, mid } = arm
  const axis = target.sub(hi.pos)
  const length = Math.min(hi.length + mid.length - .0009, Math.max(.085, axis.length()))
  axis.normalize()
  const along = (hi.length ** 2 - mid.length ** 2 + length ** 2) / (2 * length)
  const elbow = hi.to.clone().sub(hi.pos).projectOnPlane(axis).normalize()
  if (bias) elbow.lerp(V(-1, -.55, -.21).projectOnPlane(axis).normalize(), bias)
  elbow.setLength(Math.sqrt(Math.max(0, hi.length ** 2 - along ** 2))).addScaledVector(axis, along)
  const fore = axis.multiplyScalar(length).sub(elbow)
  for (const [joint, dir] of [[hi, elbow], [mid, fore]] as const) {
    const correction = aim(joint.unit.clone().applyQuaternion(joint.q), dir.normalize())
    joint.set(joint === hi ? hi.pos : hi.to, joint.q.premultiply(correction))
  }
}

// A late reversal interrupts either an extended arm or a loaded pull.
// Resolve the same starting grip for live movement and an arbitrary film seek.
export function releaseGrip(body: Athlete, line: DiveLine, origin: Vector3, speed: number) {
  const at = (height: number) => line.sample(origin.y - height, V()).add(origin)
  const position = body.root.position.clone(), rotation = body.root.quaternion.clone()
  const arms = body.arms.map(arm => {
    const wrist = body.root.localToWorld(arm.c.clone())
    const palm = arm.end.quaternion.clone().premultiply(rotation)
    const seat = wrist.clone().add(V(0, .099, .0378).applyQuaternion(palm))
    const drift = seat.clone().sub(at(seat.y))
    const local = arm.lo.q.clone().invert()
    return {
      upper: arm.hi.pos.clone(), origin: arm.shoulder.pos.clone(),
      shoulder: arm.shoulder.q.clone(), hi: arm.hi.q.clone(), mid: arm.mid.q.clone(),
      wrist, cable: at(wrist.y), palm, seat, drift,
      fingers: arm.fingers.map(group => group.map(joint => joint.q.clone().premultiply(local))),
    }
  })
  const seat = V(0, .099, .0378) // wrist to rope centre in the closed hand
  const guide = new Quaternion().setFromAxisAngle(V(0, 1, 0), 1.42)
    .multiply(new Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2))
  return (athlete: Athlete, age: number, anchor: Vector3, tangent: Vector3) => {
    const root = athlete.root
    const start = 1 - smooth(age / .36)
    const current = root.quaternion.clone()
    root.position.lerp(position, start)
    // Carry the incoming speed through the first frames of braking.
    // By the time the hand takes the pivot the turn supplies all motion.
    root.position.y -= .042 * (1 - Math.exp(-Math.max(0, speed) * age / .042)) * start
    root.quaternion.slerp(rotation, start)
    const inverse = root.quaternion.clone().invert()
    for (const [i, arm] of athlete.arms.entries()) {
      const old = arms[i]
      const { shoulder, hi, mid, lo, side } = arm
      const slide = ramp(age, .045, i ? .51 : .445)
      const end = i ? .64 : fimRelease.duration
      if (age >= end) continue
      const now = arm.end.quaternion.clone().premultiply(current)
      const palm = i ? old.palm.clone().slerp(now, ramp(age, .115, .59))
        : old.palm.clone().slerp(guide.clone().slerp(now, ramp(age, .335, .50)), slide)
      if (!i) {
        const align = aim(V(1, 0, 0).applyQuaternion(palm), tangent)
        const weight = ramp(age, .26, .44) * (1 - ramp(age, .605, end))
        palm.premultiply(new Quaternion().slerp(align, weight))
      }
      // A hand already seated above the ball can pivot without reaching over it.
      const retained = i ? 0 : 1 - ramp(old.drift.length(), .009, .011)
      const close = ramp(age, .45, .56)
      const open = ramp(age, .002, .115) * (1 - close) * (1 - retained)
      // Keep a hand over its original piece of rope while it unloads.
      const from = old.wrist.clone().addScaledVector(at(old.wrist.y).sub(old.cable), 1 - ramp(age, .1, .21))
      const to = arm.c.clone().applyQuaternion(current).add(root.position)
      const lift = ramp(age, .059, .19) * (1 - ramp(age, .26, .46))
      const clearing = V(0, 0, side).applyQuaternion(old.palm)
      const target = from
      if (i) {
        target.lerp(to, slide).addScaledVector(clearing, .102 * lift)
      } else {
        // Curve out from under the marker, then come in above it.
        const offset = seat.clone().applyQuaternion(palm)
        target.lerp(anchor.clone().sub(offset), slide)
        target.addScaledVector(clearing, .115 * lift)
        target.z += .198 * lift
        target.x -= .056 * lift
        if (retained) {
          const squeeze = .012 * ramp(age, .17, .33) * (1 - ramp(age, .48, .63))
          const hold = at(old.seat.y + (anchor.y - old.seat.y) * slide)
            .addScaledVector(old.drift, 1 - slide).addScaledVector(offset, -1 + squeeze)
          target.lerp(hold, retained)
        }
        target.lerp(to, ramp(age, .63, end))
      }
      shoulder.set(shoulder.pos.lerp(old.origin, start), shoulder.q.slerp(old.shoulder, start))
      shoulder.to.copy(hi.pos).lerp(old.upper, start)
      target.sub(root.position).applyQuaternion(inverse)
      // When the arm reaches full extension let the clavicle follow
      // the grip. A hard reach limit would pull the fingers off the line.
      if (retained) {
        const dir = target.clone().sub(shoulder.to)
        const excess = dir.length() - hi.length - mid.length + .003
        if (excess > -.025) {
          const amount = .004 * Math.log1p(Math.exp(excess / .004))
          const bone = shoulder.to.clone().sub(shoulder.pos)
          const toward = bone.clone().addScaledVector(dir.normalize(), amount * retained * 1.15)
          const shift = aim(bone.clone().normalize(), toward.normalize())
          shoulder.q.premultiply(shift)
          shoulder.to.copy(shoulder.pos).add(bone.applyQuaternion(shift))
        }
      }
      hi.set(shoulder.to, hi.q.slerp(old.hi, 1 - slide))
      mid.set(hi.to, mid.q.slerp(old.mid, 1 - slide))
      bend(arm, target,
        i ? 0 : ramp(age, .01, .145) * (1 - ramp(age, .31, .475)))
      const before = lo.q.clone().invert()
      palm.premultiply(inverse)
      lo.set(mid.to, palm.clone().multiply(arm.bind))
      arm.end.position.copy(lo.pos)
      arm.end.quaternion.copy(palm)
      arm.mount.position.copy(lo.pos).lerp(mid.pos, .048 / mid.length)
      const fore = lo.pos.clone().sub(mid.pos).normalize()
      const across = V(1, 0, 0).applyQuaternion(palm).projectOnPlane(fore).normalize()
      arm.mount.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(across, fore, across.clone().cross(fore)))
      arm.fingers.forEach((digit, j) => digit.forEach((joint, k) => {
        const relative = joint.q.premultiply(before)
        relative.slerp(old.fingers[j][k], 1 - slide * (1 - retained * (1 - close)))
        if (open) {
          const loose = j ? V(.03 * (j - 2), 1, -.065 * side * (k + 1)) : V(.51 - .13 * k, .25, -.95 * side)
          const axis = loose.normalize().applyQuaternion(arm.bind.clone().invert())
          relative.slerp(aim(joint.unit, axis), open)
        }
        joint.child(k ? digit[k - 1] : lo, relative.premultiply(lo.q))
      }))
    }
    athlete.suit.upload()
  }
}
