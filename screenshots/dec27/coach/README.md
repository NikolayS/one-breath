# Coaching the first ascent and the next pull

A 300 ms tap test caught disappearing prompts in accelerated play. Following the first lesson exactly caught a different bug at ordinary speed. All dives here use synthetic game state.

## What the player sees

At [Dean’s Blue Hole](https://freediver.dev/#surface-0?code=FIM&target=40), tap Pull after the duck dive and wait for the next cue. The distance in the meter describes the glide so far. The prompt tells you when the game will count another timed pull. The next glide goal should wait until after the catch.

| Phone layout | Before | After |
| --- | --- | --- |
| Chromium · 320 × 640 | ![Meter requests a pull while the lesson gives a glide goal](chromium-320-before.png) | ![Both labels invite a pull](chromium-320-after.png) |
| WebKit · 390 × 760 | ![Old prompt on WebKit](webkit-390-before.png) | ![Updated prompt on WebKit](webkit-390-after.png) |

The capture holds the first frame with a prompt for inspection. A separate test taps the button while the game is running and checks the resulting feedback and button clearance. Both engines ran on desktop, silently. See [the phone checklist](https://github.com/NikolayS/one-breath/issues/14) for the remaining hardware checks.

## Time to answer

[Taps by site, frame rate and leg](taps.csv) · 40 m FIM training with a synthetic advanced profile, Auto EQ and 300 ms between the first visible cue and the input. Each of four sites was tested at 30, 60 and 120 Hz at each playback speed. Entries below are credited taps over all prompted attempts. The number of prompts can change because the stroke changes the rest of the dive.

| Playback | Descent before | Descent after | Ascent before | Ascent after |
| --- | --- | --- | --- | --- |
| 1× | 216/216 | 216/216 | 150/150 | 150/150 |
| 2× | 93/203 | 90/90 | 123/138 | 135/135 |
| 3× | 93/186 | 90/90 | 50/129 | 129/129 |
| 4× | 93/178 | 90/90 | 22/126 | 125/125 |

The game now skips last-second requests just before a freefall. An additional 60 Hz check of available targets from 10 to 120 m gave 1,052/1,052 on ascent at 1× and 949/949 at 4×. These scripts use the game clock and fixed input delays. They do not estimate how quickly a person reads a prompt.

## The first 10 metres

[Lift and outcomes](lift.csv) · At Dean’s and Angelita the script tried 108 combinations of discipline, location and in-game suit and belt settings. It kept the swim control held, then released 300 ms after the first instruction to let go. A paired run held the button all the way. The force column uses newtons at the instant of the instruction. A blank force means no release suggestion. A blank release depth means the diver never let go before reaching the surface or the end of the attempt.

| Following the lesson | Before | After |
| --- | --- | --- |
| Release called with negative lift | 56 | 0 |
| Sank after following that call | 17 | 0 |
| White cards | 90/108 | 104/108 |

At [Angelita](https://freediver.dev/#surface-2?code=CWTB&target=10) one bifins setup received a release cue at −17.52 N. It stalled at 1.99 m and sank. After the change the same script returned with 26% reserve. Four heavily weighted FIM setups still trigger the game's safety intervention even when the control stays down. These numbers describe this simulator only.

[Manual and automatic equalization](lessons.csv) · Each of the four line disciplines ran on a fresh profile at each site. None of the 16 assisted dives praised a manual equalization after the change, down from all 16. All 16 manual dives kept their prompt and feedback.

The data uses site numbers 0 for Dean’s Blue Hole, 1 for Dahab Blue Hole, 2 for Cenote Angelita and 31 for La Jolla Shores.

Compared [b7a4725](https://github.com/NikolayS/one-breath/commit/b7a47253b6e21914a3246e77aa595d9317f8facd) and [ce2efda](https://github.com/NikolayS/one-breath/commit/ce2efda078c00e9d51272a863584fb3402608534).
