# La Jolla landmark review for issue #13

Reviewed 26 December 2026. Reference build 0504b001ead2b797d28b93a56f5518681aa658aa and local change cafc571b5de87a008d4bab8e09e683f0598947f2. These are game views. No third-party photographs, audio, or personal profiles are included.

## What changed at the Cove

At the float the wood-clad lookout was already present. During a swim the headland and pocket beach projected the same staircases at different distances. Moving to (−15, −22) m hid the lookout behind a false ledge and repeated the right staircase. A straight approach to (0, −27) m repeated the left staircase. At (+15, −22) m a rectangular section of cliff cut across the sand.

The fix uses the pocket beach projection across the two stairs and lookout. The nearer bluffs begin moving independently beyond the railings and ease back to their own depth near the two points. Reducing the difference between the bluff and beach offsets from 0.24 to 0.12 limits stretching farther out. The new calculation is confined to the Cove and adds no texture read or asset. The water and wildlife are unchanged.

- [Matched High crops](cove-high.jpg) and [Low crops](cove-low.jpg) show the same three positions before and after.
- [High portrait](phone-high.jpg) and [Low portrait](phone-low.jpg) show the full frame from each side.
- [High Shores](shores-high.jpg) and [Low Shores](shores-low.jpg) show the pier, park, murky water and sandy shelf on the 10 m line.
- All comparison boards above contain only labeled game screenshots. [High Cove](review-high.jpg), [Low Cove](review-low.jpg), [High Shores survey](shelf-high.jpg) and [Low Shores survey](shelf-low.jpg) index the longer series.

The [La Jolla Park Coastal Historic District registration form, section 7 pp. 16–18](https://lajollaparksbeaches.org/wp-content/uploads/2024/05/La-Jolla-Park-Coastal-Historic-District-Natl-Register-Form.pdf#page=17) describes stair access at both ends, the 2003 restoration and the 2015 tower. Nick Agelidis and Seonaid McArthur's photo set dates to May 2021 and July–August 2022. The form does not give each frame its own date. [Photo 15, looking west](https://lajollaparksbeaches.org/wp-content/uploads/2024/05/La-Jolla-Park-Coastal-Historic-District-Natl-Register-Form.pdf#page=116) shows the sandstone lip. [Photo 16, south-facing aerial](https://lajollaparksbeaches.org/wp-content/uploads/2024/05/La-Jolla-Park-Coastal-Historic-District-Natl-Register-Form.pdf#page=117) shows a single tower just inside the left flight of stairs from offshore, sand between the flights, caves on the left and a low rocky shelf to the right. This is the decisive reference for the arrangement. The [City of San Diego overview](https://www.sandiego.gov/lifeguards/beaches/cove) confirms the permanent station and small north-facing sandstone pocket. Its [tower photograph](https://www.sandiego.gov/sites/default/files/covetower.jpg?itok=sapp3sUR) shows dark glass, an overhanging roof and stairs. The [local merchants association](https://lajollabythesea.com/place/lifeguard-la-jolla-cove/) shows the wood panels from behind. Both web photos are undated. The game's roof looks wider and the steps run at a different angle than in the aerial. Waterline and aerial viewpoints differ, so those proportions were left as an interpretation.

## Reproduction and measurements

Use a muted headless Chromium with its own temporary profile. From the repository root run `bun run typecheck` and `bun test ./qa/game.test.ts -t '^(cove-lookout|la-jolla|shores-bed|field-study|weather|water-seam)$'`. The individual check is `bun qa/cove-lookout.ts`. Without Chromium it reports a skip. The JS harness does not start the game audio engine. [QA output](QA-final.log) and [water seam and terrain run](QA.log) record the passes. The suite also checked 15 line stations at both quality levels and 1,327 seabed contacts including free swim.

The new check projects 336 points on the beach into a 720 × 405 viewport, samples a small patch around each and compares the mean brightness with the corresponding patch seen straight in. A second check looks for the dark glazing above bright sand. The baseline measurement used the same calculations with the old shader and reported all views even after a failure. See [baseline results](baseline.log). Values are mean absolute changes in display luminance out of 255. A value under 18 allows room for lighting and artwork changes. Glass must be at least 70 levels darker than sand.

| Swim from float in game metres | High before | High after | Low before | Low after |
| --- | ---: | ---: | ---: | ---: |
| −15, −22 | 36.0 | 3.0 | 35.4 | 3.3 |
| +15, −22 | 34.8 | 2.8 | 34.2 | 3.3 |

The captures use the actual game scene, world time 12 s, Daylight, CWT, 10 m line, first-person view, free-swim points within the game's bounds and a fixed camera heading for each comparison. For the landscape columns the viewport is 1280 × 720, pitch +0.063 rad, zoom 2.6. The focal target is slightly right of the tower to include both stairs. The test centers the picture a few columns to the left. The 405 × 720 portrait views use zoom 1.1. Low rendering uses the game's native downscaling. For each file name replace High with Low for the other tier, or 1280 with 405 for portrait.

| Frame in both directories | Position in metres | Yaw in radians |
| --- | --- | ---: |
| 30-1280-High-002.jpg | −15, −22 | +0.025877 |
| 30-1280-High-001.jpg | 0, −27 | −0.338192 |
| 30-1280-High-003.jpg | +15, −22 | −0.577367 |

Frame 000 is at the float. Frames 004–008 check (−14, 1), (14, 1), (0, −31), (−16, −19), (16, −19). Frames 009–014 check the wider coast in daylight, dusk and low light. Each JSON log gives the camera position at the mask. These are settled poses at chosen coordinates. They measure how the view changes with position.

## Scripps Pier and the Shores

[Bruce D. Lightner, 18 July 2007](https://commons.wikimedia.org/wiki/File:Scripps_Pier_La_Jolla_California.jpg) and [Stickpen, 14 December 2009](https://commons.wikimedia.org/wiki/File:Scrippspier.jpg) show the long low deck on narrow repeated pilings, an enlarged outer platform and a building set back from the end. The views are from shore and above, opposite the game camera. [Scripps](https://scripps.ucsd.edu/about/scripps-pier) gives the length as 1,084 ft and dates the current pier to 1988. The game uses 330.4032 m and renders the deck in front of pale bluffs, with the beach and separate lifeguard station to the right. Its angular span drops from 14.87° at the 10 m line to 12.72° at 65 m. The simulated shore distance grows from 306 to 549 m. Frames 31-1280-High-000.jpg and 007.jpg face the pier at yaw −1.070881 and −0.914903, pitch +0.054 and zoom 2.6. A swimmer partly occludes the deeper view.

[NOAA station 9410230, 20 September 2017](https://tidesandcurrents.noaa.gov/benchmarks/9410230.html) locates the tide gauges in the outer building and TIDAL 7 in a planter. Mark 0230 V lies 25.91 m inshore of the offshore end, close to the pump house. These anchors constrain the bearing and only approximate the endpoints. The game uses the offshore gauge as a proxy for the pier head and places its building near that proxy. The platform, building offset, painted bluffs and horizontal scale remain approximate. No isolated shift to the structure was justified from the two elevated views.

The [Scripps underwater camera](https://coollab.ucsd.edu/pierviz/) is about 4 m down. The [piling diagram](https://coollab.ucsd.edu/pierdistances/) and camera notes use 1.2, 3.4 and 4.3 m as visual reference distances and describe 9 m as unusual clarity. [California Diving News on the canyon](https://cadivingnews.com/dive-spots/beach-dive-bit-everything-%E2%80%A8la-jolla-submarine-canyon/) describes 15–20 ft typical visibility, close to the game's 6 m setting. [Scripps, 2 June 2022](https://scripps.ucsd.edu/news/delicate-detailed-and-chilling-dynamics-underwater-waves) describes sediment stirred by internal waves. [California Diver, 15 March 2011](https://californiadiver.com/taking-a-closer-look-at-la-jolla-shores/) describes sand flats as well as kelp in other habitats. The bare sandy game station is one possible setting. Visibility and vegetation vary around La Jolla.

In the game the shallow line shows rippled sand, tilted sand dollars and a leopard shark in green haze at about 9 m. At 6 m depth the same downward heading fades into the green water. The actual depths in shots 003 and 005 were 6.00 and 9.01 m, yaw −1.45 rad, pitch −0.42, zoom 1.44, torch off. The open water sample at 53–68% of frame width and 30–57% from the top averaged RGB 38, 73, 61 at both depths on both quality settings. The scene checks find no giant kelp at any Shores line. All 28 matched Shores JPEG pairs were byte-identical before and after. See [sample readings](matches.log).

## Additional guide checks

- [California Department of Fish and Wildlife](https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl) supports the mixture of rocky reefs, kelp habitat, sandy bottom and garibaldi. [San Diego Dive Sites on the Cove](https://www.sddivesites.com/la-jolla-cove.html) and [the Shores](https://www.sddivesites.com/la-jolla-shores.html) distinguish variable kelp cover from sand flats, leopard sharks and the canyon.
- [La Jolla Freedive Club's underwater guide](https://www.lajollafreediveclub.com/map) lists shallow sand dollars in the Sand Dollar Field and tube anemones on North Wall. The Shores entry now links there directly. The previous California Diver article covered habitats without naming both animals.
- [Monterey Bay Aquarium](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead) supports the male California sheephead's dark head and tail with a reddish middle. [Scripps on Andrew Nosal's research](https://scripps.ucsd.edu/news/meet-andy-nosal-scripps-researcher-passion-science-communication-sharks) supports the leopard sharks' summer gathering and movement into the canyon after dark.
- [La Jolla's 8 December 2026 account](https://lajolla.ca/news/wildlife/la-jolla-sighting-of-munks-pygmy-devil-ray-is-the-first-in-the-us/) reports the 18 November drone sighting of Munk's pygmy devil rays near the Marine Room. The timing and formation in the game are scripted.
- [The Cave Store](https://www.cavestore.com/) supports the seven local caves and 145 stairs into Sunny Jim Cave. Those stairs are separate from the two beach stairways in the comparison.
