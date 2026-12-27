# One seawall at Children’s Pool

[Issue 30](https://github.com/NikolayS/one-breath/issues/30) · 27 December 2026 UTC · 86f4c16 to 5591603

From a sideways swim 15 m across and 22 m shoreward of the float, four bright end faces appeared in a row. The rail and spray repeated with them. The wall now has one end throughout the approach, including at the edge of the swim area.

[High full frame](original-high.jpg) and [Low full frame](original-low.jpg) show that view at 1×. The original is above, the revision below. The [High portrait](portrait-high.jpg) and [Low portrait](portrait-low.jpg) put the original on the left and the revision on the right. Those point at the end of the wall from the same position.

## Why it happened

The foreground painting had been sampled at four distances. Each farther mask also included the nearest concrete. Moving sideways exposed the drawings behind the first wall. The revision intersects one angled plane through the beach, tower and wall. It keeps the original 248 m scale through the beach and about 218 m at the rounded tip. Those distances are part of the game’s projection. The hills and town still move separately. The old masks control surf, haze and lights. Against the blue sky, thin rails keep the fraction of light they block.

[San Diego’s photograph from the beach](https://www.sandiego.gov/sites/default/files/legacy/lifeguards/graphics/chldpht1.jpg) and [Philip Colla’s aerial](https://www.oceanlight.com/spotlight.php?img=38037) show one continuous wall. The [city’s 2023 historic district report](https://www.sandiego.gov/sites/default/files/item_3_-_la_jolla_park_coastal_historical_district_nomination-full_report_with_sr.pdf#page=28) describes the curve and the change of height. Only the game’s existing artwork appears in the captures. The curve is painted on the angled surface. This limits how much the wall can turn at very oblique views. The rail can be thinner than one pixel. The painted lookout is rounder than in the [city’s tower photo](https://www.sandiego.gov/sites/default/files/childrenstower.jpg?itok=Ig7zNMf2).

## Matched views

These are muted local Chromium captures with a fresh CWT profile at the 10 m line. The game clock reads 12 s in the stills. The camera is in first person in free swim or in the orbit view at the float. Daylight and 1× zoom apply except where stated. The 1,280 × 720 desktop viewport rendered at 1,280 × 720 on High and 1,100 × 619 on Low. The portrait viewport was 390 × 844. Adaptive changes were disabled. No device testing is implied.

| View | High | Low | Reading order |
| --- | --- | --- | --- |
| At the float | [High](float-high.jpg) | [Low](float-low.jpg) | Original above revision |
| Lateral swim | [High](sides-high.jpg) | [Low](sides-low.jpg) | Pairs at −15, 0 and +15 m across, 22 m shoreward |
| Looking toward the tip | [High](near-high.jpg) | [Low](near-low.jpg) | Same positions followed by a straight 32 m approach |
| Dusk and Low light | [High](evening-high.jpg) | [Low](evening-low.jpg) | Pairs from (+15, −22) m |
| Water and sky | [High](water-high.jpg) | [Low](water-low.jpg) | Original above revision |
| Boundary details | [High](boundary-compare-high.jpg) | [Low](boundary-compare-low.jpg) | Original left, revision right at 0°, 20°, 30°, 50°, 80°, 120°, 200° and 210° around the float |
| Entire boundary | [High](boundary-high.jpg) | [Low](boundary-low.jpg) | Revision in rows of three, left to right in 10° steps from shoreward |

The [High sweep](turn-high.mp4) and [Low sweep](turn-low.mp4) pair the same native strips above and below. Each silent clip has 145 frames at 24 fps. It samples a synthetic lateral path from (−15, −22) m to (+15, −22) m with a fixed heading of π + 0.065 radians. The scene clock advances from 12 to 24 s, shown at double speed. This isolates the change in perspective, without turns or input delays.

The [reflection texture](sky.png) shows the central 90° of the shore at four times native size on the left for High and eight times on the right for Low. The three pairs show −15, 0 and +15 m across. The bottom pair formerly had repeated dark and bright columns. The game still uses a 512 × 128 sky on High and 256 × 64 on Low. The additional live object reflection pass runs only on High.

## Verification

Run `bun run typecheck` and `bun test ./qa/game.test.ts -t '^(cove-lookout|la-jolla|casa-wall|shores-bed|casino-point|weather|water-light|water-seam)$'` with a muted browser available. The type check passed. The focused run of la-jolla, cove-lookout, casa-wall, shores-bed, casino-point, weather, water-light and water-seam passed all eight checks.

1. Run `bun qa/casa-wall.ts` with a muted Chromium. The test aims at the end of the wall using its earlier direction and range. At 2.5× zoom it scans the sunlit concrete between the railing and spray. The [ten readings per build](wall-check.txt) show four ends at (+15, −22) and (+14, −28) m on both tiers before, one throughout afterward. The original was measured with assertions suppressed to collect every result.
2. In a separate 1× [motion check](motion.csv), a warm band split into two or more in 30 of 145 frames per tier, including four in 24 frames. The revision had one in all 290 frames. Its center moved steadily left with no reversal. The biggest step was 5.43 px on High and 5.03 px on Low.
3. The [perimeter check](perimeter.csv) sampled 36 angles per tier just inside the free-swim limit. I visually checked all 72 revised crops for one end. The color scan also marked a warm patch on the farther coast and a passing safety swimmer on Low at 140° and 210°. These are included in the table. A color band alone is not sufficient evidence of a second wall.
4. All 486 before/after observations, including the repeated reflection checks, matched in camera pose, lens, draw calls, programs and triangle count. At orbit offsets 0, −0.56, +0.56, −1.07 and +1.07 rad per tier at the Cove, Shores and Casino Point, the largest mean absolute RGB difference was below 0.0012 levels out of 255 in [WebGL readback](channels.csv). Single-channel peaks reached six levels. [JPEG differences](adjacent.csv) include compression. No new geometry, texture or external imagery is required.

## Render cost

The median difference per pair at Children’s Pool ranged from −0.020 to +0.010 ms. The three other sites varied from −0.010 to +0.020 ms. At the original trouble spot (+15, −22) m, the two medians were both 0.77 ms on High and both 0.51 ms on Low in daylight. The p90 rose from 0.80 to 0.95 on High and from 0.55 to 0.63 on Low. Three of the 24 High batches took 0.95 to 1.05 ms in the revision. This short run leaves the tail cost uncertain.

[All 480 pairs](timings.csv) were recorded in a muted desktop Chromium session with ANGLE Metal, one browser and one fixed scene per pose. The system’s one-minute load average was 3.94 at the start and 4.08 at the end. The two shaders alternated in the same camera, world state and light. After five warm-up pairs there were 24 measured pairs per row. Order alternated each time. Each sample times ten renders and a one-pixel WebGL readback divided by ten. The table uses milliseconds per render, after minus before for paired changes and nearest rank for p90. The ↻ rows force a sky texture refresh every render. All other rows use the ordinary warm cache. Timings exclude startup, interactive input and device measurements.

| Scene | Quality | Pose | Light | Before median | After median | Paired median change | Before p90 | After p90 |
|---|---|---:|---|---:|---:|---:|---:|---:|
| Children’s Pool | High | Float | Daylight | 1.080 | 1.080 | +0.010 | 1.100 | 1.130 |
| Children’s Pool | High | 15, -22 | Daylight | 0.770 | 0.770 | +0.005 | 0.800 | 0.950 |
| Children’s Pool | High | -15, -22 | Daylight | 0.830 | 0.840 | +0.010 | 0.850 | 0.850 |
| Children’s Pool | High | 0, -32 | Daylight | 0.760 | 0.760 | +0.000 | 0.770 | 0.770 |
| Children’s Pool | High | 15, -22 | Dusk | 0.920 | 0.900 | -0.020 | 0.960 | 0.910 |
| Children’s Pool | High | 15, -22 | Low light | 0.970 | 0.960 | -0.010 | 0.980 | 0.970 |
| Children’s Pool | High | 15, -22 ↻ | Daylight | 0.790 | 0.790 | +0.000 | 0.800 | 0.810 |
| Children’s Pool | Low | Float | Daylight | 0.740 | 0.735 | +0.005 | 0.750 | 0.780 |
| Children’s Pool | Low | 15, -22 | Daylight | 0.510 | 0.510 | +0.000 | 0.550 | 0.630 |
| Children’s Pool | Low | -15, -22 | Daylight | 0.510 | 0.500 | -0.010 | 0.540 | 0.510 |
| Children’s Pool | Low | 0, -32 | Daylight | 0.510 | 0.500 | -0.010 | 0.560 | 0.530 |
| Children’s Pool | Low | 15, -22 | Dusk | 0.610 | 0.590 | -0.020 | 0.620 | 0.600 |
| Children’s Pool | Low | 15, -22 | Low light | 0.670 | 0.660 | -0.010 | 0.680 | 0.700 |
| Children’s Pool | Low | 15, -22 ↻ | Daylight | 0.520 | 0.510 | +0.000 | 0.550 | 0.620 |
| Cove | High | Float | Daylight | 1.160 | 1.170 | +0.020 | 1.210 | 1.230 |
| Cove | Low | Float | Daylight | 0.810 | 0.800 | +0.005 | 0.840 | 0.850 |
| Shores | High | Float | Daylight | 1.270 | 1.280 | +0.005 | 1.280 | 1.300 |
| Shores | Low | Float | Daylight | 0.845 | 0.860 | +0.010 | 0.880 | 0.920 |
| Casino Point | High | Float | Daylight | 1.030 | 1.030 | +0.000 | 1.050 | 1.100 |
| Casino Point | Low | Float | Daylight | 0.695 | 0.690 | -0.010 | 0.760 | 0.750 |
