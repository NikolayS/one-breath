# Free immersion after a long glide

[Watch three views at 1×](glide.mp4) · [Try a 15 m FIM dive](https://freediver.dev/#surface-1?code=FIM&target=15)

Left shows the old catch. Right shows [the revised one](https://github.com/NikolayS/one-breath/commit/bdfa8c1df3c7d2b0f60b525eeed4f694db3e3e5c). The palm comes up to meet the rope and then stays on the same piece of line as the shoulder moves. The close-up shows why the old grip looked late.

![Two views of the same reach near the surface](glide.jpg)

The first two shots follow the same 15 m return in a wide shot and close-up. The last one is a 20 m return. The dives use an advanced test profile and a 2.9 s interval between presses. Each shot has 96 frames at 60 fps, sampled from the 120 Hz simulation.

## Contact

The line has a 10.5 mm radius. We count a deep intersection when skin reaches inside 8 mm from the actual bent centreline. The regression allows small compressions. The other failure was a fingertip crossing the line just before the plate. Aligning the grip with the line over the 8 cm span around the hand fixes that case.

| Rate | Hand samples on 12 dives | Deep intersections before → after | Minimum distance from the centre |
| --- | ---: | ---: | ---: |
| 60 Hz | 75,896 | [2](before-60.csv) → [0](after-60.csv) | 2.62 → 9.38 mm |
| 120 Hz | 151,826 | [28](before-120.csv) → [0](after-120.csv) | 1.50 → 9.15 mm |

The sample counts both hands separately, starting at 2.1 s on descent and ending at 1.9 m on ascent. We project skin vertices onto the depth of the bent line when the grip is within 27 cm. In the CSV, `n` counts hand samples, `hits` counts samples with a deep intersection, and `min` gives distance in mm. `peak`, `spin` and `accel` give maximum wrist speed, angular speed and acceleration in m/s, degrees/s and m/s². Time columns use dive seconds. A quick palm rotation as the swimmer leaves the plate still merits a separate look.

## Timing and replay

[1,680 matched attempts](attempts.csv) varied simulation rate, profile, target, cadence and face gear. All 6,770,934 steps matched for time, depth, speed, cycle, drive, reserve and turn time. We sought backwards to 16,630 catch times, rounded to the nearest millisecond, and recovered every revised grip within 0.51 mm. A hand can still take a closer hold when the diver has lost forward motion.

Run `bun qa/pulls.ts` in the [game source](https://github.com/NikolayS/one-breath/tree/72e499f532df02d6504f9b9e00fb06eef222ae99). The focused checks also cover a paused pull, the position of a loaded palm, the fingers at the stopper and reverse replay seeks.
