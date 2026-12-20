# Competition Pool

The outdoor venue is fictional. Use the long-course pool as a reference for scale, movement, and light. The deep training shafts have separate layouts. This scene does not claim certification or recreate a particular product.

## Geometry and equipment

- The [World Aquatics pool certificate guide](https://www.worldaquatics.com/sites/default/files/fina_swimming_pool_certificate_guide_february_2020_1.pdf) illustrates the eight-lane layout, rope colours, platform height, flag locations and painted targets on pages 8–11. The simulation places the two contact planes at ±25 m. Its eight 2.5 m lanes are centred around the player in lane 4. The T bars sit 2 m from each end, with intermediate crosses at 15 m. The matching marks on the vertical targets sit 30 cm below water. The lane ropes have red ends, contrasting markers at 15, 25 and 35 m and a green, blue and yellow sequence across the pool.
- [Malmsten's Gold PRO specifications](https://malmsten.com/en/downloads/p/racing-lane-lines/racing-lane-line-gold-pro/malmsten-gold-pro-racing-lane-line/2144/2379/1010012) informed the roughly 150 mm disc and 80 mm core diameters. The disc spacing, spokes, colour values, oscillation and wake response are visual approximations. The mesh transitions to a shaded tube with distance.
- The riser, numbered faces, adjustable wedge, handrail, drainage grate, tiles, perimeter and flag cable are original geometry. The deck uses a 73 mm apron and 89 mm rim, shared with the hand tests. The front of the grip stays behind the wall.

## Visual checks

Use the [wall study](critique.html?site=4&code=DYN&mode=Wall&target=100) and [entry study](critique.html?site=4&code=DYN&mode=Entry&target=100). Look for fingers resting on the gutter in portrait, a dark contact under the palm, no duplicate platforms in the distance, and a wake that follows the push. Look up on both lengths to see distorted wall and floor marks beyond the sky window. The underwater reflection traces the tank planes, omitting reflected swimmers and ropes. The air-side mirror includes nearby platforms and floats on higher settings.

Run `node qa/pool-deck.mjs` for divider continuity, geometry budgets and wake timing. Run `node qa/pool-motion.mjs` for hand contact, framing, phase timing and clearance on both walls. See [stroke study](stroke-study.md) for the movement references.
