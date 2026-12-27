# FIM release builds · all 1,123 gear combinations

This expands the 160 selected cases in README.md to the full 1,123 previously white setups. Each pair uses the app’s fixed 90 Hz simulation, a 1× hold from countdown and the EvenClock display pose. The wider tests include the 160 setups. Counts must not be added across these cohorts.

## 60 Hz display

Both c5c0f4f and d34647f returned 1,123 white cards. All 47,665 sampled positive draws had their intended hand within 23.95 mm of the line in both builds.

| Out of 195,324 sampled pictures | R15 | R16 |
| --- | ---: | ---: |
| Over 720°/s | 209 | 1 |
| High effort with both hands off | 68 | 1 |
| Inside line radius | 70 | 54 |
| Inside line radius during draw | 42 | 24 |
| Inside stopper radius | 29 | 8 |
| Inside stopper radius during draw | 0 | 0 |

The one high-effort miss was present in both versions at Dean’s 4 mm / 1.25 kg, 13.589 s, 25.44 mm and zero applied draw. The one fast rotation was 721.95°/s at Children’s Pool Offshore 1.5 mm / 1.75 kg, 9.572 s. The nearest stopper distance was 58.84 mm at West Bay 2.5 mm / 3.75 kg. No fresh kit crossed the stopper threshold in R16.

Four setups each gained one new unloaded line overlap. Their minimum gaps were 7.70 mm at La Jolla Shores 7 mm / 3.25 kg, 7.87 mm at TODI 7 mm / 1.25 kg, and 6.66 and 7.00 mm at Children’s Pool Offshore 5 mm / 1 kg and 7 mm / 3.25 kg. The deepest loaded overlap, Angelita 7 mm / 1.75 kg, improved from 2.96 to 6.02 mm from the axis.

## 120 Hz display

All 1,123 returned white in c5c0f4f and d34647f. All 95,353 positive draws in each release retained the selected hand within 23.95 mm of the line.

| Out of 390,494 sampled pictures | R15 | R16 |
| --- | ---: | ---: |
| Over 720°/s | 463 | 73 |
| High effort with both hands off | 139 | 1 |
| Inside line radius | 146 | 109 |
| Inside line radius during draw | 89 | 53 |
| Inside stopper radius | 53 | 11 |
| Inside stopper radius during draw | 0 | 0 |

The number of kits with a fast rotation dropped from 126 to 71. **64 previously clear kits crossed 720°/s on a single unloaded picture each.** In all 64 the display used the new hold’s cycle. In 51 the next picture repeated that cycle. The 160 selected cases undercount these transitions because the selection used the earlier tick-aligned regression.

The fastest R16 rotation was 937.35°/s, or 7.81° in one picture, at Dean’s Blue Hole 3.5 mm / 0.25 kg. At 12.814 s the cycle advanced from 3.495748 to 3.500327, then repeated 3.500327. The largest R15 rotation in the full sample was 1,184.57°/s. The one high-effort miss remained the same unloaded Dean’s case as at 60 Hz. The same four kits as at 60 Hz gained an unloaded line overlap. The nearest stopper distance was 58.52 mm at Dean’s Blue Hole 3.5 mm / 4.5 kg.

## 90 Hz display

The cadence here matches simulation frequency, but the app still uses EvenClock and a separate clock for scene sway. All 1,123 R15 and R16 cards stayed white. All 71,451 positive draws had the selected hand within 23.69 mm.

| Out of 292,158 sampled pictures | R15 | R16 |
| --- | ---: | ---: |
| Over 720°/s | 329 | 128 |
| Kits with any picture over 720°/s | 103 | 127 |
| High effort with both hands off | 107 | 1 |
| Inside line radius | 106 | 82 |
| Inside line radius during draw | 65 | 39 |
| Inside stopper radius | 42 | 10 |
| Inside stopper radius during draw | 0 | 0 |

**The number of fast turns dropped, but more kits showed at least one.** All 119 newly affected kits had a single unloaded picture where the stroke advanced by two ticks when the grip changed, followed by a picture at the same cycle. At Children’s Pool Offshore 7 mm / 4.25 kg this reached 936.23°/s, or 10.40° on one picture at 12.956 s. The previous maximum was 965.19°/s. The high-effort miss was again the unloaded Dean’s case.

Three setups gained an unloaded line overlap, deepest at 6.66 mm. Children’s Pool Offshore 2.5 mm / 3.75 kg reached 59.94 mm from the stopper centre once at zero draw. West Bay 2.5 mm / 1 kg crossed 4.5 m/s by 0.006 m/s. Across all three display rates there were 202 pictures over 720°/s, all unloaded. Of these, 193 coincided with a new plant and 179 repeated the cycle on the next picture. See full-display-rotation.tsv.
