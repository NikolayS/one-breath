import { legStart, legTimes, lengthLabel, previousDive, splitTime, type Splits } from './pace.ts'
import type { Kit } from './engine.ts'

type Attempt = {
  code: string, site: number, target: number, card: string, time: number, mode: string,
  system: string, assist?: boolean, legs?: Splits, kit?: Kit, film?: number[][],
  coast?: { start: number, metres: number }, blackout?: boolean, intervention?: boolean,
  fillStop?: string, surface?: unknown, entryReserve?: number, weather?: { water?: number }
}
type Section = { at: number, end: number, seconds: number, points: number }
type Pair = { label: string, index: number, current: Section, previous: Section }
type Moment = { title: string, note: string, at: number, pair?: Pair, length?: number }
const legs = ['descent', 'turn', 'ascent']
const cost = (l: Splits) => l.spent.reduce((sum, pts) => sum + pts, 0)
const effects: (keyof Kit)[] = ['speed', 'eff', 'eq', 'glide', 'suitMm', 'beltKg', 'neckKg',
  'neoprene', 'trim', 'flex', 'optic']

// Align the two recordings by metres travelled on the same leg. Use the
// first crossing of each mark so a stall or a backslide stays in the
// cost of the next metre. Reserve samples are in tenths of a point.
function crossings(log: Attempt, split: Splits, leg: 0 | 2) {
  const start = leg ? split.ms[0] + split.ms[1] : 0
  const end = start + split.ms[leg]
  const reserve = Math.round((log.entryReserve ?? 100) * 10) - (leg ? split.spent[0] + split.spent[1] : 0)
  const marks = [{ ms: start, energy: reserve }]
  let distance = 0, ms = start, energy = reserve
  const sample = (time: number, progress: number, left: number) => {
    while (marks.length < log.target && progress >= marks.length * 100) {
      const t = (marks.length * 100 - distance) / (progress - distance)
      marks.push({ ms: ms + (time - ms) * t, energy: energy + (left - energy) * t })
    }
    distance = progress
    ms = time
    energy = left
  }
  for (const row of log.film) {
    if (row[6] !== leg || row[0] < start || row[0] >= end) continue
    const progress = leg ? log.target * 100 - row[1] : row[1]
    if (![progress, row[0], row[3]].every(Number.isFinite) || row[0] < ms) return
    sample(row[0], progress, row[3])
  }
  // The final sample belongs to the next phase, but it still brackets
  // metre marks missed by the recorder immediately before the transition.
  if (marks.length === 1 || log.target * 100 - distance > 250) return
  sample(end, log.target * 100, reserve - split.spent[leg])
  marks.push({ ms: end, energy: reserve - split.spent[leg] })
  return marks
}

function compareSection(log: Attempt, prev: Attempt, index: number, leg: number, change: number): Pair | undefined {
  if (!prev.film?.length || Math.abs(change) < 5 || !Number.isInteger(log.target) || log.target < 5) return
  const here = legTimes(log), before = legTimes(prev)
  if (leg === 1) {
    const turn = (s: Splits) => ({
      at: Math.max(0, s.ms[0] / 1000 - 1.7), end: (s.ms[0] + s.ms[1]) / 1000,
      seconds: s.ms[1] / 1000, points: s.spent[1] / 10,
    })
    return { label: 'At the plate', index, current: turn(here), previous: turn(before) }
  }
  const phase = leg === 0 ? 0 : 2
  const a = crossings(log, here, phase), b = crossings(prev, before, phase)
  if (!a || !b) return
  const width = 5
  const section = (marks: typeof a, i: number): Section => ({
    at: Math.max(0, marks[i].ms / 1000 - 1.25),
    end: marks[i + width].ms / 1000,
    seconds: (marks[i + width].ms - marks[i].ms) / 1000,
    points: Math.round(marks[i].energy - marks[i + width].energy) / 10,
  })
  // Ignore small differences within the precision of the recorded samples.
  // Look for the biggest contribution in the direction of the leg total.
  let best: Pair, strongest = 4
  for (let i = 0; i <= log.target - width; i++) {
    const current = section(a, i), previous = section(b, i)
    const delta = Math.sign(change) * Math.round((previous.points - current.points) * 10)
    if (delta <= strongest || current.seconds <= 0 || previous.seconds <= 0) continue
    strongest = delta
    const from = phase ? log.target - i : i
    const to = phase ? from - width : from + width
    const label = (phase ? 'Ascent' : 'Descent') + ' · ' + from + ' → ' + to + ' m'
    best = { label, index, current, previous }
  }
  return best
}

// Show each swimmer arriving at the same wall, even when the swims
// differ in pace. The numbers cover the whole length after that touch.
function poolMoment(log: Attempt, here: Splits, prev?: Attempt, index?: number): Moment | undefined {
  const before = prev && legTimes(prev)
  const biggest = (changes: number[]) => changes.reduce((best, v, i) =>
    Math.abs(v) > Math.abs(changes[best]) ? i : best, 0)
  const wall = here.wait.map((v, i) => {
    const old = before?.wait?.[i]
    return v == null || (before && old == null) ? 0 : v - (old ?? 0)
  })
  const turn = biggest(wall)
  if (!before) {
    if (!turn) return
    return { title: 'Turn at ' + turn * 50 + ' m',
      note: 'You pressed Turn ' + (wall[turn] / 1000).toFixed(2) + ' s after contact. Watch the push-off and glide.',
      length: turn, at: legStart(here, turn) }
  }
  const effort = here.spent.map((v, i) => v - before.spent[i])
  const time = here.ms.map((v, i) => v - before.ms[i])
  const change = biggest(effort)
  const compareTurn = Math.abs(wall[turn]) >= 300
  const i = compareTurn ? turn : Math.abs(effort[change]) >= 5 ? change : biggest(time)
  const length = lengthLabel(i, log.target)
  const section = (split: Splits) => ({
    at: legStart(split, i), end: splitTime(split, i + 1),
    seconds: split.ms[i] / 1000, points: split.spent[i] / 10,
  })
  const current = section(here)
  const pair = prev.film?.length ? { label: length, index, current, previous: section(before) } : undefined
  if (compareTurn) return {
    title: 'Turn at ' + i * 50 + ' m',
    note: 'You pressed Turn ' + (here.wait[i] / 1000).toFixed(2) + ' s after touching the wall, compared with ' +
      (before.wait[i] / 1000).toFixed(2) + ' s last time.',
    at: current.at, pair, length: i,
  }
  const duration = Math.abs(time[i]) < 50 ? 'the same time' :
    (Math.abs(time[i]) / 1000).toFixed(1) + (time[i] > 0 ? ' s longer' : ' s less')
  const points = !effort[i] ? 'the same reserve' :
    (Math.abs(effort[i]) / 10).toFixed(1) + (effort[i] > 0 ? ' more points' : ' fewer points')
  return { title: 'Pace over ' + length,
    note: 'You took ' + duration + ' and used ' + points + ' compared with your last white card.',
    at: current.at, pair, length: i }
}

// Compare reserve actually spent, in the film's integer tenths. A lower
// starting reserve should never appear as an expensive ascent. Ignore
// cosmetic equipment, and make no causal claim about differences in form.
export function diveMoment(logs: Attempt[], dive: Attempt): Moment | undefined {
  const frames = dive.film
  if (!frames?.length) return
  if (dive.blackout || dive.intervention) return {
    title: 'Before the safety intervention',
    note: 'Review the last seconds of movement and the reserve gauge.',
    at: Math.max(0, dive.time - 7),
  }
  if (dive.fillStop) {
    const stop = frames.find(f => f[17] && f[6] === 0)
    if (stop) return {
      title: 'Equalization stopped at ' + (stop[1] / 100).toFixed(1) + ' m',
      note: dive.fillStop === 'missed' ? 'The mouthfill window closed before a charge.'
        : 'The final charge ran out before the turn.',
      at: Math.max(0, stop[0] / 1000 - 4),
    }
  }
  if (dive.card !== 'white') {
    const turn = frames.find(f => f[6] === 2 && !f[10])
    if (turn) return {
      title: 'Early turn at ' + (turn[1] / 100).toFixed(1) + ' m',
      note: 'See where the diver changed direction before the tag.',
      at: Math.max(0, turn[0] / 1000 - 2),
    }
    if (dive.surface) return {
      title: 'Return to the surface', note: 'Watch the finish and check the signal order.',
      at: Math.max(0, dive.time - 2),
    }
    return
  }
  const split = legTimes(dive)
  const glide = dive.coast
  const glideCue = glide?.metres >= .5 ? Math.max(0, glide.start - 1.25) : undefined
  const glideMoment = glideCue == null ? undefined : {
    title: glide.metres.toFixed(1) + ' m in one glide',
    note: 'Watch the last stroke before your longest glide.', at: glideCue,
  }
  if (split && dive.mode === 'Training') {
    const prev = previousDive(logs, dive, logs.indexOf(dive))
    const sameKit = prev && prev.mode === dive.mode && prev.kit && dive.kit && prev.weather?.water === dive.weather?.water &&
      !!prev.kit.clip === !!dive.kit.clip && effects.every(k => prev.kit[k] === dive.kit[k])
    if (split.wait) return poolMoment(dive, split, sameKit ? prev : undefined, logs.indexOf(prev)) ?? glideMoment
    const at = Math.max(0, split.ms[0] / 1000 - 1.7)
    if (sameKit) {
      const before = legTimes(prev)
      const saved = cost(before) - cost(split)
      const delta = split.spent.map((value: number, i: number) => before.spent[i] - value)
      const i = delta.indexOf(saved >= 0 ? Math.max(...delta) : Math.min(...delta))
      const title = saved === 0 ? 'Same reserve cost as last time'
        : (Math.abs(saved) / 10).toFixed(1) + (saved > 0 ? ' fewer' : ' more') + ' points spent'
      const note = !delta[i] ? 'Reserve use matched on all three parts of the dive.'
        : 'Your ' + (i === 1 ? '' : 'full ') + legs[i] + ' used ' + (Math.abs(delta[i]) / 10).toFixed(1) +
          (delta[i] > 0 ? ' fewer' : ' more') + ' reserve points than on your last white card.'
      const pair = compareSection(dive, prev, logs.indexOf(prev), i, delta[i])
      if (pair) return { title, note, pair, at: pair.current.at }
      const descent = glide?.start < split.ms[0] / 1000 ? glideCue ?? 0 : 0
      const ascent = Math.max(0, (split.ms[0] + split.ms[1]) / 1000 - .4)
      const cue = i === 0 ? descent : i === 1 ? at : ascent
      return { title, note, at: delta[i] ? cue : glideCue ?? at }
    }
    const used = (cost(split) / 10).toFixed(1)
    const action = dive.code === 'FIM' ? 'pull' : dive.code === 'CNF' ? 'stroke' : 'kick'
    return {
      title: used + ' reserve points spent',
      note: glideCue != null ? 'Your longest glide was ' + glide.metres.toFixed(1) +
        ' m. Can you earn the same card using fewer points?' :
        'Try releasing after a ' + action + ' on the way up. Compare the cost on your next white card.',
      at: glideCue ?? at,
    }
  }
  return glideMoment
}
