// An original broadcast rig. Position is a function of the dive clock and
// line geometry, so a replay can be scrubbed without simulating a camera lag.
import { turnAge, clamp, mix, smooth } from './engine.ts'
import { V, group, cyl, ell, cube, connect } from './ocean.ts'
import { batch } from './hardware.ts'
import { wallHeading } from './pool-motion.ts'
import { blockCamera } from './block-start.ts'
import { displacement } from './swell.ts'
import { hasCliff } from './visibility.ts'
import type { Athlete } from './diver.ts'
import type { Dive } from './engine.ts'
import { archView } from './reef-light.ts'
import { finsWide } from './plate-turn.ts'

export function cameraPod(world) {
  const { sea, scene } = world
  const root = group(scene)
  const shell = group(root),
    lens = group(root, 0, -0.022, 0.066)
  const graphite = sea.mat(0x172534, 0.46, 0.11),
    gold = sea.mat(0xffb614, 0.56, 0.19)
  const steel = sea.mat(0xa5bcc0, 1, 0.29),
    rubber = sea.mat(0x080e1c, 0.07, 0.1)
  const glass = sea.mat(0x154b71, 1.3, 0.48)
  // Pressure case, stabilisers, lifting frame, optical port and status lamp.
  ell(shell, gold, 0, 0, 0, 0.127, 0.248, 0.114, 16)
  cyl(shell, graphite, 0, -0.009, 0, 0.132, 0.179, 0.132, 20)
  for (const side of [-1, 1]) {
    cyl(shell, rubber, 0, side * 0.101, 0, 0.122, 0.021, 0.122, 20)
    cube(shell, gold, side * 0.161, 0.005, -0.015, 0.113, 0.024, 0.192).rotation.z = side * 0.16
    cube(shell, graphite, side * 0.202, 0.01, -0.046, 0.012, 0.133, 0.138).rotation.x = -0.26
    connect(cyl(shell, steel, 0, 0, 0, 0.008, 1), V(side * 0.086, 0.125, 0), V(0, 0.306, 0))
    cyl(shell, steel, side * 0.091, -0.02, 0.097, 0.013, 0.051).rotation.x = Math.PI / 2
  }
  cyl(shell, rubber, 0, 0.272, 0, 0.022, 0.082)
  cube(shell, graphite, 0, -0.145, -0.143, 0.015, 0.163, 0.156).rotation.x = 0.37
  for (const [r, z, h, mat] of [
    [0.092, 0.026, 0.085, graphite],
    [0.083, 0.071, 0.022, steel],
    [0.077, 0.092, 0.037, rubber],
    [0.067, 0.109, 0.009, glass],
  ]) {
    cyl(lens, mat, 0, 0, z, r, h, r, 24).rotation.x = Math.PI / 2
  }
  ell(lens, glass, 0, 0, 0.115, 0.061, 0.061, 0.031, 14)
  ell(lens, steel, 0.019, 0.029, 0.139, 0.013, 0.007, 0.005, 8)
  ell(lens, sea.mat(0xff4241, 0.5, 1.9), -0.061, 0.07, 0.085, 0.009, 0.009, 0.009, 8)
  batch(shell, sea)
  batch(lens, sea)
  const cord = cyl(scene, graphite, 0, 0, 0, 0.0042, 1, 0.0042, 6)
  return { root, lens, cord }
}

// Use the achieved depth after an early turn in every camera.
export function escortDepth(turnDepth: number) {
  return Math.min(23, turnDepth * .72)
}

// Meet a short no-fins ascent during the first pull. The swimmer
// doesn't have a long blade for the escort to leave room for.
export function escortApproach(d: {code: string, best: number}) {
  return 1.32 + d.best * (d.code === 'CNF' ? .54 : .62)
}

// The tracking and TV cameras follow the same point on the moving hood.
export function hoodHeight(player: Athlete, site, time: number) {
  const anchor = player.root.position
  const hood = player.root.localToWorld(player.suit.bones.Head.point(V(0, .863, .064)))
  return hood.y - displacement(site, anchor.x, anchor.z, time)
}

// Rig the second cable a little farther round the rim on a deep
// Dahab line so the full housing fits the portrait view of the arch.
function outerCable(d: Dive) {
  return d.site.id === 1 ? smooth((d.target - 50) / 15) : 0
}

function plateApproach(d: Dive) {
  return smooth((d.d - d.target + 8) / 8)
}

// The replay camera looks across the two cables. Match the pod's
// approach without moving it or the line to suit the observer. Compute
// the bearing from the dive clock so a paused seek gives the same shot.
export function ascentYaw(d: Dive, remaining: number, aspect: number) {
  const turn = d.up ? turnAge(d) : 0
  const passage = d.sled ? 0 : archView(d.site.id, d.depth, d.target, turn)
  let side = .42
  if (d.code === 'CWT' || d.code === 'CWTB') {
    // On the outer cable the broad face of the monofin is visible
    // from the arch bearing. Leave room for the housing on phones.
    const narrow = smooth((.65 - aspect) / .15)
    // Ease around the blade as the diver settles. A fixed bearing
    // flattens the wings into a line during the long glide.
    const face = .07 - .15 * smooth((d.d - 4) / 10)
    const down = d.code === 'CWT' ? mix(face, .09 * narrow, outerCable(d)) : side
    // Both side cameras now share the monofin ascent angle.
    const escort = smooth((39 - d.d) / 10) * smooth((d.target - 35) / 5)
    const up = d.code === 'CWT' ? 0 : mix(.09, -.28, escort)
    // Over a shallow bottom the camera looks down on the plate, and the wing
    // leaning over the hand would cross the line. Step round it a little.
    const near = plateApproach(d)
    const above = d.code === 'CWT' ? ([31, 70].includes(d.site.id) ? .35 : .04) * near : 0
    side = mix(down * (1 - near) + above, up, smooth((turn - .35) / 2.8))
  }
  return side * (1 - passage) * smooth(remaining / 6)
}

// The pilot travels parallel to the line, leading the descent. Brake ahead
// of the tag, tilt the lens toward the plate and leave room for the safeties.
export function pilot(d, chamber, motion, time) {
  const rise = d.up ? smooth(turnAge(d) / 2.86) : 0
  const approach = smooth((d.d - d.target + 4.5) / 4.5)
  const full = smooth(d.d / 5)
  // The finned return lane runs almost directly down the usual sightline.
  // Film across it so the line stays between the diver and the escort.
  // Begin easing round on approach instead of whipping round at the tag.
  const fins = !chamber && (d.code === 'CWT' || d.code === 'CWTB')
  const offset = .20 * outerCable(d)
  // Look across the full blade at the plate. Leave the second cable
  // farther out so its housing stays clear of the diver's chest.
  const bottom = fins ? 2.08 : 2.3
  const angle = motion ? mix(1.8 + offset, bottom, plateApproach(d)) : 1.86 + offset
  const az = (fins ? mix(angle, 1.14, rise) :
    -0.465 - 0.32 * rise + 0.195 * approach) + (motion ? 0.047 * Math.sin(time * 0.19) : 0)
  const span = 4.12 + 0.31 * rise - 0.42 * approach
  // Keep both housing and umbilical inside narrow vertical pool shafts.
  // On a one-sided cliff the rock outcrops project into the camera
  // lane. Keep the pod in open water. Round sinkholes have wider banks.
  const bank = fins && d.site.id > 2 && d.site.feature !== 'belize' && hasCliff(d.site)
  const distance = chamber ? Math.min(span, chamber.radius - 0.57) : bank ? Math.min(span, 2.55 / Math.sin(az)) : span
  const lead = mix(0.26, -0.38, rise) * full * (1 - approach)
  const y = -Math.max(1.31, d.d + lead - 0.18 * approach)
  const location = V(Math.cos(az) * distance, y, Math.sin(az) * distance)
  const turn = d.up ? smooth(turnAge(d) / 1.8) : 0
  const aim = V(0.36 * (1 - full), -Math.max(1.19, d.d) + mix(0.21, -0.287, turn), -0.16 - 0.18 * rise)
  // Track the change of side at the plate. A pilot in a narrow shaft
  // is closer to the return lane, so allow for the trailing blade.
  const pivot = Math.sin(Math.PI * turn)
  aim.x += .37 * turn + .31 * pivot
  aim.z -= .58 * turn + .2 * finsWide(d)
  if (fins && d.up) aim.x -= .36 * rise * smooth((escortDepth(d.best) + 5 - d.d) / 9)
  // Lead the hands as the athlete moves around the float on ascent.
  const exit = rise * smooth((4.2 - d.d) / 2.7)
  aim.x += 0.18 * exit
  aim.y += 0.135 * exit
  // Frame the actual hip pivot during the duck dive. The plate depth
  // readout is ahead of the pelvis when the legs are still above water.
  const fold = d.sled ? 0 : (1 - smooth((d.t - 1.55) / 1.11)) * (1 - turn)
  aim.x += 0.72 * fold
  aim.y += 1.14 * fold
  location.y += 0.51 * fold
  // Tip the lens toward the shelf during the final metres at the Shores.
  const shelf = d.site?.feature === 'canyon' && d.target <= 15 ? approach : 0
  location.y += 0.97 * shelf
  aim.y -= 0.42 * shelf
  const height =
    4.21 +
    2.28 * fold +
    0.96 * shelf +
    0.24 * exit +
    0.31 * rise +
    0.19 * approach +
    0.41 * (1 - full) +
    // A change in ballast alters the stroke phase at the turn.
    // Allow space for fully extended fingertips in a narrow shaft.
    (chamber ? 0.32 + .91 * turn + .83 * pivot : 0)
  // A broadside view needs less extra space on a phone. Keep the
  // hands legible over the plate while allowing room for a blade arc.
  const bladeRoom = d.e.style === 'bi' ? .32 * pivot : 0
  const width = 2.98 + 2.31 * fold + (fins ? .58 : 1.38) * Math.max(approach, pivot) + bladeRoom +
    (chamber ? 1.1 * pivot + .2 * turn : 0)
  return { location, aim, height, width }
}

export function runPod(pod, path, cam, onAir) {
  const { root, lens, cord } = pod
  const { location, aim } = path
  // Keep the pressure housing and its vertical cable out of the camera's
  // sightline to the diver. A proximity test alone misses the pod entirely
  // covering the swimmer when a portrait view or a wide orbit pulls back.
  const x = cam.position.x - aim.x, z = cam.position.z - aim.z
  const dx = location.x - aim.x, dz = location.z - aim.z
  const span2 = x * x + z * z
  const along = x * dx + z * dz
  const across = x * dz - z * dx
  const overlaps = along > 0 && along < span2 && across * across < 1.35 ** 2 * span2
  root.visible = cord.visible = !onAir && !overlaps && cam.position.distanceToSquared(location) > 3.25 ** 2
  if (!root.visible) return
  root.position.copy(location)
  root.rotation.y = Math.atan2(aim.x - location.x, aim.z - location.z)
  lens.rotation.x = Math.atan2(location.y - aim.y, Math.hypot(location.x - aim.x, location.z - aim.z))
  const start = V(location.x, location.y + 0.305, location.z)
  connect(cord, start, V(location.x * 0.92, -0.014, location.z * 0.92))
}

export function broadcastShot(world, path, water) {
  const { camera: cam, player, dive: d, time } = world
  const { ready, surface, depart, rising } = water
  const pool = d.pool
  const pos = player.root.position
  if (water.jumping && depart < 1.21) {
    world.feed = 'Deck cam'
    return blockCamera(world, V(), true)
  }
  // Waiting for the depth gauge alone kept the cut underwater for
  // several frames after the swimmer's mask had cleared the surface.
  const finish = surface || rising > .836 || d.recover ||
    (!pool && rising > .3 && hoodHeight(player, d.site, time) >= .057)
  const above = ready || finish || (!d.up && depart < (pool ? 0.51 : 0.58))
  const narrow = cam.aspect < 0.96
  const bob = world.state.motion ? 0.014 * Math.cos(1.73 * time) : 0
  const focus = V()
  let height
  cam.up.set(0, 1, 0)
  if (above) {
    const push = ready && d.phase === 'count' ? smooth(1 - d.count / 3) : 0
    const end = finish && !d.recover
    const x = pool || end ? pos.x : 0.68
    const z = pool ? pos.z : -0.32
    const a = pool ? (d.drift ? wallHeading : player.root.rotation.y) + 0.36 : end ? 0.26 : -0.22 + 0.32 * push
    const dist = (end ? (narrow ? 1.95 : 1.76) : 2.66 - 0.38 * push) * Math.max(1, 0.75 / cam.aspect)
    focus.set(
      x + (end ? 0 : 0.09 * push),
      0.092 + bob - 0.2 * (!finish && !ready ? smooth(depart / 0.6) : 0),
      z,
    )
    cam.position.set(x + dist * Math.sin(a), 0.382 + bob * 2, z + dist * Math.cos(a))
    if (pool) cam.position.z = clamp(cam.position.z, -24.83, 24.83)
    height = dist * (narrow ? 0.752 : 0.656)
    world.feed = end ? 'Jury cam' : pool ? 'Deck cam' : 'Surface cam'
  } else if (pool) {
    const z = clamp(pos.z, -23.9, 23.9)
    const level = -1.19
    cam.position.set(3.68, level - 0.07, z)
    focus.set(0, level, z)
    if (water.jumping) focus.y = mix(-.48, level, smooth((depart - 1.21) / .48))
    // The safety diver stands on the near side of a static hold.
    if (d.sta) {
      cam.position.set(-3.1, -.72, z + 1.7)
      focus.set(.3, -.32, z + .2)
    }
    height = Math.max(3.17, 4.27 / cam.aspect)
    world.feed = 'Lane cam'
  } else {
    cam.position.copy(path.location)
    focus.copy(path.aim)
    height = Math.max(path.height, path.width / cam.aspect)
    world.feed = 'Diveye'
  }
  // Orbit the current broadcast subject without moving the physical pod or
  // its cable. Optical zoom preserves the clearance of the pilot's route.
  if (!d.drift && (world.yaw || world.pitch)) {
    const eye = cam.position
    const radius = eye.distanceTo(focus)
    const az = Math.atan2(eye.x - focus.x, eye.z - focus.z) + world.yaw
    const elevation = clamp(Math.asin((eye.y - focus.y) / radius) + world.pitch, -1.36, 1.36)
    const span = radius * Math.cos(elevation)
    eye.set(span * Math.sin(az), radius * Math.sin(elevation), span * Math.cos(az)).add(focus)
    if (pool) eye.z = clamp(eye.z, -24.83, 24.83)
    if (above) eye.y = Math.max(.16, eye.y)
    else {
      if (pool) eye.y = Math.max(-2.32, eye.y)
      if (world.chamber) {
        const limit = (world.chamber.radius - .34) / Math.max(.01, Math.hypot(eye.x, eye.z))
        if (limit < 1) { eye.x *= limit; eye.z *= limit }
        eye.y = Math.max(eye.y, -d.site.max + .16)
      }
      if (world.shoreFloor) eye.y = Math.max(eye.y, .57 - world.shoreFloor(eye.x, eye.z))
      world.clearReef?.(eye, focus)
      eye.y = Math.min(-.23, eye.y)
    }
  }
  if (!d.drift) height *= world.distance
  const fov = (360 / Math.PI) * Math.atan(height / (2 * cam.position.distanceTo(focus)))
  if (Math.abs(fov - cam.fov) > 0.001) {
    cam.fov = fov
    cam.updateProjectionMatrix()
  }
  cam.lookAt(focus)
}
