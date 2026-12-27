// bun qa/tag-hand.ts [-v]
// The hand that takes the tag, in every discipline on a line. It comes in line with
// the forearm, opens a little on the way and closes on the lower end of the card: the
// thumb on the printed face, the index and the middle finger behind it. The last two
// fingers curl along with them. It then takes the card away without a jump.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { carries } from '../src/plate-turn.ts'
import { sites } from '../src/world.ts'
import type { Joint } from '../src/suit.ts'

const verbose = process.argv.includes('-v')
const scene = cameraScene(2), { player, returnTag } = scene, { suit } = player
player.root.add(returnTag)
const { position, joints } = suit.mesh.geometry.attributes
const digits = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], arm = player.arms[0]
const names = Array.from({ length: position.count }, (_, i) => suit.list[joints.getX(i)].name)
const own = names.flatMap((name, i) => /^RightHand/.test(name) ? [i] : [])
const at = new Float32Array(3 * own.length), p = V()
const index = suit.mesh.geometry.index!, place = new Map(own.map((v, k) => [v, k])), triangles: number[][] = []
for (let i = 0; i < index.count; i += 3) {
  const corners = [0, 1, 2].map(k => place.get(index.getX(i + k))!)
  if (corners.every(k => k >= 0)) triangles.push(corners)
}
const belongs = own.map(i => digits.findIndex(name => names[i].startsWith('RightHand' + name)))

// The flesh of a finger lies on the palm side of its bone. Its middle and its
// thickness come from the mesh at rest.
const flesh = new Map<Joint, { off: ReturnType<typeof V>, r: number }>()
for (const chain of arm.fingers) for (const bone of chain.slice(1)) {
  const ring = own.filter(i => names[i] === bone.name).map(i => V().fromBufferAttribute(position, i).sub(bone.start))
    .map(v => ({ v, along: v.dot(bone.unit) })).filter(({ along }) => along > .1 * bone.length && along < .8 * bone.length)
    .map(({ v, along }) => v.addScaledVector(bone.unit, -along))
  const off = V().addScaledVector(ring.reduce((sum, v) => sum.add(v), V()), 1 / ring.length)
  flesh.set(bone, { off, r: ring.reduce((sum, v) => sum + v.distanceTo(off), 0) / ring.length })
}
// How far two fingers push into each other, from the middle of one bone to the other.
const a = V(), b = V()
function crossing(one: Joint, two: Joint) {
  const first = flesh.get(one)!, second = flesh.get(two)!
  let near = Infinity
  for (let i = 1; i <= 7; i += 2) for (let k = 1; k <= 7; k += 2)
    near = Math.min(near, a.lerpVectors(one.pos, one.to, i / 8).add(p.copy(first.off).applyQuaternion(one.q))
      .distanceTo(b.lerpVectors(two.pos, two.to, k / 8).add(p.copy(second.off).applyQuaternion(two.q))))
  return first.r + second.r - near
}

// Whether the skin is between a place on the card and the eye.
function hides(eye: ReturnType<typeof V>, from: ReturnType<typeof V>, points: ReturnType<typeof V>[]) {
  const way = eye.clone().sub(from), one = V(), two = V(), side = V(), off = V()
  return triangles.some(([i, j, k]) => {
    const area = one.subVectors(points[j], points[i]).dot(side.crossVectors(way, two.subVectors(points[k], points[i])))
    if (Math.abs(area) < 1e-12) return false
    const u = off.subVectors(from, points[i]).dot(side) / area, v = way.dot(off.cross(one)) / area
    return u >= 0 && v >= 0 && u + v <= 1 && two.dot(off) > 0 === area > 0
  })
}

// How much of the printed depth the hand hides.
function shade(eye: ReturnType<typeof V>, points: ReturnType<typeof V>[]) {
  let hidden = 0
  for (let x = -.021; x < .022; x += .007) for (let y = -.011; y < .018; y += .007) if (hides(eye, V(x, y, .004), points)) hidden++
  return hidden / 35
}

const failed = new Set<string>(), mm = (v: number) => (1000 * v).toFixed(0)
const degrees = 180 / Math.PI
let frames = 0
for (const [code, site, target, hold, vwtMono] of [['CWT', 0, 80, 0], ['CWT', 0, 10, 0], ['CWT', 1, 90, 5], ['CWTB', 0, 80, 0], ['CWTB', 0, 10, 0],
  ['CNF', 0, 80, 0], ['CNF', 0, 10, 0], ['FIM', 0, 80, 0], ['FIM', 0, 10, 0], ['VWT', 1, 80, 0], ['VWT', 1, 10, 0],
  ['VWT', 1, 80, 0, 1], ['VWT', 1, 10, 0, 1],
  ['NLT', 1, 80, 0], ['NLT', 1, 10, 0], ['SKA', 1, 80, 0], ['SKA', 1, 10, 0]] as const) {
  const d = scene.dive = new Dive({ site: sites[site], code, target, perks: { vwtMono } })
  const log = demo(code, site, target, { vwtMono }, 'AIDA', undefined, 0, hold), movie = timeline(log)
  const start = log.film.find(row => row[6] === 1)![0] / 1000, turn = log.film.find(row => row[6] === 2)![0] / 1000
  const label = `${code}${vwtMono ? ' mono' : ''} ${target} m`
  const need = (fine: boolean, text: string) => { if (!fine) failed.add(label + ': ' + text) }
  const plate = V(0, -target - .895, -.263), tilt = arm.end.quaternion.clone().setFromAxisAngle(V(1, 0, 0), .12)
  const most = { wrist: 0, far: 0, through: 0, thumb: 0, index: 0, middle: 0, cross: -1, jump: 0, swing: 0, plate: 1 }
  let least = Infinity, deepest = 0, wide = 0, order = '', covered = 0
  let past: ReturnType<typeof V>[][] = [], curls: number[] = []
  const last = Math.round(60 * carries[code][0]) - 1
  for (let i = Math.floor(60 * (start - turn)) - 45; i <= last; i++) {
    const t = turn + i / 60
    movie.sample(d, t)
    scene.time = t
    scene.render(0)
    player.root.updateMatrixWorld(true)
    const turned = d.tag ? returnTag.quaternion.clone().invert() : tilt.clone().invert()
    // Everything in the axes of the card: across, towards its free end, out of the print.
    const card = (v: ReturnType<typeof V>) => d.tag ? v.sub(returnTag.position).applyQuaternion(turned)
      : player.root.localToWorld(v).sub(plate).applyQuaternion(turned)
    const fore = arm.c.clone().sub(arm.b).normalize().applyQuaternion(arm.end.quaternion.clone().invert())
    const wrist = Math.acos(Math.min(1, fore.y)) * degrees
    if (t > start - .25) most.wrist = Math.max(most.wrist, wrist)
    skin(suit, own, at)
    // Skin of each finger against the card and the disc below it.
    const tips = arm.fingers.map(chain => card(chain[2].to.clone()))
    const reach = [Infinity, Infinity, Infinity], far = digits.map(() => Infinity)
    const eye = card(player.root.worldToLocal(scene.camera.position.clone()))
    const skins: ReturnType<typeof V>[] = []
    let sunk = 0
    for (let k = 0; k < own.length; k++) {
      const v = p.fromArray(at, 3 * k), low = player.root.localToWorld(a.copy(v))
      if (a.x ** 2 + (a.z + .49) ** 2 < .282 ** 2) most.plate = Math.min(most.plate, low.y + target + .9475)
      skins.push(card(v).clone())
      const x = Math.max(0, Math.abs(v.x) - .034), y = Math.max(0, Math.abs(v.y) - .069)
      const face = v.z - .005 * (v.x / .07) ** 2, z = Math.max(0, Math.abs(face) - .00275)
      const away = Math.hypot(x, y, z), finger = belongs[k]
      if (!x && !y && !z) sunk++
      if (finger >= 0 && names[own[k]].endsWith('3')) far[finger] = Math.min(far[finger], away)
      if (finger >= 0 && finger < 3 && (finger ? face < 0 : face > 0)) reach[finger] = Math.min(reach[finger], away)
    }
    // What the diver sees of the depth behind the hand, until the arm leaves with it.
    if (t >= start && t < turn + .2 && i % 6 === 0) {
      covered = Math.max(covered, shade(eye, skins))
    }
    most.through = Math.max(most.through, sunk)
    const gap = tips[0].distanceTo(tips[1])
    if (t < start) wide = Math.max(wide, t > start - .3 ? gap : 0)
    let into = -1
    for (let one = 0; one < 5; one++) for (let two = one + 1; two < 5; two++) for (const m of arm.fingers[one].slice(1)) for (const n of arm.fingers[two].slice(1))
      into = Math.max(into, crossing(m, n))
    if (t > start - .25) most.cross = Math.max(most.cross, into)
    // The whole bend of each finger, from the back of the hand to its tip.
    const y = V(0, 1, 0).applyQuaternion(arm.end.quaternion)
    const curl = arm.fingers.slice(1).map(chain => {
      let bend = 0, was = y
      for (const bone of chain) {
        const is = bone.unit.clone().applyQuaternion(bone.q)
        bend += was.angleTo(is) * degrees
        was = is
      }
      return bend
    })
    if (t >= start) {
      frames++
      most.far = Math.max(most.far, ...far)
      ;[most.thumb, most.index, most.middle] = [Math.max(most.thumb, reach[0]), Math.max(most.index, reach[1]), Math.max(most.middle, reach[2])]
      // The pad of the thumb, in from the nearest edge.
      const pad = arm.fingers[0][2], held = card(pad.pos.clone().lerp(pad.to, .62))
      const inside = Math.min(.034 - Math.abs(held.x), .069 - Math.abs(held.y))
      least = Math.min(least, inside)
      deepest = Math.max(deepest, inside)
      for (let k = 1; k < 4; k++) if (curl[k] < curl[k - 1] + 3 || curl[k] > curl[k - 1] + 45)
        order ||= `${digits[k + 1]} ${curl[k].toFixed(0)}° after ${curl[k - 1].toFixed(0)}° at ${(t - turn).toFixed(2)} s`
      curls = curl
    }
    // A jump is a change of speed. The tips move on the hand, and the hand on the
    // body: a sled stops at once, and takes all of the diver with it.
    const now = [...arm.fingers.map(chain => chain[2].to.clone().sub(arm.c).applyQuaternion(arm.end.quaternion.clone().invert())), arm.c.clone()]
    past = [...past.slice(-2), now]
    if (past.length === 3) {
      const change = now.map((_, k) => past[0][k].clone().add(past[2][k]).addScaledVector(past[1][k], -2).length())
      most.swing = Math.max(most.swing, change.pop()!)
      most.jump = Math.max(most.jump, ...change)
    }
  }
  // A diver who waits there sways, and looks at the card from lower down.
  const middle = (start + turn) / 2, sways: number[] = []
  movie.sample(d, middle)
  for (let k = 0; k < 8; k++) {
    scene.time = middle + .9 * k
    scene.render(0)
    player.root.updateMatrixWorld(true)
    skin(suit, own, at)
    const turned = tilt.clone().invert(), card = (v: ReturnType<typeof V>) => v.sub(plate).applyQuaternion(turned)
    sways.push(shade(card(scene.camera.position.clone()), own.map((_, k) => card(player.root.localToWorld(V().fromArray(at, 3 * k))))))
  }
  const sway = sways.reduce((sum, v) => sum + v, 0) / sways.length, worst = Math.max(...sways)
  console.log(label.padEnd(10), 'wrist', most.wrist.toFixed(0) + '°', '· curl', curls.map(c => c.toFixed(0)).join(' '), '· off the card', mm(most.thumb), mm(most.index), mm(most.middle),
    '· in from the edge', mm(least) + '–' + mm(deepest), '· farthest tip', mm(most.far), '· opens', mm(wide), '· crossing', (1000 * most.cross).toFixed(1), '· in the card', most.through,
    '· plate', mm(most.plate), '· jump', (1000 * most.jump).toFixed(1), (1000 * most.swing).toFixed(1), '· covers', (100 * covered).toFixed(0) + '%, in the sway', (100 * sway).toFixed(0) + '%, at worst', (100 * worst).toFixed(0) + '%')
  need(most.wrist <= 25, `the wrist bends ${most.wrist.toFixed(0)}°`)
  need(!order, `the fingers do not curl one after the other, ${order}`)
  need(most.thumb < .003, `the thumb is ${mm(most.thumb)} mm off the card`)
  need(most.index < .003, `the index is ${mm(most.index)} mm off the back of the card`)
  need(most.middle < .012, `the middle finger is ${mm(most.middle)} mm off the back of the card`)
  need(least > .011 && deepest < .028, `the thumb holds the card ${mm(least)} to ${mm(deepest)} mm in from its edge`)
  need(most.far < .045, `a fingertip is ${mm(most.far)} mm away from the card it holds`)
  need(wide > .03 && wide < .075, `the hand opens ${mm(wide)} mm on its way`)
  need(most.cross < .003, `a finger goes ${(1000 * most.cross).toFixed(1)} mm into another`)
  need(most.through < 15, `${most.through} points of the hand are inside the card`)
  need(most.plate > .004, `the hand comes ${mm(most.plate)} mm from the plate`)
  need(most.jump < .012, `the fingers jump ${mm(most.jump)} mm between frames`)
  // On a sled the arm swings from the bar to the card and off it within a few frames.
  need(most.swing < (d.sled ? .032 : .012), `the hand jumps ${mm(most.swing)} mm between frames`)
  need(covered < .1, `the hand hides ${(100 * covered).toFixed(0)}% of the depth on the card`)
  need(sway < .15 && worst < .35, `the hand hides ${(100 * worst).toFixed(0)}% of the depth as the diver sways`)
}
if (verbose) for (const [bone, { off, r }] of flesh) console.log(bone.name, off.toArray().map(mm).join(' '), mm(r))
assert(frames > 500, 'Missing frames with the card in the hand')
for (const text of failed) console.error('FAIL', text)
assert.equal(failed.size, 0, failed.size + ' faults in the hand on the tag')
console.log('A relaxed hand takes the tag in every discipline')
