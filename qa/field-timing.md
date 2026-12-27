# How reliable is a bifins time?

A race can look right on the clock with both legs wrong. In the Panglao group the upgraded avatar on stock trim averaged **13.1% long going down and 13.6% short coming up**. Its total missed by just −1.1% on average. The mean **absolute** total difference was 8.3%. A player can feel those differences while choosing when to stop kicking and how hard to swim back.

## Read the evidence

Run `bun qa/bifin-trials.ts` and `bun qa/paired-returns.ts` for two tab-separated tables. The first exercises controls. The second plays both rhythms from the game's shareable ascent preview. The two previews have identical inputs through first contact. The engine never receives an observed time.

* [Limassol, 2026 AIDA broadcast](https://www.youtube.com/watch?v=TDruA2Ngoug). Eleven dives from the women's CWTB field. Sampled the on-screen race clock and depth at ten-second intervals, bracketing first arrival with the last descent and first rising samples. Two depth checkpoints per attempt are transcribed separately in the data. Totals are approximate. [The meet recap](https://www.molchanovs.com/blogs/latest/world-apnea-2026-depth-world-championships) describes changing weather and current. No measured flow for individual dives is available. Keep the two short turns and three disqualifications visible but separate from the six completed examples. A simulated result does not adjudicate a real dive.
* [Panglao, 2026 AIDA Asian Cup](https://www.youtube.com/watch?v=PacXvUPZsqc). Nine separate post-dive Diveye profiles. Map chart ticks to seconds and measure the deepest bend and the end of the trace. Allow four seconds either side of the bend. The [team report](https://www.molchanovs.com/blogs/latest/molchanovs-athletes-deliver-at-the-aida-asian-freediving-cup-2026) identifies Huang's carbon blades. [Molchanov's report](https://us.molchanovs.com/blogs/latest/alexey-molchanov-new-bifins-freediving-world-record) identifies soft fiberglass blades. Belt weights, trim and drag remain unknown.
* [Vertical Blue 2023](https://events.verticalblue.net/2023/) and [Limassol 2023](https://www.youtube.com/watch?v=drn8JeO9J2Q&t=148s). Two dives by the same athlete at Dean’s Blue Hole and a third by a different athlete in Cyprus. Links in the data jump to individual observations. No broadcast frames or audio are redistributed.

Use the first contact for a plate turn and the actual reversal for a short turn. The return includes the turn. The broadcast may follow a gauge at the wrist or a tracking point on the body. Its lowest point need not coincide exactly with a hand on the plate. Intervals show reading uncertainty. They do not represent official splits or statistical confidence bounds. Total times are estimates too. The two checkpoint columns show simulated depth minus observed depth. An empty cell means an unavailable measurement or an unfinished leg.

## Seven control profiles and two previews

The six initial profiles were recorded before trying a combination. The avatar is experienced in every trial. **Club equipment here is a kit change alone**, unlike the new player in the pool race. Settings are fictional game inputs, never prescriptions for people.

| Input | Difference from shop | White cards out of 18 | Mean signed descent / return error | Mean absolute descent / return error |
| --- | --- | ---: | ---: | ---: |
| Club | Starter kit without tour upgrades | 17 | +12.7% / +1.2% | 13.2% / 15.6% |
| Shop | Upgrades, 6.2 game litres, stock settings | 18 | +7.0% / −15.5% | 8.6% / 18.4% |
| Ballast | Add one kilogram | 18 | −10.8% / −9.2% | 11.4% / 15.3% |
| Reference | Prior full-depth racing configuration | 18 | −13.8% / −5.8% | 13.9% / 14.9% |
| Current | Move all trials to Dean's Blue Hole | 18 | +4.7% / −16.5% | 7.1% / 18.9% |
| Glide | Longer gaps between bursts on return | 18 | +7.0% / −7.8% | 8.6% / 15.0% |
| Combined | Longer gaps and 0.25 kg more ballast | 18 | +1.4% / −5.8% | 6.6% / 14.9% |
| Preview, race | Existing competition replay controls | 18 | +3.6% / −7.6% | 7.1% / 14.6% |
| Preview, relaxed | Same descent then spaced taps | 18 | +3.6% / +11.1% | 7.1% / 16.5% |

For each completed example, average the percentage difference from the midpoint of each interval. A negative value means faster. The club row uses its 17 finishes for both legs. The full table also includes its failure. The venue swap changes more than current and cannot isolate real conditions.

The combined profile is exploratory. It was chosen after looking at this group. Freeze all inputs, including the two existing public paces, before comparing any further swimmers. There is no single best swimmer or gear preset. In Limassol in 2026 the race preview spent 18.3% less time on the six returns than the swimmers did. Relaxed reduces the signed difference to −1.2%. At Panglao the same relaxed preview is 14.2% long. Preserve that range instead of setting a universal speed from a mixed average.
