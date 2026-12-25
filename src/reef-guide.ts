// What a snorkeller can find on an Egyptian reef. Leads from one animal to
// the next, and names each the first time it comes into view on a swim.
import { Vector3, type PerspectiveCamera } from 'three'
import type { Sight } from './reef-life.ts'

const { atan2, sin, cos, tan, hypot, max, abs, PI } = Math
type Swimmer = { x: number, z: number, gaze: number, age: number, sightings?: Map<string, number>
  // The one just named, one that has been in view since a moment ago, and
  // the one the lens has gone to look at.
  spotted?: Sight, glimpse?: { sight: Sight, since: number }, subject?: { sight: Sight } }
// An animal can be told apart once it takes up this share of the height of
// the picture, a little less on an upright phone, and is clear of the edges
// and of the words and buttons.
const LEGIBLE = 1/24, EDGE = .88
const covered = (x: number, y: number, tall: boolean) => tall ? y < -.47 : y < -.32 && abs(x) < .52
// Those that can be made out from right above, in the widest view a mask
// gives on a phone.
export const shallow = (sights: Sight[]) => sights.filter(s => s.length/(-2*s.home.y*tan(43*PI/180)) > LEGIBLE)

// Only the first sentence while there is a way on to show beside it, or once
// the lens is there. When a swimmer rests, it goes to look at a lionfish or a
// moray by itself.
const notes: Record<string, string[]> = {
  goldie: ['Startled, they hide in the coral.'],
  bluecheek: ['A pair that shares one coral.','Found only in and near the Red Sea.'],
  parrot: ['It scrapes algae off the rock.','Not every swim meets one.'],
  moray: ['It opens and closes its mouth to breathe.'],
  lionfish: ['Its spines are venomous.','Stop for a closer look.'],
}
// Animals that stay at home, the ones people come to Egypt for first. The
// shoal shows by itself on the way. Parrotfish come and go, so nobody is
// sent after them.
const tour = ['lionfish','moray','goldie','bluecheek']

const at = new Vector3(), line = new Vector3()
function inView({ pos, length, spread = 0, clear }: Sight, lens: PerspectiveCamera) {
  if (pos.y > 0 || lens.position.y > -.06) return false
  // Of a shoal, the part nearest to the middle of the picture counts.
  lens.getWorldDirection(line)
  line.multiplyScalar(max(.5,at.copy(pos).sub(lens.position).dot(line))).sub(at)
  at.copy(pos).add(line.clampLength(0,spread))
  const far = lens.position.distanceTo(at), tall = lens.aspect < .75
  return at.project(lens).z < 1 && abs(at.x) < EDGE && abs(at.y) < EDGE && !covered(at.x,at.y,tall) &&
    length/(2*far*tan(lens.fov*PI/360)) > (tall ? .8 : 1)*LEGIBLE &&
    (!clear || clear(lens.position))
}

// `lens` is the view with the mask in the water, or nothing above it.
export function reefGuide(away: Swimmer, all: Sight[], lens?: PerspectiveCamera | false) {
  const sights = shallow(all)
  if (!sights.length) return
  const seen = away.sightings ??= new Map(), kinds = new Set(sights.map(s => s.key))
  const bearing = (p: Vector3) => { const a = atan2(p.x-away.x,p.z-away.z)-away.gaze; return atan2(sin(a),cos(a)) }
  const across = (p: Vector3) => hypot(p.x-away.x,p.z-away.z), place = (s: Sight) => s.front ?? s.home
  // One find at a time, and each stays up long enough to read. Where two
  // show at once, the one that was looked for is named. It does not have to
  // wait as long for a smaller fish as the other way round.
  const [key,when = -9] = [...seen].at(-1) ?? [], shown = away.age-when, sought = (key?: string) => key === tour[0] || key === tour[1]
  if (lens && shown > 2) {
    const rank = (s: Sight) => tour.includes(s.key) ? tour.indexOf(s.key) : tour.length
    // The camera follows a few metres behind. Nobody turns round for what it
    // has just caught at the swimmer's back, unless it went there to look.
    const next = sights.filter(s => !seen.has(s.key) && (shown > 5 || sought(s.key) && !sought(key)) &&
      (abs(bearing(s.pos)) < 2 || away.subject?.sight === s) && inView(s,lens))
      .sort((a,b) => rank(a)-rank(b))[0]
    // A glimpse is not enough to tell what it was.
    if (next !== away.glimpse?.sight) away.glimpse = next && { sight: next, since: away.age }
    else if (next && away.age-away.glimpse!.since > .35) {
      seen.set(next.key,away.age)
      away.spotted = next
      return reefGuide(away,all)
    }
  }
  const nearest = (key?: string) => sights.filter(s => s.key === key).sort((a,b) => across(place(a))-across(place(b)))[0]
  const last = away.spotted, next = nearest(tour.find(k => kinds.has(k) && !seen.has(k)))
  // Time to look at a lionfish or a moray. The line about a smaller fish, or
  // one that has been passed, only stays until it has been read.
  const { subject } = away, small = !sought(key), stay = small && next || last && last !== subject?.sight && abs(bearing(last.pos)) > 2 ? 4 : 7
  // What has gone does not come back.
  if (shown >= stay) away.spotted = undefined
  const found = away.spotted
  // A shoal shows by itself, so the way on to the next animal stays up with
  // it. A lionfish or a moray has two seconds to itself. The two are often
  // neighbours, and a swimmer who keeps going would pass the other one.
  const onward = !found || next && (small || shown > 2 && sought(next.key)), goal = (onward ? next : found) ?? sights[0]
  // To the water in front of it first. From there towards the animal.
  const spot = across(place(goal)) > .9 ? place(goal) : goal.pos.y > 0 ? goal.home : goal.pos, metres = across(spot), turn = bearing(spot)
  const side = metres < .5 ? 'below you' : abs(turn) < .5 ? 'ahead' : abs(turn) > 2.5 ? 'behind you' : turn > 0 ? 'to your left' : 'to your right'
  // Nobody needs to be told where the animal under their nose is, or one
  // that they have passed.
  const plain = !onward && (small || metres < 1.5 || side === 'behind you' || subject?.sight === goal), far = metres < .9 ? '' : Math.round(metres)+' m '
  return { found: found && { name: found.name, note: onward || subject?.sight.key === key ? notes[key!][0] : notes[key!].join(' ') }, next: onward ? next?.name : undefined, metres, seen: [...kinds].filter(k => seen.has(k)).length, total: kinds.size,
    // The way to what is looked for or looked at, if words are of any use.
    way: plain ? '' : far+side }
}
