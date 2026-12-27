# Opening a shared dive

[Change](https://github.com/NikolayS/one-breath/commit/3d9938ea7ed7f01fd16dd186e58d17058053f36f) · [Issue 32](https://github.com/NikolayS/one-breath/issues/32)

A direct link now lets the selected site request its water and scenery before the menu can request its own pictures. A normal visit to the home page still preloads Dean’s Blue Hole.

| Local visit with an empty cache | Chromium · before → after | WebKit · before → after |
| --- | ---: | ---: |
| Sharm El Sheikh | 2,470,500 → 0 | 1,875,508 → 0 |
| Es Vedrà | 2,470,500 → 0 | 1,875,508 → 0 |
| Molokini free swim | 2,470,500 → 0 | 1,875,508 → 0 |
| Sharm from a La Jolla Shores save | 2,565,344 → 0 | 2,062,072 → 0 |
| Home | 2,470,500 → 2,470,500 | 1,875,508 → 1,875,508 |

These counts are **bytes in the menu image set**, including the default coast prefetch where supported. The full Sharm request list also includes a repeat request for the Sinai image on Chromium before the change. Dean’s own dive needs the coast image so its row in the raw files retains 594,992 bytes. A request can be useful on the home page or on its own dive. The table describes the special cost of loading it elsewhere.

| Engine | Each visit | Individual paths |
| --- | --- | --- |
| Chromium | [Totals](chromium-visits.csv) | [Files](chromium-files.csv) |
| WebKit | [Totals](webkit-visits.csv) | [Files](webkit-files.csv) |

Forty isolated visits compare ten routes on two builds in each engine. The earlier build is [72e499f](https://github.com/NikolayS/one-breath/commit/72e499f532df02d6504f9b9e00fb06eef222ae99). The test delivers uncompressed local files, delays the main module 180 ms and counts each requested file body through the first playable view plus 380 ms. Request order is zero-based. These are asset sizes, not network transfer times. Local request interception disables caching. The body of the 3D game bundle is counted once in each total.

Checks include returning to the correct menu, reload, Back, an invalid location and the normal home visit. The browser suite also interrupts the module download and retries the same records link. The standalone file opened Sharm in both engines with all HTTP requests blocked and none attempted.

| First view | Other paths |
| --- | --- |
| [Sharm in Chromium](chromium-sharm-after.png) | [Back from Molokini](chromium-molokini-returned.png) |
| [Sharm with a different save in WebKit](webkit-saved-after.png) | [Back from Sharm](webkit-sharm-returned.png) |
| [Regular home visit](chromium-home-after.png) | [Offline in WebKit](offline-webkit.png) |
