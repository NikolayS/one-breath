# One Breath · December 19, 2026 playtest

## Try the changes

| Open | What to check |
| --- | --- |
| [La Jolla Shores](https://nikolays.github.io/one-breath/#surface-31) | Turn the camera toward the pier, then look back at the grip. Recline, sit up and swim away. For leopard sharks, choose a 10 m line and look down near the plate. |
| [Children’s Pool offshore](https://nikolays.github.io/one-breath/#surface-70) | The wall is in the distance across the water. Look for sandstone and the harbor seal. This shares the Cove’s stamp. |
| [Dahab](https://nikolays.github.io/one-breath/#setup?site=1&code=CWT&target=30&system=AIDA&auto=1) | Hold the kick through the countdown. The diver folds, lifts the blade and waits for it to re-enter before loading the first kick. Release in descent, then tap again as the arms relax. |
| [Cenote Angelita](https://nikolays.github.io/one-breath/#setup?site=2&code=CWT&target=40&system=AIDA) | Try the pressure meter and one mouthfill charge. Look for the submerged tree, cloud and refraction. On the surface, [swim toward Steve](https://nikolays.github.io/one-breath/#float-2). |
| [90 m with automatic EQ](https://nikolays.github.io/one-breath/#setup?site=0&code=VWT&target=90&system=AIDA&auto=1) | Skip Mouthfill. The unfilled meter should stay empty, the descent should stop and the diver should turn early. Let the diver sink back and check that the result never exceeds the turn depth. Retry and tap Charge mouthfill to check the meter and logbook. A beginner may run out of reserve before finishing. |
| [Free immersion](https://nikolays.github.io/one-breath/#setup?site=9&code=FIM&target=30&system=CMAS&auto=1) | Follow the hand as the body slides past it. Check the hand-only surface finish. |
| [Diveye-inspired broadcast](https://nikolays.github.io/one-breath/#broadcast-0) | Watch the switch from the surface to the vertical tracking camera. The player and time display use the same replay. |

## Findings and measurements

These are regression checks against the game rig and timing. They do not validate human physiology.

- [Blue Corner](deep.mjs) checks 12 releases at the first positive glide prompt, after tagging 55 m. It covers CWT, CWTB, CNF and FIM with 30, 90 and 120 simulation steps per second. A separate reversal check holds speed fixed and changes only the phase. At neutral buoyancy a stationary diver must stay still.
- Run the preview server and open [Window at Angelita](critique.html?site=2&mode=Window) and [Window at Dahab](critique.html?site=1&mode=Window). Each sheet shows three depths looking vertically up, near the critical angle and beyond it. Check the canopy, wave distortion and transitions at the reef.
- [Monofin geometry](monofin.mjs) measures the 4X and Hyper Carbon bounds, samples the Hyper Carbon pocket angle, then flexes all 12 models. [Product checks](field-study.mjs) pin specific references to stable save IDs.

- The [buoy test](float.mjs) ran 2,250 frames. The largest support wrist angle was 8.14°. Sampled fingertip skin cleared the float by 0.16–0.36 mm. The [mask test](strap.mjs) checks 52 points on the strap over 61 poses including reverse playback. At close range it can still flatten over the hood.
- A reviewer reproduced a hand snap by interrupting a constant-weight glide after 1.7 seconds. The largest change in hand displacement fell from 49.5 to 6.2 mm per frame at 90 Hz. A free-immersion restart after 2.4 seconds reached 4.66 m/s, down from 8.29. The [pull test](pulls.mjs) measured 0.26 mm of knuckle drift while loaded. [Restart cases](restart.mjs) cover the glide and re-press.
- A separate tap test found that parking the old stroke could consume the queued one. [All 1,848 timing combinations](glide.mjs) retained their new stroke after the fix. The independent review also checked 1,904 short taps at four update rates.
- The desktop [browser run](coasts.html) included 71 scenes, 788 seconds and 85,171 measured frames with changing weather, lighting, viewpoints and orbit. Balanced quality averaged 119.8 FPS above water and 118.7 below, with 35 frame intervals over 50 ms and zero reported scene errors. This measures one desktop browser. A portrait browser window exercises layout but cannot measure mobile GPU speed or heat.
- Portrait checks identified a cropped seawall, light shafts ending at the sand mesh and a sub-millisecond difference between the time of the last replay frame and the judge camera cut. The new [playback check](playback.mjs) samples both sides of that timestamp.

## Plate and turn · December 20

For the [Dahab tag and turn](https://nikolays.github.io/one-breath/#ascent?site=1&code=CWT&target=90&hold=10), [plate checks](plate.mjs) measure both hands in world space. Across 3,268 frames in CWT, CWTB, FIM and CNF, the supporting grip stayed within 2.4 mm of its station and wrist bend stayed under 15°. The test measures joint positions and the space between thumb and fingers. Individual fingertips can still compress into the line. [Pressure checks](deep.mjs) cover the last movement step at five update rates. [Load checks](vitals.mjs) compare both directions of simulated lift, neutral balance and a supported sled.

The [turn camera test](ascent.mjs) projects both blades through the pivot at five portrait sizes. In 4,050 samples across Dahab, Angelita and La Jolla Shores, the smallest side margin was 4.8% of the screen width. Dragging the camera or zooming in can still crop the fins.

## Limits

The [coasts](surface-art.md), [character](character-art.md) and [stroke motion](stroke-study.md) are reconstructions. The [San Diego grid](la-jolla.md) is historical. The game adds fine terrain, activity and wildlife. Wave motion is scaled. Visibility can be set from a player’s observation. Real water, access, rescue and competition rules can differ substantially. Use the game solely for entertainment.

The game includes a curated records snapshot, public profiles, illustrated equipment and a synthetic voice. Official sources remain linked from the in-game directory. Social posts are read by the player and pasted locally. The game does not monitor feeds or broadcast to YouTube.
