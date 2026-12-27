# One Breath · progression and earned range

All measurements come from deterministic synthetic game avatars. They describe entertainment mechanics only. No player saves, captured performances or outside assets enter the runs.

## What was reproducible

A CWT personal best of 125 m did not give an avatar with a 20 m FIM best a direct jump to 100 m FIM. All 72 attempts ended before the tag. A narrower shortcut was reproducible on an earned career. Buying the top kit after level 12 and developing a 20 m FIM best on 18 short cards let that avatar take 80 m and then 100 m back to back. The first result left just 7.34% reserve and raised FIM technique from 63% to 100%.

The prototype keeps the 80 m personal best, score, card, XP and practice. It holds FIM technique at 63%, retains the previous capacity and prices a repeat at the familiar rate. The immediate 100 m now ends at 98.53 m. Matching 80 m on another white card earns the rest of the improvement. A larger comfortable record, any ordinary goal or an established profile still earns its gains in full. A switch continues to use the same range transfer. Both versions support a well-paced 80, 90, 100 path with earned equipment. The change leaves room for a skilled player to push.

| Direct game attempt | White cards | Peak depth in game |
|---|---:|---:|
| CWT 130, fresh avatar | 0/54 | 12.72–15.17 m |
| CWT 130, fresh avatar, new press through the turn cue | 0/54 | 15.46–17.46 m |
| FIM 100, CWT 125, no FIM history | 0/72 | 77.08–87.64 m |
| FIM 100, CWT 125, FIM 20 with full practice | 0/72 | 81.52–91.20 m |
| FIM 100, CWT 125, FIM 95 with full practice | 60/72 | 100 m in all 72 |

The 72 cases use 30, 90 and 120 Hz, manual and automatic EQ, starter kit, top shop kit or top shop kit plus tour, and four button strategies. Each row counts tested combinations of settings. The 54 fresh starts have three button strategies. Holding the button in the first row respects the avatar's turn cue. A deliberate new press in the second row pushes past the cue. Both start modes fail to reach the target.

## Independent careers

| Personal best reached in game | CWT | CWTB | FIM | CNF |
|---|---:|---:|---:|---:|
| Hold, starter gear | 75 | 70 | 70 | 55 |
| Game coaching, starter gear | 105 | 100 | 110 | 90 |
| Hold, earned tuned gear and larger preset | 105 | 100 | 85 | 85 |
| Game coaching, earned tuned gear and larger preset | 140 | 135 | 115 | 110 |
| Calibrated controls and manual 5 m steps after level 12 | 150 | 150 | 140 | 110 |
| Attempts to reach the last row | 35 | 35 | 34 | 30 |
| Remaining reserve at that card | 3.16% | 2.01% | 7.99% | 7.38% |

The setup warning assumed a blackout whenever a target was more than two increments outside the displayed range. The same 34 combinations of earned profiles and targets three increments over the range produced 19 white cards with calibrated controls, 13 following the game hint and none on a continuous hold. In one earned CWT 150 career, the first 90 m CWTB with the coaching controls finished at 6.60% despite the displayed 75 m range. Static 405 s with a 360 s range left 31.96%. The revised warning communicates risk, keeps the range and the shortcut to the training goal, and names a possible early stop for a beginner.

## Verification

The independent game careers use 45 Hz, a full simulated start and a 220 ms response delay on prompts. The prototype and baseline gave byte-identical results on 2,169 scored attempts across 74 careers and 15 events. This includes full technique, fresh accounts, starter and earned kits, holding, timed pulls, and calibrated intervals. In six branches from the earned CWT 125 career, following the proposed FIM goals took 9 to 11 cards to reach 100 m in both versions with identical times and reserve.

| Independent profile matrix | First attempts | Narrow unfamiliar wins | Successful repeats | Immediate +2 step wins, baseline | Immediate +2 step wins, prototype |
|---|---:|---:|---:|---:|---:|
| CWT, CWTB, FIM, CNF | 216 | 29 | 29 | 25/25 | 11/25 |
| VWT, NLT, SKA | 162 | 28 | 28 | 21/21 | 8/21 |
| DYN, DYNB, DNF, STA | 216 | 20 | 20 | 12/17 | 0/17 |
| Four fixed races | 48 | 0 | 0 | — | — |
| Total | 642 | 77 | 77 | 58/63 | 19/63 |

All 642 first results kept their PB, practice, XP and next goal. All 77 narrow wins reproduced their training state after both local-save and backup restore. Each full-start repeat succeeded with the same controls. Fourteen targets were too close to the slider limit for a two-step push. Those pushes were manual overrides of the recommended repeat. A thin win means the displayed remaining reserve was below the existing threshold for a further step, with the normal 10% floor at the end of a slider.

## Check this in the game

[Match the record on a narrow phone](pending/setup-320.jpg) · [Edit the next target](pending/editor-390.jpg) · [All 12 layout checks](pending-fit.csv)

See [direct attempts](direct-attempts.csv), [repeated presses beyond the turn cue](resist45.csv), [earned transfers](earned-transfers.csv), the [full comparison](matrix.csv) and [totals by discipline](matrix-summary.csv).

The regression in [qa/proficiency.ts](https://github.com/NikolayS/one-breath/blob/c5d64674d4ec66dc29c88b543b6a297e2163cdb7/qa/proficiency.ts) exercises existing careers, quick retries, records, and saves shared across tabs. Run it from the repository root with `bun qa/proficiency.ts`. See also the earlier [target warning review](../targets).
