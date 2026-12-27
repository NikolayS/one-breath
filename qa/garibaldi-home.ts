// bun qa/garibaldi-home.ts
// Beside a line every garibaldi has a home in sight: a frond of the kelp or the
// rock right below it. They keep apart from each other and from the scuba pair.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Dive } from '../src/engine.ts'
import { territories } from '../src/garibaldi.ts'
import { landmarks } from '../src/landmarks.ts'
import { reefAround } from '../src/night-plan.ts'
import { Sea, V } from '../src/ocean.ts'
import { releaseTree } from '../src/scene.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { outing } from './coast-visits.ts'

const { hypot, min } = Math
const report: string[] = []
for (const low of [false, true]) for (const [id, target] of [[30, 10], [30, 15], [39, 10], [39, 15], [39, 20], [70, 10]]) {
  const world: any = cameraScene(0), scene = new T.Scene(), sea: any = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, dusk: { value: 0 }, fade: { value: 0 }, fog: { value: .15 }, laneA: { value: V() }, sandyShelf: { value: 0 }, nearField: { value: 0 }, tint: { value: new T.Color() }, abyss: { value: new T.Color() } }
  sea.update = () => {}
  sea.reefMaterial = sea.mat = () => new T.ShaderMaterial()
  Object.assign(world, { scene, sea, low, dive: new Dive({ code: 'CWT', target, site: sites[id] }), shadows: [V(), V(), V(), V()], sandHeading: Array.from({ length: 4 }, () => new T.Vector2()) })
  landmarks(world)
  const leaves: number[] = [], plants = scene.getObjectByName('Giant kelp') as T.Mesh | undefined
  if (plants) {
    const { position: p, blade } = plants.geometry.attributes
    // Leaves and stipes that are modelled, not the pictures behind them.
    for (let i = 0; i < p.count; i += 2) if (blade.getY(i) > -1.5) leaves.push(p.getX(i), p.getY(i), p.getZ(i))
  }
  const { roof } = reefAround(world), at = V(), other = V(), homes = territories(world)
  let farthest = 0, highest = 0
  for (const one of homes) {
    let kelp = 0, rock = 0, n = 0
    for (let t = 0; t < 40; t += 4) {
      one.path(t, at)
      let near = Infinity
      for (let i = 0; i < leaves.length; i += 3) near = min(near, hypot(at.x - leaves[i], at.y - leaves[i + 1], at.z - leaves[i + 2]))
      kelp += near; n++
      rock += at.y + min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => roof(at.x + a, at.z + b)))
      for (const rival of homes) if (rival.index < one.index)
        assert(rival.path(t, other).distanceTo(at) > .6, `garibaldi ${rival.index} and ${one.index} on one spot at ${sites[id].name}, ${target} m`)
    }
    kelp /= n; rock /= n
    assert(kelp < 2.8 || rock < 2.8, `garibaldi ${one.index} at ${sites[id].name}, ${target} m, is ${kelp.toFixed(1)} m from the kelp and ${rock.toFixed(1)} m above the rock`)
    if (kelp < rock) farthest = Math.max(farthest, kelp); else highest = Math.max(highest, rock)
  }
  if (!low) report.push(`${sites[id].name} ${target} m: ${farthest ? `within ${farthest.toFixed(1)} m of the kelp, ` : ''}${highest.toFixed(1)} m above the rock`)
  releaseTree(scene)
}

let scuba = Infinity
const m = new T.Matrix4(), fishAt = V(), body = V()
for (const id of [30, 39, 70]) for (const [code, target] of [['CWT', 10], ['CNF', 10], ...(id === 70 ? [] : [['CWTB', 15]])] as [string, number][]) for (const company of [{ visit: 0, night: -1, tour: true }, ...[2, 5, 9, 14, 19].map(visit => ({ visit }))]) {
  const { world, movie } = outing(id, code, target, company as any)
  if (!world.teams?.scuba) continue
  const fish: any = world.scene.getObjectByName('Garibaldi')
  for (let now = 0; now < movie.finish; now += 1) {
    movie.sample(world.dive, now); world.time = now + 8; world.render(0); world.teams.update(now + 8)
    for (let i = 0; i < fish.count; i++) {
      fish.getMatrixAt(i, m); fishAt.setFromMatrixPosition(m)
      for (const one of world.teams.scuba.cast) for (const up of [-1.2, -.8, -.4, 0, .4, .8])
        scuba = min(scuba, body.set(0, up, 0).applyQuaternion(one.turn).add(one.root).distanceTo(fishAt))
    }
  }
}
assert(scuba > .9 && scuba < 50, `a garibaldi ${scuba.toFixed(2)} m from the middle of a scuba diver`)
console.log(`PASS · garibaldi at home · ${report.join(' · ')} · scuba divers pass at ${scuba.toFixed(2)} m or more`)
