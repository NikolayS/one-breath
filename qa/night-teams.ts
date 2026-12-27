// bun qa/night-teams.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { diveTeams } from '../src/dive-teams.ts'
import { diveLight, diveLightMix } from '../src/dive-lights.ts'
import { net, nightDiver, type NightTeams, nightTeams } from '../src/night-teams.ts'
import { huntingGround, lobsterSeason, nightNote, nightSites, outAtNight, reefAround, waiting } from '../src/night-plan.ts'
import { scubaDiver } from '../src/team-figure.ts'
import { bone, legStep } from '../src/team-motion.ts'
import { sinceTop, type Company } from '../src/team-plan.ts'
import { Dive } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { ambientDusk } from '../src/head-torch.ts'
import { landmarks } from '../src/landmarks.ts'
import { common, Sea, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { bloom, shaft } from './torch-sight.ts'

const { hypot, max, min, abs, PI } = Math
const p = V(), q = V(), deg = 180 / PI, reserves = [30, 31, 39]
interface Setting { low?: boolean, code?: string, dusk?: number }
function stage(id: number, target: number, { low = true, code = 'CWT', dusk = 1 }: Setting = {}): any {
  const site = sites[id], sea = Object.create(Sea.prototype), shelf = id === 31 || id === 70
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, sandyShelf: { value: Number(shelf) }, tint: { value: new T.Color() }, abyss: { value: new T.Color() },
    fog: { value: (shelf ? 1.42 : 1.96) / site.vis }, nearField: { value: 0 }, dusk: { value: dusk } }
  sea.reefMaterial = () => new T.ShaderMaterial({ uniforms: { ...sea.u } })
  const camera = new T.PerspectiveCamera(52, 16 / 9, .022, 160)
  const w: any = { scene: new T.Scene(), sea, low, h: 720, camera, player: { root: new T.Group() }, state: {}, dive: new Dive({ code, target, site }) }
  landmarks(w)
  return w
}
function night(id: number, target: number, company: Partial<Company> = {}, setting: Setting = {}): { w: any, teams: NightTeams } {
  const w = stage(id, target, setting)
  w.dive.company = { visit: 0, night: 0, season: false, ...company }
  const teams = nightTeams(w)
  assert(teams, 'Nobody out at ' + sites[id].name)
  return { w, teams }
}
const dry = (id: number, dusk = 1) => ({ scene: new T.Scene(), sea: { u: { dusk: { value: dusk } } }, state: {} as any, dive: new Dive({ code: 'CWT', target: 10, site: sites[id] }) })

// The season follows the rule of the state, by the clock in California.
{
  const open = (iso: string) => lobsterSeason(new Date(iso))
  // 2 October 2026, 6 p.m., until the last minute of 17 March 2027.
  assert(!open('2026-10-03T00:59:00Z') && open('2026-10-03T01:00:00Z'), 'Opens at the wrong hour')
  assert(open('2027-03-18T06:59:00Z') && !open('2027-03-18T07:00:00Z'), 'Closes at the wrong hour')
  // The season before that ended with 18 March 2026.
  assert(open('2026-03-19T06:59:00Z') && !open('2026-03-19T07:00:00Z'))
  // An October that begins on a Wednesday opens in September.
  assert(!open('2025-09-27T00:59:00Z') && open('2025-09-27T01:00:00Z'))
  assert(open('2026-12-25T12:00:00Z') && open('2027-01-01T07:30:00Z') && !open('2026-07-04T12:00:00Z'))
}

// Who is out. The first night always finds company, most others are quiet, and
// by day, at dusk and in other seas nothing here is built.
for (const id of nightSites) {
  const nights = Array.from({ length: 24 }, (_, n) => outAtNight(id, n)), share = nights.filter(Boolean).length / 24
  assert(nights[0] && share >= .2 && share <= .34, `${sites[id].name}: ${share}`)
  assert(!outAtNight(id, -1), 'Company in a replay from before')
  for (const dusk of [0, ambientDusk(sites[id], 'Dusk')]) assert.equal(nightTeams(dry(id, dusk)), undefined)
  assert(ambientDusk(sites[id], 'Low light') > .7)
}
for (let id = 0; id < sites.length; id++) if (!nightSites.includes(id)) assert.equal(nightTeams(dry(id)), undefined)
{
  const quiet = [0, 1, 2, 3, 4, 5].find(n => !outAtNight(30, n))!, w = stage(30, 15)
  w.dive.company = { visit: 2, night: quiet }
  const before = w.scene.children.length
  assert.equal(nightTeams(w) ?? diveTeams(w), undefined)
  assert(w.scene.children.length === before && !w.sea.diveLights, 'Built something on a quiet night')
  // Nights are counted apart from days, each place for itself.
  const again = stage(30, 15)
  again.state.logs = [{ site: 30, company: { visit: 0 } }, { site: 30, company: { visit: 1 } }, { site: 31, company: { visit: 0, night: 0 } }]
  const first = nightTeams(again)!
  assert.deepEqual([first.company.visit, first.company.night], [2, 0], 'Two dives by day used up the first night')
  assert.equal(first.company, again.dive.company)
  // Whoever is there stays for the next dive from the same buoy.
  const next = stage(30, 15)
  next.state.logs = [{ site: 30, company: { visit: 0, night: 0 } }]
  assert.equal(nightTeams(next, { company: { visit: 5, night: 4 } })!.company.night, 4)
  const later = stage(30, 15)
  later.state.logs = [...Array.from({ length: 4 }, (_, night) => ({ site: 30, company: { visit: night, night } }))]
  assert.equal(nightTeams(later)!.company.night, 4)
}

// Nothing is taken in the reserves, whatever a log says. Lobster divers
// are found at one place outside them, and only while the season is open.
const has = (teams: NightTeams, kind: number) => {
  const coat = teams.troupe.mesh.geometry.getAttribute('coat')
  for (let i = 0; i < coat.count; i++) if (coat.getX(i) === kind) return true
  return false
}
assert(!reserves.includes(huntingGround))
for (const id of reserves) {
  const { teams } = night(id, 15, { season: true })
  assert(!teams.plan.hunting && !has(teams, net), 'Catch gear in the reserve at ' + sites[id].name)
  assert(teams.bones.every(b => !b.fitted[bone.hair]))
  for (let c = 0; c < 200; c += .25) for (const who of [0, 1]) assert.equal(teams.plan.grab(who, c - 60, c), 0, 'Reached for an animal')
  const w = stage(id, 15)
  assert.equal(nightTeams(w)!.company.season, undefined)
  assert(/no-take|only look/i.test(nightNote(id, false)) && !/lobster/i.test(nightNote(id, true)), nightNote(id, true))
}
{
  assert(!has(night(huntingGround, 10, { season: false }).teams, net), 'Hunts out of season')
  const { teams } = night(huntingGround, 10, { season: true }), w = stage(huntingGround, 10)
  assert(teams.plan.hunting && has(teams, net))
  assert.equal(nightTeams(w)!.company.season, lobsterSeason())
  let reached = 0
  for (let c = 0; c < 200; c += .1) { assert.equal(teams.plan.grab(0, waiting, c), 0); reached = max(reached, teams.plan.grab(1, waiting, c)) }
  assert(reached > .99)
  // Once while the athlete is near the bottom to see it.
  assert(teams.plan.grab(1, teams.plan.near + 1, 50) > .99)
}

// The same night in a replay, from any moment. The reef of the Low setting
// has fewer boulders, so there they may hang a little lower or higher.
for (const [id, target] of [[30, 15], [31, 20], [70, 10], [39, 15], [39, 20]]) {
  const wait = 17.34, movie = timeline(publicDemo({ code: 'CWT', site: id, target, system: 'AIDA' })), marks: number[][] = [], times: number[] = []
  const live = night(id, target, { season: true })
  const places = (teams: NightTeams) => [...teams.bones.flatMap(b => [bone.pelvis, bone.head, bone.hand, bone.tip].flatMap(i => b.at[i].toArray())), ...teams.lamps.flatMap(l => l.way.toArray())]
  live.w.dive.phase = 'ready'
  for (let t = 0; t < wait - 3; t += .5) live.teams.update(t)
  for (let at = movie.start; at < movie.finish; at += .37) { movie.sample(live.w.dive, at); live.teams.update(at + wait); times.push(at); marks.push(places(live.teams)) }
  assert(abs(live.w.dive.company.lead - wait) < .011, 'Lost the moment of official top')
  const saved = JSON.parse(JSON.stringify(live.w.dive.company)), film = night(id, target, saved), high = night(id, target, saved, { low: false })
  let drift = 0
  for (let k = 0; k < times.length; k++) {
    const i = k * 17 % times.length
    for (const { w, teams } of [film, high]) { movie.sample(w.dive, times[i]); teams.update(400 - k) }
    places(film.teams).forEach((n, j) => assert(abs(n - marks[i][j]) < .02, `Not the same night at ${times[i].toFixed(1)} s`))
    live.teams.cast.forEach((_, who) => { drift = max(drift, film.teams.cast[who].root.distanceTo(high.teams.cast[who].root)) })
  }
  assert(drift < .9, `${sites[id].name} on Low is ${drift.toFixed(2)} m off`)
}

// How they move, how far they keep from the reef, from each other and
// from the line, and where the light goes.
// Over the canyon the bottom is far below, and nobody hangs in mid-water there.
for (const target of [30, 60]) assert(!nightTeams(stage(31, target)), 'A pair in open water over the canyon')
const dives: [number, number, string?][] = [[30, 15], [30, 10], [30, 15, 'CNF'], [30, 15, 'FIM'], [30, 10, 'FIM'], [31, 10], [31, 20], [31, 25], [39, 10], [39, 15], [39, 20], [70, 10]]
const pace: string[] = []
for (const [id, target, code = 'CWT'] of dives) {
  const { w, teams } = night(id, target, { season: true }, { code }), { plan } = teams, reef = reefAround(w), step = 1 / 20
  const movie = timeline(publicDemo({ code, site: id, target, system: 'AIDA' })), name = `${sites[id].name} ${target} m ${code}`
  const most = { speed: 0, rise: 0, turn: 0, beam: 0, wrist: 0 }, least = { apart: 99, line: 99, reef: 99, athlete: 180 }
  const last = teams.cast.map(() => ({ at: V(), turn: new T.Quaternion(), way: V() }))
  let missed = 0, frames = 0
  for (let t = -45; t < movie.finish + 40; t += step, frames++) {
    if (t < movie.start) w.dive.phase = 'ready'; else movie.sample(w.dive, min(t, movie.finish))
    w.dive.presentation = max(0, t - movie.finish)
    const since = sinceTop(w.dive), depth = -(w.dive.depth || 0)
    teams.update(t + 60)
    teams.cast.forEach((one, who) => {
      const lamp = teams.lamps[who], was = last[who], { at } = teams.bones[who]
      if (frames) {
        most.speed = max(most.speed, hypot(one.root.x - was.at.x, one.root.z - was.at.z) / step)
        most.rise = max(most.rise, abs(one.root.y - was.at.y) / step)
        most.turn = max(most.turn, one.turn.angleTo(was.turn) * deg / step)
        most.beam = max(most.beam, lamp.way.angleTo(was.way) * deg / step)
      }
      was.at.copy(one.root); was.turn.copy(one.turn); was.way.copy(lamp.way)
      missed += lamp.way.angleTo(p.copy(plan.aim(who, since ?? waiting, t + 60, q)).sub(lamp.at)) * deg
      // The beam leaves the hand that is drawn, and the wrist can do it.
      most.wrist = max(most.wrist, p.copy(at[bone.hand]).sub(at[bone.forearm]).angleTo(lamp.way) * deg)
      assert(abs(lamp.at.distanceTo(at[bone.hand]) - .158 * teams.bones[who].size) < .004, 'A torch out of hand')
      least.line = min(least.line, hypot(one.root.x, one.root.z + .49))
      // Nobody shines into the face of a freediver close by.
      if (since !== null && since > 0) {
        p.set(.4, depth, -.3).sub(lamp.at)
        if (p.length() < 6) least.athlete = min(least.athlete, p.angleTo(lamp.way) * deg)
      }
      if (frames % 10 === 0) for (const i of [bone.pelvis, bone.head, bone.hand, bone.hand + 3, bone.forearm, bone.shin, bone.shin + legStep, bone.tip, bone.tip + legStep])
        least.reef = min(least.reef, at[i].y + reef.roof(at[i].x, at[i].z))
    })
    least.apart = min(least.apart, teams.cast[0].root.distanceTo(teams.cast[1].root))
  }
  const text = `${name}: ${[...Object.entries(most), ...Object.entries(least)].map(([k, v]) => k + ' ' + v.toFixed(2)).join(', ')}, off by ${(missed / frames / 2).toFixed(1)}°`
  pace.push(text)
  assert(most.speed < .70 && most.rise < .42 && most.turn < 80 && most.beam < 110, text)
  assert(most.wrist < 100 && missed / frames / 2 < 6, text)
  assert(least.apart > 1.7 && least.line > 3.2 && least.reef > (plan.hunting ? .12 : .8) && least.athlete > 20, text)
}
console.log(pace.join('\n'))

// Night kit on the figure of the day, with nothing left over from it.
for (const low of [true, false]) for (const hunting of [false, true]) {
  const day = scubaDiver(low), g = nightDiver(low, hunting), tie = g.getAttribute('tie'), used = new Set(g.index!.array)
  const extra = (g.index!.count - day.index!.count) / 3
  assert(extra < 340, `${extra} more triangles than by day`)
  let torch = 0
  for (const i of used) { if (tie.getX(i) === bone.rig) torch++; assert(tie.getX(i) !== bone.snorkel && (hunting || tie.getX(i) !== bone.hair)) }
  assert(torch > 30 && max(...used) < tie.count)
  for (const name of ['position', 'normal']) assert(g.getAttribute(name).array.every(Number.isFinite))
}

// Every material that shares the light of the scene hears of the torches
// once, also one that is made later. By day none of them changes.
{
  const lit = (w: any) => { const list = new Set<T.ShaderMaterial>(); w.scene.traverse(o => { for (const m of [o.material].flat()) if (m?.uniforms?.sandyShelf === w.sea.u.sandyShelf) list.add(m) }); return [...list] }
  const { w, teams } = night(30, 15), materials = lit(w)
  assert(materials.length > 5 && materials.every(m => m.defines.DIVE_LIGHTS === 1 && m.uniforms.lampAt === teams.lights.shared.lampAt))
  // Figures and bubbles take the light themselves. The shared code would add it twice.
  for (const { material } of [teams.troupe.mesh, teams.exhaust.points]) assert(material.defines.OWN_DIVE_LIGHT && material.fragmentShader.includes('+=diveLight(P,'))
  // Near blades and pictured plants, low algae among them, have a shader each.
  const plants = materials.find(m => m.fragmentShader.includes('void pictured(){'))!.fragmentShader
  for (const part of plants.slice(plants.indexOf('void pictured(){')).split('void main(){')) assert(part.includes('diveLight(P,'), 'A torch leaves plants dark')
  const late = new T.ShaderMaterial({ uniforms: { ...w.sea.u } })
  w.sea.diveLights.attach(late)
  const { version } = late
  w.sea.diveLights.attach(late)
  assert(late.defines.DIVE_LIGHTS && late.version === version, 'Compiled twice')
  const other = new T.ShaderMaterial({ uniforms: { sandyShelf: { value: 0 } } })
  w.sea.diveLights.attach(other)
  assert(!other.defines.DIVE_LIGHTS)
  const day = stage(30, 15, { dusk: 0 })
  day.dive.company = { visit: 0 }
  assert(diveTeams(day) && !day.sea.diveLights && lit(day).every(m => !m.defines.DIVE_LIGHTS), 'Daylight pays for the night')
  assert(common.includes(diveLight) && common.includes(diveLightMix))
  // Kelp cuts the shared code before the part that needs derivatives.
  assert(!common.slice(0, common.indexOf('vec3 waterBackdrop(')).includes('dFdx'))
}

// A fair chance to meet them: how long a torch or a diver is clear in the
// default picture, away from the readouts and buttons and from the
// athlete, on a wide screen and on a phone. The pair is down on the reef. From
// the 10 m line at the Cove that is too far to see more than their light.
const sightings: string[] = [], hints: string[] = [], glances: string[] = [], faint: string[] = []
const views: [site: number, target: number, wide: number, phone: number, code?: string][] = [
  [30, 15, 7, 6], [30, 15, 9.5, 8, 'CNF'], [30, 15, 8.5, 7.5, 'FIM'], [31, 10, 8, 7], [31, 15, 9, 7], [31, 20, 5.5, 2.5], [31, 25, 9, 4],
  [39, 10, 10, 7], [39, 15, 13.5, 10], [39, 20, 8, 4], [70, 10, 6, 5], [70, 10, 8, 8, 'FIM']]
for (const [id, target, wide, phone, code = 'CWT'] of views) for (const [w, h, wanted] of [[1280, 720, wide], [390, 844, phone]]) {
  const scene: any = cameraScene(0), movie = timeline(publicDemo({ code, site: id, target, system: 'AIDA' })), other = stage(id, target, { code })
  scene.w = scene.host.clientWidth = w; scene.h = scene.host.clientHeight = h
  scene.camera.aspect = w / h
  scene.camera.updateProjectionMatrix()
  Object.assign(scene.sea.u, other.sea.u)
  Object.assign(scene, { scene: other.scene, shoreFloor: other.shoreFloor, low: true, state: { ...scene.state, logs: [] } })
  scene.dive = Object.assign(new Dive({ code, target, site: sites[id] }), { company: { visit: 0, night: 0, season: true } })
  const teams: NightTeams = scene.teams = nightTeams(scene), step = .5, seen = [0, 0, 0], plain = [0, 0, 0], eye = V()
  let under = 0
  // Before that, while the player breathes at the buoy, their light shows on
  // the water that neither the float nor the athlete covers.
  if (target === 10 && code === 'CWT') {
    const patch: T.Vector4[] = (teams.lights as any).patch, waits: number[] = []
    for (let t = 6; t < 60; t += 3) {
      scene.time = t
      scene.render(0)
      scene.camera.updateMatrixWorld()
      eye.copy(scene.camera.position)
      let best = 0
      for (let y = -.9; y < .4; y += .04) for (let x = -.95; x < .95; x += .06) {
        const float = w > h ? x < -.1 && y < 0 && y > -.78 : x < -.72 && y < -.05 && y > -.35
        if (float || (w > h ? x > .25 && x < .55 : x > .12 && x < .85 && y < .2)) continue
        p.set(x, y, .5).unproject(scene.camera).sub(eye).normalize()
        const far = -eye.y / p.y
        if (far > 0 && far < 24) best = max(best, patch.reduce((sum, { x, y: z, z: r, w: light }) => {
          const k = ((eye.x + p.x * far - x) ** 2 + (eye.z + p.z * far - z) ** 2) / (r * r)
          return sum + light * (.62 * Math.exp(-2.6 * k) + .38 * Math.exp(-9 * k))
        }, 0))
      }
      waits.push(best)
    }
    const shown = waits.reduce((a, b) => a + b) / waits.length, faint = min(...waits)
    if (w > h) hints.push(`${sites[id].name} ${shown.toFixed(2)}`); else hints[hints.length - 1] += ` | ${shown.toFixed(2)}`
    assert(shown > (w > h ? .45 : .30) && faint > (w > h ? .22 : .10), `${sites[id].name}, ${w > h ? 'wide' : 'phone'}: light on the water ${shown.toFixed(2)}, at least ${faint.toFixed(2)}`)
  }
  for (let now = movie.start; now < movie.finish; now += step) {
    movie.sample(scene.dive, now)
    scene.time = now - movie.start
    scene.render(0)
    scene.camera.updateMatrixWorld()
    const athlete = eye.copy(scene.player.root.position).project(scene.camera).x
    const clear = (at: T.Vector3, far: number) => {
      const away = at.distanceTo(scene.camera.position), { x, y, z } = p.copy(at).project(scene.camera)
      const free = w > h ? x > -.56 && x < .80 && y > -.80 && y < .66 : x > -.94 && x < .60 && y > -.70 && y < .36
      return z < 1 && free && abs(x - athlete) > .07 && away > 2 && Math.exp(-teams.lights.loss.y * away) > far
    }
    // Some of the beam counts as well as the lamp itself.
    const light = (i: number) => clear(teams.lamps[i].at, .2) || clear(q.copy(teams.lamps[i].at).addScaledVector(teams.lamps[i].way, .7), .2)
    const lights = [light(0), light(1)]
    lights.forEach((on, i) => { if (on) seen[i] += step })
    if (lights.some(Boolean) || teams.cast.some(({ root }) => clear(root, .4))) seen[2] += step
    // In sight is not yet noticed. A light is plain when nobody has to look
    // for it: a shaft as bright as the red one at the Cove, or the soft
    // glow of a diver farther off, several pixels wide.
    if (scene.dive.depth < 2) continue
    const lens = scene.camera.position, pixels = h / (2 * Math.tan(scene.camera.fov * PI / 360)) * scene.camera.zoom, { spot, halo } = teams.lights.glows.geometry.attributes as Record<string, T.BufferAttribute>
    const shown = teams.lamps.map(({ at, way }, i) => [.4, .8].some(out => clear(q.copy(at).addScaledVector(way, out), 0) && shaft(teams.lights, i, .4, lens) > .30))
    for (let j = 4; j < teams.lights.glows.geometry.instanceCount; j++) {
      q.fromBufferAttribute(spot, j)
      if (clear(q, 0) && bloom(teams.lights, j, 3, pixels, q.distanceTo(lens)) > .06) shown[Number(halo.getX(j) > halo.getY(j))] = true
    }
    under += step
    shown.forEach((on, i) => { if (on) plain[i] += step })
    if (shown.some(Boolean)) plain[2] += step
  }
  const name = `${sites[id].name} ${target} m ${code}`
  if (w > h) sightings.push(`${name} ${seen.join(', ')} s`); else sightings[sightings.length - 1] += ` | ${seen.join(', ')} s`
  assert(seen[2] >= wanted, `${name}, ${w > h ? 'wide' : 'phone'}: ${seen[2]} s, wanted ${wanted}`)
  const glance = `${plain.join(', ')} of ${under} s`
  // The clearest water of the four. Both colours reach the line there.
  if (id === 39 && (plain[0] < 6 || plain[1] < 4 || plain[2] < .4 * under)) faint.push(`${name}, ${w > h ? 'wide' : 'phone'}: ${glance}`)
  // Over the sand of the Shores a phone stands far back in green water. Both
  // lights have to reach it at every line that ends there.
  if (id === 31 && w < h && target > 10 && (plain[0] < 4 || plain[1] < 4)) faint.push(`${name}, phone: ${glance}`)
  // Off the Children's Pool the red light used to be plain for half a second.
  // Nobody can tell in that time who carries it.
  if (id === 70 && w < h && (plain[0] < 6 || plain[1] < 6)) faint.push(`${name}, phone: ${glance}`)
  if (w > h) glances.push(`${name} ${glance}`); else glances[glances.length - 1] += ` | ${glance}`
}
console.log('Light on the water from the buoy, wide | phone: ' + hints.join(', '))
console.log('In clear view: white torch, red torch, anyone, on a wide screen | on a phone\n  ' + sightings.join('\n  '))
console.log('Plain to see: white, red, either, on a wide screen | on a phone\n  ' + glances.join('\n  '))
assert(!faint.length, 'Torches nobody would notice from the line at\n  ' + faint.join('\n  '))

// The processor's share of a frame.
{
  const { w, teams } = night(39, 20, {}, { low: false })
  w.camera.position.set(3, -15, 3); w.camera.lookAt(-4, -17, -4)
  w.dive.phase = 'down'
  const spent: number[] = []
  for (let i = 0; i < 1500; i++) {
    w.dive.t = i / 60
    const t = performance.now()
    teams.update(i / 60)
    spent.push(performance.now() - t)
  }
  spent.sort((x, y) => x - y)
  const typical = spent[750]
  console.log('Update', typical.toFixed(3), 'ms typical ·', spent[1470].toFixed(3), 'ms at the 98th percentile')
  assert(typical < 1, 'Night teams take ' + typical + ' ms a frame')
}
console.log('Night teams · season, reserves, replay, motion, light and sightings OK')
