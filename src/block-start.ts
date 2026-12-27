import { clamp, mix, smooth, type Dive } from './engine.ts'
import { block, blockRun } from './speed-apnea.ts'
import { V } from './ocean.ts'
import { pocketSlope } from './monofin.ts'

const { PI, sin, cos, atan2, acos } = Math
const span = block.release - block.react
const gravity = 9.81
const lift = .68
const height = 1.405
const setAngle = 1.74, releaseAngle = 1.32
export const blockOffset = (along: number) => -.33 * (1 - smooth((along - 3) / 6))
const atRelease = blockRun(block.release).d + blockOffset(0)

// Leave the inclined rubber on the balls of both feet. The hips are
// the race's horizontal reference, slightly behind the lip at rest.
// Carry their vertical velocity through hand entry, then let the
// water arrest the fall as the arms level out toward the timing pad.
export function blockPose(d: Dive, level: number, pitch: number) {
  const time = d.t
  const set = d.phase === 'ready' ? 0 : d.phase === 'count' ? smooth((2 - d.count) / 1.52) : 1
  const push = clamp((time - block.react) / span)
  const bend = sin(PI * push) ** 2
  const fly = Math.max(0, time - block.release)
  const air = Math.min(fly, block.entry - block.release)
  const settle = block.level - block.entry
  const w = clamp((time - block.entry) / settle)
  const leave = 1 - smooth((time - 1.11) / (block.kick - 1.11))
  const y = height + .05 * (1 - set) - .079 * bend - lift * span * push ** 2 * (1 - push) +
    air * (lift - .5 * gravity * air)
  const down = (lift - gravity * air) * settle * w * (1 - w) ** 2
  const tilt = mix(setAngle, releaseAngle, smooth(push)) - .32 * (1 - set) + .073 * bend +
    .86 * smooth(fly / .55)
  const angle = mix(tilt, PI / 2 + pitch, smooth((time - 1.07) / .71))
  const hips = mix(y, level, smooth(w)) + down
  const along = d.d + blockOffset(d.d)
  const arms = smooth((time - .22) / .44)
  return {
    y: hips, z: along - 25, angle, push, fly, leave, arms,
    crouch: (1 - smooth(push)) * (.6 + .4 * set),
    // Let the palms settle just outside the two foot pockets.
    wrist: arms < 1 ? V(.224, .732 + .177 * (1 - set) - hips, -.001 - along)
      .applyAxisAngle(V(1, 0, 0), -angle) : null,
  }
}

// Solve the coupled legs in the vertical plane through each pocket.
// Around takeoff the knees finish extending in flight and the broad
// blade swings under the heels, then flexes back into line with them.
export function blockLegs(start: ReturnType<typeof blockPose>, thigh: number, shin: number, fin: number) {
  const { push, fly, angle } = start
  const roll = push ** 3
  const ankle = -1.025 + .77 * roll
  const sole = .104 * (Math.tan(PI / 6) - pocketSlope(fin))
  const y = (fly ? height : start.y) - (.681 + .068 * roll + sole)
  const z = -.144 + .08 * roll - (fly ? atRelease : start.z + 25)
  const bend = acos(clamp((y * y + z * z - thigh ** 2 - shin ** 2) / (2 * thigh * shin), -1, 1))
  const tilt = atan2(z, y) + atan2(shin * sin(bend), thigh + shin * cos(bend))
  const hip = ((fly ? releaseAngle : angle) + tilt) * (1 - clamp(fly / .29)) ** 2
  const knee = mix(.055, bend, (1 - clamp(fly / .16)) ** 2)
  const blade = mix(ankle, angle - .056, smooth(fly / .44))
  return { hip, knee, pitch: blade - angle }
}

// Follow the arc from the deck into the lane. Get ahead of the hands
// as they reach and cross the water just before the swimmer's hips.
// A backward seek or a change of camera needs no previous frame.
export function blockCamera(world, target, broadcast = false) {
  const { camera: cam } = world
  const root = world.player.root.position
  const chase = world.state.view === 1
  const time = (world.rescue?.view ?? world.dive).t
  const open = smooth((time - .13) / .77)
  const turn = smooth((time - .31) / .68)
  const dip = smooth((time - 1.09) / .25)
  const height = mix(2.54, 3.68, open)
  const width = mix(2.34, chase ? 4.04 : 3.86, open)
  const dist = Math.max(height, width / cam.aspect) * (broadcast ? 1.22 : world.distance)
  const end = chase ? -.74 : world.rival ? .91 : .38
  const yaw = broadcast ? 0 : world.yaw
  const orbit = broadcast ? .99 : mix(chase ? end : .63, end, turn) - yaw
  const center = V(root.x, root.y - mix(.47, chase ? .06 : .16, open),
    root.z + mix(.39, chase ? -.23 : .10, open))
  // The wide live display places the countdown over the lower third.
  if (!world.framing && !broadcast)
    center.y -= (world.instruments ? .19 : .13) * smooth((cam.aspect - .84) / .47) * (1 - smooth((time - .47) / .29))
  // Pass the waterline in the adjacent lane. A full portrait boom
  // can otherwise run the lens right through a floating divider.
  const cross = broadcast ? 0 : smooth((time - .67) / .48)
  const lane = 2.5 * Math.tanh(2.8 * cos(end - yaw))
  const clear = Math.abs(lane) < 1.25 ? clamp(lane, -.91, .91) : Math.sign(lane) * Math.max(1.59, Math.abs(lane))
  const x = mix(cos(orbit) * dist, clear, cross)
  const above = V(x,
    mix(chase ? .97 : .29, .59 - 1.03 * dip, turn) + (broadcast ? .48 : world.pitch * .93),
    sin(orbit) * dist).add(center)
  // Going behind the swimmer puts the block in the way. Cross its lip
  // while the lens is still high, before tracking down to lane depth.
  above.y = Math.max(above.y, 1.21 - .93 * turn - 2.42 * dip)
  above.z = mix(above.z, Math.max(above.z, -24.65), turn)
  // Flags hang five metres from the end wall. Stay on the near side
  // until the underwater camera takes over, even in a tall portrait.
  above.z = Math.min(-20.37, above.z)
  const scale = Math.max(.33, above.distanceTo(center) / dist)
  const fov = 360 / PI * Math.atan(Math.tan(23.5 * PI / 180) / scale)
  const follow = broadcast ? 1 : 1 - smooth((time - 1.22) / (block.level - 1.22))
  cam.up.set(0, 1, 0)
  cam.position.lerp(above, follow)
  cam.lookAt(target.lerp(center, follow))
  // In chase the fin sweeps closest to the lens halfway through the
  // handover. Keep the wider field until the lens has cleared it.
  cam.fov = mix(cam.fov, fov, chase ? follow * (2 - follow) : follow)
  cam.updateProjectionMatrix()
}
