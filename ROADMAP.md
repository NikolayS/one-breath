# One Breath · Make each dive feel different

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

- [Dean’s · 10 m bifins](https://nikolays.github.io/one-breath/#setup?site=0&code=CWTB&target=10&system=AIDA&auto=1) · First run, then a repeat with a glide.
- [Angelita · free immersion](https://nikolays.github.io/one-breath/#surface-2?code=FIM&target=10) · Catch, turn, return and jungle edge.
- [Dahab · monofin](https://nikolays.github.io/one-breath/#ascent?site=1&code=CWT&target=90&hold=10) · Delayed turn, departure and light change.
- [La Jolla Shores](https://nikolays.github.io/one-breath/#swim-31) · Sand, green water and wildlife scale.
- [No fins](https://nikolays.github.io/one-breath/#technique/cnf) · Compare skill levels and slow playback.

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

The independent reviewer found no blocking regression. A separate 240 Hz check found the thumb and finger on opposite sides of the line in 600 of 600 loaded samples. Fingers can still brush through the rope briefly during approach or release. The elbow moves too quickly just after an early turn, especially around 0.9 seconds. In a muted [Angelita playthrough](https://nikolays.github.io/one-breath/#setup?site=2&code=FIM&target=10&system=AIDA&auto=1), the 10 m dive ended in a white card at 22.9 seconds. The highlight played twice and returned to the buoy. In portrait view a safety fin can overlap the diver’s head in the frame.

### Next checks

1. Compare the timing of a short CNF correction and a full stroke. Check the first few metres of the NLT and VWT launches with the bar and hands visible together.
2. Revisit the early-release elbow path from 0.80 to 1.05 seconds. Check fingertip clearance before and after contact, plus the escort’s silhouette during the last 7 m in portrait.
3. Follow schools into the shallows, inspect the scale and response of larger animals in the photo finder, and check the path from the buoy to the jungle. Animals still use authored routes with procedural variation.
4. Inspect the seams, sky and apparent distances in the landscape shots listed above. Only the cut edge of the underwater shelf at Dean’s has had a first pass here.
5. Revisit the transition to freefall and the way effort reads in first person and broadcast. Review actual frames with the instruments hidden. Compare clear and depleted returns.
6. Recheck repeated dives, performance and release parity. The current browser tests are muted desktop Chromium with simulated viewports. Physical iPhone performance and listening quality remain unverified.
