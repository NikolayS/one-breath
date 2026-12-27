# Grip under load and open-hand recovery

[1,123 matched dives](base-cases.tsv) · [Individual overlap samples](base-collisions.tsv) · [Totals](base-summary.tsv)

These are the same successful starts on [the earlier version](https://github.com/NikolayS/one-breath/commit/ce2efda078c00e9d51272a863584fb3402608534) (`r14-full`) and [c5c0f4f](https://github.com/NikolayS/one-breath/commit/c5c0f4ffc895c595e241d23091abf16b1dcbb107) (`base-full`). The controls hold Pull in the last two metres. A row in the overlap table records a sampled pose, so a few consecutive samples can describe one contact. Counts in the broader screen differ from the separate [62-case check](../grip-lift/DETAIL.md).

| Measurement | Earlier | Revised |
| --- | ---: | ---: |
| Simulated poses | 278,564 | 293,281 |
| Powered draw with neither hand planted | 38,545 / 113,304 | 0 / 71,451 |
| Hand inside the 8 mm line radius | 417 | 9 |
| Of these, under power | 385 | 7 |
| Open hand inside the 60 mm stopper radius | 23 | 14 |
| Dives with unloaded wrist rotation over 720°/s | 89 | 106 |
| Dives with a peak wrist speed above 4.5 m/s | 33 | 34 |

A hand can run through part of a stroke with no force applied. The `high_miss` column counts 97 such samples in the revised sweep. The `draw_miss` column asks the different question of whether the diver actually accelerated from a line pull without contact. The check for a planted hand uses a 25 mm limit to the rope axis.

Ten setups have new overlaps despite the overall reduction. These peaks matter in close replay. At Angelita, the largest remaining incursion during a powered draw is 0.669 mm. The deepest new stopper overlap is 10.91 mm on an unloaded release. The motion work continues in [#52](https://github.com/NikolayS/one-breath/issues/52) and [#53](https://github.com/NikolayS/one-breath/issues/53).
