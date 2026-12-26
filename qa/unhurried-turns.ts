// Turning takes time under water. Follow the half turn at the wall, at the
// plate and on the rope, and the hands that carry it. The clock of the dive,
// its film and the pose have to agree, and older films keep their own clock.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const failures: string[] = []
const check = (ok: boolean, text: string) => { if (!ok) failures.push(text) }
const hz = 60
for (const [code, site, target, early] of [
  ['DYN', 4, 100, 0], ['DYNB', 4, 100, 0], ['DNF', 4, 100, 0],
  ['CWT', 0, 40, 0], ['CWTB', 0, 40, 0], ['FIM', 0, 40, 0], ['CNF', 0, 40, 0],
  ['CWT', 0, 40, 25], ['CWTB', 0, 40, 25], ['FIM', 0, 40, 25], ['CNF', 0, 40, 25]] as const) {
  const log: any = demo(code, site, target, {}, undefined, undefined, 0, 0, early || undefined), movie = timeline(log)
  const w = cameraScene(0, {}), d: any = w.dive = new Dive({ code, site: sites[site], target, perks: {} }), body = w.player
  const pool = !!sites[site].pool, name = [code, target, early ? 'turned at ' + early : ''].join(' ')
  const at = log.film.find((f: number[]) => pool ? f[7] > 0 : f[9] > 0)[9] / 100
  const draw = (t: number) => { movie.sample(d, t); w.time = t; w.render(0); body.root.updateMatrixWorld(true) }
  const axis = () => V(0, 1, 0).applyQuaternion(body.root.quaternion)
  draw(at)
  const first = axis()
  let ten = 0, ninety = 0, soon = 0, held = -1, over = 0, gripped = Infinity
  // Between the middle knuckle and the tip of the thumb, where the rope runs.
  const holds = ({ fingers }: typeof body.arms[0]) => {
    const palm = body.root.localToWorld(fingers[2][0].pos.clone().lerp(fingers[0][2].pos, .5))
    return { y: palm.y, on: palm.distanceTo(w.diveLine.sample(-palm.y, V()).add(w.lineGroup.position)) < .02 }
  }
  for (let i = 0; i < 4 * hz; i++) {
    const age = i / hz
    draw(at + age)
    const turned = first.angleTo(axis()) / Math.PI
    if (!ten && turned > .1) ten = age
    if (!ninety && turned > .9 - (pool ? 0 : .08)) ninety = age
    if (age <= .3) soon = Math.max(soon, turned)
    if (!early || age < .5) continue
    const [right, left] = body.arms.map(holds)
    if (right.on && held < 0 || right.on && age - held < .05) {
      held = age
      over = Math.min(axis().y, body.head.localToWorld(V(0, .1, .04)).y - right.y)
    }
    if (left.on) gripped = Math.min(gripped, age)
  }
  const swing = ninety - ten
  console.log(name, { swing: +swing.toFixed(2), done: +ninety.toFixed(2), soon: +soon.toFixed(3), ...early ? { held: +held.toFixed(2), over: +over.toFixed(2), gripped: +gripped.toFixed(2) } : {} })
  check(soon < .1, `${name}: starts turning at full speed`)
  if (pool) {
    draw(at + .02)
    const wait = .02 - d.pushTime
    check(wait >= 1.45 && wait <= 2 && swing > .8, `${name}: turned at the wall in ${wait.toFixed(2)} s`)
    // The recorded distance and the pose leave the wall at the same moment.
    const left = log.film.find((f: number[]) => f[7] > 0 && f[1] > 5002)[0] / 1000 - at
    check(Math.abs(left - wait) < .35 && log.time > 0, `${name}: the film leaves the wall at ${left.toFixed(2)} s, the pose at ${wait.toFixed(2)}`)
  } else check(ninety >= 1.75 && ninety <= 2.8 && swing > (early ? 1.25 : 1.35), `${name}: upright after ${ninety.toFixed(2)} s`)
  if (early) check(over > .3, `${name}: let go of the rope lying flat`)
  // Not yet a true handover. The free hand closes about half a second after the
  // other one has opened.
  if (early && code === 'FIM') check(gripped - held < .55, `${name}: ${(gripped - held).toFixed(2)} s with no hand on the rope`)

  // A film from before, or one shared without the mark, is not slowed down.
  const old: any = new Dive({ code, site: sites[site], target, perks: {} })
  timeline({ ...log, turnForm: undefined }).sample(old, at + .5)
  if (pool) check(Math.abs(old.pushTime - .5 + (code === 'DNF' ? .84 : 1.03)) < 1e-6, `${name}: an old film waits longer at the wall`)
  else check(old.turnPace === undefined || old.turnPace === 1, `${name}: an old film turns slower`)
}
// A sprint is raced to the wall and off it, on the clock it always had.
const race: any = new Dive({ code: '2×50', site: sites[4], target: 100 })
{
  assert(race.sprint)
  Object.assign(race, { laps: 1, t: 20, turnAt: 20 })
  check(Math.abs(race.pushTime + .86) < 1e-9, 'The clock of a speed event changed')
}
assert.equal(failures.length, 0, failures.length + ' failures\n' + failures.join('\n'))
