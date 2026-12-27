# FIM hand release and wrist rotation · #46, #52, #53

**The wrist correction preserves the loaded grip.** The exact 90 Hz pose regression clears the hand, line and stopper thresholds for all 1,123 previously white gear combinations. Sampling the display clock reveals a few remaining fast releases and shallow mesh overlaps. The separate display tables record those limits.

These checks run the game's Training simulation, skeleton and skinned hand mesh on the CPU. They measure animation at prescribed instants. They cannot establish device frame rate or the perceptibility of every overlap.

## 1. Controlled 90 Hz comparison

The game holds Pull with Auto EQ on a fresh profile. The grid covers 10 m at Dean’s Blue Hole, Angelita, La Jolla Shores, West Bay and Children’s Pool Offshore, plus 5 m at TODI. The 1,123 setups in gear.tsv were white in R14 out of 1,260 tested. The 137 other setups are outside this motion comparison.

The regression uses the scene time equal to dive time, like qa/fim-contact.ts. It inspects the last two metres of descent from every simulation step. The final two columns isolate the wrist patch. In every paired run those two versions agreed on the card, time to plate, remaining reserve, integrated draw and sample count.

| Live measure | R14 ce2efda | abf565b | 163333c |
| --- | ---: | ---: | ---: |
| White cards | 1,123 | 1,123 | 1,123 |
| Frames | 278,564 | 293,281 | 293,281 |
| High effort, both hands unavailable | 16,838 / 33,823 | 97 / 38,334 | 0 / 38,334 |
| Positive draw, both hands unavailable | 38,545 / 113,304 | 0 / 71,451 | 0 / 71,451 |
| Inside 8 mm line radius | 417 | 9 | 0 |
| Inside 60 mm stopper radius | 23 | 14 | 0 |
| Over 720°/s, frames | 227 | 332 | 0 |
| Peak rotation | 881°/s | 933°/s | 715°/s |
| Peak wrist speed | 6.58 m/s | 7.00 m/s | 4.46 m/s |

The 9 line frames in abf565b span four previously clear setups. Seven carried positive draw. The deepest point was 7.331 mm from the axis, 0.669 mm into the exclusion radius. The 14 stopper frames span six previously clear setups. All were unloaded. The deepest point was 49.094 mm from the centre, 10.906 mm inside the ball. The fixed-collisions.tsv rows identify hands, cases and exact instants.

In 163333c the intended hand remained within 22.84 mm for every positive draw. Minimum axis distance was 8.002 mm and minimum stopper distance 60.799 mm. Two setups passed within a millimetre of the ball, Angelita 6 mm / 2.5 kg and TODI 7 mm / 0.75 kg. This wider survey uses the ball radius of 60 mm. The 13 focused QA fixtures retain their extra millimetre of clearance and passed unchanged checks alongside the new rotation check.

Reverse seeks on 163333c at all 293,281 sampled instants recorded zero high-effort misses, line or stopper overlaps. Maximum station drift under effort was 0.613 mm. The largest fingertip difference at any instant, including recovery, was 43.33 mm. This is a wider window than the QA replay check during high effort.

The separate stock suite in motion.tsv returned 2,122 white cards, 84,612 positive draw frames with the intended hand and no overlaps in 481,096 live frames. It includes 816 synthetic starts at 0 or ±0.12 m/s, 320 interrupted holds and other controls across profiles. The cue and focus rows mix 60, 90 and 120 Hz test steps. The other stock rows run at 90 Hz.

## 2. Display timing at 1×

The app runs physics at 90 Hz. Its EvenClock draws between the last two steps except at discrete transitions such as a fresh hold, when it keeps the new cycle. Here the scene clock starts with the countdown and the hands follow display instants. This changes the phase of rope sway. The comparison uses release builds c5c0f4f and d34647f. Their only changed source under src is articulation.ts.

The 160 setups marked near_limit were selected from the controlled test for previous overlap, high-effort misses or fast wrists. These are deliberately hard examples. The display tables compare the same setups at four cadences.

| Display | Frames each | Over 720°/s, R15 → R16 | Inside 8 mm, R15 → R16 | Inside 60 mm, R15 → R16 |
| --- | ---: | ---: | ---: | ---: |
| 30 Hz | 15,737 | 88 → 0 | 25 → 23 | 8 → 0 |
| 60 Hz | 31,442 | 209 → 1 | 50 → 44 | 18 → 0 |
| 90 Hz | 47,038 | 329 → 11 | 77 → 70 | 29 → 0 |
| 120 Hz | 62,856 | 455 → 9 | 103 → 92 | 35 → 0 |

All 39,701 display samples with positive draw retained the intended hand in both releases. All 21 remaining rotation outliers were unloaded. At 60 Hz the TODI 7 mm / 2 kg peak dropped from 905.4 to 642.6°/s. The largest remaining rotation was a single 10.01° step at 90 Hz, Children’s Pool Offshore 3 mm / 0 kg. The deepest residual contact was 6.024 mm at Angelita 7 mm / 1.75 kg under draw, up from 2.960 mm.

The display-new.tsv table lists five threshold crossings in previously clear case and cadence pairs. Most importantly, one idle left wrist step crossed 720°/s at TODI 7 mm / 0.5 kg at 90 and 120 Hz. Dean’s 5 mm / 2 kg crossed at 90 Hz. One unloaded TODI 6 mm / 0.5 kg frame fell 0.086 mm inside the line guard. West Bay 2.5 mm / 1 kg crossed 4.5 m/s by 0.006 m/s.

## 3. Reading and reproducing the data

A miss means the nearest sampled hand skin vertex is over 25 mm from the line axis. High effort requires linePull and drive above 0.75 and 0.2–1.6 m to go. This proxy can still be high after draw stops. Draw counts samples where drive times the game's line draw is positive. The selected hand follows the active arm or the below-stopper brace. Wrist speeds use world positions. Rotation measures the shortest angle between successive world hand quaternions.

The fixed tables cover all tick-aligned cases. The display tables cover the 160 selected cases. The full-display tables expand the same sampling to all 1,123 setups at the rates documented in full-display.md. The selected tables check the active hand separately. Outlier traces carry time, hand distances, applied draw and flags. The new tables identify cases that previously stayed inside a metric's limit. Motion rows ending in -60 or -120 and the artificial tables change the simulation step itself for sensitivity tests. Those rates do not describe the app's 90 Hz physics or its display.

Copy review.ts and gear.tsv to qa/hand-evidence in the game checkout and use Bun from the project root. These commands reproduce live geometry for an individual case, a fixed sweep, and display samples. Use the release commit for the table being checked.

```sh
TRACE=1 bun qa/hand-evidence/review.ts 60 64_7_2_held
bun qa/hand-evidence/review.ts 0 all
bun qa/hand-evidence/review.ts 90 edge
bun qa/hand-evidence/review.ts 120 all
bun qa/fim-contact.ts
bun qa/even-clock.ts
```

## 4. Why some display rotations still spike

In the 160 selected setups, 12 of 21 remaining rotation outliers coincide with establishing a new grip. At a change of hold EvenClock uses the new cycle so the pose matches the new line station. Eleven of those pictures are followed by the same cycle again. This avoids placing a new grip into the old pose, but concentrates motion into one picture.

At Children’s Pool Offshore 3 mm / 0 kg, 12.800 s on the 90 Hz display, the displayed cycle goes from 3.496228 to 3.502333 then repeats 3.502333. The intervening simulation cycle of 3.499280 is skipped. The left hand turns 10.01° over one picture with no applied draw. The other nine rotation outliers are ordinary recovery samples peaking below 724°/s. See display-rotation.tsv for the adjacent cycles at each outlier.
