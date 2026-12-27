import type { Dive } from './engine.ts'
import { nightSites, outAtNight } from './night-plan.ts'
import { chance, climbing, coastal, passing, sinceTop, wildlifeOn } from './team-plan.ts'

// Large animals on a dive line in California. Most dives meet none. When one
// comes it is a visit: out of the haze, once past the diver, and off again.
// All of it follows from the visit and from the seconds since official top, so
// that a replay meets the same animal at the same moment. Without a planned
// day, in the free swim and in the motion checks, the routes run on their own.
export type Guest = 'sea lion' | 'bull' | 'seal' | 'sharks' | 'rays' | 'squid' | 'bass' | 'sheephead'
// Seconds from the middle of the visit, the moment on the animal's own route
// that falls there, and how fast it goes about it.
export interface Visit { now: number, phase: number, pace: number, crossing?: number }

const { abs, tanh, sqrt } = Math
// Who comes by at each place, in turn.
const guests: Record<number, Guest[]> = {
  30: ['sea lion', 'bull', 'sea lion'], 31: ['sharks', 'sharks', 'rays'], 39: ['bass'], 70: ['seal'],
}
// Good moments on each route: beside or behind the athlete, in the picture, and
// clear of the safety diver.
export const moments: Partial<Record<Guest, number[]>> = { 'sea lion': [45, 14], bull: [80], seal: [9], sharks: [24, 30] }
// Metres below the surface where those in open water pass.
export const levels: Partial<Record<Guest, number>> = { bull: 4.5, seal: 6, rays: 3, squid: 4 }
// Out of sight this long before and after.
export const away = 24

// Who comes along on this dive, or nobody.
export function guest(dive: Dive): { who: Guest, nth: number } | null {
  const { company, site } = dive
  if (!company || !coastal(site.id)) return null
  // Never on top of a pair with torches.
  if ((company.night ?? -1) >= 0 && nightSites.includes(site.id) && outAtNight(site.id, company.night!)) return null
  const { who, nth } = wildlifeOn(site.id, company)
  if (who === 'q') return { who: 'squid', nth }
  if (who !== 'a') return null
  // Leopard sharks and rays stay on the shelf. Out over the canyon there are squid.
  if (site.id === 31 && dive.target > 15) return { who: 'squid', nth }
  const list = guests[site.id]
  return { who: list[nth % list.length], nth }
}

// Undefined where no day is planned, null for an animal that is elsewhere.
export function visit(world, who: Guest): Visit | null | undefined {
  const dive = world.dive as Dive | undefined
  if (!dive?.company || world.zone != null || !coastal(dive.site.id)) return
  const { company, code, target } = dive
  // Sheephead live on the reef. One dive in three crosses their rounds.
  if (who === 'sheephead') return chance(company.visit, 640 + dive.site.id) < .34 ? undefined : null
  const here = guest(dive), since = sinceTop(dive)
  if (here?.who !== who || since === null) return null
  // As the athlete comes home past the depth where it swims, or around the turn
  // for those near the bottom. Another day, a slightly different moment.
  const level = levels[who], turn = passing(code, target)
  const middle = turn + (level && level < target ? climbing(code, target, level) : 1) + (company.tour ? 0 : 3 * chance(company.visit, 610) - 1.5)
  const now = since - middle, list = moments[who] ?? [0]
  if (abs(now) > (who === 'bass' ? 70 : away)) return null
  const result: Visit = { now, phase: list[here.nth % list.length], pace: .72 }
  if (who === 'rays') result.crossing = Math.floor(here.nth / guests[dive.site.id].length)
  return result
}

// An animal that circles does so only while it is here. Before and after, its
// place on the route hardly moves and it swims in from open water, or out.
const span = 9
export const along = ({ phase, pace }: Visit, t: number) => phase + pace * span * tanh((t - phase) / (pace * span))
export const beyond = ({ phase, pace }: Visit, t: number, speed: number) => {
  const late = abs(t - phase) / pace - .8 * span
  return speed * .5 * (late + sqrt(late * late + 3))
}
export const clock = ({ now, phase, pace }: Visit) => phase + pace * now
