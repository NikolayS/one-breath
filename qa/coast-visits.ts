// bun qa/coast-visits.ts [--report] [--site=31]
// Forty ordinary dives at each coast site in California, through the lens of
// the game. Most are quiet, a large animal or a pair of divers is an event, and
// nobody swims through anybody.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Dive, range } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { diveTeams } from '../src/dive-teams.ts'
import { reefAround } from '../src/night-plan.ts'
import { nightTeams } from '../src/night-teams.ts'
import { landmarks } from '../src/landmarks.ts'
import { fishSchool } from '../src/fish-school.ts'
import { Sea, V } from '../src/ocean.ts'
import { chance } from '../src/team-plan.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { hypot, max, min, exp } = Math
export const coast = [30, 31, 39, 70]
const only = process.argv.find(a => a.startsWith('--site='))?.slice(7), report = process.argv.includes('--report')
// What a player notices from across the water, in metres of body.
const large = /leopard shark|sea lion|harbor seal|sea bass|devil rays/i
const kindOf = (name: string) => /sea lion/i.test(name) ? 'sea lion' : /seal/i.test(name) ? 'harbour seal' : /shark/i.test(name) ? 'leopard shark' : /bass/i.test(name) ? 'sea bass' : 'devil rays'

export function outing(site: number, code: string, target: number, company: object | undefined, dusk = 0, [w, h] = [1280, 720]) {
  const world: any = cameraScene(0), scene = new T.Scene(), sea = Object.create(Sea.prototype), shelf = site === 31 || site === 70
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, laneA: { value: V() }, fade: { value: 0 }, sandyShelf: { value: Number(shelf) }, tint: { value: new T.Color() }, abyss: { value: new T.Color() },
    fog: { value: (shelf ? 1.42 : 1.96) / sites[site].vis }, nearField: { value: 0 }, dusk: { value: dusk } }
  sea.update = () => {}
  sea.reefMaterial = () => new T.ShaderMaterial()
  sea.mat = () => new T.ShaderMaterial({ fragmentShader: '', uniforms: {} })
  const log = publicDemo({ code, site, target, system: 'AIDA' }), movie = timeline(log)
  Object.assign(world, { scene, sea, low: true, w, h, state: { ...world.state, logs: [] },
    dive: Object.assign(new Dive({ code, target, site: sites[site], perks: log.kit, breath: log.breath, system: log.system }), { company }) })
  world.host.clientWidth = w; world.host.clientHeight = h
  world.camera.aspect = w / h
  world.camera.updateProjectionMatrix()
  world.shadows = [V(), V(), V(), V()]
  world.sandHeading = Array.from({ length: 4 }, () => new T.Vector2())
  landmarks(world)
  fishSchool(world)
  world.teams = nightTeams(world) ?? diveTeams(world)
  // The ground under a swimmer: the sand, or the highest rock within reach.
  const { roof } = reefAround(world), bed = (x: number, z: number) => min(...[[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]].map(([dx, dz]) => roof(x + dx, z + dz)))
  return { world, movie, bed }
}

const m = new T.Matrix4(), inverse = new T.Matrix4(), p = V(), q = V()
const shown = (o: T.Object3D | null): boolean => !o || (o.visible && shown(o.parent))
// The large animals that are drawn, one entry each.
export function animals(scene: T.Scene) {
  const found: { name: string, at: T.Vector3, pose: T.Matrix4, half: number[], centre: number }[] = []
  scene.traverse((o: any) => {
    const size = o.userData.girth ?? o.userData.body
    if (!size || !large.test(o.name) || !shown(o)) return
    o.updateWorldMatrix(true, false)
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      const pose = new T.Matrix4()
      if (o.isInstancedMesh) { o.getMatrixAt(i, pose); pose.premultiply(o.matrixWorld) } else pose.copy(o.matrixWorld)
      found.push({ name: kindOf(o.name), at: V().setFromMatrixPosition(pose), pose, half: size.half, centre: size.centre ?? 0 })
    }
  })
  return found
}
// Where a diver is, from the knees to the crown, and how far that is from the
// skin of an animal.
function gap(one: ReturnType<typeof animals>[number], root: T.Vector3, turn: T.Quaternion) {
  let near = Infinity
  inverse.copy(one.pose).invert()
  const sx = p.setFromMatrixColumn(one.pose, 0).length()
  for (const up of [-1.2, -.8, -.4, 0, .4, .8]) {
    p.set(0, up, 0).applyQuaternion(turn).add(root).applyMatrix4(inverse)
    const x = p.x - one.centre, r = hypot(x / one.half[0], p.y / one.half[1], p.z / one.half[2])
    near = min(near, r < 1e-6 ? -1 : hypot(x, p.y, p.z) * (1 - 1 / r) * sx - .2)
  }
  return near
}

export interface Meetings { [who: string]: { seconds: number, near: number } }
const step = .25
// One dive from the countdown to the last signal: who comes into view, and how
// close anybody gets to anybody.
export function dive(site: number, code: string, target: number, company: object | undefined, dusk: number, wait: number, screen?: [number, number]) {
  const { world, movie, bed } = outing(site, code, target, company, dusk, screen), met: Meetings = {}
  const track: string[] = [], touch = { gap: Infinity, who: '' }, height = { low: Infinity, high: -Infinity, close: 0, all: 0 }
  world.time = 0
  world.teams?.update(0)
  const kept = (away: number, share: number) => {
    const past = max(0, away - 1), near = world.sea.u.nearField.value
    return exp(-(((past - near * min(1, past / max(.01, near))) * world.sea.u.fog.value * share) ** (world.sea.u.sandyShelf.value ? 2.08 : 1.48)))
  }
  const frustum = new T.Frustum()
  const see = (who: string, at: T.Vector3) => {
    const away = at.distanceTo(world.camera.position)
    if (world.camera.position.y > -.05 || !frustum.containsPoint(at) || kept(away, .8) < .15) return false
    const one = met[who] ??= { seconds: 0, near: Infinity }
    one.near = min(one.near, away)
    return true
  }
  for (let now = -3; now < movie.finish + 6; now += step) {
    movie.sample(world.dive, now)
    world.time = now + wait
    world.render(0)
    world.teams?.update(now + wait)
    world.camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(m.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse))
    const here = animals(world.scene), seen = new Set<string>()
    for (const one of here) if (see(one.name, one.at)) seen.add(one.name)
    for (const { name, at } of here) if (now >= 0) track.push(name + at.toArray().map(v => v.toFixed(2)))
    const teams = world.teams, pair = teams?.scuba?.cast ?? teams?.cast ?? [], crew = teams?.crew?.cast ?? []
    for (const one of pair) if (see('scuba', one.root)) seen.add('scuba')
    for (const one of crew) if (see('freedivers', one.root)) seen.add('freedivers')
    for (const who of seen) met[who].seconds += step
    // By day the pair follows the bottom, once under way and until the end.
    if (teams?.scuba) for (const { root } of pair) {
      const up = root.y + bed(root.x, root.z)
      height.low = min(height.low, up); height.high = max(height.high, up)
      height.all++; if (up < 2.2) height.close++
    }
    const people: [string, T.Vector3, T.Quaternion][] = [['the athlete', world.player.root.position, world.player.root.quaternion], ...pair.map((o: any) => ['a scuba diver', o.root, o.turn] as any), ...crew.map((o: any) => ['a freediver', o.root, o.turn] as any)]
    if (world.safety.root.visible) people.push(['the safety diver', world.safety.root.position, world.safety.root.quaternion])
    for (const one of here) for (const [who, root, turn] of people) {
      if (root.distanceTo(one.at) > 5) continue
      const g = gap(one, q.copy(root), turn)
      if (g < touch.gap) Object.assign(touch, { gap: g, who: `${one.name} and ${who} at ${now.toFixed(2)} s, ${code} ${target} m` })
    }
  }
  for (const who in met) if (met[who].seconds < 1) delete met[who]
  return { met, touch, height, track, second: !!world.teams?.crew }
}

// An ordinary player: mostly bifins, 10 to 20 m, every third dive after dark.
export const plan = (site: number, n: number) => {
  const dusk = n % 3 === 2 ? 1 : 0, code = ['CWTB', 'CWT', 'CWTB', 'FIM', 'CWT', 'CNF', 'CWTB'][n % 7], [lo, hi] = range(code, sites[site].limit)
  const target = max(lo, min(hi, [10, 15, 12, 20, 10, 18, 15, 10, 14, 20][n % 10]))
  return { dusk, code, target, wait: 8 + 40 * chance(n, site + 500), night: Math.floor(n / 3) }
}
const animal = (met: Meetings) => Object.keys(met).filter(k => !['scuba', 'freedivers'].includes(k))
if (import.meta.main) {
  const problems: string[] = []
  for (const site of coast.filter(id => !only || +only === id)) {
    let touching = { gap: Infinity, who: '' }, low = Infinity, high = -Infinity, close = 0, all = 0
    const dives = Array.from({ length: 40 }, (_, n) => {
      const { dusk, code, target, wait, night } = plan(site, n)
      const out = dive(site, code, target, { visit: n, ...dusk && { night, season: true } }, dusk, wait)
      if (out.touch.gap < touching.gap) touching = out.touch
      low = min(low, out.height.low); high = max(high, out.height.high); close += out.height.close; all += out.height.all
      return { dusk, met: out.met, second: out.second }
    })
    const day = dives.filter(d => !d.dusk), dark = dives.filter(d => d.dusk)
    const count = (list: typeof dives, test: (m: Meetings) => boolean) => list.filter(d => test(d.met)).length
    const big = (m: Meetings) => animal(m).length > 0, two = (m: Meetings) => animal(m).length > 1, quiet = (m: Meetings) => !Object.keys(m).length
    const each = (who: string) => {
      const all = dives.flatMap(d => d.met[who] ?? [])
      return all.length ? `${who} ${all.length} dives, ${(all.reduce((s, a) => s + a.seconds, 0) / all.length).toFixed(0)} s in view, nearest ${min(...all.map(a => a.near)).toFixed(1)} m (typical ${all.map(a => a.near).sort((a, b) => a - b)[all.length >> 1].toFixed(1)})` : ''
    }
    const text = [`${sites[site].name} (${site})`, `40 dives, ${day.length} by day and ${dark.length} at night`,
      `large animal on ${count(dives, big)} (day ${count(day, big)}, night ${count(dark, big)}), two kinds on ${count(dives, two)}`,
      `scuba pair on ${count(day, m => !!m.scuba)} of ${day.length} days and ${count(dark, m => !!m.scuba)} of ${dark.length} nights`,
      `a second float on ${dives.filter(d => d.second).length} of ${day.length} days`, `quiet ${count(dives, quiet)}`,
      ...['leopard shark', 'devil rays', 'sea lion', 'harbour seal', 'sea bass', 'scuba', 'freedivers'].map(each).filter(Boolean),
      `closest pass ${touching.gap.toFixed(2)} m (${touching.who || 'nobody'})`, `scuba by day ${low.toFixed(1)} to ${high.toFixed(1)} m above the sand or rock, under 2.2 m for ${(100 * close / all).toFixed(0)} %`]
    console.log(text.join('\n  '))
    const demand = (ok: boolean, message: string) => { if (!ok) problems.push(sites[site].name + ': ' + message) }
    // A shared demo and the broadcast still show both, clear of one another.
    // At the Cove the reef lies 8 m below the 10 m line, too far for the pair.
    const demo = dive(site, 'CWT', site === 30 ? 15 : 10, { visit: 0, night: -1, tour: true }, 0, 0)
    console.log('  demo: ' + Object.entries(demo.met).map(([who, m]) => `${who} ${m.seconds.toFixed(0)} s`).join(', ') + `, closest pass ${demo.touch.gap.toFixed(2)} m`)
    demand(animal(demo.met).length > 0 && !!demo.met.scuba, 'a demo without its animal or its pair')
    demand(demo.touch.gap > .3, `${demo.touch.gap.toFixed(2)} m in the demo between ${demo.touch.who}`)
    // The animals of a dive are where they were when it is watched again later.
    const n = dives.findIndex(d => !d.dusk && big(d.met)), { code, target } = plan(site, n)
    const [live, replay] = [11, 400].map(wait => dive(site, code, target, { visit: n }, 0, wait).track)
    demand(live.length > 20 && live.join() === replay.join(), 'a replay with its animals elsewhere')
    demand(count(dives, big) >= 6 && count(dives, big) <= 16, `a large animal on ${count(dives, big)} of 40 dives`)
    // The giant sea bass is the rarest of them. It came on 8 dives before.
    demand(site !== 39 || count(dives, big) < 8, `a sea bass on ${count(dives, big)} of 40 dives, no rarer than before`)
    demand(count(dives, two) <= 2, `two kinds of animal on ${count(dives, two)} dives`)
    demand(count(day, m => !!m.scuba) >= 3 && count(day, m => !!m.scuba) <= 8, `scuba divers on ${count(day, m => !!m.scuba)} of ${day.length} days`)
    demand(count(dark, m => !!m.scuba) >= 2 && count(dark, m => !!m.scuba) <= 5, `the night pair on ${count(dark, m => !!m.scuba)} of ${dark.length} nights`)
    demand(dives.filter(d => d.second).length <= 8, `a second float on ${dives.filter(d => d.second).length} days`)
    demand(count(dives, quiet) >= 18, `only ${count(dives, quiet)} quiet dives`)
    demand(touching.gap > .3, `${touching.gap.toFixed(2)} m between ${touching.who}`)
    demand(low > .25 && high < 3.2 && close / all > .85, `scuba divers ${low.toFixed(1)} to ${high.toFixed(1)} m above the bottom, close to it for ${(100 * close / all).toFixed(0)} %`)
  }
  if (!report) assert.deepEqual(problems, [], 'The coast is too busy')
  else if (problems.length) console.log('\nNot yet:\n  ' + problems.join('\n  '))
}
