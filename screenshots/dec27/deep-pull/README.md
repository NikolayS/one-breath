# “Pull now” in a deep training dive

[Try FIM at 40 m](https://freediver.dev/#surface-0?code=FIM&target=40) · [Measured positions](boxes.csv) · [Issue 34](https://github.com/NikolayS/one-breath/issues/34)

At the first glide the old interface computed “Pull now” but hid the words while Mouthfill occupied the usual place of the glide meter. Compare [before](before.png) and [after](390.png) at 390 × 760.

The cue now appears below the equalization gauge in portrait and under the pulse on wider layouts. On short landscape phones, Mouthfill ends before the left edge of Pull.

[320 × 568](320.png) · [390 × 760](390.png) · [568 × 320](568.png) · [740 × 360](740.png) · [1440 × 900](1440.png)

Each view starts its own 1× session with a simulated experienced diver at Dean’s Blue Hole. At the first cue the test stops the frame clock to capture the layout. In the five Chromium layouts no cue or action button overlapped another control, instrument group, prompt or depth axis. Browser tests also check that the meter is visible on Chromium and WebKit with Mouthfill on screen. These are emulated layouts.
