import type { Dive } from './engine.ts'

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
