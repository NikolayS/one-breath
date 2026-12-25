// bun qa/living-face.ts [-v]
// The face of a diver on one breath, on the live rig. It blinks, unevenly. The
// eyes move to what matters and rest there. Calm on the way down, effort on the
// way up, relief with the first breath, and never a grimace. A seek shows the
// same face again.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Athlete } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

const failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const verbose = process.argv.includes('-v'), hz = 60
const mean = (all: number[]) => all.reduce((s, v) => s + v, 0) / Math.max(1, all.length)

type Frame = { t: number, blink: number, x: number, y: number, strain: number, squint: number, relief: number, cheek: number, off: Record<string, number> }
// Times at which the lids close, and how evenly they are spread.
function blinks(frames: Frame[], who: string, few: number, many: number) {
  const at: number[] = [], long: number[] = []
  let from = 0
  frames.forEach((f, i) => {
    if (f.blink > .6 && !(frames[i - 1]?.blink > .6)) at.push(from = f.t)
    if (f.blink <= .6 && frames[i - 1]?.blink > .6) long.push(f.t - from)
  })
  const minutes = (frames.at(-1)!.t - frames[0].t) / 60, gaps = at.slice(1).map((t, i) => t - at[i]), usual = mean(gaps)
  const uneven = Math.sqrt(mean(gaps.map(g => (g - usual) ** 2))) / usual
  if (verbose) console.log(who, 'blinks at', at.map(t => t.toFixed(1)).join(' '))
  expect(at.length / minutes > few && at.length / minutes < many, `${who}: ${(at.length / minutes).toFixed(0)} blinks a minute`)
  expect(uneven > .25, `${who}: blinks like a clock, every ${usual.toFixed(1)} s give or take ${(100 * uneven).toFixed(0)}%`)
  expect(Math.max(...long) < .5, `${who}: the eyes stay shut for ${Math.max(...long).toFixed(2)} s`)
  return `${at.length} blinks in ${(60 * minutes).toFixed(0)} s`
}
// Quick moves and rests between them.
function looks(frames: Frame[], who: string) {
  let moves = 0, still = 0, held = 0
  for (let i = 3; i < frames.length; i++) {
    const a = frames[i - 3], b = frames[i], far = Math.hypot(b.x - a.x, b.y - a.y)
    if (far < .06) still++
    if (far > .16 && held > 8) { moves++; held = 0 } else held++
  }
  const seconds = frames.length / hz
  expect(moves / seconds > .22, `${who}: the eyes moved ${moves} times in ${seconds.toFixed(0)} s, a stare`)
  expect(still / frames.length > .6, `${who}: the eyes never rest`)
  return `${moves} looks`
}

for (const [code, id, target] of [['CWT', 39, 40], ['FIM', 30, 35], ['CNF', 39, 30]] as const) {
  const scene = cameraScene(0), { player } = scene, log = demo(code, id, target, {}), movie = timeline(log), d = new Dive({ code, target, site: sites[id] })
  scene.safety = new Athlete(new Group(), { mat: () => new MeshBasicMaterial() }, {}, true)
  scene.dive = d
  const first = (phase: number) => log.film.find(f => f[6] === phase)?.[0] / 1000
  const plate = first(1), turn = first(2), surface = movie.finish, end = movie.finish + 4.2
  const eyes = (rig: Athlete) => { const { expression: e, focus: f } = rig.suit.uniforms; return { x: e.value.y, y: f.value.x } }
  // How far the gaze passes a point, in degrees.
  const gone = V()
  const miss = (rig: Athlete, at: ReturnType<typeof V>) => {
    const { x, y } = eyes(rig)
    rig.root.updateMatrixWorld(true)
    rig.head.worldToLocal(gone.copy(at)).sub(V(0, .09, .1)).normalize()
    return gone.angleTo(V(3.55 * x * .0806, -(1.05 + 2.93 * y) * .0806, 1)) * 180 / Math.PI
  }
  const draw = (t: number): [Frame, Frame] => {
    movie.sample(d, t)
    scene.time = t
    scene.render(0)
    const read = (rig: Athlete, off: Record<string, number>) => {
      const u = rig.suit.uniforms
      return { t, blink: u.expression.value.x, ...eyes(rig), strain: u.expression.value.z, squint: u.focus.value.y, relief: u.relief.value, cheek: u.cheek.value, off }
    }
    const world = (rig: Athlete) => rig.head.localToWorld(V(0, .09, .1)).clone()
    player.root.updateMatrixWorld(true)
    const hand = player.root.localToWorld(player.arms[0].fingers[1][2].to.clone()), seen = scene.safety.root.visible
    // How far the safety diver is from straight ahead of the face.
    const front = (at: ReturnType<typeof V>) => player.head.worldToLocal(gone.copy(at)).sub(V(0, .09, .1)).angleTo(V(0, -.085, 1)) * 180 / Math.PI
    return [read(player, { front: seen ? front(world(scene.safety)) : 180, tag: miss(player, hand), safety: seen ? miss(player, world(scene.safety)) : NaN }), read(scene.safety, { athlete: seen ? miss(scene.safety, world(player)) : NaN })]
  }
  const own: Frame[] = [], other: Frame[] = []
  for (let i = 1; i < end * hz; i++) { const [a, b] = draw(i / hz); own.push(a); other.push(b) }
  const between = (list: Frame[], a: number, b: number) => list.filter(f => f.t >= a && f.t < b), name = `${code} ${target} m`
  const down = between(own, 2, plate - 1), up = between(own, turn + 1.5, surface - .2), dive = between(own, 1, surface)
  const report = [blinks(dive, name, 7, 45), looks(down, name + ' on the way down'), looks(up, name + ' on the way up')]
  // The tag, just before the hand is there. The safety diver, over the last metres.
  // The arm reaches past the crown. The eyes follow it as far up as they turn.
  const tag = Math.min(...between(own, plate - .5, plate + .1).map(f => f.y < -.95 ? 0 : f.off.tag)), met = up.filter(f => f.off.safety < 6).length / hz, could = up.filter(f => f.off.front < 28).length / hz
  expect(tag < 7, `${name}: the eyes pass the tag by ${tag.toFixed(0)}°`)
  expect(could < 1 || met > .2 * could, `${name}: the eyes rest on the safety diver for ${met.toFixed(1)} of ${could.toFixed(1)} s`)
  const watched = between(other, turn + 1.5, surface).filter(f => f.off.athlete < 8).length, there = between(other, turn + 1.5, surface).filter(f => f.off.athlete >= 0).length
  expect(watched > .3 * there, `${name}: the safety diver looks elsewhere for ${((there - watched) / hz).toFixed(1)} of ${(there / hz).toFixed(1)} s`)
  report.push('safety ' + blinks(between(other, 0, end), name + ' safety', 7, 40))
  // Effort shows on the way up, relief after the first breath.
  const calm = mean(down.map(f => f.strain + f.squint)), late = mean(up.slice(-3 * hz).map(f => f.strain + f.squint)), most = Math.max(...dive.map(f => f.squint))
  expect(late > calm + .25, `${name}: effort ${late.toFixed(2)} at the end, ${calm.toFixed(2)} on the way down`)
  expect(most < .62 && Math.max(...own.map(f => f.strain)) < .95, `${name}: a grimace, ${most.toFixed(2)}`)
  const ease = mean(between(own, surface + 2.2, surface + 3.4).map(f => f.relief)), before = mean(up.slice(-hz).map(f => f.relief))
  expect(ease > before + .12, `${name}: no relief after the first breaths, ${before.toFixed(2)} before and ${ease.toFixed(2)} after`)
  // Forty metres of water on the cheeks.
  const light = mean(between(own, 1, 2.5).map(f => f.cheek)), deep = mean(between(own, turn + 1, turn + 3).map(f => f.cheek))
  expect(deep < light - .12, `${name}: the cheeks at depth are as full as at the surface, ${light.toFixed(2)} and ${deep.toFixed(2)}`)
  // Nothing may jump at the surface, where the protocol takes the face over.
  const seam = own.findIndex(f => f.t >= surface), step = Math.max(...[-2, -1, 0, 1, 2].map(i => Math.abs(own[seam + i].squint - own[seam + i - 1].squint)))
  expect(step < .06, `${name}: the brow jumps by ${step.toFixed(2)} as the face comes up`)
  // Backwards, out of order, the same face.
  let apart = 0
  for (let i = own.length - 7; i > 0; i -= 397) {
    const [a] = draw(own[i].t)
    apart = Math.max(apart, ...(['blink', 'x', 'y', 'strain', 'squint', 'relief', 'cheek'] as const).map(k => Math.abs(a[k] - own[i][k])))
  }
  expect(apart < .02, `${name}: a seek shows another face, ${apart.toFixed(2)} apart`)
  console.log(`${name} · ${report.join(' · ')} · tag ${tag.toFixed(0)}° · safety ${met.toFixed(1)} of ${could.toFixed(1)} s · effort ${calm.toFixed(2)} to ${late.toFixed(2)} · relief ${before.toFixed(2)} to ${ease.toFixed(2)} · cheeks ${light.toFixed(2)} to ${deep.toFixed(2)}`)
}
assert.deepEqual(failed, [])
