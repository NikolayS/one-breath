import type { Dive } from './engine.ts'
import { chance, nextVisit, sinceTop, type Company } from './visit.ts'

// Art direction for simulated visits, never an observation. A report with
// visibility in it wins, even when it falls outside the range used here.
// Dean's quoted horizontal range is 10–50 m (verticalblue.net/deans-blue-hole).
// A murky day still needs to leave enough room for the third-person camera.
const range: Record<number, [number, number]> = {
  0: [10, 50], 1: [23, 42], 2: [13, 22],
  8: [21, 40], 9: [16, 30], 21: [13, 26], 28: [14, 26], 29: [9, 26],
  30: [8, 16], 31: [4, 9], 35: [23, 36], 39: [13, 24],
  42: [18, 35], 43: [8, 22], 44: [12, 27], 45: [22, 38],
  46: [17, 36], 47: [9, 28], 70: [5, 10],
}

export interface WaterDay {
  visit: number
  visibility: number
  phase: number
  sun: number
  load: number
}

type Place = { id: number, vis: number, weather?: { vis?: number, cover?: number } }

export function waterDay(site: Place, visit: number): WaterDay | undefined {
  const limits = range[site.id]
  if (!limits) return
  if (!Number.isSafeInteger(visit) || visit < 0) visit = 0
  // Keep the first dive at the familiar site preset. Following visits
  // alternate clear, hazier and ordinary days, with some overlap.
  const [low, high] = limits
  const salt = 773 + 13 * site.id
  const fraction = [.46, .76, .23, .57, .32, .86, .15][visit % 7] +
    (chance(visit, salt) - .5) * .26
  const visibility = site.weather?.vis ?? (visit ? Math.round(low + fraction * (high - low)) : site.vis)
  const cover = site.weather?.cover
  return {
    visit, visibility,
    phase: visit ? 173 * chance(visit, salt + 2) : 0,
    sun: cover != null ? 1 - .84 * cover / 100 : visit ? .34 + .66 * chance(visit, salt + 1) : .85,
    load: Math.max(0, Math.min(1, (high - visibility) / (high - low))),
  }
}

// A refit at the buoy is still the same visit. Film and preview code
// supply their own Company, independent of the viewer's logbook.
export function prepareWater(d: Dive, logs: { site: number, company?: Company }[] = [], previous?: Dive) {
  const id = d.site.id
  if (d.pool || !range[id]) return
  const group = d.company ??= {
    visit: previous?.site.id === id && previous.company ? previous.company.visit :
      nextVisit(id, logs),
  }
  return waterDay(d.site as Place, group.visit)
}

// Reuse the time origin of the people in the water. Only the little
// offset before official top is saved. No particles or RNG state to scrub.
export function waterClock(d: Dive, t: number) {
  const group = d.company
  if (!group) return t
  const since = sinceTop(d)
  if (since == null) return t
  if (d.phase === 'count') return group.lead == null ? t : group.lead + since
  group.lead ??= Math.round((t - since) * 100) / 100
  return group.lead + since
}
