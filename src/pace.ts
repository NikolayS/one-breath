// Phase boundaries and depth samples come from the same film as the replay.
// Keep the summary small enough to survive eviction of the full recording.
const depthEvents = ['CWT', 'CWTB', 'FIM', 'CNF']
// Old recordings can put the first ascent frame well after the actual turn.
// The centisecond timestamp can round up to 5 ms before the last plate sample.
function turnTime(plate, up) {
  const recorded = up[9] * 10
  return recorded >= plate[0] - 5 && recorded < up[0] - 5 ? Math.max(plate[0], recorded) : up[0]
}
export function legTimes(log) {
  if (!depthEvents.includes(log.code)) return null
  if (log.legs) return log.legs
  const frames = log.film
  if (!frames?.length) return null
  const plate = frames.find(r => r[6] === 1)
  const up = frames.find(r => r[6] === 2)
  const end = frames.find(r => r[6] === 6)
  if (!plate || !up?.[10] || !end || !(plate[0] > 0 && plate[0] <= up[0] && up[0] < end[0])) return null
  const lastPlate = frames[frames.indexOf(up) - 1]
  const turn = turnTime(lastPlate, up)
  const left = turn < up[0] ? lastPlate[3] : up[3]
  // Reserve is recorded in tenths of a point. Older logs started full.
  const entry = Math.round((log.entryReserve ?? 100) * 10)
  return {
    ms: [plate[0], turn - plate[0], end[0] - turn],
    spent: [entry - plate[3], plate[3] - left, left - end[3]],
  }
}

export function previousDive(logs, plan, before = -1, needFilm = false) {
  if (!depthEvents.includes(plan.code)) return null
  return logs.find((l, i) => i > before && l.card === 'white' && l.site === plan.site &&
    l.code === plan.code && l.target === plan.target && l.system === plan.system &&
    !!l.assist === !!plan.assist && (!needFilm || l.film?.length) && legTimes(l)) || null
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
  if (t >= frames.at(-1)[0]) return { depth: 0, label: 'Surfaced' }
  const a = frames[lo - 1] || [0, 0, 0, 0, 0, 0, 0]
  const turn = a[6] === 1 && b[6] === 2 ? turnTime(a, b) : b[0]
  const from = turn < b[0] ? turn : a[0]
  const mix = Math.min(1, Math.max(0, (t - from) / Math.max(1, b[0] - from)))
  return {
    depth: (a[1] + mix * (b[1] - a[1])) / 100,
    label: ['Last ↓', 'Plate', 'Last ↑'][(t >= turn ? b : a)[6]] || 'Surfaced',
  }
}

export function legStart(legs, index) {
  return Math.max(0, legs.ms.slice(0, index).reduce((sum, ms) => sum + ms, 0) / 1000 - (index === 1 ? 1.5 : .35))
}

const total = list => list.reduce((a, b) => a + b, 0)
const elapsed = ms => (Math.round(ms / 100) / 10).toFixed(1) + ' s'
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
  const rows = ['Descent', 'At plate', 'Ascent'].map((name, i) => {
    const spent = (legs.spent[i] / 10).toFixed(1)
    const change = ref ? delta((legs.ms[i] - ref.ms[i]) / 1000) + ' s' : ''
    const cells = '<b>' + (playable ? playIcon : '') + name + '</b><strong>' + elapsed(legs.ms[i]) +
      '</strong><span>' + spent + '</span>' + (ref ? '<em>' + change + '</em>' : '')
    return playable ? '<button class="splitRow" data-do="legReplay.' + index + '-' + i +
      '" aria-label="Replay ' + name.toLowerCase() + ', ' + elapsed(legs.ms[i]) + ', ' + spent +
      ' reserve points spent' + (ref ? ', change ' + change : '') + '">' + cells + '</button>'
      : '<div class="splitRow">' + cells + '</div>'
  }).join('')
  return '<section class="legCard' + (ref ? ' paired' : '') + '"><div class="spread"><h3>Dive splits</h3>' +
    '<b>' + elapsed(sum) + '</b></div><div class="legStrip" aria-hidden="true">' +
    legs.ms.map(v => '<i style="flex:' + v + '"></i>').join('') +
    '</div><div class="splitRow splitKey"><span>Phase</span><span>Time</span><span>Spent</span>' +
    (ref ? '<span>Change</span>' : '') + '</div>' + rows +
    '<small>Spent in reserve points' + (playable ? ' · Tap to replay' : '') + '</small>' +
    (ref ? '<p>vs. last white card <b>' + delta((sum - total(ref.ms)) / 1000) + ' s</b> · <b>' +
      delta((log.entryReserve ?? 100) - (other.entryReserve ?? 100) +
        (total(ref.spent) - total(legs.spent)) / 10) + ' pts</b> left</p>' :
      log.card === 'white' ? '<p>Repeat this setup in Training to compare your pace.</p>' : '') +
    '</section>'
}
