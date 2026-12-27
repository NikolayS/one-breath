import { finishLoad, recoveryPhase } from './vitals.ts'

const ramp = (t: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

// The voice clock drives the tilt of the chin and the counter-rotation
// of the eyes. Both have to agree after a seek into the spoken reply.
export function responseNod(voice: number) {
  return -.043 * ramp(voice, .02, .21) * (1 - ramp(voice, .26, .5)) +
    .128 * ramp(voice, .36, .64) * (1 - ramp(voice, .69, 1.07))
}

// All times are measured from the instant the game switches to protocol.
// A dry blink follows the mask clearing the eyes. Eyes lead the turn to
// the judge. The chest settles a little later than the jaw and shoulders.
export function resurface(d: { energy?: number, t?: number, pool?: boolean },
  time: number, mask: number, hand: number, voice: number, handOnly = false) {
  const load = finishLoad(d)
  const strain = load * Math.exp(-time / 6)
  const phase = recoveryPhase(time, load)
  const rhythm = phase + .21 * Math.sin(phase) - .08 * Math.sin(2 * phase)
  const start = ramp(time, 0, .23)
  // The film of water sheds quickly at first, then slows to beads.
  // Evaluate against the replay clock so seeking resets every highlight.
  const drainage = 1 - (1 - Math.max(0, Math.min(1, time / 3.6))) ** 2
  const recovery = Math.sin(rhythm)
  const inhale = Math.sin(rhythm + .48)
  // The jaw opens quickly on the intake and comes to rest between
  // breaths. Avoid holding it at half travel for the entire signal.
  const intake = start * (.38 + .34 * strain) * ramp(inhale,-.74,.89)
  const settled = start * (.19 + .13 * strain + (.30 + .24 * strain) * recovery)
  // The first breath after a dive is a gasp: the jaw drops at once and the ribs
  // fill fast, more so the harder it was. The air falls out again by itself.
  // One calmer breath follows before the resting rhythm takes over.
  const first = 1 - ramp(time, 2.7, 3.3)
  const filling = 1 - (1 - Math.min(1, time / 1.35)) ** 2
  const heave = (.52 + .8 * strain) * filling * (1 - .8 * ramp(time, 1.4, 1.95) + .45 * ramp(time, 2, 2.65))
  const chest = settled + (heave - settled) * first
  // The jaw comes up slowly while the ribs still fill, and never stands still.
  const gape = (1.3 + .9 * strain) * ramp(time, .02, .2) * (1 - .30 * ramp(time, .26, 1.02) - .52 * ramp(time, 1, 1.6) + .3 * ramp(time, 1.95, 2.2) * (1 - ramp(time, 2.5, 2.9)))
  const maskClear = time - mask
  const blinkAt = (t: number) => ramp(t, -.074, .005) * (1 - ramp(t, .036, .179))
  const acknowledged = handOnly ? Math.max(0, time - hand) : voice
  // A blink as the lenses clear, then a second, shallower squeeze in
  // bright light. Leave the gaze steady for the actual OK signal.
  const waiting = 1 - ramp(time - hand, 0, .16)
  const blink = Math.max(blinkAt(time - .95), blinkAt(maskClear - .73), waiting * strain * blinkAt(maskClear - 1.06),
    blinkAt(acknowledged - .84 - .10 * load), waiting * blinkAt(maskClear - 6.3 + .54 * load))
  // A hurried signal or an early mask lift shortens the look to the side.
  const attend = 1.56 + .41 * load
  const handAge = time - hand
  // The eyes lead a small turn back toward the safety after the
  // response. Let the lids close before moving the head. Keep the
  // judge's sightline through the last syllable, even on a quick tap.
  const lookBack = ramp(acknowledged, .87, 1.08)
  const turnBack = ramp(acknowledged, .97, 1.48)
  const glanceBack = d.pool ? .49 : -1
  const glance = (d.pool ? .09 : -.23) * ramp(time, .05, .52) *
    (1 - ramp(time, attend - .44, attend + .04)) * (1 - ramp(handAge, 0, .35)) +
    .136 * glanceBack * turnBack
  const checkMask = ramp(maskClear,.81,.935)*(1-ramp(maskClear,1.18,1.38))*
    (1-ramp(handAge,.02,.21))
  const focus = ramp(handAge,.045,.22)*(1-ramp(handAge,.68,1.03))
  // Between taking the mask off and showing OK, a swimmer waiting at the
  // line glances back at the safety. With a late sign there's a second,
  // shorter look. Use the gesture clock so the glance can't drift through
  // the reply, even when replaying the same dive from a different start.
  const look = (at: number, duration: number) =>
    ramp(maskClear, at, at + .092) * (1 - ramp(maskClear, at + duration, at + duration + .112))
  const checkSafety = waiting * glanceBack *
    (.52 * look(2.08 + .43 * load, .43) + .34 * look(6.93 + .37 * load, .27))
  const rest = waiting * ramp(maskClear, 1.39, 1.66)
  // Follow the departing lens for a beat before finding the judge.
  // Briefly narrow the lids against the light as the seal comes off.
  const answer = ramp(voice, 0, .145) * (1 - ramp(voice, .6, .825))
  const eyes = (d.pool ? .4 : -1) * ramp(time, .0, .16) *
    (1 - ramp(time, attend - .64, attend - .46)) * (1 - ramp(handAge, 0, .12))
    - .94*checkMask + .32*focus + .16*answer + glanceBack*(.72*lookBack - .29*turnBack)
    + checkSafety + .046*rest*Math.sin(rhythm - .61)
  // What the climb has left on the brow eases with the first breath. It opens
  // the eyes for a moment. From the next one on the face lets go.
  const spent = (.11 + .17 * load) * (1 - ramp(time, .04, .5)), gasp = ramp(time, .02, .2) * (1 - ramp(time, .55, 1.3))
  const ease = (.20 + .22 * load) * ramp(time, 1.3, 2.9) * (1 - ramp(acknowledged, .3, .56))
  const squint = spent - .16 * gasp + ramp(maskClear,.52,.81)*(1-ramp(maskClear,.97,1.44))*(.65+.32*strain)
    + .19*focus + .20*answer + .17*lookBack + rest*(.053+.16*strain)*(1+recovery)
    + (.17 + .18 * ramp(recovery, -.2, .83)) * ramp(handAge, .07, .49) * (1 - ramp(acknowledged, .13, .73))
  const eyeDrop = checkMask * (-.46 + 1.28*ramp(maskClear,1.07,1.26))-.12*focus -
    3.05 * responseNod(voice) + .115*lookBack + .067*rest*inhale + .21*Math.abs(checkSafety)
  // Once the signal is up, the eyes track the judge through the nod.
  // The jaw starts to close before the chest reaches full expansion.
  const judge = ramp(handAge, .055, .24) * (1 - ramp(acknowledged, .74, .90))
  // What is left of the time belongs to whoever is there.
  const free = (1 - checkMask) * (1 - judge)
  const sip = ramp(time, .16, .5) * (1 - ramp(time, .8, 1.35))
  const later = intake * (1 - .68 * ramp(recovery, .51, .98) * ramp(time, .4, 1.12))
  const breathing = (later + (gape - later) * first) * (1 - .62 * focus)
  // Keep the head still when the face seal leaves the nose and let the
  // spoken response own the jaw. The rest of the body continues breathing.
  const handling = ramp(maskClear, -.12, .14) * (1 - ramp(maskClear, .61, .98))
  const settle = 1 - ramp(voice, 0, .15)
  const nod = (.043 + .083 * strain) * Math.sin(rhythm - .83) * Math.exp(-time / 4) *
    start * (1 - .91 * handling) * settle
  const lean = start * (.019 + .05 * strain) * Math.sin(rhythm - .47) * (1 - .73 * handling)
  // The corners spread with the final vowel, before the nod is over.
  const release = Math.max(ease, .45 * gasp) + (.25 * ramp(acknowledged, .41, .56) + .75 * ramp(acknowledged, .59, .99)) *
    (.82 - .44 * strain) * (1-.21*turnBack)
  return { load, strain, drainage, breathing, chest, blink, eyes, eyeDrop, squint, glance, nod, lean, release, acknowledged, judge, free, sip }
}
