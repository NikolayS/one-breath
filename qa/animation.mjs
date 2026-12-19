import { Group, MeshBasicMaterial, Vector3 } from '../docs/assets/three.module.min.js'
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
  const points = new Map()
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
      const coords = l.geo.attributes.position.array
      const id = name + 'Mesh'
      if (!points.has(id)) points.set(id, new Float32Array(coords))
      const last = points.get(id)
      for (let j = 0; j < coords.length; j += 3) {
        const speed =
          FPS *
          Math.sqrt(
            (coords[j] - last[j]) ** 2 +
              (coords[j + 1] - last[j + 1]) ** 2 +
              (coords[j + 2] - last[j + 2]) ** 2,
          )
        assert(Number.isFinite(speed))
        if (speed > max) {
          max = speed
          bone = name
          stamp = t
        }
      }
      last.set(coords)
    }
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
  )
}
console.log('Peak', worst.toFixed(2))
assert(worst < 8, 'Abrupt jump in the arm or leg surface between frames')
