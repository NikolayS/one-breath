# Molokini and Es Vedrà · [#20](https://github.com/NikolayS/one-breath/issues/20)

Compared baseline `ade656d` with `0504b00` on 26 December 2026. All pictures and clips below come from the game. The linked photographs served as visual references only.

## What changed

The original torn edge did not recur in the baseline sample. Two other things stood out at Molokini. Long dark layers ran across most of the cliff and patches of foam stayed in place as the sea moved. The revised ash beds break into shorter ledges with joints, a darker wet foot and ochre stone. A crest now passes along the painted wash. Foam catches light even below a downward-facing ledge. Its maximum reach is still painted. There is no simulation of a wave striking the rock.

Es Vedrà's painted islands and both underwater walls are unchanged. Close views showed some angular folds, especially on Low. The sharp contours followed the geometry as the camera turned. I did not find a persistent stretched row, repeated strip of cloud or new bright cut in the reviewed views. The Blue Water 2 edit still needs separate review.

| Compare the same scene, angle and time | Evidence |
| --- | --- |
| Molokini at 12 s, then a passing swell | [High](molokini-cliff.jpg) · [Low](molokini-swell.jpg) · [5 s before and after, silent](molokini-wash.mp4) |
| Es Vedrà and Es Vedranell | [High and Low](es-vedra-islets.jpg) |
| The moving waterline at 14.33 s | [Landscape](crossing.jpg) · [Molokini portrait](molokini-portrait.jpg) · [Es Vedrà portrait](es-vedra-portrait.jpg) |
| The 8 m lip and 14 m wall at 12 s | [Molokini](molokini-wall.jpg) · [Es Vedrà](es-vedra-wall.jpg) |
| All 32 revised pans in daylight | [20 s silent comparison](islet-orbits.mp4) · Buoy at 0 s, immersion at 5 s, 8 m at 10 s, 14 m at 15 s |

## Es Vedrà in the menu

The card now uses a fresh in-game capture at 1280 × 800. The depth mark sits over the sky on the left. The guide keeps the original proportions.

| View | Narrow | Wide |
| --- | --- | --- |
| Game | [320 px](es-vedra-game-320.png) · [390 px](es-vedra-game-390.png) | [1380 px](es-vedra-game-1380.png) |
| Guide | [390 px](es-vedra-guide-390.png) | [1380 px](es-vedra-guide-1380.png) |

## Render checks

The isolated Chromium renderer used the game's first-person camera, a 30 m CWT demonstration and a synthetic profile. Each build produced 3,840 frames in 32 full pans across the two sites, High and Low, 640 × 360 and 360 × 640, at the buoy, through immersion and at 8 and 14 m. The camera pans by 3° per frame for 120 frames. Each sequence starts at 12 s of scene time. The crossing advances through 0.06–0.86 s of the recorded dive so the waterline remains visible for several frames. Each pan samples a controlled timeline independently of the browser’s frame rate. Camera position, orientation, timing, dive depth and viewport metadata matched across all pairs. I checked contact sheets and close frames visually and compared adjacent-frame brightness across every pan.

For the larger 1280 × 720 views, yaw at the buoy was −1.13 radians at Molokini and −0.34 at Es Vedrà. The close lens used 2.6× zoom and 0.045 radians of pitch. The wide rim used 1.1× and 0.155. The wall pairs used 2.6×, pitch −0.07 and yaw −1.57 at 8 m or −1.90 at 14 m. The two sites' 32 close wall JPG pairs were byte-identical. All 18 Es Vedrà daylight, dusk and low-light comparison frames were also byte-identical. Minor orbit differences remained at that site, with a maximum whole-frame mean absolute channel difference of 0.022 on a 0–255 scale. In each group the maximum share of pixels above 247 luma stayed the same to three decimal places as a percentage. The bright sun remains visible.

The moving wash test in `bun qa/maui.ts` measures actual display pixels over the central 80% of the frame at 12, 13.6, 15.2 and 16 s. It compares the strip immediately above the horizon to rock 7.2% of the picture height above it. Change is the mean absolute luma difference from the first frame, out of 255. A gap is a sampled column with peak luma below 90 in the wash. The test fails on the baseline because the foam barely moves.

| Quality | Wash change, before → after | Rock change, before → after | Gaps, before → after |
| --- | ---: | ---: | ---: |
| High | 3.1 → 23.8 | 1.0 → 0.9 | 0 → 0 of 3,072 |
| Low | 2.7 → 23.0 | 1.0 → 0.9 | 0 → 0 of 2,644 |

Typecheck and nine targeted game tests passed, covering both islands, skylines, three first visits, playback, bright sky and offshore geometry. The separate Es Vedrà High first-visit check also passed. The offshore test logged two Three.js warnings about undefined uniforms in its test materials and passed all 1,296 views.

In a local Bun benchmark with nine alternating pairs after warm-up, median time to paint the Molokini textures once rose from 170 to 181 ms on High and 47 to 49 ms on Low. The shader reuses the existing draw pass and textures. A single muted `qa/first-picture.ts` run reached Molokini in 3.1 s High and 2.5 s Low, and Es Vedrà in 2.8 s High and 2.4 s Low. The longest frame in the next three seconds was 10 ms in each case. These samples do not establish a sustained frame rate or a mobile result. See [#15](https://github.com/NikolayS/one-breath/issues/15) for the integrated timing review.

## Landmark and guide checks

- **Molokini.** [Tom Walsh's photograph of the south side, 2 October 2012](https://commons.wikimedia.org/wiki/File:Molikini_back_side.jpg), shows broken sloping beds, a dark base and irregular surf. The game view is closer and from a different bearing. The slope, joint spacing, line position, wave speed and height are estimates. [Hawaiʻi Division of Aquatic Resources](https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/) confirms the volcanic rim, southern wall below 200 ft, past harvesting and patches of black coral. The [state mooring guide](https://files.hawaii.gov/dlnr/dobor/dum/guides/maui2009.pdf#page=8) shows moorings around the inside and none along the back wall. A [local back-wall description](https://molokinicrater.com/all-about-molokinis-back-wall/) describes a drift dive and reports pyramid butterflyfish and grey reef sharks. These sources do not establish exact shark frequency, the colour of individual coral colonies or a 30 m coral boundary.
- **Es Vedrà.** [Itelchan's photograph from Cala d’Hort, 6 May 2018](https://commons.wikimedia.org/wiki/File:View_of_Es_Vedr%C3%A0_from_Cala_D%27hort_and_flowers.jpg), shows the smaller islet left of the main peak and the notch before the right-hand needle. [David Holderbach's higher viewpoint](https://commons.wikimedia.org/wiki/File:Es_Vedr%C3%A0,_Ibiza_(31239358684)_(cropped).jpg) shows the overlap changing with position. Its camera metadata gives 29 December 2016 and the file description gives 1 April 2017, so I used the 2018 view for the dated comparison. The [Balearic survey](https://www.caib.es/sites/xarxanatura/es/es0000078_es_vedra_-_es_vedranell_lic_zepa/) gives heights of 388 and 104 m. The game draws the nearer, smaller islet on the same projection plane as Es Vedrà, so its drawn height is apparent. The line distance and seagrass lip are fictional.
- **The nearby shoal.** [Sant Josep's La Bota profile](https://www.santjosep.net/en/active-tourism/diving/la-bota-ibiza/) supports a shoal nearly a mile northwest, topping out about 0.5 m below the sea, with a platform near 30 m and bottom near 70 m. [Oceana’s dive account](https://usa.oceana.org/blog/es-vedra-and-sa-bota/) reports larger red gorgonians deeper than 35–40 m. The [Balearic nature reserve leaflet](https://www.illesbalears.cat/sites/espaisnaturalsprotegits/f/487594) dates designation to 2002. The [marine reserve description](https://www.caib.es/sites/reservesmarines/es/descripcian_0_0_0/) identifies red gorgonians as vulnerable. These observations inform the scenery. The game does not reproduce a surveyed underwater route.
