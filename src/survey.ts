import { swimReserve } from './recovery.ts'
import { munkName, passingSchool } from './munk-rays.ts'
import { redSeaLife, type Portrait, type Refuge } from './red-sea.ts'
import { livingReef } from './living-reef.ts'
import { coralGuards } from './coral-guard.ts'
import { Horizon } from './horizon.ts'
import { FrameBudget } from './performance.ts'
import { watchPlay } from './play-focus.ts'
import { SwimInput } from './swim-input.ts'
import { Observation, dailySubject, recordSighting } from './encounters.ts'
import * as T from 'three'
import { V, Sea } from './ocean.ts'
import { Athlete } from './diver.ts'
import { bottom, habitat } from './habitat.ts'
import { casinoPoint } from './casino-point.ts'
import { animalAt, animalSize, reserves, wildlife } from './wildlife.ts'
import { sharedRenderer, releaseTree, plankton, fishSchool } from './scene.ts'
import { clamp, mix, smooth } from './engine.ts'
import { icon } from './icons.ts'
import { sites } from './world.ts'
import { withVisitors } from './visibility.ts'
const { sin, cos, PI, abs, hypot } = Math
const arc = (a) => Math.atan2(sin(a), cos(a))
const ease = (v, d, k, dt) => mix(v, d, 1 - Math.exp(-dt * k))
const up = V(0, 1, 0)
// The pace of an animal that keeps to its place.
const still = V()
const lensFov = aspect => 61 + Math.max(0, 1 - aspect) * 31
const frameSpan = (aspect, fov) => 2 * Math.tan(fov * PI / 360) * Math.min(1, aspect)
export function starText(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars)
}
// The third star takes an approach and some patience, and pays for both.
export const starPay = [0, 20, 60, 130]
export function photoValue(prev, stars) {
  return Math.max(0, starPay[stars] - starPay[prev?.stars || 0])
}
// Every star paid 90 before. What was paid for a subject stays with it, so
// tabs of both kinds can be joined.
export const paidFor = (photo?: { stars: number, paid?: number }) => photo?.paid ?? 90 * (photo?.stars || 0)
export function keepPhoto(state, id: string, stars: number, depth = 0) {
  const old = state.surveys[id], gain = photoValue(old, stars)
  state.surveys[id] = { stars: Math.max(old?.stars || 0, stars), depth: +depth.toFixed(1), when: Date.now(), paid: paidFor(old) + gain }
  state.credits += gain
  return gain
}
// What the player does for a picture, beside holding it in the frame. All four
// make three stars. Two of them, with the animal near or calm, make two.
const sun = V(-.28, 1, -.19).normalize()
export function pictureMoment(animal: Swim['subjects'][number], eye: T.Vector3, side: boolean) {
  const from = eye.clone().sub(animal.pos), distance = from.length()
  return { near: distance <= animal.near, calm: animal.trust >= 1, side, light: from.dot(sun) >= .04 * distance }
}
// A new focal length arrives within half a second, at an even rate to the eye.
export function glideZoom(zoom: number, goal: number, dt: number) {
  return abs(goal / zoom - 1) < .002 ? goal : zoom * (goal / zoom) ** (1 - Math.exp(-9 * dt))
}
export function scorePicture(point, distance, detail, viewFactor, clear = true, fill = detail) {
  if (!clear || point.z > 1 || point.z < -1 || distance < 1.6) return 0
  const offset = Math.hypot(point.x, point.y)
  if (offset > 0.54 || detail < 0.085 || fill > 1) return 0
  if (offset < 0.23 && detail > 0.21 && fill < 0.68 && viewFactor > 0.72) return 3
  if (offset < 0.36 && detail > 0.14 && fill < 0.79) return 2
  return 1
}
// A locked finder represents just the named subject. In manual mode the
// name, range, stars and shutter all follow the same best-framed animal.
export function photoSubject(view, subject, track) {
  let best = view.inspect(subject)
  if (!track) {
    for (let i = 0; i < view.animals.length + (view.swimmer?.residents?.length ?? 0); i++) {
      if (i === subject) continue
      const other = view.inspect(i)
      // A cropped animal under the crosshair still owns the range and
      // hint when the last tracked subject is completely out of sight.
      if (other.stars > best.stars || (!best.stars && other.centered &&
          (!best.centered || focusRank(other) < focusRank(best)))) best = other
    }
  }
  return best
}
function focusRank(shot: ReturnType<CameraReef['inspect']>) {
  return (shot.blocked || !shot.clear ? 1 : 0) + hypot(shot.point.x, shot.point.y)
}
// Measure the visible body, tail and wings in the same camera that saves
// the photo. No per-vertex allocations or reads from the WebGL framebuffer.
const lens = new T.Matrix4(), localLens = new T.Matrix4()
function silhouette(root: T.Group, cam: T.PerspectiveCamera) {
  lens.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity, clipped = false
  root.traverseVisible(part => {
    if (!(part instanceof T.Mesh)) return
    const e = localLens.multiplyMatrices(lens, part.matrixWorld).elements
    const p = part.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const w = e[3]*x + e[7]*y + e[11]*z + e[15]
      if (w <= cam.near || w >= cam.far) {
        clipped = true
        continue
      }
      const u = (e[0]*x + e[4]*y + e[8]*z + e[12]) / w
      const v = (e[1]*x + e[5]*y + e[9]*z + e[13]) / w
      left = Math.min(left, u)
      right = Math.max(right, u)
      top = Math.max(top, v)
      bottom = Math.min(bottom, v)
    }
  })
  const width = Math.max(0, (right - left) * .5), height = Math.max(0, (top - bottom) * .5)
  // A small subject needs sufficient pixel detail on the shorter axis.
  // A large one can use the entire image along the longer axis.
  return {
    detail: Math.max(width * cam.aspect, height) / Math.min(cam.aspect, 1),
    fill: Math.max(width, height),
    cropped: clipped || left < -1 || right > 1 || top > 1 || bottom < -1,
  }
}
export function fitsFrame(target, cam) {
  return !silhouette(target.root, cam).cropped
}

// One thing to do next. Whoever does what it says gets the third star.
export function framingHint(photo, zoom, paddling = false) {
  if (photo.blocked) return 'Wait for a clear view'
  if (!photo.centered) return 'Center the animal'
  if (photo.cropped || photo.distance < 1.6)
    return zoom > 1 ? 'Hold Back up or zoom out' : 'Hold Back up for more room'
  if (photo.fill >= .68) return 'Give it more room for extra stars'
  if (photo.stars === 3) return 'Take the shot'
  const { near, calm, light } = photo.moment ?? {}
  if (photo.alarm > .22) return 'Startled · let it settle'
  if (!near) return photo.coming ? 'Hold still · it is coming closer' : 'Swim closer'
  if (!calm) return paddling ? 'Release Swim and coast' : 'Hold still · it is getting used to you'
  if (photo.detail <= .21) return zoom < 2.2 ? 'Zoom in' : 'Swim closer'
  if (hypot(photo.point.x, photo.point.y) >= .23) return 'Center the animal'
  if (!light) return 'Dark against the light · swim to rise above it'
  return photo.target.wings ? 'Wait for a front or side view' : 'Wait for a side view'
}

// Animals that keep to one place on the reef earn no stars. Their picture
// only has to show them clearly.
function residentHint(photo, zoom, track) {
  if (photo.blocked) return 'Wait for a clear view'
  if (!photo.centered) return 'Center the animal'
  if (!photo.clear) return track ? 'Hold Swim to come round to it' : 'Rock in the way · Track to swim round'
  if (photo.fill > 1) return zoom > 1 ? 'Hold Back up or zoom out' : 'Hold Back up for more room'
  if (photo.near && !photo.ready) return 'Release Swim and hold still'
  return photo.ready ? 'Take the shot' : track ? 'Hold Swim to get closer' : 'Swim closer or zoom in'
}

export class Swim {
  declare zone: number
  declare kit: import('./engine.ts').Kit
  declare pos: T.Vector3
  declare v: T.Vector3
  declare way: T.Vector3
  declare speed: number
  declare yaw: number
  declare pitch: number
  declare bearing: number
  declare aim: number
  declare turn: number
  declare pan: number
  declare power: number
  declare t: number
  declare cycle: number
  declare push: number
  declare energy: number
  // How full the reserve can get, after the dives before this swim.
  declare rested: () => number
  declare home: boolean
  declare descending: number
  declare ascending: boolean
  declare surface: boolean
  declare recovering: boolean
  declare escaped: boolean
  declare next: T.Vector3
  declare forward: T.Vector3
  declare normal: T.Vector3
  // Rock and reef fish that stay in one place.
  declare refuges: Refuge[]
  // Those of them that can be looked for by name, after the subjects.
  declare residents: Portrait[]
  declare course: T.Vector3
  declare subjects: { range?: number; near?: number; trust: number; length: number; clearance: number; pos: T.Vector3; velocity: T.Vector3; alarm: number; clock: number; response: number; }[]

  constructor(zone, kit, first = 0, aspect = 1) {
    this.zone = zone
    this.kit = kit
    this.refuges = []
    this.residents = []
    this.course = V()
    this.pos = V(zone === 2 ? 4.65 : 1.85, -3.18, 0)
    this.v = V()
    this.way = V()
    this.speed = 0
    this.turn = 0
    this.pan = 0
    this.power = 0
    this.t = 0
    this.cycle = 0
    this.push = 0
    this.energy = 100
    this.rested = () => 100
    this.home = false
    this.descending = 0
    this.ascending = false
    this.surface = false
    this.recovering = false
    this.escaped = false
    this.next = V()
    this.forward = V()
    this.normal = V()
    this.subjects = reserves[zone].species.map((name, i) => {
      const { length, reach } = animalSize(name)
      return { length, clearance: Math.max(1.72, reach + .38), pos: animalAt(zone, i, 0), velocity: V(),
        alarm: 0, trust: 0, clock: 0, response: name === 'California halibut' ? .28 :
          name.includes('turtle') ? .52 : name === 'Whale shark' ? .33 : .86 }
    })
    this.resize(aspect)
    // Open a journal link in sight of its animal, which swims away from there.
    // The first star is easy. The others are the player's to earn, so begin
    // beyond photo range, and well inside the visibility of murky water. Pale
    // sand shows an animal from above. The dark slope at the Casino swallows
    // it, so start beside it there, with lit water behind.
    // Only entry sets the viewpoint. Changing subjects never teleports it.
    const start = this.subjects[first] ? first : 0
    const { pos, near, length } = this.subjects[start], { vis } = sites[reserves[zone].site]
    const across = Math.atan2(this.pos.z - pos.z, this.pos.x - pos.x)
    const heading = animalAt(zone, start, .1, this.next).sub(pos), tail = Math.atan2(-heading.z, -heading.x)
    // Allow for a ray that dives into its gully in the first few seconds.
    const steep = [.35, .35, .35, .58, .17][zone], ahead = animalAt(zone, start, 3, this.next).y
    const span = Math.min(1.7 * near, near + 6.5, .74 * vis, Math.max(1.3 * near, 6.2 * length)) * cos(steep)
    // Behind its shoulder, on the nearer side, or wherever no rock is between.
    // The leopard shark opens under its shoal of topsmelt.
    const side = Math.sign(arc(across - tail)) || 1, shoal = zone === 3 && start === 0
    for (const turn of [.5, -.5, .2, .7, -.7, 1, -1]) {
      const bearing = shoal ? across : tail + side * turn
      this.pos.set(pos.x + span * cos(bearing), Math.min(-3.18, ahead + span * Math.tan(steep)), pos.z + span * sin(bearing))
      this.keepClear(this.pos, 1.82, -.46)
      if ([0, 1, 2, 3].every(t => this.sees(animalAt(zone, start, t, this.next), .97 * vis))) break
    }
    this.forward.subVectors(pos, this.pos).normalize()
    this.bearing = this.yaw = Math.atan2(this.forward.x, -this.forward.z)
    this.aim = this.pitch = Math.asin(this.forward.y)
  }
  // No bank or ridge between here and there, nor too much murky water.
  sees(point: T.Vector3, far: number) {
    if (this.pos.distanceTo(point) > far) return false
    for (let j = 1; j < 13; j++) {
      const { x, y, z } = this.normal.lerpVectors(this.pos, point, j / 13)
      if (y < -bottom(x, z, this.zone) + .2) return false
    }
    return true
  }
  // The same for an animal that lives on the reef: some way short of
  // the place its picture is taken from, and looking at it.
  meet({ pos, stand }: Portrait) {
    const { pos: p, forward } = this
    p.copy(stand).addScaledVector(forward.subVectors(stand, pos).normalize(), 2.6)
    this.keepClear(p, 1.82, -.46)
    forward.subVectors(pos, p).normalize()
    this.bearing = this.yaw = Math.atan2(forward.x, -forward.z)
    this.aim = this.pitch = Math.asin(forward.y)
  }
  resize(aspect) {
    // Use the unzoomed lens. Zooming for detail must never move the diver.
    const span = frameSpan(aspect, lensFov(aspect)), { vis } = sites[reserves[this.zone].site]
    for (const a of this.subjects) {
      a.range = Math.max(a.clearance + .54, a.length / (.58 * span))
      a.near = Math.min(1.15 * a.range + .35, .68 * vis)
    }
  }
  keepClear(p, bedMargin, ceiling, slide = false) {
    // The terrain and animals can move the camera into each other's bounds.
    // Recheck after sliding along a body, including in an untracked pass.
    const bodies = [...this.subjects, ...this.refuges.filter(a => a.pos.distanceToSquared(p) < 16)]
    // Homes on a reef overlap and hand a swimmer from one to the next, a little
    // less far each time.
    const passes = this.refuges.length ? 64 : 4
    for (let pass = 0; pass < passes; pass++) {
      let moved = false
      const floor = -bottom(p.x, p.z, this.zone) + bedMargin
      if (slide && p.y < floor - .00001) {
        // Slide along the reef normal. Pushing straight up into an animal
        // above the eye can eject it sideways on a sloping seabed.
        const dx = bottom(p.x + .05, p.z, this.zone) - bottom(p.x - .05, p.z, this.zone)
        const dz = bottom(p.x, p.z + .05, this.zone) - bottom(p.x, p.z - .05, this.zone)
        const n = this.normal.set(dx * 10, 1, dz * 10)
        p.addScaledVector(n, (floor - p.y) / n.lengthSq())
        moved = true
      } else p.y = clamp(p.y, floor, ceiling)
      for (const a of bodies) {
        const delta = this.normal.copy(p).sub(a.pos)
        const d = delta.length()
        if (d >= a.clearance - .00001) continue
        if (d < .00001) delta.copy(up)
        p.copy(a.pos).addScaledVector(delta.normalize(), a.clearance)
        moved = true
      }
      if (!moved) return
    }
    p.y = clamp(p.y, -bottom(p.x, p.z, this.zone) + bedMargin, ceiling)
  }
  kick() {
    if (!this.ascending && !this.recovering) this.push = .48
  }
  tick(dt, u) {
    this.t += dt
    this.descending = Math.max(0, this.descending - dt)
    const { pos: p } = this
    for (const [i, a] of this.subjects.entries()) {
      // React to the swimmer, never to the position of the follow camera.
      // A close, powered approach speeds up both the animal and its fins.
      // The clock only advances, so settling down never snaps it backwards.
      const gap = p.distanceTo(a.pos) - a.clearance
      const nearby = smooth(1 - gap / 2.8)
      const disturbance = nearby * Math.max(smooth((this.power - .21) / .67), smooth(1 - gap / .65))
      a.alarm = ease(a.alarm, disturbance, disturbance > a.alarm ? 3.7 : .92, dt)
      // Coast, and it gets used to you. Kicks wear that off and a scare ends it.
      const calm = !u.swim && !u.back && this.power < .22 && a.alarm < .22, distance = gap + a.clearance
      const heed = smooth((2.1 - distance / a.near) / .7)
      a.trust = clamp(a.trust + dt * (calm ? heed / 3.2 : -.16 - 1.2 * a.alarm), 0, 1)
      // Its round then brings it back sooner, and it lingers when it is close.
      const pace = mix(.45, 1.7, smooth((distance - .8 * a.near) / a.near))
      a.clock += dt * (1 + a.alarm * a.response) * mix(1, pace, smooth(a.trust))
      a.velocity.copy(a.pos)
      animalAt(this.zone, i, a.clock, a.pos)
      a.velocity.sub(a.pos).multiplyScalar(dt > 0 ? -1 / dt : 0)
    }
    const target = this.subjects[u.subject], resident = this.residents[u.subject - this.subjects.length]
    const look = this.next.copy((resident ?? target).pos).sub(p), { course } = this
    const steer = u.right - u.left,
      vertical = u.up - u.down
    if (u.track) {
      // The body needs a fifth of a second to come round. Aim nearly that far
      // ahead to keep a crossing animal in the middle of a long lens.
      const velocity = resident ? still : target.velocity, { way } = this, lead = .16
      const x = look.x + lead * (velocity.x - way.x), z = look.z + lead * (velocity.z - way.z)
      this.bearing = Math.atan2(x, -z)
      this.aim = Math.atan2(look.y + lead * (velocity.y - way.y), hypot(x, z))
    } else {
      // A long lens magnifies the turn as well.
      const pan = dt / (u.zoom || 1)
      this.bearing += steer * pan * 1.25
      this.aim += pan * (u.lookUp - u.lookDown) * 0.98
    }
    this.aim = clamp(this.aim, -1.18, 1.18)
    const slip = arc(this.bearing - this.yaw)
    // Limit large subject changes to one continuous pan that gathers speed.
    // Small corrections still use the normal steering response.
    const across = clamp(slip, -.52, .52) * (1 - Math.exp(-dt * 5.1))
    const rise = clamp(this.aim - this.pitch, -.46, .46) * (1 - Math.exp(-dt * 4.9))
    const sweep = hypot(across, rise), most = (this.pan + 10 * dt) * dt
    const share = u.track && sweep > most ? most / sweep : 1
    this.yaw += across * share
    this.pitch += rise * share
    if (dt > 0) this.pan = sweep * share / dt
    this.turn = ease(this.turn, clamp(slip, -0.69, 0.69), 4, dt)
    this.forward.set(sin(this.yaw) * cos(this.pitch), sin(this.pitch), -cos(this.yaw) * cos(this.pitch))
    if (u.back || this.ascending || this.recovering) this.push = 0
    const swim = u.swim || this.push > 0
    this.push = Math.max(0, this.push - dt)
    const top = 1.62 + (this.kit.speed || 0) * 2
    let speed = top * (u.back ? -.61 : swim ? 1 : 0), lift = 0
    course.copy(this.forward)
    if (u.track && resident && swim && !u.back && !this.ascending && !this.recovering) {
      // Swim round to where it can be seen from, and come to rest there.
      const gap = course.subVectors(resident.stand, p).length()
      course.divideScalar(Math.max(gap, .001))
      speed = Math.min(top, 1.3 * gap)
    } else if (u.track && swim && !u.back && !this.ascending && !this.recovering) {
      // Match the subject's closing speed instead of chasing its centre.
      // Ease off during a turn to a new subject, then glide into photo range.
      const away = look.length(), gap = away - target.range
      const closing = target.velocity.dot(look.normalize())
      speed = clamp(gap * .5 + closing, -.72, top) * Math.max(0, this.forward.dot(look))
      // Come in from a little above, where the light falls on its back.
      lift = clamp(1.2 * (Math.min(-2.7, target.pos.y + .42 * hypot(target.pos.x - p.x, target.pos.z - p.z)) - p.y), -.5, .5) * smooth(2 - away / target.near)
    }
    const effort = this.ascending || this.recovering || this.descending > 0 ? 1 :
      Math.min(1, abs(speed) / top + abs(vertical))
    this.power = ease(this.power, effort, effort ? 3.6 : 2.45, dt)
    // The two blade sweeps are half a cycle apart. Let drag integrate
    // the thrust ripple so the body carries momentum between kicks.
    this.cycle += dt * (.128 + .665 * this.power)
    speed *= 1 + .23 * this.power * sin(4 * PI * this.cycle)
    const current = 0.054 + 0.016 * this.zone
    const drag = swim || u.back ? 2.36 : 1.29 - (this.kit.glide || 0) * 3
    this.v.x = ease(this.v.x, course.x * speed + current * sin(this.t * 0.31), drag, dt)
    this.v.z = ease(this.v.z, course.z * speed + current * cos(this.t * 0.21), drag, dt)
    // Backing away from a tracked animal should widen the shot. Reversing
    // along a downward gaze used to surface the swimmer and narrow the lens.
    const verticalThrust = u.track && u.back ? 0 : course.y * speed
    this.v.y = ease(
      this.v.y,
      this.ascending || this.recovering
        ? 1.48
        : this.descending > 0
          ? -1.15
          : verticalThrust + lift + vertical * 1.16,
      3.35,
      dt,
    )
    // Brake only the component closing on a moving animal. Tangential
    // motion survives, so a manual swimmer can slide past a wing or tail.
    for (const a of [...this.subjects, ...this.refuges]) {
      const normal = this.normal.copy(p).sub(a.pos)
      const gap = normal.length() - a.clearance
      if (gap > 2) continue
      normal.normalize()
      const limit = a.velocity.dot(normal) - 1.8 * gap
      this.v.addScaledVector(normal, Math.max(0, limit - this.v.dot(normal)))
    }
    const x0 = p.x, y0 = p.y, z0 = p.z
    p.addScaledVector(this.v, dt)
    const radius = hypot(p.x, p.z)
    this.escaped = radius > 23.5
    if (radius > 24) {
      p.x *= 24 / radius
      p.z *= 24 / radius
    }
    this.keepClear(p, 1.82, -.46)
    // Only count distance actually covered along the edge or sea floor.
    if (dt > 0) this.way.set(p.x - x0, p.y - y0, p.z - z0).divideScalar(dt)
    this.speed = dt > 0 ? this.way.length() : 0
    this.surface = p.y >= -0.69
    if (this.surface) this.ascending = false
    this.energy = clamp(
      this.energy + dt * (this.surface ? 14 : -(0.29 + 0.59 * this.power) * (1 - (this.kit.eff || 0))),
      0,
      this.rested(),
    )
    if (this.energy <= 0) this.ascending = this.recovering = true
    if (this.energy >= 50) this.recovering = false
    if (this.surface && this.v.y > 0) this.v.y = 0
  }
}
// The photo scenes use either the sand material (grit, optional rock)
// or the kelp forest's triplanar stone material.
export function reefReady(uniforms: T.ShaderMaterial['uniforms']) {
  const ground = uniforms.stone ?? uniforms.grit
  return !!ground?.value?.image && (!uniforms.rock || !!uniforms.rock.value?.image)
}

export class CameraReef {
  declare swim: (time: number) => void
  declare school: (time: number, depth: number) => void
  declare residents?: ReturnType<typeof redSeaLife>
  declare shadows: T.Vector3[]
  declare particles: T.Points
  declare animals: { name: string, root: T.Group, length: number, reach: number, wings: boolean }[]
  declare bed: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare zone: number
  declare host: HTMLElement
  declare state: ReturnType<typeof import('./equipment.ts').fresh>
  declare low: boolean
  declare scene: T.Scene
  declare camera: T.PerspectiveCamera
  declare sight: T.Raycaster
  declare dive: { site: typeof sites[number], target?: number }
  declare coastline?: T.Mesh
  declare sea: Sea
  declare renderer: T.WebGLRenderer
  declare actor: Athlete
  declare player: Athlete
  declare swimmer: Swim
  declare trail: boolean
  declare zoom: number
  declare budget: FrameBudget
  declare horizon: Horizon
  declare w: number
  declare h: number
  declare trailEye: T.Vector3
  declare opening?: boolean

  constructor(host, state, zone, kit, first = 0) {
    this.zone = zone
    this.host = host
    this.state = state
    this.low = state.quality === 'Low'
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(61, 1, 0.035, 160)
    this.sight = new T.Raycaster()
    this.dive = { site: sites[reserves[zone].site] }
    const park = this.dive.site.id === 39
    if (park) this.dive.target = 10
    this.sea = new Sea(this.scene, park ? this.dive.site : { ...this.dive.site, water: 'open' })
    this.sea.u.dusk.value = state.lighting === 'Dusk' ? 0.37 : state.lighting === 'Low light' ? 0.57 : 0
    this.renderer = sharedRenderer()
    host.prepend(this.renderer.domElement)
    this.renderer.domElement.ondblclick = null
    if (!park && !this.sea.shelf) this.sea.u.abyss.value.setRGB(0.014, 0.225 + zone * 0.009, 0.365 + zone * 0.028)
    this.sea.u.fog.value = 1.73 / this.dive.site.vis
    this.actor = this.player = new Athlete(this.scene, this.sea, kit)
    this.swimmer = new Swim(zone, kit, first, (host.clientWidth || innerWidth) / (host.clientHeight || innerHeight))
    this.swimmer.rested = () => swimReserve(state.recovery)
    this.swimmer.energy = this.swimmer.rested()
    this.trail = false
    this.zoom = 1
    this.budget = new FrameBudget(host, state)
    habitat(this)
    if (park) this.coastline = casinoPoint(this)
    wildlife(this)
    this.residents = redSeaLife(this)
    if (this.residents) {
      this.swimmer.refuges = this.residents.refuges
      this.swimmer.residents = this.residents.portraits
      const sought = this.swimmer.residents[first - this.animals.length]
      if (sought) this.swimmer.meet(sought)
    }
    const corals = livingReef(this)?.colonies
    if (corals && this.residents)
      this.swimmer.refuges = [...this.residents.refuges, ...coralGuards(corals, zone, this.residents.portraits.map(o => o.stand))]
    plankton(this)
    fishSchool(this)
    this.horizon = new Horizon(this)
    this.resize()
    // Hand every shader over at once, and the driver builds them side by side
    // while the loading curtain comes down. The swimmer is needed last.
    const { scene, horizon, actor } = this, swimmer = actor.root
    for (const part of [...scene.children.filter((node) => node !== swimmer), horizon.scene, horizon.skySheet, swimmer])
      this.renderer.compile(part, this.camera, scene)
    this.opening = true
  }
  // Drivers finish a shader when it is first drawn, which would hold the
  // picture still in mid-swim. Behind the curtain, draw everything once on
  // both sides of the surface, wherever it is.
  prime() {
    const { scene, camera: c, horizon } = this, { y } = c.position
    const culled: T.Object3D[] = []
    scene.traverse((node) => {
      if (node.frustumCulled) culled.push(node)
      node.frustumCulled = false
    })
    withVisitors(scene, () => {
      horizon.primeWater(this)
      c.position.y = 1
      if (horizon.expose(this)) horizon.render(this)
      c.position.y = y
    })
    for (const node of culled) node.frustumCulled = true
  }
  resize() {
    const w = (this.w = this.host.clientWidth || innerWidth),
      h = (this.h = this.host.clientHeight || innerHeight)
    this.camera.aspect = w / h
    this.swimmer.resize(this.camera.aspect)
    const ratio = this.budget.density(w, h, this.state.quality, devicePixelRatio || 1)
    this.renderer.setDrawingBufferSize(w, h, ratio)
  }
  render(dt) {
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize()
    const a = this.actor,
      c = this.camera,
      s = this.swimmer,
      t = s.t,
      p = s.pos
    this.swim(t)
    this.school(t, -p.y)
    this.residents?.(t, p)
    this.shadows[3].copy(p)
    a.root.visible = this.trail
    const air = smooth((p.y + 1.85) / 1.16)
    const swell = this.state.motion ? 0.016 * sin(t * 2.2) : 0
    a.root.position.copy(p)
    const dir = s.forward
    const side = V().crossVectors(dir, up).normalize()
    const lift = V().crossVectors(side, dir).normalize()
    const aim = p.clone().addScaledVector(dir, 5)
    c.up
      .copy(lift)
      .addScaledVector(side, s.turn * 0.057)
      .normalize()
    if (this.trail) {
      a.root.position.y = mix(p.y, -0.481 + swell, air)
      a.root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(side.clone().negate(), dir, lift.clone().negate()),
      )
      a.root.rotateY(s.turn * 0.27)
      a.root.rotateX(.045 * sin(4 * PI * s.cycle - .42) * s.power)
      a.root.rotateY(.083 * sin(2 * PI * s.cycle) * s.power * (1 - air))
      if (air > 0) a.root.quaternion.slerp(new T.Quaternion().setFromAxisAngle(up, PI - s.yaw), air)
      a.animate({
        style: 'bi',
        cycle: s.cycle,
        power: s.power * (1 - air),
        time: t,
        pool: true,
        pose: air,
        breath: air * (0.23 + 0.31 * sin(t * 1.22)),
        mouth: air * (0.12 + 0.17 * sin(t * 1.22)),
      })
      c.position.copy(p).addScaledVector(dir, -3.48).addScaledVector(lift, 1.26).addScaledVector(side, 0.77)
      aim.copy(p).addScaledVector(dir, 1.12)
    } else {
      c.position.copy(p)
      if (this.state.motion) {
        const sway = s.power * (1 - air) / this.zoom
        c.position.y += .018 * sin(t * 2.2) + .013 * sin(4 * PI * s.cycle - .42) * sway
        c.position.addScaledVector(side, .024 * sin(2 * PI * s.cycle) * sway)
        c.up.addScaledVector(side, .014 * sin(2 * PI * s.cycle - .65) * sway).normalize()
      }
    }
    c.position.y = clamp(c.position.y, -bottom(c.position.x, c.position.z, this.zone) + 1.36, -0.22)
    // Shore bearings stay in world space as the swimmer turns underwater.
    if (air > 0) {
      const flat = V(sin(s.yaw), 0, -cos(s.yaw))
      const pt = V(p.x, 0.182 + swell, p.z)
      const waterEye = this.trail
        ? pt.clone().addScaledVector(flat, -2.64).addScaledVector(side, 0.62)
        : pt.clone()
      if (this.trail) waterEye.y += 0.29
      pt.addScaledVector(flat, this.trail ? 0.45 : 5)
      pt.y += this.trail ? -0.088 : Math.tan(clamp(s.pitch - 0.22, -0.45, 0.13)) * 5
      c.position.lerp(waterEye, air)
      c.up.lerp(up, air).normalize()
      aim.lerp(pt, air)
    }
    if (this.trail) {
      // Ease between clear viewpoints, including through the waterline.
      // Resolve the destination first so a narrowing gap between a passing
      // animal and the bed can steer the camera aside before it gets stuck.
      const ceiling = mix(-.22, .6, air)
      s.keepClear(c.position, 1.36, ceiling)
      if (this.trailEye) {
        const distance = c.position.distanceTo(this.trailEye)
        const blend = Math.min(1 - Math.exp(-dt * 12), 12 * dt / Math.max(distance, .001))
        c.position.lerp(this.trailEye, 1 - blend)
        // The desired clearance includes headroom. During the move, allow
        // the eye through a tighter gap without crossing the actual bed.
        s.keepClear(c.position, .75, ceiling, true)
      }
      this.trailEye ??= V()
      this.trailEye.copy(c.position)
    } else this.trailEye = null
    // Magnify the focal length so 2.25× means the same in both orientations.
    c.zoom = this.trail ? 1 : this.zoom
    c.fov = mix(lensFov(c.aspect) + (this.trail ? 8 : 0), this.trail ? 39 : 42, air)
    c.updateProjectionMatrix()
    c.lookAt(aim)
    this.sea.update(t, -p.y, c)
    if (this.opening) this.prime()
    this.opening = false
    this.particles.visible = this.state.motion && c.position.y < 0
    const split = this.horizon.expose(this)
    if (this.coastline) this.coastline.visible = split
    if (split) this.horizon.render(this)
    else this.renderer.render(this.scene, c)
    if (this.budget.sample(performance.now())) this.resize()
  }
  // Test the actual wings and body only if a nearer animal crosses the
  // sight line. A distant turtle shouldn't score through a passing manta.
  crossed(toward: T.Vector3, distance: number, target?: CameraReef['animals'][number]) {
    const { position } = this.camera
    this.sight.set(position, toward)
    this.sight.far = distance
    for (const a of this.animals) {
      if (a === target || this.sight.ray.distanceSqToPoint(a.root.position) > a.reach ** 2 ||
          a.root.position.distanceTo(position) > distance + a.reach) continue
      if (this.sight.intersectObject(a.root, true).length) return true
    }
    return false
  }
  inspect(i) {
    const resident = this.swimmer?.residents?.[i - this.animals.length]
    if (resident) return this.visit(i, resident)
    const target = this.animals[i],
      cam = this.camera,
      pos = target.root.position
    const distance = pos.distanceTo(cam.position)
    const point = pos.clone().project(cam)
    const towardEye = cam.position.clone().sub(pos).normalize()
    const facing = V(1, 0, 0).applyQuaternion(target.root.quaternion).dot(towardEye)
    const profile = Math.sqrt(Math.max(0, 1 - facing * facing))
    // A ray coming toward the camera can show its full span head-on.
    const view = target.wings ? Math.max(profile, facing) : profile
    const centered = point.z >= -1 && point.z <= 1 && hypot(point.x, point.y) <= .54
    let clear = cam.position.y < 0 && (!this.sea.shelf || distance <= this.dive.site.vis)
    for (let j = 1; j < 13; j++) {
      const p = cam.position.clone().lerp(pos, j / 13)
      if (p.y < -bottom(p.x, p.z, this.zone) + 0.15) {
        clear = false
        break
      }
    }
    const blocked = clear && centered && this.crossed(towardEye.negate(), distance, target)
    const { detail, fill, cropped } = centered && clear && !blocked
      ? silhouette(target.root, cam)
      : { detail: 0, fill: 0, cropped: false }
    const frame = scorePicture(point, distance, detail, view, clear && !blocked && !cropped, fill)
    const animal = this.swimmer?.subjects[i], moment = animal && pictureMoment(animal, cam.position, view > .72)
    const met = moment ? Object.values(moment).filter(Boolean).length : 4
    return {
      i,
      target,
      point,
      centered,
      detail,
      fill,
      distance,
      clear,
      blocked,
      cropped,
      moment,
      trust: animal?.trust ?? 1,
      alarm: animal?.alarm ?? 0,
      // On its way here, and near enough to wait for.
      coming: !!animal && distance < 1.7 * animal.near && animal.velocity.dot(cam.position.clone().sub(pos)) > .12 * distance,
      stars: Math.min(frame, met === 4 ? 3 : met > 1 && (!moment || moment.near || moment.calm) ? 2 : 1),
    }
  }
  // An animal that lives in the reef, in the same terms. Rays cast from its
  // home when the scene was built tell where rock hides it.
  visit(i: number, resident: Portrait) {
    const cam = this.camera, { pos, length } = resident, distance = pos.distanceTo(cam.position)
    const point = pos.clone().project(cam), centered = point.z >= -1 && point.z <= 1 && hypot(point.x, point.y) <= .54
    const clear = cam.position.y < 0 && distance < this.dive.site.vis && resident.clear(cam.position)
    const blocked = clear && centered && this.crossed(pos.clone().sub(cam.position).normalize(), distance)
    const fill = length * cam.zoom / (2 * distance * Math.tan(cam.fov * PI / 360) * Math.min(cam.aspect, 1))
    // It shows itself to whoever comes up to it and then keeps still.
    const near = distance < 1.25 * resident.stand.distanceTo(pos), quiet = !(this.swimmer.power >= .22)
    return { i, target: { name: resident.name, wings: false }, point, centered, detail: fill, fill, distance, clear, blocked, cropped: fill > 1, stars: 0,
      resident, near, ready: centered && clear && !blocked && near && quiet && fill > .15 && fill <= 1 }
  }
  destroy() {
    this.horizon.dispose()
    this.budget.dispose()
    releaseTree(this.scene)
    this.renderer.renderLists.dispose()
    const canvas = this.renderer.domElement
    canvas.onpointerdown =
      canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
      canvas.onwheel =
      canvas.onpointermove =
      canvas.ondblclick =
        null
    canvas.remove()
  }
}
// Keep the original storage key so existing players retain their photos.
const keyFor = (id) => 'abyss.survey.v1.' + id
// A visiting school can pass through a survey. Save the encounter outside
// the scored subjects so it never replaces a shark photo or changes a daily.
// Lionfish and morays are always at home in the garden. Theirs are extra
// pictures as well, so the nine stars of the reserve stay as they were.
export const bonusPhotos: { key: string, name: string, zone: number, revisit: string, label: string, again: string, resident?: boolean }[] = [
  { key: '3-munk', name: munkName, zone: 3, revisit: '3-0', label: 'Rare encounter', again: 'Revisit the Shores' },
  ...[['lionfish', 'Red Sea lionfish'], ['moray', 'Giant moray'], ['geometric', 'Geometric moray']].map(([key, name], i) =>
    ({ key: '1-' + key, name, zone: 1, revisit: '1-' + (3 + i), label: 'Reef resident', again: 'Revisit subject', resident: true })),
]
export const rayPhoto = bonusPhotos[0]
const current = {}
export function readPhoto(id) {
  try {
    const v = current[id] ?? localStorage.getItem(keyFor(id))
    return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ''
  } catch {
    return current[id] || ''
  }
}
function savePhoto(id, img) {
  current[id] = img
  try {
    localStorage.setItem(keyFor(id), img)
    return true
  } catch {
    return false
  }
}
function imageFromCanvas(canvas) {
  const thumb = document.createElement('canvas'),
    f = Math.min(1, 1100 / Math.max(canvas.width, canvas.height))
  thumb.width = Math.round(canvas.width * f)
  thumb.height = Math.round(canvas.height * f)
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height)
  return thumb.toDataURL('image/jpeg', 0.86)
}
const marks = [['near', 'Near'], ['calm', 'Calm'], ['side', 'Side on'], ['light', 'Lit']] as const
const make = (id, body, cls = 'chip', label = '') =>
  '<button type="button" id="' +
  id +
  '" class="' +
  cls +
  '" ' +
  (label ? 'aria-label="' + label + '" title="' + label + '"' : '') +
  '>' +
  body +
  '</button>'
export function explore(host, state, zone, kit, save, done, bindSound, subject, onSubject) {
  const soundState = { e: { style: 'bi' } }
  const site = reserves[zone]
  state.surveys ??= {}
  const entry = (i) => zone + '-' + i
  const pick = subject ?? site.species.findIndex((_, i) => !state.surveys[entry(i)])
  const first = Math.max(0, pick)
  const view = new CameraReef(host, state, zone, kit, first)
  const s = view.swimmer
  const visiting = zone === rayPhoto.zone ? passingSchool(view.scene) : null
  const focus = new Observation()
  let today = dailySubject()
  const controls = {
    subject: first,
    swim: 0,
    back: 0,
    left: 0,
    right: 0,
    up: 0,
    down: 0,
    lookUp: 0,
    lookDown: 0,
    track: true,
    zoom: 1,
  }

  const keymap = {
    KeyW: 'swim',
    Space: 'swim',
    KeyS: 'back',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    KeyQ: 'up',
    KeyE: 'down',
    ArrowUp: 'lookUp',
    ArrowDown: 'lookDown',
  }
  const $ = (id) => host.querySelector('#' + id)
  const text = (id, v) => {
    if ($(id).textContent !== v) $(id).textContent = v
  }
  const input = new SwimInput()
  const reverse = new SwimInput()
  const touches = new Map<number, { x: number, y: number }>()
  let lens = 1,
    pinched = false,
    scheduled = 0,
    stamp = performance.now(),
    paused = false,
    touch = matchMedia('(pointer:coarse), (max-width:700px)').matches,
    shot = false,
    notice = '',
    until = 0
  host.insertAdjacentHTML(
    'beforeend',
    '<div class="shade reefShade"></div><div id="hud" class="survey">' +
      '<div class="diveHead"><div><div class="label">Free swim</div><strong>' +
      site.name +
      '</strong><small>' +
      (view.dive.site.name === site.name ? '' : view.dive.site.name + ' · ') +
      view.dive.site.place +
      '</small></div>' +
      '<div class="row tools">' +
      make('perspective', icon('eye'), 'icon', 'Change view') +
      make('playSound', icon('sound'), 'icon', 'Sound') +
      make('pauseSwim', icon('pause'), 'icon', 'Pause swim') +
      make('exitSwim', icon('close'), 'icon', 'Return to Explore') +
      '</div></div>' +
      '<div class="surveyStatus"><b id="sDepth"></b><small id="sSpeed"></small><div class="spread"><span>Reserve</span><b id="sReserve"></b></div><div class="bar"><i id="sCharge"></i></div></div>' +
      '<div class="subject"><small id="sCount"></small><strong id="sAnimal"></strong><span id="sRange"></span></div>' +
      '<div id="finder"><i></i><i></i><i></i><i></i><b></b></div>' +
      '<div class="surveyDeck"><div id="photoCaption"><div class="photoScore"><b id="grade"></b>' +
      '<div id="sQuiet" hidden><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/>' +
      '<circle id="quietArc" cx="18" cy="18" r="15" pathLength="100"/></svg><span id="quietLabel"></span></div></div>' +
      '<div id="sMoment">' + marks.map(([, name]) => '<i>' + name + '</i>').join('') + '</div><span id="tip"></span></div>' +
      '<div class="surveyActions"><div class="row">' +
      make('sTrack', 'Track', 'chip selected') +
      make('sNext', 'Next subject') +
      make('sBack', 'Back up', 'chip', 'Back up') +
      '</div>' +
      '<div class="row">' +
      '<button type="button" id="sZoom" class="chip" title="Change zoom">1×</button>' +
      make('sSnap', icon('camera', 25) + ' Photo', 'primary', 'Take photo') +
      '</div>' +
      '<div class="row">' +
      make('sRise', 'Surface') +
      make('sSwim', 'Swim', 'secondary') +
      '</div></div></div>' +
      '<div id="sPause" hidden><div class="panel stack"><h2>Free swim</h2><p>' + (touch
        ? 'Tap Swim for a kick, hold to approach. Hold Back up to reverse. Drag to steer. Track keeps the subject in view. Pinch or tap 1× to zoom. Next subject switches animals, Photo takes a picture and Surface takes you up.'
        : 'Tap Swim or W for a kick, hold to approach. Hold Back up or S to reverse. Drag to steer, A and D to turn, Q to rise and E to dive. C changes view.</p><p>Track keeps the subject in view. Pinch, scroll or press Z to zoom. N switches animals, F takes a photo and R surfaces.') + '</p>' +
      '<p>Three stars need all four marks. Swim near, release Swim until the animal is calm, wait until it turns side on, and stay above it so that light falls on it. Kicks and haste scare it off. When the ring is full, a photo also counts for the journal. Breathe normally while playing.</p>' +
      make('resumeSwim', 'Resume', 'primary') +
      make('quitSwim', 'Return to Explore', 'secondary') +
      '</div></div></div>',
  )
  const output = bindSound(() => !paused)
  const canvas = view.renderer.domElement
  const curtain = document.createElement('div')
  curtain.className = 'loading previewCover'
  curtain.textContent = 'Entering ' + site.name + '…'
  host.append(curtain)
  const loadedAt = performance.now()
  const abort = new AbortController()
  function on(el, event, fn) {
    el.addEventListener(event, fn, { signal: abort.signal })
  }
  function reset() {
    s.push = 0
    input.reset()
    reverse.reset()
    readInput()
    touches.clear()
  }
  function stop() {
    cancelAnimationFrame(scheduled)
    abort.abort()
    reset()
    view.destroy()
    host.innerHTML = ''
    done()
  }
  function pause(value = !paused, background = false) {
    if (value === paused) return
    reset()
    paused = value
    output.sync()
    $('sPause').hidden = !paused || background
    if (value) {
      cancelAnimationFrame(scheduled)
      view.budget.suspend()
    } else {
      stamp = performance.now()
      scheduled = requestAnimationFrame(frame)
    }
  }
  function setTrack(v) {
    controls.track = v
    $('sTrack').classList.toggle('selected', v)
    $('sTrack').setAttribute('aria-pressed', v)
  }
  function shift() {
    controls.subject = (controls.subject + 1) % (site.species.length + s.residents.length)
    onSubject?.(controls.subject)
    setTrack(true)
    notice = ''
  }
  setTrack(true)
  // The lens glides to the chosen length. A pinch holds it directly.
  function magnify(value: number, held = !state.motion) {
    view.trail = false
    lens = clamp(value, 1, 2.25)
    if (held) view.zoom = lens
    text('sZoom', Math.round(lens * 100) / 100 + '×')
  }
  function zoom() {
    magnify(lens < 1.5 ? 1.5 : lens < 2.25 ? 2.25 : 1)
  }
  function perspective() {
    view.trail = !view.trail
  }
  function snap() {
    if (!paused) {
      shot = true
      view.trail = false
    }
  }
  function rise() {
    s.descending = 0
    s.ascending = true
    setTrack(false)
    s.aim = 0.14
  }
  function readInput() {
    for (const name of Object.values(keymap)) controls[name] = 0
    for (const code of input.keys) controls[keymap[code]] = 1
    controls.back = Number(reverse.forward || input.keys.has('KeyS'))
    controls.swim = Number(input.forward && !controls.back)
  }
  const actions = {
    sNext: shift,
    sTrack: () => setTrack(!controls.track),
    sZoom: zoom,
    sSnap: snap,
    sRise: () => {
      if (!s.surface || s.recovering) return rise()
      s.aim = -0.19
      s.ascending = false
      s.descending = 1.93
    },
    pauseSwim: () => pause(),
    resumeSwim: () => pause(false),
    exitSwim: stop,
    quitSwim: stop,
    perspective,
  }
  for (const [id, fn] of Object.entries(actions)) $(id).onclick = fn
  input.bind($('sSwim'), { enabled: () => !paused, press: () => { s.kick(); readInput() }, release: readInput })
  reverse.bind($('sBack'), { enabled: () => !paused, press: readInput, release: readInput })
  const spread = () => {
    const [a, b] = touches.values()
    return Math.max(1, hypot(a.x - b.x, a.y - b.y))
  }
  canvas.onpointerdown = (e) => {
    if (paused || touches.size === 2) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    pinched = touches.size === 2
  }
  canvas.onpointermove = (e) => {
    const touch = touches.get(e.pointerId)
    if (!touch || paused) return
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y
    const before = touches.size === 2 ? spread() : 0
    touch.x = e.clientX
    touch.y = e.clientY
    if (before) return magnify(view.zoom * spread() / before, true)
    // The last finger of a pinch leaves the subject in view.
    if (pinched) return
    setTrack(false)
    s.bearing += 0.004 * dx / view.zoom
    s.aim -= 0.004 * dy / view.zoom
  }
  canvas.onpointerup = canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    touches.delete(e.pointerId)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    // A trackpad reports a pinch as small steps of the wheel with Control.
    if (e.ctrlKey) magnify(view.zoom * Math.exp(-e.deltaY * 0.01), true)
    else magnify(lens - e.deltaY * 0.002)
  }
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (paused) return
    if (keymap[e.code]) {
      e.preventDefault()
      if (!input.keys.has(e.code)) {
        input.keys.add(e.code)
        if (keymap[e.code] === 'swim') s.kick()
        if (['left', 'right', 'lookUp', 'lookDown'].includes(keymap[e.code])) setTrack(false)
        readInput()
      }
    }
    const fn = {
      KeyC: perspective,
      KeyN: shift,
      KeyF: snap,
      KeyZ: zoom,
      KeyR: rise,
      KeyT: () => setTrack(!controls.track),
    }[e.code]
    if (fn && !e.repeat) {
      e.preventDefault()
      fn()
    }
  })
  on(window, 'keyup', (e) => {
    if (input.keys.delete(e.code)) readInput()
  })
  // A picture for the album alone, without stars or credits.
  function keepsake(key: string, name: string) {
    const saved = savePhoto(key, imageFromCanvas(canvas))
    state.surveys[key] = { stars: 0, depth: +(-s.pos.y).toFixed(1), when: Date.now() }
    save()
    notice = name + (saved ? ' · Saved to photo album' : ' · Saved for this session')
    shutterFeedback()
  }
  function capture(best, quiet, passing: boolean) {
    shot = false
    until = s.t + 2.45
    if (passing) return keepsake(rayPhoto.key, 'Devil rays')
    if (best.resident) {
      if (best.ready) keepsake(zone + '-' + best.resident.key, best.target.name)
      else notice = residentHint(best, view.zoom, controls.track)
      return
    }
    if (!best.stars) {
      notice = best.clear ? framingHint(best, view.zoom, s.power >= .22) : 'Find a clear view underwater'
      return
    }
    const id = entry(best.i),
      old = state.surveys[id],
      gain = photoValue(old, best.stars)
    // A calm animal in full view is a quiet sighting as well.
    const sighting = (quiet || best.stars === 3) && recordSighting(state, id, best, -s.pos.y)
    const reward = gain + (sighting?.gain || 0)
    const keep = !old || best.stars >= old.stars || !readPhoto(id)
    const saved = keep && savePhoto(id, imageFromCanvas(canvas))
    if (keep) keepPhoto(state, id, best.stars, -s.pos.y)
    if (keep || sighting?.gain) save()
    notice =
      (sighting?.daily ? 'Daily sighting' : sighting?.first ? 'Journal entry' :
        keep ? (saved ? 'Saved' : 'Saved for this session') : 'Best shot kept') +
      ' · ' +
      best.target.name +
      (reward ? ' · +' + reward + ' credits' : '')
    shutterFeedback()
  }
  function shutterFeedback() {
    output.mixer?.cue('good')
    $('finder').animate(
      [
        { opacity: 0.1, transform: 'translate(-50%,-50%) scale(.89)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
      ],
      { duration: 290 },
    )
  }
  function frame(now) {
    const dt = clamp((now - stamp) / 1000, 0.001, 0.11)
    stamp = now
    controls.zoom = view.zoom = glideZoom(view.zoom, lens, dt)
    s.tick(dt, controls)
    view.render(dt)
    if (
      curtain.isConnected &&
      ((view.sea.tex.image && reefReady(view.bed.material.uniforms)) ||
        now - loadedAt > 5000)
    )
      curtain.remove()
    const current = photoSubject(view, controls.subject, controls.track), { resident } = current
    // The journal is for the three subjects of a reserve.
    if (resident) focus.rest()
    const quiet = !resident && focus.tick(dt, current, s, controls.swim || controls.back || controls.up || controls.down, view.trail)
    const passing = !current.stars && !focus.visible && !s.surface && !s.ascending &&
      !s.escaped && !view.trail && s.energy >= 22 && !!visiting?.(view.camera, view.dive.site.vis)
    if (shot) capture(current, quiet, passing)
    if (Math.floor(Date.now() / 86400000) !== today.day) today = dailySubject()
    const key = resident ? zone + '-' + resident.key : entry(current.i)
    const daily = today.key === key && state.surveyDay !== today.day
    const needsNote = !resident && (daily || !state.sightings?.[key])
    const badge = $('sQuiet')
    badge.hidden = !focus.visible || !needsNote
    if (!badge.hidden) {
      badge.classList.toggle('steady', quiet)
      text('quietLabel', quiet ? 'Ready' : daily ? 'Daily sighting' : 'Journal')
      $('quietArc').style.strokeDashoffset = Math.round(100 * (1 - focus.progress))
    }
    $('sSnap').classList.toggle('steady', passing || (quiet && needsNote) || (!!current.ready && !state.surveys[key]))
    const stars = site.species.reduce((sum, _, i) => sum + (state.surveys[entry(i)]?.stars || 0), 0)
    text('sCount', passing ? 'Rare encounter' : resident ? 'Reef resident' : daily ? 'Daily sighting' : stars + ' / 9 stars')
    text('sAnimal', passing ? munkName : current.target.name)
    text(
      'sRange',
      passing ? 'Bonus photo' : current.distance.toFixed(1) + ' m · ' +
        (resident ? state.surveys[key] ? 'In your album' : 'Bonus photo' : 'Best ' + starText(state.surveys[key]?.stars || 0)),
    )
    text('sDepth', (s.surface ? 0 : -s.pos.y).toFixed(1) + ' m')
    text('sSpeed', s.speed.toFixed(2) + ' m/s')
    text('sRise', s.surface && !s.recovering ? 'Dive' : 'Surface')
    text('sReserve', Math.round(s.energy) + '%')
    $('sCharge').style.width = s.energy + '%'
    $('sCharge').style.background = s.energy < 23 ? '#ffad7a' : ''
    const show = notice && s.t < until
    text('grade', passing ? 'Passing school' : s.surface ? 'Surface' : view.trail ? 'Chase view' :
      resident ? current.ready ? 'Clear view' : 'Bonus photo' : starText(current.stars))
    text(
      'tip',
      show ? notice
        : passing ? 'Press Photo to save the school'
        : s.ascending
          ? 'Returning to surface'
          : s.escaped
            ? controls.track ? 'Swim back toward the subject' : 'Edge of swim area · Tap Track to turn back'
            : s.surface
              ? s.energy < s.rested() - .5
                ? 'Surface · recovering'
                : s.rested() < 95 ? 'Still tired from your last dive · use Dive or E to descend'
                : 'Full reserve · use Dive or E to descend'
              : s.energy < 22
                ? 'Low reserve · surface to recover'
                : view.trail
                  ? 'Press Photo to use the lens'
                  : !controls.track && !current.centered
                    ? 'Drag to look · Track to find subject'
                    : resident
                      ? current.ready && state.surveys[key] ? resident.note : residentHint(current, view.zoom, controls.track)
                    : !current.clear
                      ? view.sea.shelf && current.distance > view.dive.site.vis
                        ? 'Beyond visibility · swim closer'
                        : 'Move above the ridge'
                      : framingHint(current, view.zoom, s.power >= .22),
    )
    const { moment } = current
    $('sMoment').hidden = !moment || passing || view.trail || s.surface
    if (moment) for (const [i, [name]] of marks.entries()) {
      const mark = $('sMoment').children[i] as HTMLElement
      mark.classList.toggle('met', moment[name])
      if (name === 'calm') mark.style.setProperty('--trust', Math.round(100 * current.trust) + '%')
    }
    $('finder').hidden = view.trail || s.surface
    $('finder').classList.toggle('locked', passing || current.stars > 0 || !!current.ready)
    $('sSwim').classList.toggle('pressed', !!controls.swim)
    $('sBack').classList.toggle('pressed', !!controls.back)
    if (output.mixer)
      output.mixer.update(
        Object.assign(soundState, {
          site: view.dive.site,
          t: s.t,
          phase: s.surface ? 'ready' : 'swim',
          cycle: s.cycle,
          drive: s.power,
          depth: -s.pos.y,
          energy: s.energy,
        }),
        0,
      )
    scheduled = requestAnimationFrame(frame)
  }
  // Show the curtain before the first picture, which takes the longest.
  scheduled = requestAnimationFrame(() => (scheduled = requestAnimationFrame(frame)))
  watchPlay({
    signal: abort.signal,
    active: () => !paused,
    pause,
    releaseKeys() {
      input.keys.clear()
      readInput()
    },
  })
  return () => {
    stop()
    return true
  }
}
