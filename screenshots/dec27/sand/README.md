# La Jolla Shores sand dollar beds

**Before** is 161112e. **Revised** keeps the same six photo swim sites and four shallow line sites. Small groups share a broad orientation with variations in lean, size and burial. Each disc crosses the rendered sand mesh and shades the sediment underneath it. No new artwork or species were added.

## Matched views

- [High](survey-high.jpg) and [Low](survey-low.jpg) pair the leopard shark at 1× with a closer look at 2.25×. Compare the repeated gaps and large round shadows on the left with the tighter groups and narrower shadows on the right.
- [Photo swim at 1×](photo-swim.jpg) and [3.6 s silent approach](photo-swim.mp4) show both quality settings. The camera tracks toward the bed and then eases into the game’s 2.25× view.
- [High](line-high.jpg) and [Low](line-low.jpg) show 10 m and 15 m CWT turns. [First person](first-person.jpg) compares both settings at the 10 m plate.

All 270 pairs used matching camera poses, zoom and simulation times, with identical draw counts and no increase in submitted triangles. The stills use 1440 × 810 source frames. The video shows four 864 × 486 views at 30 frames per second. These are deterministic offscreen renders using the game’s photo swim and replay controls in daylight, with audio disabled. They measure rendering budgets. They do not measure phone frame rates.

## What to compare

The [La Jolla Freedive Club map](https://www.lajollafreediveclub.com/map) describes upright purple animals sharing a direction in the current. [Matthew Meier’s local photograph](https://www.matthewmeierphoto.com/purchase-prints/art_print_products/eccentric-sand-dollars-la-jolla-california) shows dense groups with individual colour variation. [Monterey Bay Aquarium](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/sand-dollar) describes the living animal’s short spines, partial burial and size up to 9 cm. The in-game distribution is an artistic interpretation. The measured gaps below describe the game only.

| Photo swim | Low before | Low revised | High before | High revised |
| --- | ---: | ---: | ---: | ---: |
| Individuals | 250 | 250 | 590 | 590 |
| Median gap to nearest neighbour | 94 mm | 7 mm | 32 mm | 6 mm |
| Gap below 15 mm | 2% | 70% | 24% | 74% |
| Contact map texel width | 125 mm | 37.5 mm | 62.5 mm | 18.75 mm |
| Full shell mesh in triangles | 10,500 | 9,000 | 64,900 | 53,100 |

Gaps use centre distance in the horizontal plane minus both radii. Low shares a subset of the High positions. The shelf still uses one instanced shell draw and one filtered sample of a single-channel 256² or 512² contact texture. The six photo swim patches now share that map as individual tiles. Shells use the same moving light pattern as the surrounding sand.

See [geometry.csv](geometry.csv) for shape and spacing, and [frames.csv](frames.csv) for measured scene draws and triangles. Run `bun qa/shores-bed.ts` for 1,327 contact checks across both settings, including anemones and fans at deeper targets. Run `bun qa/la-jolla.ts` for the broader coastal checks.

## Reproducing the camera paths

Use La Jolla Shores in daylight with the head torch off. The first [photo subject](https://freediver.dev/#swim-31?subject=0) is the leopard shark. At 30 simulation steps per second, the tracked shot swims forward for 450 steps and samples step 500. The close-up starts from the same subject with tracking off, looks right for 12 steps and down for 11, descends for 40 and swims forward for 95. The zoom eases toward 2.25× from step 82. The still is step 115. The video covers steps 31 through 138. CWT replay frames use the public AIDA demo at 8.00 and 9.73 seconds for 10 m, and 13.60 seconds for 15 m.
