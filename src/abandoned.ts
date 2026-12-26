import { pretty, range, type Dive } from './engine.ts'
import { settleTraining } from './training.ts'
import { key } from './profile.ts'

// A dive the player left. The line in the logbook has its depth and cost,
// no score and no replay. The first few seconds are not worth one.
export const underWay = (d?: Dive) => !!d && !['ready', 'count'].includes(d.phase) && d.t >= 3
export function abandonedLog(d: Dive, state) {
  const result = d.sta ? Math.floor(d.t) : Math.floor(d.progress * 10) / 10
  const log = {
    abandoned: true, card: 'red', points: 0, credits: 0,
    code: d.code, system: d.rules.name, target: d.target, site: d.site.id, mode: state.mode, assist: d.assist,
    lighting: state.lighting, headTorch: state.headTorch, weather: d.site.weather, kit: d.gear,
    result, peakDepth: d.peakDepth, when: Date.now(), time: Math.round(d.t * 100) / 100,
    entryReserve: d.entryReserve, entryLoad: Math.round(100 * d.entryLoad), energy: Math.round(d.energy),
    trace: d.trace, splits: d.splits, turned: d.turned, warned: d.warned,
    reason: 'You left this dive at ' + pretty(d.code, result) + '. It used ' + Math.round(d.entryReserve - d.energy) + '% reserve.',
  }
  return Object.assign(log, { training: settleTraining(state.training, log, range(d.code, d.site.limit)) })
}

// A reload cannot ask. The tab keeps the line until the player comes back
// to the dive, and the next page puts it in the logbook. Other tabs never
// see it, so a dive that goes on in one is not ended by the other.
export class Unfinished {
  private readonly name = key + '.unfinished'
  constructor(private readonly store: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}
  keep(log) { try { this.store().setItem(this.name, JSON.stringify(log)) } catch {} }
  drop() { try { this.store().removeItem(this.name) } catch {} }
  take(): ReturnType<typeof abandonedLog> | null {
    try {
      const log = JSON.parse(this.store().getItem(this.name))
      this.drop()
      return log?.abandoned ? log : null
    } catch { return null }
  }
}
