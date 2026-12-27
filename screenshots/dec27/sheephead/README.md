# California reef fish · December 27, 2026 UTC

Compare the male California sheephead in [the whole frame](full-1x.jpg) (before above, after below), [at 1×](sheephead-1x.jpg), [at 2.25×](sheephead-225x.jpg) and [through a four-second turn](sheephead-turn.mp4). In pairs, 8f391b8 is on the left and the revision is on the right. The game locations are [Casino Point, sheephead](https://freediver.dev/#swim-39?subject=1) and [giant sea bass](https://freediver.dev/#swim-39?subject=0). The deployed version can differ from these captures.

## Observations

* The starting profile was close. The flat brow and short chin were clearest from in front. In [Monterey Bay Aquarium’s side view](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead) the brow rises above the shoulder and the white jaw wraps under a dark lip. In [Richard Barnden’s three-quarter portrait](https://www.richardbarnden.com/portfolio-1) the lower canines show outside the upper pair and the eye has a small red rim. The revision rounds the forehead, fills out the cheeks and jaw, and moves the canine tips clear of the lips.
* At normal zoom, the midbody band is the strongest recognition cue. Compare the salmon band in [California Sea Grant](https://caseagrant.ucsd.edu/seafood-profiles/california-sheephead) with a male in kelp off [Anacapa Island](https://wildlife.ca.gov/Conservation/Marine/MPAs/Anacapa-Island). The revision retains more red near the surface, rolls off bright highlights to keep detail in the scales and still loses warmth at depth. The photographs differ in water, exposure and artificial lighting. They guided shape and relative colour only.
* [Giant sea bass](giant-sea-bass.jpg) already shows the deep body, broad mouth, two heights of the dorsal fin and irregular spots seen in [Philip Colla’s Catalina photos](https://www.oceanlight.com/log/giant-black-sea-bass-stereolepis-gigas-in-the-california-kelp-forest.html) and [Smithsonian’s species account](https://biogeodb.stri.si.edu/sftep/en/thefishes/species/1098). It glides slowly, with a measured tail stroke. [UCSB](https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp) describes variable spot contrast. The game fish is fairly dark and its jaw is angular up close. All 20 paired bass views were pixel-identical.
* Limits remain. The small eyes and teeth are easiest to see with the lens. Pectoral strokes persist through the turn, but the fin rays are very regular. A distant sheephead can be hard to distinguish from the kelp in green water. A second reviewer checked the full turn and profile boards.

## How to compare

All pictures are original game frames from a muted headless Chromium run. The crops retain native pixels. No reference photos were used as textures or composited into the game. In the photo swim the real swimmer and camera advance at 30 steps/s with Track on, adaptive resolution held fixed and no overlay. High uses 1024 × 576, Low 1025 × 576 and the [tall viewport](tall-1x.jpg) 390 × 844. The last is a desktop viewport simulation.

* Hold Swim for 160 ticks and release. The first three rows are frames 1140, 1180 and 1200, at 1.74–1.79 m from the fish. The opposite profile is frame 990 after 450 ticks of Swim. In lens views start zooming at frame 116. The silent video shows the same fixed 600 × 400 centre crop from each 2.25× frame, 1111–1230 at 30 fps.
* [Low and lamp](low-and-lamp.jpg) shows Low in daylight at 1180 and 1200 and High in Low light at 1180. [Patrol](patrol.jpg) shows the ordinary side camera on the 10 m Casino Point and 15 m La Jolla Cove CWT demos at 15.33 s and 14 s respectively. For each site, High is first and Low second.
* The bass views use 2.25×, frame 720 after 450 ticks and frame 1380 after 160 ticks. The unchanged fish is shown once per angle.

## Checks and cost

Both profile and tooth-visibility regressions fail at 8f391b8 in isolation. The candidate passed TypeScript, reef, catalina-life, coast-visits, lens-clearance and la-jolla. All 250 matched frame pairs had the same camera, subject position, draw count, triangle count and number of shader programs. This includes 120 movie pairs and overlapping still samples. The sheephead still takes one draw with 2,864 triangles on High or 1,420 on Low in photo swims. The three line fish share one draw and use 664 or 404 triangles each.

A separate desktop test alternated old and revised meshes and shaders in the same scene with shared uniforms, camera and simulation time. Each observation averaged 12 warm game renders with a one-pixel readback at the end. After six warm-up pairs, 30 measured pairs per pose alternated which build went first. The [360 raw pairs](timings.csv) include every sample. Times below are ms per render, rounded. The paired median is calculated from each pair's difference.

| Camera and frame | Quality | Before median | After median | Paired median | Before p90 | After p90 |
|---|---|---:|---:|---:|---:|---:|
| 1× · 1180 | High | 0.854 | 0.867 | +0.004 | 0.892 | 0.917 |
| 1× · 1200 | High | 0.783 | 0.788 | 0.000 | 0.817 | 0.833 |
| 2.25× · 1180 | High | 0.788 | 0.788 | −0.004 | 0.825 | 0.833 |
| 2.25× · 1200 | High | 0.750 | 0.746 | −0.004 | 0.808 | 0.800 |
| Casino Point line · 420 | High | 0.858 | 0.858 | +0.004 | 0.892 | 0.908 |
| Cove line · 420 | High | 0.958 | 0.933 | −0.013 | 1.000 | 0.975 |
| 1× · 1180 | Low | 0.592 | 0.608 | +0.013 | 0.642 | 0.658 |
| 1× · 1200 | Low | 0.592 | 0.604 | −0.004 | 0.650 | 0.658 |
| 2.25× · 1180 | Low | 0.613 | 0.608 | 0.000 | 0.650 | 0.650 |
| 2.25× · 1200 | Low | 0.608 | 0.592 | −0.013 | 0.692 | 0.658 |
| Casino Point line · 420 | Low | 0.550 | 0.550 | 0.000 | 0.567 | 0.575 |
| Cove line · 420 | Low | 0.517 | 0.517 | 0.000 | 0.558 | 0.558 |

The median differences were small and mixed in sign. This covers warm rendering on one desktop at 576p. It does not establish frame pacing in live play, first-load cost or performance on a phone.
