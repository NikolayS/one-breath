import assert from 'node:assert/strict'
import { Dive, events, range } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { loadout, fresh } from '../docs/equipment.js'
import { strokeControl } from '../docs/glide.js'
import { strokePose } from '../docs/diver.js'
import { strokeSound } from '../docs/sound.js'
import { Film, inspect, ascentDemo } from '../docs/film.js'
import { V } from '../docs/ocean.js'
import { cameraScene } from './camera-scene.mjs'

const site = sites[0]
const rig = fresh()
function atTurn(code, hz = 90, target = 90) {
  const d = new Dive({ code, site, target, assist: true, training: { xp: 1100, practice: { [code]: 300 } },
    perks: loadout(rig, events[code], site).perks })
  d.start()
  for (let i = 0; i < hz * 200 && d.phase !== 'plate' && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    d.tick(1 / hz, d.d < 21 || d.v < .36)
  }
  assert.equal(d.phase, 'plate')
  assert.equal(d.kickAccent, 0)
  for (let i = 0; i < hz / 2; i++) d.tick(1 / hz, false)
  d.turn()
  return d
}

for (const code of ['CWT', 'CWTB', 'VWT']) {
  const delay = ascentDemo({ code, site: 1, target: 90, system: 'AIDA', delay: 7 })
  assert(delay.film.some(f => f[1] > 9000 && f[2] > 40))
  assert(delay.film.some(f => f[1] > 9170 && f[2] === 0))
  assert(delay.film.every(f => f[11] <= 9000))
  assert.equal(delay.film.at(-1)[6], 6)
  for (const place of sites.filter(s => !s.pool)) {
    const target = range(code, place.limit)[1]
    const preview = ascentDemo({ code, site: place.id, target, system: 'AIDA' })
    assert(preview.ascentPreview && preview.breath && preview.film.some(row => row[6] === 2 && row[10]))
    assert.equal(preview.film.at(-1)[6], 6, code + ' preview at ' + place.name)
  }
  for (const hz of [30, 60, 90, 120]) {
    const slipping = atTurn(code, hz)
    for (let i = 0; i < 4 * hz; i++) slipping.tick(1 / hz, false)
    assert(slipping.sinking && slipping.d > 90 && !slipping.atBottomStop)
    for (let i = 0; i < 6 * hz; i++) slipping.tick(1 / hz, true)
    assert(slipping.d < 89 && slipping.v < 0 && slipping.best === 90)
    for (const wait of [0, 7]) {
      const tap = atTurn(code, hz)
      const control = strokeControl(tap)
      for (let i = 0; i < wait * hz; i++) control.tick(tap, 1 / hz, false)
      const before = tap.cycle
      const from = tap.d
      if (wait) {
        assert(tap.d > tap.target && tap.atBottomStop && tap.drive < 1e-8, 'Missing passive sink to the stopper')
        assert(tap.kickAccent > .97, 'Waiting used the first kick')
      }
      control.press(tap)
      for (let i = 0; i < 4 * hz; i++) control.tick(tap, 1 / hz, false)
      assert.equal(tap.cycle - before, 1, code + ' tap must complete exactly one cycle')
      assert(tap.settled && tap.d < from - .4 && tap.strokeCost > 0, code + ' first kick from ' + from)
    }
  }
  const d = atTurn(code)
  // Same avatar, conditions and pressure with the former constant tempo.
  const even = atTurn(code)
  Object.defineProperty(even, 'kickLoad', { value: 0 })
  const film = new Film()
  const turn = d.t
  const atPivot = d.cycle
  let first, rate, cruise, sample, firstComplete
  for (let i = 1; i <= 15 * 90; i++) {
    d.tick(1 / 90, true)
    even.tick(1 / 90, true)
    film.take(d, d.cycle)
    if (d.cycle >= atPivot + 1) firstComplete ??= i / 90
    if (i === 90) assert(d.kickAccent < .12)
    if (i === 180) first = d.cycle
    if (i === 270) {
      rate = d.cycle - first
      assert(rate * d.e.period > 1.58)
      assert(d.kickAccent > .97)
      sample = strokePose(d, d.cycle, d.t)
      assert(sample.kick > .97)
      const steady = strokeSound({ cycle: d.cycle, drive: d.drive, e: d.e })
      assert(strokeSound(d).gain > steady.gain)
    }
    if (i === 540) {
      assert(d.d < even.d - .4, 'The opening strokes must actually accelerate the diver')
      assert(d.strokeCost > even.strokeCost && d.energy < even.energy && d.urge > even.urge)
    }
    if (i === 1260) cruise = d.cycle
  }
  assert(d.cycle - cruise < rate && d.cycle - cruise > 1 / d.e.period)
  const replay = new Dive({ code, site, target: 90, perks: d.gear, breath: d.breath })
  for (const second of [10, 3, 1, 3]) {
    inspect(replay, film.frames, turn + second)
    if (second === 3) {
      assert(Math.abs(replay.cycle - sample.cycle) < .02)
      assert(Math.abs(replay.kickAccent - sample.kick) < .01)
    }
  }
  d.d = 8
  assert.equal(d.kickAccent, 0)
  assert(firstComplete > 1.7 && firstComplete < 2.45, 'First kick mistimed relative to the pivot')
  console.log(code, '· turn through first cycle', firstComplete.toFixed(2), 's · opening cadence', (1 / rate).toFixed(2), 's/cycle')
}

// Measure the actual flexed mesh near the line, including the pivot.
const scene = cameraScene(0), point = V()
let minimum = Infinity, railGap = Infinity, frames = 0
for (const code of ['CWT', 'CWTB', 'VWT']) for (const depth of [20, 90]) {
  const d = scene.dive = atTurn(code, 90, depth)
  const { player } = scene
  let low = Infinity, high = -Infinity
  for (let i = 1; i <= 360; i++) {
    d.tick(1 / 90, true)
    scene.time = d.t
    scene.render(0)
    const meshes = code === 'CWT' ? [player.mono.object] : player.legs.map(l => l.blade.object)
    for (const mesh of meshes) {
      mesh.updateWorldMatrix(true, false)
      const pos = mesh.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
        const radius = Math.hypot(point.x, point.z + .49)
        minimum = Math.min(minimum, radius - .033)
        assert(radius > .31 || Math.abs(point.y + depth + .94) > .05, 'Blade hit the plate')
      }
    }
    if (code !== 'CWT') {
      for (const leg of player.legs) for (const rail of leg.blade.stripes) {
        rail.updateWorldMatrix(true, false)
        const local = player.root.matrixWorld.clone().invert().multiply(rail.matrixWorld)
        const pos = rail.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(local)
          railGap = Math.min(railGap, leg.side * point.x)
        }
      }
    }
    if (i > 155) {
      low = Math.min(low, player.legs[0].c.z)
      high = Math.max(high, player.legs[0].c.z)
    }
    frames++
  }
  if (depth === 90) assert(high - low > .46, 'Ankle sweep too small')
}
assert(railGap > .003, 'Alternating blades crossed the centre plane')
assert(minimum > 0, 'Fin crossed the rope')
// Keep the stopper and the bottom of the blade between the replay
// header and the controls at full extension, in both orientations.
for (const [width, height] of [[393, 682], [1280, 720]]) {
  const test = cameraScene(0)
  test.lineGroup.add(test.ring)
  test.w = test.host.clientWidth = width
  test.h = test.host.clientHeight = height
  test.camera.aspect = width / height
  test.camera.updateProjectionMatrix()
  const d = test.dive = atTurn('CWT')
  for (let i = 0; i < 90 * 7; i++) d.tick(1 / 90, false)
  assert(d.atBottomStop)
  test.time = d.t
  test.render(0)
  test.camera.updateMatrixWorld()
  const clipY = (1 - test.ring.getWorldPosition(point).project(test.camera).y) * height / 2
  assert(clipY > 90 && clipY < height / 2)
  const mesh = test.player.mono.object
  const pos = mesh.geometry.attributes.position
  for (let j = 0; j < pos.count; j++) {
    point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld).project(test.camera)
    assert((1 - point.y) * height / 2 < height - 165, 'Blade behind replay controls')
  }
}
console.log('PASS ·', frames, 'turn and ascent frames · minimum fin clearance', (minimum * 1000).toFixed(1), 'mm')
