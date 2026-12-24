# Deep training pools

All 26 indoor diving venues use individual tile sizes, glaze, light strengths and painted guides in [pools.ts](../src/pools.ts). The depth labels move below the rule where a ledge would split them. The colours, window positions, submerged scenery and room shapes are artistic interpretations. These references inform the game geometry.

- [Deep Dive Dubai](https://www.deepdivedubai.com/about-us) describes 12 viewing windows in the upper 20 m, ladders, park benches and phone booths. The game arranges those windows on three submerged streets. Look left of the line for the bench on the [first descent](https://nikolays.github.io/one-breath/#ascent?site=16&code=CWT&target=10&system=AIDA&at=5&pause=1&view=side).
- [Y-40](https://www.y-40.com/en/y-40-scuba-full-ticket/) lists training platforms at 1.3, 5, 6 and 8 m above the 10 m level. A braced platform stack sits beside the [visitors’ tunnel](https://www.y-40.com/en/y-40-studios-about/). [Deepspot](https://www.scubago.com/en/center/deepspot-739075) inspired the wreck on the lower shelf, with the passage above it.
- [Nemo 33](https://divernet.com/scuba-diving/dining-at-depth-in-brussels/) gets a historical detail from 2017. The Pearl is a white dining sphere at 5 m. The game does not assume it still operates.
- [TODI](https://www.visitberingen.be/todi) is a 36 m wide aquarium. The model uses a single wide basin in place of the central shaft, with schools crossing between the line and the arches. The [Beijing installation](https://news.bjd.com.cn/2026/02/11/11577992.shtml) informs the ice gallery facing a shopping centre window. [Deep Station](https://deepstation.kr/theme/basic/sub/preview.php) provides the depth levels and temple references for the column arcade and trident.

Run `bun qa/deep-pools.ts` to build both detail settings for all indoor basins. It checks the floor and waterline, counts the batched geometry and checks for redundant material draws. The 52 rooms use at most 12 static meshes and 31,296 triangles each. Moving equipment, water and swimmers are separate.

# Competition Pool

The outdoor venue is fictional. Use the long-course pool as a reference for scale, movement, and light. The deep training shafts have separate layouts. This scene does not claim certification or recreate a particular product.

## Geometry and equipment

- The [World Aquatics pool certificate guide](https://www.worldaquatics.com/sites/default/files/fina_swimming_pool_certificate_guide_february_2020_1.pdf) illustrates the eight-lane layout, rope colours, platform height, flag locations and painted targets on pages 8–11. The simulation places the two contact planes at ±25 m. Its eight 2.5 m lanes are centred around the player in lane 4. The T bars sit 2 m from each end, with intermediate crosses at 15 m. The matching marks on the vertical targets sit 30 cm below water. The lane ropes have red ends, contrasting markers at 15, 25 and 35 m and a green, blue and yellow sequence across the pool.
- [Malmsten's Gold PRO specifications](https://malmsten.com/en/downloads/p/racing-lane-lines/racing-lane-line-gold-pro/malmsten-gold-pro-racing-lane-line/2144/2379/1010012) informed the roughly 150 mm disc and 80 mm core diameters. The disc spacing, spokes, colour values, oscillation and wake response are visual approximations. The mesh transitions to a shaded tube with distance.
- The riser, numbered faces, adjustable wedge, handrail, drainage grate, tiles, perimeter and flag cable are original geometry. The deck uses a 73 mm apron and 89 mm rim, shared with the hand tests. The front of the grip stays behind the wall.

## Visual checks

Use the [wall study](critique.html?site=4&code=DYN&mode=Wall&target=100) and [entry study](critique.html?site=4&code=DYN&mode=Entry&target=100). Look for fingers resting on the gutter in portrait, a dark contact under the palm, no duplicate platforms in the distance, and a wake that follows the push. Look up on both lengths to see distorted wall and floor marks beyond the sky window. The underwater reflection traces the tank planes, omitting reflected swimmers and ropes. The air-side mirror includes nearby platforms and floats on higher settings.

Run `bun qa/pool-deck.ts` for divider continuity, geometry budgets and wake timing. Run `bun qa/pool-motion.ts` for hand contact, framing, phase timing and clearance on both walls. See [stroke study](stroke-study.md) for the movement references.
