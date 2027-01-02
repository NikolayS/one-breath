// How the small fish of an Egyptian reef use it. Sea goldies hold their
// place in the current above a coral and bolt into it. A pair of bluecheek
// butterflyfish keeps to one table coral. Rusty parrotfish pass through and
// browse, so not every dive meets them. Every position follows from the
// time and from where the diver is, so a replay can be sought. All three are
// fish of the day. At dusk they go in one by one and at night they sleep.
import * as T from 'three'
import { group, randGen, V } from './ocean.ts'
import { clamp, mix, smooth } from './engine.ts'
import { corals, plateOf, plateTilt, type Colony, type Growth } from './coral-home.ts'
import { reefFish, setFish } from './reef-fish.ts'
import { rockAhead, room } from './reef-rock.ts'

const { sin, cos, PI, max, min, abs, atan2, floor, hypot, sqrt } = Math
const TAU = 2*PI, up = V(0,1,0)
// 0 by day, rather less than half at dusk and 1 after dark. A photo swim
// never gets as dark as a dive.
export const nightfall = (w) => {
  const dusk = w.sea.u.dusk?.value ?? 0
  return w.zone == null ? smooth((dusk-.35)/.45) : smooth((dusk-.24)/.28)
}
const hash = (x: number, y = 0) => { const s = sin(x*127.1+y*311.7+17.3)*43758.5453; return s-floor(s) }

export type Home = { x: number, z?: number, depth: number, goldies: [number, number], males: number, size: number, pair?: boolean, grazers?: boolean }
// The rock round the place that was asked for, and open water in front of
// it. `stone` leaves out the soft plates that nothing can grow on. Nothing
// comes nearer to the line than `rail`, measured along `out`.
export type Ground = { at: T.Vector3, out: T.Vector3, side: T.Vector3, rock: number[], stone: number[], rail: number, taken: { pos: T.Vector3, reach: number }[],
  // How far out the rock stands further along the reef, for fish that
  // come and go.
  beside?: (along: number, rise: number) => number }
// An animal to look out for: where it lives, where it is just now and how
// much of it there is to see, `spread` round it if it is a shoal. One that keeps close to the rock also has some
// open water in front, and knows from which sides the rock hides it and how
// far the rock is from a place near by, and where.
export type Sight = { key: string, name: string, home: T.Vector3, pos: T.Vector3, length: number, spread?: number, front?: T.Vector3, clear?: (eye: T.Vector3) => boolean, room?: (at: T.Vector3, near?: T.Vector3) => number }

type Cover = { at: T.Vector3, size: number, kind: Growth }
type Basslet = { station: T.Vector3, hole: T.Vector3, length: number, own: number, slot: number, reach: number, roam: number, bold: number, male: boolean, home: number, phase: number }
// A pause at the coral, or the way to the next one.
type Leg = { from: number, time: number, travelled: number, length: number, curve?: T.CatmullRomCurve3, stop?: Stop }
type Stop = { at: T.Vector3, ahead: T.Vector3, hold: number, bites: number }

const a = V(), b = V(), c = V(), away = V(), ahead = V()

// Where a ray meets the rock, and the way that face looks.
function footing(rock: number[], from: T.Vector3, along: T.Vector3) {
  const normal = V(), d = rockAhead(rock,from,along,normal)
  return d < Infinity ? { at: from.clone().addScaledVector(along,d), normal, d } : null
}
// The same where bare stone is the first thing in the way.
function hold(g: Ground, from: T.Vector3, along: T.Vector3) {
  const hit = footing(g.stone,from,along)
  return hit && rockAhead(g.rock,from,along) > hit.d-.001 ? hit : null
}
// The part of the rock a coral can hold on to: in daylight from above, with
// open water in front, near the place that was asked for.
function ledges(g: Ground, size: number) {
  const down = g.out.clone().multiplyScalar(-.72).addScaledVector(up,-.69).normalize(), from = V()
  const views = [g.out,up,g.out.clone().add(up).normalize(),g.side,g.side.clone().negate()]
  const found: { at: T.Vector3, normal: T.Vector3, price: number }[] = []
  for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) {
    from.copy(g.at).addScaledVector(g.side,.24*i).addScaledVector(up,.24*j).addScaledVector(down,-2.4)
    const hit = hold(g,from,down)
    if (!hit || hit.normal.y < .05) continue
    a.copy(hit.at).sub(g.at)
    let price = .20*abs(a.dot(g.side))+.55*abs(a.y)+.42*abs(a.dot(g.out))+1.3*max(0,.62-hit.normal.y)+max(0,.18-hit.normal.dot(g.out))+3*max(0,hit.at.dot(g.out)+.7*size-g.rail)+4*max(0,hit.at.y+1.25)
    for (const o of g.taken) price += 2.4*max(0,o.reach+.8*size-o.pos.distanceTo(hit.at))
    if (price > 3.2) continue
    c.copy(hit.at).addScaledVector(hit.normal,.12)
    // Under the open sky, or at least not beneath an overhang.
    price += .45*max(0,min(3,-hit.at.y)-rockAhead(g.rock,c,up))
    for (const d of views) price += .7*max(0,size+.3-rockAhead(g.rock,c,d))
    found.push({ at: hit.at, normal: hit.normal, price })
  }
  // The best few that are not one and the same.
  const kept: typeof found = []
  for (const o of found.sort((x,y) => x.price-y.price)) if (kept.length < 12 && kept.every(k => k.at.distanceTo(o.at) > .5)) kept.push(o)
  return kept
}
// Corals round one footing, each on the rock below it. The largest go first
// and the others fill the gaps.
function plant(g: Ground, home: Home, n: number, low: boolean) {
  const full = !low && home.pair ? 8 : home.pair ? 6 : 5, table = home.pair ? 1.8 : 0
  let best: ReturnType<typeof thicket> | null = null, score = -Infinity
  // Cheapest first, until none of the rest can do better.
  for (const ledge of ledges(g,home.size)) {
    if (score >= 2+table-ledge.price) break
    const grown = thicket(g,home,n,low,ledge), value = min(1,grown.list.length/(.7*full))*2+(grown.list[0]?.kind === 'table' ? table : 0)-ledge.price
    if (grown.list.length && value > score) { score = value; best = grown }
  }
  return best
}
function thicket(g: Ground, home: Home, n: number, low: boolean, { at, normal }: { at: T.Vector3, normal: T.Vector3 }) {
  const rng = randGen(311+97*n), list: Colony[] = [], lean = normal.clone().lerp(up,.55).normalize(), s = home.size
  const across = V().crossVectors(lean,g.out).normalize(), front = V().crossVectors(across,lean).normalize(), under = lean.clone().negate(), from = V()
  const spots = Array.from({ length: 64 },(_,i) => [1.25*s*sqrt((i+.3)/64)*cos(i*2.39996),.80*s*sqrt((i+.3)/64)*sin(i*2.39996)])
  // Only the home that divers come close to is worth the full detail.
  const fine = !low && !!home.pair, wanted: [Growth, number, number][] = [...(home.pair ? [['table',.50,.3] as [Growth, number, number]] : []),
    ['fan',.42,.5],['bush',.25,.12],['bush',.20,.72],['fan',.36,.3],['bush',.22,.40],...(fine ? [['bush',.17,.05],['fan',.31,.6]] as [Growth, number, number][] : [])]
  for (const [kind,size,tone] of wanted) for (const [x,y] of spots) {
    // The table stands to one side, so the thicket shows from above.
    if (kind === 'table' ? abs(x) < .42*s : rng() < .3) continue
    const foot = hold(g,from.copy(at).addScaledVector(across,x).addScaledVector(front,y).addScaledVector(lean,.8),under), reach = size*s
    if (!foot || foot.d > 1.7 || foot.normal.y < (kind === 'table' ? .02 : .05) || foot.at.dot(g.out)+.9*reach > g.rail || foot.at.y+reach > -.6) continue
    if (list.some(o => o.at.distanceTo(foot.at) < (kind === 'table' || o.kind === 'table' ? .98 : .74)*(o.size+reach))) continue
    if (g.taken.some(o => o.pos.distanceTo(foot.at) < o.reach+.7*reach)) continue
    const grow = foot.normal.clone().multiplyScalar(.5).addScaledVector(up,.62).addScaledVector(g.out,.22).normalize()
    foot.at.addScaledVector(foot.normal,-.012)
    // A table stands on a stalk just tall enough to clear the rock all round.
    const lift = kind === 'table' ? [.32,.44,.58].find(lift => free(g,{ at: foot.at, up: grow, out: g.out, size: reach, lift })) : 0
    if (lift == null) continue
    list.push({ kind, at: foot.at, up: grow, out: g.out, size: reach, tone, seed: list.length+13*n, fine, lift })
    break
  }
  return { at, normal, list }
}
// Whether open water surrounds the plate of a table. The crest has teeth so
// narrow that rays slip between them, so spheres cover the whole dish.
function free(g: Ground, table: Parameters<typeof plateOf>[0]) {
  const hub = plateOf(table), slope = plateTilt(table.out), x = V().crossVectors(slope,table.out).normalize(), z = V().crossVectors(x,slope), r = .23*table.size
  if (hub.y+.2*table.size > -.75) return false
  for (const [ring,n] of [[.95,18],[.64,11],[.32,6],[0,1]]) for (let k = 0; k < n; k++) {
    const angle = TAU*k/n
    c.copy(hub).addScaledVector(x,ring*table.size*cos(angle)).addScaledVector(z,ring*table.size*sin(angle)).addScaledVector(slope,.13*ring*ring*table.size)
    if (room(g.rock,c,r) < r) return false
  }
  return true
}
const coverOf = (o: Colony): Cover => ({ kind: o.kind, size: o.size, at: o.kind === 'table' ?
  plateOf(o).addScaledVector(up,-.20*o.size).addScaledVector(o.out,.18*o.size) : o.at.clone().addScaledVector(o.up,.55*o.size) })

// Bends a course until nothing on it comes within `keep` of the rock. No
// answer where that takes more than a few corrections. With a `twin` there
// is room beside it for the second fish of a pair.
function swept(g: Ground, course: T.Vector3[], keep: number, twin = false) {
  const p = V(), near = V(), start = course[0], end = course[course.length-1]
  for (let k = 0; k < 14; k++) {
    const curve = new T.CatmullRomCurve3(course,false,'centripetal'), last = course.length-1, n = 7*last
    let worst = 0, bad = 0
    for (let i = 1; i < n; i++) {
      curve.getPoint(i/n,p)
      // It may come in close at either end, where the fish feeds.
      const need = min(keep,.05+.5*min(p.distanceTo(start),p.distanceTo(end))), short = max(need-room(g.rock,p,need),twin ? .11-room(g.rock,mate(g,b.copy(p),1),.11) : 0)
      if (short > worst) { worst = short; bad = i }
    }
    if (!bad) return course
    const free = curve.getPoint(bad/n), at = floor(bad/n*last)
    for (let m = 0; m < 16; m++) {
      const own = room(g.rock,free,keep+.07,near) < keep+.07
      if (own) p.copy(free).sub(near)
      else if (twin && room(g.rock,mate(g,b.copy(free),1),.14,near) < .14) p.copy(b).sub(near)
      else break
      free.addScaledVector(p.normalize(),.03)
      if (free.dot(g.out) < g.rail-.06) free.addScaledVector(g.out,.06)
      free.y = min(-.9,free.y)
    }
    // It takes the place of a point that is almost there.
    const inner = course.slice(1,-1), rest = inner.filter(o => o.distanceTo(free) > .16)
    rest.splice(rest.length === inner.length ? at : rest.findIndex(o => inner.indexOf(o) >= at) < 0 ? rest.length : rest.findIndex(o => inner.indexOf(o) >= at),0,free)
    course = [start,...rest,end]
  }
}
// The way from one place to the next, bowed out into open water.
function around(g: Ground, from: T.Vector3, to: T.Vector3, bow: number, keep: number, twin = false) {
  const n = from.distanceTo(to) > 1.1 ? 2 : 1
  return swept(g,[from,...Array.from({ length: n },(_,i) => {
    const s = (i+1)/(n+1)
    return from.clone().lerp(to,s).addScaledVector(g.out,bow*4*s*(1-s)).addScaledVector(up,.06)
  }),to],keep,twin)?.slice(1,-1)
}
// Only the stops that a fish can reach one after the other. A round trip
// has to lead back to the first of them.
function linked(stops: Stop[], way: (from: Stop, to: Stop) => T.Vector3[] | undefined, closed: boolean) {
  const kept: Stop[] = []
  for (const stop of stops) if (!kept.length || way(kept[kept.length-1],stop)) kept.push(stop)
  while (closed && kept.length > 1 && !way(kept[kept.length-1],kept[0])) kept.pop()
  return kept
}
// A step towards a value at `rate` a second, or all of it after a jump in time.
const ease = (from: number, to: number, rate: number, dt: number) => dt ? from+(to-from)*min(1,dt*rate) : to
// Turns a fish towards the way it wants to go, no faster than it could, and
// returns how fast it is turning. A jump in time leaves it facing that way.
function steer(yaw: Float32Array, i: number, to: T.Vector3, limit: number, dt: number) {
  const want = atan2(-to.z,to.x), off = atan2(sin(want-yaw[i]),cos(want-yaw[i])), turn = dt ? clamp(off,-limit*dt,limit*dt) : off, flat = hypot(to.x,to.z)
  yaw[i] = dt ? yaw[i]+turn : want
  to.x = flat*cos(yaw[i])
  to.z = -flat*sin(yaw[i])
  return dt ? turn/dt : 0
}

// The round of a fish between its stops. Cumulative distance drives the
// beat of its fins, so they never slip against the water.
function round(stops: Stop[], speed: number, way: (from: Stop, to: Stop) => T.Vector3[] | undefined, lead?: T.Vector3[], leave?: T.Vector3[], pause = 0) {
  const legs: Leg[] = []
  let from = 0, travelled = 0
  const go = (points: T.Vector3[]) => {
    const curve = new T.CatmullRomCurve3(points,false,'centripetal')
    curve.arcLengthDivisions = 40+20*points.length
    const length = curve.getLength(), time = max(1.5,1.35*length/speed)
    legs.push({ from, time, travelled, length, curve })
    from += time
    travelled += length
  }
  if (lead) go([...lead,stops[0].at])
  stops.forEach((stop,i) => {
    legs.push({ from, time: stop.hold, travelled, length: 0, stop })
    from += stop.hold
    const next = i < stops.length-1 ? stops[i+1] : leave ? null : stops[0]
    if (next) go([stop.at,...way(stop,next)!,next.at])
    else go([stop.at,...leave!])
  })
  return { legs, period: from+pause, travelled }
}
type Round = ReturnType<typeof round>
// Fills `p` and returns the distance swum, or -1 while the fish is away.
function follow(r: Round, t: number, p: T.Vector3, state: { stop?: Stop, u: number }) {
  const lap = floor(t/r.period), s = t-lap*r.period
  let i = r.legs.length-1
  while (i && r.legs[i].from > s) i--
  const leg = r.legs[i], u = (s-leg.from)/leg.time
  state.stop = leg.stop
  state.u = u
  if (u > 1) return -1
  if (leg.stop) p.copy(leg.stop.at)
  else leg.curve!.getPointAt(clamp(smooth(u)),p)
  return lap*r.travelled+leg.travelled+leg.length*smooth(u)
}

export function reefLife(w, homes: { home: Home, ground: Ground }[]) {
  const reef = group(w.scene), { low } = w, zone = w.zone ?? -1
  reef.name = 'Red Sea reef fish'
  const colonies: Colony[] = [], basslets: Basslet[] = [], sights: Sight[] = [], refuges: { pos: T.Vector3, clearance: number, velocity: T.Vector3 }[] = []
  const planted = homes.map(({ home, ground },n) => ({ home, ground, n, bed: plant(ground,home,n,low) })).filter(o => o.bed)
  if (!planted.length) return
  const middle = V()
  for (const { bed } of planted) {
    colonies.push(...bed!.list)
    middle.addScaledVector(bed!.at,1/planted.length)
  }
  const growth = corals(w,colonies)
  // Drawn once behind the opening frame, like the other residents.
  growth.frustumCulled = false
  growth.onAfterRender = () => { growth.frustumCulled = true }
  reef.add(growth)

  for (const { home, ground, n, bed } of planted) {
    const { rock, out, side, rail } = ground, rng = randGen(4021+977*n+31*w.dive.site.id)
    const covers = bed!.list.map(coverOf), top = bed!.at.clone().addScaledVector(bed!.normal,.30).addScaledVector(out,.22).addScaledVector(up,.38)
    const count = home.goldies[+low], s = home.size
    refuges.push({ pos: bed!.at.clone().addScaledVector(out,.3).addScaledVector(up,.25), clearance: .85*s+.35, velocity: V() })
    for (let i = 0; i < count; i++) {
      const male = i < home.males, p = V(), station = V(), reach = .07+.13*rng()
      let hole = covers[floor(rng()*covers.length)], wide = 0, ok = false
      for (let k = 0; k < 24 && !ok; k++) {
        // Thickest just above the coral and up-current of it.
        const r = (.35+.65*sqrt(rng()))*(1-.03*k), angle = TAU*rng()
        p.copy(top).addScaledVector(side,1.10*s*r*cos(angle)+.14*s).addScaledVector(up,(.62*s*r*sin(angle)+(male ? .22 : .06))).addScaledVector(out,s*(home.pair ? .52*(rng()-.32) : 1.25*(rng()-.15)))
        if (p.dot(out) > rail) p.addScaledVector(out,rail-p.dot(out))
        p.y = min(p.y,-.62-.2*rng())
        const near = covers.slice().sort((x,y) => x.at.distanceTo(p)-y.at.distanceTo(p)), cover = near[floor(rng()*min(2,near.length))]
        // None ventures further out than a short dash.
        p.lerp(near[0].at,max(0,1-1.2/near[0].at.distanceTo(p)))
        a.copy(cover.at).sub(p)
        // Room to swim, and a straight run for cover.
        const far = a.length(), clear = room(rock,p,.40), open = rockAhead(rock,p,a.divideScalar(far)) > far-.05
        ok = open && clear > .16
        if (!ok && (clear < wide || !open)) continue
        station.copy(p)
        hole = cover
        wide = clear
      }
      // The shoal does without a fish that has no water to swim in.
      if (wide < .11) continue
      const f = rng(), length = male ? mix(.090,.113,f) : mix(.056,.077,f)
      // A place of its own among the branches, clear of the stone.
      const lair = V(), spread = [.5*(rng()-.5),.3*(rng()-.5),.25*rng()]
      let snug = -1
      // Its own coral first, then any other that it can reach.
      for (const { at, size } of [hole,...covers]) for (const k of snug < .05 ? [1,.6,.25,0,-.5] : []) {
        b.copy(at).addScaledVector(side,spread[0]*size*k).addScaledVector(up,spread[1]*size*k+.02).addScaledVector(out,spread[2]*size*abs(k))
        a.copy(b).sub(station)
        // Nor may the dash itself brush past a corner.
        const far = a.length(), gap = rockAhead(rock,station,c.copy(a).divideScalar(far)) < far+.03 ? -1 :
          min(room(rock,b,.12),...[.25,.45,.65,.85].map(s => room(rock,c.copy(station).addScaledVector(a,s),.12)))
        if (gap > snug) { snug = gap; lair.copy(b) }
        if (gap > .075) break
      }
      // Nowhere to hide within a straight dash: this one stays out.
      if (snug < .05) lair.copy(station)
      basslets.push({ station, hole: lair, length, own: rng(), slot: 2.3+2.2*rng(), reach, roam: clamp((wide-.07)/(reach+(male ? .30 : .11))), bold: 1.02+.62*rng(), male, home: n, phase: rng() })
    }
    sights.push({ key: 'goldie', name: 'Sea goldies', home: top, pos: top, length: .45, spread: .75*s })
  }
  // Males first, because the shader tells them apart by their number.
  basslets.sort((x,y) => +y.male-+x.male)
  const males = basslets.filter(o => o.male).length
  const shoal = reefFish(w,'goldie',basslets.length,males)
  reef.add(shoal)
  const night = () => nightfall(w)
  const act = [goldies(basslets,shoal,planted.map(o => ({ side: o.ground.side, n: o.n })),night)]

  for (const { home, ground, n, bed } of planted) {
    if (home.pair) {
      const stay = bluecheeks(ground,pairStops(ground,bed!.list,home.size),n+w.dive.site.id,.165)
      if (stay) {
        const pair = reefFish(w,'bluecheek',2), { pos } = stay, step = stay.swim(pair,night)
        reef.add(pair)
        act.push(step)
        sights.push({ key: 'bluecheek', name: 'Bluecheek butterflyfish', home: bed!.at, pos, length: .22 })
      }
    }
    if (home.grazers) {
      const troop = parrots(w,ground,bed!.at,low ? 2 : 3,n+w.dive.site.id+7*(zone+1)+3*(w.dive.target ?? 0),night)
      if (troop) {
        reef.add(troop.school)
        act.push(troop.step)
        sights.push({ key: 'parrot', name: 'Rusty parrotfish', home: bed!.at, pos: troop.pos, length: .285 })
      }
    }
  }
  const range = (w.sea.visibility ?? w.dive.site.vis)+4, shows = sights.map(s => s.length)
  let was = -1
  const step = (t: number, diver: T.Vector3) => {
    const slept = !reef.visible, dt = t-was, asleep = night() > .7
    // After dark nobody is sent to look for fish that have gone in.
    sights.forEach((s,i) => { s.length = asleep ? 0 : shows[i] })
    reef.visible = middle.distanceTo(diver) < range
    was = t
    // While the game is paused they stay as they are.
    if (reef.visible && (dt || slept)) for (const move of act) move(t,diver,dt > 0 && dt < .25 && !slept ? dt : 0)
  }
  step(0,away.copy(middle).setY(middle.y+9))
  was = -1
  return { step, refuges, sights, colonies, growth }
}

// Plankton pickers. Each holds a place in the current, facing into it, and
// lunges for a morsel every few seconds before it falls back. A wave of
// alarm now and then sends the whole cloud into the coral.
function goldies(list: Basslet[], shoal: T.InstancedMesh, homes: { side: T.Vector3, n: number }[], night: () => number) {
  const alarm = new Float32Array(list.length), yaw = new Float32Array(list.length), bend = new Float32Array(list.length)
  const m = shoal.instanceMatrix.array as Float32Array, now = V(), later = V(), h = 1/30
  const sides = new Map(homes.map(o => [o.n,o.side]))
  const forage = (o: Basslet, side: T.Vector3, t: number, p: T.Vector3) => {
    const f = t/o.slot+o.phase, k = floor(f), u = f-k, angle = TAU*hash(k,o.own), reach = o.roam*o.reach*(.45+.55*hash(k+.5,o.own))
    const far = reach*smooth(u/.15)*(1-smooth((u-.20)/.74))
    p.copy(o.station).addScaledVector(side,far*cos(angle)+.060*o.roam*sin(.31*t+TAU*o.own))
    p.y += .75*far*sin(angle)+.045*o.roam*sin(.43*t+9*o.own)
    p.x += side.z*.6*far*sin(2.7*angle)
    p.z -= side.x*.6*far*sin(2.7*angle)
    if (o.male) {
      // A courting male swings through a run of tight U turns.
      const g = t/14.5+o.phase, v = (g-floor(g))*14.5, show = o.roam*smooth(v/.4)*(1-smooth((v-2.9)/.6)), beat = TAU*.62*v
      p.addScaledVector(side,.19*show*sin(beat))
      p.y -= .115*show*(1-cos(2*beat))*.5
    }
  }
  return (t: number, diver: T.Vector3, dt: number) => {
    // The current swings slowly and sometimes turns right round.
    const flow = clamp(3*sin(t/61+1.1),-1,1), strength = .55+.45*abs(flow), late = night()
    for (const [i,o] of list.entries()) {
      const side = sides.get(o.home)!
      forage(o,side,t,now)
      forage(o,side,t+h,later)
      // The wave of alarm crosses the cloud from one end.
      const spell = 47+9*o.home, f = t/spell+.37+.21*o.home, since = (f-floor(f))*spell-.35*(1+o.station.dot(side)-o.hole.dot(side))-.25*o.own
      const scare = floor(f) < 1 ? 0 : (.62+.38*o.own)*smooth(since/.32)*(1-smooth((since-.8-1.6*o.own)/(2.2+2*o.phase)))
      const crowd = smooth((o.bold-a.copy(o.station).sub(diver).length())/.55)
      // Each has its own bedtime. Once in, it stays among the branches.
      const asleep = smooth((late-.72*o.phase)/.28), hide = max(scare,crowd,asleep)
      const before = alarm[i], due = hide-before
      a.copy(o.hole).sub(now)
      // Quick to hide, at twenty lengths a second and no more, and slow to
      // come out again.
      alarm[i] = dt ? before+min(due*min(1,dt*(due > 0 ? 9 : .8)),1.4*dt/max(.05,a.length())) : hide
      const k = alarm[i], rate = dt ? (k-before)/dt : 0
      const v = later.sub(now).multiplyScalar((1-k)/h).addScaledVector(a,rate)
      now.addScaledVector(a,k)
      // Everything loose on the reef rides the same surge.
      const sway = o.roam*(1-.75*k)*(o.station.y > -20 ? 1 : .3)
      now.addScaledVector(side,.050*sway*sin(1.43*t+.89*now.z+.65*now.x))
      now.y += .012*sway*cos(1.43*t+.89*now.z+.65*now.x)
      // Heads up-current, with a little disorder and more of it in hiding.
      const stray = (.30+.9*k)*(1-.85*asleep)*sin(.37*t+TAU*o.own)+(o.own-.5)*(.45+1.6*k)
      const c0 = cos(stray), s0 = sin(stray), pull = .19*strength*(flow < 0 ? -1 : 1)*max(.35,abs(flow))
      ahead.set(side.x*c0-side.z*s0,.10*sin(.5*t+7*o.own),side.z*c0+side.x*s0).multiplyScalar(pull).add(v)
      const speed = ahead.length()
      ahead.divideScalar(speed || 1)
      ahead.y = clamp(ahead.y,-.80,.80)
      ahead.normalize()
      // Half a turn takes them a fifth of a second.
      const swing = steer(yaw,i,ahead,15,dt)
      bend[i] = ease(bend[i],clamp(.085*swing,-.75,.75),12,dt)
      const u = t/o.slot+o.phase, part = u-floor(u), effort = clamp(.20+1.15*speed*(1-.4*k))
      setFish(m,i,now,ahead,-.45*bend[i],o.length,(TAU*((1.7+.6*o.own)*t+2*smooth(part/.5)))%TAU,effort,bend[i])
    }
    shoal.instanceMatrix.needsUpdate = true
  }
}

// The second fish keeps to one side of the first.
const mate = (g: Ground, p: T.Vector3, k: number) => p.addScaledVector(g.side,.19*k).addScaledVector(g.out,.10*k).addScaledVector(up,.055*k)
// Where the pair rests and feeds: under the rim of the table, then at the
// tips of the corals round it.
function pairStops(g: Ground, list: Colony[], size: number) {
  const found: Stop[] = [], length = .165, table = list.find(o => o.kind === 'table')
  const add = (at: T.Vector3, look: T.Vector3, hold: number, bites: number) => {
    at.y = min(at.y,-1.3)
    // Room to sway and to nip, for the second fish too.
    for (let k = 0; k < 4; k++) {
      if (at.dot(g.out) > g.rail) return false
      if (room(g.rock,at,.2) > .10 && room(g.rock,mate(g,b.copy(at),1),.2) > .13) return !!found.push({ at, ahead: look.normalize(), hold, bites })
      at.addScaledVector(g.out,.05).addScaledVector(up,.02)
    }
    return false
  }
  if (table) {
    const hub = plateOf(table)
    add(hub.clone().addScaledVector(g.out,.50*table.size).addScaledVector(up,-.19*size-.03),g.side.clone().addScaledVector(g.out,-.15),13,0)
    add(hub.clone().addScaledVector(g.out,.62*table.size).addScaledVector(g.side,.30*table.size).addScaledVector(up,.17),
      g.side.clone().multiplyScalar(-.55).addScaledVector(g.out,-.5).addScaledVector(up,-.72),6.5,4)
  }
  for (const [i,o] of list.filter(o => o.kind !== 'table').slice(0,5).entries()) for (const turn of i%2 ? [1,-1] : [-1,1]) {
    const look = g.out.clone().multiplyScalar(-.62).addScaledVector(g.side,.62*turn).addScaledVector(up,-.42).normalize()
    const mouth = o.at.clone().addScaledVector(o.up,.80*o.size).addScaledVector(g.out,(o.kind === 'fan' ? .12 : .52)*o.size)
    if (add(mouth.addScaledVector(look,-.5*length-.02),look,7+2*(i%3),5)) break
  }
  // They live where most of the others are a straight dash away, if possible
  // under the table.
  let best: Stop[] = [], score = 0
  for (const [i,home] of found.entries()) {
    const near = found.filter(o => o !== home && rockAhead(g.rock,o.at,a.copy(home.at).sub(o.at).normalize()) > o.at.distanceTo(home.at)-.05)
    const value = near.length ? near.length+(i ? 0 : 1.5) : 0
    if (value > score) { score = value; best = [home,...near] }
  }
  return best
}
function bluecheeks(g: Ground, found: Stop[], seed: number, length: number) {
  const way = (from: Stop, to: Stop) => around(g,from.at,to.at,.14+.14*from.at.distanceTo(to.at),.15,true), stops = linked(found,way,true)
  if (stops.length < 2) return
  const r = round(stops,.27,way), now = V(), later = V(), pos = stops[0].at.clone(), h = 1/30
  const yaw = new Float32Array(2), bend = [0,0], shy = [0,0], state = { stop: undefined as Stop | undefined, u: 0 }, shelter = stops[0].at
  const start = r.period*hash(seed,3.1)
  // The second fish is a second behind.
  const path = (t: number, who: number, p: T.Vector3) => {
    const s = t+start-1.25*who, far = follow(r,s,p,state), k = .7*s+2.1*who
    mate(g,p,who).addScaledVector(g.side,.030*sin(.37*k)).addScaledVector(g.out,.022*sin(.53*k+1))
    p.y += .022*sin(.71*k)
    if (state.stop?.bites) {
      // Quick nips at the polyps, with a look round in between.
      const f = s*.62+.4*who, u = f-floor(f), nip = smooth(u/.10)*(1-smooth((u-.12)/.16))*smooth(state.u/.12)*(1-smooth((state.u-.88)/.12))
      p.addScaledVector(state.stop.ahead,.034*nip)
    }
    return far
  }
  const swim = (pair: T.InstancedMesh, night: () => number) => (t: number, diver: T.Vector3, dt: number) => {
    const m = pair.instanceMatrix.array as Float32Array, late = smooth((night()-.5)/.4)
    for (const who of [0,1]) {
      const far = path(t,who,now), { stop, u } = state, still = stop ? smooth(u/.10)*(1-smooth((u-.90)/.10)) : 0, rest = stop?.ahead
      path(t+h,who,later)
      // Crowded, they slip under the table and wait there. They also spend
      // the night in its shelter.
      const target = max(.9*smooth((1.35+.15*who-a.copy(now).sub(diver).length())/.6),late), before = shy[who]
      shy[who] = ease(before,target,target > before ? 3.4 : .45,dt)
      a.copy(shelter).addScaledVector(g.side,who ? .15 : -.05).sub(now)
      const v = later.sub(now).multiplyScalar((1-shy[who])/h).addScaledVector(a,dt ? (shy[who]-before)/dt : 0), speed = v.length()
      now.addScaledVector(a,shy[who])
      const sway = 1.43*t+.89*now.z+.65*now.x
      now.addScaledVector(g.side,.024*sin(sway))
      // The follower takes the outside lane before drawing level.
      // Normalizing the separation at a crossing could flip the entire
      // offset from one side of the leader to the other in a single frame.
      if (who) {
        b.copy(now).sub(pos)
        const out = b.dot(g.out), across = b.addScaledVector(g.out,-out).length()
        const side = max(0,.16-out)*(1-smooth((across-.10)/.25))
        now.addScaledVector(g.out,side)
      }
      const look = .32*sin(.29*t+who*1.9)+.14*sin(.83*t+who)
      ahead.copy(g.side)
      if (rest) ahead.lerp(rest,still*(1-shy[who]))
      ahead.applyAxisAngle(up,look).multiplyScalar(.055).add(v)
      ahead.y *= .85
      ahead.normalize()
      const swing = steer(yaw,who,ahead,3.4,dt)
      bend[who] = ease(bend[who],clamp(.16*swing,-.6,.6),7,dt)
      setFish(m,who,now,ahead,-.35*bend[who]+.05*sin(.6*t+who),length*(who ? .93 : 1),(TAU*(.85*t+max(0,far)/.13))%TAU,clamp(.10+1.5*speed),bend[who])
      if (!who) pos.copy(now)
    }
    pair.instanceMatrix.needsUpdate = true
  }
  return { swim, pos }
}

// A male and his harem cross the reef from one patch of turf to the next.
// They row with their pectorals and scrape the rock with a jerk of the head.
function parrots(w, g: Ground, home: T.Vector3, count: number, seed: number, night: () => number) {
  const into = g.out.clone().negate(), down = into.clone().multiplyScalar(.80).addScaledVector(up,-.60).normalize(), from = V()
  const rounds: { r: Round, start: number, length: number }[] = [], here = hash(seed,5.7)
  const travels = !!g.beside
  // Without a way in along the reef, about half of all dives have none.
  if (!travels && here > .5) return
  const course = hash(seed,2.3) < .5 ? 1 : -1
  for (let who = 0; who < count; who++) {
    const length = rounds.length ? .215-.02*rounds.length : .285, found: Stop[] = []
    for (let i = 0; i < 6; i++) {
      const x = course*(i-2.5)*.82+.30*who-.2
      for (const y of [-.1,-.5,-.9,.3,-1.4,.7]) {
        from.copy(home).addScaledVector(g.out,2.2).addScaledVector(g.side,x).addScaledVector(up,1.65+y+.35*(hash(seed+i,who)-.5))
        const hit = hold(g,from,down)
        if (!hit || hit.normal.y < -.1 || hit.normal.dot(g.out) < .05) continue
        const look = hit.normal.clone().multiplyScalar(-.60).addScaledVector(g.side,.62*course*(i%3 === 1 ? -1 : 1)).addScaledVector(up,-.12).normalize()
        const at = hit.at.clone().addScaledVector(look,-.5*length-.012)
        if (at.dot(g.out) > g.rail || home.distanceTo(hit.at) < .5) continue
        // Room for the body, also where it draws back between two bites.
        if (room(g.rock,at,.3) < .075 || room(g.rock,a.copy(at).addScaledVector(look,-.20*length),.3) < .085 || room(g.rock,a.copy(at).addScaledVector(look,-.68*length),.3) < .045) continue
        found.push({ at, ahead: look, hold: 3.6+3.2*hash(i,seed+who), bites: 3 })
        break
      }
    }
    const way = (p: Stop, q: Stop) => around(g,p.at,q.at,.16+.10*p.at.distanceTo(q.at),.13), stops = linked(found,way,!travels)
    if (stops.length < 3) continue
    let lead: T.Vector3[] | undefined, leave: T.Vector3[] | undefined
    if (g.beside) {
      const run = (way: number) => [12.5,10.5,8.5,6.7,5,3.6].map(d => home.clone().addScaledVector(g.side,way*d+.4*who).addScaledVector(up,.35+.2*who)
        .addScaledVector(g.out,min(g.rail,g.beside!(way*d,.45)+.65+.2*who)-home.dot(g.out)))
      lead = swept(g,[...run(-course),stops[0].at],.13)?.slice(0,-1)
      leave = swept(g,[stops[stops.length-1].at,...run(course).reverse()],.13)?.slice(1)
      if (!lead || !leave) continue
    }
    const r = round(stops,.52,way,lead,leave,travels ? 46+40*hash(seed,8.8) : 0)
    rounds.push({ r, start: 0, length })
  }
  if (!rounds.length) return
  // One clock for all of them, so that the troop stays together.
  const period = max(...rounds.map(o => o.r.period))
  rounds.forEach((o,who) => { o.r.period = period; o.start = here*period-1.7*who })
  const school = reefFish(w,'parrot',rounds.length), m = school.instanceMatrix.array as Float32Array
  const now = V(), later = V(), pos = V(0,99,0), state = { stop: undefined as Stop | undefined, u: 0 }, h = 1/30
  // `rush` is how many seconds a disturbed fish is ahead of its round.
  const yaw = new Float32Array(rounds.length), bend = rounds.map(() => 0), shy = rounds.map(() => 0), rush = rounds.map(() => 0)
  const path = (t: number, who: number, p: T.Vector3) => {
    const { r, start, length } = rounds[who], far = follow(r,t+start,p,state)
    if (state.stop) {
      const f = state.u*(state.stop.bites+.6), u = f-floor(f), bite = f > state.stop.bites ? 0 : smooth(u/.12)*(1-smooth((u-.16)/.22))
      const back = smooth(state.u/.08)*(1-smooth((state.u-.92)/.08))
      p.addScaledVector(state.stop.ahead,length*(-.20*back*(1-bite)+.03*back*bite))
    }
    return far
  }
  const step = (t: number, diver: T.Vector3, dt: number) => {
    pos.set(0,99,0)
    // After dark they lie asleep in crevices, out of sight.
    const gone = night() > .7
    for (const [who,{ length }] of rounds.entries()) {
      // Crowded, they leave the turf and move on along the reef.
      if (!dt) rush[who] = 0
      path(t+rush[who],who,now)
      const target = smooth((1.55-a.copy(now).sub(diver).length())/.6), browsing = !!state.stop
      shy[who] = ease(shy[who],target,target > shy[who] ? 3 : .5,dt)
      const pace = dt ? max(-.2*min(1,rush[who]),shy[who]*(browsing ? 5 : .7)) : 0
      rush[who] += pace*dt
      const far = path(t+rush[who],who,now), { stop, u } = state
      if (far < 0 || gone) { setFish(m,who,now.set(0,99,0),ahead.set(1,0,0),0,length,0,0,0); continue }
      const still = stop ? smooth(u/.14)*(1-smooth((u-.86)/.14)) : 0, rest = stop?.ahead
      path(t+rush[who]+h,who,later)
      const v = later.sub(now).multiplyScalar((1+(stop ? 0 : pace))/h), speed = v.length()
      now.addScaledVector(g.side,.020*sin(1.43*t+.89*now.z+.65*now.x))
      ahead.copy(v).addScaledVector(rest ?? g.side,rest ? .02+.55*still : .02).normalize()
      const swing = steer(yaw,who,ahead,3,dt)
      bend[who] = ease(bend[who],clamp(.13*swing,-.5,.5),6,dt)
      setFish(m,who,now,ahead,-.5*bend[who],length,(TAU*(.42*t+far/(1.15*length)))%(5*TAU),clamp(.22+1.0*speed+.25*shy[who]),bend[who])
      if (!who) pos.copy(now)
    }
    school.instanceMatrix.needsUpdate = true
  }
  return { school, step, pos }
}
