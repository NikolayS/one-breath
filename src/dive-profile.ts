// The saved trace is independent of the optional 3D film. Early logbooks
// have just elapsed seconds, depth/distance and reserve. Never reconstruct
// missing measurements using today's equipment or avatar.
import { clamp, clock, events, mix } from './engine.ts'
import { warningsIn, type Warned } from './warnings.ts'

type Log = {
  code: string, trace: number[][], film?: number[][], mouthfill?: number,
  blackout?: boolean, intervention?: boolean, target: number, warned?: Warned[]
}
const names = ['Descent', 'Plate', 'Ascent', 'Swim', 'Wall', 'Static', 'Surface']
const elapsed = (seconds: number) => {
  const tenths = Math.round(seconds * 10)
  return clock(tenths / 10) + '.' + tenths % 10
}

export function readProfile(trace: number[][], time: number) {
  // Binary search also handles a very brief tag or a wall shorter than
  // a sample interval, and old traces with repeated end timestamps.
  let lo = 0, hi = trace.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (trace[m][0] <= time) lo = m + 1
    else hi = m
  }
  const a = trace[Math.max(0, lo - 1)], b = trace[lo] ?? a
  const f = clamp((time - a[0]) / Math.max(.0001, b[0] - a[0]))
  const value = (i: number) => Number.isFinite(a[i]) && Number.isFinite(b[i]) ? mix(a[i], b[i], f) : undefined
  return {
    position: value(1), reserve: value(2), pulse: value(3), effort: value(6),
    speed: value(7), phase: names[a[8]], lift: value(9), temp: value(10), fill: value(11),
  }
}

function landmarks(log: Log) {
  const trace = log.trace
  const marks: [string, number][] = []
  const surface = trace.at(-1)[0]
  if (Number.isFinite(log.mouthfill)) marks.push(['Mouthfill', log.mouthfill])
  const warned = warningsIn(log)?.[0]
  if (warned) marks.push(['Warning', warned[0]])
  const turn = trace.find(r => r[8] === 1 || r[8] === 2)
  if (turn) marks.push([turn[8] === 1 ? 'Plate' : 'Turn', turn[0]])
  const wall = trace.find(r => r[8] === 4)
  if (wall) marks.push(['First wall', wall[0]])
  const peak = trace.reduce((a, b) => b[6] > a[6] ? b : a)
  if (log.code !== 'STA' && peak[6] > 0 && peak[0] < surface) marks.push(['Peak effort', peak[0]])
  if (log.blackout || log.intervention) marks.push([log.blackout ? 'Blackout' : 'Stop', surface])
  return marks.sort((a, b) => a[1] - b[1])
}

const stat = (id: string, label: string) =>
  '<div><small>' + label + '</small><b data-stat="' + id + '"></b></div>'

export function profileChart(log: Log) {
  const rows = log.trace
  const end = rows?.at(-1)?.[0]
  if (!(end > 0)) return ''
  const pool = events[log.code].pool, sta = log.code === 'STA'
  const hasPulse = rows.every(r => Number.isFinite(r[3]))
  const detail = rows.every(r => Number.isFinite(r[6]))
  const active = detail && !sta
  const length = Math.max(1, ...rows.map(r => r[1]))
  const points = (fn: (r: number[]) => number) => rows.map(r =>
    ((r[0] / end) * 400).toFixed(2) + ',' + fn(r).toFixed(2)).join(' ')
  const curve = (id: string, fn: (r: number[]) => number) =>
    '<polyline class="' + id + '" points="' + points(fn) + '"/>'
  const pos = (r: number[]) => pool ? 107 - r[1] / length * 100 : 7 + r[1] / length * 100
  const markers = landmarks(log)
  const jump = markers.map(([name, t]) =>
    '<button type="button" data-seek="' + t + '">' + name + '</button>').join('')
  return '<section class="tracePanel" aria-label="Dive profile">' +
    '<div class="spread"><h3>Dive profile</h3><b data-stamp></b></div>' +
    '<div class="profileChart"><svg viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true">' +
    [7, 32, 57, 82, 107, 155].map(y => '<path d="M0 ' + y + 'H400" stroke="#87ddea24"/>').join('') +
    (sta ? '' : '<polygon class="diveArea" points="0,7 ' + points(pos) + ' 400,7"/>' + curve('positionLine', pos)) +
    curve('reserveLine', r => 107 - r[2]) +
    (active ? curve('effortLine', r => 155 - r[6] * .4) : '') +
    markers.filter(([name]) => name === 'Warning' || name === 'Turn').map(([name, t]) =>
      '<path class="mark' + name + '" d="M' + (t / end * 400).toFixed(2) + ' 7V107"/>').join('') +
    (hasPulse ? curve('pulseLine', r => 155 - clamp((r[3] - 35) / 90) * 40) : '') +
    '</svg><i class="profileCursor"><i class="reserveDot"></i>' +
    (sta ? '' : '<i class="positionDot"></i>') + '</i>' +
    '<input type="range" min="0" max="1000" step="1" aria-label="Inspect dive time"></div>' +
    '<div class="spread profileAxis"><span>00:00</span><span>Drag to inspect</span><span>' + clock(end) + '</span></div>' +
    '<div class="profileStats">' +
    (sta ? '' : stat('position', pool ? 'Distance' : 'Depth')) + stat('reserve', 'Reserve') +
    (hasPulse ? stat('pulse', 'Pulse') : '') + (active ? stat('effort', 'Effort') + stat('speed', 'Speed') : '') +
    (detail && !pool ? stat('lift', 'Buoyancy') + stat('temp', 'Water') : '') +
    (detail && log.mouthfill != null ? stat('fill', 'Mouthfill') : '') +
    '</div>' + (jump ? '<div class="profileJumps">' + jump + '</div>' : '') +
    (log.film?.length ? '<button type="button" class="secondary full" data-watch>Replay from here</button>' : '') +
    '</section>'
}

export function bindProfile(container: HTMLElement, log: Log, replay: (at: number) => void) {
  const el = container.querySelector<HTMLElement>('.tracePanel')
  if (!el) return
  const end = log.trace.at(-1)[0]
  const length = Math.max(1, ...log.trace.map(r => r[1]))
  const input = el.querySelector('input')
  const watch = el.querySelector<HTMLButtonElement>('[data-watch]')
  const stamp = el.querySelector<HTMLElement>('[data-stamp]')
  const stats = [...el.querySelectorAll<HTMLElement>('[data-stat]')]
  const jumps = [...el.querySelectorAll<HTMLButtonElement>('[data-seek]')]
  let at = 0
  function seek(t: number) {
    at = clamp(t, 0, end)
    input.value = String(Math.round(1000 * at / end))
    el.style.setProperty('--cursor', (100 * at / end) + '%')
    const r = readProfile(log.trace, at)
    const phase = at === end && log.blackout ? 'Blackout' : at === end && log.intervention ? 'Stop' : r.phase
    stamp.textContent = (phase ? phase + ' · ' : '') + elapsed(at)
    const pool = events[log.code].pool
    const direction = pool || !r.speed || Math.abs(r.speed) < .5 ? '' : r.speed < 0 ? '↑' : '↓'
    el.style.setProperty('--gas-y', ((107 - r.reserve) / 1.6) + '%')
    el.style.setProperty('--pos-y', ((pool ? 107 - r.position / length * 100 : 7 + r.position / length * 100) / 1.6) + '%')
    const values = {
      position: r.position.toFixed(1) + ' m', reserve: r.reserve.toFixed(1) + '%',
      pulse: Math.round(r.pulse) + ' bpm', effort: Math.round(r.effort) + '%',
      speed: direction + (Math.abs(r.speed) / 100).toFixed(2) + ' m/s',
      lift: (r.lift > 0 ? '+' : '') + (r.lift / 10).toFixed(1) + ' N',
      temp: (r.temp / 10).toFixed(1) + ' °C', fill: r.fill == null ? '—' : Math.ceil(r.fill) + '%',
    }
    for (const cell of stats) cell.textContent = values[cell.dataset.stat]
    for (const b of jumps) b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.seek) - at) < .05))
    input.setAttribute('aria-valuetext', stamp.textContent + ', ' + stats.map(cell =>
      cell.parentElement.firstElementChild.textContent + ' ' + cell.textContent).join(', '))
    if (watch) watch.textContent = 'Replay from ' + elapsed(Math.min(at, Math.max(0, end - 2)))
  }
  input.oninput = () => seek(end * input.valueAsNumber / 1000)
  for (const b of jumps) b.onclick = () => seek(Number(b.dataset.seek))
  if (watch) watch.onclick = () => replay(Math.min(at, Math.max(0, end - 2)))
  const mark = log.trace.find(r => r[8] === 1 || r[8] === 2 || r[8] === 4)
  seek(mark?.[0] ?? end / 2)
}

type Costs = Partial<Record<'time' | 'work' | 'depth' | 'sustained' | 'recovered' | 'range' |
  'grip' | 'atPlate' | 'deep' | 'delay' | 'strain' | 'blocked', number>>

// Sustained effort is a subset of work. Split it off before drawing the
// proportional bar. Recovery is a credit, never a slice of expenditure.
export function reserveBreakdown(code: string, cost?: Costs) {
  if (!cost) return ''
  const sustained = Math.min(cost.work || 0, cost.sustained || 0)
  const duration = (seconds?: number) => seconds > 0 ? ' · ' + seconds.toFixed(1) + ' s' : ''
  const items: [string, number, string][] = [
    [code === 'STA' ? 'Time &amp; focus' : 'Time underwater', cost.time, '#ffdb84'],
    ['Depth cost', cost.depth, '#52f4dc'],
    [cost.time ? 'Movement' : 'Reserve spent on strokes', cost.work - sustained, '#85a9ff'],
    [code === 'CNF' ? 'Sustained strokes' : code === 'FIM' ? 'Sustained pulling' : 'Sustained kicking', sustained, '#cca8ff'],
    ['Beyond your ' + code + ' range', cost.range, '#ff927c'],
    ['Line grip' + duration(cost.atPlate), cost.grip, '#b0daef'],
    ['Deep delay' + duration(cost.delay), cost.deep, '#f591c0'],
    ['EQ delay' + duration(cost.blocked), cost.strain, '#f7aa72'],
  ]
  const rows = items.filter(([, v]) => Number.isFinite(v) && v > 0)
  if (!rows.length) return ''
  const strip = rows.map(([, v, colour]) => '<i style="flex:' + v + ';background:' + colour + '"></i>').join('')
  const value = (v: number) => v < .01 ? '&lt;0.01' : v.toFixed(v < 1 ? 2 : 1)
  return '<section class="costNote"><b>Reserve spent</b><div aria-hidden="true" class="legStrip">' + strip + '</div>' +
    rows.map(([key, v, colour]) => '<div><span><i style="background:' + colour + '"></i>' + key +
      '</span><b>' + value(v) + ' pts</b></div>').join('') +
    (cost.recovered > 0 ? '<div class="aqua"><span>Recovered at walls</span><b>+' + value(cost.recovered) + ' pts</b></div>' : '') +
    '</section>'
}
