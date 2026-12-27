# Angelita’s cloud

[See the two faces at 27.1 and 32.0 m](angelita-cloud.jpg) or [watch the crossing at 1×](angelita-replay.mp4). At 2–4 seconds, look for the lower branches fading one by one. At 6–8 seconds, the lamp catches a few folds of brown water before the bank comes back into view.

The game now moves the lower boundary down with the upper one when a descending swimmer pushes into the layer. A trailing camera gets a little more contrast on the nearby suit. Objects across the full layer stay hidden.

## What informed the picture

[Martin Broen’s tree photograph](https://rps.org/news/journal/2025/april/martin-broen-explores-the-yucatan-peninsula-s-underground-caves/) and the [debris slope at Angelita](https://www.cenoteangelita.com/) show bare branches rising above an uneven, opaque layer. [Advanced Diver Magazine’s account](https://advanceddivermagazine.com/articles/angelita/angelita.html) describes the torch fading and recovering on the descent, with a faint brown glow overhead from below.

The halocline is a change in salinity that can bend light. [Ritter’s Angelita study](https://archiv.ub.uni-heidelberg.de/volltextserver/27813/1/Ritter_2019_PhD_Hells_Bells.pdf#page=118) links the cloudy layer near 30 m to sulfide oxidation. The two effects overlap and the game treats them separately. The existing game profile places the cloud at 29.4–31.4 m and the change in salinity at 29.5–33.5 m. The folds, turbulence, lamp, colour and attenuation are visual estimates. The photographs were references only.

## Captures

Each pair compares 161112e on the left with 3ab63d2 on the right. Both use a daylight CWT dive to 40 m with the torch on. The replay steers the first-person look towards the bank on High. It uses identical recorded poses and view angles. The three training runs below use the ordinary cameras on Low with the live controls visible.

| Training view | Layout |
| --- | --- |
| [First person](angelita-first.mp4) | 740 × 360 |
| [Chase](angelita-chase.mp4) | 740 × 360 |
| [Side](angelita-side.mp4) | 390 × 760 |

The clips show the descent followed by the ascent, cutting out the turn. All use game renders at 30 frames per simulated second with no audio. The training runs step at 60 Hz with synthetic profiles. Corresponding depths differ by less than 2 cm. The side clip isolates the water change and still shows the taller instrument panel overlapping the hands. The separate portrait framing check covers that issue.

## Checks

- A white card across the full layer used to show through the swimmer’s downward wake. With the lens 3 m below the base and the card 3 m above the top, peak green contrast fell from 132 to 0 on High and 123 to 0 on Low, measured out of 255. The check uses a synthetic wake at 1.3 m/s.
- At a distance of 65 cm, card contrast on Low fell from 111.5 to 84.8, 36.4 and 0.9 as the lens moved from 28.8 through 29.4, 29.9 and 30.4 m. Looking up from 1, 3, 6 and 12 m below the cloud, the green channel fell from 9.8 to 7.5, 5.7 and 2.3. The browser checks passed in both Chromium and WebKit.
- In Low first-person renders, the root mean square difference in brightness between neighbouring patches rose from 3.1 to 4.9 above the cloud and from 0.3 to 1.0 below. The existing light, soft-edge and torch tests passed. The bank stayed clear in 2,790 sampled camera positions.
- The renderer still uses two passes and 7 or 11 ray steps. The opening and deep draw counts, program counts, geometry and upload totals matched the baseline on both settings. In an interleaved check on one desktop Mac, median warm render time changed by at most 0.013 ms per frame across both browsers and settings. The check timed 24 batches of eight frames per version and view, with a GPU readback at the end of each batch. It covered first-person and side views at 335 × 653 on Low and 1280 × 720 on High. The measurements exclude browser display timing. Physical phones remain untested.
