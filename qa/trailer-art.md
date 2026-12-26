# Shore backgrounds in the California teaser

Checked on 26 December 2026 against [`6d0fabc`](https://github.com/NikolayS/one-breath/commit/6d0fabc). This covers the shores visible in the [teaser](https://www.youtube.com/watch?v=DFadHL1vZQk). It leaves out underwater art, music, lettering and the rest of the game’s art. It records evidence and makes no legal judgement.

**The shores come from five image files. The project’s own notes describe all five as output of an image generator, showing real places. No third-party photograph is recorded as one of them. Three things are still missing: the prompt for La Jolla Cove, the name and terms of the generator, and a record of any pictures given to it.**

## Which file is in which shot

| Time | Shot | On screen | File in `docs/assets/` | How it was matched |
| --- | --- | --- | --- | --- |
| 0:00–0:04 | `coast` | Scripps Pier and the bluffs, La Jolla Shores | `la-jolla-coast.webp`, upper half | Pixels and landmarks |
| 0:04–0:08 | `inhale`, `plunge` | Beach, palms, lifeguard station, red truck, hotel | `kellogg-park.webp` | Landmarks |
| 0:04–0:08 | `inhale`, `plunge` | Bluffs at the left | `la-jolla-coast.webp`, upper half | Landmarks |
| 0:16–0:17 | `cove` | Cliffs, lookout, stairs, hotels, La Jolla Cove | `la-jolla-cove.webp` | Pixels and landmarks |
| 0:16–0:17 | `cove` | Hazy hills at the left | `la-jolla-coast.webp`, lower half | Landmarks and code |
| 0:24–0:26 | `avalon` | The Casino and the hill behind it, Catalina | `casino-point.webp` | Pixels and landmarks |
| 0:47–0:50 | `midnight` | The same view after dark | `casino-point.webp` | Landmarks |
| 0:24–0:26, 0:47–0:50 | `avalon`, `midnight` | Hills and town at the outer edges | `avalon-bay.webp` | Code, and scenery beyond the edge of the Casino picture |
| 1:16–1:19 | `breath` | La Jolla Cove | `la-jolla-cove.webp` | Landmarks |
| 1:16–1:19 | `breath` | Distant hills, grey tower at the right | `la-jolla-coast.webp`, lower half | Landmarks |

“Pixels” means that a large patch of the film frame was searched for in all five files. The right file scored highest, with the patch on the right landmarks: 0.41 against 0.34 for the next file in `coast`, 0.33 against 0.25 in `cove`, 0.31 against 0.12 in `avalon`. These scores are modest because the game relights and reshapes the picture. The same search was inconclusive for `inhale`, `breath` and the left edge of `avalon`, so those rows rest on landmarks or code.

`shoreViews()` in [`src/horizon.ts`](../src/horizon.ts) assigns these files to sites 30, 31 and 39, the only sites in the edit list. The game changes the light and separates the pictures into distances. The Casino’s stairs, rails, dive flag, wall and boulders are 3D geometry in front of the picture.

The other shots show no recognisable shore. `play` surfaces facing open water and `outro` faces the sunset. Shots that look up from below draw the same panorama through the moving surface, and no landmark can be made out in the stills.

## Where each file comes from

Each file has one commit in its history, by NikolayS, and has not changed since. Each commit added the picture together with its note.

| File | Added | Size | Note in [surface-art.md](surface-art.md) | Prompt | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `la-jolla-coast.webp` | [`4b1a684`](https://github.com/NikolayS/one-breath/commit/4b1a684), 19 December | 2172 × 724 | [Image generator](surface-art.md#la-jolla-coastwebp) | Yes | `47449befcdab…` |
| `la-jolla-cove.webp` | [`8d7cc6c`](https://github.com/NikolayS/one-breath/commit/8d7cc6c), 24 December | 2172 × 724 | [Image generator, cliffs extended in a second pass](surface-art.md#la-jolla-covewebp) | **Missing, both passes** | `abcf24b17b0f…` |
| `kellogg-park.webp` | [`b54af8b`](https://github.com/NikolayS/one-breath/commit/b54af8b), 24 December | 2172 × 724 | [Image generator](surface-art.md#kellogg-parkwebp) | Yes | `137d59820ef6…` |
| `casino-point.webp` | [`68ff43d`](https://github.com/NikolayS/one-breath/commit/68ff43d), 24 December | 2172 × 724 | [Image generator](surface-art.md#casino-pointwebp) | Yes | `7e62d5d0e5ca…` |
| `avalon-bay.webp` | [`68ff43d`](https://github.com/NikolayS/one-breath/commit/68ff43d), 24 December | 1536 × 1024 | [Image generator](surface-art.md#avalon-baywebp) | Yes | `37bc50e307d7…` |

The prompts ask for a “photograph” or “photo”. That describes the style. The files hold picture data only, with no author, camera, generator or copyright metadata, so they neither support nor contradict the notes.

## References are separate from the pictures

- [la-jolla.md](la-jolla.md#visual-references) and [catalina.md](catalina.md#from-water-level) link to photographs, videos and official pages used to study the places. For the pier and bluffs these include Phil Colla’s aerial photograph, San Diego Dive Sites and the Scripps Pier cameras. For the Cove they include the city’s page, La Jolla by the Sea and Fun Diego Family.
- La-jolla.md calls them study references and says no video frames or third-party photographs are bundled in the game. That holds for the notes on these five files. As a statement about the whole game it is too broad: the athlete portraits are [credited third-party photographs](portrait-credits.md).
- The linked pictures were not downloaded or compared with the five files for this check.

## The film and the current game

- The local master is `One-Breath-California-3.mp4`: 84 s, 2016 frames, SHA-256 `2043add55639…`. Its edit list `Pacific-5.json` has 25 entries that cover every frame. Issue #7 counts 26 shots. Neither file is in the repository, and the master was not compared with the YouTube upload.
- The final takes are dated 25 December, 12:48–13:49 PST, after the last of the five files was committed. The files are identical in [`13c93e8`](https://github.com/NikolayS/one-breath/commit/13c93e8), [`dad6607`](https://github.com/NikolayS/one-breath/commit/dad6607) and `6d0fabc`.
- The film was made from a separate working copy. Its code stamps matched none of the 60 most recent commits tested with the saved camera script, and they do not cover image files. The link between film and files therefore rests on the pictures themselves.

## Still missing

Only the project owner can supply these:

- [ ] The name and version of the image generator, the account type, and its terms on the dates above
- [ ] Both prompts for `la-jolla-cove.webp`, and the first-pass picture
- [ ] Whether any reference picture was given to the generator, for each of the five files
- [ ] The original generator output, or its job history, to support the notes
- [ ] A decision on showing recognisable buildings. The recorded prompts name the Catalina Casino, Scripps Pier, the La Jolla Shores lifeguard station and hotel, and 939 Coast Boulevard. The repository has no permission or review on file for any of them

Until then, “Confirm the rights to the shore photos” in issue #7 stays open.
