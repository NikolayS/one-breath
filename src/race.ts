// The swimmer in lane 2 follows a motion track, either generated locally
// or drawn from a matching white card. No network leaderboard or real athlete.
import { Dive, clamp } from './engine.ts'
import { demo, inspect } from './film.ts'
import { fresh, gear, loadout } from './equipment.ts'
import { eliteProfile, trainingProfile } from './training.ts'
import { lanePlan } from './speed-apnea.ts'

// Give the two speed opponents real recoveries. Their equipment, practice
// and decisions stay fixed when the player upgrades or changes their PB.
function speedOpponent(d: Dive, pro: boolean) {
  const kit = fresh()
  if (pro) {
    for (const slot of [1, 3]) {
      const best = gear.filter(g => g.s === slot).sort((a, b) => b.val - a.val)[0]
      kit.owned.push(best.id)
      kit.equipped[slot] = best.id
    }
  }
  const swimmer = pro ? eliteProfile(d.code) : trainingProfile()
  return demo(d.code, d.site.id, d.target, loadout(kit, d.e, d.site).perks,
    d.rules.name, swimmer, 0, 0, undefined, lanePlan(d.sprint, pro), 'stock', d.opts.mode)
}
export function fastest(logs, code, target) {
  return logs
    .filter((l) => l.target === target && l.code === code && l.card === 'white' && l.film?.length)
    .sort((a, b) => a.time - b.time)[0]
}
export class Race {
  declare name: string
  declare frames: number[][]
  declare time: number
  declare ratio: number
  declare bonus: number
  declare ghost: Dive

  constructor(d, kind, logs = []) {
    const { code, target, site } = d
    const pb = kind === 'My fastest replay' && fastest(logs, code, target)
    this.name = pb ? 'Replay' : kind === 'Pro pace' ? 'Pro' : 'Club'
    const elite = { eff: 0.27, glide: 0.1, speed: d.e.style === 'bare' ? 0 : 0.12 }
    const ref = pb || (d.sprint ? speedOpponent(d, this.name === 'Pro')
      : demo(code, site.id, target, elite, undefined, undefined, 0, 0, undefined, true))
    this.frames = ref.film
    const end = this.frames.at(-1)[0] / 1000
    this.time = pb ? pb.time : d.sprint ? end : end * (this.name === 'Club' ? 1.29 : 1.035)
    this.ratio = end / this.time
    this.bonus = pb ? 125 : this.name === 'Club' ? 75 : 150
    this.ghost = new Dive({
      code,
      system: d.rules.name,
      target,
      site,
      breath: ref.breath,
      perks: { ...ref.kit, suit: 0xfc5948, suitModel: 3, fin: 0xffce62, watch: 0xffce62, mask: 0xff8554 },
    })
    this.ghost.form = pb?.training?.initial ?? ref.form ?? 1
    this.ghost.turnForm = ref.turnForm ?? 1
    this.at(0)
  }
  at(sec) {
    const g = this.ghost
    inspect(g, this.frames, Math.min(sec, this.time) * this.ratio)
    g.deadline = g.rules.seconds - Math.max(0, sec - this.time)
    const start = g.laps * 50,
      end = Math.min(start + 50, g.target)
    // inspect derives the recovery clock from the recorded touch. Restarting
    // it here would change the breathing pose after a skipped frame or seek.
    if (sec >= this.time) {
      g.phase = 'protocol'
      g.d = g.target
      g.drive = 0
    }
    if (g.phase === 'swim') g.d = clamp(g.d, start, end)
    return g
  }
  score(d) {
    const diff = +(this.time - d.t).toFixed(2)
    return {
      name: this.name,
      time: +this.time.toFixed(2),
      diff,
      bonus: d.card === 'white' && diff > 0 ? this.bonus : 0,
    }
  }
}
