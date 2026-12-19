import { skin } from './skin.mjs'
import { Group, MeshBasicMaterial } from '../docs/assets/three.module.min.js'
import { Athlete, strokePose } from '../docs/diver.js'
import assert from 'node:assert/strict'
import { events } from '../docs/engine.js'
import { demo, inspect } from '../docs/film.js'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
const FPS = 45,
  sec = +process.argv[2] || 32
const mat = new MeshBasicMaterial(),
  sea = { mat: () => mat },
  scene = new Group()
const athlete = new Athlete(scene, sea)
let worst = 0
for (const [code, e] of Object.entries(events)) {
  if (e.speedEvent > 2) continue
  const target = e.pool ? (e.speedEvent ? 100 : e.style === 'static' ? 60 : 75) : 30
  const site = e.pool ? 4 : 0
  const s = new Dive({ code, site: sites[site], target }),
    log = demo(code, site, target, {})
  const indices = Array.from(
    { length: athlete.suit.mesh.geometry.attributes.position.count },
    (_, i) => i,
  ).filter((i) => i % Number(process.argv[3] || 14) === 0)
  const last = new Float32Array(indices.length * 3)
  const coords = last.slice()
  const bones = athlete.suit.list
  const prev = bones.map((b) => b.q.clone())
  let largestAngle = 0,
    location = ''
  let max = 0,
    stamp = 0,
    bone = '',
    poses = 0,
    total = 0,
    maxL = 0
  for (let i = 0; i < Math.min(sec, log.time) * FPS; i++) {
    const t = i / FPS
    inspect(s, log.film, t)
    const a = performance.now()
    athlete.animate(strokePose(s, s.filmPhase, t))
    total += performance.now() - a
    poses++
    const limbs = {
      leftArm: athlete.arms[0],
      rightArm: athlete.arms[1],
      leftLeg: athlete.legs[0],
      rightLeg: athlete.legs[1],
    }
    for (const [name, l] of Object.entries(limbs)) {
      const len = l.a.distanceTo(l.b) + l.b.distanceTo(l.c)
      if (name.includes('Arm')) maxL = Math.max(maxL, len)
      assert(Number.isFinite(len) && len < 1)
      assert(Math.abs(len - l.hi.length - l.mid.length) < 1e-5)
    }
    skin(athlete.suit, indices, coords)
    for (let k = 0; k < bones.length; k++) {
      const joint = bones[k]
      const delta = prev[k].angleTo(joint.q)
      if (i && delta > largestAngle) {
        largestAngle = delta
        location = joint.name + ' @ ' + t.toFixed(2)
      }
      prev[k].copy(joint.q)
    }
    if (i)
      for (let j = 0; j < coords.length; j += 3) {
        const speed =
          FPS * Math.hypot(coords[j] - last[j], coords[j + 1] - last[j + 1], coords[j + 2] - last[j + 2])
        assert(Number.isFinite(speed))
        if (speed > max) {
          max = speed
          stamp = t
          const id = indices[j / 3]
          bone = bones[athlete.suit.mesh.geometry.attributes.joints.getX(id)].name + ' #' + id
        }
      }
    last.set(coords)
  }
  worst = Math.max(worst, max)
  console.log(
    code,
    poses,
    'poses, avg ms',
    (total / poses).toFixed(3),
    'max joint surface speed',
    max.toFixed(2),
    bone,
    'at',
    stamp.toFixed(2),
    's, max arm',
    maxL.toFixed(3),
    ((largestAngle * 180) / Math.PI).toFixed(1) + '° ' + location,
  )
}
console.log('Peak', worst.toFixed(2))
assert(worst < 8, 'Abrupt jump in the arm or leg surface between frames')
