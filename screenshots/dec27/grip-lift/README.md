# At the last metre in free immersion

[Dean’s · 10 m](https://freediver.dev/#surface-0?code=FIM&target=10) · [Shores · 10 m](https://freediver.dev/#surface-31?code=FIM&target=10) · [Technical notes](DETAIL.md) · [Issue 46](https://github.com/NikolayS/one-breath/issues/46)

## The last pull

Watch the palm beside the red stopper. In the top row the swimmer could accelerate with both hands off the rope. In the second row the next hand plants and carries the load. The swimmer can also coast if there is enough momentum. [Times and distances for the columns](pose-key.tsv) compare [the earlier version](https://github.com/NikolayS/one-breath/commit/ce2efda078c00e9d51272a863584fb3402608534) and [c5c0f4f](https://github.com/NikolayS/one-breath/commit/c5c0f4ffc895c595e241d23091abf16b1dcbb107). The poses come from the game rig, viewed from the side for diagnosis.

**Holding Pull**

![Seven points on a held approach, before and after](held.png)

**Tapping between glides**

![Seven points on a staggered approach, before and after](staggered.png)

**Letting go 1 m before the tag, then pulling again**

![Seven points on an interrupted approach, before and after](interrupted.png)

## At 9.2 m

The old prompt could be read as a cue to stop pulling. With +10.3 N showing on this approach, the player can be carried back up. These 390 × 760 touch views have the first lesson turned off. The revised prompt was checked with the second thumb taking the tag while the first stayed on Pull.

| Before | Chromium | WebKit |
| --- | --- | --- |
| ![Wait for the tag prompt](cue-before.png) | ![Hold through the last few centimetres](cue-chromium.png) | ![Hold through the last few centimetres](cue-webkit.png) |

In a [simulation of two responses](pull-screen.tsv), releasing 300 ms after the cue and resuming when it clears caused a small reversal in 21 of 71 dives. Holding through the prompt removed those 21 reversals. At the Shores the tag came 2.42 s sooner, with 3.63 more points left on return. The response is scripted. Individual players may react differently.

## What else changed

| Game check | Outcome |
| --- | --- |
| [630 held dives](held-gear.tsv) and [840 more](new-water.tsv) | Same card in 1,470 of 1,470 comparisons. 1,324 white cards and 146 prior failures. An earlier attempt lost 44 whites in the first group. |
| [71 lines, three input patterns](all-starter.tsv) | 213 white cards. |
| [39 delayed starts](hold-delay.tsv) and [288 variations in pull timing](off-grid.tsv) | Every dive returned white. |
| [372 interruptions](sensitivity.tsv) | Every dive returned white. 50 needed over two extra seconds to reach the plate. A released grip no longer provides extra acceleration. |

The [closer geometry checks](DETAIL.md) focus on the 62 hardest recoveries from the early attempt. A wider study is tracking rapid rotation of the unloaded wrist in [#52](https://github.com/NikolayS/one-breath/issues/52) and small overlaps on other suit and weight combinations in [#53](https://github.com/NikolayS/one-breath/issues/53). The measurements here describe the game only. Physical phone testing is separate in [#14](https://github.com/NikolayS/one-breath/issues/14).
