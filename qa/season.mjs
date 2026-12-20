// Real-time soak and pace search. Each run reopens the current engine so that
// balance changes are exercised during development. Writes no player data.
import { appendFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
const start = performance.now(),
  duration = Number(process.argv[2] || 3600),
  dest = process.argv[3]
const tested = new Map()
let trial = 0,
  previous = '',
  failures = 0
const order = [
  'CWTB',
  'DYNB',
  'FIM',
  'CNF',
  'CWT',
  'STA',
  'DNF',
  'DYN',
  'VWT',
  '2×50',
  'SKA',
  'NLT',
  '4×50',
  '8×50',
  '16×50',
]
while (performance.now() - start < duration * 1000) {
  const { Dive, range } = await import('../docs/engine.js?trial=' + trial)
  const code = order[trial % order.length],
    round = Math.floor(trial / order.length)
  const [min, max, step, normal] = range(code, 160)
  const tier = round % 3
  const target = [normal, Math.min(max, normal * 2), max][tier]
  const key = code + '-' + tier
  const best = tested.get(key)
  const coast = best
    ? Math.min(0.99, Math.max(0.46, best.coast + Math.sin(trial * 19) * 0.15))
    : [0.68, 0.83, 0.59][tier]
  const upgrades = { eff: 0.21, glide: 0.09, speed: 0.11, eq: 0.17 }
  const s = new Dive({
    code,
    target,
    mode: 'Competition',
    perks: tier === 2 ? upgrades : {},
    site: { current: [0, 0.15, 0.05][tier], fresh: round % 2 === 1 },
  })
  const speed = s.sta ? 8 : s.sprint ? 4 : 2
  const fps = [60, 30, 45, 24, 90][trial % 5]
  let frames = 0,
    stall = 0,
    last = performance.now(),
    delay = 0,
    touch = 0,
    maxLag = 0,
    acc = 0
  s.start()
  while (!s.finished && s.elapsed < 1350 && performance.now() - start < duration * 1000) {
    const now = performance.now(),
      gap = (now - last) / 1000
    last = now
    maxLag = Math.max(gap, maxLag)
    if (gap > 0.3) stall++
    acc += Math.min(0.15, gap) * (s.phase === 'protocol' || s.phase === 'count' ? 1 : speed)
    while (acc >= 1 / 90 && !s.finished) {
      if (previous !== s.phase) {
        delay = s.elapsed + 0.32
        previous = s.phase
      }
      if (s.fillDue) s.chargeFill()
      if (s.ears > 0.78 || s.check > 0) {
        if (!touch) touch = s.elapsed + 0.24
        if (s.elapsed >= touch) {
          s.equalize()
          touch = 0
        }
      } else touch = 0
      if (s.elapsed > delay) {
        if (s.phase === 'plate' || (s.phase === 'wall' && (!s.sprint || s.energy >= 63))) s.turn()
        if (s.phase === 'protocol') {
          s.signal(s.protocol)
          delay = s.elapsed + 0.41
        }
      }
      const held = s.sta
        ? s.focus < 0.5
        : s.up
          ? s.d > 5 || s.v > -0.4
          : s.pool
            ? s.sprint || s.v < s.maxSpeed * coast
            : s.d < 21 || s.v < 0.43
      s.tick(1 / 90, held)
      s.events.length = 0
      acc -= 1 / 90
      if (!Number.isFinite(s.d + s.v + s.t + s.energy) || s.d < 0 || s.energy < 0 || s.d > s.target)
        throw Error('Invariant failed at ' + key)
    }
    frames++
    await wait(Math.max(1, 1000 / fps - (performance.now() - now)))
  }
  const merit = s.card === 'white' ? s.energy * 0.68 - s.t * 0.32 : -1e5 + s.progress
  if (!best || merit > best.merit) tested.set(key, { merit, coast })
  const info = {
    time: new Date().toISOString(),
    trial,
    code,
    tier,
    target,
    card: s.card || 'partial',
    coast: +coast.toFixed(3),
    seconds: +s.t.toFixed(2),
    left: +s.energy.toFixed(2),
    glide: +s.glide.toFixed(2),
    fps,
    frames,
    stall,
    maxLag: +maxLag.toFixed(4),
  }
  if (!tier && s.card && s.card !== 'white') failures++
  if (dest) appendFileSync(dest, JSON.stringify(info) + '\n')
  console.log(trial, code, target, info.card, info.left, info.seconds, 's', frames, 'frames')
  trial++
}
console.log(
  'Completed',
  trial,
  'trials in',
  Math.round((performance.now() - start) / 1000),
  's. Failed defaults:',
  failures,
)
