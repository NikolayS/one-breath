# From the horn to the pad

[Race 2×50 against Club](https://freediver.dev/#setup?site=4&target=100&code=2%C3%9750&mode=Competition&system=CMAS&lane=Club%20pace) · [Implementation](https://github.com/NikolayS/one-breath/commit/3054c33) · [Study and rules](https://github.com/NikolayS/one-breath/blob/3054c33/qa/competition-study.md)

![Start, about 0.68 s after the horn](live-chromium-block-flight.jpg)

| Browser | Touch | Push | Finish | Club |
|---|--:|--:|--:|--:|
| Chromium | 20.70 | 30.82 | 53.02 | 55.81 |
| WebKit | 20.70 | 30.79 | 52.99 | 55.81 |

The deployed app matched the local release. The two browsers used the starter kit, 1×, touch controls and no sound. The script held Sprint, waited until the reserve showed 71 or more after the first touch, then pressed Push off. This is one game strategy. The clock stopped at the last pad and both earned a white card. The local reruns took 53.00 and 52.99 s.

| Ready | Takeoff | Entry | Splits |
|---|---|---|---|
| ![At rest](live-webkit-block-platform.jpg) | ![Launch](live-webkit-block-flight.jpg) | ![Hand entry](live-webkit-block-surface.jpg) | ![Timer](live-webkit-block-starter-splits.jpg) |

### Camera probes

These additional stills come from the isolated launch implementation during testing. The older opponent pacing in these probes was subsequently replaced by the game's two unscaled lane rivals.

[First person before](eyes-900.jpg) · [First person after entry](eyes-1080.jpg) · [Deck replay](replay-0.88.jpg) · [Fin replay](replay-0.84.jpg) · [Training wall push](training-0.52.jpg)

Countdown is condensed to five seconds. Takeoff is automatic. Reaction begins at 0.17 s after the horn. Feet leave the lip at 0.57 s. The two monofin skin probes recorded fingers, mask, hips and trailing blade entering at 1.01, 1.07, 1.22 and 1.37–1.38 s. The first powered stroke is available from 1.49 s. These are design timings. Repeated runs can use [the motion checks](https://github.com/NikolayS/one-breath/blob/3054c33/qa/block-start.ts). The legacy start and older player films retain their wall push. Physical iPhone hardware and audible horn were not tested.
