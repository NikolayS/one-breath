# Field studies for One Breath

Use the same comparison when building or changing a location, a piece of equipment or a movement. These are remote studies of published observations. A photograph establishes an appearance from one viewpoint. A measured cross section can establish scale. Neither guarantees today's conditions.

## Review a change

1. Find the closest available water-level and underwater views of the same place, or an operator drawing and manufacturer dimensions for indoor venues and gear. Record the URL and the specific detail it supports. Check units, model year, camera bearing and whether an image shows the inside or outside of a feature.
2. Identify what should stay constant. Examples include the ends of a pier, the height of a reef lip, the depth of a ledge or the span of a blade. Label assumptions about locations, lighting, current, tide, vegetation and season. Keep weather readings separate from survey measurements.
3. Use metres in the scene. Share the geometry between shop and water when possible. Check the athlete's fit, the moving camera, reflections, the game's line limits and the collision boundary together.
4. Compare the same frames before and after. Use the visual review sheet below, daylight and low light, a wide screen and portrait, shallow and deep targets. Inspect shore joins through a full turn. Check hand release, the first stroke, a turn and reattachment in motion. A measurement can pass while a pose still looks wrong.
5. Add repeatable checks for the dimensions and failure cases. Put concise player-facing observations, source links and the limits of the reconstruction in [field-study.ts](../src/field-study.ts) or the [equipment catalog](../src/equipment.ts). Run the checks below and verify both the game and the standalone guide.

## Tools

Run these in the project root.

```sh
bun run --silent study > /tmp/one-breath-study.tsv
bun run preview 5099
```

Open the [review sheet](http://127.0.0.1:5099/qa/critique.html?site=31&mode=Arm&target=10&core=1). Choose a site, target, sequence and lighting, then press **Render**. Expand **Field study** for the sources behind the current frames. The gear selector looks up a reference. The **CORE buoy** checkbox changes the rendered equipment. Click any frame to enlarge it.

The inventory covers all real-world locations and every gear entry. A site source or product link is only a starting point. Rows marked **field notes** also have an explicit observation and interpretation in the game. One Breath equipment and the competition pool are fictional. The checks validate link format, not the continued availability of third-party sites.

| Scene | What to compare | What remains approximate |
| --- | --- | --- |
| [La Jolla Shores](http://127.0.0.1:5099/qa/critique.html?site=31&mode=Arm&target=65) | Compare 10 and 65 m. The [NOAA marks](https://tidesandcurrents.noaa.gov/benchmarks/9410230.html) and [pier length](https://scripps.ucsd.edu/about/scripps-pier) set bearings from the game stations. Check sand, green haze and visibility in Depth. | Station placement, sky, skyline and the [sediment plume](https://scripps.ucsd.edu/news/delicate-detailed-and-chilling-dynamics-underwater-waves) are game choices. |
| [Cove](http://127.0.0.1:5099/qa/critique.html?site=30&mode=Depth&target=15) and [Casa](http://127.0.0.1:5099/qa/critique.html?site=70&mode=Coast&target=10) | Compare the cliff and kelp with the offshore view toward the curved wall. See the [coast photo and film notes](la-jolla.md). | Kelp extent, seal positions, foam, swell and distances to buildings. |
| [Dahab](http://127.0.0.1:5099/qa/critique.html?site=1&mode=Depth&target=60) | Look for the [Saddle](https://www.omneia.de/en/dive-sites/blue-hole?tab=routen) at roughly 6 m. Switch to Plate to find the Arch below. | Wall shape and the route through the rock are reconstructions. |
| [Lighthouse Bay](http://127.0.0.1:5099/qa/critique.html?site=9&mode=Plate&target=40) | Compare the 40 m plate with a 30 m target at the same [training buoy](https://freediveinternational.com/freedivedahab/). The sand rises toward the promenade. | Slope, relief and clearance are estimates based on the [local dive map](https://www.scubaplanetdahab.com/en/dive-sites/lighthouse/). |
| [Angelita](http://127.0.0.1:5099/qa/critique.html?site=2&mode=Depth&target=40) and [Zapote](http://127.0.0.1:5099/qa/critique.html?site=37&mode=Plate&target=35) | Compare the peaks of the cloudy layers and the salinity bands with [Ritter, 2019, table 1](https://archiv.ub.uni-heidelberg.de/volltextserver/27813/1/Ritter_2019_PhD_Hells_Bells.pdf#page=55). Check the tree silhouettes, refraction and loss of light. | One survey profile per site. Color, temperature, drift and the exact cloud boundaries vary. |
| [Panglao](https://www.alonadivers.com/panglao), [Tulang Diot](https://www.padi.com/dive-site/philippines/tulang-diot/), [Cebu](https://divecebu.wordpress.com/2014/09/30/diving-at-the-kontiki-wall-and-bluewater-maribago-house-reef/) and [San Andrés](https://www.justgottadive.com/dive_resources/travel_articles/pyramids-nirvana-diving-colombias-san-andres) | Follow the fringing reef below its lip at 10–25 m. Look for branching fans on the Philippine faces and clusters of tube sponges under the San Andrés terraces. | These are regional wall studies. Relief, growth and distance from the line are illustrative. |
| [Moalboal](http://127.0.0.1:5099/qa/critique.html?site=44&mode=Depth&target=15) and [Cabo Pulmo](http://127.0.0.1:5099/qa/critique.html?site=47&mode=Depth&target=15) | At 5–10 m look up through the [Panagsama sardines](https://diveinamigos.com/gallery/), then across the [circling bigeye jacks](https://scripps.ucsd.edu/news/field-david-and-goliath-science-behind-shot). Look for light moving across the flanks, dark silhouettes overhead and gaps between the folds. | Counts, timing of turns, spacing and distance from the reef. |
| [Dean’s](http://127.0.0.1:5099/qa/critique.html?site=0&mode=Depth&target=40) and [Belize](http://127.0.0.1:5099/qa/critique.html?site=42&mode=Depth&target=45) | Compare the [oval neck](https://verticalblue.net/deans-blue-hole) in the Bahamas with one wall of the [300 m opening](https://eol.jsc.nasa.gov/Collections/EarthObservatory/articles/LighthouseReefandtheGreatBlueHole.htm) in Belize. Look back up at the [remnant ceiling and submerged cave](https://scientific-papers.s3.amazonaws.com/Dill_etal1998.pdf#page=2) behind the hanging columns from 39 m. | Local relief, sand trails, calcite distribution and line placement. |
| [Y-40](http://127.0.0.1:5099/qa/critique.html?site=15&mode=Depth&target=40) | Check the [tunnel and shaft dimensions](https://www.y-40.com/en/y-40-studios-about/) and the 10 m transition. | The upper basin, lighting, wall finish and viewing frames are stylized. |
| [CORE](http://127.0.0.1:5099/qa/critique.html?site=31&mode=Entry&target=25&core=1&phone=1) | Compare [outer and inner diameters, height and handles](https://www.molchanovs.com/products/core-freediving-buoy). Rotate in the shop, then compare Arm, Entry and Finish with the same model in the water. | The cover carries game markings. Fit, fabric, fittings, movement and the credit bonus are simulated. The physical capacity does not extend to every virtual line. |

## Dahab Arch · December 20, 2026

[Scuba Seekers Dahab](https://scubaseekers.com/diving-blue-hole-dahab-egypt/) describes shifting light in the Blue Hole and the abrupt view into open blue beyond the Arch. Those are the visual cues to look for in [the untimed swim](https://freediver.dev/#arch). The shape of the wall, the growth on it and the camera path are artistic reconstructions.

Start Cruise, then switch between the chase, first-person and side cameras. Check the wrists, blade and hood through a full stroke, then reverse direction and watch the shadows on the roof. The wall should have broken ledges with no radiating ribs. The small outcrops should meet real triangles on the rock. The [automated check](arch.ts) traces that contact, checks the view of the hood after launch, and measures changes in speed during the kick and glide.

For the 5.56 to 5.57 comparison, we held the original camera and swimmer motion fixed at 840 × 480 on High. Across eight views, average frame cost fell from 64.8 to 54.0 ms. With the new movement and camera at 390 × 812, the average across seven moments fell from 43.0 to 37.2 ms. Each comparison used the median of six synchronized frame times per view, alternating builds. These are Chromium software rendering measurements. A phone viewport does not measure a phone's GPU.

## Monofins

The shop and water use the same outlines and pocket anchors. These are interpretations of catalog descriptions and views, with approximate contours, colors, blade flex, pocket shapes and placement of reinforcement. The game draws its own artwork without manufacturer logos.

| Reference | Detail represented |
| --- | --- |
| [Molchanovs PRO Monofin 4X](https://www.molchanovs.com/products/pro-monofin-4x-carbon) and [Leaderfins Hyper Carbon](https://www.leaderfins.com/us/monofins/hyper-carbon-monofin-with-neoprene-socks.html) | Regular 70 × 73 cm with 30° pockets and XL 72 × 68 cm with 22° pockets respectively. |
| [CETMA TARAS](https://cetmacomposites-canada.com/en/home/74-monofin-taras.html) and [manual](https://cetmacomposites.it/warranty-monofin.pdf#page=1) | 70 cm length and width, white rail and pocket option. The exact high angle and the rounded corners are estimates. |
| [GoldFin Hyper](https://www.freedivershop.com/monofins/goldfin-freediving-hyper-monofin) and [Bondarev carbon](https://www.freedivershop.com/monofins/finswimming/carbon-monofins/bondarev-carbon-monofin) | Retailer specifications. GoldFin has a 71 cm fiberglass blade span and a neoprene wing. Bondarev has raised ribs and a choice of angles. The game uses 24°. |
| [Powerfins Carbon Performance](https://powerfins.fr/en/product/monopalme-haute-performances-carbone) and [SpecialFins](https://www.nauticexpo.com/prod/specialfins-ltd/product-32773-281630.html) | Custom pockets on the Powerfins. The game shows SpecialFins with open heels and places its fiberglass strip just below the pockets. |
| [FINIS Competitor](https://www.finisswim.com/documents/TechSheets/Competitor_TechSheet.pdf), [Double K Delfit](https://divingkk.net/product/double-k-delfit-monofin/2480/), [WaterWay Glide](https://www.waterwayfins.eu/product/waterway-freediving-glide-fin) and [SpeedFins Hyper Dive](https://speedfins.net/freediving/freediving-monofins/monofin-hyper-dive) | Compare the exposed fiberglass, narrow yoke, long wing and chamfered tips respectively. The club model is fictional. |

After editing gear, run the local preview above, open [the studio sheet](http://127.0.0.1:5099/qa/catalogue.html) in Chromium and save the rendered WebP in `docs/assets`. Inspect the contact shadows and edge clearance. The grid uses the sheet to avoid compiling shaders, generating meshes and encoding images when opening the store. The interactive viewer still renders in real time.

## Checks

- `bun run test` includes mesh measurements, source coverage, salinity ranges, line placement, hand contact, monofin geometry and attached reef life.
- `bun run motion` checks entry framing, orbit clearance, stroke continuity, surface recovery and replays.
- `bun run guide` and `bun run offline` build the standalone versions.

The scenes are entertainment. They cannot establish a route, an access right, current conditions or a safe depth.
