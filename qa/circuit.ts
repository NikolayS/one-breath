// End-to-end playtest of the tour, kit progression and animation in real time.
// Keeps an independent in-memory profile. Never reads a player's saves.
// With --fast it runs on a clock of its own. An hour of play then takes about
// half a minute, and comes out the same however busy the computer is.
import { setTimeout as sleep } from 'node:timers/promises'
import { appendFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { Mesh, Group, MeshBasicMaterial } from 'three'
import { sites, tour } from '../src/world.ts'
import { waterline } from '../src/surface.ts'
import { Film, inspect, timeline } from '../src/film.ts'
import { randGen } from '../src/ocean.ts'
import { saveProfile } from '../src/profile.ts'
import { fresh } from '../src/equipment.ts'
const fast = process.argv.includes('--fast')
const [length = '3600', file] = process.argv.slice(2).filter(arg => arg !== '--fast')
const duration = +length
let played = 0
const clock = () => (fast ? played : performance.now())
const pause = async (ms: number) => {
  if (fast) played += ms
  else await sleep(ms)
}
const start = clock(),
  seconds = () => (clock() - start) / 1000
const rng = randGen(9238)
let state = fresh(),
  total = 0,
  poses = 0
const mat = new MeshBasicMaterial()
for (let n = 0; seconds() < duration; n++) {
  const { Athlete, strokePose } = await import('../src/diver.ts?try=' + n)
  const { events, Dive, range } = await import('../src/engine.ts?try=' + n)
  const { loadout, buy, gear } = await import('../src/equipment.ts?try=' + n)
  const scene = new Group(),
    sea = { mat: () => mat }
  const stage = tour[n]
  const k = n - tour.length,
    order = [
      'CNF',
      'DYN',
      'CWT',
      'FIM',
      'NLT',
      'CWTB',
      'DNF',
      'VWT',
      'DYNB',
      'SKA',
      '2×50',
      'STA',
      '8×50',
      '4×50',
      '16×50',
    ]
  const code = stage?.code || order[k % order.length]
  const e = events[code]
  const site =
    sites[stage?.site ?? (e.pool ? 4 : (k * 7 + 6) % sites.length === 4 ? 2 : (k * 7 + 6) % sites.length)]
  const [low, high, step, defaultAim] = range(code, site.limit)
  const goal =
    stage?.target ??
    (e.speedEvent
      ? defaultAim
      : Math.min(
          high,
          Math.floor(
            (k < 15 ? defaultAim * 1.4 : k < 30 ? defaultAim * 2 : k < 45 ? high : defaultAim) / step,
          ) * step,
        ))
  // Spend only earned credits. Upgrade one useful item between rounds.
  const slot = [3, 7, 0, 1, 2, 8, 6, 5, 4, 9, 10, 11][n % 12]
  const existing = gear.find((x) => x.id === state.equipped[slot])
  const wanted = gear
    .filter((g) => g.s === slot && g.val > existing.val && g.price <= state.credits)
    .sort((a, b) => b.val - a.val || a.price - b.price)[0]
  if (wanted) assert(buy(state, wanted.id))
  const kit = loadout(state, e, site)
  const actor = new Athlete(scene, sea, kit.perks)
  const options = { code, site, target: goal, perks: kit.perks, mode: 'Competition', assist: n % 4 === 1 }
  const d = new Dive(options),
    copy = new Dive(options),
    film = new Film(),
    samples = []
  const rate = d.sta ? 8 : [2, 1, 2, 3, 4][n % 5],
    hz = [45, 60, 24, 30, 72][n % 5]
  let last = clock(),
    phase = d.phase,
    delay = 0,
    wait = 0,
    acc = 0,
    cycle = 0,
    frames = 0,
    peak = 0,
    worst = null,
    totalMs = 0
  const limbs = [...actor.arms, ...actor.legs]
  const positions = limbs.map(() => null)
  let held = false,
    nextChange = 0,
    glideAt = 16 + rng() * 7
  d.start()
  while (!d.finished && seconds() < duration && d.elapsed < 1500) {
    const now = clock(),
      dt = Math.max(0.001, Math.min(0.16, (now - last) / 1000))
    last = now
    acc += dt * (waterline(d).shot > 0 ? 1 : rate)
    while (acc >= 1 / 90 && !d.finished) {
      if (phase !== d.phase) {
        phase = d.phase
        delay = d.elapsed + 0.33 + rng() * 0.74
      }
      if (d.phase === 'plate' || (d.phase === 'wall' && (!d.sprint || d.energy >= 65))) {
        if (d.elapsed > delay) d.turn()
      }
      if (d.phase === 'protocol' && d.elapsed > delay) {
        d.signal(d.protocol)
        delay = d.elapsed + 0.41 + rng() * 0.45
      }
      if (d.fillDue) d.chargeFill()
      if (d.ears > 0.7 || d.check > 0) {
        if (!wait) wait = d.elapsed + (0.13 + rng() * 0.2) * rate
        if (d.elapsed >= wait) {
          d.equalize()
          wait = 0
        }
      } else wait = 0
      if (d.elapsed > nextChange) {
        held = d.sta
          ? d.focus < 0.5
          : d.pool
            ? d.sprint || d.v < d.maxSpeed * 0.9
            : d.up
              ? d.d > 4 || d.v > -0.44
              : d.d < glideAt || d.v < 0.42
        nextChange = d.elapsed + (d.sta ? 0.31 : 0.36 + rng() * 0.7)
      }
      const before = d.phase
      d.tick(1 / 90, held)
      acc -= 1 / 90
      if (before !== d.phase && d.phase === 'protocol') acc = 0
      d.events.length = 0
      assert(Number.isFinite(d.energy + d.d + d.v + d.t))
      // A tagged diver pushes off beside the plate and can settle a little
      // below it. Give that moment the centimetre that qa/check.ts allows.
      const room = d.up && d.tag ? .01 : 0
      assert(d.energy >= 0 && d.energy <= 100 && d.d >= 0 && d.d <= goal + room)
    }
    if (d.t && !d.finished) {
      const t0 = performance.now(),
        eq = d.t - d.lastEq
      cycle = d.cycle
      actor.animate(strokePose(d, cycle, seconds()))
      totalMs += performance.now() - t0
      for (let i = 0; i < limbs.length; i++) {
        const tip = limbs[i].c,
          prev = positions[i]
        const instant = prev ? prev.distanceTo(tip) / dt : 0
        assert(Number.isFinite(instant))
        if (instant > peak) {
          peak = instant
          worst = [i, d.phase, +d.t.toFixed(2), +eq.toFixed(2)]
        }
        positions[i] = tip.clone()
      }
      film.take(d, cycle)
      if (frames % 7 === 0 && d.phase !== 'protocol') samples.push([d.t, d.d, d.energy])
      frames++
      poses++
    }
    await pause(Math.max(1, 1000 / hz - (clock() - now) + rng() * 2))
  }
  let err = 0,
    energyErr = 0
  for (const [t, pos, energy] of samples) {
    if (t >= film.frames.at(-1)[0] / 1000) continue
    inspect(copy, film.frames, t)
    err = Math.max(err, Math.abs(copy.d - pos))
    energyErr = Math.max(energyErr, Math.abs(copy.energy - energy))
  }
  if (d.finished) {
    const surface = {
      mask: d.maskAt,
      hand: d.signalAt,
      voice: d.protocol === 3 ? d.deadline : null,
      end: d.deadline,
    }
    if (d.protocol === 3) {
      const movie = timeline({ film: film.frames, surface, mode: d.opts.mode })
      assert.equal(movie.sample(copy, movie.end), '“I’m OK”')
      assert.equal(copy.protocol, 3)
      assert.equal(copy.tag, d.tag)
      actor.animate(strokePose(copy, copy.cycle, movie.end))
      assert(actor.heldMask.visible && !actor.facegear.visible)
      movie.sample(copy, movie.start)
      actor.animate(strokePose(copy, copy.cycle, movie.start))
      assert(!actor.heldMask.visible && actor.facegear.visible)
    }
    if (d.card === 'white' && stage) state.completed.push(stage.id)
    state.credits +=
      Math.round(d.coins * (1 + (kit.perks.pace || 0))) + (stage && d.card === 'white' ? stage.bonus : 0)
    state.logs.unshift({
      code,
      site: site.id,
      card: d.card,
      time: d.t,
      target: goal,
      trace: d.trace,
      splits: d.splits,
      film: film.frames,
      surface,
    })
    let recovered
    assert(
      saveProfile(state, (_, v) => {
        recovered = JSON.parse(v)
      }),
    )
    assert.equal(state.credits, recovered.credits)
    assert.equal(recovered.logs.length, n + 1)
    state = recovered
    total++
  }
  scene.traverse((node) => node instanceof Mesh && node.geometry.dispose())
  const result = {
    date: new Date().toISOString(),
    n,
    code,
    site: site.name,
    goal,
    rate,
    hz,
    frames,
    card: d.card || 'partial',
    reserve: +d.energy.toFixed(2),
    credits: state.credits,
    bought: wanted?.name,
    awards: state.completed.length,
    peak: +peak.toFixed(2),
    worst,
    positionError: +err.toFixed(3),
    reserveError: +energyErr.toFixed(3),
    animationMs: +(totalMs / Math.max(1, frames)).toFixed(3),
    heap: Math.round(process.memoryUsage().heapUsed / 1e6),
  }
  if (file) appendFileSync(file, JSON.stringify(result) + '\n')
  console.log(JSON.stringify(result))
}
console.log(
  'Completed',
  total,
  'dives in',
  Math.round(seconds()),
  's,',
  poses,
  'poses and',
  state.completed.length,
  'tour stages',
)
