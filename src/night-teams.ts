import * as T from 'three'
import type { Dive } from './engine.ts'
import { Exhaust, Troupe } from './dive-teams.ts'
import { DiveLights, type Lamp } from './dive-lights.ts'
import { pacificSwell } from './horizon.ts'
import { huntingGround, lobsterSeason, NightDive, nightSites, outAtNight, pointTorch, reefAround, waiting } from './night-plan.ts'
import { cloth, scubaDiver, Weaver, type Look } from './team-figure.ts'
import { bone, clamp, ease, joints, Skeleton } from './team-motion.ts'
import { actor, breaths, breathStart, exhales, looks, sinceTop, withinReach, type Company } from './team-plan.ts'

const { max, min, ceil, tan, PI, sin, cos, hypot, atan2 } = Math
const ramp = (a: number, b: number, x: number) => ease((x - a) / (b - a))
type P3 = [number, number, number]

// The kit of a scuba pair by night: a torch on the back of the left hand
// and a marker light on the valve. The camera and the ponytail of the day
// stay behind. Only lobster divers carry a mesh bag with a gauge on it.
export function nightDiver(low: boolean, hunting: boolean) {
  const day = scubaDiver(low), b = new Weaver(), torch: [number, number, number] = [bone.rig, bone.rig, 0]
  const at = ([x, y, z]: P3): P3 => [x, y, z].map((n, i) => n + joints[bone.rig][1][i]) as P3
  const n = low ? 7 : 12
  b.lathe([[.017, .012], [.0205, .018], [.0205, .092], [.0275, .106], [.0275, .143], [.0235, .147]], n, cloth.rubber, torch, 'z', at([0, .050, 0]), 1, 3)
  b.lathe([[.0282, .118], [.0282, .126]], n, cloth.metal, torch, 'z', at([0, .050, 0]), 1, 0)
  b.block(at([0, .028, .050]), [.019, 0, 0], [0, .006, 0], [0, 0, .030], cloth.rubber, torch)
  // Marker light, tied to the valve.
  b.lathe([[.006, -.030], [.0085, -.024], [.0085, .024], [.006, .030]], low ? 5 : 7, cloth.plastic, [bone.chest, bone.chest, 0], 'y', [.048, .582, -.236], 1, 3)
  if (hunting) {
    // It hangs flat and empty from a ring on the hip.
    const bag: P3 = [bone.hair, bone.hair, 0], [hx, hy, hz] = joints[bone.hair][1], m = low ? 8 : 14
    const ring = (y: number, wide: number, thick: number) => Array.from({ length: m }, (_, j): P3 => {
      const a = j / m * 2 * PI
      return [hx + wide * cos(a), hy + y - .02 * Math.abs(cos(a)) * (y < -.3 ? 1 : 0), hz + thick * sin(a)]
    })
    b.loft([[-.03, .092, .030], [-.12, .104, .026], [-.24, .110, .020], [-.36, .098, .014], [-.42, .060, .006]].map(([y, wide, thick], i) =>
      ({ ring: ring(y, wide, thick), tie: bag, kind: net, u: i / 4 })), false, 0)
    b.loft([[-.036, .096, .033], [-.024, .098, .034]].map(([y, wide, thick]) => ({ ring: ring(y, wide, thick), tie: bag, kind: cloth.metal })))
    b.hose([[hx - .09, hy - .03, hz], [hx, hy + .045, hz], [hx + .09, hy - .03, hz]], .0045, cloth.rubber, () => bag, 5, 4)
    b.block([hx + .118, hy - .13, hz + .012], [.024, 0, 0], [0, .058, 0], [0, 0, .0022], cloth.plastic, bag)
  }
  const extra = b.finish([]), out = new T.InstancedBufferGeometry(), tie = day.getAttribute('tie'), whole = day.index!.array, index: number[] = []
  for (let i = 0; i < whole.length; i += 3) if (![bone.rig, bone.hair, bone.snorkel].includes(tie.getX(whole[i]))) index.push(whole[i], whole[i + 1], whole[i + 2])
  for (const name of ['position', 'coat', 'tie', 'normal']) {
    const a = day.getAttribute(name), more = extra.getAttribute(name), both = new Float32Array(a.array.length + more.array.length)
    both.set(a.array); both.set(more.array, a.array.length)
    out.setAttribute(name, new T.BufferAttribute(both, a.itemSize))
  }
  for (const i of extra.index!.array) index.push(i + tie.count)
  out.setIndex(index)
  day.dispose(); extra.dispose()
  return out
}
export const net = 16

const white = new T.Color(.95, 1, .98), red = new T.Color(1, .055, .022), marker = new T.Color(.30, 1, .42)
// Other divers farther along the reef. All that shows of them in this
// water is a soft glow. Off the steep park at Casino Point, where light
// carries farthest, they are in open water about half way down the line:
// two where the lens looks on the way down, one where it looks after.
const beyond: Record<number, P3[]> = { 30: [[-8.6, 4.4, 2.6], [-9.6, 2.2, 2.0]], 39: [[-8.4, 4.6, 3.6], [-9.4, 2.6, 2.8], [-7.6, -11.0, 2.6]] }

const seen = new T.Frustum(), m = new T.Matrix4(), ball = new T.Sphere(), a = new T.Vector3(), b = new T.Vector3(), lens = new T.Vector3(), sight = new T.Vector3()
const hang = new T.Quaternion(), level = new T.Quaternion(), Y = new T.Vector3(0, 1, 0)

// How far beside the pair a phone looks past the athlete, in radians.
const aside: Record<number, number> = { 30: -.2, 31: .15, 39: -.28, 70: .2 }
// The water over the sand of the Shores and off the Children's Pool is the
// greenest of the four, and the lens of a phone stands far back there. A
// stronger red light still carries.
const strong: Record<number, number> = { 31: 34, 70: 34 }
export class NightTeams {
  readonly plan: NightDive
  readonly cast = [actor(), actor()]
  readonly lamps: Lamp[]
  readonly bones: Skeleton[]
  readonly lights: DiveLights
  readonly troupe: Troupe
  readonly exhaust: Exhaust
  readonly looks: Look[]
  private targets = [new T.Vector3(), new T.Vector3()]
  private far: T.Vector3[]
  private clear: boolean
  private fog = { value: 1 }
  // The first frame draws everyone unseen, so that no shader is left to
  // compile in the middle of a dive.
  private fresh = true

  constructor(private world, readonly company: Company, hunting: boolean) {
    const { sea, scene, low, dive } = world, site = dive.site.id, { visit } = company, reef = reefAround(world)
    this.lamps = [white, red].map((hue, i) => ({ at: new T.Vector3(), way: new T.Vector3(0, -1, 0), power: i ? strong[site] ?? 17 : 21, hue, red: !!i }))
    this.plan = new NightDive(site, dive.code, dive.target, reef, hunting)
    this.looks = looks(site, visit + 3 * (company.night ?? 0), 'scuba', 2).map(look => ({ ...look, camera: false, ponytail: false }))
    this.bones = this.looks.map(look => {
      const bones = new Skeleton()
      bones.size = look.size ?? 1
      bones.fitted[bone.snorkel] = 0; bones.fitted[bone.hair] = Number(hunting)
      return bones
    })
    this.troupe = new Troupe(sea, nightDiver(low, hunting), 2, this.fog, 'Night divers', false)
    this.troupe.mesh.material.defines.OWN_DIVE_LIGHT = 1
    this.exhaust = new Exhaust(sea, low, this.fog)
    Object.assign(this.exhaust.points.material.defines, { OWN_DIVE_LIGHT: 1, BUBBLES: 1 })
    scene.add(this.troupe.mesh, this.exhaust.points)
    this.clear = site === 39
    this.far = (low && !this.clear ? [] : beyond[site] ?? []).map(([x, z, up], i) => new T.Vector3(x, max(up - reef.bed(x, z), this.clear ? -(.5 * dive.target + 1.6 * i) : -99), z))
    this.lights = new DiveLights(world, reef.bed)
  }

  // Team time carries on from the wait at the buoy. The moment of official
  // top is kept with the dive, for its replay.
  private clock(t: number) {
    const { dive } = this.world, top = sinceTop(dive), { company } = this
    if (dive.company !== company) return { c: t, since: top ?? waiting }
    if (top !== null && top >= 0 && dive.phase !== 'count') company.lead ??= Math.round((t - top) * 100) / 100
    return { c: top === null || company.lead == null ? t : company.lead + top, since: top ?? waiting }
  }

  // For the camera of a phone, while the athlete swims home past them: the
  // way to look, the ends of both divers, and how much it should care.
  readonly ends = Array.from({ length: 4 }, () => new T.Vector4())
  meeting(t: number, atTurn: number, way: T.Vector3) {
    const { plan, ends, world: { dive } } = this, { c, since } = this.clock(t)
    way.set(0, 0, 0)
    for (const who of [0, 1]) {
      plan.place(who, since, c, a)
      way.addScaledVector(a, .5)
      const yaw = plan.heading(who, since, c)
      ends[2 * who].set(a.x + 1.1 * sin(yaw), a.y - .15, a.z + 1.1 * cos(yaw), .3)
      ends[2 * who + 1].set(a.x - 1.2 * sin(yaw), a.y, a.z - 1.2 * cos(yaw), .3)
    }
    // On the reef they can be well below the turn. Then the lens looks down on
    // them more steeply and from farther round, which keeps it close enough for
    // their lamps to carry. It stays with them longer and takes its time to leave.
    const above = -way.y - dive.d, below = -way.y - dive.best, deep = clamp((below - 1) / 4.5), later = 4.8 * deep
    const side = atan2(way.x, way.z) + aside[dive.site.id] + .6 * deep
    // The higher the athlete, the more it looks down, so all three stay near.
    const tilt = max(-.1, min(.6 + .4 * deep, .1 + .12 * above))
    way.set(sin(side) * cos(tilt), -sin(tilt), cos(side) * cos(tilt))
    // A player who holds Kick is up in seven seconds, so it sets out at once.
    return ramp(.2, 2.2, atTurn) * ramp(-6, -3, above) * (1 - ramp(6 + later, 9.6 + later + 2 * deep, above)) * (1 - ramp(7, 9, below))
  }

  update(t: number) {
    const { world, plan, cast, bones, lamps, lights, troupe, exhaust, looks } = this, { camera, dive, sea, player } = world
    const { c, since } = this.clock(t), { fresh } = this, hidden = world.formStudy
    this.fog.value = (sea.u.fog?.value ?? .2) * ((sea.visibility ?? dive.site.vis) < 15 ? .78 : .88)
    camera.updateMatrixWorld()
    seen.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    lens.copy(camera.position)
    const dry = lens.y > .02, range = 2.4 / max(.03, this.fog.value) + 3 + (sea.u.nearField?.value ?? 0)
    lights.surface(world)
    lights.begin()
    let rows = 0
    cast.forEach((one, who) => {
      const reach = plan.pose(who, since, c, one), lamp = lamps[who]
      plan.aim(who, since, c, this.targets[who])
      pointTorch(bones[who], one, this.targets[who], reach, plan.hunting ? this.targets[who] : null, lamp)
      this.bag(bones[who], c)
      const away = one.root.distanceTo(lens)
      ball.center.copy(one.root); ball.radius = 1.9
      if (hidden) return
      lights.shine(who, lamp, lens, pacificSwell(dive.site, lamp.at.x, lamp.at.z, t))
      lights.glow(bones[who].point(bone.chest, .048, .585, -.240, a), marker, lights.loss, .75, .010, .13, away)
      let open = dry || away > range || !seen.intersectsSphere(ball) ? 0 : ramp(1.05, 1.8, away)
      // Clear of the view of the athlete.
      sight.copy(player.root.position).sub(lens)
      const span = sight.lengthSq(), along = a.copy(one.root).sub(lens).dot(sight) / max(.01, span)
      if (along > 0 && along < .94 && span > .25) open *= 1 - (1 - ramp(.8, 1.35, a.copy(lens).addScaledVector(sight, along).distanceTo(one.root))) * ramp(0, .12, along) * (1 - ramp(.80, .94, along))
      open = clamp(1.16 * open - .08)
      if (open > .015 || fresh) troupe.put(rows++, bones[who], looks[who], open)
    })
    if (fresh && !rows) cast.forEach((_, who) => troupe.put(rows++, bones[who], looks[who], 0))
    troupe.flush(rows)
    // It brightens and fades as the torch behind it turns.
    if (!hidden && !dry) this.far.forEach((home, i) => {
      a.set(home.x + .9 * sin(.050 * c + i * 2), home.y + .35 * sin(.071 * c + i), home.z + 1.3 * sin(.041 * c + i * 1.7))
      const turned = .5 + .5 * sin(.21 * c + i * 2) * sin(.083 * c + 1 + i)
      lights.glow(a, i % 2 ? red : white, lights.loss, (.5 + 1.3 * turned * turned) * (this.clear ? i % 2 ? 6 : 2.6 : 1), 0, this.clear ? 2.2 : 1.5, a.distanceTo(lens))
    })
    // Pixels covered by a metre at one metre from the lens.
    const pixels = (world.renderer?.domElement?.height || world.h || 720) / (2 * tan(camera.fov * PI / 360)) * camera.zoom
    lights.end(pixels)
    exhaust.clear()
    if (!hidden && !dry) for (let who = 0; who < 2; who++) {
      const k = breaths(c, who), depth = -cast[who].root.y
      const shown = min(ceil(exhaust.room / 2), ceil((depth / .27 + 2) / 5.4) + 1)
      for (let i = 0; i < shown; i++) {
        const age = c - breathStart(k - i, who)
        this.mouth(who, since - age, c - age, a); this.mouth(who, since - age + exhales, c - age + exhales, b)
        sight.copy(a).lerp(b, .5)
        sight.y = min(-.2, sight.y + .32 * age)
        ball.center.copy(sight); ball.radius = 1.2 + .14 * age
        if (sight.distanceTo(lens) > range + 2 || !seen.intersectsSphere(ball)) continue
        exhaust.add(a, b, age, pacificSwell(dive.site, sight.x, sight.z, t))
      }
    }
    if (fresh) exhaust.add(a, b, -1, 0)
    exhaust.flush(pixels, false)
    if (dive.drift) dive.drift.neighbours = undefined
    this.fresh = false
  }
  // The mouthpiece, ahead of the hips and a little below them.
  private mouth(who: number, since: number, c: number, out: T.Vector3) {
    const { plan } = this, [A, B, C] = plan.stations[who], one = since < plan.near - 3 ? A : since < plan.near + 6 ? B : C
    plan.place(who, since, c, out)
    const dx = one.faceX - out.x, dz = one.faceZ - out.z, r = hypot(dx, dz) || 1
    out.x += dx / r * .62; out.z += dz / r * .62; out.y -= .14
  }
  // The bag hangs from the right hip and swings a little.
  private bag(bones: Skeleton, c: number) {
    if (!bones.fitted[bone.hair]) return
    const hip = bones.point(bone.pelvis, -.175, .03, -.02, bones.at[bone.hair])
    a.set(0, 0, 1).applyQuaternion(bones.turn[bone.pelvis]); b.set(1, 0, 0).applyQuaternion(bones.turn[bone.pelvis])
    level.setFromAxisAngle(Y, atan2(b.x, b.z)).multiply(hang.setFromAxisAngle(a.set(1, 0, 0), .16 * sin(.9 * c) + .07 * sin(1.7 * c)))
    bones.turn[bone.hair].copy(level)
    bones.at[bone.hair].copy(hip)
  }

  // For the preview camera and the tests: everyone's place just now.
  focus(i: number) {
    const one = this.cast[i]
    a.set(0, 1, 0).applyQuaternion(one.turn)
    return { position: one.root, heading: atan2(a.x, a.z) }
  }
}

// Asked before the teams of the day. Nothing is built by daylight, in
// other seas, or on a night when nobody is out.
export function nightTeams(world, previous?: { company: Company }): NightTeams | undefined {
  const dive = world.dive as Dive, site = dive.site.id
  if (dive.pool || !nightSites.includes(site) || !((world.sea.u.dusk?.value ?? 0) > .7)) return
  // Whoever is there stays for the next dive from the same buoy.
  const earlier = previous?.company, logs = world.state.logs?.filter(log => log.site === site && log.company) ?? []
  const company: Company = dive.company ??= { visit: earlier?.visit ?? logs.length }
  company.night ??= earlier?.night ?? logs.filter(log => (log.company.night ?? -1) >= 0).length
  // Over the canyon the bottom is out of their reach.
  if (!outAtNight(site, company.night) || !withinReach(world.shoreFloor ?? (() => 95))) return
  if (site === huntingGround) company.season ??= earlier?.season ?? lobsterSeason()
  return new NightTeams(world, company, !!company.season && site === huntingGround)
}
