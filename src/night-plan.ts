import * as T from 'three'
import { attitude, blend, bone, clamp, ease, field, flutter, frogKick, hands, setArm, type Hold, type Skeleton, stance } from './team-motion.ts'
import { chance, passing, type Actor, type Bed } from './team-plan.ts'

const { sin, cos, PI, max, min, floor, hypot, atan2, abs } = Math
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const ramp = (a: number, b: number, x: number) => ease((x - a) / (b - a))
const wrap = (a: number) => atan2(sin(a), cos(a))

// After dark in California. On some nights a pair with torches searches
// the reef near the line (s). On others nobody is out (-). A diver's
// first night at each place always has company, and later about one in four.
const nights: Record<number, string> = { 30: 's---s--', 31: 's--s----', 39: 's----s-', 70: 's---s---' }
export const nightSites = Object.keys(nights).map(Number)
export const outAtNight = (site: number, night: number) => {
  const order = nights[site]
  return !!order && night >= 0 && order[night % order.length] === 's'
}

// La Jolla Cove and Shores lie in the Matlahuayl reserve and Casino Point
// in its own, where nothing may be taken. Divers there only look. The
// fictional line off the Children's Pool is outside both reserves of La
// Jolla, and lobster divers work there while the season is open.
export const huntingGround = 70
// Open from 6 p.m. on the Friday before the first Wednesday in October
// until the end of the first Wednesday after 15 March, by the clock in
// California (California Code of Regulations, title 14, section 29.90).
export function lobsterSeason(now = new Date()) {
  const part: Record<string, number> = {}
  for (const { type, value } of new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }).formatToParts(now)) part[type] = +value
  const { year, month, day, hour } = part, wednesday = (month: number, day: number) => day + (10 - new Date(Date.UTC(year, month, day)).getUTCDay()) % 7
  const here = Date.UTC(year, month - 1, day, hour)
  return here >= Date.UTC(year, 9, wednesday(9, 1) - 5, 18) || here < Date.UTC(year, 2, wednesday(2, 16) + 1)
}

// A line for the dive setup, so that a night there is a choice.
export const nightNote = (site: number, season: boolean) => site === 39
  ? 'Some nights divers search the park by torchlight. Casino Point is a no-take reserve, so they only look.'
  : site === huntingGround ? season
      ? 'Outside the reserves, the lobster season is open. Some nights a pair is out here with torches.'
      : 'Some nights a pair explores the slabs here by torchlight. The lobster season is closed.'
    : nightSites.includes(site) ? 'Some nights divers search this reef by torchlight. It is a no-take reserve, so they only look.' : ''

// A place to hover, its height over the rock, and what lies ahead of it.
type Post = [x: number, z: number, up: number, faceX: number, faceZ: number]
// Where each of the pair waits, where they are when the athlete turns, and
// where they go on to. The camera swings round to the north-west at the
// turn and then looks that way for the whole ascent, as it does from the
// buoy, so all of this happens on that side of the line.
// The leader waits where the light shows on open water from the buoy, clear
// of the float and the athlete, on a wide screen and on a phone.
// On the sand of the Shores the buddy turns back towards the line, so that the
// red light crosses the view instead of leaving it behind their body.
const rounds: Record<number, [Post[], Post[]]> = {
  30: [[[-1.8, -5.2, 3.4, -1.4, -3.5], [-2.9, -2.6, 4.2, -2.6, .3], [-1.5, -4.6, 4.6, -4.4, -3.6]],
    [[-3.4, -2.9, 1.7, -2.3, -4.3], [-3.45, .55, 1.5, -2.3, .85], [-3.5, -2.0, 1.6, -3.7, -3.7]]],
  31: [[[-2.6, -3.6, 2.8, -3.6, -5.0], [-3.3, -2.2, 3.6, -4.4, -.2], [-1.5, -4.2, 3.8, -2.4, -6.3]],
    [[-4.1, -1.9, 1.6, -3.4, -3.9], [-3.9, .1, 1.15, -3.3, 1.7], [-3.5, -2.9, 1.6, -2.0, -3.4]]],
  39: [[[-1.6, -5.5, 3.5, -.1, -5.2], [-3.5, -3.1, 3.4, -3.5, -.6], [-3.2, -4.9, 5.0, -5.8, -6.6]],
    [[-3.9, -3.2, 1.7, -2.5, -4.6], [-3.6, -.9, 1.6, -2.3, .5], [-4.1, -2.6, 1.8, -2.3, -3.9]]],
  70: [[[-2.4, -3.8, 1.9, -.7, -4.2], [-3.8, -1.0, 1.8, -2.7, .4], [-3.1, -2.3, 2.8, -1.0, -2.9]],
    [[-4.0, -1.3, 1.4, -2.7, .2], [-3.8, 1.5, 1.25, -2.5, .9], [-4.0, .1, 1.3, -2.8, .4]]],
}
// Hand over hand an athlete leaves the reef sooner. At the Cove the leader
// then moves on farther out, to stay in the picture.
const onTheRope: Record<number, Post[]> = { 30: [[-3.57, -1.95, 5.8, -2.6, .3], [-2.65, -6.25, 6.9, -4.4, -3.6]] }
// In kelp the leader also runs the light slowly up a plant, given by its
// holdfast: one behind the athlete's turn, when that is high above the
// reef, and one beside the last of these places.
const plants: Record<number, [number, number][]> = { 30: [[-4.35, .9], [-4.4, -3.6]], 39: [[-5.6, 1.6], [-7.2, -7.2]] }
// At the Cove the buddy keeps coming back to the lobster at home there.
const den: Record<number, [number, number]> = { 30: [-2.26, .66] }
// They stay with the reef, a metre or two above its highest point nearby, even
// where the line ends far higher. A light carries up from there.
const low = (up: number) => min(2, 1.4 + .18 * (up - 1.15))

// Highest point of the reef over a spot, and the foot of a boulder or
// slab seen from there. Both come from the scenery that is drawn.
export interface Reef { bed: Bed, roof(x: number, z: number): number, rocks: { x: number, z: number, r: number }[] }
export function reefAround(world): Reef {
  const bed: Bed = world.shoreFloor ?? (() => 95), solid: T.Mesh[] = [], rocks: Reef['rocks'] = []
  world.scene.traverse(o => { if (['Reef boulders', 'Casa sandstone', 'Avalon Underwater Park'].includes(o.name)) solid.push(o) })
  const m = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3()
  for (const mesh of solid) {
    mesh.updateWorldMatrix(true, false)
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
    if (mesh instanceof T.InstancedMesh) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.decompose(at, turn, size)
      const r = .5 * (size.x + size.z) * mesh.geometry.boundingSphere!.radius
      if (r > .32 && hypot(at.x, at.z) < 11) rocks.push({ x: at.x, z: at.z, r })
    }
  }
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0)
  return { bed, rocks, roof(x, z) {
    const floor = bed(x, z)
    ray.set(at.set(x, 4 - floor, z), down); ray.far = 4
    return solid.reduce((top, mesh) => {
      const hits: T.Intersection[] = []
      mesh.raycast(ray, hits)
      return hits.reduce((least, hit) => min(least, floor - 4 + hit.distance), top)
    }, floor)
  } }
}

// The bottom for somebody who swims along it. A boulder counts as ground, from
// a little above its top, so that a diver clears it by about a metre.
export function seabed(world): Bed {
  const { bed, roof } = reefAround(world), known = new Map<number, number>()
  const grid = .45, top = (i: number, k: number) => {
    const key = 1000 * i + k
    if (!known.has(key)) known.set(key, roof(i * grid, k * grid) + .35)
    return known.get(key)!
  }
  return (x, z) => {
    if (hypot(x, z) > 14) return bed(x, z)
    // The highest of the four corners round this spot.
    const i = floor(x / grid), k = floor(z / grid)
    return min(bed(x, z), top(i, k), top(i + 1, k), top(i, k + 1), top(i + 1, k + 1))
  }
}

interface Station { x: number, y: number, z: number, faceX: number, faceZ: number, nooks: T.Vector3[], high: boolean }
// `turn` holds the headings before, during and after, without a jump.
interface Leg { from: number, to: number, lift: number, turn: [number, number, number] }

const v = new T.Vector3(), w = new T.Vector3(), point = new T.Vector3(), back = new T.Vector3(), q = new T.Quaternion(), still = new T.Quaternion()
const rest = stance()
// The left hand in the neutral figure: along the palm, and out of its back.
const along = new T.Vector3(.428, -.475, .769).normalize(), knuckles = new T.Vector3(.749, .663, -.007).normalize()
const basis = new T.Matrix4(), across = new T.Vector3()
const slot = 4.8, sweepIn = 2.1, round = 41

// Both divers for one dive. Everything is a function of two clocks: `c`
// runs on from the buoy, `since` counts from official top and stays at
// `waiting` before the countdown.
export const waiting = -4
export class NightDive {
  readonly stations: Station[][]
  readonly legs: Leg[][]
  // When the athlete should be at the plate, or go by on a deeper line.
  readonly near: number
  private bed: Bed
  constructor(readonly site: number, code: string, target: number, { bed, roof, rocks }: Reef, readonly hunting: boolean) {
    this.bed = bed
    const top = (x: number, z: number) => {
      let least = roof(x, z)
      for (let i = 0; i < 12; i++) least = min(least, roof(x + (i % 2 ? .5 : .95) * cos(i * PI / 6), z + (i % 2 ? .5 : .95) * sin(i * PI / 6)))
      return least
    }
    const higher = code === 'FIM' && onTheRope[site]
    this.stations = rounds[site].map((posts, who) => (who || !higher ? posts : [posts[0], ...higher]).map(([x, z, up, faceX, faceZ], i) => {
      const y = low(up) - top(x, z), nooks = this.nooks(x, z, faceX, faceZ, rocks, bed)
      // Too far above the bottom to light it, they look into the water.
      for (const p of nooks) if (y - p.y > 6) p.y = y - 2.4 + .5 * sin(5 * p.x)
      // And low on a rock as tall as they swim, so the light never swings up.
      for (const p of nooks) p.y = min(p.y, y - .8)
      return { x, y, z, faceX, faceZ, nooks, high: false }
    }))
    const level = -.5 * (this.stations[0][1].y + this.stations[1][1].y)
    this.near = passing(code, min(target, level + 2))
    if (plants[site]) {
      const [behind, [x, z]] = plants[site], [, stop, last] = this.stations[0], { nooks } = last
      last.nooks = [nooks[0], ...[-.5, .35, 1.2, .1].map(up => new T.Vector3(x, last.y + up, z))]
      // High above the reef there is only the forest to look at.
      if (stop.high) {
        [stop.faceX, stop.faceZ] = behind
        stop.nooks = [-.9, .3, -.3].map(up => new T.Vector3(behind[0], stop.y + up, behind[1] + .3 * up))
      }
    }
    if (den[site]) {
      const [x, z] = den[site], stop = this.stations[1][1], [a, b] = stop.nooks, y = .12 - bed(x, z)
      stop.nooks = [new T.Vector3(x, y, z), a, new T.Vector3(x - .10, y, z + .14), b]
    }
    this.legs = this.stations.map((posts, who) => {
      const legs: Leg[] = []
      for (let i = 1; i < 3; i++) {
        const a = posts[i - 1], b = posts[i], time = max(5, hypot(b.x - a.x, b.y - a.y, b.z - a.z) / .36, abs(b.y - a.y) / .19)
        const from = i === 1 ? max(0, this.near + .5 - time) : max(legs[0].to + 1.5, this.near + (hunting && who ? 6 : 1.6 + who * 1.2))
        // Over anything that stands higher in between.
        let lift = 0
        for (let k = .125; k < .9; k += .125) {
          const least = top(mix(a.x, b.x, k), mix(a.z, b.z, k)) - .95
          lift = max(lift, (-mix(a.y, b.y, k) - least) / sin(PI * k))
        }
        const heading = (s: Station) => atan2(s.faceX - s.x, s.faceZ - s.z), first = i === 1 ? heading(a) : legs[0].turn[2]
        const swim = first + .72 * wrap(atan2(b.x - a.x, b.z - a.z) - first)
        legs.push({ from, to: from + time, lift, turn: [first, swim, swim + wrap(heading(b) - swim)] })
      }
      return legs
    })
  }
  // Up to five places worth a look, nearest what they face.
  private nooks(x: number, z: number, faceX: number, faceZ: number, rocks: Reef['rocks'], bed: Bed) {
    const ahead = atan2(faceX - x, faceZ - z), found: T.Vector3[] = []
    const list = rocks.map(rock => {
      const dx = x - rock.x, dz = z - rock.z, d = hypot(dx, dz) || 1
      return { x: rock.x + dx / d * rock.r * .86, z: rock.z + dz / d * rock.r * .86, d }
    }).filter(p => {
      const d = hypot(p.x - x, p.z - z)
      return d > .75 && d < 3.1 && abs(wrap(atan2(p.x - x, p.z - z) - ahead)) < 1.05
    }).sort((a, b) => hypot(a.x - faceX, a.z - faceZ) - hypot(b.x - faceX, b.z - faceZ))
    for (const p of [...list, ...[[0, 0], [.75, .25], [-.45, .7], [.1, -.8], [-.7, -.35]].map(([dx, dz]) => ({ x: faceX + dx, z: faceZ + dz }))]) {
      if (found.length < 5 && found.every(o => hypot(o.x - p.x, o.z - p.z) > .55)) found.push(new T.Vector3(p.x, .06 - bed(p.x, p.z), p.z))
    }
    // From side to side rather than back and forth at random.
    const side = (p: T.Vector3) => wrap(atan2(p.x - x, p.z - z) - ahead)
    found.sort((a, b) => side(a) - side(b))
    return [0, 2, 4, 3, 1].filter(i => i < found.length).map(i => found[i])
  }

  private legAt(who: number, since: number) {
    const [a, b] = this.legs[who]
    return [ramp(a.from, a.to, since), ramp(b.from, b.to, since)]
  }
  place(who: number, since: number, c: number, out: T.Vector3) {
    const [A, B, C] = this.stations[who], [k, l] = this.legAt(who, since), [first, second] = this.legs[who]
    out.set(mix(mix(A.x, B.x, k), C.x, l), mix(mix(A.y, B.y, k), C.y, l) + first.lift * sin(PI * k) + second.lift * sin(PI * l), mix(mix(A.z, B.z, k), C.z, l))
    // Slow water moves them within a hand's breadth or two, and they rise
    // and sink a little with each breath.
    out.x += .11 * sin(.17 * c + who * 2); out.z += .13 * sin(.13 * c + 1 + who)
    out.y += .05 * sin(c * 2 * PI / 5.4 - 1.4 + who * 2) + .05 * sin(.23 * c + who)
    const [u, all] = this.attempt(who, since, c)
    out.y -= .44 * ramp(-2, .6, u) * (1 - ramp(2, 5.2, u)) * all
    return out
  }
  // Where they look, and most of the way round to where they swim when
  // they change places.
  heading(who: number, since: number, c: number) {
    const [first, second] = this.legs[who], { from, to, turn: [a, b, d] } = since < second.from ? first : second, half = .5 * (from + to)
    return mix(mix(a, b, ramp(from, half, since)), d, ramp(half, to, since)) + .10 * sin(.19 * c + who * 2)
  }
  // What a diver's light is on. They take their time over each place, look
  // round it, and move on.
  private search(who: number, since: number, c: number, out: T.Vector3) {
    const n = floor(c / slot + who * .43), u = (c / slot + who * .43 - n) * slot
    const spot = (n: number, out: T.Vector3) => {
      const began = since + (n - who * .43) * slot - c, [k, l] = this.legAt(who, began + 1.5)
      const { nooks } = this.stations[who][l > .4 ? 2 : k > .4 ? 1 : 0]
      return out.copy(nooks[((n % nooks.length) + nooks.length) % nooks.length])
    }
    spot(n - 1, w).lerp(spot(n, out), ease(u / sweepIn))
    out.copy(w)
    const wide = (who ? .16 : .26) * ramp(sweepIn - .5, sweepIn + .6, u) * (1 - ramp(slot - .9, slot, u)) + .05
    out.x += wide * sin(2.1 * c + who); out.z += wide * cos(1.63 * c + who * 2)
    return out
  }
  // A slow circle of light on the rock asks if all is well, and the buddy
  // draws one in reply: soon after the athlete has turned, and now and
  // then while there is nobody on the line.
  signal(who: number, since: number, c: number) {
    const late = this.near + 24, idle = since < 0 || since > late
    const u = (idle ? c - floor(c / round) * round - 6 : since - this.near - .8) - who * 4.2
    const free = since < 0 ? 1 - ramp(-3, 0, since) : idle ? ramp(late, late + 3, since) : 1
    return { u, on: ramp(0, 1.7, u) * (1 - ramp(4, 5.8, u)) * free }
  }
  private spot(who: number, since: number, c: number, out: T.Vector3) {
    this.search(who, since, c, out)
    // On the way it sweeps the reef ahead.
    const moving = this.legs[who].reduce((k, { from, to }) => k + ramp(from - .4, from + 1.4, since) * (1 - ramp(to - 2.6, to - .4, since)), 0)
    if (moving > 0) {
      this.place(who, since, c, v)
      const yaw = this.heading(who, since, c) + .45 * sin(.95 * c + who * 2), { y } = v
      v.x += 2.1 * sin(yaw); v.z += 2.1 * cos(yaw); v.y = max(y - 3.4, .1 - this.bed(v.x, v.z))
      out.lerp(v, moving)
    }
    const { u, on } = this.signal(who, since, c)
    if (on > 0) {
      const now = since < this.near ? 0 : since < this.near + 20 ? 1 : 2, turn = 2 * PI * 1.5 * ease((u - .5) / 4.4)
      v.copy(this.stations[who][now].nooks[0]).lerp(this.stations[1 - who][now].nooks[0], .3)
      v.x += .45 * cos(turn); v.z += .45 * sin(turn)
      out.lerp(v, on)
    }
    // The light stays ahead of the shoulder, never back under the diver.
    this.place(who, since, c, v)
    const yaw = this.heading(who, since, c), ahead = (out.x - v.x) * sin(yaw) + (out.z - v.z) * cos(yaw)
    const more = .5 * (.7 - ahead + hypot(ahead - .7, .2))
    out.x += more * sin(yaw); out.z += more * cos(yaw)
    return out
  }
  // An arm that floats in water never moves with a jerk.
  aim(who: number, since: number, c: number, out: T.Vector3) {
    out.set(0, 0, 0)
    for (let i = -2; i <= 2; i++) out.addScaledVector(this.spot(who, since + .45 * i, c + .45 * i, point), (3 - abs(i)) / 9)
    return out
  }
  // Now and then a lobster diver sinks to a ledge, tries it by hand and
  // comes away with nothing: once around the turn, where the athlete can
  // see it, and otherwise by the clock. Seconds into the attempt, and how
  // much of it there is.
  private attempt(who: number, since: number, c: number): [number, number] {
    if (!this.hunting || !who || this.stations[who].some(s => s.high)) return [-9, 0]
    const late = this.near + 24, n = floor(c / 24)
    if (since >= 0 && since <= late) return [since - this.near + .2, 1]
    return [c - n * 24 - 8 - 4 * chance(n, 420), since < 0 ? 1 - ramp(-3, 0, since) : ramp(late, late + 3, since)]
  }
  grab(who: number, since: number, c: number) {
    const [u, all] = this.attempt(who, since, c)
    return ramp(0, .9, u) * (1 - ramp(1.9, 3.4, u)) * all
  }

  pose(who: number, since: number, c: number, out: Actor) {
    const { root, turn, pose } = out
    this.place(who, since, c, root)
    this.place(who, since + .6, c + .6, v).sub(this.place(who, since - .6, c - .6, w)).multiplyScalar(1 / 1.2)
    const speed = hypot(v.x, v.z), going = ramp(.10, .30, speed)
    const yaw = this.heading(who, since, c)
    // Head a little low over the rock, level on the move.
    const pitch = PI / 2 + mix(who ? .36 : .16, .04, going) + .05 * sin(.21 * c + who) - clamp(v.y / .5, -.3, .3) * going
    const reach = this.grab(who, since, c)
    attitude(turn, yaw, pitch + .22 * reach, .06 * sin(.33 * c + who))
    // Small sculls hold them in place. Frog kicks do not stir up silt.
    frogKick(pose, c / 4.1 + who * .4)
    flutter(rest, c * 1.05 + who * 2, .26, .92)
    blend(pose, rest, pose, going)
    const base: Hold = who ? 'folded' : 'inflator'
    hands(pose, base)
    pose[field.nod] = -.5
    return reach
  }
}

export interface Torch { at: T.Vector3, way: T.Vector3 }
// Point the left arm, the wrist and the eyes at the same place. The beam
// leaves along the hand as it is finally drawn. The right arm can reach
// out as well.
export function pointTorch(bones: Skeleton, { root, turn, pose }: Actor, target: T.Vector3, reach: number, ledge: T.Vector3 | null, out: Torch) {
  bones.pose(root, turn, pose)
  const ribs = still.copy(bones.turn[bone.chest]).invert()
  // Eyes first, not quite as far as the hand.
  v.copy(target).sub(bones.at[bone.head]).applyQuaternion(ribs)
  pose[field.nod] = clamp(-atan2(v.y, hypot(v.x, v.z)) * .92 + .10, -1.15, .30)
  pose[field.turn] = clamp(atan2(v.x, max(.15, v.z)) * .8, -.85, .85)
  bones.point(bone.chest, .197, .488, .026, w)
  v.copy(target).sub(w).normalize().applyQuaternion(ribs)
  // A comfortable range in front of the shoulder. The elbow stays bent.
  v.x = clamp(v.x, -.62, .55); v.y = clamp(v.y, -.35, .93); v.z = max(.22, v.z)
  v.normalize()
  setArm(pose, 0, .165 + .40 * v.x, .455 + .40 * v.y, .035 + .40 * v.z, .80, -.62, -.12, -.45, .05)
  if (ledge && reach > 0) {
    bones.point(bone.chest, -.197, .488, .026, w)
    v.copy(ledge).sub(w)
    const far = min(.52, v.length())
    v.normalize().applyQuaternion(ribs)
    const at = field.arm + 8
    const wish = [.197 - far * v.x, .488 + far * v.y, .026 + far * v.z, .8, -.5, 0, -.5, -.1]
    for (let i = 0; i < 8; i++) pose[at + i] = mix(pose[at + i], wish[i], reach)
  }
  bones.pose(root, turn, pose)
  const hand = bones.turn[bone.hand], wrist = bones.at[bone.hand], { size } = bones
  v.copy(along).applyQuaternion(hand)
  out.at.copy(wrist).addScaledVector(v, .150 * size).addScaledVector(back.copy(knuckles).applyQuaternion(hand), .050 * size)
  w.copy(target).sub(out.at).normalize()
  const off = v.angleTo(w)
  q.setFromUnitVectors(v, w)
  if (off > .95) q.copy(still.identity().slerp(q, .95 / off))
  hand.premultiply(q)
  out.way.copy(along).applyQuaternion(hand)
  back.copy(knuckles).applyQuaternion(hand)
  // The torch sits on the back of the hand, in place of the camera.
  basis.makeBasis(across.crossVectors(back, out.way), back, out.way)
  bones.turn[bone.rig].setFromRotationMatrix(basis)
  bones.at[bone.rig].copy(wrist)
  out.at.copy(wrist).addScaledVector(out.way, .150 * size).addScaledVector(back, .050 * size)
  return out
}
