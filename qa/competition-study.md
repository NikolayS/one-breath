# Additional freediving times for One Breath

These 46 performances extend the original 22 pairs reviewed in `src/competition-times.ts`. Distances are pool metres or one-way depth. Seconds cover the whole performance. To compute mean speed, divide pool distance or twice the depth by elapsed seconds. Retain hundredths in timed races. The library excludes the approximate Coales and disputed Törőcsik times. The other 44 extend the library to 66 examples in 14 disciplines. Static apnea has no distance to compare.

## Reproducing the comparison

Run `bun qa/discipline-study.ts > times.tsv`. Each row retains the published result and the simulator’s signed percentage difference. Positive values mean the simulation took longer. All rows use the same specialist from `qa/attempt.ts` at 90 Hz, with the event best set to that distance. Some distances need the test harness because the game offers fixed increments.

The original 16 and later six use the existing `qa/calibration.ts` inputs. The extra nine follow the same settings. The race reference pushes off after reserve passes 65. Historical SKA and NLT use a held return. VWT uses the existing bifin configuration. These groups measure different things and should be reported separately. Race and assisted times informed the model and provide no independent validation.

The last column before the source shows a separate sweep of input choices in the same equipment for each event. For dynamic events, successive runs request another stroke below 28, 30, 45, 50, 60, 75, 80, 90 or 97.5 percent of the avatar’s top speed. For depth events with a self-powered return, successive runs alternate 2.2 seconds of drive with 0.5, 1, 1.75, 2.5, 3.25 or 4 seconds of glide. For races, five runs use a tuned loadout and wait for the game gauge to pass 32, 45, 65, 80 or 95 at the wall. A failed attempt retains the card colour. The fixed comparison never selects a winning input from this sweep.

## Descent and return

### Compare the two playable return rhythms

Run `bun qa/return-pace.ts --venues` to check paired films. The race and relaxed previews use exactly the same kit and frames through contact. The relaxed preview uses the player’s stroke controller after the first three seconds of the return. The simulation manages speed, fatigue and lift. Playback rate is unchanged.

The five training examples use Dahab in the game. The first three helped select the cadence. An independent reviewer collected the other two before seeing the new comparisons. They are later days from the same athlete, so they give no cross-athlete validation. Both use an in-game plate turn.

| Swim | Logged return | Race | Relaxed |
| --- | ---: | ---: | ---: |
| [56.9 m FIM](https://www.freediving.life/blog/fim-comp-training/) | 76 s | 63.47 s | 75.85 s |
| [55.6 m, disputed discipline](https://www.freediving.life/blog/ctw-comp-training/) | 57 s | 53.52 s | 61.93 s |

The second report describes finning and labels the chart CWT, but also says FIM. Treat the row as a sensitivity check only. The first describes an early turn and current. These previews differ from the fixed-input comparison below in venue, kit and how the diver asks for each stroke.

### Fixed inputs

Run `bun qa/competition-splits.ts > segments.tsv` to compare 15 dives with separate descent and return observations. “Post-touch” includes time at the plate. Trubridge’s 116 m comparison holds the tag for the reported five seconds in every run. His 249 s total comes from [the event coverage](https://www.deeperblue.com/nitsch-and-trubridge-two-world-records/). The script links the source of each split. One comparison uses a disqualified swim solely to study motion.

The reference uses the same avatar and discipline presets as the timing study. “Hold” keeps the control down throughout, “longer glide” adds half a second to each glide on return, and “stock belt” restores the avatar’s default saltwater belt while keeping the reference controls. These are separate sensitivity checks. There is no recorded kit or continuous motion track for these swimmers in the model. A near match on total time can mask missed splits in both directions.

“Stock fitting” keeps the upgrades and tour benefits but resets every fitting and uses the middle avatar preset. “Club” also restores the actual starter items and removes tour credit. Both use identical training and inputs. A failed attempt reports elapsed time and its reason. Only a completed leg receives a timing error.

The original table paired the depth of Tanya Streeter’s 113 m training dive with the times from her next dive. Her diary gives 72 s down and 120 s up at 113 m, then 76 s down and 124 s up at 117 m. The revised table includes [101 m](https://www.deeperblue.com/world-record-diary-part-vii/), [105 and 109 m](https://www.deeperblue.com/world-record-diary-part-viii/) and [113 and 117 m](https://www.deeperblue.com/world-record-diary-part-ix/) from the same week. Treat them as one swimmer. She used the line during the return. [Ben Noble](https://www.deeperblue.com/new-australian-record-in-variable-weight-for-ben-noble/) used a different rig too.

Renee Blundon gives timings for [FIM](https://www.freediving.life/blog/56m-free-immersion/) and [two CWT dives](https://www.freediving.life/blog/day-4-ctw/). These fixed comparisons use a plate turn even for early turns. Equipment, weather and technique can all differ.

## No-fins effort

`bun qa/cnf-load.ts > cnf.tsv` tests continuous input at the final CNF career step for all 630 body, suit and belt combinations, then checks paced attempts at four stages and three simulation rates for each avatar. The values are for game balancing only. They cannot predict human performance.

## Finish rules

In CMAS Competition the 2×50, 4×50 and 8×50 use a block start, a clock running from the horn to the last pad touch, and limits of 2, 5 and 10 minutes. Compare [CMAS pool rules, 2026, §§1.1.4.8 and 4.2](https://www.cmas.org/document/2026,-cmas-freediving-international-rules-pool-competitions-en/download.html) with [the 2025 edition](https://freediveranking.com/assets/CMASPoolRules2025.pdf#page=18). The game condenses the minute of preparation to five seconds, launches automatically and gives no points for a late finish. The official 2026 results classify a late finish as a disqualification. Training, the [historical 16×50](https://www.fvas.com.ve/wp-content/uploads/2023/03/REGLAMENTO-CMAS-APNEA-INDOOR-2022-ENGLISH.pdf), older recordings and other rulesets keep the wall start.

## Pool races

The [CMAS 2024 senior results, Belgrade][24] give matching realized and final times for the selected swimmers. The 800 m performances come from the [2022 Belgrade meet report][22] and agree with the [medal table][medal]. A dash means no entry selected.

| Athlete | 2×50 · 100 m (s) | 4×50 · 200 m (s) | 8×50 · 400 m (s) | 16×50 · 800 m (s) |
|---|---:|---:|---:|---:|
| Denis Arshanov | 30.74 | 79.54 | 212.43 | — |
| Mikhail Drozdov | 32.46 | 79.99 | 205.10 | — |
| Sofia Strelets | 38.02 | 109.47 | 295.74 | — |
| Chiara Zaffaroni | 40.78 | 93.03 | 242.09 | 668.68 |
| Emil Lorenz | 36.62 | 100.68 | 418.20 | — |
| Derin Toparlak | — | — | — | 577.61 |
| Jindřiška Zajacová | — | — | — | 745.55 |

A separate [Athens 2025 senior results sheet][25] gives repeat measurements for three of the same athletes. In seconds for 2×50, 4×50 and 8×50 respectively, Arshanov swam **31.43 / 80.59 / 214.99**, Strelets **37.35 / 98.98 / 261.97** and Lorenz **34.22 / 96.49 / 342.31**. Comparing these with 2024 helps separate repeatable pace from race-to-race variation.

The [CMAS rules, §§4.1.3.2 and 4.2.2.2–3][rules] time the race from signal to finish pad and allow recovery at each 50 m wall. These totals include any rest. Neither swimming speed nor wall time can be isolated from them. Zaffaroni’s 16×50 was two years earlier. The 2022 medal table labels 16×50 correctly, although its recap says 16×60 in error. The independent meet report confirms 16 lengths of 50 m.

### What the pace swimmers actually do

Run `bun qa/race-pace.ts` to drive a second swimmer with the same training and equipment as each generated rival. The held run keeps Sprint down and leaves the wall at a fixed reserve. The paced run varies the kick and glide and budgets the next length from the last one. The times below are in seconds at 90 simulation steps per second. Each arrow goes from held to paced. The final 100 m includes recovery after the preceding touch.

| Rival | Race | Total | First 100 m | Last 100 m | All wall rest |
|---|---|---:|---:|---:|---:|
| Pro | 2×50 | 34.43 → 34.43 | 34.43 | 34.43 | 2.62 |
| Pro | 4×50 | 102.50 → 95.00 | 34.43 → 41.16 | 68.07 → 53.84 | 36.81 → 27.76 |
| Pro | 8×50 | 257.81 → 236.71 | 34.43 → 48.24 | 80.87 → 58.52 | 120.80 → 94.19 |
| Pro | 16×50 | 645.93 → 575.30 | 36.57 → 55.96 | 106.80 → 66.20 | 351.17 → 263.77 |
| Club | 2×50 | 55.81 → 55.81 | 55.81 | 55.81 | 12.92 |
| Club | 4×50 | 145.66 → 142.86 | 55.81 → 61.78 | 89.85 → 81.08 | 58.15 → 53.49 |
| Club | 8×50 | 350.56 → 338.60 | 55.81 → 65.36 | 106.67 → 92.49 | 172.86 → 153.30 |
| Club | 16×50 | 855.07 → 796.44 | 58.24 → 75.59 | 135.71 → 111.84 | 492.75 → 407.22 |

The paced Pro is 3.69, 15.46 and 31.61 seconds slower than the fastest selected 2024 swims for 2, 4 and 8 lengths. It finishes 2.31 seconds ahead of Toparlak's 2022 swim. The game uses the historical wall start for 16×50. Only the current CMAS competition distances use the block and late-finish limits described above.

Against the separate [574.39 s observation in #73](https://github.com/NikolayS/one-breath/issues/73), the paced Pro finishes 0.91 s later. The first and last pairs fall within the approximate video windows of 55–65 and 55–70 s. We used those windows to tune the rival. Independent middle splits, per-wall timing and matched real equipment are still missing. The Club rows show what the starter profile can do in the game.

## Additional competition performances

| Code | Athlete | m | Elapsed | s | Competition and timing source |
|---|---|---:|---:|---:|---|
| SKA | Karol Meyer | 61.5 | 1:48 | 108 | [Open Games, Rhodes 2010][meyer], team haul |
| SKA | Chronis Chlitsios | 80.7 | 2:28 | 148 | [Karpathos 2016, local report][karpathos] and [English account][sym] |
| CNF | Ashley Futral Chapman | 63 | 3:01 | 181 | [Deja Blue III, Cayman 2012][chapman] |
| CNF | Alessia Zecchini | 74 | 3:02 | 182 | [Vertical Blue 2021, day 3][zecchini] |
| DNF | Shell Eisenberg | 132 | 2:48 | 168 | [Kikaha, Hawaii 2016][shell], different swim from her 125 m |
| DNF | Jackie Dent | 142 | 3:10 | 190 | [Australian Pool Nationals 2016, USA Freediving][dent] |
| DNF | Claire Paris | 147 | 3:11 | 191 | [AIDA South Florida 2022, morning session][paris] |
| DNF | Tom Gilmore | 153 | 2:43 | 163 | [Deja Blue 007, Cayman 2016, USA Freediving][gilmore] |
| DNF | Mateusz Malina | 214 | 4:11 | 251 | [Belgrade 2015, team sponsor’s report][malina] |
| DYNB | Claire Paris | 182 | 3:07 | 187 | [AIDA South Florida 2022, second session][paris] |
| DYN | Rebecca Coales | 186 | ~3:00 | ~180 | [Madchester Classic 2014][coales], monofin, reported to whole minutes |
| DYN | Mikhail Briantsev | 276 | 3:25 | 205 | [Russian federation, 9 July 2024][briantsev], fifth in [CMAS results][24] |
| DYN | Zsófia Törőcsik | 300 | 4:02 | 242 | [Chengdu 2025, Hungarian federation interview][torocsik]. [Other coverage][other] gives 4:00. Use as an approximate comparison. |

The CNF examples took almost identical time for depths 11 m apart. The DYN 276 m swim averages 1.35 m/s, versus 0.91 and 1.18 m/s in the existing 284 m examples. Pool length and turn count are not documented for every dynamic swim. SKA times include the partner’s work. Individual performances cannot establish population averages.

## Historical record attempts, separate from championship results

| Code | Athlete | m | Elapsed | s | Source and comparability |
|---|---|---:|---:|---:|---|
| VWT | Michael Cheesman | 101 | 2:44 | 164 | [Sharm el Sheikh 2010][cheesman], arm-only ascent |
| VWT | Annelie Pompe | 126 | 3:16 | 196 | [Sharm el Sheikh 2010][pompe], 80 s descent and 116 s monofin ascent |
| VWT | William Winram | 145 | 3:08 | 188 | [Athlete’s account, 2013][winram], self-powered ascent |
| NLT | Michael Cheesman | 106 | 2:31 | 151 | [Same record event and day as his VWT][cheesman] |
| NLT | Tanya Streeter | 160 | 3:26 | 206 | [Guinness, Turks and Caicos 2002][streeter] |
| NLT | Loïc Leferme | 162 | 3:36 | 216 | [AIDA record reported in 2002][leferme] |

The standard VWT test uses bifins. Run `bun qa/competition-splits.ts --monofin` to repeat the same cases with the game's monofin. Both options use the same weighted sled and exclude rope pulls. [AIDA rules v14, §2.1][sled-rules] allowed both fin types and rope pulls, so a matching target alone does not identify the return technique. The game adds manual release for NLT. The published [Carol Schrappe 101 m in 2:26][red] received a red card on that attempt, so it is excluded.

[sled-rules]: https://www.freedivingcompetition.com/uploads/1/3/9/9/13998175/aida_international_competition_rules_v14.pdf#page=7

[25]: https://www.fvas.com.ve/wp-content/uploads/2025/05/Resultados-CMAS-Freediving-Indoor-Atenas-2025.pdf
[24]: https://diving-hrs.hr/wp-content/uploads/2025/02/SENIOR-RESULTS-BELGRADE-WC-2024-1.pdf
[22]: https://us.molchanovs.com/blogs/latest/cmas-freediving-indoor-world-championship-2022
[medal]: https://www.sportalsub.net/en/cmas-freediving-worlds-indoor-serbia-2022/
[rules]: https://www.fvas.com.ve/wp-content/uploads/2021/05/005498-1-2021_CMAS_INDOOR_FREEDIVING_COMPETITION_RULES_EN-1.pdf#page=20
[meyer]: https://www.deeperblue.com/everything-old-is-new-again-skandalopetra/
[karpathos]: https://www.dimokratiki.gr/19-07-2016/rekor-stous-agones-tis-karpathou/
[sym]: https://www.sympossio.gr/the-oldest-freediving-principle-in-the-world/
[chapman]: https://www.deeperblue.com/american-women-break-world-national-records-at-deja-blue-iii/
[zecchini]: https://www.ilnautilus.it/news/2021-07-17/another-world-record-and-six-national-records-at-the-third-day-of-vertical-blue_85879/
[shell]: https://www.deeperblue.com/new-us-freediving-record-dnf-shell-eisenberg/
[malina]: https://www.bandi.pl/blog/polak-mistrzem-swiata-we-freedivingu/
[coales]: https://freedivers.co.uk/the-3rd-bfa-madchester-classic-freediving-competition-rebecca-coales-breaks-the-uk-dynamic-with-fins-freediving-record/
[briantsev]: https://freediving.ru/chempionat-mira-po-apnoe-v-bassejne-2024/
[cheesman]: https://www.deeperblue.com/behind-the-scenes-of-the-new-australian-depth-records/
[pompe]: https://www.deeperblue.com/new-world-record-in-variable-weight-for-annelie-pompe/
[winram]: https://williamwinram.com/index.php/2020/09/10/145-meters-variable-weight-world-record/
[streeter]: https://www.guinnessworldrecords.com/world-records/freediving-no-limit-%28women%29
[leferme]: https://www.deeperblue.com/loic-leferme-achieves-162m-in-no-limits/
[red]: https://www.deeperblue.com/mind-carol-schrappe-continental-record-holder-vwt/
[dent]: https://usafreediving.com/wp-content/uploads/2018/06/Jackie-Dent-DNF-142.pdf
[gilmore]: https://usafreediving.com/wp-content/uploads/2018/06/Tom-Gilmore-DNF-153-1.pdf
[paris]: https://www.deeperblue.com/dr-claire-paris-smashes-two-pan-american-freediving-records/
[torocsik]: https://www.nvesz.hu/cikk/torocsik-zsofia-vilagrekorder-buvaruszo-ha-jol-csinalja-az-ember-szinte-egy-masik-dimenzioba-kerul-at
[other]: https://divernet.com/SCUBA-NEWS/FREEDIVING/DYNAMIC-FREEDIVER-FIRST-WOMAN-TO-HIT-300M-MARK/
