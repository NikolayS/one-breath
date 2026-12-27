import { clock, events, raceClock } from './engine.ts'

// Elapsed performances, not scheduled starts, forecasts or record standings.
// The engine never reads these numbers. QA and the logbook share this sample.
const verticalBlue = 'https://www.molchanovs.com/blogs/latest/vertical-blue-2023'
const athens = 'https://kr.molchanovs.com/en/blogs/latest/2025-cmas-world-championship-freediving-indoor'
type Performance = {
  code: 'CWT' | 'CWTB' | 'CNF' | 'FIM' | 'DYN' | 'DYNB' | 'DNF'
    | 'NLT' | 'VWT' | 'SKA' | '2×50' | '4×50' | '8×50' | '16×50'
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

// These are comparisons rather than additional targets in the fixed 22.
// See qa/competition-study.md for timing precision and differences in kit.
const belgrade = 'https://diving-hrs.hr/wp-content/uploads/2025/02/SENIOR-RESULTS-BELGRADE-WC-2024-1.pdf'
const athensRaces = 'https://www.fvas.com.ve/wp-content/uploads/2025/05/Resultados-CMAS-Freediving-Indoor-Atenas-2025.pdf'
const belgrade2022 = 'https://us.molchanovs.com/blogs/latest/cmas-freediving-indoor-world-championship-2022'
function races(athlete: string, source: string, times: readonly number[]) {
  return times.flatMap((seconds, i): Performance[] => {
    const code = (['2×50', '4×50', '8×50', '16×50'] as const)[i]
    return seconds ? [{ code, athlete, seconds, metres: 100 * 2 ** i, source }] : []
  })
}

export const fieldTimes: readonly Performance[] = [
  ...races('Denis Arshanov', belgrade, [30.74, 79.54, 212.43]),
  ...races('Mikhail Drozdov', belgrade, [32.46, 79.99, 205.10]),
  ...races('Sofia Strelets', belgrade, [38.02, 109.47, 295.74]),
  ...races('Chiara Zaffaroni', belgrade, [40.78, 93.03, 242.09]),
  ...races('Chiara Zaffaroni', belgrade2022, [0, 0, 0, 668.68]),
  ...races('Emil Lorenz', belgrade, [36.62, 100.68, 418.20]),
  ...races('Derin Toparlak', belgrade2022, [0, 0, 0, 577.61]),
  ...races('Jindřiška Zajacová', belgrade2022, [0, 0, 0, 745.55]),
  ...races('Denis Arshanov', athensRaces, [31.43, 80.59, 214.99]),
  ...races('Sofia Strelets', athensRaces, [37.35, 98.98, 261.97]),
  ...races('Emil Lorenz', athensRaces, [34.22, 96.49, 342.31]),
  { code: 'SKA', athlete: 'Karol Meyer', metres: 61.5, seconds: 108,
    source: 'https://www.deeperblue.com/everything-old-is-new-again-skandalopetra/' },
  { code: 'SKA', athlete: 'Chronis Chlitsios', metres: 80.7, seconds: 148,
    source: 'https://www.dimokratiki.gr/19-07-2016/rekor-stous-agones-tis-karpathou/' },
  { code: 'CNF', athlete: 'Ashley Futral Chapman', metres: 63, seconds: 181,
    source: 'https://www.deeperblue.com/american-women-break-world-national-records-at-deja-blue-iii/' },
  { code: 'CNF', athlete: 'Alessia Zecchini', metres: 74, seconds: 182,
    source: 'https://www.ilnautilus.it/news/2021-07-17/another-world-record-and-six-national-records-at-the-third-day-of-vertical-blue_85879/' },
  { code: 'DNF', athlete: 'Shell Eisenberg', metres: 132, seconds: 168,
    source: 'https://www.deeperblue.com/new-us-freediving-record-dnf-shell-eisenberg/' },
  { code: 'DNF', athlete: 'Jackie Dent', metres: 142, seconds: 190,
    source: 'https://usafreediving.com/wp-content/uploads/2018/06/Jackie-Dent-DNF-142.pdf' },
  { code: 'DNF', athlete: 'Claire Paris', metres: 147, seconds: 191,
    source: 'https://www.deeperblue.com/dr-claire-paris-smashes-two-pan-american-freediving-records/' },
  { code: 'DNF', athlete: 'Tom Gilmore', metres: 153, seconds: 163,
    source: 'https://usafreediving.com/wp-content/uploads/2018/06/Tom-Gilmore-DNF-153-1.pdf' },
  { code: 'DNF', athlete: 'Mateusz Malina', metres: 214, seconds: 251,
    source: 'https://www.bandi.pl/blog/polak-mistrzem-swiata-we-freedivingu/' },
  { code: 'DYNB', athlete: 'Claire Paris', metres: 182, seconds: 187,
    source: 'https://www.deeperblue.com/dr-claire-paris-smashes-two-pan-american-freediving-records/' },
  { code: 'DYN', athlete: 'Mikhail Briantsev', metres: 276, seconds: 205,
    source: 'https://freediving.ru/chempionat-mira-po-apnoe-v-bassejne-2024/' },
  { code: 'VWT', athlete: 'Michael Cheesman', metres: 101, seconds: 164,
    source: 'https://www.deeperblue.com/behind-the-scenes-of-the-new-australian-depth-records/' },
  { code: 'VWT', athlete: 'Annelie Pompe', metres: 126, seconds: 196,
    source: 'https://www.deeperblue.com/new-world-record-in-variable-weight-for-annelie-pompe/' },
  { code: 'VWT', athlete: 'William Winram', metres: 145, seconds: 188,
    source: 'https://williamwinram.com/index.php/2020/09/10/145-meters-variable-weight-world-record/' },
  { code: 'NLT', athlete: 'Michael Cheesman', metres: 106, seconds: 151,
    source: 'https://www.deeperblue.com/behind-the-scenes-of-the-new-australian-depth-records/' },
  { code: 'NLT', athlete: 'Tanya Streeter', metres: 160, seconds: 206,
    source: 'https://www.guinnessworldrecords.com/world-records/freediving-no-limit-%28women%29' },
  { code: 'NLT', athlete: 'Loïc Leferme', metres: 162, seconds: 216,
    source: 'https://www.deeperblue.com/loic-leferme-achieves-162m-in-no-limits/' },
]
const performances = [...calibrationTimes, ...comparisonTimes, ...fieldTimes]
  .sort((a, b) => a.metres - b.metres || a.seconds - b.seconds)

type Result = { code: string, time: number, result: number, card: string }

function panel(rows: readonly Performance[], log?: Result) {
  const code = rows[0].code
  const { pool, speedEvent } = events[code]
  const format = speedEvent ? raceClock : clock
  const context = code === 'SKA' ? 'Times include the team haul.' :
    code === 'NLT' ? 'Historical sled dives. Lift equipment and release times vary.' :
    code === 'VWT' ? 'Choose bifins or a monofin for the ascent. Some historical dives also used rope pulls.' :
    code === 'DYN' ? 'Kardašević used her monofin throughout. Kozerska added arm strokes. The game models monofin propulsion.' :
    speedEvent ? 'The race clock includes every wall stop.' + (speedEvent === 16 ? ' Historical format.' : '') : ''
  const row = (name: string, metres: number, time: number, source?: string) => {
    const average = ((pool ? metres : metres * 2) / time).toFixed(2)
    const meet = !speedEvent || !source ? '' :
      source === belgrade ? ' · Belgrade 2024' : source === belgrade2022 ? ' · Belgrade 2022' : ' · Athens 2025'
    const data = '<span>' + name + (source ? ' ↗' : '') + '<small>' + metres +
      ' m' + meet + '</small></span><span>' + format(time) + '</span><strong>' + average + ' m/s</strong>'
    return source ? '<a href="' + source + '" target="_blank" rel="noopener noreferrer">' + data + '</a>'
      : '<div class="paceSelf">' + data + '</div>'
  }
  return '<details class="legCard paceSamples"><summary>' + (log ? 'Competition pace · ' + code :
    code + ' · ' + rows[0].metres + (rows[0].metres !== rows.at(-1).metres ? '–' + rows.at(-1).metres : '') + ' m') + '</summary>' +
    (log ? row(speedEvent ? 'Your race' : 'Your dive', log.result, log.time) : '') +
    rows.map(r => row(r.athlete, r.metres, r.seconds, r.source)).join('') +
    '<small>' + (context ? context + ' ' : '') + (pool ? 'Average over the full distance, including turns.' :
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
  const codes = [...new Set(performances.map(r => r.code))]
  return '<h2 class="trainingIntro">Competition pace</h2>' +
    '<p class="sub">Published times from competitions and record attempts. Open a discipline to see how pace varies. ' +
    'Your white cards show examples within 10% of your result. Reserve is a game mechanic.</p>' +
    '<div class="grid paceLibrary">' +
    codes.map(code => panel(performances.filter(r => r.code === code))).join('') + '</div>'
}
