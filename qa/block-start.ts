// CMAS 2025 §§4.1.3.2 and 4.2.1. The horn starts the clock.
// Check the moving skin, pockets and blade against the actual block slope.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { demo, Film, timeline } from '../src/film.ts'
import { Race } from '../src/race.ts'
import { V } from '../src/ocean.ts'
import { waterline } from '../src/surface.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const opts = { code: '2×50', target: 100, site: sites[4], mode: 'Competition', system: 'CMAS' }
const live = new Dive(opts), film = new Film()
live.start()
live.tick(live.count, true)
assert(live.events.includes('horn') && live.t === 0 && live.d === 0)
const race = new Race(live, 'Club pace')
const distances = []
for (let i = 0; i < 200; i++) {
  live.tick(.01, true)
  film.take(live, live.cycle)
  if (i < 140) {
    assert(Math.abs(race.at(live.t).d - live.d) < .01, 'The pacer left on another clock')
    assert.equal(live.cycle, 0, 'Kick before immersion')
    if (i < 10) assert.equal(live.d, 0, 'No reaction time')
  }
  distances.push(live.d)
}
assert(live.cycle > 0)
const track = timeline({ ...opts, film: JSON.parse(JSON.stringify(film.frames)) })
const replay = new Dive({ ...opts, mode: 'Training' })
const cues = []
track.effects({ cue: id => cues.push(id) }, -.01, .01)
assert.deepEqual(cues, ['horn'])
for (let i = 139; i >= 0; i--) {
  track.sample(replay, (i + 1) / 100)
  assert(Math.abs(replay.d - distances[i]) < .001)
}

for (const finVariant of [0, 5]) {
  const w = cameraScene(0, { finVariant })
  w.dive = replay
  const { root, head, suit } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const hands = [-1, 1].map(sign => Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => /Hand/.test(suit.list[joints.getX(i)].name) &&
      sign * suit.mesh.geometry.attributes.position.getX(i) > 0))
  const p = V()
  const lip = () => Math.max(p.z + 25.009, p.y - .627 + .0822 * (p.z + 25))
  const wet = []
  let previous
  for (let i = 0; i < 190; i++) {
    const t = i / 100
    track.sample(replay, t)
    w.time = 5 + t
    w.render(0)
    root.updateMatrixWorld(true)
    if (previous) assert(previous.distanceTo(root.position) < .06, 'Jump in pelvis')
    previous = root.position.clone()
    let foot = Infinity, blade = -Infinity, tip = Infinity
    for (const part of w.player.mono.root.children) {
      const v = part.geometry?.attributes.position
      if (!v) continue
      for (let j = 0; j < v.count; j++) {
        p.fromBufferAttribute(v, j).applyMatrix4(part.matrixWorld)
        foot = Math.min(foot, lip())
        blade = Math.max(blade, p.y)
      }
    }
    assert(foot > -.006 && (t > .56 || foot < .008), 'Foot lost contact at ' + t)
    for (const indices of hands) {
      const hand = skin(suit, indices)
      let grip = Infinity
      for (let j = 0; j < hand.length; j += 3) {
        p.fromArray(hand, j).applyMatrix4(root.matrixWorld)
        grip = Math.min(grip, lip())
        tip = Math.min(tip, p.y)
      }
      assert(grip > -.006 && (t > .15 || grip < .008), 'Hand missed the lip at ' + t)
    }
    const mask = head.localToWorld(V(0, .096, .155))
    const depths = [tip, mask.y, root.position.y, blade]
    depths.forEach((y, k) => {
      if (y < 0 && wet[k] == null) wet[k] = t
      else if (wet[k] != null) assert(y < 0, 'Broke the surface again')
    })
  }
  assert(.9 < wet[0] && wet[0] < wet[1] && wet[1] < wet[2] && wet[2] < wet[3] && wet[3] < 1.48)
  w.state.view = 2
  for (const t of [1.14, .96]) {
    track.sample(replay, t)
    w.time = 5 + t
    w.render(0)
    assert.equal(w.camera.position.y > 0, t < wet[1], 'Rewinding the first-person crossing')
  }
  console.log('Monofin', finVariant, 'entry in seconds, fingertips, mask, hips, blade', wet)
}

// Older competition films are indistinguishable by discipline and rules alone.
const old = { ...demo(opts.code, 4, 100, {}, 'CMAS'), mode: 'Competition', card: 'white' }
timeline(old).sample(live, .52)
assert(!waterline(live).jumping && live.d === 0)
assert(!new Race(new Dive(opts), 'My fastest replay', [old]).at(.52).blockStart)
for (const override of [{ mode: 'Training' }, { system: 'AIDA' }, { code: '16×50' }, { code: 'DYN' }])
  assert(!waterline(new Dive({ ...opts, ...override })).jumping)
