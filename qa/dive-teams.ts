// bun qa/dive-teams.ts
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import * as T from 'three'
import { diveTeams, type DiveTeams } from '../src/dive-teams.ts'
import { floats, freediver, rowLength, scubaDiver, tackle } from '../src/team-figure.ts'
import { attitude, blend, bone, field, joints, legStep, Skeleton, stance } from '../src/team-motion.ts'
import { actor, berth, breaths, breathStart, Course, crewMember, cycle, detour, lineTeam, looks, pairPlace, pairsBefore, present,
  coastal, scubaBuddy, sinceTop, teamSites, tour, wildlifeOn, withinReach, type Company } from '../src/team-plan.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { Dive, events, range } from '../src/engine.ts'
import { fresh } from '../src/equipment.ts'
import { Film, publicDemo, timeline } from '../src/film.ts'
import { landmarks } from '../src/landmarks.ts'
import { common, Sea, V } from '../src/ocean.ts'
import { pilot } from '../src/broadcast.ts'
import { restoreProfile, saveProfile } from '../src/profile.ts'
import { archReef } from '../src/arch.ts'
import { reefGarden } from '../src/architecture.ts'
import { redSeaLife } from '../src/red-sea.ts'
import { dahabAxis } from '../src/reef-light.ts'
import { cliff, releaseTree } from '../src/scene.ts'
import { reefAround, seabed } from '../src/night-plan.ts'
import { DeepSafety } from '../src/safety.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { hypot, max, min, abs, sin, cos, PI } = Math
const p = V()
const deg = (q: T.Quaternion, r: T.Quaternion) => q.angleTo(r) * 180 / PI
interface Place { bed: (x: number, z: number) => number, roof?: (x: number, z: number) => number, plants?: (at: T.Vector3) => number }
const places = new Map<string, Place>()
// The seabed that the player sees at a site for a target, and the kelp.
function place(id: number, target: number) {
  const key = id + ' ' + target
  if (!places.has(key)) {
    const w = stage(id, target, true)
    if (id !== 1) landmarks(w)
    // High and Low quality each plant a forest of their own.
    const plants = id === 30 || id === 39 ? [w, stage(id, target, false)].map((forest, i) => {
      if (i) landmarks(forest)
      return room(forest.scene, /kelp/i, 5)
    }) : null
    // Along the coast of California the pair swims over the boulders and slabs too.
    places.set(key, { bed: coastal(id) ? seabed(w) : w.shoreFloor ?? (() => 95), roof: coastal(id) ? reefAround(w).roof : undefined, plants: plants ? at => min(...plants.map(near => near(at))) : undefined })
  }
  return places.get(key)!
}
const floor = (id: number, target: number) => place(id, target).bed
const grounded = (w: any, id: number, target: number) => Object.assign(w, { shoreFloor: floor(id, target), seabed: floor(id, target) })
// How far it is to the nearest part of the scenery, as built.
function room(scene: T.Scene, wanted: RegExp, sparse = 1) {
  const points: number[] = [], m = new T.Matrix4()
  scene.updateMatrixWorld(true)
  scene.traverse((o: any) => {
    const position = o.geometry?.attributes.position
    if (!position || o.isPoints || o.name === 'Refracting rim' || !wanted.test(o.name + ' ' + (o.parent?.name ?? ''))) return
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity()
      m.premultiply(o.matrixWorld)
      for (let i = 0; i < position.count; i += o.isInstancedMesh && sparse > 1 ? max(1, position.count >> 3) : sparse) {
        p.fromBufferAttribute(position, i).applyMatrix4(m)
        if (p.y > -15 && p.y < -1 && hypot(p.x, p.z) < 20) points.push(p.x, p.y, p.z)
      }
    }
  })
  return Object.assign((at: T.Vector3) => {
    const near = nearest(points, at, points.length / 3, 3, 0)
    assert(near < 100, 'Nothing to measure')
    return near
  }, { size: points.length })
}
function nearest(from: ArrayLike<number>, at: T.Vector3, count: number, step: number, start: number) {
  let near = Infinity
  for (let i = start; i < count * step; i += step) near = min(near, (from[i] - at.x) ** 2 + (from[i + 1] - at.y) ** 2 + (from[i + 2] - at.z) ** 2)
  return Math.sqrt(near)
}
function stage(id: number, target: number, low: boolean, code = 'CWT', dusk = 0): any {
  const site = sites[id], sea = Object.create(Sea.prototype), shelf = id === 31 || id === 70
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, sandyShelf: { value: Number(shelf) }, tint: { value: new T.Color() }, abyss: { value: new T.Color() },
    // The sandy shelf keeps its contrast for a little longer.
    fog: { value: (shelf ? 1.42 : 1.96) / site.vis }, nearField: { value: 0 }, dusk: { value: dusk } }
  sea.reefMaterial = () => new T.ShaderMaterial()
  const camera = new T.PerspectiveCamera(52, 16 / 9, .022, 160)
  return { scene: new T.Scene(), sea, low, h: 720, camera, player: { root: new T.Group() }, state: {}, dive: new Dive({ code, target, site }) }
}
function company(id: number, target: number, visit: number, { low = false, code = 'CWT', lead = undefined as number | undefined, dusk = 0, wide = undefined as boolean | undefined } = {}) {
  const w = stage(id, target, low, code, dusk)
  grounded(w, id, target)
  w.dive.company = { visit, ...lead != null && { lead }, ...wide != null && { wide } }
  w.teams = diveTeams(w)
  return w
}
// The swell runs on the clock of the scene, under every float alike.
const calm = (w: any) => { w.teams.swell = () => 0; return w }

// Who is out. The first visit always finds company, every shore has its
// quiet days and nobody dives for fun in the dark. In California most days are
// quiet, and the company of a first visit may be an animal.
assert.deepEqual([...teamSites].sort((a, b) => a - b), [1, 9, 30, 31, 39, 70])
for (const site of teamSites) {
  const days = Array.from({ length: 80 }, (_, visit) => present(site, visit, 0))
  const nights = days.map((_, visit) => present(site, visit, .37))
  const coast = coastal(site), animal = days.map((_, visit) => wildlifeOn(site, { visit }).who === 'a')
  assert(coast ? days[0].scuba || animal[0] : days[0].scuba && days[0].line, 'Nobody about on the first visit to ' + sites[site].name)
  const out = days.filter(d => d.scuba || d.line).length / days.length
  assert(coast ? out > .18 && out < .32 : out > .55 && out < .88, sites[site].name + ' is busy on ' + out)
  if (coast) {
    const pairs = days.filter(d => d.scuba).length / days.length, animals = animal.filter(Boolean).length / days.length
    // The giant sea bass at Casino Point is rarer than the animals elsewhere.
    const [least, most] = site === 39 ? [.12, .25] : [.25, .38]
    assert(pairs > .15 && pairs < .25 && animals > least && animals < most, `${sites[site].name}: pairs on ${pairs}, animals on ${animals}`)
    assert(!days.some((d, visit) => animal[visit] && (d.scuba || d.line)), 'A large animal among the divers')
    // A demo shows both, whatever the day.
    assert(present(site, 0, 0, true).scuba && wildlifeOn(site, { visit: 1, tour: true }).who === 'a')
  }
  assert(days.some(d => d.scuba && !d.line) && days.some(d => d.line && !d.scuba), 'The two teams always come together')
  assert(!nights.some(d => d.line), 'Line training at dusk')
  assert(nights.filter(d => d.scuba).length < days.filter(d => d.scuba).length)
  assert(!days.some((_, visit) => { const d = present(site, visit, .95); return d.scuba || d.line }), 'Fun dive in the dark')
  // The rota goes round, and starts over from any number a log may hold.
  for (const visit of [-3, 837, 1e6]) assert(days.some(d => { const { scuba, line } = present(site, visit, 0); return d.scuba === scuba && d.line === line }))
}
for (const site of sites) if (!teamSites.includes(site.id)) assert.deepEqual(present(site.id, 0, 0), { scuba: false, line: false })
// Pairs go by in four ways in turn: in from the sea, out from the beach,
// and both again at another depth or by another route.
const kinds = (site: number) => [0, 1, 2, 3].map(n => Array.from({ length: 40 }, (_, visit) => visit).find(visit => present(site, visit, 0).scuba && pairsBefore(site, visit) === n)!)
for (const site of teamSites) {
  let met = 0
  for (let visit = 0; visit < 60; visit++) {
    assert.equal(pairsBefore(site, visit), met)
    if (present(site, visit, 0).scuba) met++
  }
  assert(kinds(site).every((visit, n) => visit >= n) && Number.isFinite(pairsBefore(site, -3)) && pairsBefore(site, 1e6) > 1e5)
  if (!coastal(site)) assert.equal(kinds(site)[0], 0)
}
// A visit with a pair and the second float both, or the nth way past.
const both = (site: number) => Array.from({ length: 40 }, (_, visit) => visit).find(visit => { const d = present(site, visit, 0); return d.scuba && d.line })!
const way = (site: number, n: number) => kinds(site)[n]
// Over the canyon nobody follows the bottom down.
const reached = (site: number, target: number) => !coastal(site) || withinReach(floor(site, target))
assert(reached(31, 25) && !reached(31, 40) && [30, 39, 70].every(site => reached(site, range('CWT', sites[site].limit)[1])))
assert.equal(company(31, 40, way(31, 0)).teams?.scuba, undefined, 'A pair in open water over the canyon')
for (const [id, code, target] of [[0, 'CWT', 40], [2, 'CWT', 20], [27, 'CWT', 20], [30, 'DYN', 50]] as [number, string, number][]) {
  const w = stage(id, target, false, code)
  assert(w.dive.pool || !teamSites.includes(id))
  assert.equal(diveTeams(w), undefined)
  assert.equal(w.scene.children.length, 0, 'Something was left in the water')
}
// Refitting at the buoy keeps the same people. A new day may not.
{
  const quiet = Array.from({ length: 20 }, (_, i) => i).find(i => !present(30, i, 0).scuba && !present(30, i, 0).line)
  const w = company(30, 15, quiet)
  assert.equal(w.teams, undefined)
  assert.equal(w.scene.children.length, 0, 'A quiet day still costs something')
  const again = stage(30, 10, false)
  grounded(again, 30, 10)
  again.state.logs = [...Array.from({ length: 6 }, (_, visit) => ({ site: 30, company: { visit } })), { site: 31, company: { visit: 0 } }]
  const first = company(30, 15, 14).teams as DiveTeams
  assert.equal(diveTeams(again, first)!.company.visit, 14)
  const later = stage(30, 10, false)
  grounded(later, 30, 10)
  later.state.logs = again.state.logs
  assert.equal(diveTeams(later)!.company.visit, 6)
  // However full an older logbook is, the first dive now meets them.
  const regular = stage(30, 10, false)
  grounded(regular, 30, 10)
  regular.state.logs = Array.from({ length: quiet! }, () => ({ site: 30 }))
  const { scuba, company: met } = diveTeams(regular)!
  assert(met.visit === 0 && scuba, 'An experienced player finds nobody')
}

// Every number the shaders see.
function state(teams: DiveTeams) {
  const { scuba, crew } = teams, out: number[] = []
  for (const part of [scuba, crew]) if (part) {
    const drawn = part.troupe.mesh.geometry.instanceCount
    out.push(drawn, ...part.cast.flatMap(one => [...one.root.toArray(), ...one.turn.toArray(), ...one.pose]))
    out.push(...part.troupe.data.slice(0, drawn * rowLength * 4))
  }
  if (scuba) {
    const { points, count } = scuba.exhaust, { outset, inset } = points.geometry.attributes
    out.push(count, ...outset.array.slice(0, 4 * count), ...inset.array.slice(0, 4 * count))
  }
  assert(out.every(Number.isFinite), 'Lost a diver')
  return out
}
const same = (a: number[], b: number[], tolerance: number, message: string) => {
  assert.equal(a.length, b.length, message)
  for (let i = 0; i < a.length; i++) if (abs(a[i] - b[i]) > tolerance) assert.fail(`${message}: ${a[i]} and ${b[i]} at ${i}`)
}
for (const [id, target, visit] of [[1, 60, 0], [30, 15, both(30)], [31, 20, both(31)], [70, 10, both(70)]]) {
  const movie = timeline(publicDemo({ code: 'CWT', site: id, target, system: 'AIDA' }))
  const view = (w: any, now: number, time: number) => {
    movie.sample(w.dive, now)
    w.camera.position.set(4.9, -w.dive.d - .77, -2.2)
    w.camera.lookAt(.4, -w.dive.d, -4)
    w.teams.update(time)
    return state(w.teams)
  }
  const marks = [.4, 3.1, 9.7, movie.finish * .5, movie.finish - 6, movie.finish - .4, movie.finish + 3]
  // Played through at a jerky frame rate, as in a real session that
  // waited 17 seconds at the buoy.
  const live = calm(company(id, target, visit)), wait = 17.34
  const seen: number[][] = []
  live.teams.update(0)
  let next = 0
  for (let now = -3, step = 0; next < marks.length; step++) {
    if (now >= marks[next]) { seen.push(view(live, marks[next], marks[next] + wait)); next++ }
    else view(live, now, now + wait)
    now += 1 / 60 + (step % 7) / 190
  }
  assert.equal(live.dive.company.lead, wait, 'Lost the moment of official top')
  // The replay has a clock of its own and arrives in any order.
  const film = calm(company(id, target, visit, { lead: live.dive.company.lead }))
  film.teams.update(0)
  for (const i of [4, 0, 6, 2, 5, 1, 3, 4]) {
    view(film, movie.finish * .31, 2)
    same(view(film, marks[i], marks[i] + 3), seen[i], 1e-6, sites[id].name + ' replay differs at ' + marks[i].toFixed(1))
  }
  // A fresh scene agrees, too, and Low only changes the drawing.
  const low = calm(company(id, target, visit, { low: true, lead: wait }))
  low.teams.update(0)
  view(low, marks[3], 40)
  for (const kind of ['scuba', 'crew'] as const) if (low.teams[kind]) low.teams[kind].cast.forEach((one, i) => {
    view(film, marks[3], 40)
    same([...one.root.toArray(), ...one.pose], [...film.teams[kind].cast[i].root.toArray(), ...film.teams[kind].cast[i].pose], 0, 'Quality moved a diver')
  })
}
// A phone held upright shows other water than a wide screen, and the pair
// swims there. The dive keeps the shape, so that a replay on any screen
// finds them where they were.
{
  const upright = { w: 390, h: 844, host: { clientWidth: 390, clientHeight: 844 } }, flat = { w: 844, h: 390, host: { clientWidth: 844, clientHeight: 390 } }
  const [site, target] = [1, 60], movie = timeline(publicDemo({ code: 'CWT', site, target, system: 'AIDA' }))
  const scene = (screen: typeof flat, kept: Company) => {
    const w = stage(site, target, true)
    grounded(Object.assign(w, screen), site, target)
    w.dive.company = { ...kept }
    w.teams = diveTeams(w)
    return calm(w)
  }
  const at = (w: any, now: number, time = now + 3) => { movie.sample(w.dive, now); w.teams.update(time); return w.teams.scuba.cast.flatMap(one => one.root.toArray()) as number[] }
  const phone = scene(upright, { visit: 0 }), wide = scene(flat, { visit: 0 })
  assert(phone.dive.company.wide === false && wide.dive.company.wide === true)
  assert(phone.dive.phase === 'ready' && phone.dive.company.lead == null)
  // Turned on its side at the buoy, the phone sees the same as a wide
  // screen, and turned back what it saw before.
  const waiting = (w: any, time: number) => { w.teams.update(time); return w.teams.scuba.cast.flatMap(one => one.root.toArray()) as number[] }
  const [here, there] = [waiting(phone, 1), waiting(wide, 1)]
  Object.assign(phone, { w: 844, h: 390 })
  same(waiting(phone, 1), there, 1e-9, 'A turned phone keeps the old places')
  assert.equal(phone.dive.company.wide, true)
  Object.assign(phone, { w: 390, h: 844 })
  same(waiting(phone, 1), here, 1e-9, 'Turned back, they do not return')
  // From the countdown on nobody changes course, however it is held.
  const seen = [2, 9, movie.finish - 9].map((now, i) => { if (i) Object.assign(phone, i === 1 ? { w: 844, h: 390 } : { w: 390, h: 844 }); return at(phone, now) })
  assert(phone.dive.company.wide === false && phone.dive.company.lead === 3)
  const replay = scene(flat, phone.dive.company)
  ;[2, 9, movie.finish - 9].forEach((now, i) => same(at(replay, now), seen[i], 1e-6, 'Another screen, other places'))
  assert.equal(replay.dive.company.wide, false)
  // The first wait of a replay is drawn before its countdown begins.
  const early = scene(flat, phone.dive.company)
  assert.equal(early.dive.phase, 'ready')
  early.teams.update(0)
  assert.equal(early.dive.company.wide, false, 'A replay takes the shape of its screen')
  assert(hypot(...here.map((v, i) => v - there[i])) > .5, 'One place for both')
}
// A replay stores hundredths. Both must steer by the same number.
{
  const plan = tour(31, 'CWT', 25, 0, floor(31, 25))!
  const [a, b] = [new Course(plan), new Course(plan)]
  a.follow(33.41873, 25.00312); b.follow(33.42, 25)
  for (let t = 0; t < 90; t += 1.7) assert.equal(a.travelled(t), b.travelled(t))
  assert.equal(sinceTop({ phase: 'ready', t: 0, count: 0, surfaceTime: 0, presentation: 0 }), null)
  assert.equal(sinceTop({ phase: 'count', t: 0, count: 2, surfaceTime: 0, presentation: 0 }), -2)
  assert.equal(sinceTop({ phase: 'protocol', t: 60, count: 0, surfaceTime: 4, presentation: 0 }), 64)
}

// A dive swum live in the engine, after some time at the buoy. The clock of
// the teams must run on through every change of phase, and the saved log
// has to bring back the same people in the same places.
for (const [id, target, code] of [[30, 15, 'CWT'], [1, 30, 'CNF'], [31, 20, 'FIM']] as [number, number, string][]) {
  const name = sites[id].name + ' ' + code, dt = 1 / 90, record = new Film()
  const w = stage(id, target, false, code)
  grounded(w, id, target)
  w.dive.company = { visit: both(id) }
  w.teams = diveTeams(w)
  calm(w)
  const d = w.dive as Dive, { scuba, crew } = w.teams, everyone = [...scuba.cast, ...crew.cast]
  const places = () => everyone.flatMap(one => one.root.toArray())
  let t = 0, onPlate = 0
  for (; t < 12.4; t += dt) w.teams.update(t)
  d.start()
  let clock = sinceTop(d)!, last = places()
  const seen: [number, number[]][] = []
  for (let i = 0; i < 90 * 200 && !((d.presentation || 0) > 2); i++) {
    if (d.phase === 'protocol' && d.surfaceTime > 2 + 2 * d.protocol + (d.clipAt == null ? 0 : 1)) d.signal(d.protocol)
    // The last gesture finishes on its own clock, as in the game.
    if (d.finished) d.presentation = (d.presentation || 0) + dt
    else {
      if (d.fillDue) d.chargeFill()
      if (d.ears > .71) d.equalize()
      if (d.phase === 'plate' && (onPlate += dt) > .4) d.turn()
      d.tick(dt, d.up || d.d < 17 || d.v < .41)
      record.take(d, d.cycle)
    }
    w.player.root.position.set(.3, -d.d, 0)
    w.teams.update(t += dt)
    const now = sinceTop(d)!, place = places()
    assert(abs(now - clock - dt) < 1e-6, `${name}: the clock of the teams skips ${(now - clock).toFixed(3)} s in ${d.phase}`)
    place.forEach((v, k) => assert(abs(v - last[k]) < .03, `${name}: someone jumps in ${d.phase}`))
    clock = now; last = place
    if (now > 0 && i % 171 === 0) seen.push([now, place])
  }
  assert(d.card === 'white' && seen.length > 12, name + ' got a ' + d.card + ' card: ' + d.reason)
  assert(abs(d.company!.lead! - (t - clock)) < .02, 'Lost the moment of official top')
  let text = ''
  const log = { code, site: id, target, system: d.rules.name, kit: d.gear, breath: d.breath, film: record.frames, trace: d.trace, company: d.company,
    surface: { clip: d.clipAt, mask: d.maskAt, hand: d.signalAt, voice: d.deadline, end: d.deadline } }
  assert(saveProfile({ ...fresh(), logs: [log] }, (_: string, value: string) => { text = value }))
  const saved = restoreProfile(fresh(), JSON.parse(text)).logs[0], movie = timeline(saved)
  assert.deepEqual(saved.company, d.company)
  const again = stage(id, target, false, code)
  grounded(again, id, target)
  again.dive.company = { visit: 0, ...saved.company }
  again.teams = diveTeams(again)
  calm(again).teams.update(0)
  for (const [now, place] of seen.reverse()) {
    movie.sample(again.dive, now)
    again.player.root.position.set(.3, -again.dive.d, 0)
    again.teams.update(3)
    same([...again.teams.scuba.cast, ...again.teams.crew.cast].flatMap(one => one.root.toArray()), place, .04, name + ' replay at ' + now.toFixed(1))
  }
}

// The Blue Hole as built, to keep divers off the coral and out of the shoal
// on the Saddle. The corals there grow in other places on Low.
const hole = [false, true].map(low => {
  const w = stage(1, 90, low)
  const blank = () => new T.ShaderMaterial({ side: T.DoubleSide })
  w.sea = { ...w.sea, mat: blank, reefMaterial: blank }
  cliff(w)
  w.arch = archReef(w, dahabAxis)
  reefGarden(w)
  const life = redSeaLife(w)!, shoals = ['Sea goldies', 'Bluecheek butterflyfish', 'Rusty parrotfish']
    .map(name => w.scene.getObjectByName(name)).filter(Boolean) as T.InstancedMesh[]
  assert(life.colonies.length > 3 && shoals.length > 0, 'Nobody lives on the Saddle')
  // The athlete is far below, and nothing on the Saddle takes cover.
  const athlete = life.colonies[0].at.clone().add(V(0, 11, 0))
  life(0, athlete)
  const coral = room(w.scene, /^(?!Sea goldies|Bluecheek|Rusty)/)
  assert(coral.size > 9000, 'No wall to measure')
  assert(life.colonies.length > 3 && shoals.length > 0, 'Nobody lives on the Saddle')
  return {
    coral,
    fish(at: T.Vector3, t: number) {
      if (at.distanceTo(life.colonies[0].at) > 7) return 7
      life(t, athlete)
      return Math.sqrt(min(...shoals.flatMap(({ instanceMatrix: { array }, count }) => Array.from({ length: count }, (_, i) =>
        (array[16 * i + 12] - at.x) ** 2 + (array[16 * i + 13] - at.y) ** 2 + (array[16 * i + 14] - at.z) ** 2))))
    },
  }
})

// Every way past the line, for each discipline and depth.
const [a, b, pa, pb] = Array.from({ length: 4 }, () => V())
const records: Record<string, [number, string]> = {}
const least = (k: string, v: number, tag: string) => { if (!(k in records) || v < records[k][0]) records[k] = [v, tag] }
const most = (k: string, v: number, tag: string) => { if (!(k in records) || v > records[k][0]) records[k] = [v, tag] }
const disciplines = Object.keys(events).filter(k => !events[k].pool)
let dives = 0
const hugging = [0, 0]
for (const id of teamSites) for (const code of disciplines) {
  const site = sites[id], [lo, hi] = range(code, site.limit)
  // The quicker disciplines and both ends of the range set the limits.
  for (const target of new Set(code === 'CWT' ? [lo, min(hi, 15), min(hi, 20), min(hi, 25), min(hi, 30), min(hi, 60), hi] : [lo, hi])) {
    if (!reached(id, target)) continue
    const { bed, roof, plants } = place(id, target), movie = timeline(publicDemo({ code, site: id, target, system: 'AIDA' }))
    const d = new Dive({ code, target, site }), team = lineTeam(id, bed)
    for (const visit of kinds(id)) for (const [phone, plan] of [true, false].map(wide => tour(id, code, target, visit, bed, wide)!).entries()) {
      if (phone && isDeepStrictEqual(plan, tour(id, code, target, visit, bed))) continue
      const tag = `${site.name} ${code} ${target} m, visit ${visit}${phone ? ', phone' : ''}`, course = new Course(plan)
      movie.sample(d, movie.finish)
      const { turnAt, best } = d
      dives++
      const step = .5
      for (let now = -4; now <= movie.finish + 20; now += step) {
        movie.sample(d, min(now, movie.finish))
        course.follow(d.turnAt, d.best)
        const age = now - course.tour.from, c = now + 11
        pairPlace(course, 0, age, c, a); pairPlace(course, 1, age, c, b)
        const pod = now > .5 && now < movie.finish ? pilot(d, null, true, c)?.location : null
        for (const p of [a, b]) {
          least('line', hypot(p.x, p.z + .49), tag)
          if (!roof) least('bed', p.y + bed(p.x, p.z), tag)
          // Close to the bottom all the way, and clear of every rock.
          else if (now % 1 === 0 && hypot(p.x, p.z) < 13) {
            const over = p.y + bed(p.x, p.z)
            least('reef', p.y + roof(p.x, p.z), tag + ' at ' + now); most('above', over, tag + ' at ' + now)
            hugging[Number(over > .8 && over < 2.4)]++
          }
          least('shallow', -p.y, tag); most('deep', -p.y, tag)
          if (team) least('float', hypot(p.x - team.x, p.z - team.z), tag)
          if (pod) least('pod', p.distanceTo(pod), tag)
          if (id === 1 && now % 2 === 0) for (const reef of hole) {
            least('coral', reef.coral(p), tag + ' at ' + now)
            least('fish', reef.fish(p, c), tag + ' at ' + now)
          }
          if (plants && now % 1 === 0) least('kelp', plants(p), tag + ' at ' + now)
        }
        least('close', a.distanceTo(b), tag); most('apart', a.distanceTo(b), tag)
        if (now > -4) for (const [p, q] of [[a, pa], [b, pb]]) {
          most('speed', p.distanceTo(q) / step, tag); most('rise', (p.y - q.y) / step, tag); most('sink', (q.y - p.y) / step, tag)
        }
        pa.copy(a); pb.copy(b)
      }
      // They hold the route even if the diver turns early or waits.
      for (const [turn, reached] of [[turnAt * .45, best * .5], [turnAt + 40, best], [0, 0]]) {
        course.follow(turn, reached)
        for (let age = -2, last = course.travelled(-2.25); age < movie.finish + 60; age += .25) {
          const s = course.travelled(age)
          assert(s >= last - 1e-9 && s - last < .13, tag + ' swims backwards or jumps')
          assert(s <= course.length + 1e-6)
          last = s
        }
      }
    }
  }
}
console.log(dives, 'routes ·', Object.entries(records).map(([k, [v, tag]]) => `${k} ${v.toFixed(2)} (${tag})`).join(' · '))
const limit = (k: string, ok: boolean, message: string) => assert(ok, `${message}: ${records[k][0].toFixed(2)}, ${records[k][1]}`)
limit('line', records.line[0] > 3.2, 'Scuba divers at the competition line')
limit('bed', records.bed[0] > 1.6, 'Kneeling on the bottom')
limit('reef', records.reef[0] > .6, 'Into the rocks')
limit('above', records.above[0] < 3.8, 'In mid-water')
assert(hugging[1] / (hugging[0] + hugging[1]) > .85, `One to two metres above the bottom for only ${(100 * hugging[1] / (hugging[0] + hugging[1])).toFixed(0)} %`)
limit('shallow', records.shallow[0] > 2.4, 'Finning at the surface')
limit('deep', records.deep[0] < 31, 'Deeper than a recreational dive')
limit('float', records.float[0] > 3.5, 'Through the other team’s line')
limit('pod', records.pod[0] > 1.6, 'In front of the tracking camera')
limit('coral', records.coral[0] > 1.3, 'Crashing into the reef')
limit('fish', records.fish[0] > 1.3, 'Swimming through the shoal')
limit('kelp', records.kelp[0] > .35, 'Through the kelp')
limit('close', records.close[0] > .95, 'Buddies overlap')
limit('apart', records.apart[0] < 2.8, 'Lost buddy')
limit('speed', records.speed[0] < .78, 'Racing')
limit('rise', records.rise[0] < .28, 'Ascending too fast')
limit('sink', records.sink[0] < .28, 'Dropping too fast')

// Complete motion of a pair, sampled at 30 Hz through the turn. Some of
// these stop on the way, and the athlete turns back early.
const tours: [site: number, target: number, visit: number, code?: string, phone?: boolean][] = [[1, 60, 0], [1, 60, 3], [30, 15, way(30, 0)], [30, 15, way(30, 1)], [31, 20, way(31, 0)], [31, 25, way(31, 0)],
  [70, 10, way(70, 0)], [39, 15, way(39, 0)], [9, 30, 0], [31, 20, way(31, 0), 'CWTB'], [31, 25, way(31, 0), 'CNF'], [31, 25, way(31, 0), 'FIM'],
  [30, 10, way(30, 2)], [30, 10, way(30, 3)], [31, 25, way(31, 1)], [31, 25, way(31, 2)], [70, 10, way(70, 1)], [39, 20, way(39, 3)], [9, 30, 1], [1, 60, 2], [1, 90, 5], [1, 20, 3],
  [1, 60, 0, 'CWTB'], [1, 60, 3, 'CWTB'], [30, 15, way(30, 0), 'CWTB'], [30, 15, way(30, 1), 'CWTB'], [31, 20, way(31, 1), 'CWTB'], [31, 25, way(31, 1), 'NLT'], [9, 30, 0, 'CWTB'],
  [1, 60, 0, 'CWT', true], [1, 60, 2, 'FIM', true], [30, 15, way(30, 0), 'CWT', true], [30, 10, way(30, 1), 'FIM', true], [70, 10, way(70, 2), 'CWT', true], [31, 20, way(31, 3), 'CWT', true]]
for (const [id, target, visit, code = 'CWT', phone] of tours) {
  const course = new Course(tour(id, code, target, visit, floor(id, target), !phone)!), one = actor(), bones = new Skeleton()
  const last = { root: V(), turn: new T.Quaternion(), pose: stance(), hands: [V(), V()], speed: V() }, guest = V()
  const { expect, from } = course.tour
  for (let who = 0; who < 2; who++) for (let i = 0, now = max(-2, expect - 55); now < expect + 14; now += 1 / 30, i++) {
    course.follow(now > expect * .6 ? expect * .6 : 0, target)
    guest.set(.2, -max(0, target - abs(now - expect * .6) * target / expect * 1.6), -.4)
    scubaBuddy(course, who, now - from, now + 9, guest, false, one)
    bones.pose(one.root, one.turn, one.pose)
    const hands = [0, 1].map(side => bones.at[bone.hand + side * 3].clone().sub(one.root))
    if (i) {
      assert(one.root.distanceTo(last.root) * 30 < .85, 'Diver jumps')
      assert(deg(one.turn, last.turn) * 30 < 75, `Diver spins ${(deg(one.turn, last.turn) * 30).toFixed(0)}°/s`)
      for (let k = 0; k < field.size; k++) assert(abs(one.pose[k] - last.pose[k]) < .16, 'Pose snaps in field ' + k)
      hands.forEach((h, side) => assert(h.distanceTo(last.hands[side]) * 30 < 1.9, 'Hand snaps'))
    }
    // Trimmed out flat, looking ahead, swimming the way they face.
    const nose = V(0, 1, 0).applyQuaternion(one.turn)
    assert(abs(nose.y) < .62, 'Scuba diver out of trim')
    if (i > 1 && course.going(now - from) > .98) {
      const way = one.root.clone().sub(last.root).setY(0).normalize(), ahead = nose.clone().setY(0).normalize()
      assert(way.dot(ahead) > .55, 'Swims sideways')
    }
    last.root.copy(one.root); last.turn.copy(one.turn); last.pose.set(one.pose); last.hands = hands
  }
}
// Two dives in a row never bring the same view: as the athlete comes home
// the next pair faces another way, or is elsewhere.
for (const id of teamSites) for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) for (const target of new Set([10, min(20, range(code, sites[id].limit)[1]), range(code, sites[id].limit)[1]].filter(target => reached(id, target)))) for (const wide of [true, false]) {
  const views = kinds(id).map(visit => {
    const plan = tour(id, code, target, visit, floor(id, target), wide)!, course = new Course(plan)
    assert.deepEqual(tour(id, code, target, visit, floor(id, target), wide), plan, 'Another route on the same day')
    const { root, turn } = scubaBuddy(course, 0, plan.expect - plan.from, 9, null, false, actor())
    return { here: root, way: V(0, 1, 0).applyQuaternion(turn).setY(0).normalize() }
  })
  views.forEach(({ here, way }, i) => {
    const { here: before, way: earlier } = views[(i + 3) % 4]
    assert(way.dot(earlier) < .8 || here.distanceTo(before) > 1.2, `${sites[id].name} ${code} ${target} m${wide ? '' : ' on a phone'}: meeting ${i} repeats the last one`)
  })
}
// They notice an athlete who passes close by, and only then.
{
  const course = new Course(tour(30, 'CWT', 15, 0, floor(30, 15))!), one = actor()
  const facing = (guest: T.Vector3 | null) => scubaBuddy(course, 0, 12, 30, guest, false, one).pose[field.turn]
  const alone = facing(null), left = facing(pairPlace(course, 0, 12, 30, a).clone().add(V(0, .4, 0)).lerp(V(.2, -8, -.5), 1))
  assert(abs(left - alone) > .12, 'Nobody looks up')
  assert(abs(facing(V(40, -8, 40)) - alone) < 1e-9)
}
// Regulators: slow and never quite regular.
{
  const waits: number[] = []
  for (let k = 0; k < 40; k++) waits.push(breathStart(k + 1, 0) - breathStart(k, 0))
  assert(min(...waits) > 3.2 && max(...waits) < 7.6 && max(...waits) - min(...waits) > 1)
  for (let c = 0; c < 60; c += .1) for (const who of [0, 1]) { const k = breaths(c, who); assert(breathStart(k, who) <= c && breathStart(k + 1, who) > c) }
}

// The freedivers on their own float.
for (const id of teamSites) for (const target of [range('CWT', sites[id].limit)[0], range('CWT', sites[id].limit)[1]]) {
  const bed = floor(id, target), team = lineTeam(id, bed)
  if (!team) { assert(bed(-4.8, -12.4) < 7); continue }
  const plan = cycle(team), name = sites[id].name + ' ' + target + ' m'
  assert(hypot(team.x, team.z + .49) > 9.5, 'Second float on top of the first')
  assert(bed(team.x, team.z) - team.rope > 1.5 && team.rope <= 26, name + ' line touches the bottom')
  assert(team.dive < team.rope - 1 && plan.up < 75, 'Too long under water')
  assert(plan.whole - plan.up > 26.9, 'Hardly a rest between dives')
  // The schedule must not depend on the athlete’s target.
  assert.equal(plan.whole, cycle(lineTeam(id, floor(id, range('CWT', sites[id].limit)[1]))!).whole)
  const flat = () => 0, people = Array.from({ length: team.crew }, actor), last = people.map(p => ({ root: p.root.clone(), turn: p.turn.clone(), pose: stance() }))
  const bones = new Skeleton(), under = people.map(() => 0), dived = people.map(() => 0)
  let together = 0, ducks = 0, rested = 0
  for (let c = 0, i = 0; c < plan.whole * 2; c += 1 / 30, i++) {
    const deep = people.map((one, who) => crewMember(team, plan, who, c, flat, one))
    people.forEach((one, who) => {
      const { root, turn, pose } = one, before = last[who]
      if (i) {
        assert(root.distanceTo(before.root) * 30 < 1.75, `${name} freediver ${who} jumps at ${c.toFixed(1)}`)
        assert(deg(turn, before.turn) * 30 < 200, `${name} freediver ${who} spins at ${c.toFixed(1)}`)
        for (let k = 0; k < field.size; k++) assert(abs(pose[k] - before.pose[k]) < .22, `${name} pose ${k} snaps at ${c.toFixed(1)}`)
      }
      assert(hypot(root.x - team.x, root.z - team.z) < 1.2, 'Drifted away from the line')
      if (deep[who] > .9) { under[who] += 1 / 30; dived[who] = max(dived[who], deep[who]) } else under[who] = 0
      assert(under[who] < 65, 'Held for over a minute')
      // Head down on the way in.
      if (deep[who] > 2 && deep[who] < 4 && root.y < before.root.y - .012) { ducks++; assert(V(0, 1, 0).applyQuaternion(turn).y < -.8, 'Sinks feet first') }
      for (let j = 0; j < who; j++) assert(root.distanceTo(people[j].root) > .55, `${name} freedivers collide at ${c.toFixed(1)}`)
      if (abs(deep[who] - .5) < 1e-9) {
        bones.pose(root, turn, pose)
        rested++
        assert(bones.at[bone.head].y > .02 && bones.at[bone.head].y < .3, `${name} head at ${bones.at[bone.head].y.toFixed(2)} while resting`)
      }
      before.root.copy(root); before.turn.copy(turn); before.pose.set(pose)
    })
    if (deep.every(d => d > 1)) together++
  }
  assert(max(...dived) > team.dive - .1 && max(...dived) < team.rope, 'Never reaches the plate')
  assert(ducks > 20 && rested > 600)
  // One up, one down. With two they meet under water, with three someone
  // always stays at the float.
  if (team.crew > 2) assert.equal(together, 0, 'Nobody left at the float')
  assert(together / 30 < plan.whole, 'Two down together')
  // Nobody in this team has a regulator, so nobody blows bubbles.
  const visit = Array.from({ length: 20 }, (_, i) => i).find(i => present(id, i, 0).line && !present(id, i, 0).scuba)!
  const w = company(id, target, visit)
  w.teams.update(4)
  assert(w.teams.crew && !w.teams.scuba)
  assert(!w.scene.getObjectByName('Exhaled bubbles') && !w.scene.getObjectByName('Scuba buddies'), 'Bubbles without a tank')
  assert(looks(id, visit, 'free', 3).every(l => !l.camera && l.snorkel))
}
// Bubbles leave from the regulator and stop at the surface.
{
  const w = company(1, 60, 0), { scuba } = w.teams, movie = timeline(publicDemo({ code: 'CWT', site: 1, target: 60, system: 'AIDA' }))
  w.teams.update(0)
  let fresh = 0
  for (let now = 1; now < 40; now += .13) {
    movie.sample(w.dive, now)
    w.camera.position.copy(scuba.cast[0].root).add(V(5, 1, 0))
    w.camera.lookAt(scuba.cast[0].root)
    w.teams.update(now + 5)
    const { exhaust, cast } = scuba, { outset } = exhaust.points.geometry.attributes
    assert(exhaust.count <= exhaust.room)
    for (let i = 0; i < exhaust.count; i++) {
      p.fromBufferAttribute(outset, i)
      assert(p.y < -2 && outset.getW(i) >= 0 && outset.getW(i) < 60)
      if (outset.getW(i) < .3) { fresh++; assert(min(...cast.map(one => one.root.distanceTo(p))) < 1.05, 'Bubbles from nowhere') }
    }
  }
  assert(fresh > 25, 'Breathing on ' + fresh + ' frames')
}

// Skeleton: no stretched or broken limbs in any posture.
{
  const bones = new Skeleton(), one = actor(), other = stance(), mixed = stance()
  const length = (i: number, j: number) => bones.at[i].distanceTo(bones.at[j])
  const course = new Course(tour(30, 'CWT', 15, 0, floor(30, 15))!)
  for (let t = 0; t < 60; t += .37) {
    scubaBuddy(course, t % 2 > 1 ? 1 : 0, t, t, null, t % 3 > 2, one)
    if (t > 20) { crewMember(lineTeam(30, floor(30, 15))!, cycle(lineTeam(30, floor(30, 15))!), 0, t, () => 0, one); blend(mixed, one.pose, other, .3) } else mixed.set(one.pose)
    other.set(one.pose)
    bones.pose(one.root, one.turn, mixed)
    for (const side of [0, 1]) {
      const [s, e, h] = [bone.arm, bone.forearm, bone.hand].map(i => i + side * 3), [hip, knee, foot] = [bone.thigh, bone.shin, bone.foot].map(i => i + side * legStep)
      assert(abs(length(s, e) - .267) < .006 && abs(length(e, h) - .284) < .012, `Arm stretched to ${length(s, e)} ${length(e, h)}`)
      assert(abs(length(hip, knee) - .435) < .01 && abs(length(knee, foot) - .461) < .01, 'Leg stretched')
      // A knee only bends one way.
      const thigh = bones.at[knee].clone().sub(bones.at[hip]), shin = bones.at[foot].clone().sub(bones.at[knee])
      assert(thigh.angleTo(shin) < 2.2, 'Knee folded shut')
    }
  }
  const up = attitude(new T.Quaternion(), .4, 0), down = attitude(new T.Quaternion(), .4, PI)
  assert(V(0, 1, 0).applyQuaternion(up).y > .999 && V(0, 1, 0).applyQuaternion(down).y < -.999)
}

// Geometry and draws. Two or three figures share each batch.
const budgets = { High: [6200, 4300, 1900], Low: [1760, 1360, 620] }
let bytes = 0
for (const low of [false, true]) [scubaDiver(low), freediver(low), floats(low)].forEach((g, kind) => {
  const { position, normal, tie, coat } = g.attributes, faces = g.index!.array, count = faces.length / 3
  const name = ['Scuba diver', 'Freediver', 'Floats'][kind] + (low ? ' Low' : ' High')
  assert(count < budgets[low ? 'Low' : 'High'][kind], name + ' has ' + count + ' triangles')
  for (const attribute of Object.values(g.attributes)) assert(attribute.array.every(Number.isFinite), name)
  assert(faces.every(i => i < position.count))
  bytes = max(bytes, Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, g.index!.array.byteLength))
  const bones = kind < 2 ? joints.length : tackle.line + tackle.points
  for (let i = 0; i < tie.count; i++) {
    assert(tie.getX(i) < bones && tie.getY(i) < bones && tie.getZ(i) >= 0 && tie.getZ(i) <= 1, name + ' vertex without a bone')
    assert(coat.getX(i) < 16 && coat.getW(i) > .5 && coat.getW(i) <= 1)
    assert(abs(hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < .01, name + ' normal')
  }
  // Drawn from the front only, so every face has to agree with its light.
  let wrong = 0
  const [q, r, n] = [V(), V(), V()]
  for (let k = 0; k < faces.length; k += 3) {
    a.fromBufferAttribute(position, faces[k]); b.fromBufferAttribute(position, faces[k + 1]); q.fromBufferAttribute(position, faces[k + 2])
    n.set(0, 0, 0)
    for (let j = 0; j < 3; j++) n.add(r.fromBufferAttribute(normal, faces[k + j]))
    if (b.sub(a).cross(q.sub(a)).dot(n) < 0) wrong++
  }
  assert(wrong / count < .004, `${name}: ${wrong} faces inside out`)
})
assert(bytes < 330_000, 'Figure takes ' + bytes + ' bytes')
for (const low of [false, true]) for (const id of teamSites) {
  const w = company(id, 10, both(id), { low })
  let draws = 0, triangles = 0
  w.teams.update(0)
  w.scene.traverse((o: any) => {
    if (!o.isMesh && !o.isPoints) return
    draws++
    if (o.isMesh) triangles += o.geometry.index.count / 3 * o.geometry.instanceCount
    // Warmed up on the first frame, before the dive starts.
    assert(o.visible && o.geometry.instanceCount > 0, o.name + ' leaves its shader for later')
    assert.equal(o.frustumCulled, false)
  })
  assert.equal(draws, 4, 'Draw calls')
  assert(triangles < (low ? 8300 : 26000), triangles + ' triangles')
  // From then on whatever is out of the picture is not drawn at all.
  w.camera.position.set(0, -60, 0)
  w.camera.lookAt(0, -80, 0)
  w.camera.up.set(0, 0, 1)
  w.teams.update(.1)
  w.scene.traverse((o: any) => { if (o.isMesh || o.isPoints) assert(!o.visible, o.name + ' drawn off screen') })
  // The form study shows the athlete alone.
  w.formStudy = true
  w.camera.position.set(-2, -4, 0)
  w.camera.lookAt(-3.5, -4, 3)
  w.teams.update(.2)
  w.scene.traverse((o: any) => { if (o.isMesh || o.isPoints) assert(!o.visible, o.name + ' in the form study') })
  if (low) continue
  // Leaving the site returns everything.
  const gone = new Set<string>(), expected: string[] = []
  w.scene.traverse((o: any) => {
    if (!o.geometry) return
    for (const [kind, item] of [['geometry', o.geometry], ['material', o.material], ['table', o.material.uniforms.pose?.value]] as [string, any][]) if (item) {
      expected.push(o.name + kind)
      item.addEventListener('dispose', () => gone.add(o.name + kind))
    }
  })
  releaseTree(w.scene)
  assert.deepEqual([...gone].sort(), expected.sort(), 'Left behind')
}
assert.equal(rowLength, joints.length * 2 + 10)
// Everyone under water ends in the same water as the rest of the scene. The
// rendered check is in qa/browser/depth.ts.
{
  const { scuba, crew, gear } = company(30, 15, both(30)).teams as DiveTeams
  for (const { material, name } of [scuba!.troupe.mesh, crew!.troupe.mesh, gear!.mesh, scuba!.exhaust.points]) {
    const own = material.fragmentShader.slice(common.length), ends = own.match(/gl_FragColor=vec4\([^;]+/g) ?? []
    assert(ends.length > 0 && ends.every(end => end.includes('(fogMix(c,P),') || end.includes('dusk),1.')), name + ' has a haze of its own')
    assert(!/vec3 haze|daylight\(/.test(own), name + ' lights the water by itself')
  }
}

// Nobody drives into the lens. They thin out instead, but stay solid at
// any normal distance.
{
  const w = company(1, 60, 0), { teams } = w
  w.dive.phase = 'down'; w.dive.t = 2
  w.player.root.position.set(.3, -30, 0)
  teams.update(0)
  const veilAt = (away: number) => {
    const target = teams.scuba.cast[0].root
    w.camera.position.copy(target).add(V(away, .05, 0))
    w.camera.lookAt(target)
    teams.update(5)
    // Only those who can be seen have a row. Find the leader's.
    const { troupe, bones } = teams.scuba, { data, mesh } = troupe, own = new Float32Array(rowLength * 4)
    bones[0].write(own, 0)
    for (let k = 0; k < mesh.geometry.instanceCount * rowLength * 4; k += rowLength * 4)
      if ([4, 5, 6].every(i => abs(data[k + i] - own[i]) < 1e-5)) return data[k + joints.length * 8 + 3]
    return 0
  }
  assert(veilAt(.6) < .02 && veilAt(3) === 1)
  const steps = [1.2, 1.5, 1.8, 2.1].map(veilAt)
  assert(steps.every((v, i) => !i || v >= steps[i - 1]), 'Fade is not smooth')
}

// Seen from the game’s own camera. Whatever the discipline, a dive should
// bring a proper look at the pair, on a wide screen and on a phone: a whole
// diver in the part of the picture that the readouts and buttons leave
// free, while neither of the two is in front of the athlete, a safety
// diver or the camera pod, or behind one. A second counts in full for a
// diver a hundred pixels long on 720 lines, and strong against the water,
// and less for one who is small or hazy. While they wait they drift about,
// so the least of three waiting times counts. Then the two have to be told
// apart: one buddy may not hide behind the other. Least for each of the four
// meetings, wide/phone. Bifins are what everyone starts with, and the camera
// follows them down on the other side of the line. A phone stands well back
// on the deepest dives. Along the coast of California the pair is at the
// bottom, lower in the picture and shorter on a phone. From the 10 m line at
// the Cove, eight metres above the reef, only their bubbles come near.
const views: [site: number, target: number, code: string, seconds: string][] = [
  [30, 15, 'CWTB', '4.6/0.4 2.8/0.9 3.7/1.4 3.7/0.6'],
  [30, 15, 'CWT', '3.7/0.8 2.8/0.7 4.4/1.2 3.3/0.9'], [30, 15, 'CNF', '4.4/2.6 6.1/2.2 6.4/2.4 5.5/2.2'],
  [31, 10, 'CWTB', '5.2/0.7 4.7/0.2 5.2/0.6 5.4/0.2'], [31, 20, 'CWTB', '4/0.9 3.5/0.3 3.5/0.2 4.8/0.1'],
  [31, 25, 'CWTB', '5/0 6.4/0.5 1/0 6.2/0'], [31, 10, 'CWT', '3.5/0.6 3.4/0.3 3.7/0.5 3.8/0.3'], [31, 20, 'CWT', '3.7/0.2 2.4/0.1 4.1/0.2 5.1/0.2'],
  [31, 25, 'CWT', '6.3/0.3 7.2/0.1 0.3/0.5 7.7/0.2'], [31, 20, 'FIM', '6.3/6 4.1/0.2 6.7/3.2 4.1/0.2'],
  [31, 20, 'CNF', '2.4/1.1 2.7/0.9 2.4/1 3.6/1'], [31, 20, 'NLT', '0.2/0 1.3/0.1 0.2/0 0/0.3'],
  [70, 10, 'CWTB', '5.1/0.4 4.3/0.3 5.1/0.2 4.7/0.1'], [70, 10, 'CWT', '3.6/0.2 4.1/0 4/0 3.9/0.3'], [70, 10, 'FIM', '5.7/1.8 3.6/0.3 6.4/0.5 2.3/0.6'],
  [39, 20, 'CWTB', '5.9/0.8 6.4/1.1 4.9/0.4 6.9/0.6'], [39, 15, 'CWT', '6.4/4.2 8.4/2.7 6.9/4.2 6.9/1.9'],
  [39, 20, 'CWT', '4.9/1.2 4.9/0.4 4.4/1.2 4.9/0.3'],
  [9, 10, 'CWTB', '5.2/5.2 5.6/3.2 5.6/4 4.4/3.2'], [9, 30, 'CWTB', '3.2/3.2 3.6/4 6/4 4/4.4'], [9, 10, 'CWT', '6.8/3.9 7.2/2.7 7.6/4.3 7.2/2.4'],
  [9, 30, 'CWT', '4.8/3.6 4.4/0.8 5.6/1.2 4.4/1.8'], [9, 40, 'CWT', '6.4/2.6 6.4/0 5.7/2.7 4/0.3'],
  [1, 10, 'CWTB', '6.4/3.2 7.2/2 8.3/4 3.2/1.6'], [1, 20, 'CWTB', '9.2/3.6 5.4/3.2 7.6/3.4 6.4/2.9'], [1, 60, 'CWTB', '14.4/3 12.2/4.2 9.9/3.1 6/3.6'],
  [1, 10, 'CWT', '9.3/2.1 8.8/2.7 9.2/2.2 8/2.4'], [1, 20, 'CWT', '7.4/1.2 5.6/2 7.4/1.3 6.4/0.4'], [1, 60, 'CWT', '10.6/3.4 3.6/2 7.3/0.9 5.2/0.4'],
  [1, 30, 'FIM', '10.6/1.3 9.6/2 12.4/2.1 9.6/0.7'], [1, 30, 'CNF', '3.8/1.8 4.8/1.6 6.4/1.4 2.4/0.7'],
  [1, 60, 'VWT', '10/1.1 3.6/1.7 4.5/1.2 3.2/2.3']]
const sightings: string[] = [], short: string[] = [], waits = [3, 13, 25]
let pictures = 0, hidden = 0
let nearestSafety = Infinity, nearestAthlete = Infinity
for (const [id, target, code, seconds] of views) {
  const name = `${sites[id].name} ${target} m ${code}`
  const seen = [[1280, 720], [390, 844]].map(([w, h], screen) => {
    const courses = kinds(id).map(visit => new Course(tour(id, code, target, visit, floor(id, target), !screen)!))
    const scene: any = cameraScene(0), movie = timeline(publicDemo({ code, site: id, target, system: 'AIDA' })), other = stage(id, target, true)
    scene.w = scene.host.clientWidth = w; scene.h = scene.host.clientHeight = h
    scene.camera.aspect = w / h
    scene.camera.updateProjectionMatrix()
    Object.assign(scene.sea.u, other.sea.u)
    Object.assign(scene, { scene: other.scene, low: true, shoreFloor: floor(id, target), seabed: floor(id, target), dive: Object.assign(new Dive({ code, target, site: sites[id] }), { company: { visit: way(id, 0) } }) })
    const swimmer = { root: new T.Group(), suit: { uniforms: { waterY: { value: 0 } } }, animate() {}, arms: [0, 1].map(() => ({ fingers: [0, 1, 2].map(() => [{ pos: V() }, { pos: V() }]) })) }
    if (target >= 40) scene.deepSafety = Object.assign(Object.create(DeepSafety.prototype), { diver: swimmer, unit: { handle: new T.Group(), prop: new T.Group() }, bar: V() })
    scene.drone = { root: new T.Group(), lens: new T.Group(), cord: new T.Mesh() }
    scene.teams = diveTeams(scene)
    // The share of contrast left at a distance, as in the water shader.
    const kept = (away: number) => {
      const past = max(0, away - 1), near = scene.sea.u.nearField.value
      return Math.exp(-(((past - near * min(1, past / max(.01, near))) * scene.teams.fog.value) ** (scene.sea.u.sandyShelf.value ? 2.08 : 1.48)))
    }
    const step = .5, looked = courses.map(() => waits.map(() => 0)), one = actor(), zoom = 1 / Math.tan(26 * PI / 180), [q, top, foot] = [V(), V(), V()]
    for (let now = movie.start; now < movie.finish; now += step) {
      movie.sample(scene.dive, now)
      scene.time = now - movie.start
      scene.render(0)
      scene.camera.updateMatrixWorld()
      const eye = scene.camera.position, onScreen = (v: T.Vector3) => { v.project(scene.camera); v.x *= w / h; return v }
      // Everyone else, from the crown to the fins, and the camera pod.
      const others = ([[scene.player.root, 1.35, -1.5], [scene.safety.root, .95, -1.55], [scene.deepSafety?.diver.root, .95, -1.45], [scene.drone.root, .3, -.25]] as [T.Object3D, number, number][])
        .filter(([root]) => root?.visible).map(([root, up, down]) => {
          root.updateMatrixWorld(true)
          top.set(0, up, 0).applyMatrix4(root.matrixWorld); foot.set(0, down, 0).applyMatrix4(root.matrixWorld)
          const middle = top.clone().lerp(foot, .5), r = .25 * zoom / middle.distanceTo(eye)
          return { who: root, middle, r, top: onScreen(top).clone(), foot: onScreen(foot).clone() }
        }).filter(o => o.top.z < 1 && o.foot.z < 1)
      courses.forEach((course, kind) => waits.forEach((wait, nth) => {
        course.follow(scene.dive.turnAt, scene.dive.best)
        let show = 0, touching = false
        const bodies: T.Vector3[][] = []
        for (const who of [0, 1]) {
          scubaBuddy(course, who, now - course.tour.from, now + wait, null, false, one)
          const away = one.root.distanceTo(eye), { x, y, z } = p.copy(one.root).project(scene.camera)
          for (const { who, middle } of others) {
            const d = middle.distanceTo(one.root)
            if (who === scene.player.root) nearestAthlete = min(nearestAthlete, d)
            else if (who !== scene.drone.root) nearestSafety = min(nearestSafety, d)
          }
          if (kind === 0 && nth === 0) {
            assert(one.root.distanceTo(scene.teams.scuba.cast[who].root) < 1e-6, 'Not where they are drawn')
            if (z < 1 && abs(x) < 1 && abs(y) < 1 && sinceTop(scene.dive)! > 0) assert(scene.teams.scuba.troupe.mesh.visible, 'In the picture but not drawn')
          }
          if (z > 1 || away < 2 || kept(away) < .2) continue
          let room = Infinity
          bodies[who] = []
          for (const along of [.75, .4, 0, -.45, -.85, -1.2]) {
            onScreen(q.set(0, along, 0).applyQuaternion(one.turn).add(one.root))
            if (abs(q.x) > w / h || abs(q.y) > 1) continue
            bodies[who].push(q.clone().setZ(.3 * zoom / away))
            for (const { top, foot, r } of others) {
              const dx = foot.x - top.x, dy = foot.y - top.y, k = min(1, max(0, ((q.x - top.x) * dx + (q.y - top.y) * dy) / (dx * dx + dy * dy || 1)))
              room = min(room, hypot(q.x - top.x - dx * k, q.y - top.y - dy * k) - r - .17 * zoom / away)
            }
          }
          if (room < 0) touching = true
          const free = screen ? x > -.94 && x < .60 && y > -.60 && y < .36 : x > -.56 && x < .80 && y > -.72 && y < .66
          if (room < .02 || !free) continue
          const [nose, fins] = [.75, -1.2].map(along => onScreen(q.set(0, along, 0).applyQuaternion(one.turn).add(one.root)).clone())
          const part = (v: number) => min(1, max(0, v))
          show = max(show, part((hypot(nose.x - fins.x, nose.y - fins.y) * 360 - 30) / 70) * part((kept(away) - .15) / .3))
        }
        if (touching) return
        looked[kind][nth] += show * step
        if (show < .3 || !bodies[0]?.length || !bodies[1]?.length) return
        pictures++
        const [here, there] = bodies, on = here.filter(v => there.some(u => hypot(u.x - v.x, u.y - v.y) < v.z)).length
        if (on >= 3) hidden++
      }))
    }
    return looked.map(each => min(...each))
  })
  const row = seen[0].map((wide, kind) => [wide, seen[1][kind]])
  sightings.push(`${name} ${row.map(pair => pair.map(v => v.toFixed(1)).join('/')).join(' ')}`)
  seconds.split(' ').forEach((least, kind) => least.split('/').forEach((wanted, screen) => {
    if (row[kind][screen] < +wanted) short.push(`${name}, meeting ${kind}, ${screen ? 'phone' : 'wide'}: ${row[kind][screen].toFixed(1)} s, wanted ${wanted}`)
  }))
}
console.log('Seconds of a proper look, wide/phone, four meetings ·', sightings.join(' · '), `· ${nearestAthlete.toFixed(1)} m from the athlete, ${nearestSafety.toFixed(1)} m from a safety diver, buddies one behind the other in ${(100 * hidden / pictures).toFixed(1)} % of the pictures`)
assert.deepEqual(short, [], 'Hardly seen')
assert(hidden / pictures < .03, 'One buddy hides the other')
assert(nearestAthlete > 3.2 && nearestSafety > 1.9, 'Too close to the competition')

// Swimming over for a visit: room to pass, and a way home round them.
for (const id of teamSites) {
  const around = berth(lineTeam(id, floor(id, range('CWT', sites[id].limit)[1]))!)
  for (let k = 0; k < 16; k++) for (const r of [3.12, 5.5, 9]) {
    const d = new Dive({ code: 'CWT', site: sites[id], target: 10 }), s: any = d.drift = new SurfaceSwim(d)
    Object.assign(s, { neighbours: around, x: around.x + r * sin(k * PI / 8), z: around.z + r * cos(k * PI / 8), away: 1, age: 9, heading: k, gaze: k })
    s.returnHome()
    for (let i = 0; i < 60 * 60 && !s.done; i++) {
      const [x, z] = [s.x, s.z]
      s.advance(1 / 60, false, 0)
      assert(hypot(s.x - around.x, s.z - around.z) > around.r - .01, 'Swims home through the other team')
      assert(hypot(s.x - x, s.z - z) * 60 < 2.4)
    }
    assert(s.done && hypot(s.x - s.homeX, s.z - s.homeZ) < .01, 'Never got home')
  }
  const d = new Dive({ code: 'CWT', site: sites[id], target: 10 }), s: any = d.drift = new SurfaceSwim(d)
  s.neighbours = around
  let yaw = Math.atan2(around.x - s.x, around.z - s.z), near = Infinity
  for (let i = 0; i < 60 * 25; i++) { yaw = s.advance(1 / 60, true, yaw); near = min(near, hypot(s.x - around.x, s.z - around.z)) }
  assert(near > around.r - .06 && near < around.r + 1, 'Cannot visit the other float')
  assert.equal(detour(1, 5, 1, -1, around), undefined, 'A detour around nobody')
}
{
  // The towed float gives way, then finds its place again.
  const w = company(30, 15, both(30)), { teams } = w
  teams.update(1)
  const at = () => [0, 2].map(i => teams['gear'].data[tackle.marker * 8 + 4 + i])
  const [x, z] = at(), swim: any = w.dive.drift = new SurfaceSwim(w.dive)
  let near = Infinity, step = 0, before = [x, z]
  for (let i = 0; i < 400; i++) {
    Object.assign(swim, { heading: 0, x, z: z - 3 + i / 60 })
    teams.update(1 + i / 60)
    const now = at()
    near = min(near, hypot(now[0] - swim.x, now[1] - swim.z)); step = max(step, hypot(now[0] - before[0], now[1] - before[1]) * 60)
    before = now
  }
  assert(near > .55 && step < 4, `Swam over the marker, ${near.toFixed(2)} m, ${step.toFixed(1)} m/s`)
  assert.deepEqual(swim.neighbours, berth(teams.crew.team))
}

// Shore divers tow a flag. From the countdown to the last signal it keeps
// away from both buoys, on a line of a believable length.
let flag = Infinity
for (const id of [30, 31, 70]) for (const visit of kinds(id)) for (const target of range('CWT', sites[id].limit).filter(target => reached(id, target))) {
  const w = calm(company(id, target, visit, { low: true })), movie = timeline(publicDemo({ code: 'CWT', site: id, target, system: 'AIDA' }))
  const other = w.teams.crew?.team, name = `${sites[id].name} ${target} m, visit ${visit}`
  let before: number[] | null = null
  for (let now = movie.start; now < movie.finish; now += .25) {
    movie.sample(w.dive, now)
    w.teams.update(now + 30)
    const [x, z] = [0, 2].map(i => w.teams['gear'].data[tackle.marker * 8 + 4 + i]), leader = w.teams.scuba.cast[0].root
    flag = min(flag, hypot(x, z))
    assert(hypot(x, z) > 5.6, `Flag at the competition buoy: ${name} at ${now}`)
    assert(!other || hypot(x - other.x, z - other.z) > 2.5, `Flag in the other line: ${name} at ${now}`)
    assert(hypot(x - leader.x, z - leader.z) < 2 - leader.y, `Towed on too long a line: ${name} at ${now}`)
    if (before) assert(hypot(x - before[0], z - before[1]) < .25 * .9, `Flag jumps: ${name} at ${now}`)
    before = [x, z]
  }
}
console.log(`Towed flags stay ${flag.toFixed(1)} m from the competition buoy`)

// The processor’s share of a frame, with everyone in the picture.
{
  const w = company(9, 15, 0), { teams } = w
  w.camera.position.set(3, -5, 14)
  w.camera.lookAt(-4.5, -6, -4)
  w.player.root.position.set(20, -40, 0)
  w.dive.phase = 'down'
  teams.update(0)
  const spent: number[] = []
  for (let i = 0; i < 1500; i++) {
    w.dive.t = i / 60
    const t = performance.now()
    teams.update(i / 60)
    spent.push(performance.now() - t)
  }
  assert(teams.scuba.troupe.mesh.geometry.instanceCount + teams.crew.troupe.mesh.geometry.instanceCount >= 4)
  assert(teams.scuba.exhaust.count > 8 && w.scene.getObjectByName('Dive floats').visible)
  spent.sort((x, y) => x - y)
  const typical = spent[spent.length >> 1]
  console.log('Update', typical.toFixed(3), 'ms typical ·', spent[Math.floor(spent.length * .98)].toFixed(3), 'ms at the 98th percentile')
  assert(typical < 1, 'Dive teams take ' + typical + ' ms a frame')
}
console.log('Dive teams · company, replay, clearance, motion, geometry, sightings, surface swims and cost OK')
