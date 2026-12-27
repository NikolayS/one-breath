# Portrait ascents with the water labels visible

Watch the hands at Angelita when the extra rows appear on the depth panel.

| Default side camera on Low | Still | Silent 1× comparison |
| --- | --- | --- |
| Monofin, 390 × 760 | [27.5 m](angelita-27-cwt.jpg) | [40 m turn to 23 m](angelita-40-cwt.mp4) |
| Free immersion, 320 × 568 | [32.4 m](angelita-32-fim.jpg) | [40 m turn to 23 m](angelita-40-fim.mp4) |

Each pair shows 3ab63d2 on the left and b2fa512 on the right. In the monofin clip, watch the fingertips reappear from the murk at 10–11 seconds. In free immersion, look for the grip on the line at 10 seconds. Each pair uses matching touch inputs and 30 frames per simulated second. Paired depths differ by less than 2 cm.

The camera holds space for the water label and any temperature band crossed on the dive. It keeps that framing when the label disappears. The controls stay put. In a narrow shaft the extra room makes the swimmer smaller. Compare [Zapote at 32.3 m](zapote-32-cwt.jpg) and [the blade near the right edge at 24.1 m](zapote-24-cwt.jpg).

## What changed on screen

| Run | Samples with mask or either palm centre under a panel before | After |
| --- | ---: | ---: |
| Angelita 40 m, monofin, 390 × 760 | 305 of 917 | 0 |
| Angelita 40 m, bifins, 390 × 760 | 927 of 1,029 | 0 |
| Angelita 40 m, free immersion, 320 × 568 | 780 of 1,259 | 0 |
| Angelita 40 m, no fins, 320 × 568 | 186 of 1,157 | 0 |
| El Pit 30 m, monofin, 390 × 760 | 35 of 635 | 0 |
| Zapote 35 m, bifins, 390 × 760 | 164 of 898 | 0 |
| Kin Ha 25 m, free immersion, 375 × 600 | 10 of 757 | 0 |
| Dean’s 10 m, free immersion, 375 × 600 | 7 of 268 | 0 |

This paired check stepped gameplay at 60 Hz and sampled at 30 Hz from the turn to 2 m. Across 23 runs at eight sites, the panel backing covered a mask or palm centre in 5,247 of 20,501 samples before the change and none after. This counts the entire translucent rectangle. None of those overlaps reached the text itself.

The separate phone regression passed all 24 runs, including 3,970 ascent samples and 548 through the finish. The scene test projected the actual blades in 5,926 frames, with at least 4.2% of the width clear at the sides. At Zapote the bottom margin above the buttons was at least 6.7 pixels until the last 5 m, when the camera moves in for the finish.

A separate 15 Hz check at Angelita found the palm centre over one unlabelled, one-pixel depth tick for a single sample at 0.28 m on a 10 m free immersion dive at 320 × 568. The text and controls stayed clear.

These checks used synthetic training profiles and isolated Chromium on a desktop Mac. They measure the player’s mask and palm centres. Fingertips, escorts and the closing waterline shot can still overlap the interface. Physical phones remain untested.
