# Shore backgrounds in the California teaser

Updated 27 December 2026. The new [California · Pacific inventory](california-pacific.md) covers a separate private, silent edit. It accounts for the full 2,016 frames without the five unresolved backgrounds. The inventory below covers the two earlier films.

- **California 3**, the [published teaser](https://www.youtube.com/watch?v=DFadHL1vZQk), checked against [`6d0fabc`](https://github.com/NikolayS/one-breath/commit/6d0fabc)
- **California 7**, a local recut that is not published, checked against [`9351d52`](https://github.com/NikolayS/one-breath/commit/9351d52)

It leaves out underwater art, music, lettering and the rest of the game’s art. It records evidence only and draws no legal conclusion, for or against.

**Both films use the same five image files. The project’s own notes describe all five as output of an image generator, showing real places. No third-party photograph is recorded as one of them. The generator’s name and terms, and whether it was given any pictures, are not recorded for any file. The prompts for La Jolla Cove are missing too.**

**All five files are therefore unresolved. California 7 shows them in 8 of its 26 shots. [Before the next publication](#before-the-next-publication) lists what to refilm or leave out.**

## California 3, the published teaser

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

The other shots in California 3 show no recognisable shore. `play` surfaces facing open water and `outro` faces the sunset. Shots that look up from below draw the same panorama through the moving surface, and no landmark can be made out in the stills.

## California 7, not published

The master is `California-7.mp4`: 2880 × 1440, 84 s, 2016 frames at 24 fps, SHA-256 `8948d388b2df…`. Frames count from 0, and both ends of a range are included. Ranges cover the frames where a shore can be seen.

| Frames | Time | Shot | On screen | Files | How it was matched |
| --- | --- | --- | --- | --- | --- |
| 0–100 | 0:00.0–0:04.2 | `coast` | Scripps Pier and the bluffs, after a fade from black | `la-jolla-coast.webp`, upper half | Pixels and landmarks |
| 101–157 | 0:04.2–0:06.6 | `inhale` | Beach, palms, lifeguard station, hotel. Bluffs at the left | `kellogg-park.webp`, `la-jolla-coast.webp`, upper half | Pixels for the beach, landmarks for both |
| 158–181 | 0:06.6–0:07.6 | `plunge` | The same shore, low behind the float | `kellogg-park.webp`, `la-jolla-coast.webp`, upper half | Landmarks and code |
| 388–410 | 0:16.2–0:17.1 | `cove` | Cliffs, lookout, hotels. Hazy hills at the left | `la-jolla-cove.webp`, `la-jolla-coast.webp`, lower half | Pixels for the Cove, landmarks and code for the hills |
| 577–634 | 0:24.0–0:26.5 | `avalon` | The Casino and the hill behind it | `casino-point.webp`, `avalon-bay.webp` at the outer edges | Pixels for the Casino, code for the edges |
| 1137–1194 | 0:47.4–0:49.8 | `midnight` | The same view after dark | `casino-point.webp`, `avalon-bay.webp` at the outer edges | Landmarks, code for the edges |
| 1807–1817 | 1:15.3–1:15.8 | `play` | The Casino and Avalon behind the game’s controls | `casino-point.webp`, `avalon-bay.webp` | Landmarks, and the site name on screen |
| 1818–1889 | 1:15.8–1:18.8 | `breath` | The Casino at the right. The bluff, white house, ferry and town at the left | `casino-point.webp`, `avalon-bay.webp` | Pixels and landmarks |

That is 404 frames, 16.8 s, or 20% of the film.

What changed from California 3:

- **`breath`, the surfacing shot, moved from La Jolla Cove to Casino Point.** It no longer shows `la-jolla-cove.webp` or `la-jolla-coast.webp`. The shot list sets site 39 where California 3 had site 30.
- **`play` now shows a shore.** It breaks the surface at Casino Point for its last 11 frames. In California 3 it faced open water.
- `avalon-bay.webp` is now plain to see, in `play` and `breath`. In California 3 it was only at the outer edges.
- `la-jolla-cove.webp` and the lower half of `la-jolla-coast.webp` now appear only in the 23 frames at the start of `cove`.
- `plunge` is shorter, from 44 frames to 24, with the same shore.
- `coast`, `inhale`, `cove`, `avalon` and `midnight` are carried over as already encoded, according to the recut script.

“Pixels” here is a new search, with a patch from one frame, scaled down, compared with all five files at up to 21 sizes. These scores can’t be compared with the ones for California 3.

| Patch | Frame | Best match | Next file |
| --- | --- | --- | --- |
| `coast`, bluffs | 50 | `la-jolla-coast.webp` 0.79 | 0.52 |
| `inhale`, beach | 129 | `kellogg-park.webp` 0.72 | 0.60 |
| `cove`, cliffs and hotels | 400 | `la-jolla-cove.webp` 0.62 | 0.55 |
| `avalon`, Casino | 606 | `casino-point.webp` 0.77 | 0.47 |
| `breath`, Casino | 1830 | `casino-point.webp` 0.71 | 0.54 |
| `breath`, bluff and town | 1889 | `avalon-bay.webp` 0.92 | 0.86 |
| `play`, Casino | 1812 | Inconclusive, three files at 0.75 | – |

The other 18 shots show no recognisable shore in the frames checked: the middle of every shot and every keyframe. `outro` faces the sunset over open water. Not every frame was viewed, and the phone copy was not checked.

## Where each file comes from

Each file has one commit in its history, by NikolayS, and has not changed since. Each commit added the picture together with its note. The creation dates are not recorded. A file was made no later than the commit that added it.

| File | Added | Size | Note in [surface-art.md](surface-art.md) | Prompt | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `la-jolla-coast.webp` | [`4b1a684`](https://github.com/NikolayS/one-breath/commit/4b1a684), 19 December | 2172 × 724 | [Image generator](surface-art.md#la-jolla-coastwebp) | Yes | `47449befcdab…` |
| `la-jolla-cove.webp` | [`8d7cc6c`](https://github.com/NikolayS/one-breath/commit/8d7cc6c), 24 December | 2172 × 724 | [Image generator, cliffs extended in a second pass](surface-art.md#la-jolla-covewebp) | **Missing, both passes** | `abcf24b17b0f…` |
| `kellogg-park.webp` | [`b54af8b`](https://github.com/NikolayS/one-breath/commit/b54af8b), 24 December | 2172 × 724 | [Image generator](surface-art.md#kellogg-parkwebp) | Yes | `137d59820ef6…` |
| `casino-point.webp` | [`68ff43d`](https://github.com/NikolayS/one-breath/commit/68ff43d), 24 December | 2172 × 724 | [Image generator](surface-art.md#casino-pointwebp) | Yes | `7e62d5d0e5ca…` |
| `avalon-bay.webp` | [`68ff43d`](https://github.com/NikolayS/one-breath/commit/68ff43d), 24 December | 1536 × 1024 | [Image generator](surface-art.md#avalon-baywebp) | Yes | `37bc50e307d7…` |

The prompts ask for a “photograph” or “photo”. That describes the style. The files hold picture data only, with no author, camera, generator or copyright metadata, so they neither support nor contradict the notes.

What issue #23 asks for, file by file:

| File | Created | Tool | Terms | Pictures given to the generator | Permission or attribution |
| --- | --- | --- | --- | --- | --- |
| `la-jolla-coast.webp` | By 19 December 2026 | “Built-in image generator”, no name or version | Not recorded | Not recorded. The note links pictures “used to study the area” | None recorded |
| `kellogg-park.webp` | By 24 December 2026 | Same | Not recorded | Not recorded | None recorded |
| `la-jolla-cove.webp` | By 24 December 2026, in two passes | Same | Not recorded | Not recorded. The second pass extended the first picture, which is not kept | None recorded |
| `casino-point.webp` | By 24 December 2026 | Same | Not recorded | Not recorded | None recorded |
| `avalon-bay.webp` | By 24 December 2026 | Same | Not recorded | Not recorded | None recorded |

## References are separate from the pictures

- [la-jolla.md](la-jolla.md#visual-references) and [catalina.md](catalina.md#from-water-level) link to photographs, videos and official pages used to study the places. For the pier and bluffs these include Phil Colla’s aerial photograph, San Diego Dive Sites and the Scripps Pier cameras. For the Cove they include the city’s page, La Jolla by the Sea and Fun Diego Family.
- La-jolla.md calls them study references and says no video frames or third-party photographs are bundled in the game. That holds for the notes on these five files. As a statement about the whole game it is too broad: the athlete portraits are [credited third-party photographs](portrait-credits.md).
- The linked pictures were not downloaded or compared with the five files for this check.

## Before the next publication

California 7 does not yet meet the condition in issue #23: each background needs a traceable origin, or its shots are left out. There are two ways to get there.

**1. Complete the record.** For each file, the person who made it adds the generator’s name and version, the date, the terms that applied then, and yes or no for reference pictures. A yes also needs the source and permission for each picture. La Jolla Cove needs a note on both passes. Private prompts and account details stay out of the repository. A file with a complete record can stay in the film.

**2. Refilm or leave out.** This applies to every file still unresolved. In the original proposal, sound and captions come from California 3, so each replacement has to keep the length of its slot. These slot-by-slot replacements refer to version 7. Pacific uses a different sequence, with its own captions.

| Shot | Slot | Clears | Replacement |
| --- | --- | --- | --- |
| `coast` | 0–100, 101 frames | `la-jolla-coast.webp` | La Jolla Shores at dusk, facing open water as `outro` does, with the same title |
| `inhale` | 101–157, 57 frames | `kellogg-park.webp`, `la-jolla-coast.webp` | The same breath with the camera on the shore side, looking out to sea |
| `plunge` | 158–181, 24 frames | Same two | The same dive looking out to sea, or from below the surface |
| `cove` | 388–459, 72 frames | `la-jolla-cove.webp`, `la-jolla-coast.webp` | Start underwater. Frames 411–459 are already clear, so 23 frames and the title’s entrance are needed |
| `avalon` | 577–634, 58 frames | `casino-point.webp`, `avalon-bay.webp` | Title over open water or the kelp at Casino Point |
| `midnight` | 1137–1194, 58 frames | Same two | Title over the moon and open water, with no land in frame |
| `play` | 1728–1817, 90 frames | Same two | Stop before the surface. Frames 1728–1806 are already clear, so 11 frames are needed |
| `breath` | 1818–1889, 72 frames | Same two | The same breath looking out to sea |

Order of work, if only some files can be resolved:

1. `cove` first. It is the only shot with `la-jolla-cove.webp`, the file with the least on record, and only 23 frames show it.
2. `play` and `breath` next. They follow each other and share one place and two files.
3. `coast`, `inhale` and `plunge`, then `avalon` and `midnight`.

To keep a view of the land, the picture itself has to be replaced in the game and the shot filmed again. Two kinds have traceable origins:

- **A shore painted in code**, as the game already does for Molokini and Es Vedrà in [`src/islets.ts`](../src/islets.ts). They load no image file. There is no such painting of La Jolla or Catalina yet.
- **A photograph with a known author**, taken for the project or under a stated licence, and listed with its author, original, licence and file as in [portrait-credits.md](portrait-credits.md). None has been chosen.

The older `la-jolla.webp`, `coast7.webp` and `coast9.webp` also show these places, but they don’t help. Their [notes](surface-art.md) name the same unidentified generator.

**Then check the export.** Look at the first, middle and last frame of each replaced shot in the finished file, and at every frame where the camera crosses the surface. Update the California 7 table and the checksum here.

**Credits.** California 7 has no credit for its shores in the frames checked. Its file tags name only One Breath. Add credits once the origins are known: tool and version for a generated picture, author and licence for a photograph. Until then there is nothing confirmed to print.

## The films and the current game

- The local master of California 3 is `One-Breath-California-3.mp4`: 84 s, 2016 frames, SHA-256 `2043add55639…`. Its edit list `Pacific-5.json` has 25 entries that cover every frame. Issue #7 counts 26 shots. Neither file is in the repository, and the master was not compared with the YouTube upload.
- The final takes are dated 25 December, 12:48–13:49 PST, after the last of the five files was committed. The files are identical in [`13c93e8`](https://github.com/NikolayS/one-breath/commit/13c93e8), [`dad6607`](https://github.com/NikolayS/one-breath/commit/dad6607), `6d0fabc` and `9351d52`.
- California 3 was made from a separate working copy. Its code stamps matched none of the 60 most recent commits tested with the saved camera script, and they do not cover image files. The link between film and files therefore rests on the pictures themselves.
- California 7 was checked against its master, recut script and shot lists. None of them is in the repository. California 3 was not compared again for this update, so its section stands as first recorded.
- `src/horizon.ts` has changed since `6d0fabc`. The files and the sites they belong to have not, but a shot filmed today may look different.

## Not on record

The repository doesn’t contain:

- The name, version and terms of the image generator
- Either prompt for `la-jolla-cove.webp`, or the first-pass picture
- Whether a reference picture was given to the generator, for any of the five files
- The original generator output or its job history

This check doesn’t settle “Confirm the rights to the shore photos” in issue #7. The notes for California 7 list the same point as open.
