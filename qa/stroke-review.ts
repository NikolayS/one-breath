import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

// Isolate the arm stroke with a nose clip. Repeat with a mask to
// exercise the handoff between a nose pinch and the next rope catch.
const hz = 90
const degrees = 180 / Math.PI
function trace(code: 'FIM' | 'CNF', mask = false) {
  const perks = mask ? {} : { optic: 1, clip: 0x34afff }
  const d = new Dive({ code, site: sites[2], target: 35, assist: true, perks })
  const w = cameraScene(0, d.gear), control = strokeControl(d)
  w.dive = d
  const { suit, root, arms } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const hands = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => suit.list[joints.getX(i)].name.includes('Hand'))
  const vertices = new Float32Array(3 * hands.length), point = V(), cable = V()
  const previous = arms.map(a => a.end.quaternion.clone())
  const tips = arms.map(() => V()), wrists = arms.map(() => V())
  let releaseSpeed = 0, wristSpeed = 0
  const releases = new Set<string>()
  let frames = 0, uninterrupted = false, elbow = 0, bend = 0, rotation = 0
  let nearest = Infinity, drift = 0, contact = 0, palmGap = Infinity, nextCatch = Infinity
  const left = hands.map(i => suit.list[joints.getX(i)].name.startsWith('Left'))
  d.start()
  for (let i = 0; i < hz * 120 && d.phase !== 'protocol' && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate') d.turn()
    control.tick(d, 1 / hz, true)
    const pivot = mask && d.up && d.t - d.turnAt < 1.3
    if (!pivot && (d.d < (mask ? 3 : 4) || d.d > d.target - (mask ? 2 : 3))) {
      uninterrupted = false
      continue
    }
    w.time = d.t
    w.render(0)
    frames++
    if (pivot && d.t - d.turnAt < .9) {
      // The tag is in the other hand. Hold the same station through
      // the roll, even after the diver's depth gauge starts to rise.
      const a = arms[1]
      point.set(0, .099, -.0378).applyQuaternion(a.end.quaternion).add(a.c)
        .applyMatrix4(root.matrixWorld).sub(w.lineGroup.position)
      drift = Math.max(drift, point.distanceTo(w.diveLine.sample(d.target + .44, cable)))
      contact++
    }
    if (mask) {
      // Include the approach and release as well as the closed fist.
      skin(suit, hands, vertices)
      for (let j = 0; j < vertices.length; j += 3) {
        point.fromArray(vertices, j).applyMatrix4(root.matrixWorld).sub(w.lineGroup.position)
        nearest = Math.min(nearest, point.distanceTo(w.diveLine.sample(-point.y, cable)))
      }
    } else {
      const f = d.cycle % 1
      if (code === 'CNF' && ((f > .64 && f < .68) || f < .054)) {
        // Where the hands overlap in front view, the fingers of one
        // hand should lie clear of the other in side view.
        skin(suit, hands, vertices)
        let front = Infinity, back = -Infinity
        for (let j = 0; j < vertices.length; j += 3) {
          if (Math.abs(vertices[j]) > .015) continue
          if (left[j / 3]) front = Math.min(front, vertices[j + 2])
          else back = Math.max(back, vertices[j + 2])
        }
        if (f < .054) nextCatch = Math.min(nextCatch, front - back)
        else palmGap = Math.min(palmGap, front - back)
      }
      for (const [k, a] of arms.entries()) {
        if (code === 'FIM') {
          // Measure in the swimmer's frame. A planted hand can be
          // perfectly stable and still snap back on the next frame.
          const tip = a.fingers[2][2].to
          const phase = (f + .5 * k) % 1
          if (uninterrupted && phase >= .2 && phase < .39) {
            releases.add(d.phase + k)
            releaseSpeed = Math.max(releaseSpeed, hz * tip.distanceTo(tips[k]))
            wristSpeed = Math.max(wristSpeed, hz * a.c.distanceTo(wrists[k]))
          }
          tips[k].copy(tip)
          wrists[k].copy(a.c)
        }
        const fore = a.c.clone().sub(a.b)
        const palm = a.end.quaternion
        elbow = Math.max(elbow, degrees * fore.angleTo(a.b.clone().sub(a.a)))
        bend = Math.max(bend, degrees * fore.angleTo(point.set(0, 1, 0).applyQuaternion(palm)))
        if (uninterrupted) rotation = Math.max(rotation, degrees * hz * previous[k].angleTo(palm))
        previous[k].copy(palm)
      }
      uninterrupted = true
    }
  }
  assert.equal(d.phase, 'protocol')
  assert(frames > hz * 20)
  if (mask) {
    console.log('FIM · nearest skin to line, pivot grip drift (mm)', (1000 * nearest).toFixed(1), (1000 * drift).toFixed(1))
    assert(nearest > .010 && nearest < .013, 'Hand penetrated or missed the rope')
    assert(contact >= .85 * hz && drift < .003, 'Free immersion pivot released the rope too early')
  } else {
    console.log(code, '· elbow flexion, wrist bend (°), peak hand rotation (°/s)', ...[elbow, bend, rotation].map(n => n.toFixed(1)))
    assert(elbow < 150, 'Forearm folded back onto the biceps')
    assert(rotation < (code === 'FIM' ? 560 : 760), 'Hand snapped around during catch or recovery')
    assert(bend < (code === 'CNF' ? 26 : 39), 'Wrist folded too far from the forearm')
    if (code === 'FIM') {
      console.log('FIM release · peak wrist and middle fingertip (m/s)', wristSpeed.toFixed(2), releaseSpeed.toFixed(2))
      assert.equal(releases.size, 4, 'Need both hands in both directions')
      assert(wristSpeed < 2.75 && releaseSpeed < 4.15, 'Hand snapped back to the hip after release')
    } else {
      console.log('CNF hand gaps at recovery and next catch (mm)', (1000 * palmGap).toFixed(1), (1000 * nextCatch).toFixed(1))
      assert(palmGap > .002 && palmGap < .08, 'Fingers crossed during no-fins recovery')
      assert(nextCatch > 0 && nextCatch < .025, 'Hands failed to stack and separate before the next pull')
    }
  }
}
trace('FIM')
trace('CNF')
trace('FIM', true)
