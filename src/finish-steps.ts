import type { Dive } from './engine.ts'

// The two pieces of face gear share the first control, but each has
// its own action. The animation's protocol number alone can't tell
// a player how many more actions are due.
const sign = { key:1, label:'Show OK' }
const finish = [{ key:2, label:'Show OK' }, { key:3, label:'Say “I’m OK”' }]
const clip = { key:1, label:'Nose clip' }
const goggles = { key:1, label:'Goggles' }
const mask = { key:1, label:'Remove mask' }
const cmas = [sign]
const withClip = [clip,goggles,...finish]
const withMask = [mask,...finish]

export function finishSteps(handOnly:boolean, separate:boolean) {
  return handOnly ? cmas : separate ? withClip : withMask
}

export function nextSignal(d:Dive, touch:boolean) {
  const steps = finishSteps(d.rules.handOnly,!!d.gear.clip)
  const step = d.protocol + Number(steps === withClip && d.clipAt != null)
  const next = steps[step]
  if (!next) return null
  const again = next === goggles ? ' again' : ''
  return {
    title:'Signal ' + (step+1) + ' of ' + steps.length,
    hint:touch ? 'Tap ' + next.label + '.' : 'Press ' + next.key + again + ' · ' + next.label + '.',
  }
}

export function signalList(handOnly:boolean, separate:boolean) {
  return finishSteps(handOnly,separate).map(x=>x.label).join(' → ') + '.'
}
