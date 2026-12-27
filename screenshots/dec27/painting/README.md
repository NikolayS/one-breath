# Island painting at first play

Molokini and Es Vedrà now use one temporary depth grid for successive layers of land. Molokini also skips a hollow in the cliff when the current column lies outside its bounds. The shapes, resolution and light are unchanged.

| Site | Quality | Temporary depth grids, MiB | Median paint time, ms | Paired change, ms |
| --- | --- | ---: | ---: | ---: |
| Molokini | High | 7 → 3 | 156.29 → 127.94 | −25.82 |
| Molokini | Low | 1.75 → 0.75 | 38.54 → 32.41 | −6.15 |
| Es Vedrà | High | 10 → 3 | 111.19 → 113.64 | −0.06 |
| Es Vedrà | Low | 2.5 → 0.75 | 27.73 → 27.74 | −0.15 |

[Painting samples](painting.csv) compare the two painter files against `2bccf0f` in Bun 1.3.5 on an Apple M5. After two warmup pairs, each site and tier had 12 alternating pairs. Each sample timed canvas creation and the full painting pass in milliseconds. Paired change is the median of the 12 differences. Molokini was faster in all 24 pairs. Es Vedrà showed little timing change. The memory column counts the depth arrays alone.

[Texture checks](textures.csv) matched every colour and relief byte, including when painting yielded at 0, 1 or 12 ms. The [surface](surface.png), [descent](descent.png) and [Low](low.png) comparisons show the original on the left and the revision on the right. Rows show Molokini, Es Vedrà and Sharm.

Of [90 matched first-person views](views.csv), 86 matched exactly. The other four differed at up to 20 pixels by one level out of 255. A [repeat of the original](repeat.csv) also varied. Muted Chromium 147 used ANGLE Metal, a 768 × 432 viewport, the same replay time, camera and lighting, and High, Low and Auto quality.

Painting overlaps shader preparation, so these CPU savings do not establish a shorter wait for play. A separate shader scheduling trial showed mixed results with cached shaders under load. It is excluded from this change.
