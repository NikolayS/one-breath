# Low graphics budget for the two hand changes

The opening counts stayed the same. In eight 10 m dives, every measured interval stayed at or below 16.8 ms. A single animated suit cost up to 0.0083 ms more in the median. The largest increase in median time for the whole scene was 0.0042 ms.

[Measurements and revision IDs](low-measurements.json) compare R5 (`49bec2e`), the shading change alone (`bfba3c8`) and both hand changes (`12ddd5d`, labeled `r6` in the data). These builds isolate the two commits from other release work.

## First picture and real-time dives

Muted desktop Chromium on Apple M5, WebGL 2 over Metal, 390 × 844 viewport at DPR 2, Low canvas 335 × 725. Each launch used local files, a fresh profile and a new shader salt following `qa/first-picture.ts`. The first picture is the first animation callback after the loading screen disappears. Timing includes game startup from navigation. Network delays and physical phone performance remain untested.

At Dean’s Blue Hole, the median time to the first picture was 2,216 ms on R5 and 2,190 ms with both changes. Each build ran two CWT dives per camera, first person and side, in alternating order. At 1×, every countdown, entry, water crossing, descent and turn window had p99 at or below 10.4 ms. The worst interval was 16.7 ms on R5 and 10.4 ms with both changes. Windows overlap as in `qa/dive-intervals.ts`. This small sample cannot rule out the intermittent pauses reported earlier.

At Dahab’s Blue Hole, eight pairs gave medians of 3,386 ms on R5 and 3,400 ms with both changes. The median within-pair change was +37 ms, with six slower launches. The first revised launch took 4,431 ms. In the six extra pairs the revised maximum was 3,435 ms. The longest interval in the first three seconds after the picture appeared was 10.6 ms across all 16 visits.

The six extra pairs also logged the game’s shader status checks. Median time from requesting the suit link to first seeing it ready was 1,786 → 2,005 ms. Several programs link concurrently. Queuing, the game’s polling cadence and other builds affect that interval, so it cannot isolate compilation cost or explain the 4,431 ms launch. A small increase in total startup time remains plausible.

## Warm draws

Median milliseconds per draw of the full scene or the animated suit alone, including JavaScript and GPU work. Each run timed nine batches with one synchronous pixel read per batch, 12 scene draws or 24 suit draws. The table pools eight runs for R5 and both changes, six for shading alone. These timings measure throughput. The real-time callback intervals above include display pacing.

| View | Scene R5 | Shading | Both | Suit R5 | Shading | Both |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| OK sign close | 0.7250 | 0.7083 | 0.7250 | 0.3250 | 0.3292 | 0.3333 |
| OK sign distant | 0.5667 | 0.5708 | 0.5667 | 0.2125 | 0.2208 | 0.2208 |
| Mask removal | 0.6459 | 0.6583 | 0.6417 | 0.3292 | 0.3333 | 0.3333 |
| First-person tag | 0.4917 | 0.5000 | 0.4959 | 0.2292 | 0.2333 | 0.2333 |

The same replay and viewpoints framed the raised hand at about 150 drawing-buffer pixels close up and 15 pixels in the distant shot. Full scenes sampled the replay at 60 Hz. The single-suit test varied the animation clock around each pose, drawing just the athlete’s body mesh. The distant suit showed the most consistent small increase, visible already with shading alone. Its full-scene median was unchanged.

## Opening checks and WebGL traffic

- `bun qa/opening.ts <site> Low` returned identical counts on all three builds for sites 1, 2, 24, 31, 39, 4 and 0, plus site 0 with view 2. All six sites with fixed limits passed. The game module grew by 5,009 bytes, or 1,905 bytes with gzip. The opening asset counts exclude that module.
- The suit kept 12 of 16 available attributes, 1,354,944 attribute bytes, 162,864 index bytes and 27,144 triangles. The four full scenes kept their draw and triangle counts. The Low pixel samples in `qa/low-skin.ts` counted 23 → 21 calls on the back of the hand, 23 → 22 on the palm and 16 → 16 on the hood. That check counts only `floor`, `exp` and `sin`.
- Active program uniforms rose from 50 to 53. Counting matrix columns and one vector per other vertex uniform or array element gives an upper bound of 138 → 150 of the 1,024 vertex uniform vectors exposed here. This is a declaration count, independent of driver register packing.
- Separate WebGL probes counted new suit uploads of 160 bytes for ten fingertip pads and 28 bytes when the mask point and normal changed. Three body draws in each surface view sent 536 additional bytes in total. The single body in the tag view sent 160. The opening texture budget excludes uniform writes.
