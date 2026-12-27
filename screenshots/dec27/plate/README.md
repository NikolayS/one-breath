# Turn at the displayed depth

[Play a 10 m dive](https://freediver.dev/#surface-0?code=FIM&target=10) · [Touch events and turn labels](turns.csv) · [Issue 35](https://github.com/NikolayS/one-breath/issues/35)

One touch holds the swim control from the start. A second touch turns the diver as soon as the gauge first shows 10.0 m. In the earlier version the gauge could round up before contact. The new display waits for the plate before it shows the target. The physics, judging and the option to turn early stay the same.

| Chromium at 1× | First 10.0 m | Result |
| --- | --- | --- |
| FIM, 320 × 568 | [Before](FIM-chromium-before-now.png) · [After](FIM-chromium-after-now.png) | [Before](FIM-chromium-before-card.png) · [After](FIM-chromium-after-card.png) |
| CNF, 390 × 760 | [Before](CNF-chromium-before-now.png) · [After](CNF-chromium-after-now.png) | [Before](CNF-chromium-before-card.png) · [After](CNF-chromium-after-card.png) |
| WebKit FIM | [Plate](FIM-webkit-after-now.png) | [Card](FIM-webkit-after-card.png) |
| WebKit CNF | [Plate](CNF-webkit-after-now.png) | [Card](CNF-webkit-after-card.png) |

These are separate runs with touch emulation, auto equalization and fresh in-game profiles. The first 10.0 m reading arrived with “Turn early” in the original two cases. Both turned early. After the change, “Tag & turn” was ready at the first 10.0 m reading in all six checks. Each received a white card at 10 m. The simulation test also checks 96 combinations of four disciplines, three depths, four frame rates and both contact and deliberate early turns.
