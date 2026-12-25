import type { Dive } from './engine.ts'

// Kick, Equalize and Turn stand in the same three places from the countdown to
// the surface. This only says which of them work now. Null means that there is
// no dive to steer: at the buoy, and once the surface signals take over.
export function deck(d: Dive) {
  if (d.phase === 'ready' || d.phase === 'protocol') return null
  const lane = d.pool && !d.sta
  return {
    kick: !d.automatic && !d.lineReleased,
    // In a lane this place holds Surface, and Turn waits for the wall.
    eq: lane ? d.phase === 'swim' : d.sta ? d.phase === 'static' : d.phase === 'down' && !d.braking && !d.assist && !d.eqLocked,
    turn: lane ? d.phase === 'wall' : d.phase !== 'count' && !d.up && !d.braking && (d.sta || d.d >= .8) && !d.turnPending && !d.tagQueued,
  }
}

// For a second after the last stroke a tap may still be meant for swimming.
// Only the signal that is due counts then. The clock runs on as always.
export const straySignal = (d: Dive, step: number, rate = 1) =>
  step !== d.protocol && d.surfaceTime / Math.max(1, rate) < 1
