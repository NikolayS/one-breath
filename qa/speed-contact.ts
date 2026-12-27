// Exercise the live athlete and replay without a GPU. The timing pad is
// submerged. An unpowered glide through the last metre can take seconds.
import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { sites, tour } from '../src/world.ts'
import { buy, fresh, gear, loadout, slots } from '../src/equipment.ts'
import { eliteProfile } from '../src/training.ts'
import { Film, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const site = sites[4]
const full = fresh()
full.credits = 1e6
full.completed = tour.map(stage => stage.id)
for (let i = 0; i < slots.length; i++)
  buy(full, gear.filter(g => g.s === i).sort((a, b) => b.val - a.val)[0].id)
let contacts = 0, frames = 0, clearance = 0, peak = 0, highest = -Infinity
function check(lengths: number, release: number, pause: number, novice = false) {
  const code = lengths + '×50', target = 50 * lengths
  const kit = novice ? fresh() : full
  const perks = loadout(kit, events[code], site).perks
  const training = novice ? kit.training : eliteProfile(code)
  const opts = { code, target, site, training, perks, system: 'CMAS', mode: 'Competition' }
  const film = new Film(), w = cameraScene(0, perks)
  const d = w.dive = new Dive(opts)
  const { root, head, suit } = w.player
  const { joints } = suit.mesh.geometry.attributes
  const fingers = Array.from({ length: joints.count }, (_, i) => i)
    .filter(i => /Hand(Index|Middle|Ring|Pinky)/.test(suit.list[joints.getX(i)].name))
  const sample = (at: number) => {
    w.time = at
    w.render(0)
    frames++
    return head.localToWorld(V(0, .029, .146)).y
  }
  const gap = () => {
    const points = skin(suit, fingers), p = V()
    let near = 1
    root.updateMatrixWorld(true)
    for (let i = 0; i < points.length; i += 3) {
      p.fromArray(points, i).applyMatrix4(root.matrixWorld)
      if (p.y < -.1) near = Math.min(near, 25 - Math.abs(p.z))
    }
    return near
  }
  const arrival = (at: number) => {
    const lip = sample(at), hand = gap()
    assert(lip < -.025, code + ' breathing before touch at ' + at)
    assert(Math.abs(hand) < .003, code + ' hand missed the pad by ' + hand)
    highest = Math.max(highest, lip)
    clearance = Math.max(clearance, Math.abs(hand))
    contacts++
  }
  let waits = 0
  const times: number[] = []
  d.start()
  for (let i = 0; i < 90 * 1200 && !d.finished; i++) {
    if (d.phase === 'protocol') {
      d.signal(0)
      continue
    }
    const rest = d.laps > 0 || release < 50
    if (d.recover && (rest ? d.energy > 96 : d.wallTime >= pause)) {
      d.turn()
      film.take(d, d.cycle)
    }
    const before = d.phase
    d.tick(1 / 90, d.d < release || d.laps > 0)
    film.take(d, d.cycle)
    if (before === 'swim' && d.phase !== 'swim' && !d.blackout) {
      arrival(d.t)
      times.push(d.t)
    } else if (d.recover && d.wallTime > .4 && d.wallTime < .42) {
      assert(sample(d.t) > .1, 'No wall recovery')
      waits++
    } else if ((d.phase === 'swim' || d.blackout) && (d.laps + 1) * 50 - d.d < 1.1) {
      assert(sample(d.t) < -.02, code + ' swimmer got air at ' + d.d)
      if (d.d % 50 < 49.95 && i % 8 === 0) assert(gap() > .006, 'Early pad contact')
    }
  }
  if (novice) {
    assert(d.blackout && d.d > 49 && d.d < 50 && !times.length)
    return
  }
  assert(d.card === 'white' && times.length === lengths && waits >= lengths - 2)
  const movie = timeline({ ...opts, site: site.id, film: film.frames, card: d.card })
  const replay = w.dive = new Dive(opts)
  // Walk backward across contacts, including an instant push at the same
  // timestamp and the final touch where no next length exists.
  for (const time of times.reverse()) {
    const at = Math.round(time * 1000) / 1000
    movie.sample(replay, at)
    arrival(at)
    movie.sample(replay, at - .05)
    assert(sample(at - .05) < -.02)
  }
  // The hand can finish its rise during a quick push, with no jump
  // between the wall and the first frame of the next length.
  let prev
  for (let i = -8; i <= 99; i++) {
    const now = times.at(-1) + i / 90
    movie.sample(replay, now)
    sample(now)
    if (prev) peak = Math.max(peak, prev.distanceTo(root.position) * 90)
    prev = root.position.clone()
  }
  assert(peak < 5.9, 'Hip speed at push ' + peak)
}
check(2, 39, 0, true)
check(2, 36, 0)
check(2, 50, 0)
check(4, 50, .08)
check(8, 50, .2)
check(16, 50, 1)
console.log(frames, 'frames,', contacts, 'live and replay touches. Max pad gap',
  (clearance * 1000).toFixed(2), 'mm, least lip depth', (-highest * 1000).toFixed(1),
  'mm, peak hip speed', peak.toFixed(2), 'm/s')
