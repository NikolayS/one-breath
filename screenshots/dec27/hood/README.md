# No-fins recovery past the hood · #42

Local comparison of aadea21 and 59a0865. In a narrow, practiced stroke the right palm stacks closest to the face. The old thumb first cut through the mask or goggles and then disappeared into the hood. The right wrist now travels up to 22 mm out and 22 mm forward during the existing recovery slide. The offset eases to zero before the palms finish stacking. The stroke clock, left arm, controls, camera and scoring are unchanged.

## What to look for

[Close-ups](thumb.jpg) show the tip of the right thumb at the light seam over the temple. [Gameplay crops](game.jpg) use the same camera and pixel scale before and after. The clipping is subtle in the default view. It is easiest to see in the game’s photo view, including these full [before](before-35.289.jpg) and [after](after-35.289.jpg) frames. The [silent motion comparison](recovery.mp4) plays all 99 matched steps at one-third speed, 30 fps, without interpolation. All pictures are local game renders from a muted browser using a synthetic profile.

| Training event | Elapsed | Reading | Hood crossings | Mask or goggles crossings | After, closest hood / gear |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dean’s Blue Hole · CNF 20 m · High | 35.289 s | 3.933 m depth | 6 → 0 | 3 → 0 | 17.25 / 14.20 mm |
| Dean’s Blue Hole · CNF 40 m · Low | 75.089 s | 3.756 m depth | 4 → 0 | 2 → 0 | 26.40 / 23.96 mm |
| Competition Pool · DNF 100 m · High | 3.000 s | 3.178 m distance | 6 → 0 | 2 → 0 | 17.70 / 25.67 mm |

Each row covers 33 consecutive steps at 90 Hz, centered on the time shown. A crossing means a skinned thumb edge intersects a triangle of the hood or face gear at that step. Some steps have both. Gap labels measure thumb vertices to the nearest triangle in millimetres. The close-up search stops at 35 mm. The left thumb had no crossings.

## Reproduction

Run `bun qa/no-fins-hood.ts` for the skinned regression. The original fails on CNF at 3.144 s. Fixing only CNF still fails DNF at 2.967 s. The new test checks a 4 mm margin to the hood on both thumbs at 212 selected steps across three real stroke simulations.

For the browser comparison use 1280×720, Training, fresh equipment, the corresponding elite profile, assistance on, 1× and a 90 Hz clock. Hold Stroke from launch. On CNF, tap Turn with a second finger at the first step past 0.22 s on the plate. On the 40 m dive tap Mouthfill at the first cue, 12.489 s. The matched scene clock runs 3.1039 s ahead of the event at these samples. Event time, phase, cycle, travel, speed, drive, scene time and projected head position matched across pairs.

For photo inspection use orbit distance 0.57 and the 3× lens in Look mode. Angles are radians. On CNF the orbit yaw and pitch are −2.7925 and 0.46, with Look yaw and pitch −0.0446 and 0.4592 at 20 m, or −0.0442 and 0.3458 at 40 m. The middle 20 m detail uses a second orbit yaw of −2.4435. On DNF the orbit is −2.53 and 0.38 with Look −0.3437 and 0.0576.

## Wider checks and limits

[Results](checks.json) include the matched windows and 30 wider cases. The sweeps use 60, 90 and 120 Hz, a hold or 0.1 s taps every 2.4 s, stock CNF 10 m and DNF 25 m, and elite CNF 20 and 40 m and DNF 100 m. They sample cycle fractions 0.49–0.702 after 1.7 s, every second step at 120 Hz and every step otherwise. Each build contributed 22,268 samples per thumb. The wider search caps gaps at 15 mm.

- Right-thumb samples under 4 mm dropped from 2,391 to 2 at the hood and 1,104 to zero at the face gear. The left stayed at zero for both.
- The two remaining near passes were identical before and after, with power off near 98.8 m in the DNF 100 m tap run. A follow-up checked all 43 steps at 120 Hz around 110.015 s. No thumb edge crossed the hood. The nearest sample was 2.53 mm.
- The separate CNF line sweeps retained zero hand contacts over 63,325 poses per hand. Focused checks passed for hands, both no-fins tests, stroke quality, pool motion and view, wall steps, CNF, plate, lanyard, CNF rope and rope clearance, plus TypeScript.

The sweep counts measure proximity. Only the narrow windows use explicit edge intersections. No finite set of samples guarantees clearance for every profile, piece of gear or input timing.
