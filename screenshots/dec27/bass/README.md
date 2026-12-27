# Giant sea bass · Casino Point · December 27, 2026 UTC

Compare [normal zoom](bass-1x.jpg), [the 2.25× lens](bass-225x.jpg), [eye and jaw detail](eyes.jpg) and the [five-second silent yawn](bass-yawn.mp4). The left side is 288ce6c and the right is d26157e. In [the whole swim frame](full-turn.jpg) and [the whole line frame](full-line.jpg), the original is above. [Play the photo swim](https://freediver.dev/#swim-39?subject=0). The deployed revision can differ from these local frames.

## Findings

During a yawn, the cheek could hide almost all of one eye on Low. The eye meshes were both fitted to the same flank. On the opposite side, the triangles joined different corners of each patch of skin. The skull also widened while the eye stayed still. The revision mirrors those triangle diagonals and carries both eyes outward with the cheek.

At 15 s the [eye detail](eyes.jpg) shows Low, then High, followed by a Low three-quarter view. At that instant the visible central eye area grew from **25 to 242 pixels on Low** and **182 to 244 on High**. For this separate diagnostic pass we marked the pupil and iris within 68% of the eye radius, used the normal camera, geometry, animation and depth test, and counted pixels at least half covered. [All 74 paired observations](iris.csv) are at 2.25×, sampled every five frames. The pictures and video use regular game shading.

* [Philip Colla’s Catalina close-up](https://www.oceanlight.com/spotlight.php?img=39452) and [opposite angle](https://www.oceanlight.com/spotlight.php?img=34621) show how the upper jaw broadens to a plate below the eye. The lower lip is thick and rounded. The revision broadens the jaw, separates the lip from the lighter chin and keeps the throat from dropping with the whole jaw.
* Compare the spread of the pectoral fins in [California Diver](https://californiadiver.com/the-return-of-an-icon-diving-with-the-giant-seabass-off-catalina-island/) with [Colla’s kelp-forest view](https://www.oceanlight.com/spotlight.php?img=39448). The fins now spread further behind the gill covers, with light catching the rays. Close up, the fin edges can still look angular and the spots are more persistent than in the variable patterns described by [UCSB](https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp). Flash and water clarity vary among reference images. They were used only for visual study.

## Reproduction

Muted headless Chromium rendered the game canvas with fixed resolution and no overlay. Each crop retains native pixels. High was 1024 × 576 and Low 1025 × 576. The [390 × 844 portrait view](tall.jpg) is a desktop simulation.

* In the photo swim, track the bass, advance at 30 steps/s and swim for 450 ticks. Rows one to three are frames 360, 450 and 720. Row four is frame 1380 after swimming for 160 ticks on a fresh run. Camera range is 2.26–2.58 m. For lens shots start zooming at tick 116. The movie pairs the middle 768 × 432 pixels of Low frames 376–525 at 30 fps. [Low light](low-light.jpg) shows High frames 360 and 450.
* [The line encounter](encounter.jpg) uses a 15 m CWT replay at Casino Point, visit index 15, daylight, side camera. Rows show frames 480 and 690, High then Low for each. At 9.45–9.90 m the bass stays hazy. The existing 40-dive check still saw it on seven dives. Encounter logic, route, swim cadence and rarity are unchanged.

## Checks and cost

The new eye visibility test fails on the old build. TypeScript, catalina-life, lens-clearance, reef and coast-visits passed. Across 235 paired game samples including the movie and overlapping stills, the camera, subject positions, draw counts, triangles and shader program counts matched. The bass still takes one draw with 738 triangles on Low or 1,380 on High.

In a separate warm desktop test we swapped meshes and shaders in the same scene, holding uniforms and camera fixed. Each measurement averaged 12 scene renders followed by a one-pixel readback. After six warm-up pairs per pose, 30 pairs alternated which version went first. [All 360 pairs](timings.csv) are in milliseconds per render.

| Camera and frame | Quality | Before median | After median | Paired median change | Before p90 | After p90 |
|---|---|---:|---:|---:|---:|---:|
| 1× · 360 | High | 0.475 | 0.467 | −0.008 | 0.517 | 0.492 |
| 1× · 450 | High | 0.496 | 0.492 | −0.008 | 0.550 | 0.542 |
| 2.25× · 360 | High | 0.525 | 0.525 | −0.008 | 0.567 | 0.558 |
| 2.25× · 450 | High | 0.508 | 0.508 | 0.000 | 0.558 | 0.542 |
| 2.25× · 1380 | High | 0.754 | 0.767 | +0.008 | 0.767 | 0.775 |
| Line · 510 | High | 0.842 | 0.850 | 0.000 | 0.883 | 0.883 |
| 1× · 360 | Low | 0.438 | 0.433 | −0.008 | 0.450 | 0.442 |
| 1× · 450 | Low | 0.442 | 0.450 | 0.000 | 0.450 | 0.458 |
| 2.25× · 360 | Low | 0.517 | 0.517 | 0.000 | 0.533 | 0.533 |
| 2.25× · 450 | Low | 0.483 | 0.483 | 0.000 | 0.492 | 0.508 |
| 2.25× · 1380 | Low | 0.675 | 0.675 | +0.004 | 0.750 | 0.717 |
| Line · 510 | Low | 0.625 | 0.625 | 0.000 | 0.825 | 0.650 |

These small differences have mixed signs. The run measures warm rendering at 576p on one desktop. Live frame pacing and physical phone performance remain untested.
