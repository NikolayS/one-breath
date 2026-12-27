# CWTB split estimates from competition depth traces

The [AIDA Asian Freediving Cup, day 9 men's broadcast](https://www.youtube.com/watch?v=PacXvUPZsqc) shows individual Diveye depth traces after the results. These nine athletes each completed a different CWTB dive at the same competition in Panglao, Bohol, Philippines on 22 July 2026. None are the two Arnaud Jerald examples in the existing QA sample. The [event](https://www.aidainternational.org/Events/EventDetails-4932), [daily results](https://freediveranking.com/events/6976e6ab7a671899c66d7ee9/2026-07-22?day=2026-07-22) and [organizer’s recap](https://asianfreedivingcup.com/2026/07/26/aida-asian-freediving-cup-2026-final-rankings-and-awards/) provide context. All nine are accepted white cards. All used paired fins. Michael Wai Yin Sung visibly used white blades. The [sponsor recap](https://www.molchanovs.com/blogs/latest/molchanovs-athletes-deliver-at-the-aida-asian-freediving-cup-2026) identifies Hua Yang Huang’s PRO Hyper Bifins X Carbon, and [the athlete’s team](https://us.molchanovs.com/blogs/latest/alexey-molchanov-new-bifins-freediving-world-record) identifies Alexey Molchanov’s soft PRO Hyper Bifins X Fiberglass. Weights and the remaining fin models are unknown.

For each trace, down runs from the chart’s zero to the deepest point. Return runs from there through the rest of the turn to the end of the trace. This is a proxy for first contact. A hand on the plate may precede the tracked bottom by a few seconds. All three columns are approximate seconds. The chapter links show the live dives and the second links point to the individual graphs. Numerical video timestamps are nominal public preview sample locations in seconds, with some imprecision in seeking.

| Athlete and dive | m | Down | Return | Total | Live turn around | Graph samples |
|---|---:|---:|---:|---:|---:|---|
| [Hailong Luo](https://www.youtube.com/watch?v=PacXvUPZsqc&t=18780s) | 51 | 50 | 55 | 105 | 18900 | [19030–19070](https://www.youtube.com/watch?v=PacXvUPZsqc&t=19050s) |
| [Alexander Chapple](https://www.youtube.com/watch?v=PacXvUPZsqc&t=15300s) | 72 | 74 | 59 | 133 | 15450 | [15620–15630](https://www.youtube.com/watch?v=PacXvUPZsqc&t=15620s) |
| [Jeffry Nathaniel Salim](https://www.youtube.com/watch?v=PacXvUPZsqc&t=15660s) | 80 | 82 | 72 | 154 | 15810 | [15970](https://www.youtube.com/watch?v=PacXvUPZsqc&t=15970s) |
| [Michael Wai Yin Sung](https://www.youtube.com/watch?v=PacXvUPZsqc&t=13860s) | 81 | 89 | 99 | 188 | 14020 | [14230–14240](https://www.youtube.com/watch?v=PacXvUPZsqc&t=14230s) |
| [Quest Henkart](https://www.youtube.com/watch?v=PacXvUPZsqc&t=11160s) | 90 | 79 | 70 | 149 | 11310 | [11480–11530](https://www.youtube.com/watch?v=PacXvUPZsqc&t=11500s) |
| [Yifan (Ivan) Zhang](https://www.youtube.com/watch?v=PacXvUPZsqc&t=8940s) | 92 | 88 | 91 | 179 | 9090 | [9290–9300](https://www.youtube.com/watch?v=PacXvUPZsqc&t=9290s) |
| [Martin Ruman](https://www.youtube.com/watch?v=PacXvUPZsqc&t=3660s) | 100 | 95 | 124 | 219 | 3830 | [4070–4080](https://www.youtube.com/watch?v=PacXvUPZsqc&t=4070s) |
| [Hua Yang Huang](https://www.youtube.com/watch?v=PacXvUPZsqc&t=6540s) | 112 | 108 | 133 | 241 | 6715 | [6980](https://www.youtube.com/watch?v=PacXvUPZsqc&t=6980s) |
| [Alexey Molchanov](https://www.youtube.com/watch?v=PacXvUPZsqc&t=7020s) | 129 | 122 | 151 | 273 | 7220 | [7490–7530](https://www.youtube.com/watch?v=PacXvUPZsqc&t=7500s) |

## Reproduction and precision

I viewed the AIDA broadcast’s public 320 × 180 silent preview tiles at 10 s intervals, identified each athlete, direction change, surface, outcome, and subsequent profile. The 10 s interval locates the **chart**, whose continuous horizontal axis provides finer time resolution. I averaged luminance in repeated static charts, used only the individual blue trace on the single-athlete panel, and measured the x coordinates below. For the individual Luo trace, the dimmer comparison line underneath is not the blue trace being measured. The horizontal grid has 15 s intervals. Multiplying the count by 15 and mapping the right endpoint reproduces visible race clocks, including the separate 273 s and 241 s records below. The nominal starts in the schedule are irrelevant to elapsed time.

Using x coordinates relative to each 320 px tile, seconds = 15 × intervals × (x – first tick) / (last tick – first tick). Rounded down and total separately to nearest second, then subtracted to get return. The deepest trace point uses the midpoint of its widest x extent on the last illuminated row, and the end uses the rightmost near-surface trace pixel. For these previews I used brightness > 58 / 255 on the grayscale chart. Moving the cutoff to 55 or 65 changes most readings by less than 1 s and the 129 m endpoint by about 1.7 s. Last digits should not be taken literally. The chart provides about 0.75–1.68 s per horizontal pixel. Allow roughly ±3–4 s for the bottom, ±2 s for the endpoint, and several seconds for the computed return. There can also be systematic camera, hand-to-body or clock offsets. These are approximate chart-derived observations from a single meet and camera system. They cannot establish a first-touch timestamp or a measured tag delay.

| Athlete | First and last tick x | Intervals | Bottom x | End x |
|---|---|---:|---:|---:|
| Luo | 68.5–248.5 | 9 | 135.5 | 208 |
| Chapple | 68.5–248.5 | 10 | 157 | 228 |
| Salim | 68.5–249 | 12 | 150.5 | 223 |
| Sung | 68.5–248.5 | 14 | 145 | 230 |
| Henkart | 70–248.5 | 11 | 155.5 | 231 |
| Zhang | 70–248.5 | 13 | 150.5 | 234 |
| Ruman | 70–249 | 16 | 141 | 233 |
| Huang | 70–249 | 17 | 146 | 239 |
| Molchanov | 70–249 | 20 | 143 | 233 |

As cross-checks, the [129 m replay](https://www.youtube.com/watch?v=L9iLuZUDgww&t=145s) shows the diver just above the plate at approximately 2:01 elapsed. In a [second edit](https://www.youtube.com/watch?v=wLX9UkKxgQQ&t=240s), he rotates at 2:02. The [reported duration](https://aif.ru/sport/person/riskoval-zhiznyu-rossiyskiy-fridayver-molchanov-ustanovil-mirovoy-rekord) is 4:33. The [112 m replay](https://www.youtube.com/watch?v=sP5l_qPTFk8&t=155s) shows Huang still descending at 1:42, at the plate at 1:47, ascending by 1:52. The clock freezes at 4:01. Earlier dives at 112 m by Huang were unsuccessful. The valid one is the final men’s day. These are the same dives as the charts, not additional samples.

In the [daily results](https://freediveranking.com/events/6976e6ab7a671899c66d7ee9/2026-07-22?day=2026-07-22), Lin Po Chun completed 95 m but I saw no individual chart in the 10 s previews. Chunyi Wan was disqualified and Shaoyu Wang turned short without a tag. None of these three enters the nine-dive table.

## Other competitions, separate video estimates

- [Marianna Gillespie, 95 m CWTB at the 2023 AIDA Worlds in Limassol](https://www.youtube.com/watch?v=drn8JeO9J2Q&t=148s) — roughly **96 / 77 / 173 s**. Successful, [gold](https://www.deeperblue.com/aida-depth-world-championship-2023-day-3-two-continental-six-national-cwtb-records-set/). Public 2 s samples of the athlete’s video show the dive clock starting around clip 54 s. At clip 150 s, her hand is at the plate and the display reads roughly 1:36 at 95 m. At 152 s she is rotating and the camera depth briefly reads 97 m. She surfaces around 227 s, with final clock roughly 2:53 and a white card later. Estimate ±2 s on descent, ±2 s on total. Bifins, specific model unknown.
- [Alenka Artnik, 109 m CWTB](https://www.youtube.com/watch?v=XHiHfdnbwhc&t=200s) — roughly **109 / 103 / 212 s**. Successful [Vertical Blue 2023 day 6](https://events.verticalblue.net/2023/) in Dean’s Blue Hole, Bahamas. Event clip’s 5 s samples show her head-down around 109 m at clip 200 s, clock 1:48, and moving up by clip 205 s, clock 1:53. Published clip description gives 3:32 total. The tiny frozen overlay appears about 2 s higher. Allow ±3–5 s. White paired fins, specific model unverified.
- [Alenka Artnik, 111 m CWTB](https://www.youtube.com/watch?v=uJlcVT6RN1U&t=190s) — roughly **115 / 106 / 221 s**. Related repeat by the same athlete at [Vertical Blue 2023 day 9](https://events.verticalblue.net/2023/). Public 5 s samples show her reaching at clip 190 s, around 1:55 elapsed, moving upward at 195 s. The [published time](https://www.slovenia.info/sl/novinarsko-sredisce/novice/24644-alenka-artnik-se-naprej-premika-mejnike-potopila-se-je-do-111-metrov) is 3:41, with the overlay appearing about 2 s higher. Allow ±3–5 s.
- [Camila Jaber, 82 m CWTB](https://www.youtube.com/watch?v=KbMUwmx5fZ4&t=108s) — exclude. The athlete’s clip has a frozen clock. Apparent submersion at 24–26 s, plate 110–112 s and surfacing around 195 s imply a total near 170 s. The [reported day 9 time](https://encadena.mx/quintanarroense-rompe-record-nacional-en-apnea-deportiva/) is 160 s. [Vertical Blue 2022 results](https://events.verticalblue.net/2022/) show two clean 82 m dives on days 7 and 9. The clip does not safely identify which one.
