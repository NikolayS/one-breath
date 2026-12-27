# Offshore relief

The terrain around each game line is an original interpretation of a regional feature. Distances, angles and line positions are composed for the game. They cannot be used for navigation or dive planning.

| Venue | Reference | What to check in replay |
| --- | --- | --- |
| Soufrière | [Soufrière Scotts Head Marine Reserve site descriptions](https://www.ssmrdominica.com/dive-sites-in-the-ssmr/) | The second pinnacle rises above a low volcanic saddle. |
| Panglao | [Bohol Tourism Profile, Doljo Point and neighbouring reefs](https://ppdo.bohol.gov.ph/ppdofiles/Profile/SocioEconomicProfile/EconomicDevelopment/TourismProfile2025.pdf#page=140) | An overhang breaks the light at the reef edge. |
| Camotes | [Tulang Diot at PADI](https://travel.padi.com/dive-site/philippines/tulang-diot/) | A limestone platform slopes toward a wall. |
| San Andrés | [UNESCO Seaflower Biosphere Reserve](https://www.unesco.org/es/mab/mangres-colombia) | Three coral terraces step down across an open channel. |
| Cebu | [Scotty’s Mactan reef description](https://www.divescotty.com/scuba-diving/shangri-la-marine-sanctuary.php) | Two reef buttresses frame a gully. |
| Barracuda Lake | [Coron limestone formations](https://www.puertoparrot.com/dive-sites/busuanga-coron/3636) | Fluted limestone rises on the far side. The shared photographic lake backdrop is suppressed. |
| Tenerife | [La Rapadura basalt formations](https://www.hellocanaryislands.com/dive-points/tenerife/scuba-diving-in-la-rapadura/) | Look for groups of basalt columns at different heights. |
| Molokini | [Hawaiʻi Division of Aquatic Resources](https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/) and [the back wall](https://molokinicrater.com/all-about-molokinis-back-wall/) | The outer face drops beneath a volcanic lip. Rotate toward the blue side to see the edge of the formation. |
| Es Vedrà | [La Bota, off Es Vedrà](https://www.santjosep.net/en/active-tourism/diving/la-bota-ibiza/), [Oceana’s dives at Es Vedrà and Sa Bota](https://usa.oceana.org/blog/es-vedra-and-sa-bota/) and [the marine reserve](https://www.caib.es/sites/reservesmarines/es/descripcian_0_0_0/) | Seagrass ends at the lip of a pale limestone wall. A platform stands out near 30 m and red gorgonians begin below 35 m. |

Run `bun qa/offshore.ts` for both mesh budgets. It checks that the geometry stays submerged and clear of the line, that each of the 216 Molokini blocks touches the wall and that wide orbits retain the diver’s framing without rock intersections. Also compare the descent and first ascent around 7–10 m with a portrait and a landscape viewport. The athlete should remain legible against the far wall.

For attached growth compare short ribbons in Malta with the broader leaves in freshwater, and compare plate colonies with rounded massive corals. The [Mediterranean seagrass distribution study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4516961/) informed the regional habitat. Leaf dimensions and coverage are artistic choices.

## Matching the two painted shores

- At Molokini, compare the broken, sloping ash beds, dark wet foot and patches of white water in [Tom Walsh’s south-side photograph from 2 October 2012](https://commons.wikimedia.org/wiki/File:Molikini_back_side.jpg). The viewpoint, distance, cracks and swell are estimates. [Hawaiʻi’s mooring guide](https://files.hawaii.gov/dlnr/dobor/dum/guides/maui2009.pdf#page=8) records no moorings on the back wall.
- Compare the low islet on the left, the gap and the notch before the right-hand needle with [Itelchan’s photograph from Cala d’Hort on 6 May 2018](https://commons.wikimedia.org/wiki/File:View_of_Es_Vedr%C3%A0_from_Cala_D%27hort_and_flowers.jpg). The [Balearic survey](https://www.caib.es/sites/xarxanatura/es/es0000078_es_vedra_-_es_vedranell_lic_zepa/) gives heights of 388 m for Es Vedrà and 104 m for Es Vedranell. The game gives the nearer islet a larger apparent height on a common projection plane.

With Chromium available, run `bun qa/maui.ts` to compare the moving wash with the stationary rock at both quality settings. Run `bun qa/ibiza.ts` for the close wall check. Pan through 360° in portrait and landscape at the buoy, at immersion and at 8 and 14 m. Watch for sudden bright cuts at the waterline and for surface detail that stretches across folds as the wall turns away.
