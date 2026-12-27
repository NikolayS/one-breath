# La Jolla in One Breath

The three sites share one stretch of coast. The game changes the apparent size and overlap of its landmarks for each offshore viewpoint. The geology, vegetation, waves, wildlife and swim paths are interpretations. The athlete floats and camera angles are fictional. The game cannot show safe routes, real-time water clarity or wildlife access.

## What to look for

| In-game view | Local references and visual choices |
| --- | --- |
| [La Jolla Cove](https://freediver.dev/#surface-30?code=CWTB&target=10) | Look for the wood-clad lifeguard tower above the left staircase. The narrow beach sits between pitted cliffs to the left and a low sandstone point to the right. Palms rise above the hotels. Two California sea lions cross the kelp. Look for the high forehead and heavier chest of the adult male. On the rocky shelf, look for a spiny lobster, a rock crab and bat stars. |
| [La Jolla Shores](https://freediver.dev/#info-31) | Scripps Pier against pale bluffs, sand and houses along the beach. Underwater, a green, hazy shelf with sand ripples, a few fish and occasional squid. The 10 and 15 m lines have leopard sharks close to the bottom. Deeper lines move toward the canyon, where the light turns cooler and the clay forms benches. The shallow wildlife survey includes clusters of tilted sand dollars. |
| [Children’s Pool offshore](https://freediver.dev/#info-70) | The curved wall and Casa Beach tower sit across open water. Incoming crests brighten over the rocks, with a lower band of returning foam. A Pacific harbor seal swims above broken sandstone reefs and sand channels offshore. The game line stays out of the pocket beach. |

## The passing school

In the [Shores photo swim](https://freediver.dev/#swim-31?subject=0), leave the camera facing the first subject and watch the water above the sand around 20 seconds in. Five Munk’s pygmy devil rays cross the frame. They also pass the 10 m and 15 m lines. The [November Marine Room sighting](https://lajolla.ca/news/wildlife/la-jolla-sighting-of-munks-pygmy-devil-ray-is-the-first-in-the-us/) inspired this scripted encounter. It repeats every 149 seconds of scene time. The school has its own caption and leaves the three journal targets unchanged.

The [reserve photographs](https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl) show the outlines of the leopard shark’s saddles, the smaller markings along its sides and the shape of its fins above the sand. Compare the two sizes of shark on a shallow line with the 1.6 m photo subject. At the edge of the sandy shelf, a pair of garibaldi make short patrols. More hold territory in the rocky water of the Cove.

Run **bun qa/munk-rays.ts** for spacing, clearance, camera detection and replay checks. **bun qa/leopard-shark.ts**, **bun qa/garibaldi.ts** and **bun qa/pinnipeds.ts** check geometry, individual patrols and motion at both detail levels.

## Visual references

The following links are study references. The game contains original procedural geometry and [generated coast artwork](surface-art.md#la-jolla-coastwebp). No video frames or third-party photographs are bundled in the game.

- The [city’s Cove overview](https://www.sandiego.gov/lifeguards/beaches/cove) describes the beach and permanent lifeguard station. [La Jolla by the Sea](https://lajollabythesea.com/place/lifeguard-la-jolla-cove/) shows the projecting roof, windows and wood panels. Compare the stairs, pocket beach and height of the two headlands in [these beach views](https://fundiegofamily.com/san-diego-fun/san-diego-activities/san-diego-beaches-la-jolla-cove/).

- [La Jolla Cove Marine Life, underwater2web](https://www.youtube.com/watch?v=mmaCh1OT908) shows the shore at [00:17](https://www.youtube.com/watch?v=mmaCh1OT908&t=17s), the kelp at [02:43](https://www.youtube.com/watch?v=mmaCh1OT908&t=163s), the broken reef at [05:24](https://www.youtube.com/watch?v=mmaCh1OT908&t=324s) and the narrow face and whiskers of a sea lion at [24:14](https://www.youtube.com/watch?v=mmaCh1OT908&t=1454s).
- [Ben Watson’s La Jolla footage](https://www.youtube.com/watch?v=xaIukkcB5cw) shows red kayaks on choppy water at the start, then blue-green haze behind the foreground kelp at [01:42](https://www.youtube.com/watch?v=xaIukkcB5cw&t=102s) and [05:08](https://www.youtube.com/watch?v=xaIukkcB5cw&t=308s).
- [Ticknor Photography’s leopard shark footage](https://www.youtube.com/watch?v=yRxJ7xmcIPM) gives a useful comparison between low-contrast silhouettes at [01:38](https://www.youtube.com/watch?v=yRxJ7xmcIPM&t=98s) and the dark saddle pattern over the sand at [04:51](https://www.youtube.com/watch?v=yRxJ7xmcIPM&t=291s). Individual visibility and seasonal appearances vary.
- [Above San Diego’s footage of the seawall](https://www.youtube.com/watch?v=meQEvu1NZcA&t=65s) shows outer whitewater, the dark sheltered side and scattered boulders. The default in-game surf is smaller than the rough conditions in that footage.
- [Phil Colla’s aerial photograph](https://www.oceanlight.com/spotlight.php?img=37488), [San Diego Dive Sites’ waterline view](https://www.sddivesites.com/la-jolla-shores.html) and [the Scripps Pier cameras](https://scripps.ucsd.edu/piercam) informed the pier and cliffs. The [Scripps Institution](https://scripps.ucsd.edu/about/scripps-pier) lists the pier length as 1,084 ft. Angular scale is compressed for the game camera.
- [Phil Colla’s kelp photographs](https://www.oceanlight.com/log/photographing-macrocystis-in-la-jollas-beautiful-forests-of-giant-kelp.html) show the backlit blades, textured edges and pear-shaped floats. [NOAA’s regional marine flora reference](https://repository.library.noaa.gov/view/noaa/39531/noaa_39531_DS1.pdf#page=54) describes the spiral distribution of blades on the stipe. The Cove depicts a patch of healthy kelp. The amount of kelp changes with location and season.

## Habitat and movement

- [California Department of Fish and Wildlife](https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl) describes the mix of sandy and rocky habitats. The local [La Jolla Freedive Club guide](https://www.lajollafreediveclub.com/map) and [California Diving News canyon account](https://cadivingnews.com/dive-spots/beach-dive-bit-everything-%E2%80%A8la-jolla-submarine-canyon/) distinguish the sand-dollar beds and stepped walls. The [USGS canyon study](https://www.usgs.gov/publications/anatomy-la-jolla-submarine-canyon-system-offshore-southern-california) informed the sediment textures. [Museum records](https://zookeys.pensoft.net/article_preview.php?id=33597) informed the depth range of the sea fans.
- [NOAA’s California sea lion profile](https://www.fisheries.noaa.gov/species/california-sea-lion) supports a slender female-sized animal with small ear flaps. Its paired foreflippers recover, pull and fold into a glide while the head and hind feet steer. The body follows its own path through twelve spine frames, so a bank or an occasional full roll starts at the head and reaches the hips later. The stroke timing is an artistic interpretation informed by [published kinematic observations](https://www.mdpi.com/2313-7673/9/9/522). Blinks and breaths follow a fixed schedule.
- [NOAA’s harbor seal profile](https://www.fisheries.noaa.gov/species/harbor-seal) and its [comparison of seals and sea lions](https://www.fisheries.noaa.gov/feature-story/it-seal-or-sea-lion) informed the seal’s short front flippers, mottled gray coat and hind-flipper propulsion. Phil Colla’s local images of a [resting seal](https://www.oceanlight.com/spotlight.php?img=03016) and a [swimming seal](https://www.oceanlight.com/spotlight.php?img=00941) informed the rounded forehead, dark eyes and shoulder posture. Animal encounters in the game are scripted.
- [Cornell Lab’s brown pelican guide](https://www.allaboutbirds.org/guide/Brown_Pelican/id) describes long, bowed wings, low glides and periodic active strokes. The flock and [tandem sea kayaking](https://www.everydaycalifornia.com/products/kayaking-tours) are distant ambient activity. The boats have no branded gear or real people.
- The [City of San Diego](https://www.sandiego.gov/lifeguards/beaches/pool) describes Casa Beach, the offshore reefs and harbor seals. [California Diving News](https://cadivingnews.com/dive-spots/the-fish-cannon/) describes a local rock channel. The game uses a similar arrangement of outcrops at a fictional offshore station. Access restrictions are subject to change.

## Checking the Shores

- At the [10 m buoy](https://freediver.dev/#surface-31?code=CWT&target=10) a wide view includes both Scripps Pier and the station on the beach. On a phone the camera starts on the pier. Look along the sand to see [the park](https://freediver.dev/screenshots/shores-station.jpg). As the line moves out toward the [65 m station](https://freediver.dev/#surface-31?code=CWT&target=65) the beachfront should recede. The artist's [reconstruction and prompt](surface-art.md#kellogg-parkwebp) preserve that change in scale. Individual buildings and the launch are approximate.
- Compare [Kellogg Park and the boat launch](https://www.sandiego.gov/park-and-recreation/parks/regional/shoreline/kelloggpark) with the [architectural photographs of the station](https://www.metalocus.es/en/news/la-jolla-shores-lifeguard-station). The angled support, glass cabin and palms distinguish the Shores from the tower on the bluff at the Cove.
- Watch the [shallow line](https://freediver.dev/#ascent?site=31&code=CWT&target=10&system=AIDA&at=9.74&pause=1&view=side). Sand dollars sit in small groups, and their shadows follow the slope. The distant animal should fade before the nearer one. Compare the sand and small animals in [California Diver](https://californiadiver.com/taking-a-closer-look-at-la-jolla-shores/), [local snorkelling photos](https://www.snorkelmatt.com/snorkel-lajolla-shores) and [underwater footage](https://www.youtube.com/watch?v=-Mzz9G8aa1g).
- In the [photo swim](https://freediver.dev/#swim-31?subject=0), look down near the leopard shark and zoom in on the sand. Compare the upright purple animals described on the [La Jolla Freedive Club map](https://www.lajollafreediveclub.com/map) with [Matthew Meier’s local photograph](https://www.matthewmeierphoto.com/purchase-prints/art_print_products/eccentric-sand-dollars-la-jolla-california). The game groups them in dense pockets separated by bare sand. Look for an edge buried in the slope, a narrow shadow and a faint five-petal pattern. [Monterey Bay Aquarium](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/sand-dollar) describes their short spines, size and posture.
- Run `bun qa/shores-bed.ts` to check that each disc crosses the sand and casts a contact shadow on both quality settings. Low keeps a subset of the same positions. Run `bun qa/la-jolla.ts` to check that the complete pier fits in portrait at each depth and that the station stays in frame on a wide screen.

## Checking the Cove

- Start at [the buoy](https://freediver.dev/#surface-30?code=CWTB&target=10). In [portrait](https://freediver.dev/screenshots/cove-lookout.jpg) the lookout and both stairways should sit above the diver. In [landscape](https://freediver.dev/screenshots/cove-point.jpg) check that the caves, beach and flatter point meet the same waterline. Pan toward Scripps Pier. The bluffs across the bay should look hazier than the sandstone in the foreground.
- Open the [10 m replay](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=7.1&view=side) and slow it to 0.5×. Watch the near flipper as the sea lion crosses behind the line. The blade should remain visible along the belly in the glide. Check around 9.3 seconds on a phone to see the whole animal.
- Run `bun qa/la-jolla.ts` to check that the kelp fits one indexed mesh at both detail levels. The model leaves bare sections between groups of blades. Each flexible blade starts at a float on the nearby plants. Some rise and some bend down into the current. Their spacing and bend are artistic choices.
- On the local [preview server](http://127.0.0.1:5091/qa/flippers.html), the flipper check runs both versions of the sea lion mesh through the game’s WebGL 2 vertex shader. Transform feedback gives each tip’s position during the glides of one 32-second circuit. The test compares the tip centre with an outline formed by the largest radius of each animated body ring. The spine, stroke and breath come from the same update as the game. It uses a 20 mm clearance threshold. `bun qa/pinnipeds.ts` checks the joints, the rolls and the features that separate the species. It also checks that every flipper is closed along its edge, that the whiskers grow out of the skin, and that glances, blinks and breaths repeat after a rewind.

## Depth and weather

The numerical base is the [NOAA National Geophysical Data Center’s San Diego, California 1/3 arc-second NAVD 88 Coastal Digital Elevation Model](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem%3A3542), published 7 March 2012. The [conversion script](bathymetry.py) resamples and quantizes the relevant subset. The resulting spacing is about 9.36 m east to west and 11.09 m north to south. Both the map and the terrain sample the same grid. Small drift patterns, rocks and canyon ledges are synthetic. The model uses a historical vertical datum and the simulated line depth is independent of changing water levels. Keep this map for gameplay only.

[Scripps Nearshore buoy 46254](https://www.ndbc.noaa.gov/station_page.php?station=46254) reports wave and near-surface temperature observations. [NOAA station 9410230](https://tidesandcurrents.noaa.gov/stationhome.html?id=9410230&units=metric) reports water levels, wind and pier temperature. Conditions at the game sites can differ from these stations. Neither provides a direct measurement of site-specific underwater visibility.

## Repeatable checks

Run `bun qa/la-jolla.ts`, `bun qa/depth-map.ts` and `bun qa/destinations.ts` from the project root. These cover the two geometry quality settings, 15 line configurations, orientation against independent DEM samples, plate clearance and animal paths.

On a local HTTP server, use the [coastal endurance test](coasts.html?ids=30,31,70&seconds=8&orbit) for all three sites. Check the [Cove](critique.html?site=30&mode=Depth&target=15), [Shores](critique.html?site=31&mode=Plate&target=10) and [offshore wall](critique.html?site=70&mode=Arm&target=10) in both wide and portrait framing. Add `&phone=1` for the latter. The Coast and Joins modes isolate the environment and omit the foreground actors. Arm includes the moving birds, boat and swimmers.

### Checking the light at the Shores

The daylight palette takes cues from the [leopard shark footage at La Jolla Shores](https://www.youtube.com/watch?v=yRxJ7xmcIPM&t=98s) and the [Scripps Pier underwater camera](https://coollab.ucsd.edu/pierviz/). The camera sits at roughly 4 m depth. It provides a shallow reference. The game estimates the colour below the shelf and handles changes in visibility separately.

For the [35 m daylight check](critique.html?site=31&mode=Depth&code=CWTB&target=35&phone=1), compare the open water to the left of the line at 3, 8, 15, 20 and 35 m. The water should darken gradually through the silt layer. In the 20 m frame, a 28 × 30 pixel patch starting at 6% of the width and 32% of the height of a 242 × 421 frame averaged RGB (24, 77, 92) in 5.67.0 and (34, 79, 61) in 5.68.0 in Chromium. The [upward views](critique.html?site=31&mode=Window&code=CWTB&target=35&phone=1) should still show sky blue through the ripples near the surface.

On the 10 m line, look up from the entry and back down toward the sand. Watch the safety diver, float, fins and spots on the sharks fade into the same moving green water. On the 40 m line, the colour cools as the canyon falls away. Repeat in the wildlife survey while turning and zooming. Check both qualities, change the orientation and switch disciplines at the buoy. The blade, wrist, ankle and waist fittings should stay in the same light after a gear change.

The game estimates light through suspended material from seven samples along a viewing ray. Adjacent rays share this soft light, with a maximum of 264 samples along the longer screen edge. The swimmer, wildlife, moving surface and sand keep their normal rendering resolution. The layer and particle motion are visual estimates. No instrument measures them for the game.

We compared 5.55.0 and 5.56.0 in High quality using the same CWT replay, camera positions and viewport sizes. Each comparison used a warm-up followed by three frames per visit, visiting the old, new, new and old builds in that order. For each view we took the median of six frame times, synchronizing the renderer with a pixel read. The table averages those medians across views. Chromium used SwiftShader, so these figures describe software rendering cost. Device frame rates still need hardware testing.

| La Jolla Shores | Views | 5.55.0 | 5.56.0 |
| --- | ---: | ---: | ---: |
| 10 m line, entry through plate, 840 × 480 | 5 | 68.7 ms | 61.0 ms |
| 40 m line, descent through turn, 390 × 812 | 6 | 43.4 ms | 38.5 ms |

The extra pass costs one draw and two triangles per underwater frame. Both sets of views took about 11% less time in this comparison.

### Desktop check on 19 December 2026

These measurements come from Chrome on the development Mac, using the local 5.9 build. Each three-site pass sampled eight seconds per site, including a full orbit, entry, plate, ascent and surface protocol. Long frames exceeded 50 ms. The test reported zero errors on all runs and zero residual geometry after disposal. One shared texture remained. Portrait previews tested composition only. Mobile performance still needs a physical device.

| Camera and quality | Air fps | Underwater fps | Air / underwater p95 (ms) | Long frames |
| --- | ---: | ---: | ---: | ---: |
| Balanced | 99.8 | 98.9 | 10.3 / 17.1 | 17 |
| Balanced, reversed site order | 119.6 | 105.8 | 9.8 / 10.1 | 10 |
| Low, alternate views and lighting | 114.2 | 112.2 | 10.1 / 10.1 | 9 |
| Balanced, broadcast | 110.5 | 115.9 | 10.2 / 10.0 | 3 |
| Balanced, after the distant reef fade | 95.2 | 100.6 | 17.8 / 16.3 | 25 |

The dedicated geometry test counts every instance of the local habitat, even when a camera hides it. The Cove is the heaviest habitat, with 148,794 triangles and about 4.05 MB of mesh buffers on Balanced, dropping to 53,510 triangles and 1.78 MB on Low. This excludes the diver, float, diving line, frame buffers and textures.
