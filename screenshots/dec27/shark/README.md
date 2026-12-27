# California leopard sharks · La Jolla Shores · 27 December 2026 UTC

Watch the [eight-second silent turn](turn.mp4) and compare [the overhead view](overhead.jpg) and [the two sharks seen from the dive line](line.jpg). The left side is d26157e and the right side is 6627f5c, including f4e49eb for the markings. Whole-frame images stack the original above the revision. [Try the photo swim](https://freediver.dev/#swim-31?subject=0). The deployed version may differ from these local renders.

## Appearance and movement

The [CDFW photograph of the pair in Matlahuayl](https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl) and [Brent Durand’s underwater view at the Shores](https://xray-mag.com/content/la-jolla-classic-southern-california-diving) show the tapered upper tail lobe, two dorsals, short snout and broad, triangular pectorals. The original profile already captures those features. The rest mesh is unchanged.

* The old saddles read as evenly spaced pale straps from above. The new ones vary in outline, lean and width, with a deeper brown across the spine. The larger shark retains the paler centers described by [Monterey Bay Aquarium](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/leopard-shark) for older individuals. Age is an artistic assumption. Neither the age nor the exact colors can be inferred from a photograph.
* Both coats retain ten distinct bars on the sampled ridge from −0.98 to 0.62 in model units. In the High detail chart, the spread of the eight middle widths increased from 7.6 to 9.4 mm for the larger animal and from 7.5 to 10.4 mm for the second coat. These are population standard deviations of rounded widths measured at the common 1.6 m model scale. The measurements describe the game pattern.
* During a climb the two pectorals now drop together. They flatten as the animal descends. The trailing edge bends further, with both edges meeting at the tip. In [Wilga and Lauder’s study](https://pubmed.ncbi.nlm.nih.gov/10887066/), [figure 11](https://cpb-us-e1.wpmucdn.com/sites.harvard.edu/dist/6/58/files/2022/03/Wilgalauder2000.pdf#page=15) illustrates slopes of about 23° down in steady swimming, 35° on rising and 5° on sinking. The game uses a smooth response to its existing route pitch, capped at roughly 15° of additional tip rotation. It models the direction of change, with no attempt to reproduce the experimental flow.

## Game views

In the La Jolla Shores photo swim track subject zero, start in daylight, advance at 30 steps/s and hold Swim for the first 450 ticks. For the zoomed views begin zooming at tick 116. Captures are from muted headless Chromium with adaptive resolution held fixed. Each crop retains native pixels. No camera path, encounter, light or water settings changed between the two runs.

* At 1× compare [High](coast-high.jpg) and [Low](coast-low.jpg) frames 900, 1140, 1380 and 1440. The movie pairs the middle 704 × 576 pixels of frames 1246 through 1485. [Low light](light.jpg) shows High at frames 1140 and 1380. [Portrait](portrait.jpg) uses a simulated 390 × 844 desktop viewport at frame 1380.
* At 2.25× compare [High](lens-high.jpg) and [Low](lens-low.jpg) frames 900, 1140 and 1440. The closest views show how the spots round the saddles. A long lens can crop the ends of the shark.
* The [line encounter](pair.jpg) shows a 10 m CWT replay, visit zero, side camera at 1× orbited 0.785 radians. The crops show frames 270 and 300, High followed by Low for each. From about 8.3 m away through the green water the animals stay faint.

## California sea lion and harbor seal

The [native 1× views](mammals.jpg) show the California sea lion bull at La Jolla Cove above the Pacific harbor seal at Children’s Pool · Offshore. The 10 m CWT side replays use visit 5, frames 420 and 435, at the Cove and visit 0, frames 450 and 480, at the Pool. At roughly 8–9 m range the heavy neck, elevated crown and broad forward paddles distinguish the bull. Compare [NOAA Fisheries](https://www.fisheries.noaa.gov/species/california-sea-lion), [The Marine Mammal Center’s description of the crest](https://www.marinemammalcenter.org/animal-care/learn-about-marine-mammals/pinnipeds/california-sea-lion) and [Durand’s Cove photos](https://xray-mag.com/content/la-jolla-classic-southern-california-diving). The seal has a rounder outline, short muzzle and speckled coat, consistent with [NOAA’s account](https://www.fisheries.noaa.gov/species/harbor-seal) and [Philip Colla’s La Jolla photographs](https://www.oceanlight.com/spotlight.php?img=00941). At this distance the ears and whiskers are difficult to judge. Both mammals are unchanged in the shark commits. The references are for study only.

In [the closer orbit](foreflipper.jpg), the light strip belongs to the seal’s folded paw. The [Aquarium of the Pacific photo](https://www.aquariumofpacific.org/reportcard/info/harbor_seal) shows light claws and a band at their base. The diagnostic color mask showed a continuous visible paw surface from wrist to toes, with the strongest highlights on the outer digits. The views shown here have regular game shading, High above Low, 10 m CWT, visit 0, frame 504, yaw 2.749 and pitch −0.6 radians, 1×.

## Checks and cost

TypeScript and leopard-shark, reef, la-jolla, lens-clearance, coast-visits, pinnipeds and seal-room passed. The revised tip test keeps the blade edges together while rising, level and descending. A first trial let an uphill fin approach to 4 mm from the sand at the 15 m station. The final motion eases back to its usual angle on steep banks. On the standard 150 s route sweeps the minimum clearances were 7.1 cm in the photo swim, 4.7 cm at the 10 m station and 3.8 cm at 15 m. A separate sweep of the outer pectorals at 30 Hz found minima of 4.6 and 3.5 cm at the two stations.

[GPU position checks](vertices.json) sampled every vertex in six poses per quality. The largest difference between the shader and the CPU clearance check was below 0.001 mm on the pectorals and 0.0064 mm overall. [Projected tip positions](fin-positions.csv) at whole-second samples shifted by up to 6.1 pixels at 1× and 13.7 pixels at 2.25×. All 358 paired observations including overlapping movie frames retained camera, pose inputs, draw calls, triangle counts and program counts. Each shark uses one draw with 2,156 triangles on Low or 6,776 on High. Encounter logic and timing are unchanged.

In a separate warm desktop test each pair alternated the order of the two versions in the same scene, with the same camera and animation inputs. Each sample averages 12 scene renders followed by one pixel readback. After six warm-up pairs per pose, all [420 measured pairs](timings.csv) are included. Units are milliseconds per render at 576p.

| Camera · frame | Quality | Before median | After median | Paired median change | Before p90 | After p90 |
|---|---|---:|---:|---:|---:|---:|
| 1× · 900 | High | 0.5083 | 0.5250 | +0.0083 | 0.5333 | 0.5500 |
| 1× · 1140 | High | 0.5417 | 0.5333 | -0.0083 | 0.5833 | 0.5750 |
| 1× · 1380 | High | 0.5167 | 0.5167 | -0.0125 | 0.5583 | 0.5333 |
| 2.25× · 900 | High | 0.5250 | 0.5083 | -0.0083 | 0.5500 | 0.5417 |
| 2.25× · 1140 | High | 0.5500 | 0.5458 | -0.0083 | 0.5833 | 0.5750 |
| 2.25× · 1380 | High | 0.5417 | 0.5333 | -0.0083 | 0.5750 | 0.5667 |
| Line · 300 | High | 0.5667 | 0.5667 | +0.0042 | 0.6250 | 0.6167 |
| 1× · 900 | Low | 0.4417 | 0.4458 | +0.0042 | 0.4750 | 0.4750 |
| 1× · 1140 | Low | 0.4750 | 0.4750 | -0.0083 | 0.5083 | 0.5083 |
| 1× · 1380 | Low | 0.4833 | 0.4750 | -0.0083 | 0.5167 | 0.5083 |
| 2.25× · 900 | Low | 0.4500 | 0.4750 | +0.0125 | 0.4917 | 0.4833 |
| 2.25× · 1140 | Low | 0.4917 | 0.4917 | -0.0083 | 0.5333 | 0.5333 |
| 2.25× · 1380 | Low | 0.4917 | 0.4833 | -0.0083 | 0.5167 | 0.5083 |
| Line · 300 | Low | 0.4333 | 0.4250 | -0.0042 | 0.4667 | 0.4750 |

The paired medians vary in both directions within 0.013 ms. [Generating an uncached coat in Bun](coat-ms.csv) separately took a median 12.39 → 12.56 ms on High and 9.16 → 9.45 ms on Low. The paired median increases were 0.285 ms and 0.231 ms over 30 pairs each. Coats are cached between dives. These measurements cover one desktop and exclude live frame pacing and physical phones.
