# ABYSS · Freediving simulator

[**Play in your browser**](https://nikolays.github.io/abyss-freedive/) · [**Browse the field guide**](https://nikolays.github.io/abyss-freedive/guide/)

Dive at 69 real-world locations, collect stamps at 26 deep pools, race in a 50 m pool or photograph wildlife on three reefs. Upgrade your equipment with in-game credits. The field guide covers the sites, 568 athletes, 103 equipment brands and 15 disciplines.

A single-player Three.js freediving game for WebGL 2 browsers. The default is a 30 m training dive at Dean’s Blue Hole with manual equalization. Choose **How to play → Watch demo** for an orbiting replay. For a gentle first attempt, enable **Automatic equalization** in Dive setup.

Breathe normally while playing. The game clock, reserve, pressure warnings, buoyancy, stamina, equipment benefits and judging are simplified for play. Never use the game as a dive plan, breath-hold timer or training program. [DAN freediving safety](https://world.dan.org/alert-diver/article/freediving-safety-awareness/)

## Play

- Play online with no installation or sign-in. To run the game locally, use `npm run dev` from this directory using Python 3 and Node.js. Open [the local game](http://127.0.0.1:5088/). There are no npm runtime dependencies.
- To host a copy, serve `docs/` as static files with UTF-8 and JavaScript module support. The modular version needs HTTP. To regenerate **Abyss.html** in the repository root, run `npm run offline`. To set another path, run `node qa/offline.mjs /path/to/Abyss.html`.
- If frame rate drops, choose Balanced or Low in Settings. Use the sound control to enable synthesized cues, water and a configurable depth alarm.
- Saves belong to the browser and origin. The hosted game, local server and standalone file may have independent saves. Some browsers limit file storage or clear private sessions. Up to 15 films and 100 charts are kept. When storage runs low, replay data is discarded first.

## Monofin close-up

[Inspect the PRO Monofin 4X](https://nikolays.github.io/abyss-freedive/#monofin) or open **Gear shop → Monofins**. Drag to rotate the model, choose **Flex** to see the blade bend, or select **Watch a dive** to preview it at Dean’s Blue Hole without spending credits. **Fin** toggles a tracking close-up during monofin replays. Return to the full view to see the line and lanyard.

The 4X uses a hand-built mesh based on [Molchanovs’ regular Carbon model](https://www.molchanovs.com/products/pro-monofin-4x-carbon). Its 70 cm width, 73 cm length and 30° pockets represent one configuration. Other cuts and the simulated blade stiffness are illustrative. The model is original game artwork.

## Controls

| Control     | Action                                                         |
| ----------- | -------------------------------------------------------------- |
| Hold Space  | Begin, then kick, pull, stroke or focus. Release to coast.     |
| E           | Equalize at the gold gauge or respond to a static judge check. |
| T           | Take the tag and turn, push off the wall, or end a swim early. |
| 1, 2, 3     | Remove mask, show OK and give the verbal signal in order.      |
| C           | Switch between tracking, chase and first-person views.         |
| Pointer     | Drag to orbit, scroll to zoom, double click to center.         |
| P or Escape | Pause or resume.                                               |
| M           | Toggle audio while playing.                                    |

Touch controls follow the phase of the dive. The speed control changes the game clock. The surface protocol lasts 15 real seconds while active. The controls for each replay include a scrubber, playback speed, camera switch and jump to the turn or midpoint.

## Destinations

**All sites** opens the destination picker. Use the shortcuts for Dahab, the Bahamas, Florida, San Diego, Tulum or Cancún. Search accepts alternative spellings such as “Deans Blue Hole” and “Cancun cenotes”. Use the water-type filter to narrow the selection.

Choose the place label above the title to see the location source, conditions and **Preview**. Each preview plays a sample 3D dive. It leaves the saved event and target unchanged and earns no credits. Use **Turn** in a depth preview to see the bottom plate, then drag to orbit the swimmer.

| Region                     | Featured venues                            |
| -------------------------- | ------------------------------------------ |
| Bahamas                    | Dean’s Blue Hole                           |
| Dahab                      | Blue Hole and Lighthouse Bay               |
| San Diego                  | La Jolla Cove and La Jolla Shores          |
| Florida                    | Blue Grotto, Devil’s Den and Spiegel Grove |
| Tulum                      | Angelita, El Pit and Carwash               |
| Puerto Morelos near Cancún | Zapote and Kin Ha                          |

**Deep pools** opens the indoor passport. Filter by recent openings, region, 40 m and deeper or stamp status. Sort by depth to compare the published depth with the playable line. Each first white card at a new indoor venue adds 125 credits. Completing the set adds another 1,000 credits. Existing stamps count toward completion. The bonus applies to newly earned stamps.

The 26 indoor depth pools include the 2026 launches in Hainan, Shenzhen and Shanghai. The November C-41 event and the Shanghai trial operations are identified as such. Jiande’s X·Water appears with its September 2025 launch. The game uses nominal depths, including the 42 m headline figure in the [Hangzhou account](https://www.ehangzhou.gov.cn/2025-09/11/c_294981.htm) and the Brussels operator’s [33 m designation](https://www.nemo33.be/home3.asp?ClubID=677&LG=EN). Numbers in other publications can differ. The two unconfirmed projects at the bottom of the list do not count toward the passport.

A first white card at a real location earns a stamp in **Logbook → Passport**. The passport shows your best depth there, including white cards saved by earlier versions. The fictional competition pool is separate. Only the three photography reefs have free swimming. Other venues use line or pool events.

## Game modes

- Depth includes CWTB, CWT, FIM and CNF plus VWT, NLT and Skandalopetra exhibitions. A labeled line, plate, tag, lanyard and safety diver appear in the 3D scene.
- Pool includes DYNB, DYN, DNF, STA and 2, 4, 8 or 16 lengths of 50 m. Speed events allow recovery at the wall while the timer runs. In static events, manage the on-screen focus gauge while breathing normally.
- Choose a club or pro pacer in the next lane, race the fastest retained white-card replay for that distance, or swim solo. A race bonus requires a faster finish and a white card.
- Logbook contains the 10-stage World tour. Each first clear pays a bonus and adds one percentage point of game efficiency up to 10%.
- Three multi-event championships sit under Logbook → Cups. Earn a white card in each event in Competition or World tour. Depth and Pool count your best points, while Speed counts your fastest time in each event. Receive each medal bonus once, including any lower tiers you skipped.
- The shop uses game credits only. Search for a model or brand, compare it with the current kit, and buy once to equip it. Equipment bonuses activate by event. Some cosmetic items reward additional credits. Product images are illustrative and game values have no relationship to actual product performance, price or availability.

## Tune kit

In Gear shop → Tune kit, drag the animated swimmer to rotate. Toggle between your current fin sets. Test the simulated 25 m dive at Dean’s Blue Hole or Lake Taupō. Both comparisons use the same input sequence. Times and remaining reserve are compared with the same equipment at standard settings. Blade stiffness, suit thickness, trim and accent colors persist with **Save tuning**. Test location and event do not change your next dive.

## Explore

Choose one of three reef environments. Photograph nine subjects for up to 27 stars. Center the animal, give it space, and wait for a broadside view. A new star is worth 90 credits. The album keeps a JPEG for each subject in browser storage when available. Select a photo and use **Save JPEG** for a copy outside the game.

| Control        | Action                                         |
| -------------- | ---------------------------------------------- |
| W or Space, S  | Swim forward or back up.                       |
| Drag or arrows | Steer. A and D also turn.                      |
| Q or E         | Rise or descend.                               |
| T or N         | Toggle tracking or switch to the next subject. |
| Z or scroll    | Zoom the camera.                               |
| F              | Photograph the best-framed subject.            |
| C              | Switch between the camera and a trailing view. |
| R              | Return to the surface for a reserve refill.    |
| P or Escape    | Pause or resume.                               |

Encounters, reef geometry and wildlife routes are fictional. Explore is a game mode and does not predict sightings or actual conditions.

## Scope and sources

The game includes 69 real-world destinations and one fictional competition pool. These are artistic interpretations with generated scenery, shared environments and procedural 3D geometry. Water conditions and line limits are game settings. The presence of a location in the game does not establish real-world access or permission to dive there. The avatar, pacer, safety swimmer, tour and jokes are fictional. Real athlete names appear in the text archive. There is no endorsement by any brand, athlete or federation.

The Field guide and Records screens contain per-entry links. The records snapshot includes selected senior AIDA and CMAS results reported through 8 December 2026. Unconfirmed ratification is flagged. The athlete and brand directories are curated. No automatic feeds are used.

In **Field guide → Dive sites**, search site descriptions, stories and local names. **Details** opens a second story and, where available, related athlete profiles and regional records. Regional results tell you the reported location. They do not imply the record was on the exact in-game line.

In **Records → Athletes**, each of 568 entries includes a linked mark and a career or event note. Some notes draw on multiple performances in one results file. Record holders have linked history, including provisional and earlier marks. In **Field guide → Brands**, 103 brands have two sourced notes and a link to their in-game gear. Model references can include archival gear.

Run `npm run guide` to create a separate searchable, printable **Abyss-Field-Guide.html** alongside the offline game. This file works without WebGL and does not read saved progress. Both standalone files work locally. External reference links need a connection.

- [CMAS results](https://www.cmas.org/freediving/results.html)
- [CMAS rules](https://www.cmas.org/freediving/how-to-regulations.html)
- [Molchanovs record compilation](https://www.molchanovs.com/blogs/latest/current-cmas-and-aida-freediving-world-records)
- [DeeperBlue record compilation](https://www.deeperblue.com/freediving-world-records/)
- Three.js r180 and Manrope are bundled with their license files under `docs/assets/`. WebP artwork was generated for the game. Sound is synthesized locally.

## Publishing

GitHub Pages serves the `docs/` folder on `main` with `.nojekyll`. The game and [guide](https://nikolays.github.io/abyss-freedive/guide/) share the same data and artwork. Push the tested source to `main` to update both. The standalone files are optional local exports and are excluded from Git.

## Development checks

- `npm test` exercises simulation outcomes, maximum targets, inventory, races, replay positions, local storage, kit trials, cup payouts, reef movement, photography, destination filters, venue geometry and all 70 preview dives. It also exercises every profile and site card, checks reference URL syntax and tests first-stamp and completion payouts. Monofin checks cover blade span, arc length under load, stroke alignment at both ankles and switching gear.
- `npm run motion` checks the animated mesh for invalid values and frame-to-frame discontinuities across stroke styles, including transitions into surface signaling.
- `node qa/check.mjs --matrix` prints the gear and pacing comparison.
- `node qa/season.mjs 3450 /tmp/abyss-season.ndjson` runs a real-time series at varied frame rates. It reloads the engine between trials, checks numerical bounds and reports results. Advanced attempts deliberately include underpowered kits.
- `node qa/circuit.mjs 3605 /tmp/abyss-circuit.ndjson` runs a separate real-time tour and progression test. It exercises the 3D rig at varied frame rates, upgrades gear, saves the simulated profile in memory and measures replay error. The long tests do not access player saves.
