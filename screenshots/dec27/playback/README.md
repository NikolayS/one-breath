# One Breath #14 · Sound after app switches and refresh

Compared local build `2c5343a` with `e29f21d` on 26 December 2026. Playwright used isolated, synthetic profiles in headless Chromium 147.0.7727.15 and WebKit 27.2. Web Audio ran entirely in simulations or OfflineAudioContext. No physical device, speaker, headphone, lock screen or telephone call was tested.

## A buoy link opened in another tab

The tab became visible during loading, before the scene installed its own listeners. Initially the browser refused audio. At 320 × 740, the original app never requested output and remained silent even after a tap. The new version registers its listeners on opening, waits for visibility and presents a tappable **Resume sound** button when blocked. One tap opens one output. Both builds made zero device requests while hidden.

| WebKit before | Waiting for a tap | After the tap |
| --- | --- | --- |
| ![The original toolbar has no retry](evidence/before.png) | ![The retry replaces the camera button](evidence/resume.png) | ![The camera button returns](evidence/recovered.png) |

The site name is shortened at this width in both builds. [Browser observations](evidence/app.csv) include the prompt hit test, output count and channel gains before and after a restore and reload. Master mute persisted across refresh and made zero output attempts.

## Muting on a stopped clock

A saved mix changed the checkboxes while a parked graph retained its previous gains until refresh. A switch changed by hand started its fade only once audio resumed. The mixer now applies all four saved switches before starting the device. An existing output stays in use.

[Offline samples](evidence/samples.csv) use a constant 0.125 signal on one channel at a time. The 48 kHz graph stops at frame 24,576 while its state reports interrupted, suspended or running. Across both browser engines, four channels and two ways of changing a setting, all 48 baseline cases leaked samples. The manual mute started at a peak of 0.060391. A restored mute still measured 0.061219 after 250 ms. In the revised build all 48 measured zero through the first 400 ms, including the very first sample. These are digital amplitudes, independent of device volume.

## Leaving a scorecard

The game permits a 1.4 second ending cue while the scorecard stays visible. Leaving the tab during that interval skipped the immediate fade. In the simulated phone, the master gain after 500 ms hidden went from 0.49 to 0.000055. Returning to the scorecard kept output parked.

[Regression checks](evidence/checks.txt) include the four reproduced failures, 6,768 modeled returns, 5,760 mixed actions and the real app with simulated interruptions at the buoy in both orientations, during free swim and on ascent. Paused replay links stayed silent. The browser harness now preserves actual page hiding on navigation alongside simulated switches. Both narrow-screen comparisons completed with zero page errors.
