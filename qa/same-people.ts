// The same people are in the water whichever camera is chosen. A sign given
// at the surface is answered in the picture, a judged dive ends with a card,
// and from below everybody's shoulders meet the water instead of ending in it.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Vector3 } from 'three'
import { Athlete, strokePose } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { Officials, official, reply } from '../src/observer.ts'
import { DeepSafety, scooterTeam } from '../src/safety.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const material = new MeshBasicMaterial()
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const underside = await import('../src/wading.ts').catch(() => null)
const failures: string[] = []
const check = (ok: boolean, text: string) => { if (!ok && !failures.includes(text)) failures.push(text) }
let frames = 0, cards = 0, answers = 0

// --part=0/2 looks at training alone, --part=1/2 at competition.
const part = process.argv.find(flag => flag.startsWith('--part='))?.slice(7).split('/').map(Number)
for (const [index, mode] of ['Training', 'Competition'].entries()) for (const [code, site, target, system] of [
  ['CWT', 0, 30, 'AIDA'], ['CWT', 0, 60, 'CMAS'], ['FIM', 1, 25, 'AIDA'], ['CNF', 2, 20, 'AIDA'],
  ['DYN', 4, 50, 'AIDA'], ['DYN', 4, 100, 'CMAS'], ['DNF', 4, 75, 'AIDA'], ['STA', 4, 45, 'AIDA']] as const) {
  if (part && index % part[1] !== part[0]) continue
  const log: any = ascentDemo({ code, site, target, system } as Parameters<typeof ascentDemo>[0])
  Object.assign(log, { mode, card: 'white' })
  const rig: any = cameraScene(0, log.kit)
  const d = rig.dive = new Dive({ site: sites[site], code, target, perks: log.kit, system, mode })
  const movie = timeline(log), scene = new Group(), sea = { ...rig.sea, mat: () => material }
  if (!d.pool) rig.safety = new Athlete(scene, sea, {}, true)
  if (scooterTeam(d)) rig.deepSafety = new DeepSafety(scene, sea)
  if (d.pool || official(d)) rig.officials = new Officials(scene, sea, d)
  const at = (t: number, view: number) => {
    rig.state.view = view
    movie.sample(d, t)
    rig.time = t - movie.start
    rig.render(0)
    rig.camera.updateMatrixWorld()
    scene.updateMatrixWorld(true)
    frames++
    return strokePose(d, 0, rig.time)
  }
  const team = (): [string, Athlete][] => [...(rig.officials?.team ?? []).map((who: Athlete, i: number) => ['official ' + i, who]),
    ...d.pool ? [] : [['safety', rig.safety]], ...rig.deepSafety ? [['scooter', rig.deepSafety.diver]] : []]
  const inside = (p: Vector3, edge = .97) => { p.project(rig.camera); return p.z < 1 && Math.abs(p.x) < edge && Math.abs(p.y) < edge }
  const eyes = (who: Athlete) => who.head.localToWorld(V(0, .09, .10))
  for (const [w, h] of [[1280, 720], [390, 764]]) {
    rig.w = rig.host.clientWidth = w
    rig.h = rig.host.clientHeight = h
    rig.camera.aspect = w / h
    rig.camera.updateProjectionMatrix()
    const name = [code, target, mode, w].join(' ')
    for (const after of [.4, 1.5, 3]) {
      at(movie.finish + after, 2)
      const who = team().filter(([, one]) => one.root.visible).map(([label]) => label).join()
      for (const view of [0, 1, 3]) {
        at(movie.finish + after, view)
        check(team().filter(([, one]) => one.root.visible).map(([label]) => label).join() === who, `${name}: not the same people in view ${view}`)
      }
    }
    for (const view of [0, 1]) {
      let answered = 0, seen = 0, shown = 0, early = false
      for (let t = movie.finish + .2; t <= movie.end; t += 1 / 15) {
        const pose = at(t, view)
        const one: Athlete = rig.officials?.lead ?? rig.safety
        if (!one) continue
        const face = one.root.visible && inside(eyes(one))
        if (pose.signal > .9 && face) seen++
        // Two faces side by side, with the athlete's never behind a hood.
        if (pose.finish && t > movie.finish + .4) {
          const mine = eyes(rig.player).project(rig.camera), hood = one.head.localToWorld(V(0, .08, 0)).project(rig.camera)
          const apart = Math.hypot((mine.x - hood.x) * w, (mine.y - hood.y) * h) / 2
          const size = Math.abs(one.head.localToWorld(V(0, .2, 0)).project(rig.camera).y - hood.y) * h / 2
          check(Math.abs(mine.x) < .9 && Math.abs(mine.y) < .85, `${name}: the athlete leaves view ${view}`)
          check(hood.z > mine.z || apart > size * 1.05, `${name}: somebody stands in front of the athlete in view ${view}`)
        }
        const tip = one.root.localToWorld(one.arms[1].fingers[2][2].to.clone())
        if (mode === 'Training' && reply(d) > .9 && tip.y > .05 && face && inside(tip)) answered++
        const card = rig.officials?.card
        if (mode === 'Training' || !card?.visible) continue
        if (pose.finish.acknowledged <= .5) early = true
        const edges = [-1, 1].flatMap(x => [-1, 1].map(y => card.localToWorld(V(x * card.width / 2, y * card.height / 2))))
        const clear = Math.min(...edges.map(p => p.y)) > .02 && edges.every(p => inside(p))
        // Beside the judge's own head, not behind it.
        const hood = one.head.localToWorld(V(0, .08, 0)).project(rig.camera), brim = one.head.localToWorld(V(0, .2, 0)).project(rig.camera)
        const past = edges.filter(p => Math.hypot((p.x - hood.x) * w, (p.y - hood.y) * h) > Math.abs(brim.y - hood.y) * h).length
        if (clear && past > 1) shown++
        // Once it is up, its face is turned to the lens and not its edge.
        const middle = card.getWorldPosition(V()), front = V(0, 0, 1).transformDirection(card.matrixWorld)
        if (Math.abs(card.rotation.z) < .05)
          check(Math.abs(front.dot(rig.camera.position.clone().sub(middle).normalize())) > .6, `${name}: the card is edge-on in view ${view}`)
      }
      check(seen > 6, `${name}: nobody in view ${view} for the sign`)
      if (mode === 'Training') check(answered > 6, `${name}: no answer to the sign in view ${view}`)
      else {
        check(shown > 12, `${name}: no card in view ${view}`)
        check(!early, `${name}: card before the last signal`)
      }
      answers += answered
      cards += shown
    }
    // The athlete is the subject. A second diver in a pool keeps beside or
    // behind them, never on the lens side and never the largest in the picture.
    const second: Athlete | undefined = d.pool && rig.officials?.team[1]
    if (second) for (const view of [0, 1]) for (let t = code === 'STA' ? 1 : 3; t <= movie.end; t += t < movie.finish - 2 ? 1.5 : .25) {
      at(t, view)
      const size = (who: Athlete) => 1 / who.head.localToWorld(V(0, .1, 0)).distanceTo(rig.camera.position)
      const middle = (who: Athlete) => who.root.localToWorld(who.suit.bones.Spine1.pos.clone())
      const seen = [second.head.localToWorld(V(0, .1, 0)), middle(second)].some(p => inside(p.clone(), 1.1))
      if (seen) check(size(second) < 1.25 * size(rig.player), `${name}: the second diver fills view ${view}`)
      // Nobody stands in the line of sight to the athlete's head and chest.
      for (const p of [eyes(rig.player), middle(rig.player)]) for (const q of [eyes(second), middle(second)]) {
        const line = p.clone().sub(rig.camera.position), long = line.length(), along = q.clone().sub(rig.camera.position).dot(line) / long
        if (along > .2 && along < long) check(q.distanceTo(rig.camera.position.clone().addScaledVector(line, along / long)) > .42, `${name}: the second diver hides the athlete in view ${view}`)
      }
      if (code === 'STA' && t > 6 && t < target - 6) check(Math.min(...second.arms.map(a => second.root.localToWorld(a.hi.pos.clone())).flatMap(p => rig.player.arms.map((a: { hi: { pos: Vector3 } }) => rig.player.root.localToWorld(a.hi.pos.clone()).distanceTo(p)))) < .8, `${name}: the second diver is out of reach`)
    }
    // From below, the water has to know about everybody who stands in it.
    at(movie.finish - .8, 0)
    const under = underside?.waders(rig) ?? []
    check(under.every((p: { colour: { r: number, g: number, b: number } }) => p.colour.r + p.colour.g + p.colour.b > .01), `${name}: no colour for the suits from below`)
    for (const [label, one] of team()) {
      const head = one.head.localToWorld(V(0, .1, .02))
      if (!one.root.visible || head.y < .12) continue
      // Somebody still arriving leans, so the neck trails the head a little.
      check(under.some((p: { x: number, z: number }) => Math.hypot(p.x - head.x, p.z - head.z) < .2), `${name}: ${label} is cut off at the water from below`)
    }
  }
}
console.log(frames, 'frames,', answers, 'answers and', cards, 'cards seen from outside')
assert.equal(failures.length, 0, failures.length + ' failures\n' + failures.join('\n'))
