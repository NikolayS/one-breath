# Dean’s Blue Hole · 10 m turn

[Intervals](frames.csv) · [Summary](summary.csv) · [First-person dive](https://freediver.dev/#surface-0?code=CWT&target=10&view=first) · [Issue #15](https://github.com/NikolayS/one-breath/issues/15)

Two first-person runs had a pair of unusually long frames before the plate. Both pairs were at 9.3 and 9.4 m. Seven other first-person runs and three side-camera runs had no interval above 10.4 ms in the window. These observations cover two builds. They do not identify a cause.

## Reproduce

1. Serve the built game locally. Use an isolated profile with Low quality, assisted equalization, default kit and sound off. Select CWT, 10 m at Dean’s.
2. Start the dive and hold Kick through the turn. Record the HUD depth and phase at every animation callback, starting before 5 m. Press Turn when displayed depth reaches 9.9 m or the plate prompt appears. Keep swimming for at least four seconds.
3. Keep samples between 1.4 s before the input and 3.4 s after it. Subtract adjacent animation timestamps within this window. Each frame row uses the time, displayed depth and phase at the end of the interval. Percentiles use the value at the rounded zero-based index p × (count − 1) in ascending order.
4. Preserve the first run, repeat in a fresh browser, and compare the outside camera. Check for intervals over 16.8 ms. Repeat on real phones before drawing conclusions about mobile performance.

## Conditions

Desktop Apple M5, headless Chromium 147 with Metal, 390 × 844 viewport, 335 × 725 game canvas. A normal-speed game clock drove all samples. Builds 30215fd and a438565 used the same test. Runs labelled gl also instrumented WebGL and long tasks. The trace run additionally recorded draw state and long animation frames. None of the traced runs had the long pair. Camera order for paired runs was first person then side. Desktop simulations use the phone layout and do not measure iOS or Android hardware.
