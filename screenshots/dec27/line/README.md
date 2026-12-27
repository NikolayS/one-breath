# Dahab · looking back at the dive line

[Watch the turn at 1×](turn.mp4) · [Widest gap](frame-529.png) · [Portrait](portrait.png) · [First person](eyes.png) · [Low light](night.png)

The earlier game (640db5d) is on the left, the revised game on the right. Both follow the same swimmer. Watch the pale line from the main float to the plate. The thinner line on the right belongs to a separate team and still flickers.

![17.50 s, Low. The long gaps close on the right.](frame-525.png)

At 17.50 s the main rope spans about 0.36–0.41 pixels. The original single sample missed the rope completely on 100 of 139 rows, including 58 consecutive rows. The revised frame shows it on all 139. The submerged pass now reuses the lanyard's fractional pixel coverage for the distant line. We keep the 21 mm tube and its original depth so the coloured tape stays in front.

## Check the pixels

Start at the Dahab float, 10 m CWTB, side view, face down. Let the swimmer settle 2.5 s, swim 13 s, release and rotate back 4.15 radians over 5 s. The silent comparison covers frames 490–554 at 30 fps, with a 768 × 432 render in each pane. [Earlier in the turn](frame-494.png) · [End of the turn](frame-554.png)

In each game we drew the same instant again with only the tube hidden. We compared uncompressed RGB in seven columns around each projected centre, 1.45–9.36 m down the line. A zero row means hiding the tube changed no samples there. We left tape, labels, occlusions and water in place. The [measurements](rows.csv) also include rows where the largest change was below 5/255.

| View | Frames with rows | Rows | Zero before | Zero after |
| --- | ---: | ---: | ---: | ---: |
| Low | 65 | 9,506 | 4,980 | 8 |
| Portrait, 335 × 725 | 6 | 1,134 | 427 | 4 |
| First person | 11 | 702 | 275 | 0 |
| Low light | 12 | 1,766 | 890 | 0 |
| High | 12 | 1,766 | 57 | 57 |

The longest consecutive run in Low fell from 79 rows to one. All eight remaining zero rows align with [metre marks](markers.csv). Spot checks used twelve turn frames per additional view, counting only visible projected rows. High and split-waterline shots retain their original passes.

## Controls and cost

The [1.5 m crop](grip.png) shows the original solid tube. The [4.69 m crop](marks.png) shows the filtered line with the orange band still visible. In a 20 m free immersion replay, 19 of 20 matched side and first-person frames were pixel-identical. One differed by at most 1/255. [Grip](palm.png) · [Plate](plate.png) · [Side](side.png)

At La Jolla Shores the tube still faded into the water. A static horizontal view at 12 m differed by at most 1/255 with the rope removed, and at 15 m by zero.

Draw calls, triangle counts and programs matched throughout the Low turn, peaking at 101, 181,234 and 35. In three muted headless Chromium runs on Apple M5 hardware, we alternated the two material paths in batches of 12 submerged renders, reading a pixel at each batch end. Across [180 warm pairs](times.csv) at frames 494, 525 and 554, median time per render was 0.633 ms solid and 0.625 ms filtered. Median paired change was 0.000 ms, with a 90th percentile of +0.017 ms. The file also includes 60 near-camera controls. These timings cover fixed views on one machine. Mobile performance remains unmeasured.

```sh
bun run typecheck
bun qa/visibility.ts
bun qa/dive-line.ts
bun qa/lanyard.ts
bun qa/first-visit.ts 1 Low
bun qa/first-visit.ts 1 High
```
