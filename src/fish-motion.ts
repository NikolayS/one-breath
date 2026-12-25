import type * as T from 'three'
import { clamp, smooth } from './engine.ts'
import { bottom } from './habitat.ts'
import { V } from './ocean.ts'
const { atan2, ceil, cos, exp, floor, hypot, max, min, sin, sqrt } = Math

// The nose points along local -X. Build the frame from the actual direction
// of travel so that the tail never leads the fish on the way back. Rolling
// about this axis keeps the nose on course even when climbing or banking.
export function place(mat: T.Matrix4, p: T.Vector3, v: T.Vector3, bank: number, length: number, height: number) {
  const m = mat.elements
  const flat = sqrt(v.x * v.x + v.z * v.z) || 1
  const sx = v.z / flat, sz = -v.x / flat
  v.normalize()
  const ux = v.y * sz, uy = v.z * sx - v.x * sz, uz = -v.y * sx
  const c = cos(bank), s = sin(bank)
  m[0] = -v.x * length
  m[1] = -v.y * length
  m[2] = -v.z * length
  m[4] = (ux * c + sx * s) * height
  m[5] = uy * c * height
  m[6] = (uz * c + sz * s) * height
  m[8] = (sx * c - ux * s) * length
  m[9] = -uy * s * length
  m[10] = (sz * c - uz * s) * length
  m[12] = p.x
  m[13] = p.y
  m[14] = p.z
}

// A closed course through a few marks. The curvature of a uniform cubic
// B-spline is continuous, so the fish ease into each turn and out again.
export function course(marks: number[][]) {
  const n = marks.length, steps = 24*n
  // Position, heading and the signed curvature on the level, positive to the left.
  function spline(s: number, p: T.Vector3, v: T.Vector3) {
    const i = floor(s), f = s - i, g = 1 - f
    const a = marks[i%n], b = marks[(i + 1)%n], c = marks[(i + 2)%n], d = marks[(i + 3)%n]
    const mix = (j: number, wa: number, wb: number, wc: number, wd: number) => wa*a[j] + wb*b[j] + wc*c[j] + wd*d[j]
    const pa = g*g*g/6, pb = 2/3 - f*f*(1 - f/2), pd = f*f*f/6, pc = 1 - pa - pb - pd
    p.set(mix(0,pa,pb,pc,pd), mix(1,pa,pb,pc,pd), mix(2,pa,pb,pc,pd))
    const va = -g*g/2, vb = f*(1.5*f - 2), vd = f*f/2, vc = -va - vb - vd
    v.set(mix(0,va,vb,vc,vd), mix(1,va,vb,vc,vd), mix(2,va,vb,vc,vd))
    const ax = mix(0, g, 3*f - 2, 1 - 3*f, f), az = mix(2, g, 3*f - 2, 1 - 3*f, f)
    const curve = (v.z*ax - v.x*az)/hypot(v.x, v.z)**3
    v.normalize()
    return curve
  }
  // The marks are not evenly spaced. Look the parameter up by distance.
  const far = new Float64Array(steps + 1), even = new Float64Array(steps + 1), p = V(), q = V(), v = V()
  spline(0, q, v)
  for (let i = 1; i <= steps; i++, q.copy(p)) {
    spline(i*n/steps, p, v)
    far[i] = far[i - 1] + p.distanceTo(q)
  }
  const length = far[steps]
  for (let i = 1, j = 0; i <= steps; i++) {
    const s = length*i/steps
    while (j < steps - 1 && far[j + 1] < s) j++
    even[i] = (j + (s - far[j])/(far[j + 1] - far[j]))*n/steps
  }
  return {
    length,
    at(distance: number, p: T.Vector3, v: T.Vector3) {
      const s = distance/length, f = (s - floor(s))*steps, i = min(steps - 1, floor(f))
      return spline(even[i] + (f - i)*(even[i + 1] - even[i]), p, v)
    },
  }
}

// Bend a corridor around the swimmer, not around the orbiting camera.
// Neighbours take the same side unless the swimmer goes through the middle
// of a school. Smooth entry and falloff make the two streams rejoin. This is
// a function of the current pose, so seeking backwards reproduces the split.
export function avoid(p: T.Vector3, v: T.Vector3, diver: T.Vector3, travel: T.Vector3, member: { b: number }, radius: number) {
  const x = p.x - diver.x, y = p.y - diver.y, z = p.z - diver.z
  const distance2 = x*x + y*y + z*z
  if (distance2 >= radius*radius) return 0
  const approach = -((v.x - travel.x)*x + (v.y - travel.y)*y + (v.z - travel.z)*z)
  const k = 1 - distance2 / (radius * radius)
  const wide = sqrt(v.x * v.x + v.z * v.z) || 1
  const nx = v.z / wide, nz = -v.x / wide
  // A radial deflection lets even the tightest kelp patrol hold its turn.
  // Its derivative gives the heading as each fish peels off and returns.
  const push = .65 * k*k * (3 - 2*k)
  const rate = .65 * 12 * k * (1 - k) * approach / (radius * radius)
  const side = nx*x + nz*z
  p.x += x * push
  p.z += z * push
  p.y += y * push * .21
  v.x += (v.x - travel.x) * push + x * rate
  v.z += (v.z - travel.z) * push + z * rate
  v.y += ((v.y - travel.y) * push + y * rate) * .21
  let turn = rate * side
  if (distance2 < 4) {
    // At the centre of a crossing there is no radial escape. The leading
    // edge splits to pass on either side, including a truly head-on meet.
    const near = 1 - .25 * distance2
    const bias = side + (member.b > .5 ? .3 : -.3)
    const across = .86 * bias / sqrt(.068 + bias*bias)
    const spread = across * near*near * (3 - 2*near)
    const bend = across * 3 * near * (1 - near) * approach
    p.x += nx * spread
    p.z += nz * spread
    v.x += nx * bend
    v.z += nz * bend
    turn += bend
  }
  return clamp(turn / wide, -.96, .96)
}

// A photo swim is never rewound, and its swimmer can turn into the fish at any
// moment. There each fish carries its own momentum. It moves off on the side
// where it would pass anyway, stays clear of the whole length of the swimmer
// and eases back to its course. The body turns at the pace of a real animal,
// a ray at a third of the pace of a small fish.
export function giveWay(world, count: number, nimble = 1) {
  const fish = Array.from({ length: count }, () =>
    ({ off: V(), drift: V(), yaw: 0, pitch: 0, turn: 0, swum: 0 }))
  const near = V(), pass = V(), closing = V(), pull = V(), wake = V(), body = V()
  let clock = NaN, step = 0, fresh = true, pace = 0
  type Fish = (typeof fish)[number]
  // One step of its flight, `ago` seconds before the pose at hand.
  function flee({ off, drift }: Fish, p: T.Vector3, v: T.Vector3, side: number, room: number, reach: number, want: number, ago: number, h: number) {
    // From the nearest point of the swimmer, between the mask and the fins.
    near.copy(p).addScaledVector(v, -ago).add(off).sub(world.swimmer.pos).addScaledVector(wake, ago)
    near.addScaledVector(body, -clamp(near.dot(body), -1.5, .35))
    const d = near.length(), alarm = smooth(1 - (d - .5*room)/reach)
    // Where will they pass? A fish dead ahead already has a favourite side.
    closing.copy(v).add(drift).sub(wake)
    const q = closing.lengthSq() + .02, sway = .14*side/sqrt(q)
    pass.copy(near).addScaledVector(closing, clamp(-near.dot(closing)/q, 0, 1.3))
    pass.x += closing.z*sway
    pass.z -= closing.x*sway
    pass.y *= .5
    const miss = pass.length() || 1
    // Home is a soft pull that waits for the swimmer to go by.
    const home = 1.5*(1 - .8*alarm)
    pull.copy(off).multiplyScalar(-home*home).addScaledVector(drift, -3)
    pull.addScaledVector(pass, 10*alarm*max(0, 1 - miss/want)/miss)
    if (d < room) pull.addScaledVector(near.setY(.5*near.y), 30*(1 - d/room)**2/(d || 1))
    pull.clampLength(0, 16*nimble)
    off.addScaledVector(drift.addScaledVector(pull, h).clampLength(0, 2.6), h)
  }
  return {
    begin(t: number) {
      step = t - clock
      fresh = !(step >= 0 && step < .5)
      if (fresh) step = 0
      clock = t
      const { v, forward } = world.swimmer
      wake.copy(v)
      pace = v.length()
      if (forward) body.copy(forward)
      else body.copy(v).normalize()
    },
    // Move a pose off its course. `v` is the travel over a thirtieth of a
    // second, `room` the space the fish keeps from someone who hardly moves.
    steer(index: number, p: T.Vector3, v: T.Vector3, side: number, room: number) {
      const f = fish[index], { off, drift } = f, { pos } = world.swimmer
      v.multiplyScalar(30)
      const speed = v.length() || 1, reach = room + .4 + 1.1*pace, want = room + .4*pace
      if (fresh) {
        off.set(0, 0, 0)
        drift.set(0, 0, 0)
        f.turn = 0
      }
      // Out of sight of the swimmer and back on course, only the heading counts.
      const calm = off.lengthSq() + drift.lengthSq() < 1e-7 && p.distanceToSquared(pos) > (reach + 2)**2
      const parts = fresh ? 1 : calm ? 1 : ceil(step*60), h = step/parts
      // Nobody is driven into the bed or out of the water.
      const low = calm ? 0 : min(.3/nimble, p.y + bottom(p.x, p.z, world.zone)) - bottom(p.x + off.x, p.z + off.z, world.zone) - p.y
      const high = max(low, -.5 - p.y)
      for (let k = parts - 1; k >= 0; k--) {
        if (!calm) flee(f, p, v, side, room, reach, want, k*h, h)
        if (!calm && (off.y < low || off.y > high)) {
          off.y = clamp(off.y, low, high)
          drift.y = 0
        }
        // A fish held up almost to a stop keeps its nose on course.
        closing.copy(v).multiplyScalar(1 + .12/speed).add(drift)
        const flat = hypot(closing.x, closing.z)
        const yaw = atan2(closing.x, closing.z), pitch = clamp(atan2(closing.y, flat), -.5, .5)
        if (fresh) {
          f.yaw = yaw
          f.pitch = pitch
          break
        }
        // The turn has to build up, and the lean goes with it.
        const ask = 9*nimble*clamp(atan2(sin(yaw - f.yaw), cos(yaw - f.yaw)), -1, 1)
        f.turn += (ask - f.turn)*(1 - exp(-32*nimble*h))
        f.yaw += f.turn*h
        f.pitch += clamp((pitch - f.pitch)*(1 - exp(-13*nimble*h)), -4*nimble*h, 4*nimble*h)
        f.swum += drift.length()*h
      }
      p.add(off)
      const flat = cos(f.pitch), go = max(.2*speed, closing.copy(v).add(drift).length())/30
      v.set(go*flat*sin(f.yaw), go*sin(f.pitch), go*flat*cos(f.yaw))
      return f
    },
  }
}
