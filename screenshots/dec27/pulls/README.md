# Did the second tap count?

[Read the timings](feedback.csv) · [Issue 33](https://github.com/NikolayS/one-breath/issues/33)

In a 10 m FIM training dive with a fresh profile, tap Pull at 2.5 m. Tap again early in that stroke. The old feedback promised the next pull even if the stroke was going to take longer than the tap could wait. Now the tap stays pending until the game accepts it or the time runs out.

| Interval setting | Chromium before | Chromium after | WebKit after |
| --- | --- | --- | --- |
| 425 ms | [Next pull queued](chromium-before-425.png) | [Too early](chromium-after-425.png) | [Too early](webkit-after-425.png) |
| 900 ms | [Next pull queued](chromium-before-900.png) | [Next pull queued](chromium-after-900.png) | [Next pull queued](webkit-after-900.png) |

The CSV distinguishes the requested delay from actual time between touch events. It also records how long each message was shown. These times vary with the motion of the arm and the device. In a second test at the start of the dive, all 36 combinations of tap timing and frame rate matched the number of completed pulls. Early taps still give no extra propulsion. Prompt duration for a glide is a separate question in #40.
