import { clock, events } from './engine.ts'

// Elapsed performances, not scheduled starts, forecasts or record standings.
// The engine never reads these numbers. QA and the logbook share this sample.
const verticalBlue = 'https://www.molchanovs.com/blogs/latest/vertical-blue-2023'
const athens = 'https://kr.molchanovs.com/en/blogs/latest/2025-cmas-world-championship-freediving-indoor'
type Performance = {
  code: 'CWT' | 'CWTB' | 'CNF' | 'FIM' | 'DYN' | 'DYNB' | 'DNF'
  athlete: string
  metres: number
  seconds: number
  source: string
}
export const calibrationTimes: readonly Performance[] = [
  { code: 'CWT', athlete: 'Alenka Artnik', metres: 120, seconds: 208,
    source: 'https://www.youtube.com/watch?v=DQRPaLZ0Q2M' },
  { code: 'CWT', athlete: 'Davide Carrera', metres: 130, seconds: 198, source: verticalBlue },
  { code: 'CWT', athlete: 'Alexey Molchanov', metres: 133, seconds: 253, source: verticalBlue },
  { code: 'CWTB', athlete: 'Arnaud Jerald', metres: 122, seconds: 215,
    source: 'https://www.youtube.com/watch?v=MoMLls3reXo' },
  { code: 'CWTB', athlete: 'Arnaud Jerald', metres: 125, seconds: 234,
    source: 'https://www.deeperblue.com/arnaud-jerald-sets-new-cmas-mens-constant-weight-bifins-world-record/' },
  { code: 'FIM', athlete: 'William Trubridge', metres: 116, seconds: 249,
    source: 'https://www.deeperblue.com/nitsch-and-trubridge-two-world-records/' },
  { code: 'FIM', athlete: 'William Trubridge', metres: 122, seconds: 264,
    source: 'https://www.youtube.com/watch?v=vhDosqctl_k' },
  { code: 'FIM', athlete: 'Alexey Molchanov', metres: 133, seconds: 282, source: verticalBlue },
  { code: 'CNF', athlete: 'William Trubridge', metres: 88, seconds: 210,
    source: 'https://www.youtube.com/watch?v=vF4PN8-2YSk' },
  { code: 'CNF', athlete: 'William Trubridge', metres: 101, seconds: 248,
    source: 'https://www.youtube.com/watch?v=PUcpzf0rbAw' },
  { code: 'CNF', athlete: 'William Trubridge', metres: 102, seconds: 253,
    source: 'https://www.deeperblue.com/william-trubridge-makes-steinlager-sequel-102m-takes-world-record/' },
  { code: 'DYN', athlete: 'Mirela Kardašević', metres: 284, seconds: 241, source: athens },
  { code: 'DYN', athlete: 'Julia Kozerska', metres: 284, seconds: 313, source: athens },
  { code: 'DYN', athlete: 'Mateusz Malina', metres: 326.5, seconds: 271, source: athens },
  { code: 'DNF', athlete: 'Shell Eisenberg', metres: 125, seconds: 169,
    source: 'https://californiadiver.com/californias-shell-eisenberg-breaks-long-standing-usa-womens-freediving-record-228/' },
  { code: 'DNF', athlete: 'Alejandro Lemus', metres: 134, seconds: 193,
    source: 'https://www.deeperblue.com/alejandro-lemus-wins-olmec-open-sets-new-freediving-record-mexico/' },
]

// Subsequent check using the same fixed inputs as the original 16 dives.
// Keep separate so regressions on unseen examples cannot hide in the mean.
const pool2026 = 'https://www.molchanovs.com/blogs/latest/world-apnea-aida-2026-pool-world-championships'
const depth2026 = 'https://us.molchanovs.com/blogs/latest/world-apnea-2026-depth-world-championships'
export const comparisonTimes: readonly Performance[] = [
  { code: 'CNF', athlete: 'Petar Klovar', metres: 96, seconds: 225, source: depth2026 },
  { code: 'CNF', athlete: 'Alexey Molchanov', metres: 93, seconds: 270, source: depth2026 },
  { code: 'FIM', athlete: 'Nataliia Zharkova', metres: 107, seconds: 220,
    source: 'https://www.molchanovs.com/blogs/latest/2026-cmas-world-championship-freediving-depth' },
  { code: 'DYNB', athlete: 'Magdalena Solich-Talanda', metres: 270, seconds: 244, source: pool2026 },
  { code: 'DNF', athlete: 'Mateusz Malina', metres: 252, seconds: 280, source: pool2026 },
  { code: 'DYN', athlete: 'Mateusz Malina', metres: 325, seconds: 272, source: pool2026 },
]
const performances = [...calibrationTimes, ...comparisonTimes].sort((a, b) => a.metres - b.metres)

type Result = { code: string, time: number, result: number, card: string }

function panel(rows: readonly Performance[], log?: Result) {
  const code = rows[0].code
  const pool = events[code].pool
  const row = (name: string, metres: number, time: number, source?: string) => {
    const average = ((pool ? metres : metres * 2) / time).toFixed(2)
    const data = '<span>' + name + (source ? ' ↗' : '') + '<small>' + metres +
      ' m</small></span><span>' + clock(time) + '</span><strong>' + average + ' m/s</strong>'
    return source ? '<a href="' + source + '" target="_blank" rel="noopener noreferrer">' + data + '</a>'
      : '<div class="paceSelf">' + data + '</div>'
  }
  return '<details class="legCard paceSamples"><summary>' + (log ? 'Competition pace · ' + code :
    code + ' · ' + rows[0].metres + (rows.length > 1 ? '–' + rows.at(-1).metres : '') + ' m') + '</summary>' +
    (log ? row('Your dive', log.result, log.time) : '') +
    rows.map(r => row(r.athlete, r.metres, r.seconds, r.source)).join('') +
    '<small>' + (pool ? 'Average over the full distance, including turns.' :
      'Average over the descent and ascent, including the turn.') +
    ' Tap a name for the source.</small></details>'
}

export function competitionPace(log: Result) {
  if (log.card !== 'white' || !Number.isFinite(log.time) || log.time <= 0 ||
    !Number.isFinite(log.result) || log.result <= 0) return ''
  const rows = performances.filter(r => r.code === log.code && Math.abs(log.result - r.metres) <= .1 * log.result)
  return rows.length ? panel(rows, log) : ''
}

export function paceLibrary() {
  const codes = ['CWT', 'CWTB', 'FIM', 'CNF', 'DYN', 'DYNB', 'DNF']
  return '<h2 class="trainingIntro">Competition pace</h2>' +
    '<p class="sub">Published dive times from elite competitions. Open a discipline to see how pace varies. ' +
    'Your white cards show examples within 10% of your result. Reserve is a game mechanic.</p>' +
    '<div class="grid paceLibrary">' +
    [...codes].map(code => panel(performances.filter(r => r.code === code))).join('') + '</div>'
}
