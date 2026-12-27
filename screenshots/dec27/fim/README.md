# Free Immersion · hands on the line

![First catch, stopper, tag and ascent](fim-contact.jpg)

Local comparison with e29f21d for #5, #11 and #12. Both clips pair the same simulated inputs, game times and cameras. The left side shows the baseline. The right shows the revision. These are silent game renders at 1×, sampled every other 60 Hz tick and encoded at 30 fps. The close camera tracks a point on the line. The wider camera follows the swimmer.

- [Hand contact, 10 s](fim-contact-1x.mp4) shows the first catch, the watch hand going around the stopper, the tag hand releasing at 10 m and 35 m, and the release on ascent.
- [Full stroke, 12 s](fim-stroke-1x.mp4) shows the 10 m entry, both final approaches and the last 35 m ascent strokes.

## Findings

The entry wrist now leads the fingers around the rope. Near the plate, the tag hand opens before reaching for the card. The watch hand can finish above the ball or go under it to support the turn. At the float, the thumb releases before the body carries the open palm across. Stroke timing, physics, the torso and the leg animation are unchanged.

I screened 108 synthetic runs at 60 Hz across three training profiles, nine target depths from 10 to 50 m and four inputs. The inputs were a continuous hold, a response to the pull cue and taps every 2 or 2.4 s. The counts below cover each available transition, including returns short of the declared target. A sample is one hand on one tick. A hit means at least one rendered skin vertex fell within 8 mm of the moving centre of the 21 mm rope. This tolerance allows a little compression at the grip.

| Transition | Hand samples | Hits before | Hits after |
| --- | ---: | ---: | ---: |
| Entry, 2.10–3.22 s | 14,472 | 108 | 0 |
| Last 1.75 m before the plate | 21,052 | 581 | 4 |
| Ascent from 3.4 to 1 m | 27,594 | 168 | 14 |

At the plate, 183 hand samples reached inside the stopper's 59 mm minimum radius before the change. Every revised sample cleared the 61 mm maximum radius. Isolated rope intersections remain in the wider sweep, especially on interrupted strokes near the surface. Entry wrist speed peaked at 3.75 m/s, up from 3.24 m/s. The existing final-catch test measured peak fingertip speeds of 5.04 and 4.51 m/s.

## Verification

The new regression fails on the baseline at the first catch, with the skin 0.6 mm from the line centre. It checks the three transitions on fresh 10 m and experienced 35 m dives, plus actual palm contact before a held 10 m turn. Across 17 complete timed pulls, the existing motion check measured 1 mm of slip, at least 49 cm of hand travel and a maximum knee bend of 27°.
