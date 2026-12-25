// A phone is narrow. For a few seconds on the way up both divers of the night
// are whole in the picture, with their lamps, clear of the text and buttons.
import assert from 'node:assert/strict'
import * as T from 'three'
import { type NightTeams, nightTeams } from '../src/night-teams.ts'
import { bone, legStep } from '../src/team-motion.ts'
import { Dive } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { landmarks } from '../src/landmarks.ts'
import { Sea, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const p = V(), print = process.argv.includes('--all'), said: string[] = [], failed: string[] = []
function stage(id: number) {
  const site = sites[id], sea = Object.create(Sea.prototype), shelf = id === 31 || id === 70
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, sandyShelf: { value: Number(shelf) }, tint: { value: new T.Color() }, abyss: { value: new T.Color() },
    fog: { value: (shelf ? 1.42 : 1.96) / site.vis }, nearField: { value: 0 }, dusk: { value: 1 } }
  sea.reefMaterial = () => new T.ShaderMaterial({ uniforms: { ...sea.u } })
  const w: any = { scene: new T.Scene(), sea, low: true, h: 720, camera: new T.PerspectiveCamera(52, 16 / 9, .022, 160), player: { root: new T.Group() }, state: {}, dive: new Dive({ code: 'CWT', target: 10, site }) }
  landmarks(w)
  return w
}
for (const id of [30, 31, 39, 70]) {
  const other = stage(id)
  for (const [target, code] of [[10, 'CWTB'], [10, 'CWT'], [10, 'FIM'], [15, 'CWTB'], [15, 'CNF'], ...id === 70 ? [] : [[20, 'CWT']]] as [number, string][]) for (const [w, h] of [[390, 844], [360, 740]]) {
    if (target > sites[id].max) continue
    const world: any = cameraScene(0), movie = timeline(publicDemo({ code, site: id, target, system: 'AIDA' }))
    world.w = world.host.clientWidth = w; world.h = world.host.clientHeight = h
    world.camera.aspect = w / h; world.camera.updateProjectionMatrix()
    Object.assign(world.sea.u, other.sea.u)
    Object.assign(world, { scene: other.scene, shoreFloor: other.shoreFloor, low: true, state: { ...world.state, logs: [] } })
    world.dive = Object.assign(new Dive({ code, target, site: sites[id] }), { company: { visit: 0, night: 0, season: true } })
    const teams: NightTeams = world.teams = nightTeams(world)!, step = .25, eye = V(), was = V(), look = new T.Quaternion()
    let whole = 0, best = 0, turn = 0, athlete = 1
    for (let now = movie.start; now < movie.finish; now += step) {
      movie.sample(world.dive, now)
      world.time = now - movie.start
      for (const pass of [0, 1]) { world.render(0); if (!pass && now === movie.start) continue; break }
      world.camera.updateMatrixWorld()
      const at = (point: T.Vector3) => { p.copy(point).project(world.camera); return [(1 + p.x) / 2 * w, (1 - p.y) / 2 * h, p.z] }
      const free = (point: T.Vector3) => { const [x, y, z] = at(point); return z < 1 && x > 4 && x < w - 4 && y > .30 * h && y < .795 * h }
      const plain = teams.bones.every((b, i) => [bone.head, bone.chest, bone.hand, bone.tip, bone.tip + legStep].every(j => free(b.at[j])) && free(teams.lamps[i].at) &&
        Math.exp(-teams.lights.loss.y * teams.lamps[i].at.distanceTo(world.camera.position)) > .2)
      whole = plain ? whole + step : 0
      best = Math.max(best, whole)
      if (world.dive.depth > 2) {
        if (now > movie.start + 3) turn = Math.max(turn, look.angleTo(world.camera.quaternion) / step)
        const [x, y] = at(world.player.root.position)
        athlete = Math.min(athlete, Math.min(x, w - x) / w, (y - .26 * h) / h, (.80 * h - y) / h)
      }
      look.copy(world.camera.quaternion); was.copy(eye)
    }
    const text = `${sites[id].name} ${code} ${target} m, ${w} px: both whole for ${best} s, athlete ${(100 * athlete).toFixed(0)}% inside, view turns ${turn.toFixed(2)} rad/s`
    said.push(text)
    if (best < 3 || athlete < .05 || turn > 1.25) failed.push(text)
  }
}
if (print) console.log(said.join('\n'))
assert(!failed.length, 'The pair is cut off on a phone\n' + failed.join('\n'))
console.log('PASS · Both night divers whole on a phone, for at least ' + Math.min(...said.map(s => +s.match(/for ([\d.]+) s/)![1])) + ' s')
