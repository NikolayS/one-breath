// The browser clock keeps running when the game clamps dt. Keep the missed
// time on the interval between two pictures, even if it straddles a boundary.
import assert from 'node:assert/strict'

export interface DiveFrame {
  t: number
  count: boolean
  air: boolean
  depth: number
  width: number
  height: number
  lag: number
}

export function splitDive(frames: DiveFrame[], tag: number) {
  const release = frames.findIndex((f, i) => i > 0 && frames[i - 1].count && !f.count)
  assert(release > 0, 'Missed the end of the countdown')
  const wet = frames.findIndex((f, i) => i > release && frames[i - 1].air && !f.air)
  assert(wet > release, 'Missed the camera crossing the waterline')
  const under = frames.findIndex((f, i) => i >= wet && f.depth >= 2)
  assert(under >= wet, 'Missed 2 m')
  const from = frames[release].t, lens = frames[wet].t, deep = frames[under].t
  assert(frames[0].t <= from - 1250 && tag > deep + 1900 && frames.at(-1).t >= tag + 3400, 'Incomplete dive')
  assert(frames.every(f => f.width === frames[0].width && f.height === frames[0].height),
    'Drawing buffer changed during the dive')
  const times = frames.slice(1).map((f, i) => {
    const prev = frames[i]
    assert(f.t > prev.t, 'Browser timestamps must increase')
    return { start: prev.t, end: f.t, dt: f.t - prev.t, from: prev.depth, to: f.depth, lag: f.lag }
  })
  const round = (n: number) => +n.toFixed(2)
  const segment = (a: number, b: number) => {
    const rows = times.filter(f => f.end > a && f.start < b)
    assert(rows.length, 'Empty timing window')
    const sorted = rows.map(f => f.dt).sort((a, b) => a - b)
    const q = (p: number) => round(sorted[Math.round((sorted.length - 1) * p)])
    const worst = rows.reduce((x, y) => x.dt >= y.dt ? x : y)
    return {
      samples: rows.length, median: q(.5), p99: q(.99), max: q(1),
      overBudget: sorted.filter(dt => dt > 16.8).length,
      worst: { from: worst.from, to: worst.to, afterRelease: round(worst.start - from),
        afterImmersion: round(worst.start - lens), nextCallbackLag: round(worst.lag) },
    }
  }
  // These windows intentionally overlap. The crossing is a subset of the
  // entry. A long interval can span the end of one window and the next.
  return {
    countdown: segment(from - 1250, from - 250),
    entry: segment(from - 250, deep + 500),
    crossing: segment(lens - 250, lens + 250),
    descent: segment(deep + 500, tag - 1400),
    turn: segment(tag - 1400, tag + 3400),
  }
}

export interface TagFrame {
  t: number
  callback: number
  depth: number
  phase: string
  cue: boolean
}

// Preserve the original tag sample set. Both endpoints must lie in the
// 4.8 s window. Keep the animation timestamp and the actual callback clock
// separate. A delayed callback can be followed by one that catches up.
export function tagWindow(rows: TagFrame[], turn: number, trace?: { markUs: number, mark: number, paintsUs: number[] }) {
  const round = (n: number) => +n.toFixed(2)
  const cue = rows.find(r => r.t <= turn && r.cue)
  const samples = rows.filter(r => r.t >= turn - 1400 && r.t <= turn + 3400)
  const intervals = samples.slice(1).map((r, i) => {
    const prev = samples[i]
    assert(r.t > prev.t && r.callback >= prev.callback, 'Tag clocks moved backwards')
    const ms = round(r.t - prev.t), callbackGap = round(r.callback - prev.callback)
    return {
      from: prev.depth, to: r.depth, phase: r.phase,
      ms, endMs: round(r.t - turn), afterCueMs: cue ? round(r.t - cue.t) : null,
      callbackGap, callbackLag: round(r.callback - r.t), delayed: ms > 16.8 || callbackGap > 16.8,
    }
  })
  // Tracing uses monotonic microseconds. The mark at the first 9.2 m HUD
  // sample ties that clock to performance.now(). It can precede the label.
  const paintMs = trace?.markUs ? trace.paintsUs
    .filter(t => t >= trace.markUs - 40000 && t < trace.markUs + 220000)
    .map(t => round((t - trace.markUs) / 1000 + trace.mark - turn)).sort((a, b) => a - b) : null
  return { cueMs: cue ? round(cue.t - turn) : null, markMs: trace?.mark ? round(trace.mark - turn) : null, paintMs, intervals }
}
