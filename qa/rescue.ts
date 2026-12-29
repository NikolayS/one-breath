// After a blackout the safety diver comes, holds the diver and brings them up.
// It is shown calmly, and the recorded attempt does not change by it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { trainingProfile } from '../src/training.ts'
import { strokePose } from '../src/diver.ts'
import { waterline } from '../src/surface.ts'
const { Rescue } = await import('../src/rescue.ts').catch(() => ({})) as any
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const shown = src.match(/^  if \(dive\.blackout \|\| dive\.intervention\) \{[\s\S]*?^  \}/m)![0]
assert(/display\.rescue\.step\(dt\)[\s\S]+if \(!display\.rescue\.done\)\s*\{\s*display\.render\(dt\)/.test(shown),
  'A blackout must render the rescue until the response is complete')
assert(Rescue)

const pool = sites.find(s => s.pool)!
const lost: [string, Dive][] = []
for (const [code, target, late] of [['CWTB', 40, 0], ['CWT', 40, 1], ['CNF', 40, 0], ['FIM', 30, 1], ['VWT', 60, 0], ['DYN', 100, 0], ['STA', 480, 0]] as const) {
  const d = new Dive({ code, target, site: code === 'DYN' || code === 'STA' ? pool : sites[0], training: trainingProfile(code === 'STA' ? { xp: 1100 } : {}) } as any)
  d.start()
  for (let i = 0; i < 60 * 300 && !d.finished; i++) {
    if (d.ears > .7) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall' || (late && d.phase === 'down' && d.energy < 30)) d.turn()
    d.tick(1 / 60, true)
  }
  assert(d.blackout, code + ' ' + d.reason)
  lost.push([code, d])
}
for (const [code, d] of lost) {
  const kept = JSON.stringify([d.d, d.t, d.phase, d.best, d.energy, d.card, d.reason, d.trace.length, d.turnAt])
  const r = new Rescue(d)
  let { depth } = r.view, near = 0, seconds = 0
  assert(Math.abs(depth - d.depth) < 1e-9, code + ' starts somewhere else')
  for (const hz of [1 / 60]) for (; !r.done; seconds += hz) {
    assert(seconds < 9, 'The rescue takes too long')
    r.step(hz)
    const speed = (depth - r.view.depth) / hz
    assert(speed > -.5 && speed < 1.3, code + ' is thrown around at ' + speed.toFixed(2) + ' m/s')
    assert(r.near >= near - 1e-9 && r.near <= 1)
    depth = r.view.depth; near = r.near
    // The scene settles the pose before it draws the diver.
    const pose = strokePose(r.view, 0, seconds) as any
    r.settle(pose)
    assert(Object.values(pose).every(v => typeof v !== 'number' || Number.isFinite(v)), 'Pose')
    assert(!pose.power && !pose.signal, code + ' still swims or signals')
  }
  assert(seconds >= 4.5, 'Two seconds of black again')
  assert.equal(near, 1, 'Nobody came')
  if (!d.pool) assert(d.d - depth > 1.2 || depth < 1.1, code + ' stayed down')
  else assert(waterline(r.view).air > .95, code + ' stayed under water')
  assert.equal(JSON.stringify([d.d, d.t, d.phase, d.best, d.energy, d.card, d.reason, d.trace.length, d.turnAt]), kept, code + ' changed the record')
}
console.log('PASS ·', lost.map(([code]) => code).join(', '), '· the safety diver brings everybody up')
