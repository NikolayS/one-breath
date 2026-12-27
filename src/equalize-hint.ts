import type { Dive } from './engine.ts'

// What a charge is worth, right after it was taken. An early one names its
// price: how deep it lasts, or how much less of it is left at the target.
export function chargedHint(d: Pick<Dive, 'fillLasts' | 'fillShort' | 'fillTight' | 'fillFrom' | 'target'>): { title: string, hint: string } {
  if (!d.fillLasts && d.fillShort < 2) return { title: 'Mouthfill charged', hint: 'Compression and equalization use this charge.' }
  return { title: 'Mouthfill charged early', hint: d.fillLasts ? 'It lasts to about ' + d.fillLasts + ' m, short of your target.' :
    d.fillTight ? 'Barely enough for ' + d.target + ' m. Extra equalizations can empty it.' :
      'About ' + d.fillShort + '% less will be left at ' + d.target + ' m than from ' + d.fillFrom + ' m.' }
}
// The same on the card, with what was really left.
export function chargeLine(l: { fillStop?: string, fillLeft?: number, fillShort?: number, fillFrom?: number, target: number, result: number }) {
  if (l.fillStop === 'empty') return ' · Depleted'
  if (!Number.isFinite(l.fillLeft)) return ''
  const plate = l.result >= l.target
  return ' · ' + l.fillLeft + '% left at the ' + (plate ? 'plate' : 'turn') +
    (plate && l.fillShort > 1 && l.fillFrom ? '. Charged from ' + l.fillFrom + ' m, about ' + l.fillShort + '% more' : '')
}

// What to do with the pressure gauge, in one line that never contradicts the
// next one. Null leaves the usual prompt in place.
export function equalizeHint(d: Dive, touch: boolean, rate = 1): { title: string, hint: string } | null {
  if (d.phase !== 'down' || d.braking || d.eqLocked || d.assist && !d.fillDue) return null
  const gold = d.ears > .61, full = d.ears >= 1
  const say = (title: string, hint: string) => ({ title, hint })
  if (full && !d.assist) {
    const left = Math.ceil((4.5 - d.stress) / rate)
    const charge = d.deepEvent && d.fillTime == null && d.eqProgress >= 2
    return say('Descent paused', (touch ? 'Tap Equalize now' : 'Press E now') +
      (charge ? touch ? ', then Charge' : ', then Q to charge' : '') + '. Automatic turn in ' + left + ' s.')
  }
  if (d.fillDue) {
    const closing = d.fillCue === 'closing'
    const button = closing ? 'Charge now' : 'Charge mouthfill'
    if (closing) return say('Mouthfill closes at ' + d.fillLockDepth.toFixed(1) + ' m',
      gold && !d.assist ? touch ? 'Tap Charge now. Equalize only buys a moment.' : 'Press Q now. E only buys a moment.' :
        (touch ? 'Tap ' + button : 'Press Q') + ' before equalization locks.')
    return say('Mouthfill ready', gold && !d.assist ?
      touch ? 'Tap Charge mouthfill, or Equalize and charge later.' : 'Press Q to charge now, or E and charge later.' :
      (touch ? 'Tap ' + button : 'Press Q') + '. One charge per dive.')
  }
  if (gold) return say('Equalize', touch ? 'Tap Equalize before the gauge fills.' : 'Press E before the gauge fills.')
  if (d.t - d.wastedAt < 1.3 && !d.returnCue) return say('Too early', 'That one was wasted. Wait until the gauge turns gold.')
  return null
}
