# A fair first pull

[Play at Dean’s Blue Hole](https://freediver.dev/#surface-0?code=FIM&target=10) · [Touch events](responses.csv) · [Simulated descents](simulation.csv) · [Issue 40](https://github.com/NikolayS/one-breath/issues/40)

Tap Pull, wait for **Pull now**, then tap again. At 1× the old first cue could disappear before the player could respond. While the diver is still moving, an on-time tap now saves at least 10% of the effort for that stroke. Holding the button earns no timing reward.

| Earlier build · tap at 307 ms | Revised build · tap at 309 ms |
| --- | --- |
| ![The first response gets usual effort](first-before.png) | ![The first response gets a timed pull](first-after.png) |

These two matched frames come from separate 390 × 760 Chromium runs. Read the effort line under Equalization. [The third tap](third-after.png) can earn more when the natural glide is stronger.

## Checks

- **Browser touch input.** Eight earlier dives in desktop Chromium and WebKit missed the first reward. With the change, all 24 responses to the first three calls in eight dives earned it. Delays from the first visible label to the pointer event were 297–326 ms. Both engines used the four selectable speeds. Entry starts at 1× and accelerates gradually. The right-hand comparison above is an additional run at 1×.
- **Fixed physics clock.** Five sites, four display rates, four game speeds and three offsets between drawing a frame and updating the simulation give 240 descents per response time. With a 300 ms delay every dive reached the plate and all 960 responses earned credit. With a 600 ms delay, none did. An early turn, pressure stop or loss of forward motion still ends the opportunity.
- **Reserve.** In the 120 m experienced simulation the cue rhythm left 8.6% reserve, within the existing 5–9% test range. These numbers describe the game only.

The gameplay change is [a0bfee3](https://github.com/NikolayS/one-breath/commit/a0bfee3a605e18d2b4b3acb87d712335b87fa28a), measured against [6b51401](https://github.com/NikolayS/one-breath/commit/6b5140193b1c3205d70ef43d91a775ce6d970c3d). The smaller repeatable test is in `qa/pull-timing.ts`.
