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

  step(dt: number, metres: number, drive: number, wall: boolean) {
    // Glides save some effort, but a series of tiny taps cannot erase
    // the cost of moving the whole swimmer down the lane. A touch on
    // the last metre is still part of the swim.
    const work = metres * (.27 + .04 * drive)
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
  return '<details class="legCard lengths raceTimes"><summary>Race splits · ' + waiting.toFixed(2) +
    ' s at walls</summary><div class="legStrip" aria-hidden="true"><i style="flex:' + swimming +
    '"></i><i style="flex:' + waiting + '"></i></div><div class="splitRow splitKey">' +
    '<span>Length</span><span>Swim (s)</span><span>Wall (s)</span></div>' +
    rows.map(({ swim, wait }, i) =>
      '<div class="splitRow"><b>' + ((i + 1) * 50) + ' m</b><strong>' + swim.toFixed(2) +
      '</strong><em>' + (i === rows.length - 1 ? 'Finish' : wait.toFixed(2)) + '</em></div>'
    ).join('') + '<div class="splitRow"><b>Total</b><strong>' + swimming.toFixed(2) +
    '</strong><em>' + waiting.toFixed(2) + '</em></div>' +
    '<small>Wall time runs from touching the pad to choosing Push off. The clock runs through both.</small></details>'
}
