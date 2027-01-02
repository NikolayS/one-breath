# One Breath · Player handbook

[Back to the project](README.md) · [Controls](#controls) · [Surface swimming](#swim-at-the-surface) · [Your first dive](#a-full-dive) · [Other divers](#other-divers-and-night-dives) · [Deep dives](#deep-dives) · [Pool turns](#pool-starts-and-turns) · [Equipment](#tune-kit) · [Sources](#scope-and-sources) · [Development](#development-checks)

[**Play in your browser**](https://freediver.dev/) · [**Browse the field guide**](https://freediver.dev/guide/) · [Source on GitHub](https://github.com/NikolayS/one-breath)

Dive at 70 real-world locations, collect stamps at 26 deep pools, race in a 50 m pool or photograph wildlife at five free-swim sites. Upgrade your equipment with in-game credits. The field guide covers the sites, 571 athletes, 103 equipment brands and 15 disciplines.

A single-player Three.js freediving game for WebGL 2 browsers. The default is a 10 m bifins training dive at Dean’s Blue Hole with manual equalization. Choose **How to play → Watch demo** for an orbiting replay. For a gentle first attempt, enable **Automatic equalization** in Dive setup.

Breathe normally while playing. The game clock, reserve, pressure warnings, buoyancy, stamina, equipment benefits and judging are simplified for play. Never use the game as a dive plan, breath-hold timer or training program. [DAN freediving safety](https://world.dan.org/alert-diver/article/freediving-safety-awareness/)

## Share a link

Start with [a 10 m bifins session](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=AIDA) or view [your training goals](https://freediver.dev/#logbook/training). For a more advanced target, open [Angelita at 40 m with a monofin](https://freediver.dev/#setup?site=2&code=CWT&target=40&system=AIDA) or [a 75 m CMAS dynamic](https://freediver.dev/#setup?site=4&code=DYN&target=75&system=CMAS). Change the site, discipline, light, mode or protocol and choose **Copy link** at the bottom of Dive setup. The recipient can review the attempt before starting. Their equipment and local weather choices stay their own. Personal pacer replays open as solo attempts on shared links.

Choose **Copy link** on a record list, athlete profile or piece of equipment. The address includes the current search and filters. For example, open [women’s AIDA constant weight](https://freediver.dev/#records?discipline=CWT&federation=AIDA&division=F), [Alexey Molchanov](https://freediver.dev/#athlete/alexey-molchanov) or [a monofin](https://freediver.dev/#monofin).

Copy the address as you navigate. Try [Records](https://freediver.dev/#records), [Athletes](https://freediver.dev/#records/athletes), [Gear shop](https://freediver.dev/#shop), [your equipped gear](https://freediver.dev/#shop/equipped), [Dive shops and communities](https://freediver.dev/#guide/communities) or [Deep pools](https://freediver.dev/#guide/pools). Links open the same section on another device. Your credits, selected kit and logbook stay in your browser.

[La Jolla Cove](https://freediver.dev/#site-30) includes a second [offshore viewpoint toward Children’s Pool](https://freediver.dev/#site-70). Both count as one passport stamp. The [City of San Diego](https://www.sandiego.gov/lifeguards/beaches/pool) describes the separate beach and its seasonal access restrictions.

The local seafloor chart in Dive setup and [Shores site details](https://freediver.dev/#info-31) uses the [NOAA San Diego coastal elevation model](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem%3A3542). The game samples a historical grid about 10 metres apart. Deeper targets move the simulated line from the shelf toward the canyon. These are approximate game positions with invented smaller features. Never use them to navigate.

## Field studies

In site details, open **Field study · What to look for** to compare the scene with its sources. Try [La Jolla Shores](https://freediver.dev/#info-31), [Angelita](https://freediver.dev/#info-2), [Dahab](https://freediver.dev/#info-1) or [Y-40](https://freediver.dev/#info-15). The same observations are searchable in the [field guide](https://freediver.dev/guide/).

Compare the [Molchanovs CORE](https://freediver.dev/#gear/10-2) from the top, side and base. Choose **See it on the water** to watch the same float with the swimmer before spending credits. The game uses the [published cover dimensions](https://www.molchanovs.com/products/core-freediving-buoy) with its own markings and simulated handling.

The [field study checklist](qa/field-study.md) links to the review scenes and explains how to check scale, lighting, movement and gear contact. Run `bun run study` to list evidence by venue and item.

**Reading the water**. Look for the ribbons of grass on the Mediterranean shelves, then try [Amed](https://freediver.dev/#surface-28?code=CWT&target=20) for dark volcanic rock and plate corals. In [La Jolla Cove](https://freediver.dev/#surface-30?code=CWT&target=15), sheephead forage under the kelp. The [Shores](https://freediver.dev/#surface-31?code=CWT&target=10) have sand dollars and a hazy green canyon instead. The site guide links observations to sources. Animal visits, water colours, colony locations and shoreline relief are artistic reconstructions. They do not predict conditions.

| [Dahab · hawksbill over the saddle](https://freediver.dev/#ascent?site=1&code=CWT&target=30&system=AIDA) | [West Bay · spotted eagle ray](https://freediver.dev/#ascent?site=3&code=CWT&target=30&system=AIDA) | [Dean’s · two safety divers](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA) |
| --- | --- | --- |
| ![Turtle silhouetted against the light above the diver](https://freediver.dev/screenshots/dahab-hawksbill.jpg) | ![Eagle ray beside the reef wall](https://freediver.dev/screenshots/west-bay-ray.jpg) | ![Scooter pilot and second escort on either side of the line diver](https://freediver.dev/screenshots/deans-safety.jpg) |

Drag the replay slider back to about nine seconds for the reef scenes. At Dean’s, jump to the last 20 seconds and look to the right of the line.

### An afternoon at Dean’s

Open the [daylight competition](https://freediver.dev/#surface-0?code=CWT&target=20&mode=Competition&system=AIDA&light=Daylight). The orange float is yours. Look for the yellow float in the distance. Three divers share the warm-up line, and on higher detail settings a fourth holds a camera in the water. Come back at night and that line is quiet.

In the [replay](https://freediver.dev/#ascent?site=0&code=CWT&target=30&system=AIDA), orbit toward the ledges. The pale trails are [sand spilling from the rim](https://www.youtube.com/watch?v=pYrT0KFPFmo). A release starts up on the shelf and breaks into narrow strands. A little dust hangs below the lip after the sand stops.

[Look through the diver’s mask at 19.4 m](https://freediver.dev/#ascent?site=0&code=CWT&target=30&system=AIDA&at=14&pause=1&view=first). The white 20 m tag is upside down. Look past it for the silver flanks of [Atlantic tarpon](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/tarpon/). Press Play to watch the school pass the line.

[Vertical Blue’s site notes](https://verticalblue.net/deans-blue-hole) describe the chamber, the fish and a 10–50 m visibility range. The game invents the timing of each sand release and wildlife encounter. The [green moray](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/green-moray/) tucked into the west ledge and [yellowtail snapper](https://www.fisheries.noaa.gov/species/yellowtail-snapper) near the shelf are Caribbean species chosen for the scene.

## Twelve stops along the line

Each link opens a paused side view. Press play to watch the encounter, or drag to look around. For a closer look at the references, open **Field study** in the site details.

| Watch | What to look for |
| --- | --- |
| [Panglao](https://freediver.dev/#ascent?site=8&code=CWT&target=20&system=AIDA&at=4.6&pause=1&view=side) | Silver baitfish above the fusiliers |
| [Lighthouse Bay](https://freediver.dev/#ascent?site=9&code=CWT&target=20&system=AIDA&at=7.1&pause=1&view=side) | A school crossing the training line |
| [Barracuda Lake](https://freediver.dev/#ascent?site=21&code=CWT&target=20&system=AIDA&at=7.8&pause=1&view=side) | A shimmer on the limestone as the water warms |
| [Amed](https://freediver.dev/#ascent?site=28&code=CWT&target=20&system=AIDA&at=10.3&pause=1&view=side) | Garden eels in a pocket of black sand |
| [Koh Tao](https://freediver.dev/#ascent?site=29&code=CWT&target=20&system=AIDA&at=9.5&pause=1&view=side) | Barracuda by the granite blocks |
| [El Pit](https://freediver.dev/#ascent?site=35&code=CWT&target=30&system=AIDA&at=30.8&pause=1&view=side) | A branch breaks the surface of the cloud |
| [Great Blue Hole](https://freediver.dev/#ascent?site=42&code=CWT&target=50&system=AIDA&at=46&pause=1&view=side) | Stalactites under the shelf |
| [Manta Point](https://freediver.dev/#ascent?site=43&code=CWT&target=20&system=AIDA&at=7.1&pause=1&view=side) | A manta slows over the cleaning station |
| [Moalboal](https://freediver.dev/#ascent?site=44&code=CWT&target=20&system=AIDA&at=5.4&pause=1&view=side) | The sardines fold back on themselves |
| [Shark Reef](https://freediver.dev/#ascent?site=45&code=CWT&target=20&system=AIDA&at=10.4&pause=1&view=side) | Bohar snapper above the drop |
| [Blue Corner](https://freediver.dev/#ascent?site=46&code=CWT&target=30&system=AIDA&at=13.5&pause=1&view=side) | Barred barracuda holding in the current |
| [Cabo Pulmo](https://freediver.dev/#ascent?site=47&code=CWT&target=20&system=AIDA&at=7.9&pause=1&view=side) | Jacks turning in a tapering column |

The game stages each encounter. A school’s size, a shark’s route or a gap in the reef describes the scene in One Breath. It can’t predict what you’ll see in the water.

## Weather, cameras and reports

The first dive uses the site's usual visibility. Later visits to Dean’s, Dahab’s Blue Hole, Angelita, La Jolla Cove, La Jolla Shores, Children’s Pool offshore, Casino Point and the twelve stops above vary with your logbook. **Simulated** means the game picked the value. Your visibility estimate takes priority. Changing fins at the float keeps the same water. Replaying a logged dive restores that visit, even after you’ve gone back on a different day.

Open [Shores conditions](https://freediver.dev/#conditions-31), [Dahab](https://freediver.dev/#conditions-1) or [Catalina](https://freediver.dev/#conditions-39). **Use current weather** requests public data for the selected venue. All 45 outdoor views have regional weather. The 34 marine views also request waves and water temperature. Indoor pools stay independent. The game sends the approximate venue coordinates, never your location or the text of a report.

The sky and surface respond to cloud cover, rain, wind, wave direction and period. The camera and float move together on a scaled version of the swell. The regional models cannot resolve every cove, coral barrier or sheltered hole. The numbers are for gameplay. **Reset** restores the venue’s default scene. Fresh data can be reused for 15 minutes, expires after two hours and never changes a dive in progress. A replay keeps the numeric settings recorded at the start.

- [Open-Meteo weather](https://open-meteo.com/en/docs) and [marine predictions](https://open-meteo.com/en/docs/marine-weather-api) use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Marine inputs include Copernicus Marine Service data. Values are adapted for rendering. This free game uses the [noncommercial service](https://open-meteo.com/en/terms).
- At the three San Diego views, [NOAA La Jolla station 9410230](https://tidesandcurrents.noaa.gov/stationhome.html?id=9410230) supplies pier wind and water temperature when available. [Scripps Nearshore CDIP 201 via CeNCOOS and NOAA](https://erddap.cencoos.org/erddap/info/edu_ucsd_cdip_201/index.html) provides significant wave height, mean period and direction. The game prefers a fresh sample with passing quality flags and falls back to the marine model. Wave motion is scaled for the camera and the shelter at each venue.
- [PierViz](https://coollab.ucsd.edu/pierviz/) is the underwater camera at Scripps Pier. Use the [piling diagram](https://coollab.ucsd.edu/pierdistances/) to estimate visibility only when the picture is current. [Scripps surface views](https://scripps.ucsd.edu/piercam) show surf and the shoreline. If the underwater stream is unavailable, **Restore site visibility** clears a previous estimate while keeping your water temperature and wave settings.
- **Local sources** includes [Just Get Wet’s San Diego reports](https://justgetwet.com/blogs/dive-reports-and-conditions). Check the location, date and actual observations first. A new report page may be waiting for its first readings. Paste a recent observation or edit the fields directly, check the numbers, then choose **Apply estimate**. The game converts feet and Fahrenheit and uses the midpoint of a range. Only the reviewed numbers override the model. Pasted text stays on your device.

The time of each public reading is shown in UTC. An estimate displays the time you entered it. Fragments like `#conditions-31` link to the venue, without private settings or submitted text. A failed connection leaves the game playable.

Run `bun run check:conditions` for an optional network check of camera and report pages, La Jolla references, and model and station readings. It checks the page containing the PierViz player. A successful page response cannot establish that the picture is moving or that a report is current.

## Swim at the surface

[Join the buoy at Cenote Angelita](https://freediver.dev/#surface-2). Before **Take one breath**, tap **CWTB**, **CWT**, **CNF** or **FIM** directly, even while reclined. [Open Angelita in FIM at 10 m](https://freediver.dev/#surface-2?code=FIM&target=10). The address updates when you change discipline or depth at the buoy.

Tap **Depth & gear** or press **D** for the target, all disciplines and equipment. Choose bifins, a monofin or no fins, then pick a model you own. Removing fins clips them to the buoy. The dive line, plate, stroke and equipment update together. A different target or discipline on a World tour stage starts a training dive.

The **Lanyard** row previews where the cable will attach. The game uses a wrist cuff for CWT and CWTB, an ankle cuff for FIM and a separate waist harness for CNF. These choices draw on the [Molchanovs equipment guide](https://oceansailing.meder.hu/wp-content/uploads/2025/09/szabadtudos_merules.pdf#page=107) and [Octopus CNF harness](https://www.octopusfreediving.com/products/red-cnf-lanyard-100cm). Exhibition dives keep the wrist cuff. Pool events and detached swims have no line connection.

During a surface swim you can plan a change and select **Return to buoy & apply**. The swimmer returns for the gear before the switch. In the competition pool, use **Dive & gear** for distance or time and collect gear at the wall.

**Using a nose clip** — Open **Depth & gear → Face gear**, select the free [Club fluid goggles](https://freediver.dev/#gear/2-29) and apply. The [standard clip](https://freediver.dev/#gear/6-0) comes with it. You can also select an owned clip. The avatar keeps both hands free while you tap **Equalize**. Mouthfill and EQ limits still apply. Choose a mask to switch back to the hand pinch. The pool defaults to swim goggles and a clip.

The game distinguishes a covered nose, [fluid goggles](https://www.octopusfreediving.com/products/clear-fluid-googles-1) and the [flat lens and membrane design](https://www.hektometer.com/faq). The 3D fittings are approximations. In AIDA mode the first button changes from **Nose clip** to **Goggles**. Tap it once for each item. Clip bonuses apply only in the pool and EQ bonuses only at depth.

Select **Recline** or press **R** for a face-up rest against the buoy. **Sit up** returns you to the upright position. You can also start a dive directly from the rest pose. The diver returns upright during the countdown.

Select **Snorkel** or press **S** to float face down. The free Open tube works immediately. Equip another model in the [snorkel shop](https://freediver.dev/#shop/snorkels) to change the tube. Press **C** to cycle to the view through the mask. Choose **Head up** to sit upright. Starting a dive lifts the head and releases the mouthpiece before the final breath. Neither rest pose grants a reserve bonus.

You can also snorkel in a surface swim. Keep the tube in as you leave the buoy or toggle it while moving. In the competition pool, leave the wall first. Returning to the wall ends snorkeling.

Choose **Leave buoy** at any depth venue or **Free swim** in the competition pool. Hold **Swim** and slide your thumb left or right to steer. Dragging across the water turns the same way in both cameras. On a keyboard, hold **W** or **Space** and steer with **A** and **D**. Use **Back to buoy** or **T** to return. The dive clock, reserve and points stay unchanged.

Watch the ripples left by your hands as you turn. The swimmer shortens the inside stroke and tucks the fins near the line. A swim starts facing out to sea. At La Jolla Cove, the Shores, Children’s Pool and [Casino Point](https://freediver.dev/#float-39), turn back past the buoy to swim up to 32 m toward the beach. Sand, bluffs and palms slide past each other on painted layers at estimated distances. Scripps Pier and the Casino are 3D shapes. The beach draws near faster than the metres you swim.

Tap **Cruise** or press **G** to swim hands-free. Tap **Stop** to coast. On the [La Jolla Shores surface swim](https://freediver.dev/#float-31), a continuous swim curves along the edge of the playable area. You can steer through the turn. The readout under the site name shows distance from the buoy, total distance swum and speed. In the jungle basins, hold **Swim** to approach the bank or Steve’s log and stop there, or choose **Cruise** to follow the shoreline. In the competition pool, Cruise turns at both walls.

Tap the eye or press **C** to see through the mask at water level. Tap the camera or press **C** again to follow the swimmer. Open **Photo mode** to orbit the swimmer or look around through the mask. Closing photo mode restores the swim heading. In [Cenote Angelita](https://freediver.dev/#float-2), look on the fallen tree for Steve, a fictional sleeping crocodile.

At Angelita, [El Pit](https://freediver.dev/#float-35), [Carwash](https://freediver.dev/#float-36) and [Zapote](https://freediver.dev/#float-37), the jungle edge has a 3D shoreline. Under the site name you’ll see the distance to the bank ahead or to Steve’s log. At Angelita, swim straight ahead to see Steve or turn to either side of the log to explore the roots. Release **Swim** to glide and tread water. The banks and distances are built for the game and approximate the scenery.

### Snorkel over a Red Sea reef

Start at [Sharm El Sheikh](https://freediver.dev/#float-24), [Shark Reef](https://freediver.dev/#float-45) or [Dahab’s Blue Hole](https://freediver.dev/#float-1). Tap **Snorkel** or press **S**, then hold **Swim**. The prompt names the next animal with its distance and direction. The readout under the site name gives the distance to the reef, then counts the kinds you have seen. **Head up** brings your view back above the water.

Stop beside a lionfish or a moray and the view moves in for a closer look. It returns to your swimmer with the next stroke.

At Sharm and Shark Reef, the reef top lies just under the surface about 7 m from the buoy. Look for a lionfish hovering beside the coral, a giant moray at its hole, a cloud of orange sea goldies, a pair of bluecheek butterflyfish and rusty parrotfish on their rounds. The Blue Hole swim leads to a lionfish, a giant moray and sea goldies on the Saddle, 4–6 m down, where they look smaller from the surface. The small fish slip into the coral as the light goes.

At [Lighthouse Bay](https://freediver.dev/#surface-9?code=CWT&target=40), the lionfish and morays live near the bottom of a 40 m dive. To photograph them, open [Coral garden](https://freediver.dev/#swim-9?subject=3) in Explore.

## A full dive

In the upper right, the pink heart shows your simulated diver’s beats per minute. The aqua lungs show breaths per minute during preparation and recovery. The lungs disappear during a breath hold. Both readings work with the sound off.

**Tap the heart or press I** at the buoy or during a dive to switch between **Simple** and **Expert**. You can also choose **Dive display** in Pause or Settings. Your browser remembers that choice independently of the home screen and dive setup.

Simple keeps the main readings, warnings and dive controls. Expert adds speed, effort, air volume, CO₂ urge and reserve use per second. On the line, watch the temperature through a thermocline and the buoyancy reading change from positive (↑) to negative (↓). In the pool, look for lap progress and trim. Switching displays leaves the simulation and equalization settings alone.

Select **Start dive** to join the safety swimmer at the surface. Drag in any camera view to look around and stay at the surface for as long as you like. **Take one breath** starts the countdown. It lasts three seconds in training and five seconds in competition. Your diver takes the final breath, rolls into the water and starts the descent. Hold the kick control to keep moving, or release for a glide.

On your first dives the game gives one instruction at a time, at the moment you need it: hold **Kick**, equalize on the gold gauge, take the tag, come up and signal. **Skip tips** turns them off. They also stop for good once a dive goes to plan.

Browser **Back** closes an open panel first. The next one leaves the buoy or the pool wall.

On [deeper open-water dives](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA), the orange-hooded safety diver carries a scooter and meets the returning swimmer first. The yellow-hooded swimmer joins closer to the surface. Both wear clipped snorkels. The staging draws on the [Asian Freediving Cup](https://asianfreedivingcup.com/aida-asian-freediving-cup-2026-competition-information/) and [Caribbean Cup briefing](https://www.cmas.org/media/com_eventbooking/Caribbean%20Cup%202026%20Info%20Pack.pdf#page=15). The 40 m game threshold and rendezvous animations are fictional and have no bearing on real safety staffing.

The camera follows the diver back through the waterline. Choose the discipline and **Surface protocol** separately in **Dive setup**. These are simplified game profiles. They share the same 15 events and in-game scoring, including exhibitions.

![The diver signals OK while holding the removed mask in the other hand. Both safety swimmers watch from behind.](https://freediver.dev/screenshots/surface-ok.jpg)

In the [Dean’s replay](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA), jump to **Surface** and use **0.5×** to see the mask clear the hood and the strap fold as the hand drops. Drag to see the signal from another angle.

- **AIDA** uses a 15-second window. Press **1** once for a mask. With goggles, press **1** for **Nose clip**, then **1** again for **Goggles**. Follow with **2** for the hand signal and **3** for the spoken confirmation. The avatar’s line is captioned and uses a bundled synthetic English line generated locally with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) via [ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). No microphone is used. See [AIDA competition rules, section 4.1.13](https://bajaufreediving.com/wp-content/uploads/2026/06/World_Apnea_Rules_Regulations_2025_V17_8_25_05_2026.pdf#page=12).
- **CMAS** uses a 20-second window. Press **1** to show the hand signal to your safety buddy in training or the judge in competition. The avatar keeps the mask on. See the [CMAS depth rules](https://comitedeportivo.fmas.org.mx/wp-content/uploads/2024/07/CMAS_FreedivingInternationalRules_DepthCompetitions_2024_EN.pdf#page=8) and [pool rules](https://freediveranking.com/assets/CMASPoolRules2025.pdf#page=9), section 1.4.2.

Scoring uses the time of your input. The animation plays to completion even if you press the buttons quickly. Replays use the profile saved with that dive. Older logbook entries default to AIDA.

**Points** follow the AIDA rules. A full metre counts one point in depth and half a point in the pool, and five seconds of static count one. What is missing from your announcement comes off at the same rate. A depth dive without its tag loses one more point. An early turn at 14.1 m on a 20 m dive gives 14 − 6 − 1 = 7. The card lists each line.

**See your sign returned.** Press **V** before you surface and stay in first person. In training, the yellow-hooded safety swimmer comes around the float over the last few metres, waits face to face, reads your sign and [gives it back](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.72&pause=1&view=first). In competition, a judge with **JUDGE** across the hood nods once while the safety swimmer stays close. In the pool, your buddy or the judge waits in the next lane. The outside cameras show the same meeting in open water: they look [past the shoulder of the safety swimmer](https://freediver.dev/#ascent?site=0&code=CWT&target=30&system=AIDA&at=61.29&pause=1&view=side) or the judge at your face and your hand.

[Join the buoy at Dean’s Blue Hole](https://freediver.dev/#surface-0) or [start at Dahab](https://freediver.dev/#surface-1). You can choose **Start at the surface** on any venue in the online field guide. These links select a location just like the destination picker. To keep the current selection, use [your last site](https://freediver.dev/#surface).

## Other divers and night dives

Six sites can have other people in the water. In Dahab, try [the Blue Hole](https://freediver.dev/#surface-1?code=CWT&target=20) or [Lighthouse Bay](https://freediver.dev/#surface-9?code=CWT&target=30). In California, try [La Jolla Cove](https://freediver.dev/#surface-30?code=CWT&target=15), [the Shores](https://freediver.dev/#surface-31?code=CWT&target=20), [Children’s Pool](https://freediver.dev/#surface-70?code=CWT&target=10) or [Casino Point](https://freediver.dev/#surface-39?code=CWT&target=15). The company changes as you log dives. In California most dives are quiet. A large animal comes by on about one in three and a scuba pair on about one in five.

- **Scuba pairs** can pass on your way down and again on your way up. Look for their bubbles. In California they keep a metre or two above the sand and rock, so look down. Where the line ends far above the bottom you may not see them. They sometimes hover to watch you go by. You may also spot a pair below you while you snorkel.
- **Freediving teams** of two or three rest, breathe up and duck dive at a second float about 13 m from yours. Choose **Leave buoy**, turn around toward the shore and swim over for a look.
- **Your safety team** is separate from both. The visitors take no part in your dive or its score.

Pause a demo on [a pair beside the kelp at the Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=15&system=AIDA&at=15.5&pause=1), [bubbles over the Blue Hole reef](https://freediver.dev/#ascent?site=1&code=CWT&target=20&system=AIDA&at=5&pause=1) or [a pair at Lighthouse Bay](https://freediver.dev/#ascent?site=9&code=CWT&target=30&system=AIDA&at=12&pause=1). Your own replays keep the people who were there on that dive. At dusk the freedivers have gone ashore and only some scuba pairs stay out.

### California after dark

Choose La Jolla Cove, the Shores, Children’s Pool or Casino Point. In **Dive setup**, change **Light conditions** to **Night** and start the dive. [Casino Point at 15 m](https://freediver.dev/#setup?site=39&code=CWT&target=15&system=AIDA&light=Night) is ready to go from this link.

On about one night in four a pair searches the reef around your line. The leader carries a white torch and the buddy a red one. They stay low over the rock. Watch for the two colours below you on the way down, then look again as you leave the plate.

At the Cove, the red light keeps returning to a spiny lobster’s den. Off Children’s Pool, the buddy may carry a mesh bag and try a ledge for lobster. The bag stays empty. That scene follows the date on your device and appears only in lobster season. The game treats the Cove, the Shores and Casino Point as no-take reserves, so the divers there only look.

**Use current weather** can bring a pair out too when it is night at the site. Public demos play in daylight, so look for the torches on a dive of your own. The people, their routes and their timing are fictional.

## No fins and free immersion

In **Dive setup** or **Depth & gear** at the buoy, use the four discipline buttons to switch strokes while keeping your target depth. **Gear shop → Tune kit** also previews both no-fins events at an open-water site.

- [CNF · No fins](https://freediver.dev/#setup?site=0&code=CNF&target=10&system=AIDA) uses the waist harness. Tap **Stroke** for an arm pull and a frog kick. Release to finish the kick and coast, or hold to repeat. [Watch the 35 m turn](https://freediver.dev/#ascent?site=0&code=CNF&target=35) to see the kick out of the tuck and the first full stroke.
- [FIM · Free immersion](https://freediver.dev/#setup?site=0&code=FIM&target=10&system=AIDA) moves the lanyard to the ankle. Tap **Pull** for one long draw and glide. Hold to alternate hands with a glide after each pull. A tap during the pivot queues the first catch. [Watch the 35 m rope ascent](https://freediver.dev/#ascent?site=0&code=FIM&target=35).

## Compare two depth dives

Try [10 m at Dean’s Blue Hole](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=CMAS&auto=1). Complete the dive, then repeat it in **Training**. The gold tick shows the depth of your previous white-card diver at the same instant. Watch it reverse direction at the plate. Turn it off with **Settings → Last dive marker**.

The game matches the site, discipline, target, rules and automatic equalization setting. Change equipment or stroke timing to see how the result varies. The live marker needs a saved replay. Competition dives have no live marker.

For a completed CWT, CWTB, FIM or CNF dive with a tag, **Dive splits** shows the time and reserve spent on the descent, at the plate and on the ascent. Tap any row with a recording to replay that phase. The comparison in [Logbook](https://freediver.dev/#logbook) uses an earlier matching white card. A positive time difference means you took longer. A positive reserve difference means you surfaced with more points left.

## Compare two returns

Open [Dahab at 55 m](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA) and tap **Race pace ⇄** under the site name. The preview restarts at the turn with the same diver, equipment, descent and camera. Watch the longer glide between pulls and compare the elapsed times. Playback stays at 1× unless you change it. A [relaxed return](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA&pace=relaxed) can be bookmarked with its camera and speed graph.

This control appears on standard CWT, CWTB, FIM and VWT ascent previews from 30 m. A custom hold, delayed departure or early turn keeps its own controls. Your career, PBs and equipment stay unchanged. A longer glide can cost reserve through time spent underwater.

### Variable weight

[Start a VWT dive](https://freediver.dev/#setup?site=1&code=VWT&target=10&system=CMAS&auto=1) and choose **Fins for the ascent** in **Dive setup** or **Depth & gear** at the buoy. Both starter options are free. The sled carries your diver to the plate. On the return, **Kick** alternates the bifins or drives a dolphin kick through the monofin.

Open the [60 m preview](https://freediver.dev/#ascent?site=1&code=VWT&target=60) and tap **Bifins ⇄** to replay the same turn with a monofin. Switch to [Fin view](https://freediver.dev/#ascent?site=1&code=VWT&target=60&fin=mono&view=fin) to see the blade flex. These switches leave your own kit and recordings untouched.

Both returns count toward one VWT personal best. The logbook shows the fins you wore and separate splits for the sled, the plate and the ascent. The gold marker and split comparisons match the same fin type. Earlier VWT recordings use bifins.

In **Gear shop → Tune kit**, choose either VWT stroke to test a 25 m round trip. The comparison keeps the same fins while you adjust the suit, belt and blade stiffness. The stroke selector only changes the preview.

## Pool starts and turns

[Try a 100 m dynamic with a monofin](https://freediver.dev/#setup?site=4&code=DYN&target=100&system=AIDA) in the 50 m competition pool. Start with one hand on the gutter. Choose **Take one breath** to release, tuck and push away. A held stroke takes effect after the initial glide.

At 50 m, wait for the underwater touch and the **Wall turn** prompt. Tap **Turn** or press **T**. Your swimmer rolls, folds the legs, plants at the wall and pushes into a glide. The clock runs through the turn. **T** does nothing before the wall. To end the swim early, tap **Surface** or press **S**. Speed and endurance events include a surface recovery at each intermediate wall. In static apnea the swimmer stays by the edge.

In **DYN**, **DYNB** and **DNF**, open **Pool splits** on the result or in the logbook. Each length ends at the first wall touch or at your target. The next length includes the wait, pivot and push-off. Tap a row to see the approach, then **Wall** to pause at contact. The replay clock shows swim time. You can scrub back through preparation or ahead into the signals.

Repeat a distance with the same discipline, pool and rules in Training. The dashed gold marker follows the last matching white card with a saved replay, even if you choose Solo for the next lane. With matching equipment, the result can compare the same length from both recordings. The points below the replay buttons are reserve spent over that length.

## Stroke and glide

At [Blue Corner](https://freediver.dev/#surface-46), a cross-current slows a glide. Release the controls when the diver has positive lift and watch the ascent continue. We project [quadratic drag](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) onto the dive line. Its vertical component varies with `v × √(v² + u²)`, where `v` is signed vertical speed. The horizontal component `u` is tuned from the site's game difficulty. It does not represent a measured current. At rest, the cross-current contributes zero vertical force.

Each free-immersion pull accelerates the diver past a fixed grip. The wrist finishes by the thigh and the other arm reaches forward. The knees and ankles flex passively. The game credits distance and time spent gliding between pulls, even with **Pull** held. In no-fins, a full stroke combines the arm pull and leg closure. In an extended depth glide the diver relaxes both arms along the thighs and reaches forward again before resuming. See the [motion study](qa/stroke-study.md) for competition footage and test coverage.

During freefall, one tap on **Kick** in CWT or up to two taps in CWTB keep the hands alongside the thighs. Hold **Kick** to ease back into streamline. In CWT and CWTB you can press **T** or tap **Tag & turn** as the plate comes into reach. The diver brakes on the line and pivots once the hand makes contact. Keep holding **Kick** to drive out of the turn. You can also wait at the plate and take the tag when ready.

Choose **Turn early** during descent and the diver slows into a catch on the line. Momentum can carry you a little deeper before the hips swing around. Tap **Kick**, **Pull** or **Stroke** during the turn to queue your first ascent stroke. An early turn earns no tag.

Compare a [CWT freefall at 25 m](https://freediver.dev/#ascent?site=0&code=CWT&target=40&early=25) with a [FIM pull at 12 m](https://freediver.dev/#ascent?site=0&code=FIM&target=40&early=12). Use **Turn** in the replay to jump back to the catch.

At the plate in CWT, CWTB, FIM and CNF, one hand braces on the line while the other reaches for the tag. **Grip load** shows how hard the avatar works to stay there. Both rising and sinking cost reserve when the diver holds still. The logbook lists that cost under **Line grip**. A pressure stop at the last instant still needs to clear before the tag is available.

At the deep turn, **Kick** starts a stronger sweep as the knees extend. Negative buoyancy sets the pace. The first few strokes accelerate the swimmer, move the blade through a wider arc and draw more reserve. The rhythm eases as the plate recedes and lift returns. Variable weight also accepts one-tap kicks after the sled release.

[Watch a delayed first kick at Dahab’s Blue Hole](https://freediver.dev/#ascent?site=1&code=CWT&target=90&delay=7). The diver tags 90 m, rises briefly, then sinks past the tag. The clip comes down to the orange stopper and the slack straightens as the wrist drops below it. Live depth and pressure follow the diver. Only the tagged depth counts toward the score. Use **Turn** to replay the sequence, or remove `&delay=7` for an immediate kick.

The game allows 1 m of cable at the wrist or waist and 1.2 m at the ankle, based on the sizes in [Molchanovs’ lanyard guide](https://us.molchanovs.com/blogs/latest/freediving-lanyards-parts-care-and-choosing-the-right-one). Where a pool floor or seabed is close, the game uses an approximate clearance under the line to stop the fins first. Six simulated seconds stuck at either limit trigger an intervention and a red card. These are gameplay assumptions. The simulation does not predict real equipment loads or rescue timing.

Compare the 90 m turn at Dean’s Blue Hole with [a monofin](https://freediver.dev/#ascent?site=0&code=CWT&target=90), [bifins](https://freediver.dev/#ascent?site=0&code=CWTB&target=90) or [a variable-weight sled](https://freediver.dev/#ascent?site=0&code=VWT&target=90). Each link starts an elite demonstration just before the plate. **Turn** jumps back to the plate. The demonstration uses stock gear or, for the longest targets, a fully upgraded loaner kit. It leaves your saved career intact.

Try [La Jolla Cove](https://freediver.dev/#surface-30). After the countdown, tap the swim control once for a stroke or hold it to keep moving. Release and watch the glide meter. Each fresh stroke starts a new attempt. A wall, a turn or a stall ends the current glide.

Depth and distance training award 15 credits per mark on the longest continuous glide, up to 45 with a white card. A white card pays in full from half of your best in the event on. Shorter dives cost an experienced diver very little and pay less, down to a tenth. New divers, stamps, stages and one-time bonuses are not affected. **Replay glide** starts just before the release. The bonus leaves competition scores unchanged. Static, speed and sled events retain their own controls.

## Reading a dive profile

In [Logbook → Recent](https://freediver.dev/#logbook), open a dive and drag across the profile or use the arrow keys. The top chart shows position in turquoise and reserve in gold. Below it, pink tracks the avatar’s pulse and blue tracks effort. Positive buoyancy points up. The speed arrow shows actual motion, so the two can disagree during a turn.

Choose a marker such as **Mouthfill**, **Plate**, **First wall** or **Peak effort** to inspect the readings there. When a recording is available, the replay button jumps to the selected moment. For a selection in the final two seconds, it includes a short lead-in. The chart samples roughly once per game second, with extra readings at transitions. Values between samples are interpolated. Older entries only show data they recorded.

**Reserve spent** separates the extra cost of sustained kicking from other movement. The bar shows how the total cost is divided. A race lists any reserve restored at the walls separately.

### Inspect one stroke

In a moving dive replay, tap the speed readout beside the little graph. Choose **Full** to find the turn or **10 s** to see individual pulls. Drag the line to pause and move through the stroke. With the graph focused, the left and right arrows step through hundredths of a second. Tap the readout again to close the graph.

**Peak** is the highest recorded speed in the visible window. The signed number on the right compares your speed with one second earlier. It can stay positive even as you begin to slow down. The graph uses the magnitude of speed in both directions. Watch the dip at the plate in [a full free immersion replay](https://freediver.dev/#ascent?site=2&code=FIM&target=35&system=AIDA&view=side&graph=speed), then compare [a no-fins kick in the pool](https://freediver.dev/#finish?site=4&code=DNF&target=100&system=AIDA&at=13.01&pause=1&view=side&graph=10s).

Public demo links keep the graph mode along with the camera and selected time. The graph hides in broadcast mode. Static apnea has no speed trace.

## Competition pace

Open [Logbook → Training](https://freediver.dev/#logbook/training) and scroll to **Competition pace**. A white card also shows published times in the same discipline within 10% of the recorded distance or depth. Select an athlete’s name to open the source. The comparison uses the full elapsed time, including turns. For depth disciplines the distance is twice the scored depth. For pool events it is the length swum.

The [sample](src/competition-times.ts) includes different approaches to the same distance. In the [2025 indoor championships](https://kr.molchanovs.com/en/blogs/latest/2025-cmas-world-championship-freediving-indoor), Mirela Kardašević and Julia Kozerska both covered 284 m in DYN. Their times were 4:01 and 5:13. Neither time is a target for the player. Reserve and effort describe the avatar only.

## Building endurance

Open **Endurance** on the home screen or [Logbook → Training](https://freediver.dev/#logbook/training). A new diver starts at level 1 with a 10 m bifins target. The first pool distance goal is 25 m. Dive setup and the editor at the buoy or pool wall show the goal for your current level and event. Longer targets remain selectable, including shared links and World tour stages.

- Earn a white card to build endurance across all events. Each 100 XP adds a level, up to level 12. Reserve capacity improves between levels as well. Two white cards at 10 m with bifins at Dean’s Blue Hole give a new diver 100 XP and a 15 m goal.
- A white card earns up to 50 XP, with smaller awards for shorter attempts and shallow sites. Fixed races give 50–75 XP. Exceeding the goal or returning with almost no reserve gives no additional XP. Yellow cards, red cards, previews and replays earn no XP.
- **Technique** develops separately in each of the 15 disciplines. White cards add up to 300 practice points per discipline, even after endurance reaches level 12. As form improves, strokes or static focus cost less reserve. In depth, distance and static events, the later improvements also depend on your personal best. Fixed races track your fastest time and use practice for technique.
- **Event endurance** on the Training screen shows how much of the maximum game budget your avatar has earned in CWT, CWTB, FIM, CNF, VWT, DYN, DYNB and DNF. After you reach 100% technique, new personal bests in that event can still build endurance. A fully rested diver always starts at 100% of their own budget, so two divers at 100% reserve can spend it at different rates.
- The goal never drops below your personal best in that event. Once technique reaches 100%, it moves one step past the best if that dive left enough reserve for the longer one, and never less than 10%. Before that, two such finishes open the step early. At any level, after a narrower finish it stays at the best until you repeat it with more in hand, and the card says how much and when to let go of the swim button. If you miss the offered step at any level, the goal returns to your best. Repeat that with 10% more in hand to reopen the step. After a missed dive the main button repeats it or steps back to your goal.
- **Range** is how far your diver can go in a discipline at the normal cost. Depth earned in CWT, CWTB, FIM or CNF carries over to the other depth disciplines, but not in full. Your deepest best among them gives about half of that depth elsewhere, and about a third in CNF. An 80 m CWT best opens 40 m in CWTB and FIM and 30 m in CNF. A level 12 diver with a 125 m CWT best and a 20 m FIM best has a 60 m range in FIM, and that is also the goal on a long line. Reaching the rest takes white cards in FIM. Technique starts at zero in every discipline, sled rides carry nothing over, and a new diver starts at 10 m in the four swimming disciplines. Switching at the buoy brings up the goal. You can still set 100 m, but each new metre beyond this diver’s FIM range costs progressively more reserve. Breath-hold also helps between depth, pool and static, by about half and by about a third in CNF and DNF. A 105 m CWT best opens 100 m in DYN and DYNB, 50 m in DNF and 4:00 in STA. A 225 m DYN best opens 100 m in DYNB, 3:45 in STA and 45 m in CWT. Short dives, swims and holds change nothing elsewhere. Setup shows the range and where it comes from, and the scorecard shows how it changed. Even at 100% technique, a new personal best still matters. A diver with an 85 m CWT best can set 90 m without a range penalty. A jump to 130 m costs extra for the distance past 90 m. For pool distance the next step is 25 m, and for static it’s 15 seconds. These are game mechanics only.
- **Compare your form** with the 3D button beside any discipline. [Pause a FIM glide](https://freediver.dev/#technique/fim) and switch between **Beginner**, **You** and **Expert** at the same instant. Compare reach and shoulder roll, or [watch the monofin](https://freediver.dev/#technique/cwt) and check knee bend. New replays preserve the form you had at the start of the dive.
- Gear, credits, old results and completed stages stay saved in this browser. In the shop the bonus follows the price, and stronger gear opens with your level. Gear you bought earlier keeps the bonus it had. Existing career white cards in your logbook count toward each personal best. Dives from before career progression stay in the log without granting levels or range. Older replays without a saved technique use the original animation. Broadcasts use a reference swimmer. Workshop comparisons use fixed endurance and your avatar’s current final breath.

## Lung capacity and the final breath

In [Logbook → Training](https://freediver.dev/#logbook/training), choose a fictional lung capacity of **5.4 L**, **6.2 L** (default) or **7.0 L**. The choice stays in this browser and leaves your XP intact. Training improves final breath control from 92% to 100% while the chosen capacity stays fixed. A beginner with the default setting takes in 5.70 L.

Watch the litres change during the inhale and descent. Pressure compresses the air. It expands again on ascent while the diver continues to spend reserve. A larger breath adds a little reserve, increases lift, changes pool balance and affects equalization and mouthfill use. **CO₂ urge** tracks time and effort separately from reserve. The dive log saves the breath and peak urge. Earlier replays retain their original physics.

These are gameplay values. The game collects no lung measurements and cannot predict oxygen levels or how long you can hold your breath.

## Deep dives

Watch the [80 m turn at Dean’s Blue Hole](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA) or [see the tag from the diver’s eyes](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&view=first). Tap **Turn** to pause at the plate. Press **V** to compare the two angles.

In **Dive setup**, uncheck **Wear a head torch** to leave it behind. Try [80 m at Dean’s with the lamp off](https://freediver.dev/#setup?site=0&code=CWT&target=80&system=AIDA&torch=off) or [10 m at night](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=AIDA&auto=1&light=Night). The choice travels with shared setup and buoy links and with saved replays.

**California by night** in Explore names four places where divers search the reef with torches: La Jolla Cove, La Jolla Shores, Casino Point and the line off the Children’s Pool. Tap one to start at its buoy after dark. The first white card at night pays 60 credits at each place, and the fourth pays 200 more. Searching the dive sites for “night” lists the Cove, the Shores and Casino Point, and a site picked there opens at night. In **Dive setup**, choose **Night** under **Light conditions** for any other site.

The slim torch lies along the hood’s centre seam with the lens over the forehead. The beam follows the head as the diver looks across at the line, then toward the tag. It switches off at the surface. At Dean’s Blue Hole, [Molchanovs’ Vertical Blue report](https://us.molchanovs.com/blogs/latest/vertical-blue-2025-cmas-wrap-up) describes athletes using lights below 60 m. In daylight the game offers one there for targets deeper than 60 m. Most other seas use a 50 m threshold. Green lakes and covered cenotes darken sooner, so the lamp appears for targets from 18 m at Kin Ha, 20 m at El Pit, 21 m at Lake Garda, 22 m at Zapote, 24 m at Lake Taupō and Laguna de Apoyo, and 28 m at Angelita. At dusk or at night it comes along at any depth.

Daylight fades with the clarity of each site, and a small opening lets in less of it. [In El Pit](https://freediver.dev/#ascent?site=35&code=CWT&target=30&system=AIDA&at=24&pause=1), a shaft of sun crosses the torch beam. On [an 80 m dive in Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=80&pause=1), the Arch glows blue through the haze behind the diver. These light levels are approximations and do not predict visibility.

[GQ’s account of Alexey Molchanov’s dive](https://www.gq.com/story/freediver-alexey-molchanov-profile) describes his head lamp in the dark. [Freediving Gold Coast’s analysis](https://freedivinggoldcoast.com.au/alexey-molchanovs-world-record-dive-130m-analysis/) discusses how a torch can reveal the line and tag. The game uses an original lamp design and simulated light levels.

The **heart** shows the fictional diver’s pulse. It responds gradually to work, immersion, pressure stops and a stalled deep turn. **Breaths/min** follows the avatar at the buoy, during surface swims, at sprint recovery walls and after surfacing. These are animated game signals. They do not measure the player, predict oxygen levels or prescribe a breathing rhythm.

Compare [a prompt turn](https://freediver.dev/#ascent?site=1&code=CWT&target=90) with [ten seconds at the plate](https://freediver.dev/#ascent?site=1&code=CWT&target=90&hold=10) at Dahab. Both replays use the same avatar and equipment. **Hazy** and **Disoriented** reflect the pressure and time the avatar has experienced. The edges of the view cloud over, the water sounds recede and the heartbeat becomes more prominent. The effect can linger into the ascent. The broadcast view stays clear.

Waiting too long at a deep plate or slipping back after the turn adds strain. Watch for abdominal movement, a rising pulse and faster reserve loss. The logbook lists the extra cost under **Deep delay**. Ignoring **Turn overdue** can lead to a safety intervention even with reserve left. A simulated blackout remains a separate outcome at zero reserve.

These cues are fictional. [Research on narcosis-like symptoms in freedivers](https://pubmed.ncbi.nlm.nih.gov/37302073/) describes several possible mechanisms. The game does not predict when symptoms would start or whether someone could surface safely. [Divers Alert Network explains why blackout can occur late in ascent or after surfacing](https://dan.org/alert-diver/article/hypoxia-in-breath-hold-diving/). Breathe normally while playing.

A fully rested avatar starts with **100% reserve**. Time, active strokes and new metres of depth each draw on it. The depth cost applies to a freefall or a sled ride as well. It is charged once per new metre, regardless of the selected target. In the dive display, −0.50/s means half a reserve point per game second. An overdue equalization can stall descent, trigger **Tense** and briefly increase the cost. The added strain fades after an equalization or a turn.

In a swimming event, efficiency upgrades save reserve on movement. Time still costs reserve during a glide. In CWT, CWTB and VWT, sustained kicking gets more expensive as the **Effort** gauge fills. The gauge turns amber on ascent when effort is high. A glide sheds a fraction of accumulated effort. Brief releases between kicks still leave some fatigue. A longer glide saves work but can cost time as you slow down. In static, efficiency affects only a quarter of the time and focus cost.

On the way down, **Low reserve** means it is time to turn. The game works out what the swim back would cost your avatar from here with the stroke button held, using the same discipline, equipment, water and effort. It speaks up while there is still time to respond and a little to spare, so the depth differs between dives. The message shows roughly what the way up takes. You can still go on, but the reserve does not stretch. It stays quiet while a familiar depth and the way back are both within reach. A practiced avatar who coasts down can pace the way back for less, so that counts too. Near the surface, a low reserve message tells you when to release the button and let the water lift your diver.

Your logbook breaks down time, movement, sustained kicking, depth, extra range and pressure strain when they apply. A fixed race also shows how much reserve you recovered at the walls. Old logs keep their original charts.

**Surface recovery** begins when the avatar comes up. The result screen shows both the reserve left at the finish and the reserve available for the next dive. A deep dive can leave the avatar fatigued even after an efficient freefall. Actual depth, duration, work, waiting at a deep plate and unfinished recovery affect the next start. The longest wait is ten minutes. Blackouts and safety interventions extend the wait. The result screen shows how long to rest before repeating the target, based on what your last white card there cost. When the reserve is far below that, **Rest** becomes the bright button at the buoy, and the result screen offers a photo swim. You can still start early.

The gauge at the buoy or pool wall shows the current reserve and the time until it fills. **Starting effort** shows how much work carries into the next attempt. A hard swim can leave this higher than an easy swim at the same depth. An unpowered glide can lower the live effort gauge while earlier strokes still count toward surface recovery. Changing disciplines or gear preserves that history. A speed race can replenish the reserve used in that race up to its starting level. **Take one breath** uses the reserve available at that moment. Recovery continues in menus and while the game is closed, independent of playback speed. Changing sites, changing disciplines, restarting a dive, closing the game and opening a second tab all carry fatigue forward. After a simulated blackout the scorecard names a tired start or a target beyond your range, and says when rest alone won’t be enough. The meter and countdown are fictional gameplay values. Never use them to plan real dives.

On game depth targets of 35 m or more, two well-timed equalizations unlock one **Mouthfill** charge. **Automatic equalization still requires you to charge mouthfill yourself.** The meter stays empty until you do.

- **Charge early** lets you spend your only charge before the game recommends it. Each equalization and further compression use some of the charge, so it can run out before the target. An early charge is a small one. Below about 50 m it runs out faster, and the game tells you how deep it will last.
- Tap **Charge mouthfill** when it lights up or press **Q**. The logbook shows when and where you charged.
- A gold **Charge now** shows the [last chance to charge](https://freediver.dev/screenshots/mouthfill.jpg). The cutoff on screen depends on the avatar and the water at this site.
- The game compares your reserve with what the way up will take. **Turn soon** comes a few seconds before **Turn now**, and either one leaves enough to swim back up. **Turn early** takes priority then. Tap it or press **T** to turn. In a pool the same two steps read **Surface soon** and **Surface now**, and **S** surfaces.
- A new diver has no practice at holding on. Keep going past **Turn now** and the urge to breathe turns the diver by itself, usually for a yellow card. Letting go of **Kick** and holding it down again goes on, and ends in a blackout on the way up.
- Equalize when the gauge turns gold. A little early is fine. With the gauge still clear the attempt is wasted and costs a little reserve.

While the gauge is gold near the fill, charge now, or equalize and charge later. When the game shows **Equalize first**, clear the gauge before trying to charge. At **Mouthfill missed** or **Mouthfill empty**, the descent stops. Both equalization and charging stay locked for the rest of that descent, even if the diver drifts shallower. Choose **Turn early** or the game turns the diver after 4.5 simulated seconds. After an early turn, sinking back past the turn depth triggers a safety intervention and a red card. Only the descent counts toward the depth result. Running out of reserve triggers a simulated blackout and a red card. These are fictional game mechanics. Breathe normally while playing.

Try [Cenote Angelita](https://freediver.dev/#site-2) at a 40 m game target. Its opening is about 30 m across. Look for branches above the cloudy hydrogen sulfide layer near 30 m. The fresh water cools gradually and then warms through the transition to denser, saltier water around 29.5–33.5 m. The game follows the shape of a [survey profile reported by Ritter (2019), §3.1.4 and §4.1.2.1](https://archiv.ub.uni-heidelberg.de/volltextserver/27813/). Temperatures, lighting and bank geometry are approximations.

The cloud is about 2 m thick and holds back almost all the daylight. Under it the water clears and the torch takes over. Step through the dive at [the edge of the cloud](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=33&pause=1), [in the dark below it](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=47&pause=1) and [at the plate through the mask](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=54&pause=1&view=first).

During a depth dive, the coloured band on the depth scale marks the thermocline. Amber means warmer water below, blue means cooler. Temperature, pressure and net buoyancy appear under the timer. A positive number in newtons (N) means upward lift. The arrow shows the direction of the force, so it can point up even while your diver is still moving down. Pressure changes the volume of the diver’s air and suit, and salinity changes the lift on the whole body. In the game, release the stroke control on ascent to feel how momentum and buoyancy interact. Your suit and trim affect where the lift changes sign.

## Bubble rings

[**Blow bubble rings**](https://freediver.dev/#rings) and swim up through them, just for fun. The link opens La Jolla Shores under water; [the Cove](https://freediver.dev/#rings-30), [Casino Point](https://freediver.dev/#rings-39), [Dean’s](https://freediver.dev/#rings-0) and every other open-water site have their own. Hold **Blow** and release in the gold for a clean ring, let it widen, then hold **Kick** and steer through the middle. Touch it and it breaks into a necklace of bubbles. A small ring sent after a big one can pass through it.

The camera button changes between above, first person and the side. On a keyboard use B, Space, the arrows and C. Air only sends you up for a breath: there are no cards, credits or records of dives. Your best number of rings on one breath stays in this browser, beside your save.

## Dahab · The Arch

[**Swim the Arch**](https://freediver.dev/#arch) opens an untimed, fictional swim. You can also choose **Explore → The Arch** or open it from Dahab’s site details. The competition line stays in the Blue Hole and overlooks the same 3D passage.

Hold **Swim** or **W**, drag to steer or use the arrow keys, and press **S** to reverse. **Cruise** guides the swimmer until you take over. The first crossing earns 120 gear credits. **Return** brings you back. Use **R** to turn around, **C** for chase, first-person and side cameras, and **F** to save a clean JPEG. Select a monofin event in Dive setup to bring your equipped monofin.

The broken limestone ceiling, branching sea fans and blue light behind the swimmer draw on [Scuba Seekers’ underwater photograph](https://scubaseekers.com/wp-content/uploads/2017/03/hero-bg-archdivers.jpg). The reef is built in 3D so the ledges overlap and reveal different parts of the opening as you move. Turn sideways to see the rock texture, or look back from open water to see the darker entrance.

The approximate scale draws on [DeeperBlue’s description of the Arch](https://www.deeperblue.com/DIVING-DAHAB-BLUE-HOLE-ARCH/) and the coral detail on [SSI’s description of the reef](https://www.divessi.com/en/blog/technical-red-sea-dive-sites-7278.html). The shape, lighting, wildlife and controls are artistic choices. This scene has no breath timer, navigation data or real-world route guidance.

## Watch a broadcast

[Watch Dean’s Blue Hole](https://freediver.dev/#broadcast-0) · [Dahab](https://freediver.dev/#broadcast-1) · [Deep Dive Dubai](https://freediver.dev/#broadcast-16) · [Pool race](https://freediver.dev/#broadcast-4)

**Watch broadcast** on the home screen starts a demonstration at the selected venue with a loaner PRO Monofin 4X. This leaves your equipment, credits and logbook untouched. Press **B** or tap the broadcast icon to switch cameras on your own dive, a demonstration or a saved replay. You can also set **Broadcast** as your starting view in Settings.

The depth camera is inspired by [Diveye footage on AIDA’s channel](https://www.youtube.com/watch?v=WJ8QTEMxLrA) and [the operator-controlled underwater drone](https://www.deeperblue.com/new-era-deep-freediving-diveye-technology/). The 3D housing, flight path, camera cuts and score graphics are original game interpretations. Surface cameras cover the countdown and hand signals. The drone follows the line, changes distance for the turn, and widens for the safety swimmer. Horizontal pool events use a lane camera.

During broadcast playback, move the pointer or tap to reveal the controls. In browsers with compatible video encoding, **Record** or **R** captures a silent clip from the current position, including the scoreboard. **Stop**, pausing, or the end of the replay opens a preview. Use **Save** to download an MP4 or WebM before closing it. Recording uses only the game's rendered scene. It sends nothing to YouTube.

To compare the same instant from three angles, open [a paused fin view at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=41.2&pause=1&view=fin&graph=10s). Press **V** to look through the mask, then **B** for broadcast. Press **B** again to return to the mask and **V** to get the fin view back. In the same replay, manual zoom and drag angles come back too. A shared link includes the camera mode, time and graph range. Your manual angles stay on your device.

## Above the water

Look up from below to see the same canopy, sky or pool roof through a moving circle of light. The model uses [Snell’s law and Fresnel reflection](https://www.oceanopticsbook.info/view/surfaces/level-2/fresnel-equations-for-polarization) with representative indices of 1.333 for fresh water and 1.340 for seawater. The window edges follow the local wave slope. Outside the window, reflection uses the underwater environment. It omits individual moving objects and approximates absorption along the viewing path.

Watch the final seconds at [Cenote Angelita](https://freediver.dev/#finish-2) or in the [100 m pool event](https://freediver.dev/#finish-4). The `#finish-` link works with any site number. It uses the broadcast demonstration kit and leaves your equipment unchanged.

Tap **First person** beside the preparation timer or [start at the buoy in first person](https://freediver.dev/#surface-0?code=CWT&target=10&view=first). Your gaze rests across the rope during freefall and on the tiles between pool walls. Drag up to look along your path. Release to relax again. The view lifts for the plate or wall, and a paused replay holds your chosen angle.

A long wait over cold water can fog the lens from the edges, on some dives only. Fog stays clear of the line and the instruments, never changes a result and goes when the mask comes off. Lenses sold as anti-fog fog less, and fluid goggles never do.

Tap the camera icon or press **C** to cycle through **Track → Chase → First person → Broadcast → Track**. In any of the three outside views, drag to orbit the diver during freefall. Pinch or scroll to zoom. The separate Broadcast shortcut toggles back to the previous camera.

You keep your chosen view as you surface, remove your face gear and signal OK. Press **V** to switch between first person and your previous camera, even during the protocol. [Watch the last few metres and surface protocol in first person](https://freediver.dev/#ascent?site=0&code=CWT&target=10&system=AIDA&view=first&at=15).

In **Settings → Depth alarm**, choose an interval or turn the computer off. Listen for a single beep on descent and a rising pair on ascent. On line dives of 15 m or more, three quick beeps warn you when the plate is 5 m away. They replace any interval beep at that depth.

[Join a 60 m freefall at Dean’s Blue Hole](https://freediver.dev/#ascent?site=0&code=CWT&target=60&system=AIDA&view=first&at=52). The replay opens 52 seconds into the dive. Pause, drag the timeline or change the camera, then copy the address to share that moment. The clock starts at official top.

Public dive and pool replays remember the side, chase, first-person, broadcast and orbit cameras. Monofin replays also remember the fin camera with or without orbit. Compare [a stroke from the side](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=6.58&pause=1&view=side) and [the blade at the same instant](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=6.58&pause=1&view=fin). Your manual drag angle and zoom stay local.

Drag right to look right and left to look left. The same directions apply in photo mode and when steering in free swim. The tracking camera opens wide at the shore, then moves in to the buoy. The diver turns beside the line at the plate and approaches the float with one arm reaching for support. In the pool the chase camera moves alongside as the swimmer approaches the wall. During preparation, the right elbow hangs below the surface while the palm and fingertips follow the outside curve of the rocking float. On return the fingers grasp the upper rim of the mask and carry it away from the face.

Select the four-corner **Photo mode** icon or press **H** in preparation or a replay. A replay holds the current pose while you compose. Switch between **Orbit** and **Look**, drag, and scroll or pinch to zoom. Tap the picture to hide or restore the tools. **Show controls** brings them back, and **×** exits even with the tools hidden. **Save photo** or **F** exports a PNG of the 3D scene without the controls. **H** or **Escape** returns to the previous framing. An active timed dive has no photo pause.

## Play

- Play online with no installation or sign-in. For local development, install [Bun](https://bun.sh/), run `bun install --frozen-lockfile` once and start `bun run dev`. Open [the local game](http://127.0.0.1:5088/). Reload the page to recompile from TypeScript.
- To host a copy, run `bun run build` and serve `docs/` over HTTP with UTF-8 and JavaScript module support. The two files in `docs/build/` are generated from `src/app.ts` and `src/guide/main.ts`. They include their dependencies. The deployed game needs no Bun process. To regenerate **One-Breath.html** in the repository root, run `bun run offline`. To set another path, run `bun qa/offline.ts /path/to/One-Breath.html`.
- Auto adjusts the resolution of the 3D scene to keep play smooth. High, Balanced and Low are fixed alternatives. Settings can also show a small FPS counter in the bottom left. It is off until you turn it on.
- In [Settings](https://freediver.dev/#settings) or the pause menu, switch off **Heartbeat** to silence the pulse and keep the heart rate display. **Voice** controls “I’m OK”, **Music cues** covers glides and white cards, and **Sound effects** includes water, breathing, strokes and action cues. The depth alarm has its own setting.
- Sound starts on. The speaker button or **M** mutes all audio during a dive or replay and preserves your individual settings. Your choices carry over to the next session. A direct link may need a tap or keypress before the browser allows sound.
- When you return from another app, a timed dive waits for **Resume**. At the buoy or in free swim, sound returns with play. If a call or the browser is holding the sound back, the speaker turns into a gold **Resume sound** button. Tap it, or anywhere in the game. If the speaker looks normal but the game is silent, check that the phone itself isn’t in silent mode, then mute and unmute once to reopen the audio output. Your channel settings stay in place.
- Saves belong to the browser and origin. The hosted game, local server and standalone file may have independent saves. Some browsers limit file storage or clear private sessions. Up to 15 films and 100 charts are kept. When storage runs low, replay data is discarded first.
- Browsers keep progress apart for each address, so dives from nikolays.github.io/one-breath don’t show up at freediver.dev by themselves. If your browser still has them, bring them over:
  1. In the browser and on the device where you played, open **Settings → Your progress → Bring my progress** and tap **Open the old address**. This opens the [recovery page](https://nikolays.github.io/one-breath-recovery/).
  2. Tap **Save my progress** there. It downloads a file and leaves the old progress as it was. If it finds no save, try the other browsers and devices you played on. Safari and some other browsers can clear the data of a site you haven’t visited for a while, and the page can’t bring that back.
  3. Return to the game, tap **Choose the file** and pick it. In a game with no progress yet, tap **Restore**. Otherwise choose **Keep both** to add the old progress to the new, or **Replace my progress** to take only the old. **Save current progress** first if you may want to go back.
- **Settings → Your progress** saves a backup file with your credits, gear, training, logbook, replays, survey photos and best run of bubble rings. Use **Restore backup** in another browser or on another device. You first see the dives and credits on both sides. **Keep both** adds the backup to the progress there: what is in both counts once, the better photo and best of each subject and discipline win, and the settings there stay. Gear that is new there is put on. If the credits don’t cover all the gear of both, gear from the backup goes back for its full price, and you see which before you agree. **Replace my progress** takes only what is in the file. You can save the current progress to a file before either, and other open tabs follow. If the browser is short of space, it first lists the replays, dive profiles or photos that would be left out. A damaged save keeps every part that can still be read, and the original stays available to download from Settings. If there is no room to keep a copy, saving pauses until you download the original or discard it.
- Two open tabs share one save. Each keeps its own dive, and the logbook, credits and purchases of both stay. A tab that still runs an older version cannot undo them, or a restored backup. Dives it saves come with their replays while the browser has room for a second copy. If two tabs spend the same credits, the first purchase stays and the other goes back for its full price. After three seconds of diving, a dive you leave or a page you close is kept in the logbook as **Abandoned**, with its depth and cost and no score.
- If the browser cannot open the 3D view or stops it during a dive, the game says so and offers **Retry**. A dive lost that way costs no reserve.

## Monofin close-up

[Inspect the PRO Monofin 4X](https://freediver.dev/#monofin) or open **Gear shop → Monofins**. Drag to rotate the model, choose **Flex** to see the blade bend, or select **Watch a dive** to preview it at Dean’s Blue Hole without spending credits. **Fin** toggles a tracking close-up during monofin replays. Return to the full view to see the line and lanyard.

The 4X uses a hand-built mesh based on [Molchanovs’ regular Carbon model](https://www.molchanovs.com/products/pro-monofin-4x-carbon). Its 70 cm width, 73 cm length and 30° pockets represent one configuration. Compare the [Leaderfins Hyper Carbon](https://www.leaderfins.com/us/monofins/hyper-carbon-monofin-with-neoprene-socks.html) at approximately 72 × 68 cm with 22° pockets in XL.

All fifteen blades on the [monofin shelf](https://freediver.dev/#shop/monofins) have different outlines. Compare the white rails on the [CETMA TARAS](https://freediver.dev/#gear/1-6) with the raised ribs on the [Bondarev](https://freediver.dev/#gear/1-8). Each card shows a studio render of the game's 3D gear. Open it to rotate the model and follow the blade through a kick. The [equipment study](qa/field-study.md#monofins) lists dimensions and visual assumptions. Stiffness, speed bonuses and prices are game values.

## Controls

| Control     | Action                                                         |
| ----------- | -------------------------------------------------------------- |
| D           | Change the next dive at the buoy or pool wall.                 |
| Space       | Start the final breath. Tap for a stroke or hold to swim.     |
| E           | Equalize at the gold gauge or respond to a static judge check. |
| Q           | Charge mouthfill once, including when automatic EQ is on.      |
| T           | Take the tag and turn, turn early, or push off the pool wall.  |
| 1, 2, 3     | AIDA uses 1, 2, 3 with a mask or 1, 1, 2, 3 with goggles. CMAS uses 1 for OK. |
| C           | Cycle through tracking, chase, first-person and broadcast.     |
| V           | Toggle first person during a dive or replay.                  |
| B           | Switch to or from broadcast during play or a replay.           |
| R, S        | Recline at the buoy or use the snorkel at the buoy and in surface free swim. |
| S           | Surface in a pool swim before the target.                      |
| W, A, D, G  | Swim, turn left or right, or toggle Cruise in surface free swim. |
| R           | Start or stop a clip during broadcast playback.                |
| Pointer     | Drag to orbit, scroll or pinch to zoom, double click to center. |
| H           | Open or close photo mode during preparation and replay.        |
| F, R        | Save a photo or reset the framing in photo mode.               |
| P or Escape | Pause or resume.                                               |
| M           | Toggle audio during a dive or replay.                          |

Every discipline defaults to **1× real time**. Tap the multiplier for a single attempt or use **Settings → Game speed** to save a different default. Countdowns and the surface protocol always run in real time.

**Kick**, **Equalize** and **Turn** keep their places from the countdown to the surface. Keep one thumb on **Kick** and tap the other buttons with your other hand. The surface signals appear above them. For a second after the last stroke only the signal that is due counts, so a late tap on **Kick** costs nothing. Site previews and replays start at 1×. Use the replay scrubber and playback controls to review the dive, jump to the turn or midpoint, or watch the surface signals again. Older logbook entries without signal times end at the waterline.

## Destinations

**All sites** opens the destination picker. Use the shortcuts for Dahab, the Bahamas, Ibiza, Maui, Florida, San Diego, Tulum, Cancún or the night dives. Search accepts alternative spellings such as “Deans Blue Hole” and “Cancun cenotes”. Use the water-type filter to narrow the selection.

Choose the place label above the title to see the location source, conditions and **Preview**. Each preview plays a sample 3D dive. It leaves the saved event and target unchanged and earns no credits. Use **Turn** in a depth preview to see the bottom plate, then drag to orbit the swimmer.

| Region                     | Featured venues                            |
| -------------------------- | ------------------------------------------ |
| Bahamas                    | Dean’s Blue Hole                           |
| Dahab                      | Blue Hole and Lighthouse Bay               |
| San Diego                  | La Jolla Cove and La Jolla Shores          |
| Ibiza                      | Es Vedrà                                   |
| Maui                       | Molokini Crater                            |
| Red Sea, Egypt             | Sharm El Sheikh and Shark Reef             |
| Florida                    | Blue Grotto, Devil’s Den and Spiegel Grove |
| Tulum                      | Angelita, El Pit and Carwash               |
| Puerto Morelos near Cancún | Zapote and Kin Ha                          |

In Dahab, [Lighthouse Bay](https://freediver.dev/#info-9) uses a sheltered 40 m training buoy based on descriptions from [SSI](https://www.divessi.com/en/blog/5-reasons-why-you-need-to-go-freediving-in-dahab-1193) and [Freedive Dahab](https://freediveinternational.com/freedivedahab/). Changing the target moves the plate above the same sandy slope. The seabed is an approximation. For deeper game targets in Dahab, choose the [Blue Hole](https://freediver.dev/#site-1). Search for **Sharm** or **Shark Reef** to visit the other two Red Sea reefs. Living coral covers all of them. It is thick in the sun near the surface and thins out below.

[Es Vedrà](https://freediver.dev/#surface-71?code=CWT&target=20), off Ibiza, hangs a line of up to 55 m beside a pale limestone wall. Seagrass grows on the shelf at 8 m and red gorgonians begin below 35 m. The outer wall of [Molokini](https://freediver.dev/#surface-40?code=CWT&target=30), off Maui, falls from a bench about 5 m down. Pyramid butterflyfish hang off its lip, a grey reef shark passes and black coral grows under ledges below 30 m. Both lines are fictional.

**Deep pools** opens the indoor passport. Filter by recent openings, region, 40 m and deeper or stamp status. Sort by depth to compare the published depth with the playable line. Each first white card at a new indoor venue adds 125 credits. Completing the set adds another 1,000 credits. Existing stamps count toward completion. The bonus applies to newly earned stamps.

The 26 indoor depth pools include the 2026 launches in Hainan, Shenzhen and Shanghai. The November C-41 event and the Shanghai trial operations are identified as such. Jiande’s X·Water appears with its September 2025 launch. The game uses nominal depths, including the 42 m headline figure in the [Hangzhou account](https://www.ehangzhou.gov.cn/2025-09/11/c_294981.htm) and the Brussels operator’s [33 m designation](https://www.nemo33.be/home3.asp?ClubID=677&LG=EN). Numbers in other publications can differ. The two unconfirmed projects at the bottom of the list do not count toward the passport.

A first white card at a real location earns a stamp in **Logbook → Passport**. The passport shows your best depth there, including white cards saved by earlier versions. The fictional competition pool is separate. Every venue allows untimed surface swimming. West Bay, Lighthouse Bay, Panglao, La Jolla Shores and Casino Point also have underwater wildlife missions.

## Game modes

- Depth includes CWTB, CWT, FIM and CNF plus VWT, NLT and Skandalopetra exhibitions. A labeled line, plate, tag, lanyard and safety diver appear in the 3D scene.
- Pool includes DYNB, DYN, DNF, STA and 2, 4, 8 or 16 lengths of 50 m. Speed events allow recovery at the wall while the timer runs. In static events, manage the on-screen focus gauge while breathing normally.
- Choose a club or pro pacer in the next lane, race the fastest retained white-card replay for that distance, or swim solo. A race bonus requires a faster finish and a white card.
- Logbook contains the 10-stage World tour. Each first clear pays a bonus and adds one percentage point of game efficiency up to 10%.
- Three multi-event championships sit under Logbook → Cups. Earn a white card in each event in Competition or World tour. Depth and Pool count your best points, while Speed counts your fastest time in each event. Receive each medal bonus once, including any lower tiers you skipped.
- The shop uses game credits only. Search for a model or brand, compare it with the current kit, and buy once to equip it. Equipment bonuses activate by event. Some cosmetic items reward additional credits. Product images are illustrative. Bonuses are game mechanics and make no claims about real product performance.
- Prices follow the model and type of gear. The Molchanovs [PRO Monofin 4X Carbon](https://www.molchanovs.com/products/pro-monofin-4x-carbon) anchors the scale at 2,000 credits. Its $1,050 list price sets the proportion for the [PRO Bifins 3 Carbon](https://www.molchanovs.com/products/pro-bifins-3-carbon) ($800 → 1,525), [CORE Buoy](https://www.molchanovs.com/products/core-freediving-buoy) ($190 → 360) and [CORE Silicone belt](https://www.molchanovs.com/products/core-silicone-weight-belt) ($45 → 85), rounded to five credits. The catalog does not track live prices or availability.

### Gear references

Browse [Molchanovs](https://freediver.dev/#shop?brand=Molchanovs), [Cressi](https://freediver.dev/#shop?brand=Cressi), [Mares](https://freediver.dev/#shop?brand=Mares) or [Octopus Freediving](https://freediver.dev/#shop?brand=Octopus+Freediving). Selecting a brand, category or search term updates the link. Ownership and credit balance stay on the device.

The December 2026 catalog has 195 items across 12 categories. The 13 starter items are free. Of 182 paid options, 174 use a specific price reference, including some historical, sale, base, blade-only or indicative prices. Open a product to see the currency, source and any configuration notes. A **Comparable** link identifies each estimate. Four older fin entries, the discontinued Equalization Academy clip and three fictional One Breath belts use similar products as price references.

The game converts listings to US dollars at fixed December 18 rates from the [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) and the [Central Bank of the Republic of China (Taiwan)](https://www.cbc.gov.tw/en/lp-700-2.html), then uses the same 4X scale for all paid equipment. This keeps prices stable offline. The [catalog](src/gear-catalog.ts) records the source for each item. Keep the item IDs stable when updating it so saved purchases, kits and links survive.

The [Molchanovs bifins](https://freediver.dev/#shop/bifins?brand=Molchanovs) include short training and longer competition cuts. **Flex** shows the blades in motion. **Watch a dive** previews bifins in CWTB and monofins in CWT. The 40 interactive equipment cards use studio renders from the game. Other cards use shared illustrations.

## Tune kit

Open **Suit & weights** under [Depth & gear at Angelita](https://freediver.dev/#surface-2) or [Dive & gear at the pool wall](https://freediver.dev/#surface-4). Adjust the suit in millimetres and weights in quarter-kilogram steps. **Apply** saves the setup for future sessions. Closing the panel discards the draft. Changes to weights alone keep a World tour stage active.

- **Depth** uses one suit setting with separate freshwater and saltwater belts. The graph shows lift along the selected line. Each dot marks a change of direction, including reversals through the salt layer at Angelita. More foam increases surface lift and reduces the cold-water reserve cost. The simulated foam compresses as pressure rises, drawing on [DAN’s explanation of closed-cell neoprene](https://dan.org/alert-diver/article/drysuit-buoyancy/). The game flags setups that may stall. If full effort stops producing progress for six seconds the simulated safety team intervenes.
- **Pool** remembers a separate suit, belt and neck weight. Move the same mass between neck and waist to see pitch change while the lift reading stays steady. The trim graphic shows the angle of a passive glide and the added drag from correcting tilt or vertical drift. Static apnea leaves both weights at the wall. The collar’s shape draws on [Lobster’s modular design](https://lobsterweight.com/lobster-weight/).
- **Gear shop → Tune kit** compares a 25 m trial with the same equipment at standard settings. Test a monofin, bifins or no fins at Dean’s Blue Hole, Cenote Angelita, Lake Taupō or the competition pool. Drag the swimmer to rotate. **Save tuning** keeps the adjustments without changing the selected dive site or discipline. The logbook records which setup the diver wore.

Weight, trim, cold tolerance and force values are fictional game parameters for a single avatar. Never use these settings to choose real equipment or plan a dive.

## Explore

[Free swim at La Jolla Shores](https://freediver.dev/#swim-31) · [Watch the 10 m dive](https://freediver.dev/#broadcast-31)

La Jolla Shores opens on a sandy shelf in green water. The game sets visibility to about 6 m and places deeper lines off the canyon edge. Look for leopard sharks cruising low over the sand, a bat ray and a California halibut. Market squid visit briefly and are optional. La Jolla Cove keeps its separate kelp forest. The scenes draw on [local dive descriptions](https://xray-mag.com/content/my-favorite-shore-dive-contributors-picks), [Birch Aquarium's shark guide](https://aquarium.ucsd.edu/newsroom/southern-californian-sharks-rays-birch-aquarium) and [UC San Diego’s observations of market squid](https://jaffeweb.ucsd.edu/blog/2011/12/12/market-squid-runs-off-la-jolla-shores-beach/). Bottom contours, visibility, timing and animal paths are simulated.

At [Casino Point on Catalina Island](https://freediver.dev/#surface-39?code=CWT&target=10), look out from the buoy toward the dive flag and the three rails on the stairs. The 10 m line passes the bronze memorial. The 15 m line overlooks the remains of a glass-bottom boat. In [free swim](https://freediver.dev/#swim-39), try to frame the spots on a giant sea bass against the golden kelp. Use **Next subject** for a California sheephead or a bat ray. The game places the landmarks closer together than on the [real reef](https://cadivingnews.com/dive-spots/avalon-underwater-park-at-casino-point/).

Choose one of five free-swim locations. Photograph fifteen subjects for up to 45 stars. Center the animal and leave space around its fins and tail. The animal starts out of photo range and turned away. Hold **Swim** until it is near, then let go. An animal that is not chased gets used to you, circles back and lingers. Wait until it turns side on, or a manta comes toward you with both wings visible, and stay a little above it so that light falls on it. The four marks **Near**, **Calm**, **Side on** and **Lit** make three stars together. One star pays 20 credits, two pay 60 and three pay 130 in all. After a dive you start with the reserve you have recovered, and always with at least half. The album keeps a JPEG for each subject in browser storage when available. Select a photo and use **Save JPEG** for a copy outside the game.

Some animals are bonus photos. They join the album and earn no stars or credits. [Coral garden](https://freediver.dev/#swim-9?subject=3) in Dahab has a lionfish, a [giant moray](https://freediver.dev/#swim-9?subject=4) and a [geometric moray](https://freediver.dev/#swim-9?subject=5). Its card in Explore opens the first two directly. At [La Jolla Shores](https://freediver.dev/#swim-31), five Munk’s pygmy devil rays cross in a V on rare occasions. The finder marks them as a **Rare encounter**.

Open the [Field journal](https://freediver.dev/#explore/journal) and pick **Find subject**. Try a [leopard shark at La Jolla Shores](https://freediver.dev/#swim-31?subject=0) or a [green turtle in Roatán](https://freediver.dev/#swim-3?subject=0). Tap **Swim** for a short kick. A close, powered approach can startle the animal. Release **Swim** and keep the whole animal in view as you coast. When the ring fills, take a photo. The first quiet sighting of each subject earns 40 credits. The journal saves its date, depth and range in your browser. Animal reactions and the observation interval are game mechanics.

[Explore](https://freediver.dev/#explore) features one subject each day. Its quiet photo earns another 80 credits once per UTC day, even for a previous sighting. The subject changes at midnight UTC. **Next subject** updates the address so you can share a link directly to that animal.

Try the [Blue Channel manta](https://freediver.dev/#swim-8?subject=0) or the [whale shark](https://freediver.dev/#swim-8?subject=2) in Panglao. With **Track** on, hold **Swim** to ease into photo range at 1×. Hold **Back up** to swim horizontally away from the animal. Rotate your phone to landscape for a wider shot. Zoom changes the lens only. The stars above **Photo** rate the current frame, and **Best** shows the album score. Drag to steer freely and the finder will pick the best-framed subject.

| Control        | Action                                         |
| -------------- | ---------------------------------------------- |
| W or Space, S  | Swim forward or back up.                       |
| Drag or arrows | Steer. A and D also turn.                      |
| Q or E         | Rise or descend.                               |
| T or N         | Toggle tracking or switch to the next subject. |
| Z or scroll    | Zoom the camera.                               |
| F              | Photograph the animal named in the finder.    |
| C              | Switch between the camera and a trailing view. |
| R              | Return to the surface for a reserve refill.    |
| P or Escape    | Pause or resume.                               |

Encounters, reef geometry and wildlife routes are fictional. Explore is a game mode and does not predict sightings or actual conditions.

## Animation and environment

The anonymous diver has a 52-bone skeleton and a fitted hooded suit. The model uses [MakeHuman CC0 data](https://freediver.dev/assets/MakeHuman-CC0.txt) from a [pinned MPFB2 revision](https://github.com/makehumancommunity/mpfb2/tree/232321450cb8f1090efb30dd70465c6749dc94d6/src/mpfb/data). The optional `python3 qa/build-diver.py` rebuild requires NumPy and SciPy. The packed runtime mesh ships in `src/assets/swimmer.ts`. Dual quaternion skinning, shoulder corrections and separate finger joints support the reach, arm recovery, mask removal and hand signal. The flexible blade follows a constant-length arc. A [generated skin texture](qa/character-art.md) is fitted to the head. The moving jaw, eyelids, gaze, droplets and reflected scenery come from the animation and shading code.

Each location has a [generated panoramic waterline](qa/surface-art.md). The two swimmers, competition gear, waves, reflections and underwater scenery are rendered with Three.js and custom shaders. A second viewing direction covers the far side of each location. The sky and overhead pool structures extend past the top of the panorama. These are artistic reconstructions.

## Game design references

[Surface If You Can](https://bublik-games.com/vsplyvi/) makes pacing part of a competitive dive. One Breath lets you judge pace against your own previous attempt. [Subside](https://store.steampowered.com/app/2550040/Subside/) emphasizes the feel of moving through shallow water, which informed the stroke and coast motion in wildlife swims. The field journal draws on creature observation in [Endless Ocean Luminous](https://www.nintendo.com/en-ca/whatsnew/dive-into-some-tips-for-endless-ocean-luminous/) and the changing daily activities in [Beyond Blue](https://www.beyondbluegame.com/beyond-blue-update).

## Scope and sources

The game includes 70 real-world destinations and one fictional competition pool. These are artistic interpretations with generated scenery, shared underwater environments and procedural 3D geometry. Each venue has a shore or deck view and a reverse angle. Some nearby sites share an open-water horizon. See [the surface art and generation prompts](qa/surface-art.md). Water conditions and line limits are game settings. The presence of a location in the game does not establish real-world access or permission to dive there. The avatar, pacer, safety team, passing divers, tour and jokes are fictional. The archive includes real names and credited editorial photographs. There is no endorsement by any brand, athlete or federation.

In [Records → Portraits](https://freediver.dev/#records/portraits), open a photograph to see the athlete’s story, results, photo source and license. The gallery includes 41 athletes, including [Kateryna Sadurska](https://freediver.dev/#athlete/kateryna-sadurska) and [Maria Bobela Klovar](https://freediver.dev/#athlete/maria-bobela-klovar). Browse [all athletes with leading marks](https://freediver.dev/#records/athletes?group=Leaders) and [athletes with marks in the 2025–26 snapshot](https://freediver.dev/#records/athletes?group=Recent) regardless of photo availability. A camera badge beside initials points to a profile with an external photo story or a publisher’s athlete page. These pages require an internet connection. Portraits are included in the offline game and field guide.

The Field guide and Records screens contain per-entry links. The records snapshot includes selected senior AIDA and CMAS results reported through 8 December 2026. Unconfirmed ratification is flagged. The athlete and brand directories are curated. No automatic feeds are used.

Choose **Compare** beside a result to see selected marks from the same federation, discipline and division. Tap a point to see the athlete, date, venue and source. **Copy link** shares the selected performance. Try [women’s free immersion](https://freediver.dev/#progress/aida-fim-f), [women’s 4×50](https://freediver.dev/#progress/cmas-4x50-f) or [Luca Casalini’s under-ice bifins swim](https://freediver.dev/#progress/cmas-ice-dynb-no-suit-m/2026-03-06-luca-casalini).

Points are spaced by result, oldest to newest. Changes are relative to the best performance on the previous date in this collection. Two marks on the same date share that baseline. Intermediate marks may be missing. Under-ice, freshwater and open-sea results have separate charts.

In **Field guide → Dive sites**, search site descriptions, stories and local names. **Details** opens a second story and, where available, related athlete profiles and regional records. Regional results tell you the reported location. They do not imply the record was on the exact in-game line.

In **Records → Athletes**, each of 571 entries includes a linked mark and a career or event note. Some notes draw on multiple performances in one results file. Record holders have linked history, including provisional and earlier marks. In **Field guide → Brands**, 103 brands have two sourced notes and a link to their in-game gear. Model references can include archival gear.

Run `bun run guide` to create a separate searchable, printable **One-Breath-Field-Guide.html** alongside the offline game. This file works without WebGL and does not read saved progress. Both standalone files work locally. External reference links need a connection.

- [CMAS results](https://www.cmas.org/freediving/results.html)
- [CMAS rules](https://www.cmas.org/freediving/how-to-regulations.html)
- [Molchanovs record compilation](https://www.molchanovs.com/blogs/latest/current-cmas-and-aida-freediving-world-records)
- [DeeperBlue record compilation](https://www.deeperblue.com/freediving-world-records/)
- Three.js r180 and Manrope are bundled with their license files under `docs/assets/`. Scenery was generated for the game. Athlete photographs come from Wikimedia Commons and the Kharkiv Regional Military Administration. See [photographers, original files and licenses](qa/portrait-credits.md) for individual terms. Sound is synthesized locally.

## Publishing

GitHub Pages serves the `docs/` folder on `main` with `.nojekyll`. The game and [guide](https://freediver.dev/guide/) share the same data and artwork. Push the tested source to `main` to update both. The standalone files are optional local exports and are excluded from Git.

## Development checks

Run `bun qa/calibration.ts` to compare 16 published times in six disciplines. The [test swimmer](qa/attempt.ts) uses an elite profile, shop equipment and the same stroke controller as the game. The input pattern stays fixed within each discipline, including both 284 m results. The test uses exact published distances even when they fall between slider steps. It reports mean absolute percentage error on the tuning sample, then separately on six additional 2026 performances, including DYNB. For instance, the [indoor championship report](https://www.molchanovs.com/blogs/latest/world-apnea-aida-2026-pool-world-championships) gives a 270 m bifins swim and a 252 m no-fins swim. A separate check varies the controls to see how much pace can change. It never substitutes the closest run for the fixed-input result. This measures timing fit only. It cannot validate reserve, predict a blackout or infer anyone’s physical limits.

Run `bun run typecheck` to check TypeScript in the game, guide, build tools and tests. Use `bun test` for the full gameplay and motion suites. Run `bun run build` before publishing changes to GitHub Pages. Commit the updated bundles and HTML together. Use `bun run check:build` to detect stale files without writing changes. Both stop if `docs/CNAME` is missing or names another address, because GitHub Pages would then drop freediver.dev.

See the [December playtest](qa/realism.md) for specific scenes to try, repeated measurements and limitations.

### Following a bug across the game

Reproduce the reported example, trace the shared code and identify the other items, modes and transitions that use it. Test the affected cases alongside one that should stay unchanged. For animation, watch the approach and release as well as the final pose.

- **Gear.** Run `bun qa/monofin.ts` and `bun qa/backup.ts` to check the catalogue, equipment selection and saved kits. With Playwright, `bun run check:browser --only "gear identity"` compares pixels in both monofin shaders, changes the colour and visits the models in both orders. It also opens each 3D product on a phone-sized screen. For visual checks, use the [studio](http://127.0.0.1:5091/qa/catalogue.html) and [additional bifins and masks](http://127.0.0.1:5091/qa/catalogue.html?extra) with the preview running.
- **Buoy contact.** Run `bun qa/rise.ts` for surfacing, `bun qa/snorkel.ts` for leaving and rejoining the float and `bun qa/rope-clearance.ts` for the path of the blades. Check the wrist relative to the moving float, the head against the cover and the fins against the line. Include an interrupted departure.

### Browser suite

`bun run check:browser` runs the optional browser checks as one release check. It starts its own preview, plays every case on the current source and stops what it started. The browsers are headless and muted, and run one at a time. Run `bun run check:build` as well to confirm that the published files match that source.

| Browser | Checks |
| --- | --- |
| Chromium and WebKit | `qa/audio-return.ts`, `qa/first-link.ts`, `qa/gear-identity.ts`, `qa/dive-display.ts`, `qa/welcome.ts`, `qa/two-thumbs.ts` |
| Chromium | `qa/webgl-loss.ts`, `qa/tune-kit.ts`, `qa/tabs.ts`, `qa/full-storage.ts`, `qa/scorecard-tabs.ts`, `qa/old-address.ts` with a file it writes itself, the eight dives of `qa/turn-hud.ts`, and the 35 scenes of `qa/depth-scenes.ts` |

The suite needs [Playwright](https://playwright.dev/) with both browsers and doesn’t install them. Use `PLAYWRIGHT_PATH`, `CHROME_BIN` and `WEBKIT_BIN` for a custom installation. Each run has its own temporary folder and a free port, so two runs don’t meet.

- `--port 5091` uses that port and fails if it is taken.
- `--recovery page.html` also saves a file with the built recovery page of the old address. Without it, the report lists this one case as not run.
- `--evidence folder` keeps the output of each case and a `report.json`.
- `--only audio-return` runs the cases with that text in their name.

The exit code is 0 only when every required case passed. It is 1 if one failed, a browser or file was missing, or a script reported fewer cases than it has. After adding a case to a script, raise its count in `qa/browser-suite.ts`. A clean run with `--only` ends with 2, because it isn’t a release check.

The report repeats the lines that need watching. The sharpest edge overhead at Amed was 12 on an Apple M5, and 12 is the most the check allows. Look at the scene if it fails there, and don’t raise the limit to pass.

To check a phone, open [the buoy](https://freediver.dev/?check=phone#surface-0?code=CWTB&target=10) or [a free swim](https://freediver.dev/?check=phone#float-2) and expand **Device check** in the pause menu. It shows the build, time from starting the scene to its first animation frame, and frame intervals by phase. An interval over 20.5 ms counts as slow. The initial page download and time spent paused are excluded. The audio counter records when the browser clock advances again after a background pause. Listen for the result yourself. These readings stay in memory for one dive. Reopen the game without `?check=phone` to remove the panel.

Simulated interruptions and touches can’t replace a phone. Before a release, take a call or switch apps during a dive on a real iPhone and Android phone, listen for the sound to return, and play a dive with two thumbs.

- `bun run test` exercises simulation outcomes, maximum targets, inventory, races, replay positions, local storage, kit trials, cup payouts, reef movement, photography, destination filters, venue geometry and all 71 preview dives. It also exercises every profile and site card, checks reference URL syntax and tests first-stamp and completion payouts. Monofin checks cover blade span, arc length under load, stroke alignment at both ankles and switching gear.
- `bun run motion` checks the animated mesh for invalid values and frame-to-frame discontinuities across stroke styles, including transitions into surface signaling.
- With Playwright Chromium installed, run `bun qa/replay-layout.ts` against the files in `docs/`. This optional check uses a muted, isolated browser and blocks external requests. It checks the first-person shortcut at the buoy, nested camera changes in replay, graph controls, touch seeking, reloads and the pool finish. Set `PLAYWRIGHT_PATH` and `CHROME_BIN` for a custom installation.
- With Playwright installed, run `bun qa/submersion.ts chromium` or `bun qa/submersion.ts webkit` to play the start of two dives at each of six sites on Low. It bundles the current source in memory, stays muted and offline, and fails if a photograph or a shader reaches the GPU after the countdown starts. It uses the same variables for custom browsers.
- `bun qa/clear-water.ts` compares clear sea by day with [measured losses of light](https://doi.org/10.1364/AO.20.000177), and looks at the sun and the rock at Dahab and Dean’s.
- `bun qa/opening.ts 1 High` opens a site and plays a whole dive on a graphics context that only counts. It fails if a place needs more programs, builds, draw calls, triangles or bytes than its limit, leaves a shader for the dive, or builds the pool, kelp, cloud or evening into the shaders of a place or hour without them. Add `2 mono` for another camera or the monofin. The numbers don’t depend on the computer.
- With Playwright installed, run `bun qa/two-thumbs.ts chromium` or `bun qa/two-thumbs.ts webkit` to play with real touch points. One thumb stays on **Kick** while a second finger equalizes, turns, pauses and gives the surface signals. A separate FIM check measures the timing cue with Mouthfill on screen. It is muted and offline too, and `WEBKIT_BIN` sets a custom WebKit executable.
- With Playwright installed, `bun qa/turn-hud.ts` plays an early turn on four phone sizes in both cameras. The prompt has to stay clear of the hands, the readouts need a contrast of 4.5 against the water behind them, and no button may move under a finger. Add `first 320` for one camera and width. It bundles the current source and needs no server. Both cameras take half a minute with a GPU and over ten minutes without one, so the browser suite runs each as its own case.
- `bun qa/pull-timing.ts` checks free immersion. A glide before the next pull has to save more reserve than fast tapping, and holding **Pull** stays as it was.
- `bun qa/first-picture.ts` opens a dive in a muted Chromium that has never seen its shaders. The instruments have to be painted behind the loading screen and not while the driver builds the dive, and no frame may take more than 33 ms in the first three seconds.
- `bun qa/first-visit.ts 40 High` does without a graphics chip. Molokini and Es Vedrà have to be painted behind the loading screen while the driver links the shaders, and the short cuts through the rock off Sharm have to find what a full search finds. To time the whole wait in a real browser, name the site: `bun qa/first-picture.ts 40`.
- `bun qa/two-tabs.ts` and `bun qa/old-tab.ts` play two tabs on one save, one of them from an older version. `bun qa/abandoned.ts` leaves dives in every way a browser allows.
- `bun qa/living-reef.ts 24 High` measures how much of the shallow rock at a Red Sea site is alive. `bun qa/maui.ts` checks the wall, coral and fish at Molokini, and `bun qa/ibiza.ts` those at Es Vedrà.
- `bun qa/scene-image.ts` checks how photographs load: decoding in the background, one upload a frame, sharing between scenes when the gear changes, and the fallback to a plain image.
- Run `bun qa/audio-return.ts chromium` and `bun qa/audio-return.ts webkit` with Playwright to exercise audio interruptions in the built game. These checks use offline audio nodes and simulate an interrupted session and a frozen clock. They never send audio to a speaker. Set `WEBKIT_BIN` for a custom WebKit executable.
- `bun qa/dive-teams.ts` checks the scuba pairs and the second float, including who is out on a given visit, their distance from the reef and their return in replays. `bun qa/night-teams.ts` covers the torch pairs, the reserves and the lobster season dates.
- `bun qa/red-sea.ts` and `bun qa/reef-fish.ts` check the size, position and movement of the animals on the Egyptian reefs. Add `--sweep 24` to test targets from 8 to 130 m at Sharm El Sheikh, or add a first and last depth for a shorter run.
- `bun qa/plate-coral.ts` checks that every plate coral in the tropical photo swims is rooted in its boulder and leaves room for the animals and the camera.
- `bun qa/even-clock.ts` plays dives at 50 to 165 Hz. Each picture has to show its own instant, and the dive must stay the same as one that is never drawn.
- `bun qa/observer.ts` follows the safety swimmer and judge through the OK sign, in first person and from outside on a phone and a wide screen. `bun qa/daylight.ts` checks how light fades with depth.
- `bun qa/snorkel.ts` checks the position of the mouthpiece, mask camera, snorkel tip and support hand through surface rests, swimming and the start of a dive.
- `bun qa/arch.ts` checks the reef, both crossings, wall turns and fin clearance in portrait and landscape. With the preview server running, compare [nine frames from the Arch swim](http://127.0.0.1:5091/qa/critique.html?mode=Arch&site=1&code=CWT) or [the same opening from the line](http://127.0.0.1:5091/qa/critique.html?mode=Plate&site=1&code=CWT&target=60).
- `bun qa/anchorage.ts` checks that the buoy and safety diver stay clear of the view of the player’s face across 13,032 camera positions.
- To test two open tabs, run `node qa/tabs.ts 5091` with the same setup as the graphics recovery check below. It verifies that idle tabs don't keep saving, that open logbook rows keep their dives, and that restoring a backup replaces the photo album. `node qa/scorecard-tabs.ts 5091` finishes a dive in each tab and checks that the first scorecard still replays its own. It also checks section comparisons opened from the logbook. Run `node qa/full-storage.ts 5091` the same way to check damaged saves and restores when the browser's storage is full.
- To test graphics recovery, start `bun run preview 5091` and run `node qa/webgl-loss.ts 5091` in a second terminal with Node 24+ and Playwright Chromium installed. Use `PLAYWRIGHT_PATH` for a Playwright package outside the project and `CHROME_BIN` for a custom Chromium executable. This optional check uses a muted, isolated profile. It forces context loss in six views and verifies that Retry creates a working canvas and preserves credits, recovery and log count.
- `bun qa/broadcast.ts` checks camera paths, shaft clearances, frame composition and reproducible seeking in landscape and portrait. To measure the broadcast view, add `?broadcast=1&seconds=8` to `qa/coasts.html` in the local browser preview.
- `bun qa/lanyard.ts` checks the active fitting, cable length, slider travel, plate and body clearance, a missed first stroke, recovery, intervention and replay.
- `bun qa/backup.ts` checks that backups survive a round trip, reject unsafe or malformed files, recover damaged saves and reach other open tabs.
- `bun qa/bring.ts` joins two separate saves and checks that nothing counts twice or gets lost, also from the first published version, with another tab open and with full storage. With Playwright installed, `bun qa/old-address.ts` does the same in a muted browser at the old and new addresses, without a network. Give it the built recovery page to test that as well.
- Players of nikolays.github.io/one-breath get their save as a file from a separate page at that address. `recoveryLive` in `src/bring.ts` shows **Bring my progress** in Settings and the link to the page. If the page ever goes offline, set it to `false` and build the game again to hide both. **Restore backup** opens the same file either way.
- `bun qa/warning.ts` follows the warnings at every level and checks that there is enough left for the way up. `bun qa/urge.ts`, `bun qa/first-dive.ts`, `bun qa/equalize.ts` and `bun qa/failures.ts` play a beginner’s dives and usual mistakes. `bun qa/carry-over.ts` holds what a depth best is worth in the other disciplines.
- `bun qa/profile.ts` checks saved measurements, interpolation, effort carryover, wall recovery limits and older logbooks.
- `bun qa/turn-warning.ts` obeys every low reserve warning across disciplines, venues, lung sizes and experience, with the stroke held, tapped and released. It also checks that ignoring one still ends the dive and that planned dives stay quiet.
- `bun qa/recovery.ts` checks repeat dives after different surface intervals, early exits, recovery across equipment and site changes, and reserve accounting in charts and replays.
- `bun qa/vitals.ts` compares prompt turns and prolonged stops across four frame rates and checks replay, recovery and intervention. `bun qa/plate.ts` tests fingertip contact through the delayed turn.
- `bun qa/sphera.ts` checks the price, fit and curve of the Sphera X. `bun qa/mist.ts` checks when a lens fogs, that a replay shows the same lens, and that the view keeps clear of the line and the instruments.
- `bun qa/float.ts` checks the resting elbow, wrist angle, fingertip clearance and continuous mask contact as seen in the Dahab preparation and surface protocol.
- `bun qa/emergence.ts` checks the diver and camera together through the last four seconds of ascent, with angled views, both float sizes and finishes at both ends of a pool. It also checks blade clearance around the line during the turn.
- `bun qa/eyes.ts` drives the live skeleton and camera without a GPU, checking fingertip placement, airway height, rotation between frames and the first-person surface protocol. [PNG verification](http://127.0.0.1:5091/qa/shore.html?site=0&mode=Breath&pose=84&png=1) decodes an exported frame and checks that the render resolution recovers.
- `bun qa/check.ts --matrix` prints the gear and pacing comparison.
- `bun qa/season.ts 3450 /tmp/one-breath-season.ndjson` runs a real-time series at varied frame rates. It reloads the engine between trials, checks numerical bounds and reports results. Advanced attempts deliberately include underpowered kits.
- `bun qa/circuit.ts 3605 /tmp/one-breath-circuit.ndjson` runs a separate real-time tour and progression test. It exercises the 3D rig at varied frame rates, upgrades gear, saves the simulated profile in memory and measures replay error. `bun run test` plays the same hour with `--fast`, on a clock of its own, in about half a minute. The long tests do not access player saves.
- `bun qa/transitions.ts 16 1` samples all vertices under different stroke and input timings. The fast check uses `bun qa/transitions.ts`.
- `bun run preview` starts an uncached local server. Use [the pose inspector](http://127.0.0.1:5091/qa/pose.html), [the waterline inspector](http://127.0.0.1:5091/qa/shore.html), [the frame benchmark](http://127.0.0.1:5091/qa/render.html) or [the 71-venue run](http://127.0.0.1:5091/qa/coasts.html). The last one checks the position of the mouth and camera, texture loading, WebGL errors, frame intervals and disposal. Use [the orbit test](http://127.0.0.1:5091/qa/coasts.html?orbit=1&seconds=8) to check both views at every venue. Leave the benchmark in the foreground.
- [The surface benchmark](http://127.0.0.1:5091/qa/render.html?suite=surface&quality=High) cycles through three camera positions at Dahab, Angelita and La Jolla Shores. Counts include offscreen passes. Append `&sync=1` to measure time through a one-pixel readback. This forces the browser to wait for rendering, so compare only matching modes, viewport sizes and devices.
- [The entry benchmark](http://127.0.0.1:5091/qa/render.html?suite=entry&sync=1&duration=4) starts at the buoy at Dean’s, Dahab, Angelita and La Jolla Shores. It reports site setup, the first splash, the waterline crossing, the slowest frame, peak script time and new graphics programs. It samples the first two seconds at fixed 1/30 s steps so a stall can’t skip the crossing. The following line measures repeated crossings.
- [The shoreline check](http://127.0.0.1:5091/qa/render.html?suite=waterline) isolates the rocks at Dahab and Dean’s in the Chase camera. It counts stray pixels below the waterline and missing pixels in the air. Both counts should be zero.
- [The Pacific swell check](http://127.0.0.1:5091/qa/render.html?suite=swell) samples the same patch of open water to the left of the swimmer at La Jolla Shores and Cove. It renders 38 frames at 24 simulated frames per second, with a fixed 640 × 340 canvas. Compare the 99th percentile of frame-to-frame brightness changes alongside the average contrast. Inspect the crests in motion as well. A blurry wave can score a low brightness change.
- [Chase camera timing](http://127.0.0.1:5091/qa/render.html?suite=entry&sync=1&duration=4&view=1&sample=7) extends the first crossing to 2.5 seconds and follows the lens through the slower transition. With either camera, adding `&sample=7` to the synchronized entry test measures the frame seven seconds into each dive. The result is the median of eight readbacks after two warm-up frames.
