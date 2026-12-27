# The last FIM draw · #38

[Watch the two grips at ¼ speed](release.mp4) or open [the 12.8 second frame](last-draw.jpg). The left half is the previous grip. The right half uses the revised stroke clock. The camera moves around the line to show the space between the fingers and the rope. A side view hides the gap.

![Before and after the last catch](last-draw.jpg)

At 12.8 s, the diver is 8.9244 m down with a speed of 1.1333 m/s in both runs. The nearest point on the right hand moves from 99.90 to 13.59 mm from the rope axis. The hand opens after the load falls away. The shot follows actual touch input in a muted Chromium run of [Dean’s Blue Hole · FIM · 10 m](https://freediver.dev/#surface-0?code=FIM&target=10), sampled at 90 Hz. Both shots use the same fixed inspection camera. The ambient water animation runs separately. [Per-frame measurements](hand-distance.csv) include every simulation tick, including the ticks between captured frames.

## What changed

The line used the current catch while the arm chose its grip from the initial stroke. Both now use the same catch. If there is space above the stopper, the tag hand carries the loaded part of the draw before the thumb rolls off. The support hand can finish its stroke while the tag hand reaches over. A late equalization gesture no longer pulls a loaded hand off the line as soon as body roll starts fading.

## Repeat checks

| Test | Before | Revised |
| --- | ---: | ---: |
| Dean’s, both hands over 25 mm away during the load | 1,104 of 1,104 | 0 of 1,104 |
| Dean’s, hand vertices within 8 mm of the line axis | 0 of 9,984 | 0 of 9,984 |
| Wider set, both hands over 25 mm away during the load | 4,681 of 8,554 | 3,045 of 8,554 |
| Wider set, hand vertices within 8 mm of the line axis | 111 of 93,982 | 0 of 93,982 |
| Wider set, hand vertices within 60 mm of the stopper centre | 0 of 93,982 | 0 of 93,982 |

[The sweep](sweep.csv) counts poses in the final two metres of descent. The load test covers the interval from 1.6 m to 0.2 m before the target while both stroke drive and pull envelope exceed 0.75. These thresholds flag likely misses and deep intersections. They cannot exclude all skin contact or between-frame crossings.

The first set uses a 2.4 s tap interval beginning at the countdown, both assist settings, six offsets of the water clock and 60, 90 and 120 Hz. The wider set uses five sites, four depths and eight input patterns, including held Pull. The next catch sometimes falls on or beyond the stopper. [#46](https://github.com/NikolayS/one-breath/issues/46) tracks those remaining impulses and whether the swimmer should take a shorter grip or carry momentum to the tag.

Run `bun qa/pull-timing.ts` for the focused 60, 90 and 120 Hz checks. The release checks also include `qa/free-immersion.ts`, `qa/early-turn.ts`, `qa/pulls.ts` and `qa/tag-hand.ts`.
