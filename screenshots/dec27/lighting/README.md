# Daylight start and the 10 m turn

The [lighting change](https://github.com/NikolayS/one-breath/commit/5c615228917dcb3ae9c2549b175c0528065eb5a9) takes the torch out of the water shaders for a dive with no lamp fitted. A fitted lamp that is off at the surface keeps its lighting path. Test the [daytime start at Sharm](https://freediver.dev/#surface-24) and [Molokini](https://freediver.dev/#surface-40).

## First visit

We alternated the [earlier version](https://github.com/NikolayS/one-breath/commit/79634f19482045ec9f447d4cf85693aa03f6c9e8) and the revision in two batches of four rounds. All sixteen completed pairs reached play sooner with the change. One original Molokini visit timed out at 30 seconds and was retried. The [table of visits](startup.csv) includes that flag and uses the successful retry. The ranges overlap at both sites.

| Site | Earlier median | Revised median | Median saving within pairs |
| --- | ---: | ---: | ---: |
| Sharm | 4.190 s | 4.067 s | 136 ms |
| Molokini | 3.305 s | 3.060 s | 208 ms |

Muted Chromium 147 on Apple M5 with Metal, Auto quality, 1440 × 900 at 2× and a 1897 × 1185 game canvas. Each visit used a fresh browser with the game served locally and a distinct inactive shader branch to avoid program reuse. The clock ran from navigation until the game and controls were ready and the cover cleared. These results include local asset loading. They cannot predict a phone’s network speed.

[52 matched views](images.csv) cover High and Low at Sharm, Shark Reef, Dahab and Molokini. All low-light and deep-target views matched exactly. Across the full set, 45 matches were exact. The other seven shallow daylight views differed by one or two levels in a total of 31 of 59,970,144 RGBA bytes.

## Turn at Dean’s Blue Hole

Eight [10 m CWT runs](tags.csv) sampled the [4.8 seconds around the turn](tag-frames.csv) with six first-person and two side views, Low quality, a 390 × 844 viewport, stock gear and assisted equalization. Each run had a median interval of 8.3 ms and a maximum of 10.4 ms. The previously reported pair of long frames near 9.3–9.4 m did not recur in these 4,604 intervals. The cause remains open in [#15](https://github.com/NikolayS/one-breath/issues/15).

[Try first person](https://freediver.dev/?check=phone#surface-0?code=CWT&target=10&view=first). Open **Device check** after pausing to see the slowest frames for entry and turn separately. The results stay in this tab.
