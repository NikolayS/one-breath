// The diver's own body through the diver's own eyes, in every direction that a
// drag or the free lens allows. The head is left out, so the place where the
// suit ends may never come into the picture. Nothing may reach the front of the
// lens either, which would slice a hand or a sleeve open.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import * as suits from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { SWIM } from '../src/eyewear.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const { PI, abs, min, max } = Math
const failures: string[] = []
const check = (ok: boolean, text: string) => { if (!ok) failures.push(text) }
// How far the suit steps back from the lens, in step with its shader.
const room = (suits as { lensRoom?: number }).lensRoom ?? 0
const drawn = (r: number) => r < 2 * room ? room + r * r / (4 * room) : r
const eye = V(), at = V()

let rim: number[], hands: number[]
function parts(suit: any) {
  const { position, detail } = suit.mesh.geometry.attributes
  rim ??= Array.from({ length: position.count }, (_, i) => i).filter(i => abs(position.getY(i) - .592) < .012)
  hands ??= Array.from({ length: position.count }, (_, i) => i).filter(i => detail.getY(i) > .2)
}

// Turn all the way round, and as far up and down as the controls go.
function lookAround(w: any, name: string, low: number, high: number, turn: (yaw: number, pitch: number) => void) {
  const { root, suit } = w.player, cam = w.camera
  let seen = 0, shown = 0, faint = 0, worst = ''
  for (const aspect of [1.6, .46]) for (let a = 0; a < 16; a++) for (let b = 0; b < 7; b++) {
    const yaw = a * PI / 8, pitch = low + (high - low) * b / 6
    turn(yaw, pitch)
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    w.render(0)
    root.updateMatrixWorld(true)
    cam.updateMatrixWorld()
    const veil = suit.uniforms.veil?.value ?? 0
    if (!veil) shown++
    else if (veil < 1) faint++
    const edge = skin(suit, rim)
    let inside = 0
    for (let i = 0; i < edge.length; i += 3) {
      const p = root.localToWorld(at.set(edge[i], edge[i + 1], edge[i + 2])).project(cam)
      if (abs(p.x) < 1 && abs(p.y) < 1 && abs(p.z) < 1) inside++
    }
    if (inside && veil < 1) {
      seen++
      worst ||= `yaw ${yaw.toFixed(1)}, pitch ${pitch.toFixed(1)}`
    }
  }
  console.log(name.padEnd(26), { seen, shown, faint })
  check(!faint, `${name}: the body is half gone, the water shows through it in ${faint} of 224 directions`)
  check(!seen, `${name}: the open neck is in the picture in ${seen} of 224 directions, first at ${worst}`)
  check(shown > 60, `${name}: the body shows in only ${shown} of 224 directions`)
}

for (const code of ['CWT', 'FIM']) {
  const w = cameraScene(2), d = w.dive = new Dive({ code, site: sites[1], target: 40 })
  parts(w.player.suit)
  d.snorkeling = true
  d.snorkel = 1
  w.time = 3
  lookAround(w, code + ' on the snorkel', -1.1, .95, (yaw, pitch) => { w.yaw = yaw; w.pitch = pitch })
}

for (const code of ['CWT', 'CWTB', 'CNF', 'FIM']) {
  const movie = timeline(ascentDemo({ code, site: 0, target: 40, system: 'AIDA' }))
  const w = cameraScene(2), d = w.dive = new Dive({ code, site: sites[0], target: 40 }), { root, suit } = w.player
  const draw = (t: number) => {
    movie.sample(d, w.time = t)
    w.render(0)
    root.updateMatrixWorld(true)
    w.camera.updateMatrixWorld()
    w.camera.getWorldPosition(eye)
  }
  // Follow the hand to the nose and back, and find it at its closest.
  let near = Infinity, when = 0, plate = 0
  for (let t = .5; t < 60; t += t < 9 ? .1 : .5) {
    draw(t)
    if (!plate && d.phase !== 'down') plate = t
    if (plate && t > plate + 5) break
    const p = skin(suit, hands)
    for (let i = 0; i < p.length; i += 3) {
      const gap = root.localToWorld(at.set(p[i], p[i + 1], p[i + 2])).distanceTo(eye)
      if (gap < near) [near, when] = [gap, t]
    }
  }
  // The near plane lies closest to the eyes in the corners of a wide picture.
  const front = w.camera.near / Math.cos(1.08)
  console.log(code.padEnd(26), { hand: +near.toFixed(3), drawn: +drawn(near).toFixed(3), at: +when.toFixed(1), front: +front.toFixed(3) })
  check(drawn(near) > front, `${code}: the lens slices the hand open at ${when.toFixed(1)} s, ${(near * 100).toFixed(1)} cm from the eyes`)
  for (const [name, t] of [['going down', 4], ['at the plate', plate + .2], ['turning', plate + 1.6]] as const) {
    movie.sample(d, w.time = t)
    lookAround(w, `${code} ${name}`, -1.2, 1.2, (yaw, pitch) => { w.framing = { free: true, yaw, pitch, orbit: 0, zoom: 1 } })
    w.framing = undefined
  }
}

// A pool has no rope and no lanyard to hide together with the body.
for (const code of ['DYN', 'DYNB', 'DNF', 'STA']) {
  const target = code === 'STA' ? 180 : 100, movie = timeline(demo(code, 4, target, {}))
  const w = cameraScene(2, { optic: SWIM, clip: 0x222222 }), d = w.dive = new Dive({ code, site: sites[4], target })
  delete w.cord
  // The nose is left out with the head. A clip shows once it is in the hand.
  const { clipMount, suit } = w.player
  const clip = (t: number) => {
    movie.sample(d, w.time = t)
    w.render(0)
    return { shown: clipMount.visible, away: clipMount.position.distanceTo(suit.bones.Head.point(V(0, .703, .195))) }
  }
  const worn = clip(20), held = clip(movie.finish + 1.8)
  console.log(code.padEnd(26), { worn, held })
  check(worn.away < .001 && !worn.shown, `${code}: the clip floats in front of the eyes without a nose`)
  check(held.away > .12 && held.shown, `${code}: the clip is missing from the hand that took it off`)
  movie.sample(d, w.time = 20)
  try {
    lookAround(w, code + ' in the pool', -1.2, 1.2, (yaw, pitch) => { w.framing = { free: true, yaw, pitch, orbit: 0, zoom: 1 } })
  } catch (error) { check(false, `${code} in the pool: the picture stops, ${error}`) }
}

// In an early turn the first arm to the rope passes the mask at a distance.
{
  const log = ascentDemo({ code: 'FIM', site: 0, target: 40, system: 'AIDA', early: 25 }), movie = timeline(log)
  const w = cameraScene(2), d = w.dive = new Dive({ code: 'FIM', site: sites[0], target: 40 }), { root, arms } = w.player
  const turn = log.film.find((f: number[]) => f[9] > 0)[9] / 100
  let near = Infinity
  for (let i = 40; i < 270; i += 2) {
    movie.sample(d, w.time = turn + i / 90)
    w.render(0)
    root.updateMatrixWorld(true)
    w.camera.getWorldPosition(eye)
    for (let k = 0; k <= 10; k++) near = min(near, root.localToWorld(at.lerpVectors(arms[1].b, arms[1].c, k / 10)).distanceTo(eye))
  }
  console.log('FIM early turn, sleeve (m)', near.toFixed(3))
  check(near > .12, `FIM 40 turned at 25: a sleeve passes ${(max(0, near) * 100).toFixed(0)} cm from the eyes`)
}
assert.equal(failures.length, 0, '\n' + failures.join('\n'))
