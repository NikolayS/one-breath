// On the first pull and the way back to the float a no-fins swimmer passes
// close to the rope. A wrist can clear it while the bent fingers go through.
import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import { trainingProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const scene = cameraScene(0)
const { root, suit } = scene.player
const { joints } = suit.mesh.geometry.attributes
const hands = ['RightHand', 'LeftHand'].map(name => {
  const vertices = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.startsWith(name))
  assert(vertices.length, 'Missing skin for ' + name)
  return { name, vertices, xyz: new Float32Array(3 * vertices.length) }
})
const p = V(), axis = V()

function swim(hz: number, offset: number, interval?: number) {
  const site = sites[0]
  const dive = scene.dive = new Dive({
    code: 'CNF', site, target: 10, mode: 'Training', assist: true, training: trainingProfile(),
    perks: loadout(fresh(), events.CNF, site).perks,
  })
  const stroke = strokeControl(dive)
  let last = -Infinity, down = Infinity, up = Infinity, entryPixels = Infinity
  dive.start()
  for (let frame = 0; frame < 45 * hz && !dive.finished; frame++) {
    if (dive.phase === 'plate' && dive.atPlateTime > .22) dive.turn()
    if (interval && dive.t - last > interval) {
      last = dive.t
      stroke.press(dive)
    }
    stroke.tick(dive, 1 / hz, !interval || dive.t - last < .1)
    if (dive.up && dive.d < 2) break
    const entry = dive.phase === 'down' && dive.t >= 1.9 && dive.t <= 3
    const returning = dive.up && dive.d <= 4.6
    if (!entry && !returning) continue
    scene.time = dive.t + offset
    scene.render(0)
    root.updateMatrixWorld(true)
    scene.camera.updateMatrixWorld(true)
    for (const { name, vertices, xyz } of hands) {
      skin(suit, vertices, xyz)
      let distance = Infinity
      for (let i = 0; i < xyz.length; i += 3) {
        p.fromArray(xyz, i).applyMatrix4(root.matrixWorld).sub(scene.lineGroup.position)
        distance = Math.min(distance, p.distanceTo(scene.diveLine.sample(-p.y, axis)))
        if (!dive.up) {
          p.add(scene.lineGroup.position).project(scene.camera)
          axis.add(scene.lineGroup.position).project(scene.camera)
          entryPixels = Math.min(entryPixels, Math.abs(p.x - axis.x) * scene.w / 2)
        }
      }
      // The rope has a 10.5 mm radius. Leave space between the samples too.
      assert(distance > .02, `${name} at ${dive.t.toFixed(3)} s is ${(1000 * distance).toFixed(1)} mm from the axis`)
      if (dive.up) up = Math.min(up, distance)
      else down = Math.min(down, distance)
    }
  }
  assert(Number.isFinite(down + up), 'Missing CNF entry or return')
  assert(entryPixels > 5, 'The opening outsweep looks like a rope grip')
  console.log('CNF hand to line axis, mm', hz, interval ?? 'hold', Math.round(1000 * down), Math.round(1000 * up))
}

// The same phase of the stroke meets a different part of the bow each time.
swim(90, 3.115)
swim(60, 6, 1.3)
swim(120, 12, 2.4)
