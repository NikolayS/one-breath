# Southern California reef review

**La Jolla Cove and Casino Point · 26 December 2026 · game comparison**

[Overview](overview.jpg) · [Watch the eight-second comparison](California-reef.mp4) · [Cove](cove-High.jpg) · [Casino Point](casino-High.jpg) · [Phone](phone-High.jpg) · [Field and photo references](REFERENCES.md)

The left frame shows the shipped game at `a0d8c86`. The right frame uses the same game with the revised reef. The two views share the camera position, lens, dive time, world clock, lighting, graphics setting and target. The labels sit outside the game images. All images and motion come from the game itself.

## What changed

**La Jolla Cove.** At 14 m the old rock crowns repeated the same round profile over a wide black patch. Larger slabs now lie closer to a shared bedding direction. Smaller fragments can tip away. The background seabed remains visible between the ledges. The darker gaps now follow the rock footprint and the slope of the bed.

**Casino Point.** The 10 m view beside the sand channel had a row of nearly interchangeable round boulders. Tilted blocks and narrow, angular fragments now interrupt that row. The 15 m station still looks toward the glass-bottom boat remains. The 20 m station still opens onto deeper sand.

The small fans of red and brown algae attach inside individual rock faces. This keeps them rooted at steep edges. The underlying seabed and all other plant positions, including the giant kelp, were identical in direct geometry comparisons at both detail levels. Water colour, lighting code, rock textures and shaders are unchanged.

## Matched views

| View | High | Low |
| --- | --- | --- |
| Cove, 14 m | [Ledges and plate](cove-High.jpg) | [Ledges and plate](cove-Low.jpg) |
| Casino Point, 6–14 m | [Sand channel, den and slope](casino-High.jpg) | [Sand channel, den and slope](casino-Low.jpg) |
| Both sites, 12 m | [Forest and bed](at-12m-High.jpg) | [Forest and bed](at-12m-Low.jpg) |
| Moving descent | [Six moments](turning-High.jpg) | [Six moments](turning-Low.jpg) |
| Third-person orbit | [6, 12 and 14 m](orbit-High.jpg) | [6, 12 and 14 m](orbit-Low.jpg) |
| Portrait viewport | [Both sites](phone-High.jpg) | [Both sites](phone-Low.jpg) |

Also checked [dusk and torch views](night.jpg), [park fixtures](park.jpg), [La Jolla Shores](shores.jpg) and the [Shores phone views](phone-shores.jpg). All 12 paired Shores images matched byte for byte. Its water remains green over bare sand. The Cove bed is mostly lost in haze from 6 m. Differences are clearest nearer the bed.

The clip starts with the Cove at 12–14.5 m, then Casino Point at 8–10 m, first on High and then Low. The mask turns during the descent. Low's smaller drawing buffer is centred within the same output frame to avoid stretching. FFprobe found one H.264 video stream, 192 frames at 24 fps, with no audio stream.

## Checks

| Measurement | Shipped | Revision |
| --- | --- | --- |
| Cove, open bed points in deep shadow, High | 29 | 0 |
| Cove, open bed points in deep shadow, Low | 3 | 0 |
| Cove, median tilt of larger stones, High | 11.5° | 5.9° |
| Casino Point, median tilt of larger stones, High | 12.3° | 27.0° |
| Casino Point, 10th to 90th percentile of height scale divided by length scale, High | 0.37–0.67 | 0.30–0.83 |
| Rock instances, High / Low | 190 / 80 | 190 / 80 |
| Rock triangles before visibility culling, High / Low | 34,200 / 6,400 | 34,200 / 6,400 |

The [geometry log](geometry.json) uses the 15 m line at the Cove and the 10 m line at Casino Point for this table. Larger stones have a local X scale of at least 0.57 m. Tilt is the angle between the stone's up axis and vertical. The shadow regression counts bed vertices with exposure under 0.65 farther than 2.5 units from every stone centre in each stone's own coordinates. That gives two conservative radii of clearance. The old circular shadows did not account for steep slopes and narrow diameters. This check failed on the original geometry and passed on both revised tiers.

The [358 paired observations](samples.csv) include 192 moving frames, 96 frames around the diver at eight bearings, 20 portrait images and 50 landscape stills. Camera pose and field of view matched in every pair. The same shader program counts were observed in every pair. Draw counts stayed equal or fell. Visible triangle counts can vary with culling and the number of small algae fans. The largest observed increase was 216 triangles in one frame.

[Motion measurements](motion.txt) compare adjacent frames at 320 × 180 in luminance. There were no adjacent duplicate frames. The largest average per-pixel change in the revised motion sequences was 5.49 levels out of 255. This is a check for abrupt changes during these short sweeps. It cannot establish the absence of every visual artifact.

## One-time construction cost

The [local timing sample](construction.txt) measured 40 alternating pairs per site and graphics tier after five warmups. It timed the reef-building function in Bun, including attached seafloor animals and site fixtures, with the material factory stubbed. Median paired changes were +0.13 ms at the Cove and +0.64 ms at Casino Point on Low, and −2.52 ms and −1.13 ms respectively on High. Other jobs shared the machine, and the runs varied. Treat these numbers as a check on the scale of the change. They exclude browser startup, shader compilation and frame rendering.

## How to reproduce

Use the 15 m [Cove line](https://freediver.dev/#surface-30?code=CWT&target=15) and the 10 m [Casino Point line](https://freediver.dev/#surface-39?code=CWT&target=10). The links open the current public version. The revision here is local. Look down and to the right on the descent. For a sand-only control, compare [La Jolla Shores](https://freediver.dev/#surface-31?code=CWT&target=10).

For a controlled comparison, render the game's CWT replay using the recorded [camera settings](samples.csv) and the given world time. View 2 uses the first-person free camera, with absolute yaw and pitch in radians from the centre of the shore. View 0 uses the regular third-person orbit. The desktop viewport was 1280 × 720 for stills, 640 × 360 for motion and orbits. Portrait used 405 × 720. The drawing buffer can be smaller on Low. This was isolated, muted Chromium. Actual phones and live frame rates remain untested in this review.

The test run used `bun run typecheck` and the [listed QA scripts](checks.txt). The working branch starts at `cafc571`. The local change is `d5f4785`. The final build matched all 358 revised review frames byte for byte after a CPU optimization. For the visual comparison, the capture harness checked that the original reef section matched the shipped code and overlaid only the revised section on the shipped TypeScript sources. This keeps the current giant kelp, animals and diver in both images.

The rocks remain procedural approximations. The sites share a limited mesh budget, so individual edges can still look angular up close, especially on Low. The reference photos span different lighting and depths. Neither site is a surveyed reconstruction or an underwater navigation guide.
