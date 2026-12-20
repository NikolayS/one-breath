import { records } from './records.ts'
import { athleteSlug } from './routes.ts'

// Keep links independent of ordering in the collection. Two athletes can
// post the same distance in the same event on the same day.
export const seriesId = (r) => athleteSlug([r.org, r.disc.replace('×', 'x'), r.sex].join('-'))
export const resultId = (r) => seriesId(r) + '/' + r.date + '-' + athleteSlug(r.name)

const value = (r) => {
  if (r.mark.endsWith(' m')) return parseFloat(r.mark)
  const [minutes, seconds] = r.mark.split(':')
  return Number(minutes) * 60 + Number(seconds)
}
const speed = (r) => r.disc.endsWith('×50')
const score = (r) => value(r) * (speed(r) ? -1 : 1)
const series = new Map()
const results = new Map()
for (const r of records) {
  const key = seriesId(r)
  if (!series.has(key)) series.set(key, [])
  series.get(key).push(r)
  results.set(resultId(r), r)
}
for (const group of series.values()) {
  // Use the stronger performance as the day's best. The ordering of
  // attempts within that date is unknown.
  group.sort((a, b) => b.date.localeCompare(a.date) || score(b) - score(a))
}
export const lookupResult = (id) => results.get(id) || series.get(id)?.[0]
export const progression = (r) => series.get(seriesId(r))

export function changeFromEarlier(r) {
  // Year-only entries have enough precision to compare across years only.
  const earlier = progression(r).find((p) => {
    const precision = Math.min(r.date.length, p.date.length)
    return p.date.slice(0, precision) < r.date.slice(0, precision)
  })
  if (!earlier) return ''
  const delta = Number((value(r) - value(earlier)).toFixed(3))
  if (delta === 0) return 'Matched'
  if (speed(r)) return Math.abs(delta) + (delta < 0 ? ' s faster' : ' s slower')
  return (delta > 0 ? '+' : '−') + Math.abs(delta) + (r.disc === 'STA' ? ' s' : ' m')
}

// Equal horizontal spacing avoids stacking taps on dates one day apart.
// The axis describes performance order, never elapsed calendar time.
function plot(group, selected, btn, esc) {
  const entries = group.slice().reverse()
  const values = entries.map(score)
  const min = Math.min(...values), max = Math.max(...values)
  const y = (v) => min === max ? 50 : 88 - 76 * (v - min) / (max - min)
  const points = values.map((v, i) => (i + .5) * 100 / entries.length + ',' + y(v)).join(' ')
  const columns = entries.map((r) => {
    const title = esc([r.date, r.name, r.mark, r.pending ? 'Provisional' : ''].filter(Boolean).join(' · '))
    return btn('progress.' + resultId(r), '<i style="top:' + y(score(r)) + '%"></i>', 'resultPoint',
      'title="' + title + '" aria-label="' + title + '" aria-pressed="' + (r === selected) + '"')
  }).join('')
  return '<div class="resultPlot"><div class="resultScale"><small>' +
    esc(entries[values.indexOf(max)].mark) + '</small><small>' +
    esc(entries[values.indexOf(min)].mark) + '</small></div>' +
    '<div class="resultTrace"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<polyline fill="none" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-width="2" points="' +
    points + '"/></svg>' + columns + '</div></div>' +
    '<div class="spread"><small>Oldest</small><small>Latest</small></div>'
}

export function resultPanel(r, { btn, esc, link, identity, copyAction }) {
  const group = progression(r)
  const change = changeFromEarlier(r)
  const switches = ['AIDA', 'CMAS'].flatMap((org) =>
    ['F', 'M'].map((sex) => {
      const other = lookupResult(seriesId({ ...r, org, sex }))
      if (!other) return ''
      const same = r.sex === sex && r.org === org
      return btn('progress.' + seriesId(other), org + (sex === 'F' ? ' · Women' : ' · Men'),
        'chip' + (same ? ' selected' : ''), 'aria-pressed="' + same + '"')
    })).join('')
  const row = (m) => btn('progress.' + resultId(m),
    '<span>' + esc(m.name) + '<small>' + m.date +
    (m.pending ? ' · <span class="gold">Provisional</span>' : '') + '</small></span>' +
    '<b>' + esc(m.mark) + '</b>', 'resultRow', 'aria-pressed="' + (m === r) + '"')
  return '<div class="resultSeries"><div class="resultSwitch">' + switches + '</div>' +
    '<div class="spread wrapRow"><small>' + r.org + (r.sex === 'F' ? ' · Women' : ' · Men') +
    '</small>' + copyAction() + '</div>' +
    '<div class="resultFocus" aria-live="polite"><div class="spread wrapRow"><strong>' + esc(r.mark) +
    '</strong>' + (change ? '<b class="aqua">' + change + '</b>' : '') + '</div>' +
    identity(r) + '<div class="spread wrapRow"><small>' + esc(r.date + ' · ' + r.place) +
    '</small>' + link(r.source, 'Result source ↗') + '</div>' +
    (r.pending ? '<small class="gold">Provisional · Ratification unconfirmed</small>' : '') + '</div>' +
    (group.length > 1
      ? plot(group, r, btn, esc) +
        '<p>Tap a point or result. Changes compare with the best mark on the previous date shown.</p>' +
        '<div class="resultList">' + group.map(row).join('') + '</div>'
      : '<p>This archive has one result in this division.</p>') +
    '<p>Selected performances through 8 Dec 2026. Some intermediate marks may be missing.</p></div>'
}
