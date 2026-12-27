# Above the Saddle · Dahab

[Swim out from the buoy](https://freediver.dev/#float-1) · [18.5-second comparison at 1×](approach.mp4) · [Per-frame measurements](frames.csv)

The left pane follows the old reef in a local build of 1ea9ebb. The right pane takes the same route with the new shelf and the same camera, lighting and swimmer. The camera turns away after 13 s. Both panes use the Low setting.

| 12 s into the swim | Earlier | Revised |
| --- | --- | --- |
| Low | ![Low, folded shapes and bare upper edge](before-Low.jpg) | ![Low, branched stands and a more broken skyline](after-Low.jpg) |
| High | ![High, bright uncovered saddle](before-High.jpg) | ![High, small colonies on the crest and cooler shoulders](after-High.jpg) |

## What to look for

The near edge of the shelf runs past the diver's hands. In the first version the larger clusters across the gap used the same flat geometry as distant branches. We now select the model using both the size of the colony and how close a swimmer can get. The automated Low check counted 32 overly simple stands around the swim area before the change and zero afterward. The cutouts used just 16 triangles.

The smallest colonies faded away ahead of the wall. They can now be seen farther across the shelf as the swimmer approaches it. They still grow from triangles on the reef. We counted 58 roots in the top 2.15 m on Low and 145 on High, up from 8 and 12. The upper limit is a visual check on this model. The real reef has no such specified boundary.

Compare the [snorkeling photographs](https://www.revivendoviagens.com/2015/11/revivendo-fotografias-blue-hole-dahab.html), [the shallow Blue Hole wall](https://www.snorkeling-report.com/spot/snorkeling-blue-hole-dahab/) and [regional Red Sea views](https://www.yogaapnea.com/post/el-mar-rojo-un-lugar-para-encontrar-paz-y-tranquilidad). We used the references for the change in colour and cover from the lip to the water beyond. The reef remains procedural. Small heads can still look angular and the crest is smoother than real coral.

| A second look | Low | High |
| --- | --- | --- |
| Turning back | [At 16.47 s](rotation-Low.jpg) | [At 16.47 s](rotation-High.jpg) |
| Low light | [Beside the reef](night-Low.jpg) | [Beside the reef](night-High.jpg) |
| Back at the float | [Daylight](buoy-Low.jpg) | [Daylight](buoy-High.jpg) |

## Rendering cost

In the local Chromium test the game rendered to a 768 × 432 buffer. These are renderer counts, independent of the time spent reading back and encoding images. The film plays at 30 fps. It is not a live frame-rate measurement.

| Low, 555 matched steps | Earlier | Revised |
| --- | ---: | ---: |
| Triangles at 12 s | 71,574 | 69,811 |
| Median triangles | 90,062 | 86,307 |
| Mean triangles | 105,502 | 101,704 |
| 90th percentile | 173,190 | 167,461 |
| Maximum triangles, at 16.47 s | 178,481 | 181,234 |
| Maximum draw calls | 102 | 101 |
| Programs | 35 | 35 |

The 12 s High frame went from 146,247 to 132,067 triangles, with one fewer draw call and 34 programs in both. At the surface before departure Low used 94,963 triangles and 43 calls in both builds. Peak geometry on Low still rose 1.5% during the turn.

The final three columns of [the measurements](frames.csv) and the preceding triangle column show the same new reef with all its instances left in the draw buffers. We checked that the optimization only skips unseen detail. Across 556 paired frames per quality setting, including the buoy view, the Low comparison differed on 104 pixels with a maximum channel difference of 6/255. The High comparison differed on one pixel by 1/255. These figures compare two render paths of the revised model, before compression.

## Repeat the checks

Use a face-down snorkel swim in daylight, with a side view. Start at the float, let the swimmer settle for 2.5 s, hold Swim for 13 s and start to turn at 10.33 s. At release the heading reaches 1.438 radians. Reverse the turn over five seconds to finish at −2.712 radians. The exact camera coordinates and headings on the measured Low route are in the CSV. Repeat the approach in low light, return to the float and check the same line before and after release.

```sh
bun qa/living-reef.ts 1 Low
bun qa/living-reef.ts 1 High
bun qa/first-visit.ts 1 High
bun qa/arch.ts
bun qa/reef-wall.ts
bun qa/visibility.ts
```
