# One Breath · Make each dive feel different

## 27 December · Two ways back up

[Race pace](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA) · [Relaxed pace](https://freediver.dev/#ascent?site=1&code=FIM&target=55&system=AIDA&pace=relaxed) · [CMAS 2×50](https://freediver.dev/#setup?site=4&target=100&code=2%C3%9750&mode=Competition&system=CMAS)

The same diver can take the same line and spend a different amount of time between pulls. Compare both returns at 1×. Shared previews keep one swimmer and kit across targets at the same site. In the pool, a held stroke carries through the turn, fatigue builds across lengths and the final pad ends the three current CMAS speed races in Competition.

The [timing study](qa/competition-study.md) includes the mismatches. The next comparisons need independently logged bifin splits, different swimmers, and separate measurements for the ride and the return in Variable Weight.

## 25 December · Company in the water

[Dive Casino Point after dark](https://freediver.dev/#setup?site=39&code=CWT&target=15&system=AIDA&light=Low%20light) · [Snorkel at Shark Reef](https://freediver.dev/#float-45) · [Go below the cloud at Angelita](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=47&pause=1)

These features are in the current build. Visits vary, so some dives are quiet. The [handbook](HANDBOOK.md#other-divers-and-night-dives) explains how to find each one.

| In the game | Where to try it |
| --- | --- |
| Scuba pairs and freediving teams by day | [La Jolla Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=15&system=AIDA&at=20&pause=1), [the Blue Hole](https://freediver.dev/#ascent?site=1&code=CWT&target=20&system=AIDA&at=5&pause=1), [Lighthouse Bay](https://freediver.dev/#ascent?site=9&code=CWT&target=30&system=AIDA&at=12&pause=1), the Shores, Children’s Pool and Casino Point |
| White and red torches on some nights | The four California sites in **Low light** |
| Lionfish, morays and reef fish in Egypt | A surface swim at [Sharm El Sheikh](https://freediver.dev/#float-24), [Shark Reef](https://freediver.dev/#float-45) or [the Blue Hole](https://freediver.dev/#float-1), and [Coral garden](https://freediver.dev/#swim-9?subject=3) in Explore |
| An OK sign returned in first person | [Dean’s Blue Hole](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.72&pause=1&view=first) and every other site |
| Daylight that follows water clarity | [El Pit](https://freediver.dev/#ascent?site=35&code=CWT&target=30&system=AIDA&at=24&pause=1), [the Arch from the line](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=80&pause=1) and [Angelita](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=33&pause=1) |

**Easier to play and to watch**

- On a phone, a second finger can press any button while your thumb holds **Kick**.
- **Low reserve** comes in time to swim home with the button held, and says roughly what the way up takes. After a missed goal, the next one is your personal best again.
- Plate corals grow out of the boulders at [West Bay](https://freediver.dev/#swim-3?subject=1), [Panglao](https://freediver.dev/#swim-8) and [Coral garden](https://freediver.dev/#swim-9?subject=1).
- At [Shark Reef](https://freediver.dev/#float-45) and the other Red Sea swims, stop beside a lionfish or a moray for a closer look.
- At the plate, thumb and index finger keep the tag until it folds back onto the wrist. Bare hands under water have the same light as the face.
- During play every picture shows its own instant, so the water beside your diver no longer trembles.

Several details remain open. A slow answer to **Low reserve** can still end in a blackout near the surface if you keep kicking. Scuba pairs carry no torches at dusk. The reef fish at the Blue Hole look small from the surface because they live 4–6 m down on the Saddle. Sea goldies, butterflyfish and parrotfish have no photo cards. The California shoreline still uses painted layers beside the 3D pier and Casino. Frame pacing on a physical phone is unmeasured.

## 24 December · Casino Point, Catalina Island

[Dive at Avalon](https://freediver.dev/#surface-39?code=CWT&target=10) · [Photograph wildlife](https://freediver.dev/#swim-39) · [Field study and comparisons](qa/catalina.md)

The [previous camera](https://freediver.dev/screenshots/catalina-before.jpg) cut off the roof. The new [surface view](https://freediver.dev/screenshots/catalina-day.jpg) frames the ballroom, flag and stairs. The entry and harbor arm are 3D, with separate distances for the building and the bay. The [night view](https://freediver.dev/screenshots/catalina-night.jpg) lights the arches and lantern. On a [phone](https://freediver.dev/screenshots/catalina-entry.jpg) the vitals sit above the roof.

The three line positions share one slope. Look for the [bronze memorial](https://freediver.dev/screenshots/catalina-memorial.jpg) near the 10 m turn and the [boat ribs](https://freediver.dev/screenshots/catalina-wreck.jpg) below the 15 m plate. The fifth photo location adds three subjects, bringing the journal to 15 sightings and 45 possible stars. Existing album keys stay in place.

Silent WebKit and Chromium sessions covered the menu, [quiet shot](https://freediver.dev/screenshots/catalina-camera.jpg), subject URLs, journal reload, album, site details and screen rotation. Testing the actual menu caught a loading failure that isolated renders missed. The loader now checks the texture used by each bed. The foreground fits one draw call per pass and stays below 6,000 triangles on Low and 20,000 on High.

Independent still review scored daylight 8.8, night 8.4, underwater 8.7 and mobile controls 9.0 out of 10. The next visual targets are the bass fin edges and contrast between neighboring windows. Phone-sized browser checks leave hardware frame pacing on iPhone unmeasured.

## 24 December · La Jolla Shores and the view from the line

[Start at La Jolla Shores](https://freediver.dev/#surface-31?code=CWT&target=10). On a phone, look along the beach from Scripps Pier to the lifeguard station. In landscape, both fit in the opening view. The station gets smaller as the line moves offshore. The sand gives way to darker clay on the deeper lines.

| View | Earlier build | Current game frames |
| --- | --- | --- |
| Beach and station | [Beach](https://freediver.dev/screenshots/shores-park-before.jpg) | [Wide view](https://freediver.dev/screenshots/shores-park.jpg) · [Kellogg Park](https://freediver.dev/screenshots/shores-station.jpg) · [Pier on a phone](https://freediver.dev/screenshots/shores-pier-phone.jpg) · [Surface signal](https://freediver.dev/screenshots/shores-park-signal.jpg) |
| Seafloor | [Sand](https://freediver.dev/screenshots/shores-bed-before.jpg) | [Sand dollars and shadows](https://freediver.dev/screenshots/shores-bed.jpg) · [Canyon](https://freediver.dev/screenshots/shores-canyon.jpg) |

### What changed elsewhere

- The coast now recedes around headlands. This removes a second strip of land that cut through the sky at several island sites. [Kin Ha](https://freediver.dev/screenshots/kin-ha-daylight.jpg) and Devil’s Den have rock ceilings with daylight openings. At [Carwash](https://freediver.dev/screenshots/carwash-stems.jpg), submerged stems meet leaves at the surface. Four batches replace 69 separate draws for the lilies.
- Eight new terrain meshes include [Molokini’s outer wall](https://freediver.dev/screenshots/molokini-wall.jpg) and [Barracuda Lake’s limestone](https://freediver.dev/screenshots/barracuda-ridge.jpg). There are also changes to shelf shapes and attached plants at other sites. See the [offshore reference notes](qa/offshore.md).
- All 26 deep pools have individual wall finishes. Compare [Y-40’s stepped platforms](https://freediver.dev/screenshots/y40-platforms.jpg) with [Dubai’s viewing gallery](https://freediver.dev/screenshots/dubai-gallery.jpg). The static room costs 3–12 draws per view, excluding the athlete, line, water and safety team. See the [pool study](qa/pool-study.md).

### Checks and remaining work

We compared 71 venues in muted WebKit at the surface and underwater. We also checked ten venues in Chromium, including the Shores on a phone-sized viewport. The [Shores checks](qa/la-jolla.md#checking-the-shores) cover 1,327 seafloor contacts. The offshore test checks 1,152 camera views and the positions of all 216 blocks on the Molokini wall at both detail levels.

The independent still-frame review put the Shores at 8.3/10 above water and 8.1/10 on the sand. The canyon and offshore rocks scored 7.4/10 before the final terrain changes. Next, break up the flat faces in close views of the canyon, improve the soft cliff edge in Tenerife, and replace the shared canopy art in the open cenotes. The pool shafts still share some geometry. These are interpretations of the sites. The checks do not measure frame rate on an iPhone.

## 24 December · Skin, mask fit and Angelita’s cloud

| View | Before | Current |
| --- | --- | --- |
| Mask from the side | [Straight bands](https://freediver.dev/screenshots/strap-fit-before.jpg) | [Bands following the hood](https://freediver.dev/screenshots/strap-fit.jpg) |
| OK sign in daylight | [Old highlights](https://freediver.dev/screenshots/daylight-ok-before.jpg) | [New contact and skin](https://freediver.dev/screenshots/daylight-ok.jpg) · [Whole hand](https://freediver.dev/screenshots/daylight-signal.jpg) |
| Angelita at 28 m | [Flat layer](https://freediver.dev/screenshots/angelita-billows-before.jpg) | [Billows and fallen branches](https://freediver.dev/screenshots/angelita-billows.jpg) · [Torch at the divide](https://freediver.dev/screenshots/angelita-torch.jpg) |

The [surface replay at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=10&system=AIDA&at=23.24&pause=1&view=side) shows the thumb and index closing around an open circle. The close-ups above use the game renderer with a tighter camera. The hood now carries a shadow that lifts with the bands. The hand has softer highlights, curved nail beds and rounded pads. The extra 312 vertices are calculated once when the shared mesh loads.

In the [side view at Angelita](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=31.5&pause=1&view=side), watch the cloud curl around the mound. I used [Angelita photos](https://www.cenoteangelita.com/cenote_info.htm) and [Deep Mexico’s site description](https://www.deepmexico.com/es/experiences/angelita-cenote-diving) as references for this interpretation. In [first person](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=33.4&pause=1&view=first) the torch catches suspended particles before the branches disappear. The [browser test](qa/browser/cloud.ts) checks that aiming the beam away restores the unlit scene.

I compared silent WebKit and Chromium captures and checked 569 OK signals, 2,855 pool frames and 1,708 tag transfers. Mesh tests now check [contact across at least 6 mm](qa/surface.ts) and a [band centreline within 3 mm of the hood](qa/strap.ts) from ear to nape. Independent visual review scored the straps 8.5/10, skin and cloud 8/10 and fingers 7.8/10. At an oblique angle the nails still appear to meet before the pads. Looking across the cloud, a faint horizontal band remains.

## 24 December · Finding the lifeguard tower at La Jolla Cove

The [old phone view](https://freediver.dev/screenshots/cove-before.jpg) showed a cypress and a grassy cliff. At [the buoy](https://freediver.dev/#surface-30?code=CWTB&target=10) you can now see the [lifeguard station and both beach stairways](https://freediver.dev/screenshots/cove-lookout.jpg). The [wider view](https://freediver.dev/screenshots/cove-point.jpg) shows the cave mouths, the low sandstone shelf and the village behind the palms. The station is part of a [reconstructed panorama](qa/la-jolla.md#visual-references). The distant bluffs and Scripps Pier move more slowly than the nearby point as you swim.

I checked the menu at four screen sizes and the buoy in muted mobile WebKit and Chromium. I also checked dusk and low light. With time held fixed, a full camera rotation returned a pixel-identical frame. The [coastal test](qa/la-jolla.ts) now checks that the tower and stairs fit a narrow portrait view.

## 24 December · Sharing the frame you tapped

In mobile WebKit I tapped the [speed graph](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=38.59&pause=1&view=side&graph=speed) at 38.59 s. The diver moved, but reloading the page took me back to the turn at 92.25 s. WebKit delivered the new slider position and the finger release without a final change event.

The game now saves the selected frame on release, once per gesture. The [replay test](qa/replay-layout.ts) checks the link immediately after the tap and reloads both the full graph and the ten-second view. It passed in silent mobile WebKit and Chromium, along with keyboard seeking, camera changes, both pool walls and the ten buoy layouts.

## 24 December · The view through the mask

Both reviewers spotted [a dark flash](https://freediver.dev/screenshots/lift-flash.jpg) during the [first-person surface protocol](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=147.48&view=first). The camera was looking straight into the nose pocket as the seal broke. The view now shifts to the eye opposite the hand, keeping [the horizon visible through the wet lens](https://freediver.dev/screenshots/lift-clear.jpg). It returns to centre before the OK sign.

The [camera test](qa/eyes.ts) follows the sightline through the lens in nine AIDA finishes, including both pool walls and closely spaced inputs. I checked the release in muted WebKit at 320 × 675, 390 × 764 and 844 × 390. The reviewer confirmed the flash was gone. The lower rim still looks angular very close to the eye.

## 24 December · The first three kicks after the turn

Watch the [80 m ascent at Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=95.13&view=side). The [monofin stroke](https://freediver.dev/screenshots/monofin-load.jpg) now runs through the middle of the back. The hips follow the kick while the hands hold a steadier line. In the [old close-up](https://freediver.dev/screenshots/monofin-waist-before.jpg) the weight belt stood away from the back. The [new strap](https://freediver.dev/screenshots/monofin-waist.jpg) tapers in at the waist. A small lip is still visible at full extension.

The [stroke test](qa/stroke-quality.ts) samples 193 frames each at Dahab, Dean’s and Angelita. At 80 m, the largest bend between thigh and pelvis fell from 22.2° to 19.2°. Wrist travel fell from 35 to 21 mm with the same 574 mm of heel travel. The neck now moves a little more relative to the upper back, peaking at 15.3° instead of 13°. The [belt test](qa/belt.ts) measured mean clearance at the top of the lower back dropping from 14.3 to 8.6 mm in CWT. The outer surfaces stayed clear of the suit across 13,295 frames.

## 24 December · Switching windows while the game stays visible

I reproduced another way to lose sound. A window can lose focus without the page ever going into the background. When I simulated the browser closing the audio context during that switch, the game failed to reopen it in all six tests across WebKit and Chromium. The [buoy](https://freediver.dev/#surface-0?code=CWTB&target=10), [free swim](https://freediver.dev/#float-2) and [replay](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA) now recover on return.

The game reuses a working mixer. If the browser closed it, the game tries to open a fresh one once per window switch. If the device is still unavailable, [Resume sound](https://freediver.dev/screenshots/resume-sound.jpg) stays on screen. Moving focus between controls leaves the retry alone. A muted game stays muted and a timed dive waits for you to resume.

If a call ends after the game is back on screen, the browser can update its audio session without sending the final event. The existing clock check now detects that change even when the old mixer is gone. It tries once, then leaves the speaker button available if the device refuses.

An independent reviewer found a second problem during calls. The browser could say the audio clock was running while the device was unavailable. In the reviewer’s simulation the game queued four cues during four interrupted checks. The same test now queues zero. On return, the mixer picks up at the current depth and stroke.

The [browser checks](qa/audio-return.ts) and [clock tests](qa/audio-playback.ts) passed with simulated interruptions and silent offline audio. They verify the mixer state and volume. Actual speaker output after a switch in iPhone Safari and Chrome remains unverified.

## 24 December · A clear OK at both ends of the pool

At the [100 m finish](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=79.87&pause=1&view=side), the lane number used to [show through the hand](https://freediver.dev/screenshots/signal-block-before.jpg). Now the camera [rises from the water](https://freediver.dev/screenshots/signal-block.jpg) as the swimmer recovers. The wrist turns with the shoulders at [the opposite wall](https://freediver.dev/screenshots/signal-far.jpg). The starting blocks cast shadows across the tiles, and the backdrop follows the height of the camera above the deck.

In the [pool test](qa/pool-motion.ts), a starting block appeared behind the fingertips or the centre of the circle in 190 of 256 frames. The same 1,280 sightlines now clear the blocks in all 256 frames. The test also checks the spacing of the three raised fingers in 176 [first-person frames](https://freediver.dev/screenshots/signal-pool-first.jpg) at four screen sizes.

An independent reviewer scored readability from the deck 9.3/10, up from 6.5. The higher angle leaves less sky in view. Readability in [first person](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=79.77&pause=1&view=first) reached 8.5/10. The little finger still sits partly behind the ring finger.

## 24 December · Resting a hand on the buoy

At [La Jolla Shores](https://freediver.dev/#surface-31?code=CWT&target=10), the [resting hand](https://freediver.dev/screenshots/buoy-grip-shores.jpg) opens at the thumb and curls around the float. Compare [the old shadow](https://freediver.dev/screenshots/buoy-grip-before.jpg) with [the five contact points](https://freediver.dev/screenshots/buoy-grip.jpg). Each finger flexes a little more on [the narrow CORE cover](https://freediver.dev/screenshots/buoy-grip-compact.jpg). The close-ups isolate the hand and buoy for inspection.

The [surface test](qa/float.ts) measures all five fingertips at 40 points in the swell on four buoy shapes. Across the three compact covers, the largest measured gap fell from 5.30 mm to 0.21 mm. On the training buoy it rose from 0.28 mm to 0.49 mm as the knuckles relaxed. None of the 800 samples went through the cover.

Independent review rated the training grip 8.5/10, up from 6.5, and the compact grip 8.3. Wet skin still has a waxy sheen in close-up.

## 24 December · Wind and foam at La Jolla

At [La Jolla Shores](https://freediver.dev/#surface-31?code=CWT&target=10) the foam used to form [a row of white patches](https://freediver.dev/screenshots/swell-before.jpg). Now the wind carries [broken crests](https://freediver.dev/screenshots/swell.jpg) across the green water. At [the Cove](https://freediver.dev/screenshots/swell-cove.jpg) the swell continues into the distance. Reflections soften sooner [at eye level](https://freediver.dev/screenshots/swell-diver.jpg).

The new [Pacific swell check](qa/browser/swell.ts) tracks brightness in a patch of open water over 38 frames. At the Shores, the 99th percentile of brightness changes fell from 52 to 44 levels out of 255 in both Chromium and WebKit. At the Cove it fell from 46 to 44 in Chromium and 45 to 43 in WebKit. Contrast also fell slightly. The test includes camera motion and measures only that patch.

Independent visual review gave the Shores 8.4/10, the Cove 8.5 and first person 8. Pale loops in the foreground reflections still give away the simulation.

## 24 December · Where the cliff meets the sea

At [Dean’s Blue Hole](https://freediver.dev/#surface-0?code=CWT&target=10), turn toward the limestone. Compare [the old stretched bluff](https://freediver.dev/screenshots/deans-cliff-before.jpg) with [the new outline](https://freediver.dev/screenshots/deans-cliff.jpg) and [the portrait view](https://freediver.dev/screenshots/deans-cliff-phone.jpg). The cliff and the rocks in front of it now share the same horizontal projection. At [Dahab](https://freediver.dev/#surface-1?code=CWT&target=10), compare [the blue stripe under the shelters](https://freediver.dev/screenshots/dahab-bank-before.jpg) with [the new reef edge](https://freediver.dev/screenshots/dahab-bank.jpg). Both shores now shift vertically as the camera rises above the water.

An independent reviewer scored Dean’s 8.1/10 in landscape and 8/10 in portrait, and Dahab 8.5/10. The near rocks still look sharper than the distant image on a phone. In silent headless Chromium, [waterline checks](qa/browser/waterline.ts) found zero rocks leaking underwater or missing in air at both sites on Low, Balanced and High. All 75 Bun tests passed.

## 24 December · When focus returns last

I found another way to lose sound on a window switch. If the browser showed the page while it still reported itself hidden, then sent only a focus event once visible, [the buoy](https://freediver.dev/#surface-0?code=CWTB&target=10), [free swim](https://freediver.dev/#float-2) and [replays](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA) all stayed silent. All six simulated cases failed in headless WebKit and Chromium.

The [same six cases](qa/audio-return.ts) now resume on focus using the existing audio device. Mute and manual pause still hold, and timed dives wait for Resume. Opening [a paused replay](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=139&pause=1) makes zero attempts to open a device in both browsers. These silent tests use offline audio nodes. I haven’t confirmed the event order or speaker output on a physical iPhone.

## 24 December · Keeping eye contact

Watch the [last few seconds at La Jolla Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.72&view=side). The eyes follow the mask, settle on the judge and counter the nod during [“I’m OK”](https://freediver.dev/screenshots/gaze-reply.jpg). The swimmer’s jaw now starts to close as the chest fills. Compare the same frame [before](https://freediver.dev/screenshots/gaze-before.jpg) and [after](https://freediver.dev/screenshots/gaze.jpg). The outer fingers curl a little more in the [OK signal](https://freediver.dev/screenshots/gaze-signal.jpg).

In [786 samples of AIDA and CMAS finishes](qa/finish.ts), the peak angle between the simulated gaze and the judge’s position fell from **17.71° to 0.82°**. That measures the direction sent to the eye shader. An independent reviewer scored eye contact and facial expression **8/10** each and the signal **9/10** after a second pass on the eyelids. The lips still pinch a little on the rounded vowel.

## 24 December · Keeping the monofin in view

On the [way back up in Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=139&view=side), watch the blade bend through the kick. The training camera [used to look along its edge](https://freediver.dev/screenshots/wings-before.jpg) as the safety swimmer joined. The [new view](https://freediver.dev/screenshots/wings.jpg) follows the turn and opens up for both escorts. On [short swims at La Jolla Shores](https://freediver.dev/screenshots/wings-shores.jpg) the camera waits longer before moving across. The [phone controls](https://freediver.dev/screenshots/wings-controls.jpg) leave room for the yellow hood.

Compare the arch [before](https://freediver.dev/screenshots/wings-arch-before.jpg) and [after](https://freediver.dev/screenshots/wings-arch.jpg) at 64 m. The first adjustment lost the left rim, so I eased back the camera rotation. Independent review scored the revised composition **8.7/10** at the arch and **8.5** at La Jolla. Blade visibility improved from **4.5 to 8.5**.

The [training camera test](qa/safety-team.ts) covers six dives on a 390 × 764 screen. The blade projected less than 8 px across in 778 of 1,487 samples before the change and none afterward. The closest sampled blade point stayed 7 px from the line. A wider check across 25 dive plans, three screen sizes and a second phone run with motion off still found 33 narrow views in 15,400 samples. The checks cover the arch and selected parts of the ascent. Rotating the camera manually can still hide a fin.

## 24 December · Meeting the safety swimmer

Watch the yellow hood on a [25 m free immersion ascent](https://freediver.dev/#ascent?site=0&code=FIM&target=25&system=AIDA&at=42.25&view=side). The swimmer [approaches diagonally](https://freediver.dev/screenshots/escort-fim.jpg), brakes with one palm and folds the knees to turn. As the diver glides, the escort eases off the kick and follows the diver’s face independently of the shoulders.

In Dahab the line [used to cover the mask](https://freediver.dev/screenshots/escort-in-before.jpg). Compare [the same instant now](https://freediver.dev/screenshots/escort-in.jpg). At Dean’s Blue Hole the [old phone view](https://freediver.dev/screenshots/escort-shallow-before.jpg) cut off a fin. The [wider view](https://freediver.dev/screenshots/escort-shallow.jpg) keeps the turn visible at the cost of making the player a little smaller.

[Seven training camera checks](qa/safety-team.ts) sampled 2,618 frames at 24 fps across CWT, CWTB, FIM and CNF. At 390 × 764 the point tracked on the hood stayed at least 14 px from the line. The sampled fin tips had at least 8 px of left margin. These measurements cover the approach and part of the ascent.

Independent review of the phone sequences rated the approach **8/10** (previously 5.5), clarity **8.5** (previously 8) and movement **8** (previously 6). The escort still looks upright during a long glide and the two fins sometimes overlap in profile.

## 24 December · Where did the seconds go in the pool?

Repeat a [75 m swim](https://freediver.dev/#setup?site=4&code=DYN&target=75&system=AIDA) in Training. The [gold tick](https://freediver.dev/screenshots/pool-pace.jpg) follows your last matching white card. In the [Logbook](https://freediver.dev/#logbook), tap a length to see the approach, wall contact and push-off. A length ends at first contact. Waiting and turning count toward the next length. This works for DYN, DYNB and DNF, including finishes halfway down the lane.

The [old result](https://freediver.dev/screenshots/pool-log-before.jpg) left a 6.1 s difference unexplained. In [two simulated 125 m swims](https://freediver.dev/screenshots/pool-log.jpg), the diver pressed Turn after 0.15 s and 3.35 s at the second wall. Tap **Wall** to compare [this swim](https://freediver.dev/screenshots/pool-turn-now.jpg) and the [previous swim](https://freediver.dev/screenshots/pool-turn-previous.jpg) at contact from the same angle. The replay clock stops at the judged time, even as the surface protocol continues.

In a silent, full-speed browser test the swimmer finished 75 m in 58.7 s. I also caught a mistake in the controls guide. In AIDA mode with a nose clip and goggles, press **1 twice** to remove them separately, then **2** and **3**. [Simulation checks](qa/debrief.ts) cover five distances in three disciplines. [Browser checks](qa/replay-layout.ts) cover both replays, the clock and returning to the same entry.

An independent reviewer rated pool replayability and consistency **9/10**. Clarity scored **8.5** at 390 px and **8** at 320 px. The reviewer assessed screenshots. The results still take several screens to read on a small phone.

## 24 December · Leopard sharks at La Jolla Shores

Watch the [10 m approach](https://freediver.dev/#ascent?site=31&code=CWT&target=10&system=AIDA&at=8&pause=1&view=side). The [old camera](https://freediver.dev/screenshots/shores-approach-before.jpg) showed mostly green water. The [new angle](https://freediver.dev/screenshots/shores-approach.jpg) reveals a leopard shark over sand ripples and clusters of partly buried sand dollars. Water clarity in [first person](https://freediver.dev/screenshots/shores-leopard.jpg) stays the same. The sharks follow separate paths above the simulated 10 and 15 m flats and stay out of the deeper canyon.

Each shark now has its own pattern of saddles, a feature [Birch Aquarium uses to tell individuals apart](https://aquarium.ucsd.edu/newsroom/caring-our-leopard-sharks). The long upper tail fin has a small notch based on the [Aquarium of the Pacific species profile](https://www.aquariumofpacific.org/onlinelearningcenter/species/leopard_shark). The swimming paths are invented.

In [eight phone replays](qa/la-jolla.ts) covering CWT, CWTB, FIM and CNF, the side camera kept a shark’s snout and tail fork inside the picture for at least 21 consecutive samples at 15 Hz before the turn. Only two of eight did that before. The first-person minimum was 18 samples. This measures framing. The diver, rope or haze can still obscure the shark.

Independent review of the 10 m monofin sequence rated framing 8.5/10, up from 6.5, sand and lighting 8.4, sharks 7.7 and turn motion 8. The near arm still hides the tag briefly and the swimmer looks too still while taking it.

## 24 December · Descending through Angelita

Follow the rope [in first person](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=31.5&pause=1&view=first). Near 30 m the [marker blurs](https://freediver.dev/screenshots/angelita-first-cloud.jpg) and the light drops as the diver [emerges below the cloud](https://freediver.dev/screenshots/angelita-emerging.jpg). Compare the approach [before](https://freediver.dev/screenshots/angelita-approach-before.jpg) and [after](https://freediver.dev/screenshots/angelita-approach.jpg). Higher ground now supports the fallen trees. The backlit branches and leaves follow a [diver's account](https://www.anomadspassport.com/cenote-angelita-dive/). The relief is an estimate. The layer depths still use the [2019 survey profile](qa/field-study.md).

The [browser check](qa/browser/cloud.ts) at `/qa/render.html?suite=cloud` compares light and dark cards through three cenote layers. In the middle of Angelita’s cloud, both headless WebKit and Chromium measured 112 green-channel levels of contrast at 40 cm and just 1 at 4 m in first person. The tracking view keeps a silhouette visible. Independent review scored the scene 8.3/10, up from 6.5. A faint horizontal pattern remains in the haze.

The side replay now eases around the monofin during descent. Compare the blade [before](https://freediver.dev/screenshots/angelita-glide-before.jpg) and [after](https://freediver.dev/screenshots/angelita-glide.jpg). Across 1,186 [phone frames](qa/broadcast.ts) in the normal side view, the wings stayed at least 13 pixels apart. The separate arch shot still turns the fin edge-on briefly. Independent review rated the framing 8.7/10, up from 7.

The full test run also caught a jolt on a free immersion turn. Guiding the hand for longer after the pinch cut the [largest step at 90 Hz](qa/interrupt.ts) from 65 to 56 mm. The [first-person check](qa/eyes.ts) measured a drop from 116 to 61 pixels per frame at 60 Hz across seven replay depths.

## 24 December · Taking the tag

In the [40 m no-fins replay](https://freediver.dev/#ascent?site=2&code=CNF&target=40&system=AIDA&at=50.85&pause=1&view=first), the [old grip](https://freediver.dev/screenshots/tag-lift-before.jpg) put a finger through the card. Now [the thumb covers the eyelet](https://freediver.dev/screenshots/tag-lift.jpg) and the index supports the back until the tag clears the plate. The free fingers open as the card slides toward the cuff.

The [plate test](qa/plate.ts) follows the skin and curved card through 1,708 frames across seven depths in CWT, CWTB, FIM and CNF. It checks that the thumb and index start on opposite faces. The largest gap between the card and the sampled skin was 7.1 mm. The cuff itself fills part of that space. A small amount of clipping remains during the transfer.

In [free immersion](https://freediver.dev/screenshots/tag-fim.jpg), starting the lift earlier let the hand follow a gentler arc. Across seven phone replays, the [largest jump of the tag centre](qa/eyes.ts) fell from 187 to 116 pixels in one 60 Hz frame during that refinement. Independent review scored the hold and release 8/10 each for free immersion, 8.5 and 8 for no fins, and 8.5 and 7.5 for bifins. The card still leaves the first-person view quickly and sometimes looks as if it skims over the hand.

## 24 December · Keep sight of the line through the turn

At 59.33 seconds in the [Angelita free immersion replay](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=59.33&pause=1&view=first), the old [first-person frame](https://freediver.dev/screenshots/turn-grip-before.jpg) was almost black. Now you can see [the hand holding the line](https://freediver.dev/screenshots/turn-grip.jpg) as the plate moves away. The eyes follow that hand, lift briefly for [the next reach](https://freediver.dev/screenshots/turn-reach.jpg), then settle back across the line. Dragging still lets you glance around.

The torch also cut a [diagonal shadow](https://freediver.dev/screenshots/turn-light-before.jpg) across the plate. The beam now fades [below the disc](https://freediver.dev/screenshots/turn-light.jpg). On bifins, the shoulders settle before the legs stop, removing a sudden head movement on the 15 m approach.

The [camera test](qa/eyes.ts) samples 28 turns at 60 Hz in a 360 × 808 view. From 0.2 to 5.4 seconds after taking the tag, the number of frames with no nearby line inside the central 90% of the screen fell from 1,862 to zero out of 8,736. This measures projection. A passing hand can still hide the rope. Peak rotation during the turn fell from 211°/s to 162°/s. The glance up the line is quicker, reaching 144°/s.

Independent review of the 24 fps phone sequences scored free immersion 8.6/10, up from 4. Constant weight scored 8.5, bifins 8 and no fins 8.2. The first left pull in free immersion passes quickly, and the tag still appears to float briefly as it moves to the wrist in no fins.

## 24 December · The last chance to charge

On a [40 m Angelita attempt](https://freediver.dev/#setup?site=2&code=CWT&target=40&system=AIDA&auto=1), a new diver with just 9% reserve was still getting the prompt to charge mouthfill. The game now highlights [Turn early](https://freediver.dev/screenshots/turn-warning.jpg) when reserve falls below 35% beyond the diver’s practiced range, or below 16% during an ordinary descent. You can still choose what to do. Since 25 December the game works out what the swim back costs instead, and the picture shows that earlier call.

The game distinguishes an early charge from the recommended window. A [gold button and cutoff depth](https://freediver.dev/screenshots/mouthfill.jpg) show when that window is closing. In the phone test the trained diver saw 33.2 m, missed the charge and stopped at 33.2 m. Neither Q nor E cleared the lock. On a second run, tapping the button filled the meter. Automatic equalization leaves that decision to the player.

The [regression test](qa/deep.ts) checks the cutoff across all sites and 42 maximum-depth attempts across seven disciplines. In a separate timing sweep, the shortest interval from the cue to lockout increased from 1.03 to 1.60 simulated seconds. Fast playback still shortens the time to react. Independent review scored the deadline 9.5/10 and the reserve warning 9/10, up from 4 and 2. These scores cover the prompts alone.

## 24 December · Sound after an app switch

I reproduced a second failure by making the browser reject the audio device when the game opened. At [the buoy](https://freediver.dev/#surface-0?code=CWTB&target=10), in [free swim](https://freediver.dev/#float-2) and in [a replay](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA), the speaker looked active and the next tap muted the game. The game now listens for recovery before it asks for the device. It can also pick up a call ending after the window has regained focus.

If a gesture is needed, tap [**Resume sound**](https://freediver.dev/screenshots/resume-sound.jpg). The button stays visible during a broadcast. Independent review scored the new label 9/10 for discoverability, up from 5 for the icon. If the speaker looks normal but stays silent, muting and unmuting opens a fresh output. An ordinary pause reuses the existing one.

All six scene and browser combinations passed with both ordinary startup and [simulated failures](qa/audio-return.ts) in headless WebKit and Chromium. I checked the label in portrait and landscape, including a 320 px phone. These tests run silently using offline audio nodes. They verify the controls, clock and volume changes. Actual sound on an iPhone after an interruption still needs device testing.

## 24 December · Room for the first no-fins kick

At [Dahab, 2.45 seconds in](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&at=2.45&pause=1&view=side), both safety divers used to disappear behind the swimmer. Compare [before](https://freediver.dev/screenshots/cnf-entry-before.jpg) and [after](https://freediver.dev/screenshots/cnf-entry.jpg). The shoulders now lead the hips toward the line. The swimmer turns the chest toward the rope and leaves space for the [first kick](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&at=3.32&pause=1&view=side). The camera holds that angle through the [third kick](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&at=7.07&pause=1&view=side).

The [phone test](qa/safety-team.ts) samples a 390 × 764 view at 60 Hz. Peak sideways speed fell from 1.40 to 0.82 m/s. The minimum gap between the mask centre and line grew from under 1 pixel to 62. At the first kick, the nearest toe stayed 21 pixels from the rope. The price is a faster opening camera sweep, peaking at 35°/s instead of 13°/s. The [early-turn test](qa/early-turn.ts) now covers reversals at 4, 6, 8 and 10 m as well as 12 m.

Independent review rated the side view 8.5/10, up from 6.5. The new [first-person view at Angelita](https://freediver.dev/#ascent?site=2&code=CNF&target=40&system=AIDA&at=4.34&pause=1&view=first) scored 8. The marked rope stayed in view through all 510 [entry samples](qa/eyes.ts) on both phone crops. I separated the safety diver’s hand from the pilot’s mask after review. The edge of the 5 m flag can still leave the frame, and a foot briefly lines up with the rope near 9 seconds.

## 24 December · The buoy from below

Compare [before](https://freediver.dev/screenshots/float-reflection-before.jpg) and [after](https://freediver.dev/screenshots/float-reflection.jpg) at [Dahab, 1.03 s into a no-fins dive](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&at=1.03&pause=1&view=side). The surface used to cut straight through the float. Its ripples now reflect the equipped cover and the straps on the training model. At [Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=1.28&pause=1&view=side), follow the small bubbles around the shoulders and the reflection trailing the feet as the diver folds.

The shader estimates the reflection from the tube dimensions and the positions of the shoulders, hips and ankles. The [waterline test](qa/browser/waterline.ts) changes the cover colour in isolation. Across two locations and three quality levels, 114,807 samples changed within the reflection, zero outside it and zero with the line hidden. Three paired entry runs in muted headless Chromium confirmed the same draw, triangle and shader program counts in all 69 frames. The slowest frames took 62–103 ms with software rendering and readback, so there’s still work to do on entry performance.

Independent review of the 30 fps sequences rated contact at Angelita 8.6/10, up from 6.5, and Dahab 8.5. I softened distant streaks after review. The reflection still simplifies the shape of the fins. In the side view at Dahab, the two safety divers can line up behind the swimmer after entry.

## 24 December · Through the diver’s eyes

Compare the [old grip](https://freediver.dev/screenshots/first-grip-before.jpg) with [the same pull now](https://freediver.dev/screenshots/first-grip.jpg) in [Angelita at 4.23 s](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=4.23&pause=1&view=first). The eyes lead the next hand, allowing for the rope bending under load and the other hand coming up to equalize. The fingers catch a little more light on the way up. During [entry at La Jolla Shores](https://freediver.dev/#ascent?site=31&code=CWTB&target=15&system=AIDA&at=0.74&pause=1&view=first), the diver glances toward the marked line before settling into a relaxed gaze. The grey wrist tether has a dimmer finish and the weave follows its bends.

The [camera test](qa/eyes.ts) projects the marked rope into the middle 90% of the screen before objects can obscure it. Across four disciplines at Angelita, the rope missed that area in 208 of 552 entry frames at 390 × 764 and 299 in a narrower 360 × 808 crop. Both counts fell to zero. Between 3 and 36 m in a 40 m FIM dive, rope within 90 cm of eye depth stayed in frame for all 5,399 samples, up from 5,100. Minimum eye clearance grew from 94 to 118 mm. Peak camera speed rose from 58 to 66°/s and peak wrist bend from 31 to 34°.

Independent review of the phone sequences scored entry 8.5/10, FIM descent 8.5 and ascent 8, up from 5.5, 4.5 and 4. The sleeve still crowds the top of the frame briefly and the lit knuckles look angular up close. The test covers the straight sections of the dive. The line can still leave view during the turn.

## 24 December · The view through the waterline

At [0.61 s into a Dahab dive](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&at=0.61&pause=1&view=side), a brown strip of distant rock used to run through the diver’s hood. Compare the [old frame](https://freediver.dev/screenshots/waterline-before.jpg) and the [same moment now](https://freediver.dev/screenshots/waterline.jpg). The shore follows the moving waterline across the lens. Its full outline still appears in reflections. Underwater light now builds over the crossing, and the hands keep their colour as they catch the sun.

The new [shoreline test](qa/browser/waterline.ts) isolates the rocks before the buoy or swimmer can hide them. It compares 16 Chase camera positions per site at Dahab and Dean’s Blue Hole. On High at Dahab, the old shader drew all 21,109 samples below the waterline. Across High portrait, Balanced landscape and Low portrait, the new shader let through none of 56,915 submerged samples and kept all 121,253 above water. The test excludes 2 mm on either side of the wave to allow for small ripples.

Independent review of the entry put lighting at 8.5/10, up from 6. The next visible issues are the straight cut across the buoy as seen from below and the weak wake at the shoulders. All 75 Bun checks passed. The three pixel tests ran in muted headless Chromium.

## 24 December · The first splash

The [Chase camera at Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=10&system=AIDA&at=0.04&view=chase) used to hitch just before the lens reached the water. At all four sites below, the slowest frame landed at 0.30 s, when the first drops appeared. Hiding only the spray removed that delay. The game now draws the drops after the submerged effects, from scene setup onward. This keeps the full spray and the same number of draws.

| Site | First splash before → after | Slowest frame before → after |
| --- | ---: | ---: |
| Dahab | 129.8 → 39.2 ms | 129.8 → 75.1 ms |
| Dean’s Blue Hole | 120.2 → 34.3 ms | 120.2 → 68.5 ms |
| Cenote Angelita | 194.1 → 82.0 ms | 194.1 → 82.0 ms |
| La Jolla Shores | 106.1 → 37.3 ms | 106.1 → 91.9 ms |

Each cell comes from one pair of cold [entry tests](qa/browser/render.ts) at 334 × 564 on Balanced. Muted headless Chromium used software rendering with a pixel readback on every frame. These timings vary with load. They leave iPhone performance unmeasured. At the Shores, the longest delay now occurs at 0.53 s as the lens crosses the water.

For the release check I ran two more pairs at each site, swapping which build ran first. Across eight runs per build the median time for the first splash fell from 108.8 to 40.1 ms. The median of the slowest frame in each run fell from 108.8 to 80.4 ms. The final build still took up to 91.6 ms at the Shores. The median of the repeat entry averages rose slightly from 36.9 to 37.6 ms. The improvement is concentrated at the first splash.

I compared 76 frames of the Dahab entry, [Angelita in first person](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=0.26&view=first) and mask removal at Dean’s. Of those, 75 JPEGs matched byte for byte. The independent reviewer saw no loss of spray on the remaining frame. They spotted a strip of shoreline below the waterline in both Dahab clips and bright highlights on the hands.

## 23 December · The two sides of Dahab’s Blue Hole

[Pause the ascent at 14.72 s](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&early=12&at=14.72&pause=1&view=side) and look below the diver’s left foot, just to the right of the rope. The landward wall used to end in a straight cut. Both ends now curve into the seaward reef, and the light fades at the same rate on both faces. I also moved plate corals off buried ledges and broke up the repeating shelves.

| Before | After |
| --- | --- |
| ![A rectangular step below the feet divides the two sides of the reef](https://freediver.dev/screenshots/dahab-wall-before.jpg) | ![The ledges wrap around the diver and disappear into a shaded channel](https://freediver.dev/screenshots/dahab-wall.jpg) |

[The geometry test](qa/visibility.ts) looks out from the competition line at both ends of every row between 3.5 and 100 m. At Low detail the old edge protruded by **62 cm**. Across 704 checks on Low and High, the edge now sits at least **1.49 m** behind the visible rock. These are measurements of the game mesh. The individual ledges are an artistic reconstruction.

Independent review rated continuity **9/10** and naturalism **8.5/10**, up from 4 and 5. Distant layers still soften together on Low. The change leaves the [deep arch opening](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=78&pause=1&view=side) intact.

## 23 December · Turning back before the plate

Watch the [12 m reversal at Dahab](https://freediver.dev/#ascent?site=1&code=CNF&target=40&system=AIDA&early=12&at=12.06&view=side). The right hand catches the line while the left sweeps past the ribs. The hips start opening before the heels finish coming in. In [free immersion at Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&early=25&at=33.15&view=side), the elbow leads the hand back up. The faster the diver glides upward, the higher they reach for the first pull.

The [phone replay test](qa/early-turn.ts) follows the same four turns at 60 frames per second. In the no-fins turn the nearest ankle used to pass within **4 pixels** of the mask centre. Now the gap stays above **158 pixels**. The first free immersion catch moved from **2 cm to 15 cm** above the mask. Easing the camera around the rope brought its peak speed in that shot from 430°/s down to 70°/s.

An independent reviewer scored the four turns **7.5/10** overall, up from 6. They preferred the earlier hip extension in the final pass. There’s still a short pause before the fingers close in free immersion. The [bifin wrist](https://freediver.dev/#ascent?site=2&code=CWTB&target=40&system=AIDA&early=12&at=12.06&pause=1&view=side) briefly passes behind the hip. The [monofin](https://freediver.dev/#ascent?site=0&code=CWT&target=60&system=AIDA&early=25&at=26.82&view=side) is easiest to see just as the legs open.

## 23 December · Bifins from the sole to the tip

[Watch the turn at Angelita](https://freediver.dev/#ascent?site=2&code=CWTB&target=40&system=AIDA&at=59.30&view=side). One knee folds ahead of the other. In the [first flutter kick at Dahab](https://freediver.dev/#ascent?site=1&code=CWTB&target=80&system=AIDA&at=98.95&pause=1&view=side), the ankle carries the foot pocket with it and the free end of the blade bends last. The camera stays beside the plate a little longer before moving across the fins.

The old blade could pull away from the sole. I measured up to **99 mm of separation** between the centre strip and the foot pocket. In [8,448 checks across 44 pairs](qa/worn-kit.ts) the strip now stays inside the pocket at all four stations. A separate [motion check](qa/stroke-quality.ts) follows the knee, heel and blade tip through a full cycle in open water and in the [pool](https://freediver.dev/#finish?site=4&code=DYNB&target=100&system=AIDA&at=8.24&view=side).

Independent review put the bifin sequence at **8.5/10**, up from 6.5. The fins can still turn edge-on in the pool. In the [deep turn](https://freediver.dev/#ascent?site=1&code=CWTB&target=80&system=AIDA&at=96.45&pause=1&view=side), the elbow can obscure the mask and the tag is hard to pick out against the plate.

## 23 December · Keeping the monofin in sight

[Watch the first four seconds at Angelita](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=0.1&view=side). The trailing edge now lags the ankles as the diver folds. The camera looks past the buoy straps while the scooter pilot dips their mask to follow the start. At the [80 m plate in Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=93.6&pause=1&view=side) the fin sits against the blue opening. The view swings back towards a profile through the [first kick](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=96.97&view=side).

On the 390 × 764 gameplay camera, [the smallest projected area of the blade](qa/ascent.ts) rose from **13 to 398 px²** during the fold and **32 to 1,091 px²** on approach to the tag. This measures the mesh before shading and occlusion. A separate [replay test](qa/broadcast.ts) caught the camera pod overlapping the diver on a wide screen. After moving its cable, the closest gap in those shots was 21 px.

Independent review of the 24 fps sequences rated the entry **8/10** and turn **8.5/10**, up from 6.5 and 7.5. The float briefly lines up with the fin during entry. The lower back still bends sharply at the belt in the first hard kick.

## 23 December · Seeing the no-fins kick

[Follow the turn at Angelita](https://freediver.dev/#ascent?site=2&code=CNF&target=25&system=AIDA&at=28.29&view=side). Both heels come up as the diver folds over the plate. The feet turn out, snap together and trail the next pull. The chest leans into the catch and the shoulders draw back as the hands pass the ribs. The diver now pushes clear of the rope and faces back toward it during the [first-person ascent](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=107.1&pause=1&view=first).

At [the tightest part of the turn](https://freediver.dev/#ascent?site=2&code=CNF&target=25&system=AIDA&at=29.5&pause=1&view=side), one shin used to shrink to **2.4 pixels** in the phone view. Its shortest visible length is now **16.7 pixels**. The [390 × 764 replay check](qa/cnf.ts) also measures the moving rope against the knees and toes during the next kick. The nearest toe stays 12.6 pixels away at Angelita and 11.5 at [Dahab](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=98.77&pause=1&view=side).

The independent reviewer compared four seconds at 24 fps at each site, then checked the second pull from the side. They rated camera and line visibility **8.5/10** and body movement **7.5/10**. The thin waist lanyard still passes in front of the far foot briefly. The shoulder movement is easier to see in profile than on a phone.

## 23 December · Following the pulling hand

[Watch two pulls at Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=4.86&view=side). The elbow rises as the fingers close. The wrist turns around the same spot on the rope as the face passes. The camera now looks across the knuckles on descent, so you can follow the [right hand](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=5.65&pause=1&view=side) and then the [watch hand](https://freediver.dev/#ascent?site=2&code=FIM&target=40&system=AIDA&at=7.15&pause=1&view=side).

The old contact check could pass with the heel of the palm near the rope and the fingers still open. The [new test](qa/pulls.ts) measures the nearest skin vertex on the three long fingers of the working hand. Across 704 samples on a 35 m dive, the median gap fell from **5.10 to 1.67 mm**, and the 95th percentile from 6.34 to 2.44 mm. [Peak wrist bend](qa/stroke-review.ts) on the nose clip swim fell from 37.8° to 31.2°. The glide between pulls still lasted 1.10–1.13 s.

I compared 80 frames at 24 fps at each of two sites. The independent reviewer rated phone visibility **8.5/10**, up from 6, and flagged the 5 m marker turning edge-on. I adjusted how the marker swings past the diver. The safety diver’s fins leave the frame earlier in this view, and from [the side at Dean’s](https://freediver.dev/#ascent?site=0&code=FIM&target=40&system=AIDA&at=7.19&pause=1&view=side) the watch can still hide the fingertips as you orbit.

## 23 December · Taking off the mask

Watch [the lift at La Jolla Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.18&pause=1&view=side) or [the goggles at the pool wall](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=78.77&pause=1&view=side). Press **H** and zoom in to see the thumb settle against the lower rim. The thumb now meets a different point on each of the four frames. The fingertip follows the bend of the previous joint as the wrist rolls.

In [870 frames of mask and goggle removal](qa/lens-film.ts), the largest measured gap between the thumb pad and the lower rim fell from **7.21 mm to 1.62 mm**. The index finger stayed within 1.1 mm of the upper rim. The test measures the surface of the moving fingers against the frame triangles and checks the glass separately.

In [daylight after the lift](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.72&pause=1&view=side), the lower lids catch a thin reflection. A slight flush remains where the mask rested. An independent reviewer preferred the softer eye corners, especially in the pool. I reduced the glare on the nose after that review. The frontal gaze can still look fixed, and from the deck the starting block competes with the hand.

## 23 December · The OK sign up close

[Raise the hand at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1&view=first) or [watch from the safety diver’s side](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1&view=side). The index finger used to twist 46° at the last joint as the pads met. Now the finger rolls at the base and the next two joints bend in sequence. The outer fingers relax at different angles. The nail beds and creases follow the existing mesh without an extra draw call.

The [surface test](qa/surface.ts) checked 20,160 poses. In 569 frames with the circle closed, the last two index joints stayed below 0.01° of axial twist and the pads stayed in contact. An independent reviewer preferred the fuller fingertips and subtler nails and flagged thin contact in the wide shot. I brought the thumb farther under the index finger and checked the result again in portrait and landscape. The sign reads clearly, though the silhouette at the knuckle still looks angular in close-up.

The first revision made the circle look too narrow from the deck at the end of a 100 m swim. The wrist now turns toward the deck. I extended [the pool camera check](qa/eyes.ts) to bifins and no fins and compared [the near wall](https://freediver.dev/#finish?site=4&code=DYN&target=50&system=AIDA&at=41.22&view=side&pause=1) with [the far wall](https://freediver.dev/#finish?site=4&code=DYNB&target=100&system=AIDA&at=85.40&view=side&pause=1). The reviewer could read the signal in all six final frames. The wide replay controls still cover part of the watch.

## 23–24 December · Coming back to a dive

The overnight session began at `cfb9863`. The first priority came from a phone playtest. After switching apps, the diver could keep swimming with a silent speaker. [WebKit has documented](https://bugs.webkit.org/show_bug.cgi?id=263627) a case where Web Audio reports that it is running while its clock stands still.

The game now checks the clock during active play. If it stalls, the game tries one restart. If the browser still needs a gesture, the speaker turns gold. Tap it to retry. A timed dive stays paused until **Resume**. A deliberate mute survives the trip away and back.

I checked [the buoy](https://freediver.dev/#surface-0?code=CWTB&target=10), [free swim](https://freediver.dev/#float-2) and [a replay](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA) in isolated Chromium and WebKit windows at 390 × 800. The [browser test](qa/audio-return.ts) uses offline audio nodes and simulated interruptions. The [clock test](qa/audio-playback.ts) covers repeated returns, a closed context and a late callback after mute. Neither test measures speaker output on an iPhone.

## 23 December 2026 · How close does it feel?

The most convincing moment for me is [looking past the cuff at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=0.43&pause=1&view=first). As the water crosses the lens, the rope bends in the image and the ledge comes into focus below. The least convincing moment is [seeing the face in bright daylight](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.72&pause=1&view=side). The eyes track the mask now, but the cheeks and lips look too smooth.

This session concentrated on Dean’s Blue Hole, Dahab, Cenote Angelita and La Jolla, plus movements shared across all sites. In an independent review of nine stills, a Codex reviewer gave the game **6.5 for photographic realism** and **8.5 for gameplay legibility**. They called out angular finger joints during the OK signal and low contrast around the hands and feet at depth. The stills show poses. They leave the rhythm of each stroke open to review.

The table gives my own playtest ratings out of ten alongside the [earlier review](#realism-review-after-the-safety-and-ecology-pass).

| Area | Earlier | Now | What to look for |
| --- | ---: | ---: | --- |
| Immersion and pacing | 7.5 | 8 | [First-person freefall](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=41.2&pause=1&view=first) keeps the rope in view. It can still slip to the edge during entry. |
| Character | 6.5 | 7 | The eyes move from the mask to the judge and back to safety. Close-ups expose the skin shading and joint shapes. |
| Surface and protocol | 7 | 8 | The mask strap folds and the swimmer turns the OK sign toward the deck. Most finishes follow the same rhythm. |
| Free immersion | 7 | 8 | [Compare the reach and pull](https://freediver.dev/#ascent?site=2&code=FIM&target=35&system=AIDA&at=13.44&pause=1&view=side&graph=10s). The release looks softer. The hand can still look flat. |
| No fins | 7 | 8 | [At the bottom](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=97.95&view=side) the first pull opens wider and the ankles sweep out. The far leg can hide behind the line. |
| Monofin and bifins | 7.5 | 8 | The chest leads the [pool monofin kick](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=6.58&view=side). The lower back still creases. Bifins saw fewer changes. |
| Wildlife | 7.5 | 8 | [Kelp and a sea lion at the Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=7.1&view=side) contrast with sand and green water at the Shores. Encounters still repeat. |
| Landscape | 6.5 | 7 | The rock faces at Dahab have more relief, sand falls at Dean’s and the cloud at Angelita no longer has a sharp seam. The far shore remains a panorama. |
| Replayability | 7.5 | 7.5 | Recovery changes the cost of a second attempt. The escort arrives predictably. |
| Feedback and review | 8 | 8.5 | The graph and camera shortcuts make a single stroke easy to study. Short peaks can fall between recorded frames. |
| Physics and progression | 7.5 | 7.5 | The [timing comparison](qa/calibration.ts) still averages 5.69% absolute error on 16 swims and 7.19% on six others. The largest errors in those groups were about 25% and 20%. These figures describe the game’s pace only. |
| Gear and references | 7 | 7.5 | The torch points forward, the watch reads depth and the mask comes away in the fingers. The catalogue includes references for 179 of 195 items. |

### What remains before 9/10

1. Match the skin and hand lighting to the local water. Inspect bent fingers, wet eyelids and the mask grip in close-up and on a small screen.
2. Compare uninterrupted pulls, leg recovery and the direction change at the plate against filmed swims at normal speed. Test several styles of athlete over the same distance.
3. Measure the first crossing on phone hardware. Check both a cold entry and a replay at Dahab before increasing reef detail. Sound quality remains ungraded because all tests were muted.

### One crossing in Chase

[Watch the entry in Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=10&system=AIDA&at=0.43&view=chase). The camera followed the hips back out of the water as the diver folded at the waist. Around 0.9 s the diver disappeared behind the reflection. The lens now settles about 23 cm below the swell until it can follow the shoulders down.

| Before · 1.00 s | [After · 1.00 s](https://freediver.dev/#ascent?site=1&code=CWT&target=10&system=AIDA&at=1&pause=1&view=chase) |
| --- | --- |
| ![The chase lens resurfaced and lost sight of the diver](https://freediver.dev/screenshots/chase-before.jpg) | ![The lens stays underwater as the diver folds into the descent](https://freediver.dev/screenshots/chase-entry.jpg) |

The [entry test](qa/entry.ts) samples 32 combinations of four disciplines, four sites and two screen shapes at 60 Hz. It checks that the lens crosses the water once, that the head stays in frame and that rewinding to one second restores the same lens depth.

An independent reviewer compared the two 390 × 764 captures above and spotted a second problem half a second later. In portrait view the fingertips met the replay panel. I widened the shot by up to five degrees as the arms extend. The reviewer rechecked three frames at 390 × 800 and saw roughly 20–40 pixels between the fingers and the controls. The surface still cuts sharply across the feet. [Inspect the reach at Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=10&system=AIDA&at=1.53&pause=1&view=chase).

### Release checks

I played through two 10 m attempts in a muted, isolated Chromium browser at 390 × 800. The Angelita FIM attempt received an AIDA white card after the mask, hand and voice inputs. The La Jolla Shores CWTB attempt received a CMAS white card after the hand input. Both surfaced in first person. The [full suites](qa/suite.ts) passed all 74 tests. The [layout checks](qa/replay-layout.ts) also passed.

These are milliseconds from the [entry benchmark](qa/browser/render.ts) at `92f1f88`, before the final camera fixes. Each cell gives the **slowest first crossing / repeat crossing p95 / median underwater frame**. Lower is better. Each view ran once in Balanced at 334 × 564, with software rendering and synchronous pixel readback. The repeat took four seconds. The underwater measurement sampled the same frame eight times at the seven-second mark.

| Scene | First person | Track | Chase |
| --- | ---: | ---: | ---: |
| Dean’s Blue Hole | 86.1 / 50.0 / 23.8 | 63.5 / 58.4 / 38.9 | 125.6 / 58.4 / 32.6 |
| Dahab Blue Hole | 112.9 / 58.4 / 37.4 | 123.9 / 58.3 / 47.2 | 273.6 / 58.4 / 32.0 |
| Cenote Angelita | 84.2 / 50.1 / 26.3 | 115.1 / 59.9 / 33.4 | 145.0 / 58.4 / 24.3 |
| La Jolla Shores | 100.5 / 41.6 / 21.9 | 86.1 / 50.0 / 17.3 | 105.2 / 41.7 / 20.5 |

No new WebGL programs appeared in the 12 crossings. **Dahab’s chase view still hit 273.6 ms** one second into the first descent. I ran that site and camera again at `b83c4b2`. The slowest frame took 264.9 ms at the same point. JavaScript submission peaked at 1.6 and 2.3 ms respectively.

After the change I repeated the four Chase runs on bundle `f614407408c5773`. **Dahab’s slowest frame took 100.7 ms** and moved to 0.30 s. The slowest frames at Dean’s and Angelita took slightly longer than before. The repeat crossing p95 improved at all four sites. A single run per scene on a software renderer leaves plenty of uncertainty about phone performance.

| Scene | First crossing max | Repeat p95 | Underwater median |
| --- | ---: | ---: | ---: |
| Dean’s Blue Hole | 130.3 ms | 50.1 ms | 31.3 ms |
| Dahab Blue Hole | 100.7 ms | 50.0 ms | 30.3 ms |
| Cenote Angelita | 147.9 ms | 42.1 ms | 24.4 ms |
| La Jolla Shores | 102.0 ms | 33.3 ms | 22.0 ms |

I repeated the benchmark on the final portrait framing (`bb764cb131c2a0fa`) while the test suite was running. The slowest first frames were 136.9 ms at Dean’s, **128.1 ms at Dahab**, 176.6 ms at Angelita and 114.1 ms at the Shores. Dahab’s repeat p95 was 58.7 ms. Neither revised run reproduced the quarter-second pause at one second in Dahab. The other results varied with load, and stalls remain visible.

## 23 December · Return to the same angle

[Pause beside the blade](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=41.2&pause=1&view=fin&graph=10s) and press **V → B → B → V**. The first two switches show the diver’s view and the broadcast. The next two retrace the route to the blade. Previously this sequence left the camera on broadcast. The [browser test](qa/replay-layout.ts) covers both orders from Fin, Orbit and their combination. It checks the time, camera controls and URL at a paused turn.

In [Dahab at 6.2 s](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=6.2&pause=1&view=side&graph=10s), I dragged and zoomed the image before switching. The central 488 × 280 pixels matched on return in that shot and in the fin example above. The comparison used a 908 × 610 viewport. A manual angle still belongs to the current replay.

A reviewer spotted an empty FPS label on paused frames. The counter now waits for a sample during playback. Inspecting a still used to make the renderer count camera changes as slow frames. Those updates no longer affect the Auto quality setting. The [timing test](qa/playback.ts) simulates 30 slow updates, then checks that the counter resumes.

## 23 December · Follow a pull on the speed graph

At [13.44 s in Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=35&system=AIDA&at=13.44&pause=1&view=side&graph=10s), the diver reaches for the rope at 0.62 m/s. [Four tenths of a second later](https://freediver.dev/#ascent?site=2&code=FIM&target=35&system=AIDA&at=13.84&pause=1&view=side&graph=10s), the elbow has bent and speed has climbed to 1.30 m/s. Drag across the graph to compare the next two pulls. Each vertical line in the **10 s** view marks one second.

| [Free immersion · Angelita](https://freediver.dev/#ascent?site=2&code=FIM&target=35&system=AIDA&at=13.44&pause=1&view=side&graph=10s) | [No fins · 100 m pool swim](https://freediver.dev/#finish?site=4&code=DNF&target=100&system=AIDA&at=13.4&pause=1&view=side&graph=10s) |
| --- | --- |
| ![The hand reaching the line as the curve bottoms out](https://freediver.dev/screenshots/fim-speed.jpg) | ![Hands extended and ankles together after a kick](https://freediver.dev/screenshots/pool-speed.jpg) |

An independent reviewer spotted a hand disappearing behind the panel on small phones. With the graph open, the side camera now leaves space below the swimmer. A second review flagged the ambiguous zoom button. The highlighted **Full** or **10 s** choice now shows which range you are viewing. The reviewer could see the hands in all five final samples. The 568-pixel landscape layout is still tight.

[Playback checks](qa/playback.ts) compare the graph against six recorded dives, including reverse seeks and a direction change between samples. [Browser checks](qa/replay-layout.ts) exercise touch and keyboard seeking, zoom, shared links, reload, the broadcast camera and the pool walls. The line uses interpolated game speeds. A short peak between recorded frames can be lost.

## 23 December · A glance after the mask comes off

[Watch the finish at La Jolla Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.38). The eyes follow the mask down, settle on the judge and turn back toward the safety diver after the reply. During a longer wait in a playable dive, the swimmer can steal a glance toward the safety diver between signals. Showing OK interrupts the glance.

[![Following the mask with the eyes as it comes down at the Cove](https://freediver.dev/screenshots/cove-mask.jpg)](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.72&pause=1)

The lower lids curve under the iris and flatten as the cheeks rise. The wet highlights over the chin fade at a distance. An earlier version lifted the outer corners, making the near eye triangular [in profile at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=152.11&pause=1). The final version leaves both corners in place. The close-ups used manual zoom and orbit.

An independent reviewer preferred the final version to the previous release in all five pairs of stills. The difference on a phone was small. The outer corners still look sharp from the side. [Finish checks](qa/finish.ts) cover the timing of both glances, interruption by a signal, delayed mask removal and repeat seeks. The review was muted and did not assess voice delivery.

## 23 December · A sea lion in the kelp

[Follow the sea lion at La Jolla Cove](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=7.1&view=side). The flippers sweep out, push and settle along its belly. Behind it, long blades curl over their floats, catch the sun and fall back into shadow. Compare [La Jolla Shores](https://freediver.dev/#ascent?site=31&code=CWT&target=10&system=AIDA&at=8&view=side), where the line hangs over sand in green water.

[![A sea lion passing behind the diver in La Jolla Cove](https://freediver.dev/screenshots/cove-forest.jpg)](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=8&pause=1&view=side)

The [forest test](qa/la-jolla.ts) checks the clearance beside the line, the joins at the gas bladders and the spread of blade angles. In High, the patch fell from 75,384 to 67,608 triangles. It now fits 16-bit indices and uses 21% fewer bytes for geometry. That saving applies to the kelp alone.

The [WebGL check](qa/browser/flippers.ts) reads the animated mesh back from the graphics pipeline. In a before-and-after run on High, the gliding flipper tips fell inside an approximate body outline in 97 of 252 samples. That dropped to zero in the revision. The test samples the centre of each tip and cannot rule out contact elsewhere on the blade.

An independent reviewer preferred the first forest revision in six of six comparisons and the light and curve changes in five of five. Three of four comparisons favoured the final flipper adjustment. The earlier rim light made the animal a little easier to pick out in one phone view. The phone can still crop the sea lion as it enters from the right. The far canopy remains a [backdrop](qa/la-jolla.md).

## 23 December · A monofin stroke from the side

[Watch the shoulders in the pool](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=5.95&view=side) or [follow the kick down the line in Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=6.2&view=side). The hands stay quieter as the chest starts a wave that runs through the hips and legs into the blade. Experienced swimmers also bend the knees a little less as the blade loads.

[![A monofin kick seen across the lane](https://freediver.dev/screenshots/monofin-wave.jpg)](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=6.58&pause=1&view=side)

In the [stroke test](qa/stroke-quality.ts), the base of the neck used to reach its forward extreme two samples after the hips. It now leads by 24 of 120 samples in CWT and 21 in DYN. The wrist travels 30 mm across the stroke in CWT, down from 53 mm, and 24 mm in DYN, down from 43 mm. These are measurements of the animated joints at full effort. They do not establish an ideal stroke or change the simulated pace.

An independent reviewer preferred the change in both disciplines, with a smaller difference on a phone. After a second pass on the knees and lower back, four of five comparisons favoured the refinement by small margins and one was a tie. A crease above the waist is still visible at full bend. The belt and harness were refitted around the revised back panel.

Pause either public replay and change the camera. The link now keeps the preset, including [a close view of the blade](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=6.58&pause=1&view=fin). The clock under the slider and the link both count from the start of the dive.

## 23 December · The moment the straps let go

[Watch the goggles lift in first person](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=78.12&view=first) or [watch the same movement with a mask at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=148.88). The lower band slips free first. The rubber bows as the loops pull towards the buckles and then swings with the wrist.

[![The straps dropping below the swimmer’s goggles](https://freediver.dev/screenshots/goggle-loops.jpg)](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=78.88&pause=1&view=first)

At 87.92 seconds in the 100 m replay, the two loops used to project at 48° and 62° from vertical in portrait. They now sit at 33° and 46°. The [strap test](qa/strap.ts) measures both loops before handover and checks for sharp bends throughout the release. The closest sampled gap to the head torch was 2.8 mm.

An independent reviewer preferred the new shapes in four pool and four open-water comparisons, several by a small margin. The upper loop still looks pointed for an instant when seen edge-on. The bands can also obscure the fingers in first person.

## 23 December · Finishing at either end of the pool

[Watch the last few seconds of a 100 m swim](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&view=first) through the swimmer’s eyes. As the goggles lift, the view follows the hand and comes back for the signal. [Try the opposite wall](https://freediver.dev/#finish?site=4&code=DYN&target=50&system=AIDA&at=39.06&view=first). Here the hand holding the wall has to let go first. The wrist clears the gutter while the elbow stays inside the lane.

| [50 m · Lifting the goggles](https://freediver.dev/#finish?site=4&code=DYN&target=50&system=AIDA&at=40.24&pause=1) | [100 m · Showing OK](https://freediver.dev/#finish?site=4&code=DYN&target=100&system=AIDA&at=79.53&pause=1) |
| --- | --- |
| ![The elbow clears the gutter](https://freediver.dev/screenshots/pool-goggles.jpg) | ![The swimmer turns the palm towards the deck](https://freediver.dev/screenshots/pool-sign.jpg) |

The [camera test](qa/eyes.ts) checks the grip and goggle bridge in the middle of the lift. At 390 × 764, the bridge stayed on screen for 20 of 20 samples on both DYN swims. Before this change it appeared in six at 50 m and none at 100 m. At the far wall the largest jump as the hand took the frame fell from 230 mm to 3.2 mm per frame at 60 Hz. The [lens test](qa/lens-film.ts) now checks all three goggle shapes at both walls.

An independent reviewer preferred the new first-person view, the signal from both ends and the elbow clearance. They preferred the earlier curl of the fingers in one outside view and flagged the straps stretching across the lenses during the lift. The new grip kept the fingertips clear of the glass. The straps still need work.

Public finish links support DYN, DYNB, DNF and STA. Pause or drag the timeline to share the time and first-person setting. A custom orbit stays local.

## 23 December · A softer grip on the mask

[Watch the mask come off](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=20.8) at La Jolla Cove. The thumb bends from the base, the middle finger follows the index onto the rim, and the last two fingers relax as the wrist comes back down. The loose straps lag behind the turn of the wrist and settle under the buckles.

| [Lowering the mask](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=21.86&pause=1) | [Giving the signal](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=22.30&pause=1) |
| --- | --- |
| ![The loops swing as the wrist lowers](https://freediver.dev/screenshots/lowering-mask.jpg) | ![Holding the mask while signalling with the free hand](https://freediver.dev/screenshots/cove-held-mask.jpg) |

In the [Angelita test](qa/strap.ts), peak bend at the final thumb joint fell from 86° to 56° with the mask and from 62° to 46° with fluid goggles. In the last quarter second the strap midpoints stayed within 14° of vertical for both. The [glass check](qa/lens-film.ts) caught the index finger passing 0.31 mm through the membrane goggles. Moving the grip 2 mm out at the temple restored clearance on all four lens shapes.

An independent reviewer preferred the new grip in four of five pairs of stills. In the fifth, the swimmer’s own view of a pool finish, the goggles went out of frame in both versions. That camera angle needs work.

## 23 December · A cut edge above La Jolla Cove

Zooming out at the hand signal exposed a straight, faded cut across the nearest cypress. The sky shader now fills in that edge with foliage from the same coastal panorama, clears a floating fragment underneath and keeps the slender palm in the background continuous. This repair applies to the Cove. The skyline still uses a [layered reconstruction](qa/la-jolla.md).

![The cypress and bluff seen from farther back at the signal](https://freediver.dev/screenshots/cove-cypress.jpg)

## 23 December · Eye contact at the buoy

[Watch from the hand signal](https://freediver.dev/#ascent?site=30&code=CWT&target=10&system=AIDA&at=22.30) at La Jolla Cove. As the swimmer says “I'm OK,” the eyes compensate for the nod to stay on the judge. After the reply, the swimmer blinks, glances back towards the safety diver and lets the head follow. The cheeks lift a little less after a taxing dive.

| Beginning the reply | Looking back |
| --- | --- |
| ![Catching a breath after the signal](https://freediver.dev/screenshots/cove-reply.jpg) | ![Turning to the safety diver after the reply](https://freediver.dev/screenshots/cove-glance.jpg) |

The [finish checks](qa/finish.ts) cover early and late signals, hand-only finishes, pool and open water, and seeking backwards. An independent reviewer preferred the new expression in three close-up comparisons, most clearly after the turn of the head. The lower lids still look too straight from the front. The comparison used muted stills, so it leaves voice delivery and lip sync open.

## 23 December · A stronger pull out of the turn

In Dahab's 80 m no-fins replay, compare the first full stroke with one at 20 m on the way up. The swimmer opens the arms wider against the load at the plate. The chest and hips move in opposite directions, then the heels draw up and the feet turn out. As the load and the game reserve fall, the same stroke becomes more compact. The foot now stays flexed longer in both pool and depth events. The propulsion and reserve calculations are unchanged.

| [Pull · 97.95 s](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=97.95&pause=1) | [Kick · 98.77 s](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=98.77&pause=1) | [Glide · 170 s](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=170&pause=1) |
| --- | --- | --- |
| ![Wide pull near the plate](https://freediver.dev/screenshots/cnf-loaded.jpg) | ![Ankles open as the arms extend](https://freediver.dev/screenshots/cnf-ankles.jpg) | ![Gliding between the two safety divers](https://freediver.dev/screenshots/cnf-team.jpg) |

The [rig test](qa/cnf.ts) measures the distance between wrists and between ankles at 90 samples per second. Peak wrist separation used to be 85 cm in both strokes. It now reaches 103 cm in the first and 79 cm in the later one. The ankles reach 102 and 80 cm respectively. Seeking back reproduces both peaks. These figures describe only the animated swimmer.

An independent reviewer preferred the more flexed ankles in both paired views. The wider phone view won three of four final comparisons with the old build. The line still overlaps the recovering knee and hand from some angles. At [169.75 s](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=169.75&pause=1) one foot appears to touch the line, although the toes are about 80 cm away in the scene. The comparisons used stills and leave the rhythm open for review.

## 23 December · Sand falling at Dean’s Blue Hole

[See the lip on descent](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=10&pause=1) · [Diver's view](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=12&view=first&pause=1) · [Return with the team](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=130.3&pause=1)

![Sediment spilling past the ledge to the left of the divers on ascent](https://freediver.dev/screenshots/deans-sandfall.jpg)

Sand spills through narrow channels and breaks into grains as it spreads into the dark chamber. The six paths are artistic placements informed by [Discover Wildlife](https://www.discoverwildlife.com/environment/deans-blue-hole) and [these photographs](https://www.redbull.com/ru-ru/an-underwater-sand-fall-at-dean-s-blue-hole-in-bahamas). A second reviewer picked this treatment in all four blind comparisons of stills against the original and a smoother prototype. They flagged a dense patch on the right in portrait. Motion still needs a separate review.

When the last rock leaves the frame, submitting one fully clipped rock avoids a stall on the first look down the shaft. Offscreen sand is culled by section. The [geometry test](qa/rock-light.ts) checks both mesh budgets and 36 view directions.

| First-person entry at Dean’s · CWTB | `54b3798` | Bundle `72645954a90f791a` |
| --- | ---: | ---: |
| Slowest frame on first entry | 202.6 ms at 1.07 s | 88.4 ms at 0.57 s |
| First entry p95 | 60.0 ms | 61.3 ms |
| Repeat p95 | 50.1 ms | 50.0 ms |
| Repeat triangles per frame | 143k | 129k |

One [muted Chromium run](qa/browser/render.ts) each, Balanced at 334 × 564 with software rendering and synchronous pixel readback. No new shader programs linked on either entry. The worst frame improved in this pair. First-entry p95 was slightly worse. Phone performance is unmeasured.

## 23 December · Crossing the surface in first person

[Enter at Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=0.43&view=first&pause=1). The main camera now draws the swimmer and reef before the reflection. That keeps the same order as the mirror drops out. Suspended grains show through the submerged part of the frame as the head dips. The foam builds gradually over the first few centimetres of immersion.

The [entry benchmark](qa/browser/render.ts) compared `b26bd6a` with bundle `ad331c4fedd878ae` in separate muted headless Chromium runs. Both used Balanced, 334 × 564, software rendering and synchronous pixel readback. The table shows milliseconds per frame. Lower is better.

| Site | First peak | First p95 | Repeat p95 |
| --- | ---: | ---: | ---: |
| Dean’s Blue Hole | 205 → 214 | 86 → 67 | 58 → 58 |
| Dahab Blue Hole | 206 → 125 | 104 → 88 | 58 → 67 |
| Cenote Angelita | 100 → 89 | 57 → 77 | 58 → 58 |
| La Jolla Shores | 117 → 112 | 88 → 69 | 42 → 42 |

Dahab's worst first frame moved from 0.47 to 0.37 seconds. Its repeated crossings were slower, as were some of the first frames in Angelita. No new programs linked on entry. Dean’s still has a stall at 1.07 seconds, a metre underwater. These runs do not establish a phone frame rate.

## 23 December · The ascent team on a phone

| Before · 148 s | [CWT · 148 s](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=148&pause=1) | [CWTB · 163 s](https://freediver.dev/#ascent?site=1&code=CWTB&target=80&system=AIDA&at=163&pause=1) | [FIM · 178 s](https://freediver.dev/#ascent?site=1&code=FIM&target=80&system=AIDA&at=178&pause=1) |
| --- | --- | --- | --- |
| ![Only part of each escort fits](https://freediver.dev/screenshots/escort-before.jpg) | ![Both pairs of safety fins in view](https://freediver.dev/screenshots/escort-mobile.jpg) | ![Bifins in the middle lane](https://freediver.dev/screenshots/escort-bifins.jpg) | ![Clear view past the marker to the near swimmer](https://freediver.dev/screenshots/escort-pull.jpg) |

The camera leaves room for the scooter first, then widens to include the near swimmer. The athlete appears a little smaller during the rendezvous. The pilot retains a two-handed grip and extended arms under power while the chest turns and the ankles follow at slightly different times. The other safety diver keeps one hand available and sculls with the outside arm.

The [safety team test](qa/safety-team.ts) sampled 2,183 frames of the four 80 m Dahab demos between 21 and 5 m on ascent, including [CNF](https://freediver.dev/#ascent?site=1&code=CNF&target=80&system=AIDA&at=170&pause=1). At 390 × 764 the sampled fin edges stayed at least 6.4 pixels inside the sides, and the near swimmer’s fingers stayed at least 8.5 pixels clear of the rope. At 24 samples per second the largest change of camera angle between 34 and 5 m was under 0.3°.

An independent Codex reviewer preferred the final pose in all five paired stills. The pilot’s blades can still look thin from the side, especially in CNF. A swimmer entering or leaving the shot can still be partially cropped.

## 23 December · Keeping the line in view

| Camera pod · 13 s | Loaded kick · 113.05 s | Both escorts · 149 s |
| --- | --- | --- |
| [![Yellow housing clear of the swimmer](https://freediver.dev/screenshots/camera-separation.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=13&pause=1) | [![Visible gap between the flexed blade and the line](https://freediver.dev/screenshots/line-clearance.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=113.05&pause=1) | [![The scooter and near safety meet the swimmer](https://freediver.dev/screenshots/escort-return.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=149&pause=1) |

On descent the yellow camera would disappear behind the swimmer. Coming up, the monofin could cover the rope by about 14 pixels even when the two meshes were clear. The side replay now looks across the two cables, follows the pod toward the plate and moves around the pivot to see the loaded blade. A soft blue reflection brings out the shoulder and hands against the rock.

The [replay test](qa/broadcast.ts) samples seven CWT and CWTB dives at 390 × 764 and 1280 × 720. The smallest gap between the projected chest and housing was 9.2 pixels on descent. The CWT blade samples cleared the rope by at least 4.9 pixels outside the pivot and surface transition. These measurements cover the default camera in the linked demos. A manual orbit can still line them up.

An independent Codex reviewer preferred the new ascent angle in four paired comparisons. The scooter pilot’s fins can still merge in profile, and a phone can crop the outer escorts. First-person High captures at 0.57, 0.71, 12 and 64 seconds matched `7656445` byte for byte.

## 23 December · Looking down over the Saddle

[![The shallow cut through the reef above the Dahab Arch](https://freediver.dev/screenshots/dahab-entry-reef.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=0.57&view=first&pause=1)

[Dahab Divers Lodge](https://www.dahabdiverslodge.com/diving/diving-locations/bells-blue-hole) describes the shallow saddle above the deep passage. [Snorkeling Report](https://www.snorkeling-report.com/spot/snorkeling-blue-hole-dahab/) describes sea goldies sheltering around its coral. In the game two groups turn back towards opposite shoulders of the notch, with a longer pass of fusiliers below. Their routes and the placement of each colony are artistic choices.

A ray through the bright zigzag under the shelf revealed that a smoothed normal had flipped upright while the same rock face was still visible. The shallow reef now uses the triangle’s facing for that decision. Color follows three planes around the bend. Rounded plates share a root, with smaller mounds between them. The [mesh test](qa/arch.ts) checks that an edge of every colony crosses the rock, 106 on the lighter mesh and 209 on the denser one. The [wildlife test](qa/wildlife-review.ts) now covers 23,400 additional fish movements at Dahab, including heading, length and position relative to the notch.

An independent Codex reviewer preferred the less crowded plates in a blind desktop and portrait comparison. Some shelf edges still look angular and the central channel shows some stretching. The first-person High captures at 64 and 75 seconds matched `140b93f` byte for byte.

The smaller fish now use 186 triangles each, down from 418. Both versions looked alike to the reviewer at [9.31 s](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=9.31&pause=1). The Balanced entry test at 334 × 564 dropped from 135k to 125k triangles on the slowest frame, still 53 draws. Timings were slightly worse. The old peaks were 232 and 231 ms, the new peaks 242 and 233 ms in software WebGL with readback during testing. Entry performance still needs attention.

## 23 December · From the wrist to the rope

Three moments from the same 80 m Dahab replay. Select a frame to open the first-person view at that instant.

| Waterline · 0.43 s | Streamline · 1.14 s | Torch · 64 s |
| --- | --- | --- |
| [![Water passing over the lens](https://freediver.dev/screenshots/lens-entry.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=0.43&view=first&pause=1) | [![Hands meeting above the hood](https://freediver.dev/screenshots/palm-stack.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=1.14&view=first&pause=1) | [![Braid in the torch beam](https://freediver.dev/screenshots/rope-light.jpg)](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=64&view=first&pause=1) |

The surface film now refracts the scene on both sides of the waterline. Light returns gradually to the dark sleeve. At depth, a softer highlight preserves the weave of the lit rope. A blind comparison of three waterlines favored the narrower reflection. There is still some blur below the cuff, and the bright streaks on the Saddle need a separate pass.

The bases of the thumbs used to overlap by about 14 mm during entry. The wrists now leave room for both palms, and one hand shades the other as they meet. [The hand check](qa/eyes.ts) samples the actual skin at nine points in each of the CWT and CWTB replays. At 1.14 s the closest sampled vertices are about 3.5 mm apart. These samples can catch a regression in a familiar pose. They cannot rule out every intersection between frames.

Checks used muted headless Chromium at 390 × 764 on Balanced and 1280 × 720 on High, with additional portrait entries at Dean’s Blue Hole and Angelita. The separate Dahab entry benchmark at 334 × 564 showed no clear speed change. The two runs of `81db929` peaked at 251 and 229 ms, and the two new runs at 233 and 235 ms. All four peaked at 0.47 s with 53 draws and no new shader programs. These were software rendering runs with readback during the Bun tests. The first fully submerged frame remains a performance target.

## 23 December · The first half-second underwater

[Enter the Blue Hole in first person](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=0.43&view=first&pause=1). The cuff sweeps past the lens just before the view opens over the Saddle. In a controlled test the slow frame at 0.57 s disappeared when I held the cuff in the draw list. The game now draws the wrist gear before the suit, keeping the suit and fins together as the hand leaves the picture.

At Dahab the renderer also skips parts of the tunnel hidden behind solid limestone. The [Arch test](qa/arch.ts) checks the obstruction with 200 rays across both mesh settings. It compares the visible rock indices with the original at 55 and 62 m, including a rewind. In 13 portrait captures of the 80 m replay, from 0.26 to 167.48 s, the JPEGs matched byte for byte against `a135ad7`.

The [entry benchmark](qa/browser/render.ts) uses a shorter line at Dahab. These are milliseconds for the first two seconds in muted headless Chromium, software rendering, Balanced at 334 × 564, with synchronized readback. The two runs after the change used the same scene and camera settings.

| Site | Peak before | Peaks after | 95th percentile before | 95th percentiles after |
| --- | ---: | ---: | ---: | ---: |
| Dahab Blue Hole | 312 | 202 / 196 | 97 | 89 / 91 |
| La Jolla Shores | 190 | 110 / 111 | 71 | 86 / 81 |
| Dean’s Blue Hole | 194 | 223 / 196 | 61 | 90 / 84 |
| Cenote Angelita | 91 | 93 / 114 | 55 | 55 / 83 |

Dahab and the Shores still have a spike at 0.47 s. The slower frames at Dean’s need more work, and the results at Angelita vary. No new WebGL programs were linked during entry at any of the four sites. Hardware phone timings remain unverified.

In the portrait review the white edge on the water at 0.43 s, the saturated light on the Saddle and a blown highlight on the rope at 64 and 73 s stood out. Those issues are still visible in the matched frames.

## 23 December · The OK signal from both sides

[Watch the hand break the surface](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=150.86&view=first&pause=1) and [see the same gesture from the judge’s side](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1). The thumb and index finger now meet on the way up. The other three fingers open in succession, with a little more bend in the shorter fingers. The heel of the hand rolls into the wrist. A correction to the water refraction removed a second, pointed sleeve edge in the first-person shot.

| Through the diver’s eyes | From the front |
| --- | --- |
| ![OK signal above the live wrist display](https://freediver.dev/screenshots/ok-wrist.jpg) | ![Raised fingers and strap buckle facing the judge](https://freediver.dev/screenshots/ok-palm.jpg) |

The [dive computer](src/wrist-computer.ts) now has a recessed lens, a rubber strap with a buckle and an anti-aliased display. It shows tenths below 100 m and whole metres beyond that. The case, digits and strap share one draw. The [surface test](qa/surface.ts) checks contact on the moving finger meshes and the depth of the glass below the bezel. In the last blind comparison an independent reviewer preferred the rounder thumb position in all four pairs. The index knuckle still looks angular at close range. This is one case design across the watch colours.

I also ran the [first-person entry benchmark](qa/browser/render.ts) on this build. All four sites crossed the surface without linking any new shaders. Slow frames remain. Dahab’s first crossing peaked at 323 ms at 0.57 s, with a 119 ms 95th percentile. That was muted headless Chromium at 334 × 564 on Balanced with software rendering, synchronized readback and the test suite running concurrently. It calls for a repeat under controlled load before drawing conclusions about phone performance.

## 23 December · The torch and the strap

[Watch the lamp pick out the plate](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=81.6&pause=1) or [follow the loops as the mask comes off](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=150.26&view=first&pause=1). The forward-facing barrel now sits on a tapered pad shaped to the hood. Two flat bands run continuously between the mask buckles. They clear the torch, fold and hang from the frame. The lanyard by the wrist has a visible braid in place of the bright white line.

| At the surface | During removal |
| --- | --- |
| ![Side view of the barrel, curved base and strap fasteners](https://freediver.dev/screenshots/torch-fit.jpg) | ![Loose bands and the wrist lanyard](https://freediver.dev/screenshots/strap-release.jpg) |

The [torch test](qa/head-torch.ts) measures the fit against the hood mesh at 305 points. The [strap test](qa/strap.ts) checks the buckle anchors, bend and thickness through release and replay seeking. An independent reviewer preferred the last revision in three of four blind comparisons and called the fourth a tie. The loose elastic still extends a little too far forward for an instant and can look thin edge-on. These are posed bands, with no simulation of water drag on the rubber.

## 23 December · Through the wet mask

[Watch the mask come off in first person](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=149.19&view=first&pause=1). The beach, buoy and fingers stay visible through the wet glass as it passes your eyes. From [the judge’s side](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=150.13&pause=1) the coating still reflects the sky. The thumb braces the lower frame while the index finger hooks over the top. The mask then follows the wrist.

| Behind the glass | The strap falls | The buoy through the lens |
| --- | --- | --- |
| ![The sky through wet glass](https://freediver.dev/screenshots/inside-mask.jpg) | ![Hand carrying the mask clear of the hood](https://freediver.dev/screenshots/holding-mask.jpg) | ![The buoy visible beyond the hanging straps](https://freediver.dev/screenshots/mask-by-float.jpg) |

These are muted browser captures on High. A blind comparison caught a rigid strap and a loose grip. A second comparison showed the lower band obscuring the nosepiece, so it now bends down sooner at the buckle. The [contact test](qa/lens-film.ts) checks the animated hand against both panes for four types of eyewear. The droplets stay fixed to the panes and the wrist still looks angular in close-up.

## 23 December · From limestone to white sand

[Look past the OK signal at Dean’s Blue Hole](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1). A dark ridge used to cut across the entire beach. The sand now slopes underwater between two limestone shelves. As you orbit, the near rocks move against the cliffs and the wash catches their lower edges. West Bay, Lighthouse Bay and Cabo Pulmo also have submerged beaches shaped to their own views.

| At the buoy, looking left | Looking across the opening | Surface protocol |
| --- | --- | --- |
| ![Low limestone shelf in front of the overhang](https://freediver.dev/screenshots/deans-ledge.jpg) | ![Water between the outcrops](https://freediver.dev/screenshots/deans-inlet.jpg) | ![Unobstructed view of the shallows behind the swimmer](https://freediver.dev/screenshots/deans-shallows.jpg) |

The two buoy views are crops from the game camera. The [Long Island site description](https://www.bahamas.com/natural-wonders/deans-blue-hole) and our shoreline panorama informed the scene. The outlines, water gaps and light over the sand are artistic estimates. The [venue tests](qa/destinations.ts) check that the sand stays submerged and that sightlines through both gaps remain open on both mesh settings. Dean’s foreground shore uses 3,702 triangles on Low and 7,368 on High in a single mesh.

In a blind comparison, a reviewer preferred the broken shelf at all four angles. The contact shadow can still look too straight along a long rock. The distant cliff also loses detail at high zoom.

## 23 December · The moment the mask comes off

Watch the swimmer’s eyes as the mask clears. The lids meet in a curve, the cheeks lift into a brief squint and the gaze settles on the judge. After the reply, the mouth relaxes and the eyes reopen before the replay stops. The face now shades the moving lids separately from the eyes painted into the original skin texture.

| [Goggles clear · 149.99 s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=149.99&pause=1) | [Hand signal · 151.10 s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1) | [Spoken reply · 152.04 s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=152.04&pause=1) |
| --- | --- | --- |
| ![Closed lids as the mask lifts away](https://freediver.dev/screenshots/surface-blink.jpg) | ![OK sign with both safety divers visible](https://freediver.dev/screenshots/surface-judge.jpg) | ![The jaw opens for the final vowel](https://freediver.dev/screenshots/surface-voice.jpg) |

These are game frames from the 80 m Dean’s Blue Hole demo on High, with the controls hidden. The outer images are close-ups. The [finish test](qa/finish.ts) checks eyelid motion at 120 Hz across quick and delayed signals, two effort levels and both rule sets. A blind review preferred the new eyelids and caught a triangular shadow that still showed through one intermediate version. The final eye edges still look sharp at full zoom. These captures show the beach before the shoreline update.

## 23 December · Free immersion, from grip to glide

Watch the wrist as the line straightens. The thumb rolls in before the catch, the shoulder passes outside the bend in the line and the hand opens before returning to the thigh. The knees relax at slightly different times as the hips roll. A wider angle on ascent keeps the tag hand in view, and the socks pick up a little light from above.

| [Release · 7.54 s](https://freediver.dev/#ascent?site=2&code=FIM&target=25&system=AIDA&at=7.54&pause=1) | [Follow-through · 7.66 s](https://freediver.dev/#ascent?site=2&code=FIM&target=25&system=AIDA&at=7.66&pause=1) | [Ascent · 39.1 s](https://freediver.dev/#ascent?site=2&code=FIM&target=25&system=AIDA&at=39.1&pause=1) |
| --- | --- | --- |
| ![Fingers leaving the rope](https://freediver.dev/screenshots/fim-release.jpg) | ![The free hand travels back toward the hip](https://freediver.dev/screenshots/fim-recovery.jpg) | ![The other elbow folds as the tag hand takes the load](https://freediver.dev/screenshots/fim-ascent.jpg) |

These captures show the 25 m Angelita replay. A separate [90 Hz test](qa/stroke-review.ts) follows both hands on a 35 m dive with a nose clip. Compared with `7d7ff59`, peak wrist speed during release dropped from 3.16 to 2.68 m/s and middle fingertip speed from 5.29 to 3.97 m/s relative to the swimmer. Peak hand rotation during the stroke fell from 687 to 504°/s. Peak wrist bend rose from 35.6° to 37.8°. The [grip test](qa/pulls.ts) still sees a 1.10–1.13 s glide between pulls in its 30–120 Hz sample.

In a blind comparison, the reviewer could see the fingers leave the line more clearly after the last adjustment. The open palm can still look flat in a single frame, and a simultaneous nose pinch and pull can be hard to distinguish on a phone.

## 23 December · First no-fins stroke after the turn

In the 25 m Cenote Angelita replay, the near hand used to sweep across the mask and both feet pointed inward as the knees folded. The elbows now lead the pull and fold behind the hands on recovery. Each foot turns around its own shin before the legs sweep in. The tracking camera moves far enough around the swimmer to show both arms, then eases back to keep the line clear of the hood.

| [Catch · 30.12 s](https://freediver.dev/#ascent?site=2&code=CNF&target=25&system=AIDA&at=30.12&pause=1) | [Kick · 31.19 s](https://freediver.dev/#ascent?site=2&code=CNF&target=25&system=AIDA&at=31.19&pause=1) | [Glide · 31.55 s](https://freediver.dev/#ascent?site=2&code=CNF&target=25&system=AIDA&at=31.55&pause=1) |
| --- | --- | --- |
| ![The arms open around the line](https://freediver.dev/screenshots/cnf-catch.jpg) | ![Heels drawn up, feet turned out](https://freediver.dev/screenshots/cnf-kick.jpg) | ![Hands stacked and feet together](https://freediver.dev/screenshots/cnf-glide.jpg) |

The [390 × 764 camera check](qa/cnf.ts) samples 38 poses in that first catch. Compared with `00f8e96`, minimum distance from the mask centre to the projected forearm or hand increased from 2.8 to 39.0 pixels. Maximum fingertip span grew from 114 to 154 pixels. At 60–65% of the stroke, the right toe moved from 1–2 cm inside its ankle to about 15 cm outside. These are measurements of the animated rig.

The [hand check](qa/stroke-review.ts) now samples the next catch as well as recovery. An independent reviewer saw a clearer return to glide, though the far foot can still be hard to see in a head-on view.

## 23 December · Faster underwater frames

**Balanced** and **Low** now keep drawing to the same colour buffer as the lens crosses the surface. A short filter smooths diagonal edges. The wrist lanyard and camera cable get separate coverage so a wire narrower than a pixel still looks continuous. **Auto** uses this path when sustained slow frames have reduced the render scale. High, full-scale Auto and high-resolution photos retain the original antialiasing. The cenote cloud keeps its own optical pass.

I ran the [entry benchmark](qa/browser/render.ts) on `f5b3933` and then game bundle `bf9297b5c14d1e62`. Both runs used first person, Balanced, a 334 × 564 viewport and muted Chromium with software rendering. All timings include pixel readback. The last column measures a fixed underwater frame at seven seconds. Lower is better.

| Site | First peak (ms) | First p95 (ms) | Repeat p95 (ms) | Underwater median (ms) |
| --- | ---: | ---: | ---: | ---: |
| Dean’s Blue Hole | 180.1 → 202.0 | 79.5 → 60.7 | 66.7 → 50.1 | 39.9 → 23.8 |
| Dahab Blue Hole | 295.3 → 295.8 | 98.4 → 95.8 | 75.0 → 58.4 | 67.3 → 37.0 |
| Cenote Angelita | 96.1 → 92.1 | 70.3 → 53.3 | 50.1 → 50.0 | 36.6 → 24.2 |
| La Jolla Shores | 166.3 → 190.6 | 66.8 → 73.2 | 33.4 → 33.4 | 33.9 → 21.0 |

The fixed underwater frame improved at all four sites. **The first hitch is still open.** Two peaks increased in this run, and Dahab still stalled at 0.57 seconds with zero new WebGL programs. Phone hardware remains unmeasured.

An independent reviewer preferred the original picture in all four blind portrait comparisons, chiefly for cable definition. Both versions passed their visual check for a performance mode. I increased subpixel coverage slightly after that review. At High, the three Dahab captures at 5.8, 17.2 and 69 seconds matched the old images byte for byte. The [render tests](qa/visibility.ts) exercise all four presets, interrupted draws and a phone rotation underwater before resurfacing.

## 23 December · Inside Angelita's cloud

[Approach the tree](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=32&pause=1) · [Enter the cloud](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=34&pause=1) · [Look back at the layer](https://freediver.dev/#ascent?site=2&code=CWT&target=40&system=AIDA&at=38&pause=1)

![The submerged tree at the top of the cloud](https://freediver.dev/screenshots/angelita-cloud.jpg)

A ray nearly parallel to the cloud used to jump between two sampling points and leave a horizontal seam. The revised shader takes more of its nine samples close to the viewer. It also darkens distant objects before blending in the suspended material, so a hidden branch no longer leaves a bright outline in the fog.

In the 1280 × 720 replay at 34 seconds, the largest mean green-channel change between adjacent rows around the seam fell from 15.3 to 0.5 on a 0–255 scale. This checks a single image region (columns 15–512, rows 370–390). The depth profile is a simulation and visibility varies at the site.

## 23 December · Seeing the line during entry

[Watch the 5 m marker](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=3.67&view=first&pause=1) · [Open the frame](https://freediver.dev/screenshots/first-equalize.jpg)

At 3.67 seconds in Dahab the diver's palm used to fill most of the view. The wrist now arcs beside the temple. The camera shifts toward the free lens of the mask for the pinch, then centres again. An independent reviewer preferred both revised desktop frames and could see the line in both phone frames. In portrait the gesture itself can be hard to notice. The [eye test](qa/eyes.ts) checks the clearance of the palm and all five fingers over 1,257 frames of descent.

The [entry benchmark](qa/browser/render.ts) now covers first person. Run `bun run preview 5099` and open the [four-site comparison](http://127.0.0.1:5099/qa/render.html?suite=entry&sync=1&duration=4&sample=7&view=2). Add `&site=1` for Dahab alone. The setup view looks down far enough to draw the depth markers. The submerged island at Angelita skips shoreline shading, and deep growth at the Dahab Arch is culled by distance from the camera. The [Arch test](qa/arch.ts) checks that a zoom or a replay seek restores the branches and colonies.

Five 1280 × 720 first-person Dahab captures matched byte for byte before and after the reef optimisation at 3.67, 22, 39, 64 and 73 seconds. That comparison preceded the change to the diver’s wrist and view. At 0.57 seconds, the underwater frame went from 206,000 to 121,000 triangles. A trial extra preview increased the time for slower frames and was dropped.

### First-person entry timings

The table compares the initial recovery build with game bundle `d0bf13bcd7b21e64`. Each number is in milliseconds. Both runs used isolated muted Chromium, software rendering, synchronized readback, Balanced quality and a 334 × 564 viewport. First entry covers the first two seconds of the dive. The repeat test spends four seconds crossing the waterline. The peaks include waiting for the next frame. Setup before the first frame took 8.5–14.9 seconds in the final run.

| Site | First peak, before → after | First p95, before → after | Repeat p95, before → after |
| --- | ---: | ---: | ---: |
| Dean’s Blue Hole | 209.7 → 228.5 | 85.4 → 110.9 | 75.0 → 108.3 |
| Dahab Blue Hole | 358.2 → 362.5 | 226.5 → 153.0 | 174.2 → 108.4 |
| Cenote Angelita | 608.4 → 114.6 | 73.5 → 82.6 | 58.4 → 75.6 |
| La Jolla Shores | 203.8 → 183.9 | 57.7 → 70.6 | 34.2 → 42.0 |

Each site linked one additional shader program on first entry in the initial run and zero in the final run. The Angelita peak also fell to 108.8 ms in an intermediate run. Other results vary considerably. At Dahab the first wet frame still stalls and at Dean’s both percentiles were worse. A software renderer cannot establish a phone frame rate.

## 23 December · The first seconds back at the buoy

[Lift the mask](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=150.05&pause=1) · [Watch from inside the mask](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=150.05&view=first&pause=1) · [See the OK sign in first person](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&view=first&pause=1)

| [Recovery](https://freediver.dev/screenshots/recovery.jpg) | [First-person signal](https://freediver.dev/screenshots/signal-first.jpg) |
| --- | --- |
| ![The diver lifts the mask at Dean’s Blue Hole](https://freediver.dev/screenshots/recovery.jpg) | ![The thumb, index finger, three extended fingers and watch are in view](https://freediver.dev/screenshots/signal-first.jpg) |

The diver looks toward the rising mask, then turns back for the signal. The [camera tests](qa/eyes.ts) now check where the mask and five fingertips land on screen. They also cover tapping the next button immediately in CWT and FIM. On a narrow phone the far edge of the mask can still leave the frame. The [water tests](qa/drainage.ts) cover 2,072 frames of mask and goggle droplets, including rewinds and camera changes.

An independent Codex reviewer compared five unlabelled pairs. They rated first-person signal visibility **5 → 9/10**. Their photographic realism scores were lower, even with the new lighting, gaze, jaw movement and small ripples around the arms.

| Comparison | Earlier | Revised | What still looks artificial |
| --- | ---: | ---: | --- |
| Dean’s, mask lift | 4.5 | 5 | Water formed a dotted line. The final build varies the spacing and makes the drops translucent. |
| Angelita, recovery | 4.5 | 5.5 | Angular thumb and index finger |
| Pool, wall contact | 5 | 5.5 | Fingertips appear to hover |
| Dean’s, portrait | 5 | 5.5 | Stiff eyes |
| First-person signal | 4 | 4.5 | Flat fingertips and stretched skin |

## 23 December · Mask removal

[Watch the elastic leave the hood](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=149.96&pause=1) · [See the handover](https://freediver.dev/screenshots/mask-lift.jpg) · [Check the OK sign](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1)

An independent comparison favoured the hanging loop in both pairs of stills. Its lower corner still looks angular. The [strap test](qa/strap.ts) samples each band as it passes the head and checks that the rubber stays round under the changing light. The largest step at 60 Hz fell from 43.5 to 36.0 mm for the mask and from 48.3 to 41.8 mm for goggles. The motion follows the replay clock and works when seeking backwards.

**Next visual checks** compare a full FIM reach and glide with the first no-fins pull after turning. Inspect finger contact at the pool wall and the shape of the OK sign from both sides. Physical phone performance still needs verification.

## 23 December · From the Saddle to the Arch

[See the turtle above the Saddle](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=9.31&pause=1) · [Approach the roof](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=62&pause=1) · [Look through to the Gulf](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=75&pause=1)

![The diver descends past the blue opening at Dahab](https://freediver.dev/screenshots/dahab-arch.jpg)

An independent Codex reviewer compared stills from `e88973b` with the same moments in an 80 m CWT demo. Scores are subjective estimates of photographic realism out of ten. These are separate from the earlier Opus review below.

| Replay time | Earlier | Revised | What the reviewer saw |
| --- | ---: | ---: | --- |
| 4.8 s | 6 | 6.25 | Warm highlights returned after a first pass left the reef too blue. A few patches are oversaturated. |
| [9.31 s](https://freediver.dev/screenshots/dahab-saddle.jpg) | 5.5 | 6 | The turtle catches light from below and the overhang casts a deeper shadow. The ridge near the rope is still too smooth. |
| 13 s | 5 | 5.75 | Less streaking on the wall. The hands and mask still blend into the rock. |
| 62 s | 5 | 6.5 | The diver stands out against the opening. The torch beam is too uniform. |

The third-person camera follows the roof into view, then eases back towards the blade’s side before ascent. First-person gaze stays independent. After the comparison, the second cable moved around the rim to keep the yellow camera in the [portrait frame](https://freediver.dev/screenshots/dahab-portrait.jpg). [Check it at 68 seconds](https://freediver.dev/#ascent?site=1&code=CWT&target=80&system=AIDA&at=68&pause=1).

The [Arch checks](qa/arch.ts) cover the roof, camera housing and mesh budgets at two detail levels. The [line test](qa/dive-line.ts) checks physical clearance and projected separation during kicks, turns and glides. The smallest projected gap in the 13,918 sampled frames was 6.7 pixels.

## Earlier graphics review · from the wall to the surface

**The target is 9/10 against real photography.** On 23 December, Claude Code Opus 5.6 compared pairs of unlabelled stills at matching replay times. We varied the order between pairs. The earlier scores link to the previous release. The scene names open the new demos paused at the same point. The comparisons cover lighting and pose in a single frame. They say little about motion or performance.

| Scene | Earlier | Revised | What changed and what remains |
| --- | ---: | ---: | --- |
| [West Bay](https://freediver.dev/#ascent?site=3&code=CWT&target=30&system=AIDA&at=9.86&pause=1) | [5](https://github.com/NikolayS/one-breath/blob/2cc100a4b3949825b10897a3a59cc734c3fa2559/screenshots/west-bay-ray.jpg) | [6.5](https://freediver.dev/screenshots/west-bay-ray.jpg) | Shelves meet the wall and shade the water beneath them. A strong green cast takes colour out of the coral. |
| [Dahab](https://freediver.dev/#ascent?site=1&code=CWT&target=30&system=AIDA&at=9.31&pause=1) | [5](https://github.com/NikolayS/one-breath/blob/2cc100a4b3949825b10897a3a59cc734c3fa2559/screenshots/dahab-hawksbill.jpg) | [5.5](https://freediver.dev/screenshots/dahab-hawksbill.jpg) | Light from above separates the swimmer from the wall. The steep faces still have vertical streaks and haze mutes the turtle. |
| [Dean’s Blue Hole](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=130.3&pause=1) | [4.5](https://github.com/NikolayS/one-breath/blob/2cc100a4b3949825b10897a3a59cc734c3fa2559/screenshots/deans-safety.jpg) | [6](https://freediver.dev/screenshots/deans-safety.jpg) | The reef darkens into the distance and the escort leans in. The crest looks soft and the pilot’s suit loses colour. |
| [OK signal](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1) | [5.5](https://github.com/NikolayS/one-breath/blob/2cc100a4b3949825b10897a3a59cc734c3fa2559/screenshots/surface-ok.jpg) | [6.5](https://freediver.dev/screenshots/surface-ok.jpg) | The raised wrist follows the forearm through the water. The edge is still sharp and both faces look waxy. [See the same instant from the diver’s eyes.](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&at=151.1&pause=1&view=first) |

The phone check caught a faint cable where the escort crosses the line. After scoring we brightened the sheath and fitted a tapered carabiner with an orange locking sleeve. The screenshots include that last change. The [lanyard test](qa/lanyard.ts) checks the gate’s clearance over the depth tape and the cable attachment. The [geometry checks](qa/rock-light.ts) cover all 261 rock attachments across both detail levels at Dean’s.

### Next visual checks

1. Compare uninterrupted sideways passes against location footage. Check the size of rock features, streaks and the depth at which small details disappear.
2. Watch the wrist and strap from mask removal through the OK sign. Match the light on the face to the shore and soften the boundary where water meets the suit.
3. Measure the first immersion on a phone. The four-site software rendering check found no new shader programs on entry, but individual frames still stalled.

## Realism review after the safety and ecology pass

The game works best from the first kick through the return to the line. A close-up at the buoy still gives away the animation. The shore looks more convincing in motion where there is foreground geometry, but the distant backdrop still flattens as the camera turns.

These are visual and gameplay judgments out of ten. The starting values come from the original planning table below. An empty starting value means there was no comparable grade. Tests measure specific behaviours and do not determine the scores.

| Area | Start | Now | What convinced me and what still needs work |
| --- | ---: | ---: | --- |
| Immersion and pacing | 5 | 7.5 | Seeing the line from inside the mask and meeting the first escort give the ascent a rhythm. Repeated attempts still hit very similar cues. |
| Character | 5.5 | 6.5 | The shoulders now follow the load on a scooter and the fingers catch the mask rim. Facial expression, loose fingers and the finish still look rehearsed. |
| Surface and protocol | 6 | 7 | The seal breaks, the strap clears the hood and the hand carries the mask away. The ascent replay eases away from its side angle in the last six seconds. The face and OK signal stay visible in the sampled 390 × 764 view. The mask strap still looks stiff during the initial lift. |
| Free immersion | 5.5 | 7 | In the sampled pivot the grip drifts 0.4 mm. The hand still rolls quickly at recovery. Compare elbow lead and trunk rotation with a full uninterrupted pull. |
| No fins | 6 | 7 | The kick and arm pull have separate timing. Repeated cycles need more variation after turns and under fatigue. |
| Monofin and bifins | 6.5 | 7.5 | Short corrections preserve a glide and blade clearance is tested against the moving line. More of the initiating movement should be visible through the chest. |
| Wildlife | 5.5 | 7.5 | Local sizes, habits and densities are clearer. Try the [two reefs](HANDBOOK.md#field-studies). Large animal passes follow a limited set of paths. |
| Landscape | 6 | 6.5 | There are 21 new sections of near-shore geometry. Distant headlands and repetitive rock faces are the largest visual gaps. |
| Replayability | 6 | 7.5 | Skill and recovery change subsequent dives. The same plan still leads to a similar escort and animal encounter. |
| Feedback and review | 7 | 8 | Replaying a turn and comparing reserve cost is useful. It is still harder to see exactly when a poor stroke lost speed. |
| Physics and progression | | 7.5 | [Pace tests](qa/calibration.ts) average 5.69% absolute error across 16 performances and 7.19% on six more. Two 284 m results took 241 and 313 seconds. The same simulated pace gives 234.4 seconds for both. These comparisons say nothing about physiological accuracy. |
| Gear and references | | 7 | There are 179 sourced items in a shop of 195, plus 46 linked venue studies. A source for a product does not establish a precise fit on the rig. Only 41 of the 571 athlete profiles have portraits in the game. |

### What the tests establish

- **Deep safety.** The 80 m Dean’s replay exercises 769 visible scooter frames. Both hands stay on the grips. The test checks 486 arm positions under load and 44 at rest. Under power the shoulder-to-wrist distance exceeds 99% of the available reach. The test also covers early turns and reverse seeks. The 40 m threshold for the second escort is a game design choice.
- **Hands and equipment.** The mask and goggle tests each sample 93 frames with 52 points on the elastic. The closest sampled centre lines clear the hood by 0.9 mm for a mask and 1.0 mm for goggles. The rubber itself can touch the neoprene. The wrist cable test now checks between successive rings and catches contact with a round buoy that the ring endpoints missed. The full lanyard run covers 14,613 frames.
- **Game rules and feedback.** Automated runs cover all 15 disciplines and 498 beginner goals. At a simulated 15-second repeat, reserve starts at 28% after 40 m and 5% after 90 m in the test profile. These values are game balance, never recovery advice.
- **Data and camera coverage.** The scene checks cover 71 previews including the competition pool and 5,140 meshes. The archive checks 685 reference URLs for syntax. This does not verify availability, freshness or image rights. Orbit tests cover 6,318 frames. Rendered checks used muted headless Chromium in portrait and landscape.

### Entry benchmark for build `e3bc0e4d4e9a863b`

The [render harness](qa/browser/render.ts) measured tracking / chase in milliseconds with the same 334 × 564 Balanced settings as the earlier run below. Both used muted Chromium, software rendering and synchronous readback. Part of the tracking run overlapped the Bun tests. Time per frame on an actual phone remains unmeasured.

| Scene | First crossing peak | Repeat p95 | Underwater median |
| --- | ---: | ---: | ---: |
| Dean’s | 100.1 / 100.7 | 91.7 / 91.9 | 71.1 / 57.1 |
| Dahab | 180.3 / 139.3 | 85.3 / 83.4 | 93.8 / 55.8 |
| Angelita | 113.3 / 88.8 | 91.7 / 83.4 | 61.0 / 52.0 |
| La Jolla Shores | 57.5 / 96.5 | 51.3 / 50.0 | 35.6 / 39.3 |

All eight first crossing peaks were lower in this run. No new WebGL programs compiled during entry. The slowest first crossing still took 180.3 ms at Dahab. Its tracking view also took 93.8 ms at the seven-second sample, up from 72.4 ms. Repeat p95 at Dean’s rose from 83.4 to 91.7 ms in tracking view. Profile these two angles on hardware before increasing reef density again.

### Entry benchmark for build `1e8af46d3f413741`

The [render harness](qa/browser/render.ts) ran at 334 × 564 in Balanced mode in muted headless Chromium with SwiftShader and synchronous pixel readback. Each pair below is **tracking / chase** in milliseconds. The first column measures the longest frame during the initial crossing, the second the 95th percentile during a four-second repeat and the third the median of eight draws at the seven-second mark.

| Scene | First crossing peak | Repeat p95 | Underwater median |
| --- | ---: | ---: | ---: |
| Dean’s | 128.2 / 108.8 | 83.4 / 100.0 | 67.1 / 60.5 |
| Dahab | 198.9 / 212.7 | 85.0 / 91.7 | 72.4 / 60.0 |
| Angelita | 123.3 / 126.6 | 91.7 / 91.7 | 60.2 / 61.7 |
| La Jolla Shores | 61.0 / 101.8 | 51.7 / 50.0 | 37.4 / 40.0 |

No additional WebGL programs appeared on any of the eight crossings. The largest first-entry delay occurred at Dahab in both views. The repeat p95 at Angelita rose from 66.7 ms in the earlier tracking run to 91.7 ms here. A software run that waits for the GPU on every frame cannot establish phone frame rates or isolate the cause. Profile the two views on a device before setting a mobile performance grade.

### Next acceptance checks

1. Film the same approach, glide, first pull and recovery from two angles. Match hand, trunk and fin paths against reference footage at real speed and quarter speed. Include both a fresh and a tired return.
2. Move the camera sideways at the Dahab saddle, over the Angelita bank and across La Jolla’s reef edge. Compare the overlap and depth of the rocks with the field references. Replace the most conspicuous flat sections first.
3. Time a cold and a repeat entry on a physical iPhone. Keep audio off during tests on the shared laptop. Sound quality remains unrated until a separate listening review.
4. Test more than one pacing style for the same pool distance. Keep a separate set of comparison performances and publish the largest error alongside the mean.

**22 December 2026 · Eight-hour playtest and development plan**

The starting build is `1bee1fe`. The priority is the experience of a single dive, from the last glance at the buoy to the first few seconds back above water. The ratings below are the initial playtester's impressions. An automated test can catch a broken grip or a missed signal. It cannot rate whether the motion looks human.

## Work in order of impact

| Pacific time | Focus | What a player should notice | How to judge it |
| --- | --- | --- | --- |
| 04:44–05:44 | Immersion (5/10), character (5.5), surface (6) | The swimmer's eyes, jaw, shoulders and breathing tell you how hard the return was. The safety diver is present at the finish. | Compare easy and depleted returns with the numbers hidden. Inspect the first breath, mask, clip, OK and speech in slow motion and after a replay seek. |
| 05:44–06:44 | FIM (5.5), CNF (6), fin strokes (6.5) | A hand takes the load, the body moves past it and the reach unwinds into a glide. A no-fins kick finishes visibly. | Run side and front views at three speeds. Check a single stroke, long coast, missed beat, early reversal and first pull after the plate. Check hand drift, knee direction and line clearance. |
| 06:44–07:44 | Wildlife (5.5) | Small fish react as the diver approaches. They leave room, turn together and regroup at a believable distance. | Approach from behind and head-on, stop, and revisit. Check scale against the swimmer and avoid a crowd in turbid water. |
| 07:44–08:44 | Landscapes (6) | Approaching a bank changes the overlap of foreground and distant scenery. Water and coastline move together. | Orbit both directions at La Jolla and Dahab, then swim to the bank in Angelita. Check the horizon, reflections and low-quality rendering. |
| 08:44–09:44 | Emotional immersion and pacing | Feel the transition to freefall, a challenging return and the arrival of the safety diver with minimal dependence on instruments. | Play a short dive, an early turn, and a deep attempt. Check reduced motion, first person, broadcast and a small portrait screen. Keep critical controls readable. |
| 09:44–10:44 | Replayability (6), feedback (7) | The result highlights one meaningful decision, shows its cost, and provides a reason to revisit that moment or repeat that setup. | Compare a continuous kick against a glide, an incomplete dive, and a personal best. Never attribute differences to technique when the setups differ. |
| 10:44–11:44 | Independent review and revision | Resolve remaining high-impact problems before adding scope. | Ask for concrete visual and interaction findings from fresh reviewers. Reproduce and close each or record the limitation. |
| 11:44–12:44 | Release checks | Working links, existing progress, replays and smooth controls across layouts. | Check Bun suites, TypeScript, production bundle, muted browser runs and the deployed revision. Separate desktop evidence from real phone measurements. |

Time windows set priorities. Independent reviews and fixes can overlap.

## Reproducible scenes

- [Dean’s · 10 m bifins](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=AIDA&auto=1) · First run, then a repeat with a glide.
- [Angelita · free immersion](https://freediver.dev/#surface-2?code=FIM&target=10) · Catch, turn, return and jungle edge.
- [Dahab · monofin](https://freediver.dev/#ascent?site=1&code=CWT&target=90&hold=10) · Delayed turn, departure and light change.
- [La Jolla Shores](https://freediver.dev/#swim-31) · Sand, green water and wildlife scale.
- [No fins](https://freediver.dev/#technique/cnf) · Compare skill levels and slow playback.

Only the avatar holds its breath. All reserve, effort, breathing and recovery values are game systems.

## Evidence log

The initial portrait test at Dean’s earned a white card with 29% reserve. The Angelita attempt finished with 33%. Both avatars surfaced with the same breathing rhythm and nearly identical expressions. At the bottom in Angelita the display already called the motion a buoyant glide while the avatar was still rotating.

### First pass · 05:10 Pacific

| Area | What changed | Evidence |
| --- | --- | --- |
| Finish | A hard finish changes breathing, blink, cheek colour, jaw motion and posture. The diver looks toward the safety swimmer, who meets the ascent and acknowledges the signal. | [5,064 frames](qa/finish.ts) cover the approach, protocol, head separation, breathing and replay seeks. The first version put the two faces on top of one another during the ascent. A second pass changed the escort’s path. |
| Free immersion | The first draw waits for the line. Holding Pull through the tag and letting go midway through the pivot commits one draw. The diver rolls around the planted hand and stretches through the glide. | [First catch and tap tests](qa/pulls.ts) run at 30–120 Hz. The [35 m test](qa/stroke-review.ts) measured 1.6 mm of drift at the pivot. The biggest single change in upper-body motion in the Lighthouse test fell from 46.7 to 19.4 mm. |
| No fins | The hands stack during recovery. The forearms and knees open in sequence and the kick follows through. | The [stroke audit](qa/stroke-review.ts) measured a peak wrist bend of 21.9° in the sampled swimming phases. |
| Animals | Schools face their direction of travel, split around the swimmer and rejoin. The spotted ray has its own disc shape. Sharks and rays follow the bottom. | [417,600 movement samples](qa/wildlife-review.ts) cover forward headings, approach, rewind and patrols. Twelve WebGL previews passed shader checks. |
| Debrief | Results link to a specific moment and compare reserve spent with a matching white card. Replay returns to the same result. Recovery continues throughout. | [Comparison tests](qa/debrief.ts) include changes to starting reserve and gear. A muted browser run in Angelita recorded an 8.3 m glide after the tag, played the highlight twice and returned to FIM at 10 m. The actions remained reachable at 320, 390, 844 and 1,200 pixels. |

The independent play reviewer accepted the revised glide, protocol and debrief. The stroke and wildlife reviews identified remaining limits below. These are measurements of this game and subjective reviews of its animation.

### Second pass · Surface contact and entry

| Area | What changed | Evidence |
| --- | --- | --- |
| At the buoy | The chest turns toward the resting arm. The elbow hangs forward. Each cover now has its own contact point, including after a free swim. | [Grip test](qa/float.ts) measured at least 108 mm of forward reach and less than 18° of wrist bend at rest. [Cover tests](qa/field-study.ts) sample all three shop covers through the first half second of release. |
| Snorkel return | The shoulder lifts the hand around the tube. The elbow follows a continuous arc into the next stroke. | A reviewer reproduced a 65.6 mm hand intersection at La Jolla Shores. The [same swim](qa/snorkel.ts) now clears all four floats. The largest elbow movement in one frame at 60 Hz fell from 75 mm to 59 mm after the turn. |
| Entry and line | The wrist cable trails the departing hand and clears the sleeve. Sled and stone entries move away from the float before the roll. | [14,614 lanyard frames](qa/lanyard.ts) and a separate sweep of 420 launches across three sites, five events, four floats and seven start times. The [early turn test](qa/emergence.ts) caught a hip jump at 0.8 s and now checks the first permitted reversal too. |
| Finish | The wrist straightens as the mask leaves the nose. The hands have more skin detail. Water drains off the hood and neck over the first 3.6 seconds. | The [mask test](qa/float.ts) measured 23.8° peak bend during removal. The contact check tracks the index finger against the rim. [Finish tests](qa/finish.ts) include backward seeks. |
| Timing | The result and the splits use the same film timestamp down to tenths. | In a 10 m Angelita playthrough, the result displayed 21 seconds while the split total rounded to 22.0. [Regression tests](qa/debrief.ts) include rollover at a minute. |

The independent reviewer accepted the revised grip, release and snorkel return. From a camera just above the water the elbow can still be hidden by the surface. The latest footage of the sled entry also shows a delay before the hands take the bar.

### Third pass · A hand on the line

In a close view of an early turn, the fingers were closing beside the rope. The old test measured the wrong side of the palm. At a tagged FIM turn the depth gauge was already rising while the hips swung down.

| Area | What changed | Evidence |
| --- | --- | --- |
| Early reversal | The right thumb opposes the fingers. The hand follows the slope of the loaded line. A pull already in progress can carry into the catch. | [Early turn](qa/early-turn.ts) checks the animated skin, thumb and middle finger on CWT, CWTB, CNF and FIM. In 220 loaded samples the nearest skin lay 10.3–11.4 mm from the axis of the 10.5 mm radius rope. Peak grip drift was 0.57 mm. |
| FIM at the plate | The left hand anchors the turn. The other hand lifts the tag before the upward push builds. The orange tracer lies flat on the rope. | [Plate review](qa/plate.ts) across seven target depths found at least 18 mm of clearance above the disc. The largest gap between hip depth and the gauge fell from 89 cm to under 20 cm. [Pull tests](qa/pulls.ts) cover taps before, during and after the pivot at 30–120 Hz. |
| Hand speed | The first revision lifted the tag too abruptly. Delaying that lift let the shoulder lead. | In the [interruption test](qa/interrupt.ts) the largest hand step at 90 Hz fell from 75.6 to 54.2 mm. All 69 tests passed on the second run. [Close views](qa/browser/critique.ts) now include both grips and the moving line. |

The independent reviewer found no blocking regression. A separate 240 Hz check found the thumb and finger on opposite sides of the line in 600 of 600 loaded samples. Fingers can still brush through the rope briefly during approach or release. The elbow moves too quickly just after an early turn, especially around 0.9 seconds. In a muted [Angelita playthrough](https://freediver.dev/#setup?site=2&code=FIM&target=10&system=AIDA&auto=1), the 10 m dive ended in a white card at 22.9 seconds. The highlight played twice and returned to the buoy. In portrait view a safety fin can overlap the diver’s head in the frame.

### Fourth pass · No-fins corrections and sled contact

In [CNF at Angelita](https://freediver.dev/#setup?site=2&code=CNF&target=35&system=AIDA&auto=1), a tap from settled freefall previously sent both hands overhead. The feet only closed about 2.7 seconds later. A tap now gives a short kick with hands low. Holding Stroke continues into a full pull. The camera moves to the side at the tag and the gauge waits for the shoulders to turn before showing an ascent.

| Check | Evidence |
| --- | --- |
| Single tap, repeat tap, hold and interrupted kick | [CNF tests](qa/cnf.ts) at 30, 60, 90 and 120 Hz recorded the feet opening past 73 cm after 0.72–0.73 seconds. Seeking backwards through the same kicks kept joints within 27 mm of live playback. The glide after foot closure now counts even on a held input. |
| Plate and line | [Skin samples](qa/plate.ts) at seven targets measured at least 36 mm clearance above the disc and 29 mm between the rope and the body outside the hands. The first revision put the tag fingers through the disc. Lifting the tag before moving the hips corrected that. |
| [Dahab variable weight](https://freediver.dev/#setup?site=1&code=VWT&target=10&system=AIDA&auto=1), no limits and skandalopetra | Both hands now meet a waiting load. The bar previously escaped until almost 5 m. The [rig](src/sled.ts) uses one draw for the stacked weights or stone, plus one for the NLT bag. Its straps stay attached through inflation and deflation. The returning equipment parks below the buoy. |
| Release and equalization | An independent review found the hand sweeping through the ballast while reaching for the mask. Revised motion clears the load to the side. [Interrupted launches](qa/emergence.ts) at 90 Hz kept the largest wrist step below 50 mm and palm rotation below 5°. [Six 30 m runs](qa/stroke-quality.ts) sample the animated skin with and without a nose clip. |

Two independent reviews covered the motion and replay changes. Fine contact is approximate. Faster sampling found millimetres of fingertip overlap on the bar during pickup. The stone return still uses hands in place of the full team technique. See the [references and comparison scenes](qa/stroke-study.md).

Muted Chromium playthroughs of the production bundle earned white cards at 10 m in Angelita CNF (18.9 s, 22% reserve) and Dahab VWT (15 s, 47%). Both returned to the buoy. Results fit at 320, 390, 844 and 1200 pixels wide. The VWT result has a replay but no suggested highlight. The first test expected that button and timed out after the white card. The repeat checked the actual available controls. The game, guide and standalone builds passed their checks. All 69 Bun regression tests passed on the final build.

### First waterline crossing · 22 December

The first fully submerged frame at [Dean’s Blue Hole](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=AIDA&auto=1) linked 17 WebGL programs. Returning to the buoy and trying again repeated the stall. The old benchmark crossed the surface during warm-up and excluded long gaps.

| 10 m bifins, 390 × 800 | First wet frame before | First wet frame after | New programs on that frame |
| --- | ---: | ---: | ---: |
| First dive | 7,142 ms | 83 ms | 17 → 0 |
| Back to buoy, repeat dive | 7,158 ms | 125 ms | 17 → 0 |

These are frame intervals from two runs of each production bundle in isolated, muted Chromium using SwiftShader. They measure the software renderer on this test machine. A physical iPhone still needs a separate check.

The renderer now shares programs between the split view and the submerged camera. It draws tiny previews of the wet scene during setup, including the foam, first flag and shallow wildlife. Site-specific shaders skip unrelated coastlines. The game keeps its original antialiasing, simulation rate and resolution limits.

The [entry benchmark](qa/browser/render.ts) now records the first crossing before measuring repeat passes. At 334 × 564 with synchronized readback, Dean’s, Dahab, Angelita and La Jolla Shores all added zero programs in the first two seconds. Peak frame times ranged from 56 to 111 ms. An independent review checked the shader settings for all 71 sites. [Visibility checks](qa/visibility.ts) also cover restoration of the viewport and render target after an interrupted preview.

All 69 Bun tests passed. I reviewed 45 frames across those four sites and the competition pool, then rotated the Arch and La Jolla wildlife views through three viewport sizes with no WebGL errors. Loading now includes two small draws. Check site opening time as well as entry on mobile hardware. A film or photo swim that starts underwater can still pay for its first view above water on the way up.

### Light at the plate · 22 December

The [80 m replay](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA) shows a crown light following the head through the reach, tag and first upstroke. [Low light at 10 m](https://freediver.dev/#setup?site=0&code=CWTB&target=10&system=AIDA&auto=1&light=Low%20light) shows it without a deep career dive. The game selects the light from depth, dusk, night conditions and the cenote cloud profile. The beam lights nearby objects and suspended particles. The plate cuts off its core. Other objects use the ordinary depth buffer, so they can hide the shaft but do not cast individual shadows into it.

An independent review found a collision between the earlier forehead mount and the rising mask. The revised lamp sits on the crown. The elastic lifts clear of it. [The regression test](qa/head-torch.ts) checks four face kits at 120 Hz and samples CWT, CWTB, FIM and CNF at 15, 50, 70 and 90 m. Minimum sampled clearance was 3.5 mm for the mask assembly and 3.5 mm for the hands and arms. The centre of the beam hit the plate in 877 of 900 approach samples, between 2.5 and 0.4 m from target depth. Changing camera and seeking backward reproduced the light position and direction.

Muted Chromium completed a low-light 10 m dive, surface protocol, white card and return to the buoy. The [entry benchmark](qa/browser/render.ts) with `suite=entry&sync=1&duration=4&light=Low%20light` linked zero new programs on entry at Dean’s, Dahab, Angelita and La Jolla Shores. Peak first-entry intervals ranged from 58 to 89 ms on SwiftShader at 334 × 564. Hardware and mobile timing still need a device run.

### 07:57 Pacific · The lamp at Dean’s

The [Vertical Blue field report](https://us.molchanovs.com/blogs/latest/vertical-blue-2025-cmas-wrap-up) describes headlamps below 60 m, even with clear water. In the game the daylight option at Dean’s now appears above that target depth. Compare the [80 m setup](https://freediver.dev/#setup?site=0&code=CWTB&target=80&system=AIDA) with the [same dive without a torch](https://freediver.dev/#setup?site=0&code=CWTB&target=80&system=AIDA&torch=off). The crown mount is lower and the unpowered lens is dark. The beam rotates with the diver’s head.

Independent review found the beam missing the rope on every sampled CWTB freefall frame. The diver now inclines the head and brings both arms across with it. In the [moving line test](qa/head-torch.ts) at 80 m the beam core reached the rope within 3 m of the diver on all 734 full-power samples across CWT, CWTB, FIM and CNF before the plate approach. During the 15 m low-light bifin descent it reached the rope in 42 of 62 frames, with gaps during active movement. The plate caught the centre of the beam in 857 of 890 approach frames. Sampled clearance at the housing was at least 8.4 mm for arms and 3.4 mm for the mask assembly.

Muted Chromium verified the 60 to 65 m change, the unchecked link across reload, both versions of the 80 m daylight surface, a low-light CWTB white card and the 80 m replay. The short landscape replay bar still covers the plate at the turn on an 884 × 455 screen.

### 08:12 Pacific · The wildlife finder

Try [the reef manta](https://freediver.dev/#swim-8?subject=0) or [the whale shark](https://freediver.dev/#swim-8?subject=2). A shared link opens looking toward its subject, with space for the whale shark’s first pass. Zoom now changes focal length consistently in portrait and landscape. The finder measures the actual animated fins, wings and tail. At 8.6 m and 2.25× the landscape manta fits and earns three stars. In portrait the same composition cuts off a wing and earns none. The quiet-shot ring now sits beside the stars, clear of the animal. Fish passing the lens fade according to their apparent size.

Independent review caught an incorrect manual target and a reverse stroke that lifted the swimmer toward the surface. Both have regression coverage. A repeat review found no false rejections across 43,431 eligible frames. The [reef tests](qa/reef.ts) passed 72 regular and 36 maximum-zoom journal shots. The [school tests](qa/wildlife-review.ts) passed 417,600 movement samples. In muted Chromium the swimmer backed away at 3.2 m depth, saved a two-star manta photo for 220 credits, and the JPEG showed the whole manta without the interface. Controls stayed on screen down to 320 × 568 and 568 × 320. Routes remain authored, and a passing animal can still enter an otherwise clean shot.

All 70 Bun suites, the production build, parity check and standalone build passed. With the CPU suite running, the four synchronized entry benchmarks linked zero new GPU programs. Maximum first-crossing intervals were 80–128 ms on desktop SwiftShader. Those timings include GPU readback and concurrent load. Repeat in isolation during final checks.

Build follow-up. The game and field guide now refresh their stylesheet URLs automatically when the CSS changes. The parity check rejected the old manual versions and passed after rebuilding. Both generated JavaScript files and the tested gameplay CSS stayed byte-identical. Both standalone editions built successfully.

### 08:37 Pacific · Swimming to the forest and back

At [Angelita](https://freediver.dev/#surface-2?code=FIM&target=10), leave the buoy and swim straight ahead to Steve. Near the bank the palms now pass in front of a second layer of shrubs. The distant canopy moves more slowly and the same projection drives its reflection. The limestone grain follows a three-dimensional field through the undercuts. Fine pores fade out with distance. Each bank still takes one draw per pass. The largest of the four banks has 57,268 triangles at reduced detail and 119,868 at full detail.

In muted Chromium the old portrait view looking back from the rim showed the hood and a patch of green water. The camera now moves down toward the shoulder and keeps the buoy in view. [Excursion checks](qa/excursion.ts) cover 72 turns across four basins at 390 × 844 and 884 × 455. The largest camera step during those turns was 13.5 cm at 60 Hz. Independent review caught a cropped snout and a tail buried in the log. The tests now check contact on the actual meshes and frame the swimmer, eye and snout on 44 portrait approaches.

Muted [scene reviews](qa/browser/critique.ts) covered the approach at 0° and 50°, a first-person circuit of the rim and a turn back in both orientations. The stone streaks at 160° and 240° are gone. Some far leaves still look soft, and the camera can see a little of the log in the foreground when facing back toward the float. The near shore and the sleeping crocodile are original scenery.

All 70 Bun suites, the production build, parity check and standalone build passed. The live game and field guide matched the HTML, JavaScript and stylesheets from `c100023`. The [entry benchmark](qa/browser/render.ts) linked zero new programs on all four dives in both runs.

| Longest frame during first entry, 334 × 564 SwiftShader | During Bun tests | Isolated | Maximum JS, isolated |
| --- | ---: | ---: | ---: |
| Dean’s | 105 ms | 105 ms | 1.6 ms |
| Dahab | 229 ms | 209 ms | 1.5 ms |
| Angelita | 110 ms | 101 ms | 1.0 ms |
| La Jolla Shores | 69 ms | 65 ms | 3.0 ms |

The isolated run reproduced the long frame at Dahab 1.67 seconds into the dive. Time the reflection, refraction and underwater passes separately there. These desktop software-renderer measurements include a synchronous GPU readback. They cannot predict phone frame rates.

### 09:11 Pacific · Standing on the stone

The [Dahab team event](https://freediver.dev/#setup?site=1&code=SKA&target=30&system=CMAS) now follows the [standing return](https://www.herbertnitsch.com/world-records.html). The diver lets go of the edges, takes the rope at two heights and plants each foot separately. Knees flex on the haul. At the top the hands open and the diver sculls toward the float. The partner is still off camera. The tag and the underwater parking point are game conventions. A very short early turn can lead straight to the step off.

Independent review caught a seven-second wait that pulled the diver through the stone, and a shin crossing the cable on entry. The plate now supports the slab, the wrist lead hangs slack, and the legs clear the rope together. The reviewer repeated eight 60 Hz runs from 10 to 60 m. The first full test run also caught a 39.7° wrist bend and a test that assumed the tether supported every diver. After correction, peak tag-hand flexion was 32.7°. The lanyard suite checks both kinds of support, including replay seeks.

The [contact test](qa/stroke-quality.ts) sampled 537 planted poses on immediate, delayed and early returns. Largest sole gap or overlap was 1.94 mm, and hand distance from the cable surface stayed within 0.71 mm on the ride. Sampled leg clearance to the cable centre was at least 43 mm in those three runs. Muted portrait and landscape [frame studies](qa/stroke-study.md) covered the plate, reversal, standing return and release. These are sampled geometry checks. They cannot rule out brief contact between frames.

All 70 suites passed on the second full run. The production build, bundle parity check and 115-asset offline build passed. The 30 m CMAS link resolved to training at site 1.

### Entry profile at Dahab

The slow samples at 0.87 s and 1.73 s were already fully underwater. Only the main pass ran. A local diagnostic alternated the full scene with one omission at a time on 334 × 564 SwiftShader, while Bun tests ran. Each cell gives the median of five synchronous draws, including readback. No scenery was removed from the game.

| Demo time | Full | Crest hidden | Entire arch group hidden | Both swimmers hidden | Particles hidden |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.87 s | 88 ms | 72 ms | 58 ms | 56 ms | 87 ms |
| 1.73 s | 102 ms | 77 ms | 57 ms | 69 ms | 97 ms |

### 09:30 Pacific · Underwater entry and the view out of the Arch

The game and guide on Pages matched the HTML, scripts and styles from `a6dfd53`. The next entry study found a cost hidden in the main scene. The cliff shader carried the refracted sky calculation across the entire wall, although only the shallow edge needed it. [Reef lighting](src/reef-light.ts) now separates those faces at setup. A triangle or boulder that overlaps the blend keeps the full sky. The submerged wall keeps the same stone, moving light, shadows and fog. Dean’s has a separate sand bank that fades at both ends and keeps both transitions.

On the Dahab reef, 7,397 of 84,000 triangles keep the sky at full detail and 2,285 of 27,920 at reduced detail. This adds a draw for the rim and one where there are shallow boulders. The [geometry tests](qa/visibility.ts) compare face order, positions, normals and boulder transforms. An independent CPU review compared visible boulders across 1,568 camera positions and 56 site and quality combinations. They matched, including 350 views with only the shallow group in frame.

| Scene and demo time | Original median | Split median |
| --- | ---: | ---: |
| Dahab · 0.87 s | 79 ms | 69 ms |
| Dahab · 1.73 s | 88 ms | 73 ms |
| Dahab · 7 s | 85 ms | 66 ms |
| Angelita · 0.87 s | 70 ms | 66 ms |
| Angelita · 6.6 s | 63 ms | 55 ms |
| Angelita · 10.9 s, looking back | 41 ms | 33 ms |

These paired tests alternated meshes in one renderer, with five timed samples per case, at 334 × 564 on SwiftShader. With the geometry held constant, the largest Angelita pixel difference was one channel level in 255. At Dahab up to 15 channel values per frame differed by more than three levels. A separate visual review found a vertical shadow behind the diver at 19 s in [Arch mode](qa/critique.html?site=1&code=CWT&target=60&mode=Arch). A distant bend in the outside wall occluded the exit. Easing that bend opened the view in both orientations. The [Arch tests](qa/arch.ts) now check the outer extent and the water blend.

| Isolated [entry test](qa/browser/render.ts) | First peak before → after | Repeat p95 before → after | Max JS after |
| --- | ---: | ---: | ---: |
| Dean’s | 143.8 → 91.4 ms | 83.5 → 83.3 ms | 3.0 ms |
| Dahab | 100.6 → 114.0 ms | 84.0 → 74.3 ms | 5.9 ms |
| Angelita | 98.7 → 116.5 ms | 75.1 → 67.6 ms | 0.9 ms |
| Shores | 88.9 → 60.8 ms | 50.3 → 50.4 ms | 0.9 ms |

No new shader programs linked during any of the four entries. Repeat frame times improved at the two changed sites, but both first crossings had higher single peaks on this run. These timings include a synchronous readback on a software renderer. Cold entry still needs hardware profiling.

Muted portrait and landscape reviews covered both sides of the Arch exit, the entry at Angelita, its cloud layer and the landward wall in Dahab. All 70 Bun suites, type checking, the production build, bundle parity and the 115-asset offline build passed.

### 10:18 Pacific · Releasing the line and meeting the escort

The hand now opens at the end of the loaded turn. The elbow leads the reach away from the ribs while the wrist follows its own arc. At 12 m in CWT the old elbow reached 11.36 m/s. A 240 Hz sweep across 44 reversals in four disciplines peaked at 4.40 m/s. [The regression test](qa/early-turn.ts) also checks the loaded hand, with 0.57 mm of slip in 220 samples. An independent review found clearance between sleeve and chest in the 24 closest cases. A late bifin reversal can still produce a fast fingertip sweep. Small areas of skin can briefly meet the inside of the line during release.

The safety diver turns to watch the swimmer rise, leaves room for the open arms in FIM and CNF, then surfaces alongside. The camera follows both swimmers on narrow screens. The supporting wrist now comes around the tube. Two regressions caught during this pass were the outstretched fingers clipping the float in Angelita and the open FIM palm appearing to grip the rope in the glide. Both checks pass after adjusting the final reach and delaying the FIM camera move.

| Scene | Evidence |
| --- | --- |
| [Entry behind the float](qa/entry.ts) | 2,184 samples across seven angles, three zooms and both orientations. The lens cleared the sampled escort by at least 25.8 cm and the tube by 57.5 cm. At 180° the sightline cleared the escort by 63 cm during the pike. |
| [Eight returns at 10 and 30 m](qa/finish.ts) | The smallest projected distance from an escort blade sample to the swimmer’s head centre was 81 px at 390 × 679. The escort faced the swimmer in all 1,223 sampled frames between 7.2 and 0.93 m. |
| [Muted side-by-side checks](qa/stroke-study.md) | Reviewed the release, reverse entry and final ascent in portrait and landscape. At oblique angles the escort can briefly pass in front of the swimmer during immersion. The raised hand crosses part of the escort’s face near the buoy. |

An independent check on the final 30 m Dahab animations found 12.0 cm between the sampled bodies in CNF and 13.4 cm in FIM at 24 Hz. All 70 Bun suites, type checks, the production build, bundle parity and the 115-asset offline check passed. The previous Arch release `a1b432c` matched the live game and guide pages, stylesheets and bundles byte for byte.

The isolated 334 × 564 entry check linked zero new shader programs at Dean’s, Dahab, Angelita and La Jolla Shores. First crossings peaked at 92.6, 112.4, 116.4 and 57.1 ms respectively. Repeat p95 was 83.3, 66.8, 66.7 and 50.0 ms. SwiftShader and synchronous readback dominate those times. JavaScript peaked at 4.6 ms.

### 10:29 Pacific · Free immersion by hand

The old animation applied nearly the same displacement to both spans for every catch. The hand now draws the line according to lift, forward speed, body sway and how far the shoulder has travelled past the grip. Tension travels farther along the loaded span, which switches at the turn. The line straightens as the fingers let go. The model is an animation approximation that can be reconstructed from old dive logs.

* In [controlled catches](qa/dive-line.ts) the grip moved 124 mm at the slow shallow start, 70 mm on a fast assisted descent and 128 mm on the deep return. The same test checks which span carries the load and that seeking restores the bend. [Grip checks](qa/pulls.ts) cover alternating taps and held pulls.
* FIM used to trigger a synthesized splash every half-cycle. The [water mix](src/sound.ts) now changes gently with the loaded hand. The glide returns to the ambient mix. A silent 48 kHz offline render measured alternating stereo levels, zero discrete splashes and zero output with effects disabled. Listening quality is still unverified.
* Independent review caught an inverted sway term on ascent and an early-turn sound in replay. After both fixes, all 17 sampled early turns from 3.35 to 32 m were free of false pull sounds in live play and replay. Muted portrait and landscape checks covered a 35 m dive at Angelita and the first catch off the plate at Dean’s.

All 70 Bun suites, type checking, the production build, bundle parity and the 115-asset offline check passed. A muted 390 × 800 run followed the [10 m Angelita link](https://freediver.dev/#surface-2?code=FIM&target=10) from preparation into the first two pulls. The prior release `6baa95f` matched the game and guide HTML, CSS and scripts on GitHub Pages.

### 10:37 Pacific · Reviewing the turn in landscape

The 80 m Dean’s replay previously hid the tag behind a full-width control bar at 884 × 455. The controls now sit at lower left, or lower right in broadcast to leave room for the scoreboard. The position slider is shorter in this layout. Portrait, technique comparison and taller displays keep the existing timeline.

* Inspected the actual CWT and FIM turn, pivot and return to the surface in muted Chromium. In the default 884 × 455 view the panel ends at x = 340 px and the plate starts near x = 462 px.
* Independent review flagged the longer pool label at 568 × 320. At quarter speed, “Midpoint” pushed the controls 6 px beyond the broadcast panel. Pool replays now have a low horizontal timeline, with no overflow and the fins visible in both views.
* Run `bun qa/replay-layout.ts` after building with Playwright available. It passed five landscape sizes from 568 × 320 to 1024 × 648 and a 390 × 709 portrait screen. It checks the central view, clipping and tap targets, including the widest speed label, the turn, the surface and the pool midpoint.
* All 70 Bun suites, TypeScript checks, production build, bundle parity and the 115-asset offline check passed. The FIM release `56cc1e5` matched the game and guide HTML, styles and scripts on GitHub Pages.

### 10:57 Pacific · Replaying the difference between two dives

A training white card can now show both recordings at the same five metres of descent or ascent, or at the turn. Each button shows the time and reserve spent in that section. A comparison uses the same site, discipline, target, rules, assistance, water temperature and performance-related equipment. Opening a recording and closing it returns to the same result or [logbook](https://freediver.dev/#logbook) entry. A change in the simulated cost does not establish why it happened.

* The [debrief tests](qa/debrief.ts) cover different starting reserves, a slip back while descending, skipped samples, a costlier ascent, a delayed turn, a missing film and changes in gear. The first run missed a metre between the final descent frame and the tag. Both phase boundaries now count when interpolating the crossings.
* Independent review compared 12 pairs across the four depth disciplines. It also found a descent cue that could open on an ascent glide. The cue now stays on the correct leg, a credit bonus no longer rules out a match and the depth label clears on seeking outside the section.
* In a muted Chromium logbook with three test recordings, the two 35 m Angelita FIM ascents covered 14 → 9 m in 8.1 and 9.9 seconds and used 1.8 and 2.3 reserve points. Checked both jumps, seeking, returning and an early turn at 7.2 m on 390 × 709, 884 × 455 and 320 × 580 screens. The six-size layout test passed.
* Sampled those two full films forwards and backwards at 15 Hz. The tracked hand, line position and water mix matched across all 2,730 frames. Both hands changed the mix and neither triggered a fin splash. This checks control signals without playing sound. Live alternating catches in [the grip test](qa/pulls.ts) showed 1.86 mm maximum slip and 1.39 mm replay drift.
* All 70 Bun suites, TypeScript checks, production build, bundle parity and the 115-asset offline check passed. The previous release `99524fe` matched both site indexes, styles and scripts on GitHub Pages.

### 11:14 Pacific · The Dahab reef at the end of a dive

The paired replay release `e6d5d6c` matches the published game and field guide, including both stylesheets and scripts. The new [Crest view](qa/critique.html?site=1&code=FIM&target=30&mode=Crest) in the development build freezes the final approach 1.1 seconds before surfacing and rotates around the diver in 45° steps. The review tool now has a graphics selector.

* Reproduced the flat ledge in [the visual review](qa/browser/critique.ts) using Escort, site 1, FIM, 30 m, frame 8. It also shows up in Rise, 1.05 seconds before surfacing. Hiding the arch group removed the ledge and left the landward bank intact. Isolating the saddle, arch limestone and refracting rim exposed the hard edge of the rim where both surfaces meet.
* Expanding the refracting band alone would have put 14.5% of triangles on the expensive path. Sampling an extra background in the submerged material added 2–3 ms in a trial. The final [reef](src/arch.ts) keeps the dense rows on the two steep sides and spaces them out on the shelf. The top 3.5 m blend into the refracted sky along an irregular boundary. The number of triangles using that shader fell from 7,397 to 6,209 of 76,832 in Balanced and from 2,285 to 2,016 of 26,128 in Low.
* Independent review found a dark rectangular cut in the channel floor. Ray tests showed folded triangles facing opposite directions within a few centimetres of the saddle. The wall now rolls underneath the crest. The [regression](qa/arch.ts) casts through the join and checks that it stays covered. Sampled minimum clearances were 38 cm in Balanced and 39 cm in Low. The second review found the slit and projecting slab gone. A peripheral transition on the left at 135° still looks angular.
* Compared the waterline, shallow orbit, upward view and the deep arch exit in isolated muted Chromium. At 800 × 450 in daylight and 390 × 679 in Low at dusk, the 0° and 360° captures were byte-identical. Also checked the camera light at night. All 70 Bun suites, TypeScript, production build, bundle parity and the 115-asset offline check passed.

Two paired runs at 334 × 564 in SwiftShader alternated the previous and new reefs in a shared renderer. Each number is a median in ms from eight samples with GPU readback. The waterline held steady. The view at seven seconds still costs 3–4 ms more, despite fewer triangles. Check that angle again in the final performance pass.

| Scene | Run 1, previous → new | Run 2, previous → new |
| --- | ---: | ---: |
| Entry at 0.87 s | 69.1 → 68.7 | 67.6 → 68.2 |
| Just below at 1.73 s | 73.2 → 71.2 | 74.8 → 71.6 |
| Descent at 7 s | 65.0 → 69.0 | 66.2 → 69.2 |
| Final approach | 61.8 → 62.9 | 62.0 → 62.3 |
| View into the saddle | 78.8 → 75.1 | 79.4 → 75.9 |

### 11:31 Pacific · The last reach onto the buoy

The previous reef release `ad25a50` matched the published game and guide. For this pass, the clearest comparison is the [Angelita FIM finish](https://freediver.dev/#surface-2?code=FIM&target=35) with Dahab at 30 m. Inspect the last 1.5 seconds before the protocol.

* The supporting elbow now drops as the fingers travel around the tube. The other elbow relaxes into a scull. On the final approach, the hand, rope and water sound share the [same release](src/immersion.ts). Holding Pull previously made a fist even when the hand could no longer reach the line. The simulated pull sound is a change in the surrounding water noise. No audio played during testing.
* The first independent review found the escort behind the wrist and the fingers off the left edge on a phone. The escort now waits a little farther out before closing in. Portrait framing widens by 5° through the landing and follows the face again for the signals. At contact on a 390 × 679 viewport the outer fingertip moved from 80 px outside to about 21 px inside. The second review confirmed both changes. A momentary overlap remains when the escort rises behind the float.
* The [finish checks](qa/finish.ts) now measure the projected forearm against the safety diver and keep the supporting fingers in frame at contact. Checked 5,064 AIDA and CMAS frames and 1,223 paired ascent frames. A 90 Hz sweep over seven disciplines, four covers and seven site/depth combinations found no palm penetration. The highest finger direction in the 0.90–1.23 m interval was 0.73 on the vertical axis, down from a nearly upright 0.97 in the original FIM scene.
* Repeated 192 live simulation finishes with a coast, continued effort or a late restart. The first run exposed 4.3 mm of clipping in an active 35 m CNF ascent and a wrist bend over 69° in FIM. The revised path cleared every cover and the largest bend inside 1.4 m was 36.1°. [Rise](qa/rise.ts) now checks powered finishes in addition to the glide demonstrations. Rechecked the final frames in isolated muted Chromium in both orientations.

* TypeScript, the production build, bundle comparison, all 70 Bun suites and the offline package with 115 assets passed on game build `5216ef1d0d5efa94`.

### 11:47 Pacific · Following the hood out of the water

The previous finish release `88d0826` matched the published game and guide. At Dahab, the [returning diver's](https://freediver.dev/#surface-1?code=FIM&target=30) hood still hit a flat ceiling when the crown was 14 cm above still water and the lens was 9 cm below it. The effect lasted several frames.

* The [camera](src/scene.ts) now follows the rising hood against the wave at the lens. The submerged ceiling moves with the swell at the float. The camera hands back to the ordinary orbit for the protocol. Pools and first person keep their own paths.
* In 768 measured returns at 90 Hz, 524 previously put a hood vertex more than 2 mm through the ceiling in a fully submerged frame. The revised count was zero. All 768 crossed the surface once, with 57–69 mm of hood above the local swell on the first air frame. This covered four disciplines, six sites, four wave phases, four camera configurations and two screen shapes. The largest angular change stayed at 2.55° per 90 Hz frame. Peak vertical camera speed rose from 4.35 to 5.21 m/s in the stress test. Check the feel of the portrait chase view on a phone.
* An independent reviewer noticed a stripe of opaque reflection between the head and legs at La Jolla Shores. The [film on the lens](src/horizon.ts) now transmits some of the nearby silhouette using the existing colour sample. This adds no render pass or texture lookup. The reviewer confirmed continuity in La Jolla, Angelita and Dahab. A thin ripple remains at the lower edge. Reviewed entry and return frames in isolated muted Chromium, in portrait and landscape.
* Added checks for the [skinned hood and lens timing](qa/emergence.ts), [seeking to a new wave and restoring the ceiling](qa/visibility.ts). The 28 camera approaches and 5,064 finish frames passed. All 70 Bun suites, TypeScript, production build and bundle comparison passed for `a1b3f171b93157a2`, with 115 assets in the offline package.

### 12:03 Pacific · The last free immersion pull

The previous waterline release `54f9af5` matched the published game and guide. In [Angelita at 15 m](https://freediver.dev/#surface-2?code=FIM&target=15), holding Pull could still drive the avatar and add a water sound after the hand had left the rope. Independent review measured 71 cm of daylight between the grip and cable with more than half the pull force remaining.

* [The swimmer](src/scene.ts) now stays under the final catch longer. The [simulation](src/engine.ts), cable deflection and underwater sound unload together as the hand opens. The Pull control disappears until the protocol, and the prompt distinguishes lift from momentum. A glide still spends time and reserve. Losing momentum under negative lift after release brings the safety team in. A stalled swimmer still on the rope retains the existing grace period.
* [Final grip checks](qa/pulls.ts) measured 185 loaded frames across nine targets, with the grip centre within 4.4 mm of the moving line. Independent review also caught a rushed recovery when the trailing hand came forward. It now goes directly toward the float. In the two flagged cases, the reviewer's peak fingertip speeds fell from 7.81 to 4.68 m/s and from 7.90 to 5.01 m/s. All 96 combinations of finish inputs, venues, depths and covers cleared the float. The other arm still moves quickly past the mask on the 25 m return.
* In the first 972 matched simulations, the original engine charged extra work on 864 of the 924 returns that reached the release. After the change, 924 reference and 972 small-lung returns reached release. Holding and letting go then gave identical outcomes and no added stroke cost. The most negative setups led to 16 and 75 interventions respectively after release. These are game stress cases, including out-of-menu depth and equipment combinations. [Permanent coverage](qa/rise.ts) compares every velocity sample, remaining energy and glide credit for taps, held input and release at 30, 60 and 120 Hz, including early turns and depletion.
* Reviewed held finishes in both orientations in isolated muted Chromium. Checks for the pull sound use the simulated gain and timing. No audio played.
* A live-input 10 m Angelita dive on the local build showed the release prompt and hid Pull at 2.3 m. It earned a white card in 20.5 s with 35% reserve. The 844 × 390 result and glide replay controls fit, and returning to the buoy showed 55% reserve with the rest clock running. The software renderer is useful for layout checks only. All 70 Bun suites, TypeScript, bundle comparison and the 115-asset offline check passed for game build `fd35ce68a1b7c264`.

### 12:17 Pacific · Where the headlands meet the water

The previous free immersion release `409dc30` matched the published game and guide. On the left of [Lighthouse Bay](https://freediver.dev/#surface-9?code=FIM&target=10), the photographed sea climbed uphill across a flat horizon. At [the Blue Hole](https://freediver.dev/#surface-1?code=FIM&target=30), the hills on the far shore faded out before reaching the tip of the cape.

* Matched three [shore profiles](src/horizon.ts) to the source image and aligned the far coast to the water. In the 390 × 679 Lighthouse view looking −75°, the middle 80% of waterline samples occupied rows 394–410 before and 411–414 after. At +92°, the near cape now overlaps the far shore. The shore is an artistic reconstruction.
* Independent review caught a slit in a blue hillside on the first revision. The sky cutout now preserves the darker ridge. The reviewer confirmed the repair in both directions at Lighthouse and at Sharm El Sheikh. At [La Jolla Shores](https://freediver.dev/#swim-31), the [low cloud layer](src/pacific.ts) now varies with elevation. Checked the open sea and the Cove in muted Chromium. No new textures, draws or noise samples.
* Added daylight checks to [Joins](qa/browser/critique.ts) at −75° and +92°. Both failed against the previous shader. The new build passed five portrait and landscape sweeps across Low, Balanced and High. The checks look for the two specific gaps. Review other angles and lighting by eye.
* All 70 Bun suites, type checking, production build, bundle comparison and the 115-asset offline check passed for game build `b5ce97617a1da20b`.

### 12:42 Pacific · The Dahab opening and the turn

Matched the previous release `f4ecbcc` to all six live game and guide files. In the [Blue Hole](https://freediver.dev/#surface-1?code=CWT&target=70), the exit used to point about 82° away from the middle of the beach. The [wall, rim and opening](src/reef-light.ts) now use a common bearing, with the opening opposite the shore. This is an artistic reconstruction. The [geometry check](qa/visibility.ts) casts rays into the actual Low and Balanced meshes to distinguish the wall at 30 m from the opening at 68 m.

* The triangular stripe on the left was a change of light at the junction of the two walls. Matched their shallow cutoff, attenuation and fog. No additional texture samples or draws. The normal mesh sends 2,424 cliff triangles through the detailed rim shader, down from 3,629. This is a geometry count, not a device timing.
* Independent review flagged an apparent plate collision. The monofin was clear, but the inside bifin really did enter the plate during the departure from 65 m. The hips now travel farther out as the knees unfold. In a 120 Hz sweep of 14 depths per fin type, the closest sampled blade vertices stayed 118 mm clear with bifins and 158 mm with a monofin. Five more depths per type with a seven-second delay stayed at least 110 mm clear over nine seconds. These samples cannot rule out every possible contact.
* Added [plate clearance checks](qa/emergence.ts) for the deep turns. Checked the new orbit, beach, hand on the buoy and the three ascent silhouettes in muted 390 × 679 and 800 × 450 Chromium. The second review confirmed a visible gap under both blades and a clearer FIM silhouette. Part of the float lettering remains out of frame in portrait.
* Type checking, production build, bundle comparison, offline check and 70 Bun suites passed for `b93c8ae5d8b0e259`, including 6,318 unobstructed camera samples.

### 12:58 Pacific · Following the ascent on Diveye

The previous release `60820c3` matched all six deployed game and guide files. In the [80 m Dean’s return](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA) the broadcast camera looked straight down the swimmer’s return lane. The line disappeared behind the head, trunk and blade. The [pilot](src/broadcast.ts) now films outdoor CWT and CWTB from across the line, tightens the shot over the plate and opens the frame towards the arriving safety diver. The escort and both cameras use the same meeting depth after an early turn.

* Independent review caught a foreshortened turn, the bottom edge of the wall behind the 68 m plate, and a late cut at the surface. The revised turn shows the hands, knees and blade. The [landward wall](src/scene.ts) extends below the camera’s field of view with the same number of triangles. A [ray check](qa/visibility.ts) covers the wall at 68, 74 and 88 m. Its first run exposed a shared direction vector in the test. It now keeps the shore and offshore directions separate.
* An initial test of the new camera path found boulders between the lens and its target in 20 site and quality combinations. Capped the approach to one-sided cliffs and checked 64,860 camera positions across multiple depths in Low and Balanced. No further intersections along the sampled sightlines. Reviewed West Bay and Sharm El Sheikh in muted landscape and portrait Chromium.
* The submerged view stayed on screen with the mask above the waves for 183–233 ms in seven returns. Cutting on the hood’s actual height removed that interval in all seven 120 Hz tests. The reviewer confirmed that the new cut catches the hood emerging without losing the swimmer. The rope still briefly crosses the escort as the swimmers close on the float. The pivot can project a blade across the rope for a few frames.
* [Broadcast checks](qa/broadcast.ts) covered 101,054 frames. With both types of fins at Dean’s, outside the turn and final reach, the line and centre of the athlete’s head or hips stayed at least 7.4% of frame height apart horizontally. Between 18 and 3 m the two swimmers’ hips stayed at least 19% apart. Type checking, build, bundle comparison, 115-asset offline check and 70 Bun suites passed on game build `8f33d6accf7af517`.

### 13:16 Pacific · Reading speed and effort through the mask

The last release `647bf3f` matched all six deployed game and guide files. On the [80 m descent at Dean’s](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA), the hands fall away and the view used to look almost stationary. In first person, the existing particle budget now includes nearby suspended grains. Their apparent motion follows the lens through the water. The [rope](src/ocean.ts) has a woven pattern and a tracer that repeats at a fixed distance at every target depth.

* Under heavy work or low reserve the edges of the first-person view gradually darken. This is game feedback only. The [replay](src/film.ts) reads recorded effort, including when seeking backwards. Tested the 80 m and 115 m examples in muted mobile Chromium. At 9 m on the return the demos had 39% and 13% reserve respectively. The buoy, line, controls and reserve remained visible. The new edge effect dropped to zero on Diveye, at the surface, and with motion off. The [checks](qa/vitals.ts) include old logbook entries.
* The 20 m flag at Angelita used to sweep across the mask during FIM. The [marker](src/tags.ts) now turns about the binding on the side away from the swimmer. Checked seven disciplines across four test dives each at 90 Hz. The sampled minimum lens clearance increased from 1 to 71 mm in FIM, 11 to 163 mm in CNF and under 1 to 80 mm with the stone. This is a camera check. Fingers can still brush the edge of the flag.
* Independent review requested softer grains and more texture on the rope, then confirmed the depth flag passed below the lens and the dimming left the line and buoy visible. The [camera suite](qa/eyes.ts) covered 98,734 frames. Type checking, production build, bundle comparison, 115-asset offline check and 70 Bun suites passed for `e6859df124c4a14f`.

### 13:28 Pacific · Smoother free immersion recovery

Verified all six deployed files for `f115067`. The last FIM stroke depends on which arm reaches the buoy and when the player stops pulling. In [Angelita at 25 m](https://freediver.dev/#surface-2?code=FIM&target=25), one setup coasted through 2.7 m while another brought an open hand toward the line just as the diver moved away. At [Dahab at 10 m](https://freediver.dev/#surface-1?code=FIM&target=10) the recovering fingers travelled at 6.75 m/s while the other hand gripped the rope.

* The [elbow](src/articulation.ts) now starts to fold as the trailing hand leaves the hip. The fingers extend through the glide and ease away from the last grip as the shoulder travels towards the buoy. Pull thrust, the length of the glide and the line load are unchanged.
* In a 90 Hz sweep across two sites and nine depths with Pull held on the way up, the peak speed of the recovering fingers in the last 3.2 m fell from 6.75 to 5.17 m/s. The [regression](qa/pulls.ts) now checks both hands from 4.6 m, with different descent patterns. In 346 samples under load, grip centres stayed within 6.2 mm of the bent line. The underwater flow cue followed the pull and dropped to zero on release. The audio checks use signal values only.
* An independent reviewer preferred the revised reach on the small screen and found the 25 m catch and release easy to follow. In the 10 m view, the forearm can still cross the goggles and the open hand overlaps the escort’s hood briefly. Type checking, production build, bundle comparison, the 115-asset offline check and 70 Bun suites passed for `edd516af30ebb6a1`.

### 14:11 Pacific · Seeing the jungle edge through the mask

Verified the six deployed game and guide files for `bce69db`. At [Angelita](https://freediver.dev/#surface-2?code=FIM&target=10), the shore used to disappear into turquoise water as soon as a swimmer put their face down. A distant fade hid the rock even at arm’s length. In the four open cenotes the [bank](src/bank.ts) now continues underwater. Follow a root from the tree across the surface to the limestone or turn around and watch it recede.

* The [snorkel view](src/window-optics.ts) shares the cliff texture and approximates the reflected shelf at grazing angles. There is no second underwater scene render. The roots and shelf are modelled scenery. The reflection uses a cylinder and cannot reproduce individual branches.
* The first independent check found a straight teal cut across the roots. Review of the rippled reflection confirmed the shelf remained visible and flagged a marbled effect. Reduced distortion, curved the fine roots and subdued the bright band below the overhang at El Pit. Rechecked in muted portrait and landscape Chromium, including Low detail. The bank stays within 57,268 triangles on Low and 123,480 on Balanced.
* [Surface checks](qa/excursion.ts) include 96 sightlines into the submerged lip, four snorkel-to-dive transitions, 144 approaches and 72 turns back towards the buoy. The first suite run found a missing shader settings object on the orbit test’s material. After fixing initialization, all 6,318 orbit samples were unobstructed.

### 14:11 Pacific · Free immersion replay and recovery

The recovering palm now turns slightly edge-on and the fingers relax on the way into the glide. In [the 10 m Dahab return](https://freediver.dev/#surface-1?code=FIM&target=10), independent review had measured 8.8 cm between the live fingertips and their replay at 2.62 m. The [recorder](src/film.ts) now retains finer stroke timing, samples the last pull more often and distinguishes the effort on the rope from the motion continuing through the shoulders. This takes additional space in new FIM replays. Older entries still use the single recorded value.

* Checked the hands, rope and water sound on held and released strokes. Across 17,372 samples at 30, 60 and 90 Hz with nine targets at two sites, maximum fingertip drift was 23 mm, and 95% of samples stayed within 8 mm. The maximum difference in the water mix was below 0.013. These are signal checks only. All browser tests were muted.
* [Permanent checks](qa/pulls.ts) include 1,270 backward seeks in saved replays and a switch to legacy frames. The 346 loaded grips near the surface stayed within 6.2 mm of the line centre. The second reviewer found the transfer smoother in the 10 m Dahab and 40 m Angelita views. At one angle the free palm still looks flat and the forearm can briefly pass in front of the escort.
* Production build `56848cdef8231a47` passed type checking, bundle comparison, 70 Bun suites and the offline check for 115 assets. A simulated CWT repeat 15 seconds after a 40 m dive started with 28% reserve. After 90 m the same test gave 5%. These are game values only.

### 14:19 Pacific · Final graphics checks

The [entry benchmark](qa/browser/render.ts) now follows the chase lens until it clears the surface and measures a fixed frame afterwards. In muted 334 × 564 Balanced Chromium with SwiftShader and synchronous readback, both cameras crossed the waterline at all four sites without linking a new graphics program. Peak script time on the first crossing was 4.0 ms. The tracking camera was run twice because of uneven pacing at Dean’s.

| Venue | Tracking p95, two runs | Chase p95 | At seven seconds, tracking medians | At seven seconds, chase median |
| --- | ---: | ---: | ---: | ---: |
| Dean’s | 141.7 / 82.5 ms | 91.6 ms | 72.9 / 62.3 ms | 60.0 ms |
| Dahab | 75.1 / 75.4 ms | 83.4 ms | 66.8 / 67.9 ms | 57.2 ms |
| Angelita | 66.7 / 66.8 ms | 66.7 ms | 53.6 / 55.6 ms | 53.1 ms |
| La Jolla Shores | 50.0 / 50.8 ms | 50.0 ms | 34.0 / 34.4 ms | 37.0 ms |

P95 measures frame intervals through the repeated crossing. Each seven-second value is the median of eight renders of the same frame. Readback deliberately blocks until rendering finishes. These tests can catch shader compilation and sudden changes in cost. They cannot predict phone frame rates.

### 14:24 Pacific · Replay controls and repeat attempts

GitHub Pages served the same game and guide HTML, scripts and styles as `37de315`. A local muted [10 m FIM attempt at Angelita](https://freediver.dev/#setup?site=2&code=FIM&target=10&system=AIDA&auto=1&light=Daylight) released the line, accepted the protocol and awarded a white card in 20.5 s with 35% reserve. After opening the glide replay in landscape and returning to the buoy, the HUD reported 54% and flagged the low starting reserve. [Replay controls](qa/replay-layout.ts) passed at six screen sizes in both orbit and broadcast, including the quarter-speed label, bottom turn, surface and pool midpoint.

The [lanyard regression](qa/lanyard.ts) starts an elite game avatar at the 90 m Dahab plate. Across 15 monofins, 44 pairs of bifins, three flex settings and four simulation rates, all 708 delayed restarts left the stop. The diver reached 1 m above the tag in 2.37–3.07 seconds after resuming with a monofin and 2.77–3.63 seconds with bifins. With no restart, the game called the safety team in all 708 trials. This test isolates the rig and propulsion. It skips the descent and its reserve cost.

The final run passed all 70 suites in 140 seconds with the blade checks and the legacy replay case enabled. Type checking, a clean production rebuild, bundle comparison and the 115-asset offline check passed. The additional tests leave the deployed game and guide bundles unchanged.

### 17:16 Pacific · Forward torch and first person

The [torch](https://freediver.dev/screenshots/hood-torch.jpg) sits lengthwise on the hood. Its lens and beam now turn together with the face. The old check expected the light to travel along the swimmer’s spine. The [new check](qa/head-torch.ts) measures the beam against the face and the barrel, checks the moving line to either side of eye level and follows the light onto the plate at pickup. The beam intersected the disc on all 344 sampled pickup frames across CWT, CWTB, FIM and CNF.

Open [the buoy](https://freediver.dev/#surface-0?code=CWT&target=10&view=first) or [the 80 m turn](https://freediver.dev/#ascent?site=0&code=CWT&target=80&system=AIDA&view=first) in first person. A drag now pans the view from the eyes underwater. Let go to face forward again during play, or pause a replay to hold the angle. The [muted browser check](qa/replay-layout.ts) caught an overlap with the pulse display on short phones. All ten buoy layouts and six replay layouts passed after moving the control.

### Follow-up checks

* Measure both camera paths on a physical iPhone, particularly the first crossing at Dean’s. Compare cold and warm runs.
* Listen to the FIM water mix separately when sound is welcome. Consider softening the raised fingers at the end of the recovery and review overlap with the escort in tight portrait views.
* Inspect the far left edge of the Dahab saddle and the El Pit overhang from more azimuths. Compare the near-bank reflection with underwater footage.
