# Reading the coast at water level · 27 December 2026 UTC

At 1× without titles the Cove has its cave mouths, paired stairs and lookout. Casino Point has the round ballroom and lantern. The offshore view at Children’s Pool has the curved dark wall, pale tower and narrow pocket of beach. At La Jolla Shores the 10 m view cut off the seaward end of Scripps Pier. A safety swimmer hid part of the span that remained.

[Four surface views on High](surface-high.jpg) and [Low](surface-low.jpg) show the Cove and the Shores in the first row, Casino Point and Children’s Pool in the second. These are resized previews. The [full ready view](ready.jpg) and all stacked comparisons below keep native pixels. The stacked comparisons show b3d0ba4 above and 86f4c16 below.

The same four sites appear in [light changes on High](four-sun-high.jpg) and [Low](four-sun-low.jpg), and [sideways swimming on High](four-swim-high.jpg) and [Low](four-swim-low.jpg). Each site has three rows, ordered Daylight, Dusk and Low light or −15, 0 and +15 m across. The swim stays 22 m shoreward of the float. The headings in radians are 3.378 at the Cove and Children’s Pool, 4.16 at the Shores and 3.269 at Casino Point. These boards are resized previews.

The [Cove’s south-facing aerial](https://lajollaparksbeaches.org/wp-content/uploads/2024/05/La-Jolla-Park-Coastal-Historic-District-Natl-Register-Form.pdf#page=117) places the tower just inside the left stairway. At Avalon, the circular upper floor of the [Catalina Casino](https://www.lovecatalina.com/things-to-do/historic-landmarks/catalina-island-casino/) is the most distinctive feature. At Children’s Pool the [city’s dimensions](https://www.sandiego.gov/sites/default/files/item_3_-_la_jolla_park_coastal_historical_district_nomination-full_report_with_sr.pdf#page=28) and [aerial view](https://www.oceanlight.com/spotlight.php?img=38037) show a substantial curved breakwater. The Avalon stairs move ahead of the ballroom as the swimmer moves across. The right edge catches the last warm light. At Children’s Pool the end of the seawall repeats four times from the +15 m swim position, visible in the last row at lower right. This existing fault needs a separate correction. The other three sites’ ground and artwork were left alone in this change.

## Scripps Pier

* [Ready framing on High](stations-high.jpg) and [Low](stations-low.jpg) show the 10 m views first, then 65 m. The desktop camera uses a 36° vertical field. The old test assumed the 39° portrait field on desktop too. At the 10 m line the pier tip was 30.34° left of center, just outside the 16:9 lens. The new bearing places it 28.82° left, with the Kellogg Park tower still visible on the right. The camera uses the existing pier endpoints and the actual aspect ratio. The lens and dive position are unchanged.
* On [4:3](fits-960.jpg) and [16:10](fits-1152.jpg), the rows show the old and new 10 m starting view, a pan of −0.35 radians toward the park, then the new 65 m starting view. At the 10 m station these narrower views cannot hold both landmarks at once. The [390 × 844 portrait view](portrait.jpg) keeps its bearing, old left and new right.
* [Matched headings on High](geometry-high.jpg) and [Low](geometry-low.jpg) isolate the pier itself at 10 m and 65 m. [The silent pan](pier-turn.mp4) pairs two synchronized 1,280 × 300 pixel strips of 10 m gameplay for 120 frames at 24 fps. The orbit follows a cosine ease between 0.707 and 1.187 radians, with the game clock moving from 12 s to just under 17 s. The original appears above. No title or guide overlay is present.
* See the [lateral swim](parallax.jpg) at 1× from (−15, −22), (0, −22) and (15, −22) in the game’s surface swim coordinates. The nearer palms and tower pass faster than the distant pier. The [lighting check on High](light-high.jpg) and [Low](light-low.jpg) compare Daylight, Dusk and Low light at the 10 m line.

[UC San Diego’s measurements](https://oceaninformatics.ucsd.edu/datazoo/catalogs/ccelter/datasets/15) put the deck at 22.5 ft wide and 46 ft at its head. The pump house wall is 88 ft back from the tip. The old model used one deck width and placed the lab just 2 m from the end. The revision separates the lab from a low equipment shelter, widens the working platform and gives it additional rows of piles. A strip narrower than a pixel now contributes its fractional coverage. The 1,084 ft length and [NOAA-derived bearings](https://tidesandcurrents.noaa.gov/benchmarks/9410230.html) are unchanged. UC San Diego lists the deck elevation as 33.5 ft above mean lower low water. The model uses 10.21 m above the nominal waterline, without a tide adjustment.

The [Scripps Institution pier page](https://scripps.ucsd.edu/about/scripps-pier), [Philip Colla’s aerial view](https://www.oceanlight.com/spotlight.php?img=30739) and [side view](https://www.oceanlight.com/spotlight.php?img=36558) informed the support caps, booms, instruments and open working space. The reference images were used for study only. The working platform length, instrument positions and small structures are approximations. At 1.2 km the deck is only a few pixels tall and individual masts can be subpixel. Moving swimmers still hide portions of the span. Houses on the distant slope can look soft near the panorama join.

## Checks and cost

The type check, la-jolla, water-light, casino-point and cove-lookout checks all passed. The revised bearing test covers every target from 10 through 65 m in portrait and five landscape aspect ratios. [Projected endpoints](projections.csv) use the captured camera matrix and the game’s offset and deck height. At 10 m the center of the seaward edge on High moved from −13.6 to +25.5 pixels at 16:9, from −77.6 to +23.3 at 16:10, and from −173.6 to +22.2 at 4:3. At 65 m the 16:9 position moved from 41.3 to 25.4. The 10 m portrait position stayed at 20.2.

All 176 matched perspectives retained the same projection, program count, draw calls and triangles. These include 120 moving frames, 24 locked headings at the four stations, 20 portrait frames and 12 first-person views. No new mesh or texture is needed. When comparing changed starting poses directly, the narrower 10 m frames at 4:3 and 16:10 now include one extra draw with 512 triangles. Default 16:9 and portrait counts stayed the same. Across five orbit angles per quality at the other three sites, mean absolute channel differences in JPEG captures were below 0.0005 on a 0–255 scale.

The median difference in render time per pair ranged from −0.010 through +0.005 ms at the Shores. The other three sites ranged from −0.010 through +0.020 ms. These figures show no consistent added cost in this test.

The test used the game’s ready scene, a fresh CWT profile, 1× zoom, 12 s on the scene clock and Daylight unless specified. Each capture used local assets and muted headless Chromium 147 with ANGLE Metal. The 1,280 × 720 viewport rendered at 1,280 × 720 on High and 1,100 × 619 on Low. The mobile check is a 390 × 844 desktop viewport simulation. Automatic quality changes were disabled. Comparisons are canvas captures without menus, audio or composited artwork.

[Frame costs in milliseconds](timings.csv) cover all 336 pairs on one desktop. The 1-minute system load average was 1.92 before and 2.07 after. Each pose had five warm-up pairs followed by 24 measured pairs, alternating which shader went first. The old and new shaders took turns in the same scene using the same camera pose and scene clock. Each sample includes ten render calls and a one-pixel WebGL readback, divided by ten. The reflection cache stayed warm. These figures exclude startup, refresh of that cache, real-time gameplay and physical phone measurements. The paired change is after minus before within each pair. The p90 uses nearest rank.

| Site · target | Quality | Orbit | Light | Before median | After median | Paired median change | Before p90 | After p90 |
|---|---|---:|---|---:|---:|---:|---:|---:|
| Shores · 10 m | High | 0 | Daylight | 1.280 | 1.270 | -0.005 | 1.330 | 1.320 |
| Shores · 10 m | High | 0.25 | Daylight | 1.250 | 1.250 | +0.000 | 1.270 | 1.280 |
| Shores · 65 m | High | 0 | Daylight | 1.410 | 1.410 | +0.000 | 1.450 | 1.430 |
| Shores · 10 m | High | 0.25 | Dusk | 1.440 | 1.440 | +0.000 | 1.460 | 1.470 |
| Shores · 10 m | Low | 0 | Daylight | 0.840 | 0.850 | +0.005 | 0.860 | 0.900 |
| Shores · 10 m | Low | 0.25 | Daylight | 0.840 | 0.840 | +0.000 | 0.970 | 0.870 |
| Shores · 65 m | Low | 0 | Daylight | 0.980 | 0.985 | -0.010 | 1.060 | 1.070 |
| Shores · 10 m | Low | 0.25 | Dusk | 0.990 | 0.980 | -0.010 | 1.060 | 1.030 |
| Cove · 10 m | High | 0 | Daylight | 1.140 | 1.150 | +0.020 | 1.170 | 1.200 |
| Cove · 10 m | Low | 0 | Daylight | 0.820 | 0.795 | -0.010 | 0.890 | 0.870 |
| Casino Point · 10 m | High | 0 | Daylight | 1.040 | 1.040 | +0.000 | 1.110 | 1.110 |
| Casino Point · 10 m | Low | 0 | Daylight | 0.700 | 0.690 | -0.010 | 0.770 | 0.770 |
| Children’s Pool · 10 m | High | 0 | Daylight | 1.060 | 1.065 | +0.000 | 1.080 | 1.080 |
| Children’s Pool · 10 m | Low | 0 | Daylight | 0.730 | 0.740 | +0.010 | 0.790 | 0.810 |
