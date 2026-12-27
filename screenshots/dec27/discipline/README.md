# One Breath · The same line at two paces

[Race pace](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA) · [Relaxed pace](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA&pace=relaxed) · [Release 8cc732d](https://github.com/NikolayS/one-breath/commit/8cc732d6e0c0f52cc86b99863565dd07c445953d) · [Study and sources](https://github.com/NikolayS/one-breath/blob/8cc732d6e0c0f52cc86b99863565dd07c445953d/qa/competition-study.md)

Compare at 1×. Tap the pace below the site name. The camera returns to the turn. Both previews use the same athlete, weights, technique level, line and descent. On the relaxed return, the controller waits for speed to drop before committing the next full stroke. For deep FIM it keeps the hands working against negative buoyancy.

| FIM at Dahab | Sprint recovery | Final touch |
| --- | --- | --- |
| ![Switch between paces](live-chromium-fim-relaxed.jpg) | ![Recovery at the pad](live-webkit-wall.jpg) | ![Length splits after a race](live-chromium-result.jpg) |

These are silent browser captures from the public release at 390 × 760 with synthetic player saves. WebKit and Chromium are desktop engines. Physical iPhone performance and sound remain unmeasured here.

## Same second, different stroke

In the [race preview](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA&at=107&pause=1&view=side), the diver is already 6 m closer to the surface at 1:47. The [relaxed return](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA&pace=relaxed&at=107&pause=1&view=side) shows two more points of reserve at that moment. The partner’s position also changes with the ascent.

| Race · 28.7 m | Relaxed · 34.7 m |
| --- | --- |
| ![Race](live-chromium-dean-FIM-race.jpg) | ![Relaxed](live-chromium-dean-FIM-glide.jpg) |

## At Dean’s Blue Hole

| Meet the team | Lift the goggles | Give the sign | Receive the answer |
| --- | --- | --- | --- |
| ![Two escorts](live-chromium-dean-130.3.jpg) | ![Goggles](live-chromium-dean-150.05.jpg) | ![The diver](live-chromium-dean-151.1.jpg) | ![The buddy](live-chromium-dean-151.72.jpg) |

## What changed

- [Return pace](return-pace.tsv) covers 1,113 paired runs. All pairs match frame for frame through contact. The relaxed return took longer on all 821 pairs at 30 m or deeper. The other 292 covered shorter lines where the comparison is disabled.
- [Preview sweep](previews.tsv) checks 5,058 targets. The old preview silently switched equipment if a dive ran out of reserve. On one line, adding 5 m removed 36 seconds. In the release, every increase in target takes longer for the same venue and discipline.
- [No fins before](cnf-before.tsv) and [after](cnf-after.tsv) compare button holds and paced strokes. The 110 m full-hold sweep went from 41 to zero white cards out of 630. The revised sweep returned 84 yellow and 546 red cards. All 36 paced cases finished white. This tests a specific shortcut and progression level.
- [Pool turns](turn-evidence.md) compare 48 cases with the first stroke held, released or tapped. [Pad contact](pad-contact.md) covers mouth and hand placement on intermediate and final walls.
- [Assisted returns](assisted.md) compare the team haul and lift bag. [Sled splits](splits.tsv) separate descent and post-touch time, including unsuccessful comparisons. [Earlier splits](splits-before-sled.tsv) preserve the earlier six before VWT changed.

## Where the model still misses

[All 66 times](times.tsv) and [the earlier run](times-before-sled.tsv) include all fixed inputs. Average absolute error is 5.49% on the original 16, 7.09% on six later comparisons, 10.09% on nine more and 12.53% on 27 sprint totals. These groups contain repeat swimmers and different conditions. The fixed race strategy is one strategy, including time at each wall.

On a separate [56.9 m FIM swim](https://www.freediving.life/blog/fim-comp-training/) the recorded return took 76 s. The race avatar took 63.47 s, relaxed 75.85 s. On the [55.6 m sensitivity check](https://www.freediving.life/blog/ctw-comp-training/) race pace was closer. The source disagrees about the discipline. Both observations were logged by the same swimmer.

The VWT descent improved at 125 and 126 m. The fixed 145 m result moved farther from the reported 188 s, from 198.4 to 216.57 s. [Before](vwt-fast-prev.tsv) and [after](vwt-fast-p2.tsv) show 108 variations including a 194.31 s run. That faster setup is outside the fixed comparison. [Before](vwt-career-prev.tsv) and [after](vwt-career-p2.tsv) cover the same 174 career cases.

[Open validation work](https://github.com/NikolayS/one-breath/issues/64) includes more athletes, bifins and better matching of equipment. These tests describe a game. They do not predict a diver’s capacity or provide training advice.
