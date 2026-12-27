# California · Pacific

**Private picture review, December 27, 2026.** This is a new 84-second edit with a different sequence from California 3 and 7. It has no audio. The [older inventory](trailer-art.md) still applies to the published teaser and the earlier recut.

## The five shore files

No selected frames require `la-jolla-coast.webp`, `kellogg-park.webp`, `la-jolla-cove.webp`, `casino-point.webp` or `avalon-bay.webp`. The new edit also excludes three substitute backgrounds, `la-jolla.webp`, `coast7.webp` and `coast9.webp`. The float is seen from the water, the seal and both large reef fish were filmed underwater, and the two divers exchange signals facing open water.

This check addresses the use of these images in this particular edit. The older backgrounds still lack complete creation records. See [#23](https://github.com/NikolayS/one-breath/issues/23).

## How the export was checked

- **Paired** · For six takes the same inputs ran with the eight files blocked, then with them available. Every selected WebGL frame matched its counterpart by SHA-256, 688 out of 688. The test covers the game canvas, before title compositing and video compression. The final 15 frames of a longer free immersion take did not match and were excluded. The edit uses the first 149 frames of that take.
- **Restricted** · The offline captures supplied 1,274 frames. The only image textures loaded across these takes were `sand.webp`, `stone.webp` and `complexion.webp`. The camera view, light and time for each take were set for this film.
- **Assembly** · Each source video digest matched its entry in the edit list. The last 54 frames show the address on a graphic background. The export has 2,016 frame times, no repeated adjacent frames in the thumbnail check and one video stream. It runs at 24 fps, 2880 × 1440, SDR BT.709. A muted 1× desktop Chromium pass with the separate WebVTT description track reported zero dropped frames. No physical-phone or sound claim is implied.

## Frame inventory

The frame numbers start at zero. Both ends of each range are included.

| Frames | Shot | Setting | Check |
| --- | --- | --- | --- |
| 0–75 | Harbor seal | Children’s Pool | Restricted |
| 76–181 | Breath and duck dive | La Jolla Shores | Restricted |
| 182–244 | First kick | La Jolla Shores | Paired |
| 245–328 | Leopard shark | La Jolla Shores | Restricted |
| 329–436 | Shark to surface | La Jolla Shores | Restricted |
| 437–544 | Five devil rays | La Jolla Shores | Restricted |
| 545–634 | Sea lion in kelp | La Jolla Cove | Restricted |
| 635–829 | Constant weight | Casino Point | Paired |
| 830–978 | Free immersion | La Jolla Cove | Paired |
| 979–1083 | Constant weight without fins | Casino Point | Paired |
| 1084–1134 | Garibaldi | Casino Point | Restricted |
| 1135–1190 | California sheephead | Casino Point | Restricted |
| 1191–1255 | Giant sea bass | Casino Point | Restricted |
| 1256–1349 | Wreck lights | Casino Point | Restricted |
| 1350–1443 | Spiny lobster | Casino Point | Restricted |
| 1444–1519 | Daybreak | Casino Point | Restricted |
| 1520–1641 | 20 m tag and turn | Casino Point | Restricted |
| 1642–1727 | Safety diver approaches | Casino Point | Paired |
| 1728–1817 | Kick and release | Casino Point | Paired |
| 1818–1961 | Mask and OK signals | Casino Point | Restricted |
| 1962–2015 | Address | Graphic | No site image |

## Credits and version

Game, divers, scenery and wildlife from **One Breath**. The shots combine recorded player controls and directed camera views of the same Three.js scenes. The titles and the animated cover use lettering drawn for this edit. The cover shows the school passing the two divers at La Jolla Shores. The same capture restrictions applied to the cover. Waterline is the original display lettering used throughout. The master contains no audio.

| File | SHA-256 |
| --- | --- |
| Review master | `f33517ffa3516765a102432785e08aec48bee0a5597bc484618e2c1d12c77494` |
| WebVTT descriptions | `e2eb45dcd9d344960b13053d8f309ddb8d8b587e42aaa91ae3b30f40ec5f82ff` |
| Cover frame | `7b8d3e42b5fe9df3263367755c5e65d27a086dc8b5bb04b7ce17ca7bf6f1043a` |

A change to the picture edit or a new export needs a fresh check. Any future soundtrack needs its own credits and listening review. [Editorial follow-up](https://github.com/NikolayS/one-breath/issues/22)
