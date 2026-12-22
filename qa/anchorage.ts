import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Athlete } from '../src/diver.ts'
import { V } from '../src/ocean.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { tubeRadii } from '../src/float-fit.ts'
import { shoreRadius } from '../src/horizon.ts'
import { displacement } from '../src/swell.ts'

// Sweep a real mask-to-lens sight line through both obstacles. A clearance
// measured only from the camera misses the diver on the other side.
const w = cameraScene(0)
const material = new MeshBasicMaterial()
const guard = w.safety = new Athlete(new Group(), { mat: () => material }, {}, true)
const { player, camera } = w
const onHead = (actor: Athlete, y: number, z: number) =>
  actor.root.localToWorld(actor.suit.bones.Head.point(V(0, y, z)))
const line = V(), point = V()
let frames = 0, hood = Infinity, rim = Infinity, maxStep = 0, eyeContact = 0
let largestStepAt = ''
for (const id of [1, 31, 70]) for (const buoyModel of [0, 2, 3, 4]) {
  const d = w.dive = new Dive({ code: 'CWT', target: 10, site: sites[id], perks: { buoyModel } })
  d.phase = 'ready'
  const [radius, section] = tubeRadii(d.gear)
  for (const aspect of [.48, 1.86]) for (const zoom of [.75, 1, 1.78]) {
    camera.aspect = aspect
    w.w = w.host.clientWidth = aspect * 720
    w.distance = zoom
    let last
    for (let frame = 0; frame <= 180; frame++) {
      w.time = frame / 25 + zoom * .37
      w.yaw = -Math.PI * 2 * frame / 180
      w.pitch = zoom === 1 ? 0 : -.34
      w.render(0)
      camera.updateMatrixWorld()
      const mouth = onHead(player, .648, .11)
      const centre = onHead(guard, .748, .017)
      const look = guard.head.getWorldDirection(V())
      if (look.dot(mouth.clone().sub(centre).normalize()) > .96) eyeContact++
      if (last !== undefined && Math.abs(camera.position.y - last) > maxStep) {
        maxStep = Math.abs(camera.position.y - last)
        largestStepAt = [id, buoyModel, aspect, zoom, frame].join('/')
      }
      last = camera.position.y
      const delta = line.subVectors(camera.position, mouth)
      const t = Math.max(0, Math.min(1, point.subVectors(centre, mouth).dot(delta) / delta.lengthSq()))
      hood = Math.min(hood, point.copy(mouth).addScaledVector(delta, t).distanceTo(centre))
      // Inspect a line segment in the bobbing tube's own frame.
      w.buoy.updateWorldMatrix(true, false)
      const a = w.buoy.worldToLocal(mouth.clone())
      const b = w.buoy.worldToLocal(camera.position.clone())
      for (let i = 0; i <= 72; i++) {
        const p = point.lerpVectors(a, b, i / 72)
        const dr = Math.abs(Math.hypot(p.x, p.z) - radius)
        const dy = Math.abs(p.y - .014)
        const gap = buoyModel ? Math.max(dr - section, dy - .1) : Math.hypot(dr, dy) - section
        rim = Math.min(rim, gap)
      }
      frames++
    }
  }
}
console.log({ frames, hood, rim, maxStep, eyeContact, largestStepAt })
assert(hood > .15 && rim > .008)
assert(maxStep < .12, 'Camera jump at ' + largestStepAt)
assert(eyeContact > frames * .38)
assert(shoreRadius(sites[0]) < shoreRadius(sites[9]))
assert.equal(shoreRadius(sites[2]), 0)
for (const id of [4, 2, 35, 15]) assert.equal(displacement(sites[id], 0, 0, 2), 0)
assert(Math.abs(displacement(sites[8], 0, 0, 1)) > Math.abs(displacement(sites[9], 0, 0, 1)))
