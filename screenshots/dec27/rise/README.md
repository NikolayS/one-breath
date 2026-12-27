# Keeping the ascent in view on a phone

The side camera now makes room for a full stroke between the gauges and the coaching prompt. On short screens it eases back for the tag and follows the last reach for the line into the surface view. An orbit or pinch already in use keeps its framing.

[Compare four dives at 1×](portrait-ascent-1x.mp4) · [See the mask and pulling hand](portrait-ascent.jpg)

The silent 46-second comparison aligns each pair at the tag. It shows CNF, FIM, CWTB and CWT in that order. The left side is 6b51401 and the right side is 4eafd0d.

## What changed

In the original 390 × 760 CNF case, the mask centre sat behind a gauge panel in 96 of 104 ascent samples, including 24 behind text. On 320 × 568 FIM, at least one palm sat behind a panel in 123 of 126 samples. Both counts fell to zero.

Across all 20 dives, from 1.35 seconds after the tag to 2 m depth, 2,020 samples gave these counts.

| What crossed a readout | Before | After |
| --- | ---: | ---: |
| Mask centre behind either gauge panel | 1,364 | 0 |
| Either palm centre behind either panel | 1,406 | 0 |
| Mask centre behind text | 278 | 0 |
| Either palm centre behind text | 337 | 0 |

All 400 earlier turn samples and 455 later finish samples also kept those centres clear of the panels and labels in the new view. The three touch targets stayed in place.

## Reproduce

Run `bun qa/turn-hud.ts ascent` with Playwright and Chromium. The check uses fresh training profiles at Dean’s Blue Hole, a 10 m target, Low graphics, 1× speed and assisted equalization. It holds the movement button and taps Tag & turn at the plate. It steps the game at 60 Hz and checks every fourth frame against the rendered layout, including the glide row, ruler and coaching text. The five CSS viewports are 320 × 568, 360 × 640, 375 × 667, 390 × 760 and 430 × 932. The comparison video uses every second frame.

Three additional dives ran on the normal browser clock with interface transitions enabled. FIM at 320 × 568, CNF at 390 × 760 and CWT at 430 × 932 kept the mask and palm centres clear in all 681 samples. The movement button stayed held.

These are projected centres in a headless browser. The check does not cover every fingertip or real phone hardware. The shortest phones show a smaller swimmer. Fin tips can still cross the coaching prompt, and the surface close-up gives priority to the face over the feet.
