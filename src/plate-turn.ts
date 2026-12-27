import { turnAge, type Dive, clamp, mix, smooth } from './engine.ts'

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

// Fastest approach this close to the plate. The arm brakes evenly and leaves
// a few cm/s for its elbow to take, so contact comes at a definite moment.
const touch = .03, brake = 1.25
export const reachSpeed = (gap: number) => Math.sqrt(touch * touch + 2 * brake * Math.max(0, gap))

export interface PlateTurn {
  // Seconds since the tag came off, 0 while still arriving.
  age: number
  // How much of the half turn is complete, 0..1.
  roll: number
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
  // The part of it taken up on the way in.
  out: number
  // Bare hips beside the line at the plate. They lean out around the shoulders.
  side: number
}

export const turnsOnLine = (d: Dive) => !d.pool && !d.sled && !d.sta && !d.drift

// The fins are widest early in the turn, while the hips drop past the hand.
// Both cameras lead them by this much instead of chasing the blade.
export const finsWide = (d: Dive) => turnsOnLine(d) && d.finnedDepth && d.up && d.tag
  ? pulse(turnAge(d), .05, .42, .5, 1.1) : 0

// The first contact comes well before the body stops. The arm slows the
// shoulders while the hips and legs keep travelling and begin to fold.
export function plateTurn(d: Dive): PlateTurn | null {
  if (!turnsOnLine(d) || d.earlyTurn || (d.phase !== 'down' && d.phase !== 'plate' && !(d.up && d.tag))) return null
  const age = d.up ? Math.max(0, turnAge(d)) : 0
  if (d.up ? age > 2.1 : d.target - d.d > .8) return null
  // Seconds since the hand took the plate. On the way in the time left follows
  // from the distance, because the arm brakes evenly.
  const since = d.up ? Math.max(0, d.turnAt - (d.plateAt ?? d.turnAt)) + age : d.phase === 'plate' ? Math.max(0, d.t - (d.plateAt ?? d.turnAt))
    : (touch - reachSpeed(d.target - d.d)) / brake
  // The hips and legs keep the speed that the arm takes off the shoulders. They
  // swing fastest as the hand reaches the plate and are still swinging when the
  // turn takes over. Left waiting, they slow down over about a second.
  const settle = d.finnedDepth ? .32 : .45
  const arrive = since < 0 ? clamp(1 + since / .75) ** 2 : 1
  const drift = since < 0 ? 0 : 1 - Math.exp(-since / settle)
  // Both halves meet at the plate with the same rate.
  const through = arrive + 2 * settle / .75 * drift
  const lead = (d.code === 'CWT' ? .035 : .06) * through
  const swing = smooth(clamp(age / 1.74) ** .97)
  // Fins have to swing wider, so that arm runs out of reach a little sooner.
  const fins = d.finnedDepth, gone = age + (fins ? .07 : 0)
  // Bare hands have the next pull to make, so the one with the tag starts
  // forward almost as soon as it has reached the hip. With fins it waits for
  // the body to come upright and follows the other arm overhead.
  const raise = fins ? smooth(clamp((age - 1.16) / .93) ** 1.4) : smooth(clamp((age - .75) / .71) ** .8)
  // The shoulders are around the hand well before it takes the weight.
  const beside = d.up ? 1 : smooth((since + 1) / .6)
  // Feet out to the side as they come past the rope. Bare legs swing through
  // while the hand is still on the tag, so they lean over on the way in.
  // A monofin reaches far past the feet and needs the wider berth.
  const [led, follow] = d.code === 'CWT' ? [.65, .35] : fins ? [.3, .25] : [.35, .6]
  const out = (led * beside + follow * drift * drift) * (1 - smooth(age / .5))
  return {
    age,
    roll: swing + lead * (1 - swing) ** 3,
    hang: Math.PI * lead,
    fold: (d.code === 'CWT' ? .04 : .15) * through * (1 - smooth(age / .9)) + pulse(age, .04, .76, .84, 1.42),
    sink: (.35 * arrive + .3 * drift) * (1 - smooth(age / .7)) + pulse(age, 0, .28, .3, .8),
    anchor: d.up ? 1 - smooth((age - .9) / .82) : beside,
    // The wrist runs out of travel as the body rises past the hand. Let go
    // in order: thumb, fingers, then the palm straight back off the rope.
    // Any other order drags the hand through it.
    hold: 1 - smooth(fins ? clamp((age - .86) / .6) ** .8 : d.code === 'CNF' ? clamp((age - .9) / .8) ** .7 : clamp((age - .9) / .53) ** 1.08),
    thumb: smooth((gone - .77) / .1),
    fingers: smooth((gone - .84) / .12),
    away: pulse(gone, .9, .97, 1.03, 1.23),
    stow: d.up ? smooth(fins ? (age - .3) / .63 : (age - .43) / (d.code === 'CNF' ? .65 : .73)) * (1 - raise) : 0,
    over: Math.sin(Math.PI * raise ** 1.2),
    lean: pulse(age, .04, .4, .5, 1.02) + out,
    out,
    side: .13 * (.75 * beside + .25 * drift) + .4 * Math.sin(.32 * out),
  }
}

// The tag on its way from the plate to the cuff. Thumb and index keep it until the
// arm has passed the body and is on its way up again. The water then lays it back
// over the hand, hinged where it was held, and it slides down onto the cuff. A hand
// that pulls past the ribs has no room for it there and lays it back sooner. So does
// one that the lift bag's sled or the stone goes by.
// In seconds of the turn: it starts to fold, lies on the hand, sits on the cuff.
export const carries: Record<string, [number, number, number]> = {
  CWT: [1.1, 1.42, 1.85], CWTB: [.9, 1.2, 1.6], VWT: [.8, 1.06, 1.55], NLT: [.22, .4, .56],
  CNF: [.3, .54, .72], FIM: [.265, .44, .62], SKA: [.42, .62, .92],
}
export interface TagCarry {
  // The tag turns with the hand instead of the plate it stood in, 0..1.
  held: number
  // The hand keeps its place on the card, and then goes with the arm again, 1..0.
  kept: number
  fold: number
  slide: number
  // How firmly each side of the pinch is still closed.
  index: number
  thumb: number
  // The pad of the thumb lifts off first and lets the edge of the card pass.
  open: number
}
export function tagCarry(code: string, age: number): TagCarry | null {
  const [fold, lay, seat] = carries[code] ?? carries.FIM
  if (age >= seat) return null
  const back = smooth((age - fold) / (lay - fold))
  return {
    kept: 1 - smooth((age - .2) / Math.min(.5, lay - .15)),
    held: smooth((age - (code === 'CNF' ? .2 : code === 'FIM' ? .15 : .1)) / .18),
    fold: back,
    slide: smooth((age - lay + .06) / (seat - lay + .06)),
    index: 1 - smooth((age - fold - .01) / .2),
    thumb: 1 - smooth((age - fold - .05) / .2),
    open: smooth((age - fold) / .09),
  }
}

// The hand comes down open over the lower end of the card and closes on it in the
// last moments, so that it holds the card when it gets there.
export function tagClose(d: Dive) {
  if (d.up || d.phase === 'plate') return 1
  const gap = Math.max(0, d.target - d.d)
  return turnsOnLine(d) ? smooth(1 + (touch - reachSpeed(gap)) / brake / .2) : 1 - smooth(gap / .11)
}

// Turning short of the plate leaves only the line to hold. One hand closes on
// it, the hips carry on down past that hand, and the arm then lifts the swing.
// The cable, the body and the arm all read this clock.
export function midwaterTurn(d: Pick<Dive, 'earlyTurn' | 'sled' | 't' | 'turnAt'> & { turnPace?: number, code?: string }) {
  if (!d.earlyTurn || d.sled) return null
  const age = turnAge(d)
  // The hand stays until the chest is up and the head well above it. Without
  // fins to take over it stays a little longer, for the other one to come in.
  const upright = (d.turnPace ?? 1) > 1
  const pull = upright && d.code === 'FIM'
  const wait = pull ? .1 : 0
  const unload = Math.max(0, age - 1.09 - wait) * .65
  // Open the hand just before the elbow leads it overhead. In free
  // immersion the wrist stays low for the next pull.
  const handAge = age - wait
  const release = handAge + (upright && !pull ? .035 : 0)
  // The wrist bends as the shoulder climbs past the grip. Give the
  // index finger room to straighten, then follow the hand back out.
  const feed = upright ? (pull ? .006 : .013) * pulse(handAge, .9, .99, 1.02, 1.11) : 0
  const back = upright ? (pull ? .025 : .07) * pulse(handAge, 1.04, 1.16, 1.2, 1.4) : 0
  return {
    age,
    unload,
    // How upright the body is by the time this hand opens.
    turned: upright ? 1 : 0,
    // The thumb opens, then the fingers, and only then does the palm lift off.
    thumb: smooth((release - .99) / .1),
    loosen: smooth((release - 1.02) / .1),
    feed, back,
    lift: upright ? (pull ? .028 : .065) * pulse(handAge, .98, 1.15, 1.2, 1.4) : 0,
    rotation: smooth(age / 1.74),
    withdraw: smooth(age / .26),
    // The hand, its pull on the line, and how firmly it tethers the shoulder.
    hand: smooth((age - .03) / .37) * (1 - smooth(unload / .44)),
    load: smooth((age - .24) / .22) * (1 - smooth((age - 1.09 - wait) / .28)),
    tether: smooth((age - .04) / .36) * (1 - smooth((age - 1.02 - wait) / (.2 + wait / 2))),
    // How far the hips have dropped below where a dead stop would leave them.
    swing: smooth((age - .08) / .8) * (1 - smooth((age - 1.16) / 1.05)),
    curl: .92 * smooth((age - .03) / .54) * (1 - smooth((age - .78) / .7)),
    heels: (upright ? .85 : 1) * smooth((age - .28) / .61) * (1 - smooth((age - 1) / .62)),
    // In FIM the free hand closes on the rope while the body still comes round.
    meets: pull ? smooth((age - .9) / .3) : 0,
    trail: smooth((age - .83) / .68) * (1 - smooth((age - 1.56) / .54)),
    // Around the line: out to the side of it, the feet clear, and across.
    clear: smooth((age - .02) / .85) * (1 - smooth((age - 1.04) / .72)),
    lean: smooth((age - .86) / .42) * (1 - smooth((age - 1.34) / .5)),
    cross: smooth((age - .6) / 1.15),
  }
}
