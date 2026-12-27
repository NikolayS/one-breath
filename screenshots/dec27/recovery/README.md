# CNF recovery at the dive line · #39

Local comparison of bf5ca29 and aadea21. The right wrist folds in during the wide recovery before both hands reach forward. The change is confined to the no-fins stroke. Turn, scoring, line, camera, depth, stroke timing and other disciplines are unchanged.

## Review

Start with [the comparison](contact.jpg) and [two short moving excerpts](motion.mp4). The crops use the same pixels and camera on both sides. The labels give elapsed time and distance from the closest right-hand vertex to the line axis. The silent clip has 62 frames at 30 fps and shows 2.000–2.800 s then 18.300–19.500 s at normal speed. Full [before](before-18.800.jpg) and [after](after-18.800.jpg) gameplay frames and a [portrait check](portrait.jpg) retain the HUD.

At 18.800 s on ascent, 35 right-hand vertices were within 8 mm of the line axis. The closest one moved from 0.20 mm to 113.42 mm. At 2.367 s on entry the hand was barely clear at 12.36 mm and now measures 129.90 mm. Adjacent frames confirm an actual contact on entry.

## Reproduction

Run `bun qa/cnf-rope.ts` for the regression. For the touch replay, choose Dean’s Blue Hole, Training CNF, 10 m, stock profile, assisted, 1×. Keep Stroke held from launch, tap Turn with a second contact just past 0.22 s at the plate. The local browser used 90 Hz simulation with the original ocean clock offsets pinned after warmup and the turn. At 2.367 s the scene reads 5.4706 s and at 18.800 s it reads 21.915 s. Sound was blocked. No personal save or external footage was used.

A contact counts one sample with any skinned hand vertex inside 10.5 mm of the moving line centre at the same depth. In [touch results](touch.json), gaps are in millimetres and `inside` is the stricter count of vertices within 8 mm. Checks cover descent and ascent from 1.90 s onward at depths up to 4.6 m, stopping at 1.86 m on return.

| Touch replay | Matched samples per run | Right contacts before → after | Closest approach before → after |
| --- | ---: | ---: | ---: |
| Hold, High and Low, 1280×720 and 390×760 | 458 each | 13 → 0 | 0.19 → 93.66 mm |
| 0.1 s taps every 1.3 s, High, 1280×720 | 471 | 5 → 0 | 7.35 → 126.57 mm |

Each held replay had two contacts on entry and eleven on ascent. Left-hand contacts stayed at zero. Timing, depth, speed, phase, stroke cycle, drive and scene time matched across every pair.

## Wider checks and limits

[Offline sweeps](sweeps.json) sampled 63,325 poses per hand per build over 72 scripted cases. The right hand went from 656 contact samples to zero, with a minimum of 46.99 mm after the change. Neither build had a left-hand contact in those windows.

- Eight entry and return cases used six ocean offsets each. Stock 10 m dives covered 60, 90 and 120 Hz with assist on and off. Elite dives at 20 m and 40 m used 90 Hz.
- Forty-eight stock and elite cases covered 30, 60, 90 and 120 Hz with a hold and taps every 1.3, 1.9, 2.35, 2.9 and 3.5 s. Sixteen more checked eight other sites at 90 Hz with and without assist. These include midwater, excluding the final 1.5 m around the plate.

These samples cannot rule out every contact. Camera projection can still put the hand behind the line. This check excludes deliberate plate contact, a separate possible thumb brush against the hood in deeper elite dives, and the existing portrait HUD overlap.
