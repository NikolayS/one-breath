import * as T from 'three'
import type { Dive } from './engine.ts'
import type { Look } from './team-figure.ts'
import { attitude, blend, clamp, ease, field, finning, flutter, floating, folding, frogKick, hanging, hands, stance,
  surge, tucked, type Hold, type Stance } from './team-motion.ts'

const { sin, cos, PI, max, min, floor, hypot, atan2 } = Math
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const ramp = (a: number, b: number, x: number) => ease((x - a) / (b - a))

// Other people in the water. Everything here is a function of the dive
// clock and of a few facts kept with the dive, so a replay meets the same
// divers in the same places and can jump to any moment.
// `tour` marks a shared demo, which shows what a place is known for.
export interface Company { visit: number, lead?: number, wide?: boolean, night?: number, season?: boolean, tour?: boolean }

// What each visit finds, in turn: a scuba pair (s), a freediving team on
// its own float (l), both (b), or nobody. The first visit always has
// company. Later ones follow how busy a place is, with quiet days between.
// Most dives in California are quiet. There a large animal (a) comes by on
// about one in three, on a day without a scuba pair, and a pair on one in five.
// A few squid (q) cross the Shores now and then.
const daytime: Record<number, string> = {
  1: 'blbs-bls', 9: 'bsl-sb-',
  30: 's-a--as-al--a-ba', 31: 'a-s--aqab-a--sal', 39: 'a--s--l-a-b--s-a', 70: 'a-s-a--bal-a-s-a',
}
// By dusk the freedivers are ashore and only some pairs are still out.
const evening: Record<number, string> = { 1: 's-s--', 9: 's--s-' }
for (const site of [30, 31, 39, 70]) evening[site] = daytime[site].replace(/[bl]/g, '-')
export const coastal = (site: number) => site === 30 || site === 31 || site === 39 || site === 70
// What a visit to California finds besides other people, and how many animals
// came by on earlier visits.
export function wildlifeOn(site: number, { visit, tour }: Company) {
  if (!coastal(site)) return { who: '-', nth: 0 }
  const days = daytime[site], n = days.length, at = ((visit % n) + n) % n
  const animals = (list: string) => list.length - list.replaceAll('a', '').length
  return { who: tour ? 'a' : days[at], nth: tour ? 0 : max(0, floor(visit / n)) * animals(days) + animals(days.slice(0, at)) }
}
export const teamSites = Object.keys(daytime).map(Number)
export function present(site: number, visit: number, dusk: number, tour = false) {
  if (tour && coastal(site)) return { scuba: dusk < .7, line: false }
  const order = dusk > .7 ? undefined : (dusk > .3 ? evening : daytime)[site]
  const who = order ? order[((visit % order.length) + order.length) % order.length] : '-'
  return { scuba: who === 'b' || who === 's', line: who === 'b' || who === 'l' }
}
// How many pairs came past on earlier visits, so that the next one can go
// about it another way.
export function pairsBefore(site: number, visit: number) {
  const days = [...daytime[site]].map(who => Number(who === 'b' || who === 's')), whole = floor(visit / days.length)
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
  return whole * sum(days) + sum(days.slice(0, visit - whole * days.length))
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
  VWT: [1.55, 1.55, 1.12], NLT: [1.55, 1.55, 1.52], SKA: [1.36, 1.36, .98],
}
const rate = (code: string) => rates[code] ?? rates.CWT
// Extra approach time with bifins. The swimmer builds speed slowly and then
// carries it through the glide. Shift the pair's departure, keeping the
// distance between stops and their swimming pace independent of the athlete.
function approach(code: string, d: number) {
  return code === 'CWTB' ? min(2.6, max(0, .16 * d - .6)) - 2.4 * clamp((d - 20) / 10) : 0
}
export const passing = (code: string, depth: number, target = depth) =>
  min(depth, 18) / rate(code)[0] + max(0, depth - 18) / rate(code)[1] + .2 + approach(code, target)
// Every athlete slows down over the last sixteen metres, less so where the
// arms still pull on the rope. The turn itself is unhurried.
export const climbing = (code: string, from: number, to: number) =>
  max(0, from - 16) / rate(code)[2] + max(0, min(16, from) - to) / (code === 'FIM' ? .92 : .66) + 1.5

// A place on the route, how far apart the pair can swim there, and the
// point where they mean to be when the athlete comes back up to a depth.
type Stop = [x: number, depth: number, z: number, abreast: number]
export interface Tour { stops: Stop[], from: number, side: number, code: string, begin?: number
  meet: [x: number, z: number, depth: number], expect: number, pause?: [after: number, seconds: number], bed?: Bed }
// Metres below the surface to the bed, where the route follows one.
export type Bed = (x: number, z: number) => number

// The lanes, from the open sea towards the beach. Off a sandy shore they
// pass about four metres to the side of the line and far behind it, coming
// up with the bed.
const shore: [x: number, z: number, rise: number, abreast: number][] = [[-2.2, 9, 0, 1], [-2.7, 6.4, 0, .8], [-3.2, 3.6, 0, .5], [-3.9, 1.7, 0, .4],
  [-4.4, -1.3, 0, .4], [-4.0, -3.6, 0, .4], [-2.7, -5.6, .1, .5], [-1.0, -6.6, .3, .6], [.9, -7.1, .5, .7], [2.7, -8.3, .9, .9], [3.9, -11.1, 1.6, 1], [4.3, -15.9, 2.8, 1], [4.1, -22.5, 4, 1]]
// At the Cove they keep to the edge of the forest.
const edge: typeof shore = [[-3.28, 2.2, 0, .1], [-3.38, .5, 0, .1], [-3.42, -1.3, 0, .1], [-3.1, -3.2, .1, .2]]
const beach: typeof shore = [[-2.0, -5.3, .4, .7], [.4, -7.9, .8, 1], [2.6, -11.6, 1.2, 1], [3.8, -17, 1.6, 1]]
const sea: typeof shore = [[-1.9, 12, -.4, 1], [-2.7, 7.6, -.4, .7], [-2.95, 5.6, -.3, .5], [-3.2, 3.6, -.1, .2]]
// A channel through the plants from the open sea behind them, with room for
// one at a time. It is widest below eight metres, and this is the share of
// the way down to there.
const gap: [x: number, z: number, share: number, abreast: number][] = [[-10.6, 5.2, 1, .3], [-10.2, 4.2, 1, .2], [-9.6, 3.3, 1, 0], [-9.0, 2.75, 1, 0], [-8.4, 2.25, 1, 0], [-7.8, 2.1, 1, 0], [-7.1, 2.25, .85, 0],
  [-6.5, 2.8, .7, 0], [-6.0, 3.35, .5, 0], [-5.4, 3.65, .25, 0], [-4.7, 3.65, .05, 0], [-4.1, 3.45, 0, 0], [-3.6, 2.9, 0, 0]]
// In over the saddle of the Blue Hole and round the inner wall, two or
// three metres off the coral. It ends well short of the other team's line.
// On the saddle it keeps more than a metre and a half from the rock, and
// from the corals and the shoal on its edge.
const wall: [x: number, z: number, drop: number, abreast: number][] = [[-15.6, 12.6, 0, .3], [-14, 10.9, 0, .3], [-12.2, 9.0, 0, .2], [-10.3, 7.65, 0, .3], [-8.4, 6.5, 0, .4], [-7.3, 4.7, .03, .6],
  [-7.2, 2.3, .12, .8], [-7.4, -.3, .3, .9], [-7.6, -3, .47, .9], [-7.7, -5.8, .64, .9], [-8.0, -8.9, .83, .9], [-7.9, -11.8, 1, .9], [-6.4, -14.2, 1, .9], [-3.1, -15.5, 1, .9], [.6, -16.0, 1, .9]]

// Where the leader is, in z, as the athlete goes by and again as they come
// back, how deep the pair swims (as a share of the dive, or in metres at the
// wall), and how much nearer to the line than the lane. Every pair is clear
// of the athlete and of the safety team, in the picture and in the water.
// Where the second place lies behind the first they stay and watch.
// The camera is elsewhere on a short or a long dive, and for each way of
// swimming. It follows a monofin down from one side of the line, and bifins
// or a sled from the other. Each pair heads the opposite way to the last
// one. After two of them both happen again at another depth or by another
// route.
type Mark = [down: number, back: number, deep: number, closer?: number]
const marks: Record<string, Record<string, Mark[]>> = {
  shore: {
    'CWT short': [[-2.5, -3.75, .62, .8], [0, .65, .62, .8], [-3, -4, .62, .4], [-1.25, 1.25, .62, .8]],
    CWT: [[-2.5, -3.15, .7, .4], [-1.9, -1.25, .7, .4], [-3.1, -4.35, .5, .4], [-1.25, -.6, .7]],
    'CWT long': [[-2.5, -3.75, .7, .8], [-1.25, 1.25, .2, .4], [-2.5, -3.15, .2, .8], [-.65, 0, .7, .4]],
    'fins short': [[-1.25, -3.1, .62, .8], [-3.15, 1.25, .7, .8], [0, -2.5, .62, .4], [-1.25, 1.25, .7, .8]],
    fins: [[-.8, -2.5, .7], [1.9, 3.75, .5, .4], [-.65, -3.75, .6], [3.1, 5.6, .6, .4]],
    'fins long': [[-.6, -1.25, .45, .4], [1.85, 2.5, .2, .4], [-1.25, -1.9, .2, .4], [1.9, 3.15, .45, .8]],
    'FIM short': [[-1.85, -2.5, .7], [-.65, 1.25, .7], [3.75, -.3, .78, .8], [-1.25, 1.9, .62, .4]],
    FIM: [[-1.9, -5.6, .7, .4], [1.85, 2.9, .7], [4.7, .1, .72], [0, 3.15, .7]],
    'FIM long': [[-1.25, -1.9, .7], [.65, 3.1, .7, .4], [4.4, -.65, .2, .4], [1.25, 1.9, .7]],
    'CNF short': [[-.65, -2.5, .7, .8], [-3.1, 0, .7, .4], [.6, -3.1, .7, .4], [-3.75, 0, .78, .8]],
    CNF: [[-2.5, -3, .75], [0, .65, .7], [-2.5, -3, .65, .2], [0, .65, .6]],
    'CNF long': [[-1.25, -1.9, .7], [1.85, 3.15, .7, .8], [-1.85, -3.75, .7, .8], [1.25, 1.9, .7, .4]],
  },
  // Along the bottom of California. The share of the depth has no part in it.
  bottom: {
    // Once the line reaches the canyon lip the athlete can pass much
    // closer to the pair. Let them turn along the slope towards shore.
    'CWTB short': [[-3.65, -4.3, 1, .5], [-1.65, -1.1, 1], [-3.55, -4.3, 1, .5], [-2.2, -3.2, 1, .5]],
    CWTB: [[-3.65, -4.65, 1, .65], [-1.2, -.65, 1, .5], [-4.2, 1.8, 1, .5], [-.2, .8, 1, .5]],
    'CWTB shelf': [[-2.35, -2.5, 1, .74], [-1.2, 2.35, 1, .74], [-5.05, 1.8, 1, .5], [-1.05, 1.65, 1, .74]],
    'CWT short': [[-3.2, -3.2, 1], [-2.2, -1.2, 1], [-4.2, -5.2, 1, .5], [-1.2, .8, 1]],
    CWT: [[-3.2, -1.2, 1, .5], [-2.2, -4.2, 1], [-5.2, -.2, 1, .5], [-1.2, -.2, 1, .5]],
    'fins short': [[-3.2, -5.2, 1, .5], [-1.2, -.2, 1], [-2.2, -5.2, 1, .5], [-2.2, -3.2, 1, .5]],
    fins: [[-3.2, -4.2, 1, .5], [-1.2, -.2, 1, .5], [-4.2, 1.8, 1, .5], [-.2, .8, 1, .5]],
    NLT: [[-3.2, -4.2, 1, .5], [.2, .9, 1, .5], [-4.2, 1.8, 1, .5], [-.2, .8, 1, .5]],
    'FIM short': [[1.8, .8, 1, .5], [-2.2, -5.2, 1, .5], [3, .8, 1, .5], [3, 1.8, 1, .5]],
    FIM: [[1.8, .8, 1, .5], [-3.2, -3.2, 1, .5], [3, .8, 1, .5], [-4.2, -5.2, 1, .5]],
    'CNF short': [[-.2, -1.2, 1], [-5.2, -1.2, 1, .5], [.8, -2.2, 1], [-4.2, -1.2, 1, .5]],
    CNF: [[4.5, -2.2, 1], [-2.2, -.2, 1, .5], [3, -2.2, 1], [-3.2, -5.2, 1, .5]],
  },
  cove: {
    CWT: [[-4.2, -5.2, 1], [-.2, -3.2, 1], [-2.2, -3.2, 1], [.8, -.2, 1]],
    fins: [[-4.2, -5.65, 1], [-2.2, -2.2, 1], [-3.2, 4.5, 1], [-.2, -1.2, 1]],
    FIM: [[-5.2, -5.2, 1], [-4.2, -5.2, 1], [4.5, 1.8, 1], [-1.2, -5.2, 1]],
    CNF: [[-5.2, -1.2, 1, .15], [-2.2, -1.2, 1], [-4.2, -2.2, 1], [-5.2, -.2, 1]],
  },
  // On a short dive the saddle is gone from the picture too soon.
  reef: {
    'CWT short': [[-3.6, -5.5, 7.5], [-1.6, -9, 10.5], [-2.4, -9.6, 10.5], [-2.5, -9, 6]],
    CWT: [[-3.9, -9.6, 7.5], [2, 8, 10.5], [5.1, -9.4, 7.5], [-2.5, -9, 6]],
    'fins short': [[-2.4, -.9, 10.5], [0, -6, 9], [-3, -4.5, 9], [0, 3, 9]],
    fins: [[-2.4, -1.5, 10.5], [0, -6, 7.5], [-3.6, -.9, 6], [0, 7.5, 9]],
    FIM: [[-2.4, -.6, 7.5], [1.5, -3, 10.5], [0, -12.9, 10.5], [0, -.9, 7.5]],
    CNF: [[-6, -7, 11], [-12.6, -4, 10.5], [-3.9, 3, 10.5], [-1.05, -5.2, 10.4]],
  },
}
// A phone held upright shows little to either side of the line, and what a
// wide screen has beside the safety team is not in its picture at all. These
// meetings have another place there.
const upright: Record<string, Record<string, (Mark | undefined)[]>> = {
  shore: {
    'CWT short': [[-1.17, -2.79, .65, .8], [-1.47, -.24, .69, .8], [-1.2, -2.4, .67, .8], [-4.35, .6, .62, .8]],
    CWT: [[3.75, -3.9, .6], , [-2.5, -3.15, .7, .4], [-1.9, -1.3, .7, .8]],
    'CWT long': [[3.15, -3.75, .7, .8], [0, .65, .2, .4], [3.15, -3.75, .2, .8]],
    'fins short': [[0, -1.85, .7, .8]],
    fins: [[-1.25, -2.05, .7], [-3.75, -.65, .7, .4], , [-3.75, -2.5, .7, .8]],
    'fins long': [, [1.9, 3.15, .2, .8]],
    'FIM short': [[4.45, -1.76, .71, .8], [-.65, .9, .7, .8], [4.35, -1.5, .78, .4], [-1.25, .65, .7, .4]],
    FIM: [[4.7, 0, .72], [1.85, 2.5, .7], [4.7, 1, .7, .4], [-5, -3.5, .7, .8]],
    'FIM long': [[4.4, -.65, .2, .4], [1.85, 2.5, .7], [4.4, -1.25, .7, .4], [-5.6, -3.15, .45, .8]],
    'CNF long': [[-2.5, -3, .75], [0, .65, .7], [-2.5, -3, .65, .2], [0, .65, .6]],
  },
  bottom: {
    'CWTB short': [[-.2, -1.2, 1], [-.65, .25, 1], [-.85, -1.1, 1], [-1.65, -1.55, 1]],
    CWTB: [[-1.2, -3.05, 1, .5], [1.15, -1.2, 1, .65], [-.2, -1.2, 1, .5], [1.35, -5.65, 1, .5]],
    'CWTB shelf': [[-2.1, -2.2, 1, .5], [-.65, -2.1, 1, .65], [-.2, -1.2, 1, .5], [2.7, -5.2, 1, .5]],
    'CWT short': [[-1.2, -2.2, 1], [-.2, -1.2, 1, .5], [-.2, -3.2, 1, .5], [.8, -1.2, 1, .5]],
    CWT: [[-.2, -3.2, 1, .5], [.8, -3.2, 1, .5], [.8, -3.2, 1, .5], [-.2, -3.2, 1]],
    'fins short': [[-.2, -1.2, 1], [-.2, -.2, 1], [-2.2, -.2, 1], [-1.2, -.2, 1]],
    fins: [[-1.2, -2.2, 1, .5], [-.2, -1.2, 1, .5], [-.2, -1.2, 1, .5], [1.8, -5.2, 1, .5]],
    NLT: [[-1.2, -2.2, 1, .5], [-.2, -1.2, 1, .5], [-.2, -1.2, 1, .5], [0, -1.2, 1, .5]],
    'FIM short': [[.8, -.2, 1, .5], [1.8, -1.2, 1, .5], [4.5, -1.2, 1, .5], [-1.2, -.2, 1, .5]],
    FIM: [[1.8, -.2, 1, .5], [-.2, -5.2, 1, .5], [4.5, -1.2, 1], [1.8, .8, 1, .5]],
    'CNF short': [[-.2, -1.2, 1], [-5.2, -1.2, 1, .5], [.8, -2.2, 1, .5], [-4.2, -1.2, 1, .5]],
    CNF: [[-3.2, -5.2, 1, .5], [-3.2, -5.2, 1, .5], [-4.2, -3.2, 1, .5], [-2.2, -2.2, 1, .5]],
  },
  cove: {
    CWT: [[4.5, -3.2, 1], [.8, -2.2, 1], [-1.2, -2.2, 1], [1.8, 3, 1]],
    fins: [[-.2, -1.2, 1], [.8, -2.2, 1], [.8, -1.2, 1], [3, -2.2, 1]],
    FIM: [[1.8, 3, 1], [.8, -5.2, 1], [.8, 3, 1], [-5.2, .8, 1]],
    CNF: [[-3.2, -3.4, 1, .15], [-2.2, -1.2, 1], [-4.2, -2.2, 1], [-1.2, -1.2, 1]],
  },
  reef: {
    'CWT short': [[-2.1, -6.7, 10.5], [1.5, 3, 9], [-1.5, -6.6, 9], [2.25, 10, 10.9]],
    CWT: [[5.1, -6, 10.5], , [-1.5, -6.6, 10.5], [2, -8, 10.5]],
    'fins short': [[-3.9, -3, 10.5]],
    fins: [[-3.9, -2.1, 10.5]],
    FIM: [[.6, -3.1, 10.5], [3.95, 3.75, 10.5], [.63, -3.5, 10.5], [3.4, -10.6, 7.5]],
    CNF: [[-12.55, -8.95, 10.5], , [-9, -5, 10.5], [-2, -7.6, 10.5]],
  },
}
// Divers in California look at the reef or the sand from this far above it. The
// buddy is a little lower, and a rise in the ground lifts them both in time.
const cruise = 1.45, lower = 1.25
// Nobody follows a bottom deeper than a recreational dive.
export const withinReach = (bed: Bed) => bed(-3.4, -1) - cruise < 28
// An easy swimming speed, in metres a second.
const easy = .42

export function tour(site: number, code: string, target: number, visit: number, bed: Bed, wide = true): Tour | null {
  if (!daytime[site]) return null
  const nth = pairsBefore(site, visit) & 3, opposite = (nth & 1) === 1, reef = site === 1, cove = site === 30
  const where = reef ? 'reef' : cove ? 'cove' : site === 9 ? 'shore' : 'bottom', place = marks[where], size = target < (reef ? 25 : 13) ? ' short' : target < 40 ? '' : ' long'
  const kind = code in place ? code : 'fins'
  const row = site === 31 && kind === 'CWTB' && target >= 25 ? 'CWTB shelf' : kind + size in place ? kind + size : kind
  const [down, back, deep, closer = 0] = (!wide && upright[where][row]?.[nth]) || place[row][nth]
  let way: Stop[], first: number, up: number
  if (reef) {
    // The saddle is shallow. Along the wall they drop to below the last
    // dozen metres of the athlete's way home. On the way in the buddy would
    // be hidden behind the leader, so they follow the wall in file.
    way = wall.map(([x, z, drop, room]) => [x, mix(3.6, deep, drop), z, opposite ? room : min(room, .3)])
    first = passing(code, 5); up = 10.5
  } else {
    // At the lighthouse about as deep as the safety diver waits, to be seen
    // below the fins of both. In California they keep to the bottom.
    const h = coastal(site) ? max(4.2, bed(-3.4, -1) - cruise) : clamp(deep * target, 4.2, nth > 2 ? .84 * 17 : 17)
    const channel: typeof sea = gap.map(([x, z, share, room]) => [x, z, -share * max(.3, 8.5 - h), room])
    const lane = !cove ? shore : [...(nth % 3 || code === 'FIM' ? sea : channel), ...edge, ...(nth === 2 ? [] : beach)]
    // At Casino Point a tall plant leans over the lane.
    const shift = site === 39 ? max(.2, closer) : closer
    way = lane.map(([x, z, rise, room]) => {
      const out = x + shift * clamp((z + 7) / 4)
      return [out, max(2.6, coastal(site) ? bed(out, z) - cruise : min(h - rise, bed(x, z) - 1.8)), z, room]
    })
    if (cove && nth === 2) {
      // Round the last plant at the edge, to vanish among the others. They
      // lean, so the way between them lies farther out higher up.
      const wide = clamp((9.85 - h) / 3.1)
      way.push([-3.8, h - .1, -4.35, .1], [-5.0, h - .1, -4.4, .1], [-5.65 - 1.05 * wide, h - .2, -3.95, .1],
        [-6.4 - .7 * wide, h - .2, -2.95, .1], [-7.35 - .1 * wide, h - .2, -2.2, .1], [-9.2, h - .3, -2.3, .4], [-11.5, h - .4, -2.5, .8], [-18, h - .6, -4, 1])
    }
    // Over a bottom far below the plate, they are in the picture around the turn.
    const level = coastal(site) ? min(h, target) : h
    first = passing(code, level, target); up = max(3, level - 1.4)
  }
  if (opposite) way.reverse()
  const expect = passing(code, target) + climbing(code, target, up), between = expect - first
  // On a dive too short to cover the way between the two they come on
  // farther along. Past the saddle it is the first view that counts.
  const reach = easy * between, one = reef ? along(way, down) : max(along(way, down), along(way, back) - reach), two = reef ? min(along(way, back), one + reach) : along(way, back)
  // With time to spare they stop to watch the athlete go by.
  const pace = clamp((two - one) / between, .26, .46), spare = max(0, between + .5 - (two - one) / pace), run = max(0, first - (spare ? 2 : 1.5))
  const from = max(0, run - one / pace), [x, z] = point(way, two)
  return { stops: way, from, begin: max(0, one - pace * run), side: reef === opposite ? 1 : -1, code, meet: [x, z, up], expect, pause: [run - from, spare], ...coastal(site) && { bed } }
}
const leg = (way: Stop[], i: number) => hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2])
// Metres along a way to where it first crosses z, and the place so many
// metres along it.
function along(way: Stop[], z: number) {
  for (let i = 1, s = 0; i < way.length; s += leg(way, i++)) {
    const a = way[i - 1][2], b = way[i][2]
    if ((a - z) * (b - z) <= 0) return s + (z - a) / (b - a) * leg(way, i)
  }
  throw Error('No such place on the way')
}
function point(way: Stop[], s: number): [x: number, z: number] {
  let i = 1
  while (s > leg(way, i) && i < way.length - 1) s -= leg(way, i++)
  return [0, 2].map(axis => mix(way[i - 1][axis], way[i][axis], s / leg(way, i))) as [number, number]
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
  // Those who are waiting change their speed when they set off again.
  private bend = Infinity
  private later = 0
  private wait = 0
  private table: Float64Array
  // How deep the buddy swims at each step, where both follow the bottom.
  private below?: Float64Array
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
      if (away < near) { near = away; meet = i / this.n * this.length }
    }
    this.fallIn()
    if (tour.bed) this.follows(tour.bed)
    this.meet = meet
    this.pace = clamp((meet - (tour.begin ?? 0)) / max(3, tour.expect - tour.from - 1.5 - (tour.pause?.[1] ?? 0)), .19, .44)
    this.wait = tour.pause?.[1] ?? 0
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
  // Read the ground under each of the two, take the highest of it nearby and
  // even that out, so that neither hops over every stone.
  private follows(bed: Bed) {
    const a = this.table, n = this.n, step = this.length / n, reach = Math.round(1 / step)
    const level = (height: number, wide: number) => {
      const ground = Float64Array.from({ length: n + 1 }, (_, i) => {
        const j = i * 4, k = min(n - 1, i) * 4, dx = a[k + 4] - a[k], dz = a[k + 6] - a[k + 2], r = hypot(dx, dz) || 1, out = wide * a[j + 3]
        return bed(a[j] + dz / r * out, a[j + 2] - dx / r * out) - height
      })
      const over = ground.map((_, i) => min(...ground.subarray(max(0, i - (reach >> 1)), i + (reach >> 1) + 1)))
      // They start to climb well before a ledge, no steeper than this.
      const steep = .36 * step
      for (let i = 1; i <= n; i++) over[i] = min(over[i], over[i - 1] + steep)
      for (let i = n - 1; i >= 0; i--) over[i] = min(over[i], over[i + 1] + steep)
      return over.map((_, i) => {
        let sum = 0, all = 0
        for (let k = -reach; k <= reach; k++) { const w = reach + 1 - Math.abs(k); sum += w * over[clamp(i + k, 0, n)]; all += w }
        return -max(2.6, sum / all)
      })
    }
    const lead = level(cruise, 0)
    // Beside a drop the buddy stays within easy reach of the leader.
    this.below = level(lower, this.tour.side * 1.38).map((y, i) => max(y, lead[i] - .3))
    for (let i = 0; i <= n; i++) a[i * 4 + 1] = lead[i]
  }
  buddyLevel(s: number) {
    const u = s / this.length * this.n, i = min(this.n - 1, max(0, floor(u)))
    return this.below && mix(this.below[i], this.below[i + 1], clamp(u - i))
  }
  // The route runs on in a straight line past both ends.
  at(s: number, out: T.Vector3) {
    const u = s / this.length * this.n, i = min(this.n - 1, max(0, floor(u))), k = u - i, a = this.table, j = i * 4
    out.set(mix(a[j], a[j + 4], k), mix(a[j + 1], a[j + 5], clamp(k)), mix(a[j + 2], a[j + 6], k))
    return mix(a[j + 3], a[j + 7], clamp(k))
  }
  follow(turned: number, deepest: number) {
    const { from, code, meet: [, , depth], pause: [stop, wait] = [0, 0] } = this.tour
    this.bend = Infinity
    this.wait = wait
    if (!(turned > 0)) return
    const turn = Math.round(turned * 100) / 100, age = turn + climbing(code, max(depth, Math.round(deepest * 100) / 100), depth) - from
    this.bend = max(0, turn - from)
    // Those who are still to stop, or have, move on when it suits.
    if (wait && this.bend < stop + wait) {
      this.wait = max(0, this.bend - stop, age - 1.5 - stop - (this.meet - this.open(stop) - this.pace * 1.5) / this.pace)
      if (this.wait) this.bend = stop + this.wait
    }
    this.later = clamp(this.pace + (this.meet - this.open(age)) / max(2, age - this.bend - 2.5), .16, .46)
  }
  private open(age: number) {
    const { begin = 0, pause: [stop] = [0] } = this.tour
    return begin + this.pace * (gained(age, 3) - gained(age - stop, 3) + gained(age - stop - this.wait, 3))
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
    const over = this.raw(age) - (this.length - settle), stop = this.tour.pause?.[0] ?? 0
    const extra = age > this.bend ? (this.later / this.pace - 1) * ramp(0, 5, age - this.bend) : 0
    return clamp(ramp(0, 3, age) - ramp(0, 3, age - stop) + ramp(0, 3, age - stop - this.wait) + extra) * (over > 0 ? Math.exp(-over / settle) : 1)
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
    const behind = mix(course.tour.bed ? 2.3 : 2.42, 1.05, clamp((abreast - .35) / .6)) + .08 * sin(.27 * c + 1)
    course.at(s - behind, out)
    course.at(s - .9, v); course.at(s + .2, w)
    const dx = w.x - v.x, dz = w.z - v.z, r = hypot(dx, dz) || 1
    const wide = side * abreast * 1.38
    out.x += dz / r * wide; out.z -= dx / r * wide
    const own = course.buddyLevel(s - behind)
    if (own != null) out.y = own + .08 * sin(.19 * c + 2)
    else out.y -= mix(.20, .40, abreast) - .14 * sin(.19 * c + 2)
  }
  // Waiting, they look around within a metre or so, or less among plants.
  const stray = idle * mix(.3, 1, clamp(2 * abreast))
  out.x += stray * .16 * sin(.13 * c + who); out.z += stray * .34 * sin(.11 * c + 1.3 + who * .8)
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
  // About to stop, they already cover too little ground to tell the way by.
  const still = max(1 - going, course.tour.bed ? 1 - ramp(.1, .3, hypot(dx, dz)) : 0)
  if (still > .001) {
    course.at(course.travelled(age) - .8, v); course.at(course.travelled(age) + .8, w)
    dx = mix(dx, (w.x - v.x) * .5, still); dz = mix(dz, (w.z - v.z) * .5, still); dy *= 1 - still
  }
  const flat = hypot(dx, dz) || 1, yaw = atan2(dx, dz) + (1 - going) * .5 * sin(.09 * c + who * 2)
  let ax = dx, az = dz, ux = later.x - after.x, uz = later.z - after.z
  if (course.tour.bed) {
    // Lean into the bend that comes next on the route. When the athlete turns
    // early the pair changes its pace at once, but never its lean.
    const s = course.travelled(age)
    course.at(s - .4, v); course.at(s + .4, w); course.at(s + 1.4, later)
    ax = w.x - v.x; az = w.z - v.z; ux = later.x - w.x; uz = later.z - w.z
  }
  const veer = going * (ax * uz - az * ux) / ((hypot(ax, az) || 1) * max(.4, hypot(ux, uz)))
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
