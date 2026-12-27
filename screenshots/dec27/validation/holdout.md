# CWTB validation set

Keep this independent of tuning. Use a fixed input profile for every observation, report failures separately and retain slow or unusual successful dives. Times below are seconds. All athletes listed here completed their announced CWTB depths with accepted white cards. They used bifins. Precise fin stiffness, suits and weights are unavailable.

## Independent athletes with depth charts

AIDA Asian Freediving Cup, Panglao, Bohol, Philippines, 21 July 2026. These are the nine clearly identified successful individual graphs from the [women’s broadcast](https://www.youtube.com/watch?v=pGvcno844A8) after excluding an athlete whose other championship dive could overlap a parallel review. [Daily results](https://freediveranking.com/events/6976e6ab7a671899c66d7ee9/2026-07-21) verify discipline, achieved depths and outcomes. These are new athletes on another day from the same meet, camera system and venue as the day 9 set. Use them to test performance with different athletes. The separate Cyprus sample below tests another meet.

The athlete links point near the live turn, the graph links near the individual chart after the dive. Seek a few seconds either side if needed. Numbers in the last column are total video seconds.

| Athlete and dive | m | Down | Return | Total | Graph samples |
|---|---:|---:|---:|---:|---|
| [Kaiyue Zheng](https://www.youtube.com/watch?v=pGvcno844A8&t=18730s) | 50 | 56 | 48 | 104 | [18870–18890](https://www.youtube.com/watch?v=pGvcno844A8&t=18880s) |
| [Xihang Yang](https://www.youtube.com/watch?v=pGvcno844A8&t=18390s) | 55 | 75 | 67 | 142 | [18540–18560](https://www.youtube.com/watch?v=pGvcno844A8&t=18550s) |
| [Susan Melinda Gosal](https://www.youtube.com/watch?v=pGvcno844A8&t=15140s) | 66 | 69 | 61 | 130 | [15300–15320](https://www.youtube.com/watch?v=pGvcno844A8&t=15310s) |
| [Yifang Cheng](https://www.youtube.com/watch?v=pGvcno844A8&t=13290s) | 68 | 64 | 67 | 131 | [13470](https://www.youtube.com/watch?v=pGvcno844A8&t=13470s) |
| [Lee Hyeryeonra](https://www.youtube.com/watch?v=pGvcno844A8&t=13650s) | 70 | 72 | 63 | 135 | [13820–13840](https://www.youtube.com/watch?v=pGvcno844A8&t=13830s) |
| [Yan Yuzhu](https://www.youtube.com/watch?v=pGvcno844A8&t=8690s) | 77 | 88 | 92 | 180 | [8870–8880](https://www.youtube.com/watch?v=pGvcno844A8&t=8870s) |
| [Wenpei Hsu](https://www.youtube.com/watch?v=pGvcno844A8&t=8270s) | 78 | 83 | 75 | 158 | [8450–8470](https://www.youtube.com/watch?v=pGvcno844A8&t=8460s) |
| [Zhen Li](https://www.youtube.com/watch?v=pGvcno844A8&t=7830s) | 80 | 75 | 65 | 140 | [8000–8020](https://www.youtube.com/watch?v=pGvcno844A8&t=8010s) |
| [Tongtong Xu](https://www.youtube.com/watch?v=pGvcno844A8&t=4800s) | 95 | 106 | 86 | 192 | [5000–5020](https://www.youtube.com/watch?v=pGvcno844A8&t=5010s) |

The times run from chart zero to the deepest point and then through the rest of the turn to the last surface point. Return is rounded total minus rounded down. This is an approximation to plate contact. These times have chart and camera uncertainty, roughly ±3–4 s at the bottom and ±2 s at the end. Estimates from reading the traces should stay separate from official recorded elapsed times.

### Other points on the same dives

Every value is elapsed time since the start. The percentages are fractions of the full vertical span of the tracked dive, at the nearest pixel. Read left to right in chronological order. Use the achieved depth multiplied by the fraction for an approximate comparison. Allow about ±3 s and a few metres for camera movement and depth mismatch. Counts of independent dives stay the same when these checkpoints are used.

| Athlete | 25% down | 50% down | 75% down | 75% returning | 50% returning | 25% returning |
|---|---:|---:|---:|---:|---:|---:|
| Zheng | 12 | 24 | 36 | 69 | 81 | 92 |
| Yang | 16 | 28 | 51 | 89 | 107 | 125 |
| Gosal | 17 | 32 | 50 | 85 | 101 | 115 |
| Cheng | 19 | 32 | 46 | 79 | 96 | 113 |
| Lee | 19 | 34 | 52 | 90 | 106 | 121 |
| Yuzhu | 22 | 39 | 64 | 110 | 133 | 156 |
| Hsu | 20 | 38 | 59 | 102 | 119 | 139 |
| Li | 20 | 35 | 53 | 90 | 105 | 122 |
| Xu | 25 | 52 | 79 | 126 | 147 | 170 |

### Reproduction

I reviewed the public 320 × 180 px preview samples at 10 s intervals to find each graph. Its horizontal grid has 15 s intervals, supported by the live clocks and the matching end of each trace. A displayed chart is continuous, so the 10 s gap between the previews does not set the precision of measuring the graph. The graph has about 0.66–1.18 s per pixel. Measure x from the left of the tile. Map time as 15 × intervals × (x − first tick)/(last tick − first tick).

| Athlete | First and last tick x | Intervals | Bottom x | End x |
|---|---|---:|---:|---:|
| Zheng | 68.5–249 | 8 | 152.5 | 225 |
| Yang | 68.5–248.5 | 10 | 158 | 239 |
| Gosal | 68.5–248.5 | 10 | 151 | 225 |
| Cheng | 68.5–248.5 | 10 | 145 | 226 |
| Lee | 68.5–248.5 | 10 | 154.5 | 231 |
| Yuzhu | 68.5–248.5 | 13 | 150 | 235 |
| Hsu | 68.5–249 | 12 | 151.5 | 227 |
| Li | 68.5–248.5 | 11 | 150.5 | 221 |
| Xu | 70–248.5 | 14 | 160 | 233 |

I averaged grayscale values in repeated static charts and isolated the blue trace with brightness above 58/255. I ignored isolated specks of eight pixels or less disconnected from the line. This removes a speck under the bottom of Zheng’s trace that would otherwise add 4 seconds. Applying the same filter to the men’s nine graphs changes none of their values. Bottom x uses the center of the deepest visible row and end x the last near-surface position. The intermediate crossings use the blue line at y = 45.5 + fraction × (deepest y − 45.5), rounded to a whole pixel, checking against adjacent rows and avoiding dim secondary lines. For Hsu's halfway point on the way down I used x 106.5 where the main line stays continuous.

## Separate meet with live depth and time readings

[World Apnea 2026 men’s CWTB broadcast](https://www.youtube.com/watch?v=sxI73ZDULGE), Limassol, Cyprus on 3 October 2026. [Event results](https://freediveranking.com/events/699496a584bc2b354dd630ca/2026-10-03?day=2026-10-03) confirm successful dives. The [event report](https://www.molchanovs.com/blogs/latest/world-apnea-2026-depth-world-championships) specifically describes Omar Al Ghailani’s bifin-only stroke pattern. The live footage shows the other athletes’ paired fins. I selected the uninterrupted series of main-camera successful dives after Molchanov, plus Jan Knutzen’s later successful attempt for an extra bracket. No athletes duplicate the day 9 or day 8 chart sets.

The first four have a visible hand reach or turn near the plate in a 10 s preview, so the displayed clock there is useful to within roughly ±3 s. The final two have only a 10 s bracket. The total is the stopped elapsed timer near surfacing, excluding recovery and judging, with an estimated uncertainty of about ±1–2 s. I read the race clock in the picture. The pre-start graphics also show forecast times which I did not use. The athlete links point to the turn or the beginning of its bracket. The last column links to the final timer.

| Athlete | m | Down | Return | Total | Live evidence |
|---|---:|---:|---:|---:|---|
| [Omar Al Ghailani](https://www.youtube.com/watch?v=sxI73ZDULGE&t=4970s) | 108 | 113 | 107 | 220 | Turns at 1:53 with 108 m displayed. [Finish 3:40](https://www.youtube.com/watch?v=sxI73ZDULGE&t=5090s) |
| [Sven Narbonne](https://www.youtube.com/watch?v=sxI73ZDULGE&t=5380s) | 104 | 101 | 90 | 191 | Turns at 1:41 with 104 m displayed. [Finish 3:11](https://www.youtube.com/watch?v=sxI73ZDULGE&t=5480s) |
| [Peter Balck](https://www.youtube.com/watch?v=sxI73ZDULGE&t=6100s) | 100 | 105 | 94 | 199 | At the plate at 1:45, tracker 99 m. [Finish 3:19](https://www.youtube.com/watch?v=sxI73ZDULGE&t=6210s) |
| [Brad Stephens](https://www.youtube.com/watch?v=sxI73ZDULGE&t=6400s) | 101 | 97 | 97 | 194 | Plate visible under reaching hand, 1:37 at 101 m. [Finish 3:14](https://www.youtube.com/watch?v=sxI73ZDULGE&t=6510s) and [individual chart](https://www.youtube.com/watch?v=sxI73ZDULGE&t=6580s) |
| [Fynn Neb](https://www.youtube.com/watch?v=sxI73ZDULGE&t=5670s) | 101 | 98–108 | 86–96 | 194 | Down at 1:38 and 96 m, up at 1:48 and 97 m. [Finish 3:14](https://www.youtube.com/watch?v=sxI73ZDULGE&t=5780s) |
| [Jan Knutzen](https://www.youtube.com/watch?v=sxI73ZDULGE&t=8120s) | 95 | 84–94 | 81–91 | 175 | Down at 1:24 and 87 m, up at 1:34 and 92 m. [Finish 2:55](https://www.youtube.com/watch?v=sxI73ZDULGE&t=8220s) |

The checkpoints below are directly displayed depth samples alongside the race clock. Each pair means elapsed seconds / observed metres of depth. They do not use interpolation, and the depths do not refer to the swimmer’s exact hand position. Allow a few metres for tracking. The early part of Al Ghailani’s dive is obscured by the previous athlete's results.

| Athlete | Descending | Returning |
|---|---|---|
| Al Ghailani | 73/70, 83/79, 103/98 | 123/98, 143/76, 173/48, 193/28 |
| Narbonne | 21/19, 51/49, 71/71, 91/93 | 111/94, 121/81, 151/45, 171/23 |
| Balck | 25/21, 55/51, 75/69, 95/89 | 115/92, 125/79, 135/68, 155/45, 185/15 |
| Stephens | 27/26, 47/49, 77/80, 87/91 | 107/91, 127/67, 147/45, 177/14 |
| Neb | 28/24, 48/44, 78/75, 98/96 | 108/97, 128/74, 148/52, 178/20 |
| Knutzen | 24/22, 44/43, 64/64, 84/87 | 94/92, 104/78, 114/64, 134/41, 164/11 |
