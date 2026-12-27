# One Breath · display timing at a change of hands

## Public game · [d34647f](https://github.com/NikolayS/one-breath/commit/d34647fa930cc19c6d9dfac53f5365d0b14b22a0)

[Dean’s Blue Hole, 10 m FIM](https://freediver.dev/#surface-0?code=FIM&target=10) · 1×, Auto EQ, 390 × 760. Both desktop browsers fetched the production bundle and matched the release byte for byte. Each run held Pull with one finger, used another to tag the plate, and completed all three AIDA signals. These checks were silent with isolated synthetic saves.

| Chromium | WebKit |
| --- | --- |
| ![Protocol in Chromium](real-chromium-ok.jpg) | ![Protocol in WebKit](real-webkit-ok.jpg) |
| ![White card in Chromium](real-chromium-finish.jpg) | ![White card in WebKit](real-webkit-finish.jpg) |

## Review branch only · [f48ace3](https://github.com/NikolayS/one-breath/commit/f48ace3c00a3cf76600e8125aea4bc2dceaf1843)

The old renderer can show two steps of a wrist movement at once and then repeat the last pose. The patch changes when a descending hand takes its new hold on screen. It keeps the simulation and the actual grip intact.

| Simulated Hz | Frames | Above 720°/s in public game | Above 720°/s in candidate | Powered samples with correct grip in each |
| ---: | ---: | ---: | ---: | ---: |
| 60 | 195,324 | 1 | 1 | 47,665 |
| 72 | 234,300 | 7 | 2 | 57,187 |
| 90 | 292,158 | 128 | 3 | 71,451 |
| 120 | 390,494 | 73 | 5 | 95,353 |
| 144 | 468,484 | 126 | 8 | 114,398 |

The [raw totals](timing.tsv) cover the last two metres of 1,123 gear configurations at each rate. Replay with [the TypeScript harness and gear list](../wrist/data) in both commits, using each rate and the argument `all`. These are CPU pose samples. They do not establish phone frame rate.

**Remaining tradeoff** · At 144 Hz, one unloaded wrist at Dean’s, 2.5 mm and 0.25 kg, peaked at 5.858 m/s instead of 5.813 m/s, with 33 cm left to the plate. The counts inside the line and stopper radius did not change. The branch needs a complete release run and an updated production bundle before publication. It does not contain the [early turn experiment](../early-turn).
