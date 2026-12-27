# Cenote Angelita in chase view

[Watch the descent and ascent at 1×](angelita-1x.mp4) · [Compare two frames](angelita.jpg)

During a 40 m CWT dive, the chase camera could trail the swimmer by more than the full thickness of the cloud. At 31 m on the way down the lens was still at 28.9 m. The diver vanished, and on the way back up the camera briefly showed only dark water.

The revised lens eases alongside the swimmer to cross the cloud a metre above them on descent and a metre below them on ascent. The change leaves the cloud, lighting and dive physics alone. The split screen compares `9f4c60e` with `42f3bec` at the same replay times. The captions give the athlete’s depth. The silent film uses Low graphics and two 60 fps excerpts.

## What the camera saw

At 20 Hz we drew the same view twice, once with the athlete and once hiding only their model. If the pictures match, the swimmer is completely invisible. The [frame data](angelita-frames.csv) include the largest absolute channel change on a 0–255 scale and the number of pixels changing by at least 12 levels in any channel.

| Drawing buffer | Leg | Identical before | Identical after | Lowest peak after |
| --- | --- | ---: | ---: | ---: |
| Low 688 × 387 | Down | 3 | 0 | 39 |
| Low 688 × 387 | Up | 12 | 0 | 38 |
| Low 335 × 725 | Down | 14 | 0 | 36 |
| Low 335 × 725 | Up | 24 | 0 | 41 |
| High 640 × 360 | Down | 3 | 0 | 39 |
| High 640 × 360 | Up | 12 | 0 | 38 |

Each row covers 131 matched samples. Across 786 samples, 68 original frames were identical with the swimmer hidden. The count rose to 127 if differences below 12 levels were ignored. Both counts fell to zero. The faintest revised frame by area had 1,936 pixels above that threshold.

## Other checks

The [camera sweep](angelita-camera.csv) sampled 168 replays at 12 Hz from 19 m down, covering CWT, CWTB, FIM and CNF, seven target depths, two screen shapes and three zoom distances. The cloud’s built-in outline factor ranges from zero to one. Of 72,210 samples, 4,969 fell below 0.1 before and zero after. The minimum rose to 0.943. Between 29.4 and 32.4 m the largest vertical gap fell from 5.03 m to 1 m. Blank gaps indicate a leg outside that interval.

`bun qa/cenote-cloud.ts` reproduced the loss in the original scene and passed on the revision. It checks line of sight to the swimmer and camera travel in both directions. The [rendered depth and cloud checks](depth-checks.txt) still found no light leaking through Angelita’s layer. Amed reached its existing 12/255 overhead edge limit. The matched first-person and side images at Angelita and all tested Dahab comparison sheets were byte-identical.

These are local synthetic replays in muted desktop Chromium. Portrait sizing simulates a phone. Tight user zooms can crop the fins. The tests measure sampled visibility and leave physical phone rendering unverified.
