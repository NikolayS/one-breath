# First visits and the Red Sea

[Sharm](https://freediver.dev/#surface-24) now requests shaders while the CPU places fish and coral. It waits to request shaders for the rim, reflective surfaces and potential shared instances until their final form is known. The Saddle at Dahab uses the vertex attributes of the surrounding limestone.

## Cold shaders

Four pairs per site on an Apple M5 using Chromium 147 and ANGLE Metal. Order alternated between builds. Each visit used a new browser and new shader text. Game files came from loopback, so these times exclude a real network download. Auto quality, 1440 × 900 viewport at 2×, 1897 × 1185 drawing buffer. There were no retries in this run. Earlier development runs exceeded the system load threshold and are excluded.

| Playable frame | Baseline median | Candidate median | Paired results |
| --- | ---: | ---: | --- |
| Sharm | 4321 ms | 4110 ms | 4 of 4 sooner |
| Molokini | 3129 ms | 3110 ms | 1 of 4 sooner, ranges overlap |

[Measurements](cold-start.csv) include the longest browser tasks and gaps during the first 1.5 seconds of play. Bundle 9c23ce0ec0cc is ade656d. Bundle f6ad829319c0 is 3fc1d5d, before the final Es Vedrà badge and guide layout change. The gap between the fastest old and slowest new Sharm times was only 0.2 ms. Treat this as evidence for the tested desktop setup. Four pairs cannot establish a general speedup.

## Paired first-person frames

A separate 768 × 432 comparison isolates the Red Sea work in 0cfaf96 against ade656d. The capture uses the same scene time, site, quality, depth sample and camera on both sides. The table links a selection of the 28 pairs. All except one pair matched byte for byte. The 7 m High view at Dahab differed in six pixels by at most two levels per channel on a 255-point scale. A repeat of that scene also showed minor run-to-run variation.

| Scene | Released before | Early shader linking |
| --- | --- | --- |
| Sharm 11 m High | [Wall](base-24-High-2.png) | [Wall](test-24-High-2.png) |
| Sharm 16 m Low | [Coral](base-24-Low-3.png) | [Coral](test-24-Low-3.png) |
| Dahab 7 m High | [Saddle](base-1-High-2.png) | [Saddle](test-1-High-2.png) |
| Dahab 77 m Low | [Overhead](base-1-Low-5.png) | [Overhead](test-1-Low-5.png) |
| Shark Reef 11 m High | [Wall](base-45-High-2.png) | [Wall](test-45-High-2.png) |

The counting renderer now sees 66 builds instead of 68 at Dahab on High, and 36 instead of 37 on Low. These are layout checks. They do not measure frame rate.

## Entering the water

[Frame intervals and render cost](entry.csv) for one full entry per build and site, from the buoy to 8 m. Low at 390 × 844, 2×, with a 335 × 725 drawing buffer on the same Mac. The largest interval entering the water was 9.4 ms. The median underwater interval was 8.3 ms for all six runs. At Sharm, Molokini and Es Vedrà respectively, the new build's underwater 90th percentile render cost including GPU synchronization was 3.7, 4.7 and 3.9 ms. One Es Vedrà attempt timed out before immersion and was retried.

A separate High run exceeded the machine load threshold. It exposed delayed frames near 1.9 m on both versions. That result needs a quiet repeat. Phone-sized desktop tests do not measure phone hardware.
