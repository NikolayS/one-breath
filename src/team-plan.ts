import * as T from 'three'
import type { Dive } from './engine.ts'
import type { Look } from './team-figure.ts'
import { attitude, blend, clamp, ease, field, finning, flutter, floating, folding, frogKick, hanging, hands, stance,
  surge, tucked, type Hold, type Stance } from './team-motion.ts'

const { sin, cos, PI, max, min, floor, hypot, atan2 } = Math
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const ramp = (a: number, b: number, x: number) => ease((x - a) / (b - a))

// Other people in the water. Everything here is a function of the dive
// clock and of a number kept with the dive, so a replay meets the same
// divers in the same places and can jump to any moment.
export interface Company { visit: number, lead?: number, night?: number, season?: boolean }

// What each visit finds, in turn: a scuba pair (s), a freediving team on
// its own float (l), both (b), or nobody. The first visit always has
// company. Later ones follow how busy a place is, with quiet days between.
const daytime: Record<number, string> = {
  1: 'blbs-bls', 9: 'bsl-sb-', 30: 'bs-lb-s-', 31: 'bslb-sbl-', 39: 'bs-sbs-l', 70: 'b-sl--b',
}
// By dusk the freedivers are ashore and only some pairs are still out.
const evening: Record<number, string> = { 1: 's-s--', 9: 's--s-', 30: 's---', 31: 's-s-', 39: 's-s--', 70: '---' }
export const teamSites = Object.keys(daytime).map(Number)
export function present(site: number, visit: number, dusk: number) {
  const order = dusk > .7 ? undefined : (dusk > .3 ? evening : daytime)[site]
  const who = order ? order[((visit % order.length) + order.length) % order.length] : '-'
  return { scuba: who === 'b' || who === 's', line: who === 'b' || who === 'l' }
}
// A repeatable fraction for a whole number.
export const chance = (n: number, salt = 0) => {
  let h = Math.imul(n + 1013 * salt + 17, 0x9e3779b1) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Seconds since official top, running on through the surface protocol.
// Null while the diver is still at the buoy.
export function sinceTop(d: Pick<Dive, 'phase' | 't' | 'count' | 'surfaceTime' | 'presentation'> & { drift?: unknown, finished?: boolean }) {
  if (d.drift || d.phase === 'ready') return null
  if (d.phase === 'count') return -d.count
  return d.t + (d.phase === 'protocol' || d.finished ? max(0, d.surfaceTime) + (d.presentation || 0) : 0)
}

// Metres a second kicking down, in the glide below that and coming home,
// from complete dives in each discipline.
const rates: Record<string, [kick: number, glide: number, home: number]> = {
  CWT: [1.18, .72, 1.2], CWTB: [1.02, .72, 1.07], FIM: [.94, .72, .88], CNF: [.94, .74, .96],
  VWT: [1.86, 1.86, 1.12], NLT: [1.86, 1.86, 1.9], SKA: [1.86, 1.86, 1.5],
}
const rate = (code: string) => rates[code] ?? rates.CWT
export const passing = (code: string, depth: number) => min(depth, 18) / rate(code)[0] + max(0, depth - 18) / rate(code)[1] + .2
// Every athlete slows down over the last sixteen metres.
export const climbing = (code: string, from: number, to: number) =>
  max(0, from - 16) / rate(code)[2] + max(0, min(16, from) - to) / .66 + .5

// A place on the route, how far apart the pair can swim there, and the
// point where they mean to be when the athlete comes back up to a depth.
type Stop = [x: number, depth: number, z: number, abreast: number]
export interface Tour { stops: Stop[], from: number, side: number, code: string, begin?: number
  meet: [x: number, z: number, depth: number], expect: number, again?: boolean, pause?: [after: number, seconds: number] }
// Metres below the surface to the bed, where the route follows one.
export type Bed = (x: number, z: number) => number

// Out along a way, round to the right (1) or left (-1) and back again
// beside it a little shallower, as on any good second dive. Then home.
function thereAndBack(way: Stop[], far: number, join: number, lift: number, home: Stop[], hand = 1, beside = 2.3): Stop[] {
  const s = [0], inside = 1.15 * hand
  for (let i = 1; i < way.length; i++) s.push(s[i - 1] + hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2]))
  far = clamp(far, join + 4, s[s.length - 1] - .1)
  let n = 1
  while (s[n] < far) n++
  const a = way[n - 1], b = way[n], k = (far - s[n - 1]) / (s[n] - s[n - 1])
  const [x, depth, z, room] = a.map((q, i) => mix(q, b[i], k)), ux = (b[0] - a[0]) / (s[n] - s[n - 1]), uz = (b[2] - a[2]) / (s[n] - s[n - 1])
  const stops: Stop[] = [...way.filter((_, i) => s[i] < far - 1.8), [x, depth, z, room],
    [x + ux * 1.15 - uz * inside, depth - .3 * lift, z + uz * 1.15 + ux * inside, room],
    [x - uz * 2 * inside, depth - .6 * lift, z + ux * 2 * inside, room]]
  for (let i = way.length - 1; i >= 0; i--) if (s[i] < far - 1.8 && s[i] > join) {
    const p = way[max(0, i - 1)], q = way[min(way.length - 1, i + 1)], h = hypot(q[0] - p[0], q[2] - p[2])
    const w = hand * mix(beside, 2.3, ramp(far - 6, far - 2, s[i])) * ramp(join, join + 5, s[i]) / h
    stops.push([way[i][0] - (q[2] - p[2]) * w, way[i][1] - lift, way[i][2] + (q[0] - p[0]) * w, way[i][3]])
  }
  return [...stops, ...home]
}

// The place so many metres along a way.
function along(way: Stop[], s: number): [x: number, z: number] {
  let i = 1, leg = 0
  while (s > (leg = hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2])) && i < way.length - 1) { s -= leg; i++ }
  return [mix(way[i - 1][0], way[i][0], s / leg), mix(way[i - 1][2], way[i][2], s / leg)]
}

// The inner wall of the Blue Hole on the side of the saddle, about two
// metres off the coral. It ends well short of the other team's line.
const wall: Stop[] = [[-8.4, 5.8, .2, .9], [-8.6, 6.1, -2.5, .9], [-8.7, 6.4, -5.6, .9], [-9.1, 7.0, -8.9, .9], [-8.6, 7.5, -12.1, .9],
  [-6.6, 7.4, -14.6, .9], [-3.1, 7.1, -15.7, .9], [.6, 6.8, -16.0, .9]]
// The way over the Saddle keeps more than a metre and a half from the rock,
// and from the corals and the shoal on its edge.
const saddle: Stop[] = [[-12.5, 3.8, 8.8, .2], [-10.3, 3.8, 7.8, .3], [-8.3, 3.9, 6.5, .4], [-7.1, 4.5, 3.9, .6]]
// Round behind the line on the way to a beach. The depth is less than
// the middle of the dive, coming up with the bed.
const shoreward: [x: number, z: number, rise: number, abreast: number][] = [[-3.5, 3.6, 0, .35], [-3.85, 1.7, 0, .4], [-4.0, -.3, 0, .4], [-3.7, -2.3, 0, .4],
  [-2.6, -4.0, .1, .5], [-1.0, -5.0, .3, .6], [.9, -5.6, .5, .7], [2.7, -6.8, .9, .9], [3.9, -9.6, 1.6, 1], [4.3, -14.4, 2.8, 1], [4.1, -21, 4, 1]]

// When to start, or how far along, to have covered so many metres as the
// athlete goes by on the way down.
function setOff(passed: number, pace: number, first: number) {
  const run = max(0, first - 1.5)
  return { from: max(0, run - passed / pace), begin: max(0, passed - pace * run) }
}
// The first meeting is `near` metres along the way and the second at
// `back`, at an easy swimming speed. When the dive is too short for that
// they take the start (0), the middle or the end (1) of the stretch, and
// when it is long they stop halfway and look around.
function timing(near: number, back: number, first: number, between: number, late: number) {
  const drift = clamp(.36 * between, 2.6, back - near), passed = mix(near, back - drift, late)
  const pace = clamp(drift / between, .26, .44), spare = max(0, between - drift / pace), start = setOff(passed, pace, first)
  return { met: passed + drift, pause: [first - start.from + (between - spare) / 2, spare] as Tour['pause'], ...start }
}

export function tour(site: number, code: string, target: number, visit: number, bed: Bed): Tour | null {
  // Two ways past in turn, the more open one first.
  const other = visit % 2 === 1, turn = passing(code, target)
  if (site === 1) {
    // Along the wall beside the line, or in over the saddle first when
    // there is time. They come back past the shore side of the hole with
    // the athlete in the last dozen metres, and leave the way they came.
    const expect = turn + climbing(code, target, 10.5), entering = other && expect > 48, lead = entering ? 11.9 : 0, met = 10.1
    const far = (.36 * (expect - 1.5) - lead - 3.6 + met) / 2
    return { from: 0, side: -1, code, meet: [-7.8, -9.3, 10.5], expect, again: true, stops: [...entering ? saddle : [],
      ...thereAndBack(wall, far, -1, clamp(.11 * far, .5, 1.7), [[-7.0, 4.4, 3.9, .5], [-8.3, 4.0, 6.5, .4], [-10.3, 3.8, 7.8, .3], [-12.8, 3.8, 8.9, .3]], 1, 1.3)] }
  }
  if (site === 30) {
    // Out of the forest through a gap in its front row, along the edge and
    // off across the open water. Or in from the sea, along the same edge
    // and round the last plant, to vanish among the others.
    const h = clamp(.60 * target, 4.2, 9), up = h + 2.1, expect = turn + climbing(code, target, up), first = passing(code, h)
    const [near, back] = code === 'FIM' ? [2.2, 7.2] : code === 'CNF' ? [6.7, 10.3] : [3, 9], start = other ? 2.4 : 0
    // The plants lean, so the way between them lies farther out higher up.
    const gap = .5 * clamp((9 - h) / 3)
    const { met, ...set } = timing(near + start, back + start, first, expect - first, .5)
    const way: Stop[] = other ? [[-2.7, h + .4, 7.6, .9], [-2.95, h + .3, 5.6, .6], [-3.2, h + .1, 3.6, .3], [-3.3, h, 1.6, .15], [-3.42, h, -.2, .1],
      [-3.4, h, -1.7, .1], [-3.2, h, -3.2, .1], [-3.8, h - .1, -4.4, .1], [-5.1, h - .1, -4.5, .1], [-6.2 - gap, h - .2, -4.0 - gap, .1],
      [-6.95 - gap, h - .2, -3.0 - .5 * gap, .1], [-7.7 - gap, h - .2, -2.0, .1], [-9.2, h - .3, -1.6, .4], [-11.5, h - .4, -2.0, .8], [-18, h - .6, -4, 1]]
      : [[-3.95, h + .3, 5.15, 0], [-3.42, h + .1, 4.0, 0], [-3.28, h, 2.2, .1], [-3.38, h, .5, .1], [-3.42, h, -1.3, .1], [-3.1, h - .1, -3.2, .2],
      [-2.0, h - .4, -5.3, .7], [.4, h - .8, -7.9, 1], [2.6, h - 1.2, -11.6, 1], [3.8, h - 1.6, -17, 1]]
    return { ...set, side: 1, code, meet: [...along(way, met), up], expect, stops: way }
  }
  if (![9, 31, 39, 70].includes(site)) return null
  // Level with the middle of the dive, where the athlete meets them on the
  // way down and again on the way up. Well off the bottom throughout, and
  // at the Shores above the layer of silt.
  const wish = site === 70 ? clamp(.76 * target, 4, 7.6) : clamp(.60 * target, 4.5, { 31: 10, 39: 11 }[site] ?? 14)
  const way = shoreward.map(([x, z, rise, room]): Stop => [x, max(2.6, min(wish - rise, bed(x, z) - 1.8)), z, room])
  const first = passing(code, wish), up = max(3, wish - 1.4), expect = turn + climbing(code, target, up), between = expect - first
  // They stay where both a wide screen and a phone can see them: beside
  // the line on the way down, behind it to the left on the way up. The
  // camera stands elsewhere for an athlete who pulls or swims without
  // fins. On a long dive they go up the slope in between and return.
  const long = between > 48, [near, back, late] = code === 'FIM' ? [1.2, 5.8, .5] : code === 'CNF' ? [5.2, 8.8, 1] : [2.6, 8.2, 0]
  const { met, ...set } = long ? { met: 12.3, ...setOff(near, .36, first) } : timing(near, back, first, between, late)
  const [x, z] = !long ? along(way, met) : code === 'FIM' ? [-3.9, -2.6] : [-3.3, -3.6]
  const far = (.36 * (between + first - set.from - 1.5) - (code === 'FIM' ? 10.4 : 9.1) + met) / 2
  return { ...set, side: 1, code, meet: [x, z, up], expect, again: long, stops: long ? thereAndBack(way, far, met - 1.2, 1,
    [[-1.1, way[4][1] - .8, -5.8, .7], [-2.9, way[3][1] - .8, -4.3, .7], [-3.9, way[3][1] - .9, -2.6, .7], [-5.2, way[2][1] - 1, -.6, .9],
      [-7.0, way[1][1] - 1, 1.6, 1], [-8.6, way[0][1] - 1, 6, 1], [-9.4, way[0][1] - 1, 12, 1]], -1, .45) : way }
}

// A second float with its own line, well clear of the competition.
export interface LineTeam { x: number, z: number, rope: number, dive: number, usual: number, crew: number, facing: number, alpha: boolean }
export function lineTeam(site: number, bed: Bed): LineTeam | null {
  const at = (x: number, z: number, crew: number, facing: number, wish: number, alpha = false): LineTeam | null => {
    const rope = min(wish, bed(x, z) - 1.6)
    return rope < 5 ? null : { x, z, rope, dive: rope - 1.3, usual: wish - 1.3, crew, facing, alpha }
  }
  if (site === 1) return at(5.4, -11.6, 3, -.42, 26, true)
  if (site === 9) return at(-6.4, -11.6, 3, .55, 18, true)
  if (site === 30) return at(-4.4, -12.6, 2, .42, 14)
  if (site === 31) return at(-6.0, -11.0, 3, .62, 15)
  if (site === 39) return at(-4.8, -12.4, 2, .42, 14)
  if (site === 70) return at(-4.6, -12.0, 2, .44, 11)
  return null
}

// Room for a swimmer from the competition float to pass the other team,
// and a way home around them when they lie in between.
export interface Berth { x: number, z: number, r: number }
export const berth = ({ x, z }: LineTeam): Berth => ({ x, z, r: 3.1 })
export function detour(x: number, z: number, homeX: number, homeZ: number, around?: Berth) {
  if (!around) return
  const { r } = around, dx = homeX - x, dz = homeZ - z, whole = hypot(dx, dz)
  const along = clamp(((around.x - x) * dx + (around.z - z) * dz) / (whole * whole || 1))
  if (whole < .01 || hypot(x + dx * along - around.x, z + dz * along - around.z) >= r) return
  // A tangent to the circle, along its rim, and off at another.
  const away = max(r, hypot(x - around.x, z - around.z)), home = max(r, hypot(homeX - around.x, homeZ - around.z))
  const from = atan2(x - around.x, z - around.z), to = atan2(homeX - around.x, homeZ - around.z)
  const [side, sweep] = [1, -1].map(side => {
    const turn = side * (to - from) - Math.acos(r / away) - Math.acos(r / home)
    return [side, turn - 2 * PI * floor(turn / (2 * PI))]
  }).sort((a, b) => a[1] - b[1])[0]
  const first = from + side * Math.acos(r / away), last = first + side * sweep
  const reach = Math.sqrt(away * away - r * r), leave = Math.sqrt(home * home - r * r), length = reach + r * sweep + leave
  const on = (axis: (a: number) => number, start: number, centre: number, end: number) => (s: number) => {
    s = clamp(s, 0, length)
    if (s < reach) return mix(start, centre + r * axis(first), s / reach)
    if (s > length - leave) return mix(end, centre + r * axis(last), (length - s) / leave)
    return centre + r * axis(first + side * (s - reach) / r)
  }
  return { length, x: on(sin, x, around.x, homeX), z: on(cos, z, around.z, homeZ), heading: first + side * PI / 2 }
}

// Wetsuits, tanks and fins as seen on each shore. Nobody wears the navy
// and cyan of the athlete, or the yellow hood of the safety team.
const skins = [0xd9aa88, 0xb87f5c, 0x8a5a3e, 0xe0b797, 0x6d4530]
const cold: Partial<Look>[] = [
  { suit: 0x191d22, accent: 0x5a6672, hood: 0x15181c, vest: 0x2b3036, tank: 0xd9ddda, blade: 0x20262c, plastic: 0xf0dc28 },
  { suit: 0x1c1f24, accent: 0x9a2430, hood: 0x1a1c20, vest: 0x24282e, tank: 0xe4b52e, blade: 0xc22f35, plastic: 0xf0dc28, size: .94 },
  { suit: 0x20262b, accent: 0x2f6f58, hood: 0x181c1f, vest: 0x31363b, tank: 0x9fb6bf, blade: 0xd9dfdf, plastic: 0xf0dc28, size: 1.02 },
  { suit: 0x17191d, accent: 0x7b4b8e, hood: 0x17191d, vest: 0x292b32, tank: 0xd9ddda, blade: 0x7f4f9b, plastic: 0xf0dc28, size: .92 },
]
const warm: Partial<Look>[] = [
  { suit: 0x2c3944, accent: 0xe3e6e2, hood: 0x2b1c14, vest: 0x2f353d, tank: 0xf3f2ea, blade: 0xf0b62a, plastic: 0xf0dc28, bare: true },
  { suit: 0x28333e, accent: 0xb9c6f0, hood: 0x73502f, vest: 0x383d45, tank: 0xf0c53a, blade: 0xeef2f2, plastic: 0xf0dc28, bare: true, ponytail: true, size: .93 },
  { suit: 0x222a32, accent: 0x6fb0b8, hood: 0x15100d, vest: 0x2a3037, tank: 0xeef1ee, blade: 0x4fb3c4, plastic: 0xf0dc28, bare: true, size: 1.02 },
]
const free: Partial<Look>[] = [
  { suit: 0x1d2126, accent: 0x3c444c, hood: 0x1d2126, blade: 0xe9edec, plastic: 0xf2f4f2 },
  { suit: 0x5b4a39, accent: 0x3b3128, hood: 0x54432f, blade: 0x24282c, plastic: 0xf26a2c, size: .95 },
  { suit: 0x20333a, accent: 0x5d8c86, hood: 0x1c2c32, blade: 0xb8c4c6, plastic: 0xf2f4f2, size: 1.03 },
  { suit: 0x24262b, accent: 0x7d2a36, hood: 0x202227, blade: 0x9c2833, plastic: 0xf2f4f2, size: .97 },
]
export function looks(site: number, visit: number, kind: 'scuba' | 'free', count: number): Look[] {
  const closet = kind === 'free' ? free : site === 1 || site === 9 ? warm : cold
  const first = floor(chance(visit, site + (kind === 'free' ? 40 : 60)) * closet.length)
  return Array.from({ length: count }, (_, i) => {
    const pick = closet[(first + i) % closet.length]
    const tone = skins[floor(chance(visit * 7 + i, site + 80) * skins.length)]
    return { suit: 0x1b1f24, accent: 0x444c55, skin: tone, hood: 0x1b1f24, glove: 0x15181c, vest: 0x24282e, tank: 0xd9ddda, blade: 0x20262c,
      plastic: 0xf0dc28, ...pick, hair: pick.bare ? pick.hood! : 0x2b1c14, snorkel: kind === 'free',
      camera: kind === 'scuba' && i === 1 && chance(visit, site + 90) > .55 } as Look
  })
}

// Breathing through a regulator. Exhales start a little unevenly.
const everyBreath = 5.4
const exhales = 2.7
const begins = (k: number, who: number) => (k + .34 * chance(k, 200 + who)) * everyBreath + who * 2.3
// The number of the latest exhale.
export function breaths(c: number, who: number) {
  const k = floor((c - who * 2.3) / everyBreath)
  return begins(k, who) > c ? k - 1 : k
}
export const breathStart = begins
export { exhales }

const v = new T.Vector3(), w = new T.Vector3()
// Seconds of full speed gained while easing up over `over` seconds.
const gained = (x: number, over: number) => {
  const u = x / over
  return u <= 0 ? 0 : u < 1 ? over * u * u * u * (1 - .5 * u) : x - over / 2
}
const settle = .7
// Even steps along a tour, with the room the pair takes up at each.
export class Course {
  readonly length: number
  readonly meet: number
  readonly pace: number
  // From the moment the athlete turns, the pair can judge how long the
  // return will take, and swims a little faster or slower to suit.
  private bend = Infinity
  private later = 0
  private table: Float64Array
  private n: number
  constructor(readonly tour: Tour) {
    const curve = new T.CatmullRomCurve3(tour.stops.map(([x, d, z]) => new T.Vector3(x, -d, z)), false, 'centripetal')
    curve.arcLengthDivisions = 60 * tour.stops.length
    this.length = curve.getLength()
    this.n = Math.ceil(this.length / .16)
    this.table = new Float64Array((this.n + 1) * 4)
    const last = tour.stops.length - 1
    let near = Infinity, meet = 0
    for (let i = 0; i <= this.n; i++) {
      const f = curve.getUtoTmapping(i / this.n, null)
      curve.getPoint(f, v)
      const k = min(last - 1, floor(f * last)), away = hypot(v.x - tour.meet[0], v.z - tour.meet[1])
      this.table.set([v.x, v.y, v.z, mix(tour.stops[k][3], tour.stops[k + 1][3], ease(f * last - k))], i * 4)
      // On a route that doubles back, the second time past.
      if (away < near && !(tour.again && i < .5 * this.n)) { near = away; meet = i / this.n * this.length }
    }
    this.fallIn()
    this.meet = meet
    this.pace = clamp((meet - (tour.begin ?? 0)) / max(3, tour.expect - tour.from - 1.5 - (tour.pause?.[1] ?? 0)), .19, .44)
  }
  // The buddy drops back in good time for a bend or a narrow place, and
  // draws level again without having to race.
  private fallIn() {
    const a = this.table, n = this.n, step = this.length / n, { side } = this.tour
    const room = Float64Array.from({ length: n + 1 }, (_, i) => a[i * 4 + 3])
    for (let i = 3; i < n - 2; i++) {
      const j = i * 4, ax = a[j] - a[j - 12], az = a[j + 2] - a[j - 10], bx = a[j + 12] - a[j], bz = a[j + 14] - a[j + 2]
      // Turning away from the buddy is positive.
      const bend = side * (ax * bz - az * bx) / (hypot(ax, az) * hypot(bx, bz) || 1) / (3 * step)
      const most = min(1, bend > 0 ? .25 / (bend + .001) : -.3 / (bend - .001))
      for (let k = 0; k * step < 2 && i + k <= n; k++) room[i + k] = min(room[i + k], most)
    }
    for (let i = 1; i <= n; i++) room[i] = min(room[i], room[i - 1] + .15 * step)
    for (let i = n - 1; i >= 0; i--) room[i] = min(room[i], room[i + 1] + .15 * step)
    for (let i = 0; i <= n; i++) {
      let sum = 0
      for (let k = -4; k <= 4; k++) sum += room[clamp(i + k, 0, n)]
      a[i * 4 + 3] = sum / 9
    }
  }
  // The route runs on in a straight line past both ends.
  at(s: number, out: T.Vector3) {
    const u = s / this.length * this.n, i = min(this.n - 1, max(0, floor(u))), k = u - i, a = this.table, j = i * 4
    out.set(mix(a[j], a[j + 4], k), mix(a[j + 1], a[j + 5], clamp(k)), mix(a[j + 2], a[j + 6], k))
    return mix(a[j + 3], a[j + 7], clamp(k))
  }
  follow(turned: number, deepest: number) {
    this.bend = Infinity
    if (!(turned > 0)) return
    const { from, code, meet: [, , depth] } = this.tour
    const turn = Math.round(turned * 100) / 100, age = turn + climbing(code, max(depth, Math.round(deepest * 100) / 100), depth) - from
    this.bend = max(0, turn - from)
    this.later = clamp(this.pace + (this.meet - this.open(age)) / max(2, age - this.bend - 2.5), .16, .46)
  }
  private open(age: number) {
    const { begin = 0, pause: [stop, wait] = [0, 0] } = this.tour
    return begin + this.pace * (gained(age, 3) - gained(age - stop, 3) + gained(age - stop - wait, 3))
  }
  private raw(age: number) {
    return this.open(age) + (age > this.bend ? (this.later - this.pace) * gained(age - this.bend, 5) : 0)
  }
  // Metres along the route after so many seconds. They glide to a stop.
  travelled(age: number) {
    const s = this.raw(age), over = s - (this.length - settle)
    return over > 0 ? this.length - settle * Math.exp(-over / settle) : s
  }
  // How much of the cruising speed they have on.
  going(age: number) {
    const over = this.raw(age) - (this.length - settle), [stop, wait] = this.tour.pause ?? [0, 0]
    const extra = age > this.bend ? (this.later / this.pace - 1) * ramp(0, 5, age - this.bend) : 0
    return clamp(ramp(0, 3, age) - ramp(0, 3, age - stop) + ramp(0, 3, age - stop - wait) + extra) * (over > 0 ? Math.exp(-over / settle) : 1)
  }
}

export interface Actor { root: T.Vector3, turn: T.Quaternion, pose: Stance }
export const actor = (): Actor => ({ root: new T.Vector3(), turn: new T.Quaternion(), pose: stance() })

const acts: Hold[] = ['inflator', 'okay', 'inflator', 'point', 'inflator', 'okay', 'folded']
// Where one of the pair is, `age` seconds into the tour.
export function pairPlace(course: Course, who: number, age: number, c: number, out: T.Vector3) {
  const { side } = course.tour, going = course.going(age), idle = 1 - going
  const s = course.travelled(age) + (who ? 0 : surge(c / 3.9) * going)
  let abreast = course.at(s, out)
  if (who) {
    // The buddy keeps the leader in the corner of one eye, a little lower
    // and on the side away from the competition, and drops behind where
    // it is narrow, clear of the fins in front.
    abreast *= .94 + .06 * sin(.21 * c)
    course.at(s - mix(2.45, 1.05, clamp((abreast - .35) / .6)) - .10 * sin(.27 * c + 1), out)
    course.at(s - .9, v); course.at(s + .2, w)
    const dx = w.x - v.x, dz = w.z - v.z, r = hypot(dx, dz) || 1
    const wide = side * abreast * 1.38
    out.x += dz / r * wide; out.z -= dx / r * wide
    out.y -= mix(.20, .40, abreast) - .14 * sin(.19 * c + 2)
  }
  // Waiting at either end they look around within a metre or so.
  out.x += idle * .16 * sin(.13 * c + who); out.z += idle * .34 * sin(.11 * c + 1.3 + who * .8)
  out.y += .045 * sin(c * 2 * PI / everyBreath - 1.4 + who * 2) + idle * .10 * sin(.17 * c + who)
  return out
}
const before = new T.Vector3(), after = new T.Vector3(), later = new T.Vector3()
export function scubaBuddy(course: Course, who: number, age: number, c: number, guest: T.Vector3 | null, camera: boolean, out: Actor) {
  const { root, turn, pose } = out, going = course.going(age)
  pairPlace(course, who, age, c, root)
  // Course and slope from the water just covered and the water ahead.
  pairPlace(course, who, age - 1.1, c, before); pairPlace(course, who, age + 1.1, c, after); pairPlace(course, who, age + 3.2, c, later)
  let dx = after.x - before.x, dz = after.z - before.z, dy = after.y - before.y
  if (going < .999) {
    course.at(course.travelled(age) - .8, v); course.at(course.travelled(age) + .8, w)
    const k = 1 - going
    dx = mix(dx, (w.x - v.x) * .5, k); dz = mix(dz, (w.z - v.z) * .5, k); dy *= going
  }
  const flat = hypot(dx, dz) || 1, yaw = atan2(dx, dz) + (1 - going) * .5 * sin(.09 * c + who * 2)
  const ux = later.x - after.x, uz = later.z - after.z
  const veer = going * (dx * uz - dz * ux) / (flat * max(.4, hypot(ux, uz)))
  const trim = who ? .15 : .05
  const pitch = PI / 2 - clamp(atan2(dy, flat), -.5, .5) * .8 - trim - (1 - going) * .16
  attitude(turn, yaw, pitch, clamp(veer * .55, -.3, .3) + .03 * sin(.4 * c + who))
  if (who) {
    // Kicks in runs with a glide between them.
    const beat = c * 2 * PI / 2.05, effort = (.50 + .50 * ramp(-.35, .45, sin(.42 * c + 1))) * mix(.42, 1, going)
    flutter(pose, beat + .3 * sin(.42 * c), effort, .60)
  } else {
    frogKick(pose, c / 3.9)
    if (going < 1) { flutter(rest, c * 1.1, .34, .80); blend(pose, rest, pose, going) }
  }
  // Now and then a hand goes to the inflator, the gauge or the buddy.
  const slot = floor(c / 8.5 + who * .5), u = (c / 8.5 + who * .5 - slot) * 8.5
  const doing = chance(slot, 300 + who) > .42 ? acts[floor(chance(slot, 310 + who) * acts.length)] : null
  const k = doing ? ramp(.5, 1.6, u) * (1 - ramp(6.2, 7.4, u)) : 0
  const base: Hold = camera ? 'camera' : who ? 'folded' : 'clasped'
  hands(pose, base, doing && !camera ? doing : base, k)
  // Glances at the buddy, and a longer look at a freediver going by.
  let look = .30 * sin(.23 * c + who * 2.4) + k * (who ? -.55 : .55) * course.tour.side
  let nod = pose[field.nod] + .10 * sin(.31 * c + who)
  if (guest) {
    v.copy(guest).sub(root)
    const away = v.length(), interest = (1 - ramp(6.5, 10.5, away)) * .85
    if (interest > 0) {
      const side = atan2(v.x, v.z) - yaw, a = atan2(sin(side), cos(side))
      const seen = interest * (1 - ramp(1.7, 2.6, Math.abs(a)))
      look = mix(look, clamp(a, -.95, .95), seen)
      nod = mix(nod, clamp(-.75 - .8 * atan2(v.y, hypot(v.x, v.z)), -1.15, -.1), seen * .7)
    }
  }
  // The head turns about the neck, which points forward here.
  pose[field.turn] = clamp(look, -.95, .95); pose[field.nod] = nod
  return out
}
const rest = stance()

// A third of each cycle at the float, then one dives and the partner
// goes down to meet them. They change places for the next dive.
export interface Cycle { down: number, turn: number, up: number, whole: number, meet: number, leave: number }
export const breatheUp = 15
export function cycle(team: LineTeam): Cycle {
  const reached = (depth: number) => 2 + (depth - 1.3) / .92, back = (depth: number) => (depth - .4) / .90
  const down = reached(team.dive), turn = down + 1.7, up = turn + .5 + back(team.dive)
  const meet = min(8.5, .35 * team.dive + 1.6), leave = up - back(meet) - reached(meet) - .9
  // The rhythm belongs to the place. Over a shallower bed they rest for
  // longer, so a new target for the athlete never makes them jump. On
  // the shortest dives the partner keeps watch from the float.
  return { down, turn, up, whole: reached(team.usual) + 2.2 + back(team.usual) + 27, meet, leave: leave < down ? Infinity : leave }
}
// Smooth depth through (time, depth, speed) knots.
function sink(knots: number[][], t: number) {
  if (t <= knots[0][0]) return knots[0][1]
  for (let i = 1; i < knots.length; i++) if (t < knots[i][0]) {
    const [t0, a, va] = knots[i - 1], [t1, b, vb] = knots[i], h = t1 - t0, k = (t - t0) / h, k2 = k * k, k3 = k2 * k
    return (2 * k3 - 3 * k2 + 1) * a + (k3 - 2 * k2 + k) * h * va + (3 * k2 - 2 * k3) * b + (k3 - k2) * h * vb
  }
  return knots[knots.length - 1][1]
}
const standing = new T.Quaternion(), prone = new T.Quaternion(), spin = new T.Quaternion(), inward = new T.Vector3()
const p0 = stance(), p1 = stance()
const afloat = .50
// One of the crew at time `c`. Returns the depth of the hips.
export function crewMember(team: LineTeam, plan: Cycle, who: number, c: number, swell: (x: number, z: number) => number, out: Actor) {
  const { root, turn, pose } = out
  const around = team.facing + [1.75, -1.55, 3.3][who], seed = who * 2.1 + 1
  const toLine = around + PI
  // Each cycle opens with everyone at the float.
  const shifted = c + breatheUp + 3, n = floor(shifted / plan.whole), u = shifted - n * plan.whole - breatheUp - 3
  const role = who > 1 ? 2 : (n + who) % 2 === 0 ? 0 : plan.leave < Infinity ? 1 : 2
  const bottom = role ? plan.meet : team.dive, start = role ? plan.leave : 0, t = u - start
  const down = role ? 2 + (plan.meet - 1.3) / .92 : plan.down
  // The partner hangs at the meeting depth until the diver draws level.
  const turnEnd = role ? plan.up - (plan.meet - .4) / .90 - start : plan.turn, home = plan.up - start + (role ? .5 : 0)
  attitude(standing, toLine, .07)
  let depth = afloat, off = .76, under = 0
  hanging(pose, c, seed)
  hands(pose, 'float')
  if (role === 2) {
    // The third holds the float and watches through the surface.
    const watch = ramp(4, 6, u) * (1 - ramp(plan.up - 2, plan.up, u))
    pose[field.nod] += .62 * watch
    turn.copy(standing)
  } else if (t < -breatheUp || t > home + 7) turn.copy(standing)
  else if (t < 0) {
    // Let go, lie face down beside the float and breathe.
    const k = ease((t + breatheUp) / 2.6)
    attitude(prone, around + PI / 2, PI / 2 - .05)
    turn.slerpQuaternions(standing, prone, k)
    floating(p0, c, seed)
    blend(pose, pose, p0, k)
    depth = mix(afloat, .13, k); off = mix(.76, 1.02, k)
  } else {
    const knots = [[0, .13, 0], [1.1, .42, .55], [2, 1.3, .92], [down - .9, bottom - .50, .80], [down, bottom, 0], [turnEnd, bottom - .06, -.12],
      [turnEnd + 1.1, bottom - .75, -.90], [home - 2.4, 2.45, -.90], [home, .42, -.34], [home + .9, .47, .10], [home + 2.4, afloat, 0]]
    depth = sink(knots, t)
    under = 1
    // Fold at the hips, lift the legs, then turn to face the line.
    const over = ramp(.05, 1.25, t), lift = ramp(.75, 1.75, t)
    const flip = ramp(down - .15, turnEnd + .45, t)
    if (flip <= 0) attitude(turn, around + PI / 2, PI / 2 - .05 + over * (PI / 2 + .05), ramp(1.3, 3.4, t) * PI / 2)
    else {
      // Pivot about the hand on the line, head coming up.
      attitude(turn, around + PI / 2, PI, PI / 2)
      inward.set(-sin(around), 0, -cos(around))
      turn.premultiply(spin.setFromAxisAngle(inward, PI * flip * (who ? -1 : 1)))
      if (flip >= 1) turn.copy(standing).slerp(spin.copy(attitude(prone, toLine, 0)), 1 - ramp(home - 1, home + 1.4, t))
    }
    off = mix(1.02, role ? .92 : .52, ramp(.4, 3, t))
    off = mix(off, .80, ramp(home - 4, home - .8, t)); off = mix(off, .76, ramp(home, home + 2, t))
    if (t < 2.6) {
      floating(p0, c, seed)
      folding(p1, ramp(.0, .95, t), lift); hands(p1, 'loose', 'above', ramp(.1, .9, t))
      blend(pose, p0, p1, ramp(0, .35, t))
    }
    if (t >= 1.9 && t < home + 7) {
      // Strong kicks off the surface, then a sink; steady strokes home,
      // easing as the water gives its lift back.
      const falling = 1 - ramp(9, 16, depth) * .92
      const rising = t > turnEnd ? .50 + .45 * ramp(3, 9, depth) : 0
      const effort = t < down ? ramp(2.2, 3.2, t) * falling * (1 - ramp(down - 1.6, down - .4, t)) : rising * ramp(turnEnd + .2, turnEnd + 1.2, t)
      finning(p0, (t - start) * 2 * PI / 1.62, max(.05, effort))
      const tuck = ramp(down - .5, down + .5, t) * (1 - ramp(turnEnd - .2, turnEnd + .9, t))
      if (tuck > 0) { tucked(p1, tuck * .62); blend(p0, p0, p1, tuck) }
      const reaching = max(1 - ramp(2.2, 4.4, t), ramp(down - 2, down - .7, t) * (1 - ramp(turnEnd + .6, turnEnd + 2, t)) * .85, ramp(home - 4.6, home - 2.8, t))
      hands(p0, 'sides', 'above', reaching)
      // Look at the line on the way down and along it on the way home.
      p0[field.nod] = mix(-.05, -.16, ramp(turnEnd, turnEnd + 2, t))
      const joined = t < 2.6 ? ramp(1.9, 2.6, t) : 1
      blend(pose, pose, p0, joined)
    }
    if (t > home - .9) {
      hanging(p1, c, seed); hands(p1, 'float')
      p1[field.nod] -= .20 * (1 - ramp(home + 3, home + 6, t))
      // Hook breaths, quick and deep, before they settle.
      p1[field.chestBend] -= .055 * sin(2.6 * c) * (1 - ramp(home + 4, home + 7, t))
      blend(pose, pose, p1, ramp(home - .9, home + 1.3, t))
      if (t > home + 5) { hanging(p0, c, seed); hands(p0, 'float'); blend(pose, pose, p0, ramp(home + 5, home + 7, t)) }
    }
  }
  const x = team.x + sin(around) * off, z = team.z + cos(around) * off
  const lap = swell(x, z) * (1 - ramp(.8, 3.2, depth))
  root.set(x, lap - depth + (under ? 0 : .012 * sin(1.7 * c + seed)), z)
  return depth
}
