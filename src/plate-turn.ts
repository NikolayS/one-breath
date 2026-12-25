import { type Dive, clamp, mix, smooth } from './engine.ts'

// One clock for the turn at the plate in the four line disciplines. The
// motor uses the push, the scene swings the body and the rig folds it, so
// a replay or a backward seek lands on the pose the player saw.
const pulse = (x: number, a: number, b: number, c: number, e: number) =>
  smooth((x - a) / (b - a)) * (1 - smooth((x - c) / (e - c)))

// Portion of the push off the plate. The arm lifts the shoulders first,
// bears the hips as they drop past the hand, then draws the whole body up.
// Only after that do the legs open and drive.
export const drawUp = (age: number) => .53 * smooth(age / .5) + .47 * smooth((age - .62) / .62)
export const legDrive = (age: number) => smooth((age - 1.18) / .4)

export interface PlateTurn {
  // Seconds since the tag came off, 0 while still arriving.
  age: number
  // How much of the half turn is complete, 0..1.
  roll: number
  // The part of it that happens before the tag is taken, scaled to 0..1.
  lead: number
  // The same as an angle, for the neck. The eyes stay on the tag.
  hang: number
  // Hips and knees closing under the chest, 0..1.
  fold: number
  // The support arm giving under the weight that arrives.
  sink: number
  // Weight of the shoulder path around the planted hand.
  anchor: number
  // How firmly the support hand holds its station, and how far each part of
  // it has let go.
  hold: number
  thumb: number
  fingers: number
  away: number
  // The tag hand resting at the hip.
  stow: number
  // The same hand passing up in front of the ribs.
  over: number
  // Feet leaning away from the line as they pass it.
  lean: number
}

export const turnsOnLine = (d: Dive) => !d.pool && !d.sled && !d.sta && !d.drift

// The fins are widest early in the turn, while the hips drop past the hand.
// Both cameras lead them by this much instead of chasing the blade.
export const finsWide = (d: Dive) => turnsOnLine(d) && d.finnedDepth && d.up && d.tag
  ? pulse(d.t - d.turnAt, .05, .42, .5, 1.1) : 0

// The first contact comes well before the body stops. The arm slows the
// shoulders while the hips and legs keep travelling and begin to fold.
export function plateTurn(d: Dive): PlateTurn | null {
  if (!turnsOnLine(d) || d.earlyTurn || (d.phase !== 'down' && d.phase !== 'plate' && !(d.up && d.tag))) return null
  const age = d.up ? Math.max(0, d.t - d.turnAt) : 0
  if (d.up ? age > 2.1 : d.target - d.d > .8) return null
  const arrive = d.up || d.phase === 'plate' ? 1 : smooth(1 - (d.target - d.d) / .74)
  const since = d.plateAt == null ? 0 : Math.max(0, (d.up ? d.turnAt : d.t) - d.plateAt)
  // The legs drift on over the hand for as long as the tag takes, slower
  // and slower, then hang there. No pose is ever held still.
  const drift = 1 - (1 + since / .34) * Math.exp(-since / .34)
  const lead = .022 * arrive + .052 * drift
  const swing = smooth(clamp(age / 1.74) ** .97)
  // Fins have to swing wider, so that arm runs out of reach a little sooner.
  const fins = d.finnedDepth, gone = age + (fins ? .07 : 0)
  // Bare hands have the next pull to make, so the one with the tag starts
  // forward almost as soon as it has reached the hip. With fins it waits for
  // the body to come upright and follows the other arm overhead.
  const raise = fins ? smooth(clamp((age - 1.16) / .93) ** 1.4) : smooth(clamp((age - .75) / .71) ** .8)
  return {
    age,
    roll: mix(lead, 1, swing),
    lead: .7 * arrive + .3 * drift,
    hang: Math.PI * lead,
    fold: Math.max((.12 * arrive + .16 * drift) * (1 - smooth(age / .9)), 0) + pulse(age, .04, .76, .84, 1.42),
    sink: (.35 * arrive + .3 * drift) * (1 - smooth(age / .7)) + pulse(age, 0, .28, .3, .8),
    anchor: d.up ? 1 - smooth((age - .9) / .82) : arrive,
    // The wrist runs out of travel as the body rises past the hand. Let go
    // in order: thumb, fingers, then the palm straight back off the rope.
    // Any other order drags the hand through it.
    hold: 1 - smooth(fins ? clamp((age - .86) / .6) ** .8 : d.code === 'CNF' ? clamp((age - .9) / .8) ** .7 : clamp((age - .9) / .53) ** 1.08),
    thumb: smooth((gone - .77) / .1),
    fingers: smooth((gone - .84) / .12),
    away: pulse(gone, .9, .97, 1.03, 1.23),
    stow: d.up ? smooth(fins ? (age - .3) / .63 : (age - .43) / (d.code === 'CNF' ? .65 : .73)) * (1 - raise) : 0,
    over: Math.sin(Math.PI * raise ** 1.2),
    // A monofin reaches far past the feet and needs the wider berth.
    lean: pulse(age, .04, .4, .5, 1.02) + (d.code === 'CWT' ? .45 * (arrive + drift) : .16 * arrive + (fins ? .16 : .5) * drift) * (1 - smooth(age / .5)),
  }
}

// Turning short of the plate leaves only the line to hold. One hand closes on
// it, the hips carry on down past that hand, and the arm then lifts the swing.
// The cable, the body and the arm all read this clock.
export function midwaterTurn(d: Pick<Dive, 'earlyTurn' | 'sled' | 't' | 'turnAt'>) {
  if (!d.earlyTurn || d.sled) return null
  const age = d.t - d.turnAt
  const unload = Math.max(0, age - .79) * .65
  return {
    age,
    unload,
    // The thumb opens, then the fingers, and only then does the palm lift off.
    thumb: smooth((age - .69) / .1),
    loosen: smooth((age - .72) / .1),
    rotation: smooth(age / 1.74),
    withdraw: smooth(age / .26),
    // The hand, its pull on the line, and how firmly it tethers the shoulder.
    hand: smooth((age - .03) / .37) * (1 - smooth(unload / .44)),
    load: smooth((age - .24) / .22) * (1 - smooth((age - .79) / .28)),
    tether: smooth((age - .04) / .36) * (1 - smooth((age - .72) / .2)),
    // How far the hips have dropped below where a dead stop would leave them.
    swing: smooth((age - .08) / .8) * (1 - smooth((age - .98) / 1.1)),
    curl: smooth((age - .03) / .54) * (1 - smooth((age - .78) / .7)),
    heels: smooth((age - .28) / .61) * (1 - smooth((age - 1) / .62)),
    trail: smooth((age - .83) / .68) * (1 - smooth((age - 1.56) / .54)),
    // Around the line: out to the side of it, the feet clear, and across.
    clear: smooth((age - .02) / .85) * (1 - smooth((age - 1.04) / .72)),
    lean: smooth((age - .86) / .42) * (1 - smooth((age - 1.34) / .5)),
    cross: smooth((age - .6) / 1.15),
  }
}
