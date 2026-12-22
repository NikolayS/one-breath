import { legTimes, previousDive } from './pace.ts'
import type { Kit } from './engine.ts'

type Segment = { ms: number[], spent: number[] }
type Attempt = {
  code: string, site: number, target: number, card: string, time: number, mode: string,
  system: string, assist?: boolean, legs?: Segment, kit?: Kit, film?: number[][],
  coast?: { start: number, metres: number }, blackout?: boolean, intervention?: boolean,
  fillStop?: string, surface?: unknown
}
type Moment = { title: string, note: string, at: number }
const legs = ['descent', 'turn', 'ascent']
const cost = (l: Segment) => l.spent.reduce((sum, pts) => sum + pts, 0)
const effects: (keyof Kit)[] = ['speed', 'eff', 'eq', 'glide', 'suitMm', 'beltKg', 'neckKg',
  'neoprene', 'trim', 'flex', 'optic', 'clip']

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
  if (split && dive.mode === 'Training') {
    const at = Math.max(0, split.ms[0] / 1000 - 1.7)
    const prev = previousDive(logs, dive, logs.indexOf(dive))
    if (prev && prev.mode === dive.mode && prev.kit && dive.kit &&
        effects.every(k => prev.kit[k] === dive.kit[k])) {
      const before = legTimes(prev)
      const saved = cost(before) - cost(split)
      const delta = split.spent.map((value: number, i: number) => before.spent[i] - value)
      const i = delta.indexOf(saved >= 0 ? Math.max(...delta) : Math.min(...delta))
      const title = saved === 0 ? 'Same reserve cost as last time'
        : (Math.abs(saved) / 10).toFixed(1) + (saved > 0 ? ' fewer' : ' more') + ' points spent'
      const note = !delta[i] ? 'All three splits matched your previous white card.'
        : 'Your ' + legs[i] + ' used ' + (Math.abs(delta[i]) / 10).toFixed(1) +
          (delta[i] > 0 ? ' fewer' : ' more') + ' reserve points than on your last white card.'
      return { title, note, at: i === 0 ? 0 : i === 1 ? at : Math.max(0, (split.ms[0] + split.ms[1]) / 1000 - .4) }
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
  if (glideCue != null) return {
    title: glide.metres.toFixed(1) + ' m in one glide',
    note: 'Watch the last stroke before your longest glide.', at: glideCue,
  }
}
