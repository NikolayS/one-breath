# One Breath #5 · Letting go during a turn

Local comparison of `a0d8c86` and `2c5343a` on 26 December 2026.

At 12 m, the CWT and CWTB fingertips came through the rope as the shoulder passed the grip. The wrist now makes room for the index finger, rolls back and lifts as the elbow leads. The fingers start opening 51 ms earlier on a normal early turn. Free immersion keeps its later opening and uses a shorter arc past the ankle lanyard. The loaded grip, tag turn, older replay pace, kick timing and dive physics stay intact.

## Watch at 1×

- [Still](release.jpg) and [close view](release-1x.mp4) show the same 12 m early turn on both builds. CWT is above CWTB. A diagnostic camera follows the rope pivot from 58 cm away. Watch the fingertips around 1.32 s in the clip.
- [Full turns](turns-1x.mp4) show the revised early turn at 12 m and tag turn at 40 m from the game camera.
- [Early turn](phone-early-1x.mp4) and [tag turn](phone-tag-1x.mp4) show real-time local replay with controls, CWT left and CWTB right. Each phone viewport is 390 × 844. Both recordings use the game’s 1× setting and the original frame timestamps, aligned at the start of the turn. All source frames were less than 33 ms apart.

All views use the game at Dean’s Blue Hole with a 40 m target. The close and full views sample its replay at 60 and 30 fps respectively. The phone recordings use an isolated headless browser with sound disabled. All four MP4s are silent.

## Measurements

Across twelve paired finned early turns, sampled at 180 Hz from 1.18 to 2.16 s after the turn began, the worst values were as follows.

| Metric | Before | After |
| --- | ---: | ---: |
| Closest right-hand vertex to the line centre | 0.019 mm | 11.162 mm |
| Vertices more than 1 mm inside the rope in one frame | 270 | 0 |
| Frames with any such intersection, summed over the 12 turns | 476 | 0 |
| Peak wrist speed | 5.505 m/s | 4.710 m/s |
| Peak wrist acceleration | 52.154 m/s² | 38.416 m/s² |
| Peak palm rotation | 714.46°/s | 685.33°/s |

The [paired data](measurements.csv) include 12 more CNF and FIM turns. The [release sweep](release-sweep.csv) covers 152 turns from 3 to 39.1 m at 120 Hz, with basic and preview profiles in all four disciplines. From 1.30 to 2.18 s, the nearest sampled hand vertex stayed 10.735 mm or more from the line centre. The nominal rope radius is 10.5 mm. This checks vertices at sampled times. The smallest margin is 0.235 mm, so small surface intersections between samples or on the braided detail remain possible.

The [whole-turn measurements](turns.csv) at 90 Hz matched to three decimal places before and after. These cover CWT and CWTB at 6, 12, 24 and 39.1 m plus tags at 40 m, from 1.5 s before to 4 s after the start of rotation. Throughout the first 1.65 s of rotation, at least one ankle or the pelvis kept moving at 0.253 m/s or faster. The nearest blade cleared even the 12.1 mm tape radius by 127 mm. The plate readout briefly reaches zero vertical speed while the body continues to rotate.

[Checks](checks.txt) include 21 passing QA scripts, TypeScript, the diff check and a baseline failure of the new live-turn assertion at 0.20 mm. Across 308 sampled grip poses the largest palm displacement from the cable was 0.182 mm. The lanyard suite covered 16,246 frames.
