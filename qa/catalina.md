# Casino Point · Avalon Underwater Park

[Start at the buoy](https://nikolays.github.io/one-breath/#surface-39?code=CWT&target=10) · [Bring a camera](https://nikolays.github.io/one-breath/#swim-39) · [Open the field notes](https://nikolays.github.io/one-breath/#info-39)

![The Casino, staircase and dive flag from the buoy](../screenshots/catalina-day.jpg)

## From water level

Look left from the staircase toward the breakwater and the moorings. Look right toward Descanso. Change the target from 10 m to 20 m and compare the gaps between the railings with the width of the ballroom. A nearby railing shifts more than a distant hillside as the swimmer moves.

The [Casino’s history and photos](https://www.lovecatalina.com/things-to-do/historic-landmarks/catalina-island-casino/) guided the tiled roof, lookout, flags, pillars and open arches. The [dive park layout](https://scubabydesign.com/visiting-casino-point/casino-point-dive-park/) and [description of the site](https://cadivingnews.com/dive-spots/avalon-underwater-park-at-casino-point/) informed the buoy boundary and the stairs. The red daymark and four-second flash come from the [US Coast Guard Light List, volume VI, entry 2620](https://www.navcen.uscg.gov/sites/default/files/pdf/lightLists/LightList_V6_2025.pdf#page=18).

The [Casino](surface-art.md#casino-pointwebp) and [the two sides of the bay](surface-art.md#avalon-baywebp) use generated panoramas at different distances. Three.js draws the concrete treads, rails, moving flag, breakwater, flashing light and bobbing markers in one mesh. The same mesh appears in the water reflection. The night scene adds light under the arcade and along the edge of the roof.

| Earlier view | Mobile game | Low light |
| --- | --- | --- |
| [Old horizon](../screenshots/catalina-before.jpg) | [At the buoy](../screenshots/catalina-entry.jpg) | [The ballroom](../screenshots/catalina-night.jpg) |

## Following the line

The [California Department of Fish and Wildlife](https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point) describes a no-take conservation area with rocky reef and kelp extending a little beyond 70 feet. The game offers 10, 15 and 20 m lines.

| Game line | Landmark | Reference |
| --- | --- | --- |
| [10 m](https://nikolays.github.io/one-breath/#surface-39?code=CWT&target=10) | [Bronze memorial on the boulder](../screenshots/catalina-memorial.jpg) | [Catalina Divers Supply](https://www.catalinadiverssupply.com/post/there-s-a-new-cousteau-in-town) describes the plaque at roughly 40 feet and its replacement in 2020. The in-game plaque has a simplified inscription. |
| [15 m](https://nikolays.github.io/one-breath/#surface-39?code=CWT&target=15) | [Ribs and viewing wells below the plate](../screenshots/catalina-wreck.jpg) | [California Diving News](https://cadivingnews.com/dive-spots/avalon-underwater-park-at-casino-point/) describes glass-bottom boat remains in about 60 feet of water. |
| [20 m](https://nikolays.github.io/one-breath/#surface-39?code=CWT&target=20) | The outer rocky patch gives way to deeper sand. | The broad habitat follows the [state overview](https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point). The bottom contours are procedural. |

The park has been compressed to keep the landmarks within a single scene. The line moves 13 game metres offshore for each 5 m of added depth. The bathymetry, visibility, animal paths and distances are artistic approximations. Never use this scene to navigate or plan a dive.

## Photography swim

The free camera uses the same terrain as the 10 m line. Pick **Photograph wildlife** on the Casino Point menu. Use **Next subject** to cycle the three encounters. Release **Swim** to coast, keep the animal in frame and watch for **Ready**. A quiet photo adds a [field journal](https://nikolays.github.io/one-breath/#explore/journal) sighting. The [album](https://nikolays.github.io/one-breath/#explore/album) saves the best shot locally when storage is available.

| [Giant sea bass](https://nikolays.github.io/one-breath/#swim-39?subject=0) | [California sheephead](https://nikolays.github.io/one-breath/#swim-39?subject=1) | [Bat ray](https://nikolays.github.io/one-breath/#swim-39?subject=2) |
| --- | --- | --- |
| ![Spotted bass passing kelp](../screenshots/catalina-bass.jpg) | ![Male sheephead in profile](../screenshots/catalina-sheephead.jpg) | ![Ray above the sand](../screenshots/catalina-ray.jpg) |
| [UCSB spot patterns](https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp) | [Monterey Bay Aquarium species guide](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead) | [Diving Catalina](https://divingcatalina.com/scuba-tours/bat-ray/) |

## Small animals on the rocks

At 10 or 15 m, or in the photo swim, look along the ledge for a California spiny lobster. Its long antennae move independently. The [National Park Service photograph](https://www.nps.gov/chis/learn/nature/california-spiny-lobster.htm) shows the banded tail and striped walking legs. A rock crab, bat stars, red urchins and purple urchins share another patch of reef. These small animals are scenery. The three journal subjects remain the same.

## Repeatable checks

- **bun qa/california-benthos.ts** checks scale, substrate contact and species placement at both mesh budgets.

- `bun qa/casino-point.ts` checks texture readiness, all 14 treads, three handrails, flag, light and marker clearance, as well as a single indexed mesh at both quality settings.
- `bun qa/catalina-bed.ts` samples 3,456 turn views and 2,016 free-camera paths. The geometry suite includes a 5 m stress case in addition to the selectable lines.
- `bun qa/catalina-life.ts` traces the patrols over two minutes at each line depth, with both mesh budgets and repeated replay seeks.
- `bun qa/reef.ts` tests all 15 subjects, the daily rotation, animal clearance, zoom and quiet shots. `bun qa/routes.ts` checks shareable links for all three subjects at each site.
- In a fresh profile open [Casino Point](https://nikolays.github.io/one-breath/#site-39), use **Photograph wildlife**, wait for [the ready ring](../screenshots/catalina-camera.jpg), take a photo and cycle through both remaining subjects. Confirm the URL changes each time. Return to Explore, reload the journal, and check the saved photo in the album. Repeat from the site details and rotate at the buoy.
