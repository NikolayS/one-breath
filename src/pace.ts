import type { Kit } from './engine.ts'
import { returnBlade } from './balance.ts'

// Phase boundaries and depth samples come from the same film as the replay.
// Keep the summary small enough to survive eviction of the full recording.
export const depthEvents = ['CWT', 'CWTB', 'FIM', 'CNF']
// VWT also has a tag and a self-powered return, but the descent is a ride.
const depthSplits = (code: string) => code === 'VWT' || depthEvents.includes(code)
const dynamicEvents = ['DYN', 'DYNB', 'DNF']
export type Splits = {
  ms: number[]
  spent: number[]
  // For dynamic apnea, time from touching the wall to pressing Turn.
  // The first length starts at the official top and has no turn.
  wait?: (number | null)[]
}

// Time each length to first contact. Waiting, rotating and pushing off
// all belong to the next length. The last one can end mid-pool.
function lengths(log): Splits | null {
  const count = Math.ceil(log.target / 50)
  if (!Number.isFinite(count) || count < 1) return null
  if (log.legs?.wait?.length === count && log.legs.ms?.length === count &&
      log.legs.spent?.length === count) return log.legs
  const frames: number[][] = log.film
  if (!frames?.length || frames[0][6] !== 3) return null
  const end = frames.at(-1)
  if (end[6] !== 6 || end[1] !== Math.round(100 * log.target)) return null
  const ms: number[] = [], spent: number[] = [], wait: (number | null)[] = [null]
  let start = 0, reserve = Math.round((log.entryReserve ?? 100) * 10)
  function close(t: number, energy: number) {
    if (!Number.isFinite(t) || !Number.isFinite(energy) || t <= start || energy > reserve) return false
    ms.push(t - start)
    spent.push(reserve - energy)
    start = t
    reserve = energy
    return true
  }
  for (let i = 1; i < frames.length; i++) {
    const row = frames[i], prev = frames[i - 1]
    if (row[6] !== 3 || row[7] === prev[7]) continue
    if (row[7] !== ms.length + 1 || row[7] >= count) return null
    // The fastest turn can have no stationary frame. New films also
    // record the contact clock in the first frame after the turn.
    let wall = i
    while (wall && frames[wall - 1][6] === 4) wall--
    const touch = frames[wall][18] ?? (wall < i ? frames[wall][0] : null)
    const a = frames[wall - 1], b = frames[wall]
    if (touch == null || !a || touch < a[0] || touch > b[0]) return null
    const fraction = b[0] === a[0] ? 1 : (touch - a[0]) / (b[0] - a[0])
    if (!close(touch, Math.round(a[3] + fraction * (b[3] - a[3])))) return null
    const turn = row[9] * 10
    wait.push(turn >= touch - 5 && turn <= row[0] + 5 ? Math.max(0, turn - touch) : null)
  }
  return close(end[0], end[3]) && ms.length === count ? { ms, spent, wait } : null
}

// Old recordings can put the first ascent frame well after the actual turn.
// The centisecond timestamp can round up to 5 ms before the last plate sample.
function turnTime(plate, up) {
  const recorded = up[9] * 10
  return recorded >= plate[0] - 5 && recorded < up[0] - 5 ? Math.max(plate[0], recorded) : up[0]
}
export function legTimes(log): Splits | null {
  if (dynamicEvents.includes(log.code)) return lengths(log)
  if (!depthSplits(log.code)) return null
  if (log.legs) return log.legs
  const frames = log.film
  if (!Array.isArray(frames) || !frames.length || !frames.every(Array.isArray)) return null
  const plate = frames.find(r => r[6] === 1)
  const up = frames.find(r => r[6] === 2)
  const end = frames.find(r => r[6] === 6)
  if (!plate || !up?.[10] || !end || !(plate[0] > 0 && plate[0] <= up[0] && up[0] < end[0])) return null
  const lastPlate = frames[frames.indexOf(up) - 1]
  // Recover legacy VWT splits only when the film has a coherent turn.
  // A damaged recording must not block a save while older films are trimmed.
  if (lastPlate?.[6] !== 1 || lastPlate[0] < plate[0] || lastPlate[0] > up[0] ||
    ![plate, lastPlate, up, end].every(r => Number.isFinite(r[0]) && Number.isFinite(r[3]))) return null
  const turn = turnTime(lastPlate, up)
  const left = turn < up[0] ? lastPlate[3] : up[3]
  // Reserve is recorded in tenths of a point. Older logs started full.
  const entry = Math.round((log.entryReserve ?? 100) * 10)
  return {
    ms: [plate[0], turn - plate[0], end[0] - turn],
    spent: [entry - plate[3], plate[3] - left, left - end[3]],
  }
}

// A change of suit colour can be ignored. A change that affects the
// reserve matters both to the replay comparison and to the practice tip.
type Setup = { mode: string, kit?: Kit, weather?: { water?: number } }
const effects: (keyof Kit)[] = ['speed', 'eff', 'eq', 'glide', 'suitMm', 'beltKg', 'neckKg',
  'neoprene', 'trim', 'flex', 'optic']
export function sameSetup(a: Setup, b: Setup) {
  return a.mode === b.mode && a.kit && b.kit && a.weather?.water === b.weather?.water &&
    returnBlade(a.kit) === returnBlade(b.kit) &&
    !!a.kit.clip === !!b.kit.clip && effects.every(k => a.kit[k] === b.kit[k])
}

export function previousDive(logs, plan, before = -1, needFilm = false) {
  const pool = dynamicEvents.includes(plan.code)
  if (!pool && !depthSplits(plan.code)) return null
  return logs.find((l, i) => i > before && l.card === 'white' && l.site === plan.site &&
    l.code === plan.code && l.target === plan.target && l.system === plan.system &&
    (plan.code !== 'VWT' || returnBlade(l.kit) === returnBlade(plan.kit)) &&
    (pool || !!l.assist === !!plan.assist) && (!needFilm || l.film?.length) && legTimes(l)) || null
}

// Gold tick at the position of the last comparable swimmer at the same
// elapsed dive time. Never feed its input, timing or grade to the simulation.
export function paceAt(log, seconds) {
  const frames = log.film
  const t = seconds * 1000
  let lo = 0, hi = frames.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (frames[mid][0] <= t) lo = mid + 1
    else hi = mid
  }
  const b = frames[lo]
  const pool = dynamicEvents.includes(log.code)
  if (t >= frames.at(-1)[0]) return pool ? { depth: log.target, label: 'Finished' } : { depth: 0, label: 'Surfaced' }
  const a = frames[lo - 1] || [0, 0, 0, 0, 0, 0, 0]
  const turn = a[6] === 1 && b[6] === 2 ? turnTime(a, b) : b[0]
  const from = turn < b[0] ? turn : a[0]
  const mix = Math.min(1, Math.max(0, (t - from) / Math.max(1, b[0] - from)))
  return {
    depth: (a[1] + mix * (b[1] - a[1])) / 100,
    label: pool ? (a[6] === 4 ? 'Wall' : 'Last') :
      ['Last ↓', 'Plate', 'Last ↑'][(t >= turn ? b : a)[6]] || 'Surfaced',
  }
}

export function splitTime(legs: Splits, index: number) {
  return legs.ms.slice(0, index).reduce((sum, ms) => sum + ms, 0) / 1000
}

export function legStart(legs: Splits, index: number) {
  const lead = legs.wait || index === 1 ? 1.5 : .35
  return Math.max(0, splitTime(legs, index) - lead)
}

export const lengthLabel = (index: number, target: number) => 50 * index + '–' + Math.min(target, 50 * (index + 1)) + ' m'

const total = list => list.reduce((a, b) => a + b, 0)
// A quick tap can land in the same recorded frame as the tag. The
// tenth-second display cannot resolve that interval to an exact zero.
const elapsed = ms => ms < 50 ? '&lt;0.1 s' : (Math.round(ms / 100) / 10).toFixed(1) + ' s'
// Use the same film timestamp and precision for the result and its
// breakdown. The live clock truncates seconds and can be one second behind.
export function splitClock(log) {
  const legs = legTimes(log)
  if (!legs) return null
  const ticks = Math.round(total(legs.ms) / 100)
  const seconds = Math.floor(ticks / 10) % 60
  return Math.floor(ticks / 600) + ':' + String(seconds).padStart(2, '0') + '.' + ticks % 10
}
const delta = n => (Math.abs(n) < 0.05 ? '±0.0' : (n > 0 ? '+' : '−') + Math.abs(n).toFixed(1))

export function splitCard(logs, log, playIcon) {
  const legs = legTimes(log)
  if (!legs) return ''
  const index = logs.indexOf(log)
  const other = index >= 0 && previousDive(logs, log, index)
  const ref = other && legTimes(other)
  const playable = index >= 0 && log.film?.length
  const sum = total(legs.ms)
  const sled = log.code === 'VWT'
  const title = legs.wait ? 'Pool splits' : sled ? 'VWT · ' + returnBlade(log.kit) : 'Dive splits'
  const labels = legs.wait ? legs.ms.map((_, i) => lengthLabel(i, log.target)) :
    [sled ? 'Sled' : 'Descent', 'At plate', 'Ascent']
  const rows = labels.map((name, i) => {
    const spent = (legs.spent[i] / 10).toFixed(1)
    const change = ref ? delta((legs.ms[i] - ref.ms[i]) / 1000) + ' s' : ''
    const cells = '<b>' + (playable ? playIcon : '') + name + '</b><strong>' + elapsed(legs.ms[i]) +
      '</strong><span>' + spent + '</span>' + (ref ? '<em>' + change + '</em>' : '')
    return playable ? '<button class="splitRow" data-do="legReplay.' + index + '-' + i +
      '" aria-label="Replay ' + name.toLowerCase() + ', ' + elapsed(legs.ms[i]) + ', ' + spent +
      ' reserve points spent' + (ref ? ', change ' + change : '') + '">' + cells + '</button>'
      : '<div class="splitRow">' + cells + '</div>'
  }).join('')
  return '<section class="legCard' + (legs.wait ? ' lengths' : '') + (ref ? ' paired' : '') +
    '"><div class="spread"><h3>' + title + '</h3>' +
    '<b>' + elapsed(sum) + '</b></div><div class="legStrip" aria-hidden="true">' +
    legs.ms.map(v => '<i style="flex:' + v + '"></i>').join('') +
    '</div><div class="splitRow splitKey"><span>' + (legs.wait ? 'Length' : 'Phase') + '</span><span>Time</span><span>Spent</span>' +
    (ref ? '<span>Change</span>' : '') + '</div>' + rows +
    '<small>Spent in reserve points' + (playable ? ' · Tap to replay' : '') + '</small>' +
    (legs.wait && legs.ms.length > 1 ? '<small>Each turn counts toward the next length.</small>' : '') +
    (ref ? '<p>vs. last white card <b>' + delta((sum - total(ref.ms)) / 1000) + ' s</b> · <b>' +
      delta((log.entryReserve ?? 100) - (other.entryReserve ?? 100) +
        (total(ref.spent) - total(legs.spent)) / 10) + ' pts</b> left</p>' :
      log.card === 'white' ? '<p>Repeat this setup in Training to compare your pace.</p>' : '') +
    '</section>'
}
