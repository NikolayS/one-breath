import type { Dive } from './engine.ts'

// CMAS international pool rules 2025 §§1.1.4.8, 4.1.3.2, 4.2.1–3.
// The historical 16×50 keeps the older wall start and signal.
export function raceLimit(lengths: number, mode: string, system: string) {
  if (mode !== 'Competition' || system !== 'CMAS') return 0
  return lengths === 2 ? 120 : lengths === 4 ? 300 : lengths === 8 ? 600 : 0
}

// Seconds from the horn. The first length includes the reaction and
// jump. Leave the other lengths on the recovery and wall push clocks.
export const block = { react: .17, release: .57, entry: 1.01, kick: 1.49, level: 1.78 }

// Distance along the lane, including the horizontal part of the flight.
// Integrate both changes of speed so the takeoff and the water entry
// land at the same places on every display and after a replay seek.
export function blockRun(time: number) {
  time = Math.min(time, block.kick)
  const span = block.release - block.react
  const peak = 4, loss = peak - 2.68
  const u = Math.max(0, Math.min(1, (time - block.react) / span))
  const wet = block.kick - block.entry
  const w = Math.max(0, Math.min(1, (time - block.entry) / wet))
  const speed = (f: number) => f * f * (3 - 2 * f)
  const travel = (f: number) => f ** 3 * (1 - .5 * f)
  return {
    d: peak * (span * travel(u) + Math.max(0, time - block.release)) - loss * wet * travel(w),
    v: peak * speed(u) - loss * speed(w),
  }
}

// A sprint taxes two different reserves. Load from a kick fades during
// a short pause. The effort of racing repeated lengths lingers across
// wall stops. All coefficients are for the game's relative units.
export class RaceEffort {
  private work = 0
  readonly touches: number[] = []
  private departure = 0
  private reserve = 0
  lastCost = 0
  lastLength = 0
  arrivalReserve = 0
  constructor(private form: number) {}

  leave(time: number, energy: number) {
    this.departure = time
    this.reserve = energy
  }
  touch(time: number, energy: number) {
    this.touches.push(Math.round(time * 100) / 100)
    this.lastCost = this.reserve - energy
    this.arrivalReserve = energy
    this.lastLength = time - this.departure
  }

  step(dt: number, metres: number, drive: number, wall: boolean, coasting: boolean) {
    // The fin still carries a load when the button comes up. A full
    // glide saves more than a quick release. Even an unpowered metre
    // costs effort. A held sprint keeps its original cost.
    const saved = coasting && !wall ? .16 * (1 - drive ** 2) : 0
    const work = metres * (.27 + .04 * drive - saved)
    this.work = Math.max(0, this.work + work - (wall && !metres ? .25 * dt : 0))
  }

  get pace() {
    const spent = Math.min(1, this.work / 163)
    return 1 - .068 * spent + .262 * this.form * (1 - spent)
  }
  get cadence() {
    return 1.14 * this.pace
  }
  // The extra speed of a fresh sprint is expensive to sustain.
  get surge() {
    return 4.05 * Math.max(0, this.pace - 1)
  }
  recovery(wallTime: number) {
    // A momentary touch gives almost nothing back. Repeated short
    // stops must pay the cost of settling at the wall each time.
    const settled = 1 - Math.exp(-wallTime / 3.8)
    return 4.2 * settled / (1 + (.011 + .000052 * this.work) * this.work)
  }
}

// A generated swimmer can press Sprint or Push off. It has no control of
// speed, energy, elapsed time or the other lane. Use the last length as
// the estimate for the next one and keep less in hand near the finish.
export function lanePlan(lengths: number, pro: boolean) {
  const opening = lengths === 4 ? .7 : lengths === 8 ? .5 : .3
  return {
    sprint(d: Dive) {
      if (lengths <= 2 || d.laps === lengths - 1) return true
      const age = d.blockStart && !d.laps ? d.t - block.kick : d.pushTime - .57
      const fraction = opening + (1 - opening) * (d.laps / (lengths - 1)) ** .7
      // A burst and its glide share a 2.4 second beat. Start each
      // burst when the legs can drive after the entry or push.
      return age >= 0 && age % 2.4 < fraction * 2.4
    },
    recoverTo(d: Dive) {
      if (lengths <= 2) return pro ? 65 : 80
      // laps counts pushes already made, not the current wall contact.
      const spare = (pro ? 8 : 20) + 20 * (lengths - d.laps - 2)
      return Math.min(98, d.raceEffort.lastCost + spare)
    },
  }
}

type RaceLog = {
  code: string, time: number, target: number, result: number, card: string,
  touches?: number[], splits?: number[]
}

// Older logs stored departure times alone. Keep them readable and avoid
// attributing recovery seconds to swimming when contact wasn't recorded.
export function raceLengths(log: RaceLog) {
  const { code, time, touches, splits, target, result, card } = log
  if (!/^(2|4|8|16)×50$/.test(code) || card !== 'white' || target !== result ||
      target !== parseInt(code) * 50 || !Number.isFinite(time) || time <= 0 ||
      !Array.isArray(touches) || !Array.isArray(splits) || touches.length !== target / 50 - 1 ||
      splits.length !== touches.length) return
  const rows: { swim: number, wait: number }[] = []
  let last = 0
  for (let i = 0; i <= splits.length; i++) {
    const finish = i === splits.length
    const contact = finish ? time : touches[i]
    const push = finish ? time : splits[i]
    if (!Number.isFinite(contact) || !Number.isFinite(push) ||
        contact <= last || push < contact || push > time) return
    rows.push({ swim: contact - last, wait: push - contact })
    last = push
  }
  return rows
}

export function raceCard(log: RaceLog) {
  const rows = raceLengths(log)
  if (!rows) return ''
  const waiting = rows.reduce((sum, row) => sum + row.wait, 0)
  const swimming = log.time - waiting
  const bar = (swim: number, wait: number, scale: number) =>
    '<div class="legStrip" aria-hidden="true" style="width:' + (100 * (swim + wait) / scale) +
      '%"><i style="flex:' + swim + '"></i>' + (wait ? '<i style="flex:' + wait + '"></i>' : '') + '</div>'
  let comparison = bar(swimming, waiting, log.time)
  if (rows.length >= 4) {
    // A split ends at contact. The recovery at that wall belongs to
    // the following split, just as it does on a running race clock.
    const first = log.touches[1], last = log.time - log.touches.at(-2)
    const scale = Math.max(first, last)
    const pair = (name: string, total: number, wall: number) =>
      '<div class="racePair"><span>' + name + ' 100 m</span><b>' + total.toFixed(2) + ' s</b></div>' +
      bar(total - wall, wall, scale)
    comparison = pair('First', first, rows[0].wait) +
      pair('Last', last, rows.at(-3).wait + rows.at(-2).wait)
  }
  return '<details class="legCard lengths raceTimes"><summary>Race splits · ' + waiting.toFixed(2) +
    ' s rest</summary>' + comparison + '<div class="splitRow splitKey">' +
    '<span>Length</span><span>Swim (s)</span><span>Wall (s)</span></div>' +
    rows.map(({ swim, wait }, i) =>
      '<div class="splitRow"><b>' + ((i + 1) * 50) + ' m</b><strong>' + swim.toFixed(2) +
      '</strong><em>' + (i === rows.length - 1 ? 'Finish' : wait.toFixed(2)) + '</em></div>'
    ).join('') + '<div class="splitRow"><b>Total</b><strong>' + swimming.toFixed(2) +
    '</strong><em>' + waiting.toFixed(2) + '</em></div>' +
    '<small>Wall time runs from touching the pad to choosing Push off.' +
    (rows.length >= 4 ? ' Each 100 m ends at the touch. Rest counts toward the next 100 m.' : '') + '</small></details>'
}
