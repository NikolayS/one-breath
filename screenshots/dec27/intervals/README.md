# Waterline, tag and control updates

Desktop Chromium 147 using ANGLE Metal on an Apple M5. All samples used 1× game speed and silent temporary profiles. Viewport sizes describe the desktop tests.

## Where was the delay?

[High, 1280 × 720](entry-high.csv). One complete entry per site in 4064037 with the browser shader cache allowed. The largest gap in the crossing was 10.4 ms at each site. No visit timed out. System load ranged from 3.0 to 3.78 on ten cores, within the limit of five. In an earlier busy run on older builds, all six maxima clustered around 1.9 m. Three follow-up visits to Es Vedrà completed without retries, two on a busy machine. The earlier delay and timeout remain unexplained.

[Low, 390 × 844, 335 × 725 drawing buffer](tag.csv). Twelve 10 m dives at Dean’s Blue Hole, six per camera, on 4064037. Half forced fresh game shaders. The samples cover 1.4 s before each tag through 3.4 s afterward. No 16.8 ms overruns. This was a diagnostic run with script and long-frame observation. Other local tests ran concurrently. The older pair of stalls at 9.3 and 9.4 m did not recur. A single computer cannot establish general device performance.

## What changed?

[Matched dives with a DOM observer](controls.csv). On each one, from the ready screen through the first seconds of ascent, 22 changes to hidden, disabled or aria-pressed needed to be made. In addition, the old build set those attributes to their existing values more than 13,000 times per dive. In f0c2a47 the extra writes were gone in all three views. A separate stepped 390 px first-person early turn failed the new test on 4064037 with 14,383 writes. The new limit is fewer than 40. The two earlier pauses could not be linked to those writes.

## Repeat on a local build

Use Bun and Playwright Chromium. Run the commands separately, using the same hardware and browser for comparisons. [The interval test](https://github.com/NikolayS/one-breath/blob/21272c9a21b4ece853d319361023156c6bef5aed/qa/tag-frames.ts) reads the HUD on each animation frame during a live dive. This method reports browser timing. It does not include the separate GPU readback used for the cost columns above.

```sh
bun run build
bun qa/tag-frames.ts --entry --high --site=24 --side
bun qa/tag-frames.ts --entry --high --site=40 --side
bun qa/tag-frames.ts --entry --high --site=71 --side
bun qa/tag-frames.ts --entry --cold
bun qa/tag-frames.ts --entry --side
bun qa/turn-hud.ts first 390
bun qa/frame-windows.ts
```

Each interval contributes to every window it overlaps. The 500 ms crossing is part of entry. The automated fixture puts a 90 ms interval across the waterline and another across the boundary between descent and turn to make sure neither disappears.
