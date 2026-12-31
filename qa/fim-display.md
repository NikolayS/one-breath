# Free immersion at the plate

All distances below come from the game rig. These tests check animation continuity and contact. They do not measure a swimmer's technique.

## Holding Pull

Run `bun qa/fim-display.ts` for the short regression set or `bun qa/fim-display.ts --sweep` for all 1,123 equipment and site combinations at each rate. Append a rate such as `90` to the latter command for a single pass. The list stays fixed so a broken dive cannot quietly drop out of the comparison.

The test follows the live simulation clock, including draws between ticks. It samples both skinned hands during the **last two metres of descent** and checks the final card. Each powered frame needs the pulling hand within 24 mm of the line axis. Both hands must clear the 8 mm line and the 60 mm stopper radii. The limits for consecutive frames are 720 degrees per second and 4.5 m/s at the wrist.

| Simulated display | Frames | Powered frames | Peak rotation (°/s) | Peak wrist speed (m/s) |
|---:|---:|---:|---:|---:|
| 60 Hz | 195,324 | 47,665 | 715.60 | 4.419 |
| 72 Hz | 234,300 | 57,187 | 716.83 | 4.446 |
| 90 Hz | 292,158 | 71,451 | 715.25 | 4.460 |
| 120 Hz | 390,494 | 95,353 | 718.58 | 4.479 |
| 144 Hz | 468,484 | 114,398 | 719.12 | 4.484 |

All 5,615 runs finished on white cards with no missed grips or intersections inside this interval. Keep the high rates in the sweep. The 144 Hz run comes close to both speed limits, and at 90 Hz the minimum distance to the line axis was just 8.002 mm.

## Varying the input

The [contact test](fim-contact.ts) includes a 20 m Angelita approach with the experienced FIM profile, manual EQ, a 4 mm suit, 1.25 kg and a tap every 2.2 seconds. Check the support arm at 19.47–19.60 m. A late EQ could keep it at the mask through the start of the last draw. The support hand now leaves the mask on the approach to its catch.

A separate 90 Hz comparison against [f942c53](https://github.com/NikolayS/one-breath/commit/f942c53) used sites 0, 1, 2, 3 and 31, targets of 10, 20, 30 and 35 m, both EQ settings, and either stock equipment or the Angelita setup above. The six inputs were continuous hold, following the cue after 0.3 s, and 0.1 s taps spaced by 1.4, 1.8, 2.2 or 2.6 s. As in the contact test, this comparison sampled physics ticks and allowed 25 mm to the line axis.

- Both builds tagged on 416 of 480 attempts. The other 64 attempts used the slowest two tap patterns and ended the test at 2.29 m or shallower.
- The last two metres included 19,398 powered frames. The support hand missed 37 of them before the change and none afterwards. All 10,526 sampled reverse seeks preserved the station within 1 mm and the fingertips within 30 mm.
- Eight unloaded frames still graze the line at La Jolla Shores, 35 m with 4 mm and 1.25 kg, tapping every 1.4 seconds under either EQ setting. Look around 34.45 m. There were no stopper intersections.

## Interrupting a pull

`bun qa/fim-reversal.ts` presses Turn early at 25 offsets in each of eight setups. These include the 10 m La Jolla Shores turn at about 9.5 m and the 5 m TODI turn at 4.6 m with the 7 mm suit and 2 kg. The test compares poses at the **same simulation time** on either side of the command, then checks braking, the first pull up, clearance and reverse replay seeks. None of the 200 turns awarded a tag. The worst instant wrist displacement was under 0.04 mm and the largest live-to-replay wrist difference was under 7 mm.

## Where the coverage ends

A separate exploratory pass extended the descent window from 2 to 4 m at 90 Hz, counting each failed frame instead of stopping at the first. Of 165,174 powered frames, 11,325 started drawing before the selected hand was within 24 mm. Another 466 frames placed a hand inside the line radius. These cases sit outside the two-metre interval above. They need a separate check of the timing of the catch against the force curve in [#46](https://github.com/NikolayS/one-breath/issues/46). The held-input sweep does not cover every interrupted pull or arbitrary sequence of taps.
