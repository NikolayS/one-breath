# Dean’s Blue Hole · 10 m CWT · 27 December

[Issue #15](https://github.com/NikolayS/one-breath/issues/15) · [All 40 visits](summary.csv) · [Slow turn intervals](slow.csv) · [Button events](turn.csv) · [Command-row paints](paints.csv)

**The paired gaps at 9.3 and 9.4 m recurred on a438565.** In 16 untraced R12 and R13 dives, all 9,204 turn intervals stayed under 11 ms. The longest gap between actual callback starts was 12.4 ms. Keep the [existing immediate highlight](https://github.com/NikolayS/one-breath/commit/ade656d99bc27404aa7174a0cc8172d0bbacb30f). This follow-up changes the timing checks only.

## First test block

Every untraced group had an 8.3 ms median and 10.3 ms p99. A percentile alone missed the pauses.

| Build | First / side dives | Intervals | Longest animation interval | Above 16.8 ms |
|---|---:|---:|---:|---:|
| 30215fd | 1 / 1 | 1,150 | 10.4 ms | 0 |
| a438565 | 2 / 0 | 1,107 | 83.3 ms | 6 |
| ade656d | 2 / 0 | 1,151 | 10.4 ms | 0 |
| R12 cc23f25 | 4 / 4 | 4,603 | 10.4 ms | 0 |
| R13 b7a4725 | 4 / 4 | 4,601 | 10.4 ms | 0 |

The first gap started 40–42 ms after **Tag & turn** appeared. Both a438565 visits had a third pause (58.0 and 64.7 ms) ending 750–758 ms after input. The paired ade656d visits used identical game JavaScript in opposite test order.

![First-person pre-tag pauses and separate control paint traces](timeline.svg)

The [four historical gaps](historical.csv) align to the first 9.2 m frame. The [original logs](https://github.com/NikolayS/one-breath/blob/234f0e2da31f13ce4948833d2c5625c00dfcc85a/screenshots/dec26/timing/frames.csv) lack cue timing. On all 40 new dives, that frame showed the cue.

## Highlight and timing

When a diver can queue the tag inside the final 0.85 m, the label and alert class change. The old 160 ms fade animated text, background, four borders and shadow. On ade656d only the press transform can animate.

[Paint traces](diagnostics.csv) in runs 15–20 recorded 21 and 20 command-row paints around the old cue, versus one each on ade656d and R13. All six dives stayed smooth. Seven reverse transitions started about 560 ms after input on a438565. The same row filter caught no paints there.

Runs 29–40 changed only the stylesheet response on a438565. The first old-style visit repeated all three gaps (66.7, 58.4 and 58.5 ms). Both ade656d CSS controls and the reversed old-style repeat stayed smooth. The next eight visits repeated both orders with event listeners. All peaked at 10.4 ms. WebGL observations in the last four found no new draw state, program, shader compilation or texture upload between −1,400 and +400 ms.

Among the plain first-person controls with identical game JavaScript, **three of four visits with a438565 CSS stalled, versus zero of four with ade656d CSS**. No instrumented visit captured a stall alongside a transition. The paint reduction is clear. The cause of the pauses remains unconfirmed.

## R13 over 30 seconds

Both cameras ran twice from the countdown through surfacing. The first pair had callback gaps of 18.5 and 17.2 ms just after the helper returned its rows at +4.55 s. Animation intervals were 14.9 and 16.4 ms. The gaps there disappeared when data transfer waited until 30 s. One deferred side visit had an isolated 68.3 ms animation gap at 0 m, 0.49–0.56 s into the countdown (run27).

## Repeat locally

Headless Chromium 147, ANGLE Metal on Apple M5, 390 × 844 touch layout, DPR 2, Low 335 × 725 buffer. Physical phones remain untested. Each fresh silent session used stock equipment, guidance and assist. At 1×, hold Kick after the count and press Turn at 9.9 m or the plate prompt.

```sh
bun qa/frame-windows.ts
bun qa/tag-frames.ts --intervals
bun qa/tag-frames.ts --intervals --side
bun qa/tag-frames.ts --intervals --cold
bun qa/tag-frames.ts --intervals --paint
```

[Turn intervals](frames.csv.gz) keep both endpoints within −1,400 to +3,400 ms of the Turn frame. [30 s watches](first-30s.csv.gz) start at ready-screen input. Either animation or callback gaps above 16.8 ms are flagged. Paints use a browser mark at the first 9.2 m sample, counting matching command-row events from −40 to +220 ms around that mark. One-minute system load ranged from 2.03 to 4.65. Shader variants exercise fresh game programs without guaranteeing cold browser caches.
