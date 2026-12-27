import type { Dive } from './engine.ts'
import { urgeLabel } from './breath.ts'
import { equalizeHint } from './equalize-hint.ts'
import { lesson } from './first-dive.ts'
import { call, isWarning, promptOf, shownWarning, titleOf, type Warned } from './warnings.ts'

// What the player saw and did, next to the swimmer's own film: the prompt on
// screen, the swim button, a look around through the mask and the urge shown
// in the corner. Only changes are kept, all at the end of the first film row.
// Saves, trims, other tabs and backups already carry a film as a whole, and an
// earlier version of the game reads no further than column 20.
const start = 21, version = 1
// Pairs of numbers: hundredths of a second since the last change, and
// 10 × value + kind. Only ever add kinds and never change one.
const kind = { prompt: 0, held: 1, look: 2, urge: 3, lost: 9 }
// A dive takes about a hundred changes in all. These bound a save whatever the
// player does. Past its own bound a kind is unknown, and the others go on.
export const most = [500, 3000, 600, 100]
const brief = 1.2, readable = 3

type Lens = { state: { view: number }, yaw: number, pitch: number }
const hundredths = (angle: number, most: number) => Math.round(100 * Math.max(-most, Math.min(most, angle)))
const packLook = (yaw: number, pitch: number) => (hundredths(yaw, 1.2) + 128) * 300 + hundredths(pitch, 1.35) + 160
const unpackLook = (value: number) => value ? { yaw: Math.floor(value / 300) / 100 - 1.28, pitch: value % 300 / 100 - 1.6 } : null
const urges = ['Low', 'Rising', 'Strong']

// The same order as the live view. A lesson can stand in for the usual line.
export function shownPrompt(d: Dive, learning = false): number {
  const taught = learning && lesson(d, false)
  if (taught) return promptOf(taught.title)
  if (d.phase === 'static' && d.check > 0) return promptOf('Judge check')
  const warning = shownWarning(d)
  if (warning || d.phase !== 'down' || d.tagQueued || (d.canQueueTag && d.ears <= .61)) return warning
  const gauge = equalizeHint(d, false)
  if (gauge) return promptOf(gauge.title)
  return d.canQueueTag && d.returnCue ? d.target > d.fitness.familiar ? call.breathe : call.turnSoon : 0
}

export class FilmTrack {
  // A new player's lessons cover some of the usual prompts.
  learning = () => false
  private last = [0, 0, 0, 0]
  private time = 0
  private changes = [0, 0, 0, 0]
  private lookedAt = -1
  // Pressed in the countdown and carried into the dive.
  private early = false

  private write(row: number[], t: number, what: number, value: number) {
    if (this.changes[what] > most[what] || value === this.last[what]) return
    this.last[what] = value
    const now = Math.max(this.time, Math.round(t * 100))
    row.push(now - this.time, ++this.changes[what] > most[what] ? what * 10 + kind.lost : value * 10 + what)
    this.time = now
  }
  hold(on: boolean, t: number, row?: number[]) {
    if (row) this.write(row, t, kind.held, +on)
    else this.early = on
  }
  take(d: Dive, row: number[], lens?: Lens) {
    if (row.length <= start) {
      while (row.length < start) row.push(null)
      row.push(version)
      this.write(row, 0, kind.held, +this.early)
    }
    const under = d.phase !== 'protocol'
    this.write(row, d.t, kind.prompt, under ? shownPrompt(d, this.learning()) : 0)
    if (!under) return
    this.write(row, d.t, kind.urge, urges.indexOf(urgeLabel(d.urge)))
    if (!lens) return
    const look = lens.state.view === 2 ? packLook(lens.yaw, lens.pitch) : 0
    // Ten a second is enough for a glance. Leaving the mask can't wait.
    if (look === this.last[kind.look] || (look && d.t - this.lookedAt < .1)) return
    this.lookedAt = d.t
    this.write(row, d.t, kind.look, look)
  }
}

// Undefined for a film from before this, or a damaged one. Nothing in it is
// ever guessed: without a record, a press or a glance stays unknown.
export function readTrack(film: number[][]) {
  const row = film?.[0]
  if (row?.[start] !== version || row.length % 2) return
  const lists: [t: number, value: number][][] = [[], [], [], []]
  const lost = [Infinity, Infinity, Infinity, Infinity]
  let time = 0
  for (let i = start + 1; i < row.length; i += 2) {
    const [wait, change] = [row[i], row[i + 1]]
    if (![wait, change].every(x => Number.isInteger(x) && x >= 0)) return
    time += wait
    const value = Math.floor(change / 10)
    if (change % 10 === kind.lost) lost[value] = time / 100
    else lists[change % 10]?.push([time / 100, value])
  }
  const index = (what: number, now: number) => lists[what].findLastIndex(([t]) => t <= now)
  const at = (what: number, now: number) => lists[what][index(what, now)]?.[1] ?? 0
  return {
    known: (now: number) => now >= 0 && now < lost[kind.prompt],
    prompt: (now: number) => at(kind.prompt, now),
    urge: (now: number) => urges[at(kind.urge, now)] ?? '',
    // A tap can be over before the next picture. Leave it on long enough to see.
    held: (now: number) => now >= lost[kind.held] ? null : !!at(kind.held, now) ||
      lists[kind.held].some(([t, on]) => on && t <= now && now - t < .3),
    // Null outside the mask, where nobody was looking through the eyes.
    look(now: number) {
      if (now >= lost[kind.look]) return null
      const i = index(kind.look, now), looks = lists[kind.look]
      const from = unpackLook(looks[i]?.[1] ?? 0), next = looks[i + 1]
      const to = unpackLook(next?.[1] ?? 0)
      if (!from || !to) return from
      const u = Math.max(0, 1 - (next[0] - now) / Math.min(.1, next[0] - looks[i][0]))
      return { yaw: from.yaw + (to.yaw - from.yaw) * u, pitch: from.pitch + (to.pitch - from.pitch) * u }
    },
    // A warning that came and went too fast to read, for a moment longer and
    // in its own place. A stronger warning right after it needs no such help.
    missed(warned: Warned[] | undefined, now: number) {
      for (const [t, , message] of warned ?? []) {
        const prompts = lists[kind.prompt], i = prompts.findIndex(p => p[1] === message && p[0] >= t - .02)
        const next = prompts[i + 1]
        if (i < 0 || !next || next[0] - prompts[i][0] >= brief || isWarning(next[1])) continue
        if (now >= next[0] && now < prompts[i][0] + readable && !isWarning(at(kind.prompt, now)))
          return titleOf(message) + ' · shown for ' + Math.max(.1, next[0] - prompts[i][0]).toFixed(1) + ' s'
      }
      return ''
    },
  }
}
