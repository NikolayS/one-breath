import assert from 'node:assert/strict'
import { Group, Vector3, MeshBasicMaterial } from '../docs/assets/three.module.min.js'
import { Athlete, strokePose } from '../docs/diver.js'
import { events, Dive } from '../docs/engine.js'
const mat = new MeshBasicMaterial(),
  sea = { mat: () => mat },
  a = new Athlete(new Group(), sea)
let peak = 0,
  count = 0
for (const [code, e] of Object.entries(events)) {
  if (e.speedEvent > 2) continue
  const d = new Dive({ code, target: 50 })
  for (let i = 0; i < 7; i++) {
    d.t = 44
    d.d = e.pool ? 50 : 0.001
    d.phase = e.pool ? 'swim' : 'up'
    d.drive = 1
    d.turnAt = 20
    d.deadline = 15
    d.protocol = 0
    d.clipAt = d.maskAt = d.signalAt = undefined
    d.surface()
    let prev
    for (let j = 0; j < 240; j++) {
      if (j === 14 && d.gear.clip) d.signal(0)
      if (j === 63 || j === 137) d.signal(d.protocol)
      d.tick(1 / 60, false)
      a.animate(strokePose(d, i / 7 + j / 600, j / 60))
      if (j === 179) {
        const [thumb, index] = a.arms[1].fingers
        const gap = thumb.at(-1).to.distanceTo(index.at(-1).to)
        assert(gap < 0.009, 'OK fingertips too far apart')
        assert(thumb[1].pos.distanceTo(index[1].pos) > 0.042, 'OK circle is closed')
      }
      const tips = [...a.arms, ...a.legs].map((x) => x.c.clone())
      if (prev) for (let n = 0; n < tips.length; n++) peak = Math.max(peak, prev[n].distanceTo(tips[n]) * 60)
      prev = tips
      count++
    }
    assert.equal(a.facegear.visible, false)
    assert.equal(a.heldMask.visible, true)
    const [thumb, index] = a.arms[1].fingers
    assert(thumb.at(-1).to.distanceTo(index.at(-1).to) > 0.026, 'Fingers should release after the signal')
    const at = a.heldMask.localToWorld(new Vector3(-0.049, 0.764, 0.179).sub(a.suit.bones.Head.start))
    assert(at.distanceTo(a.arms[0].fingers[1][1].pos) < 0.001, 'The upper mask rim must stay in the hand')
  }
}
console.log(count, 'poses across surface transitions, max limb speed', peak.toFixed(3))
assert(peak < 7)
