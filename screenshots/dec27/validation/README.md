# Timing trials · December 27

[Play One Breath](https://freediver.dev/) · [Validation tasks](https://github.com/NikolayS/one-breath/issues/64)

## Five training dives

[Corrected leg times](splits.tsv) · [Test code](https://github.com/NikolayS/one-breath/blob/1f3ae4f/qa/competition-splits.ts) · [Sled sources](sled-sources.md)

This table supersedes the [earlier splits](../discipline/splits.tsv) for the December 27 build. On July 15, 2003, Tanya Streeter recorded 72 s down and 120 s back at 113 m. On July 17 she recorded 76 s and 124 s at 117 m. The old 113 m row used the later times. The new table includes the full five-dive sequence. Treat those five attempts as one athlete.

The six tests per swim include separate runs in starter equipment and upgraded items with stock settings. The avatar keeps its experience in both. All 90 attempts are shown, including the three failures. A blank result means the leg or attempt was incomplete. The engine has no access to the target times. [Original 66 total times](../discipline/times.tsv) reproduced byte for byte on this build.

These are measurements of a game. Its simulated breathing, limits, equipment and conditions do not predict a real diver’s performance.

## Two splits can hide inside a good total

[Control profiles and method](https://github.com/NikolayS/one-breath/blob/af72a450b3ed3c962c3fc6c21a8c7e1de56ef3ad/qa/field-timing.md) · [23 initial observations](bifins.tsv) · [Paired previews](paired.tsv) · [Panglao chart notes](bifin-field.md)

The seven input profiles and two replay rhythms were [frozen](https://github.com/NikolayS/one-breath/commit/af72a450b3ed3c962c3fc6c21a8c7e1de56ef3ad) before opening [a different set of 15 swimmers](holdout.md). This second set comes from different sessions at the same two venues. All 105 trials finished. The first set includes one simulated failure, 14 simulated short turns, and all three observed disqualifications.

| Second group | Descent | Return including turn | Total |
| --- | ---: | ---: | ---: |
| Starter kit | 13.9% | 12.9% | 13.1% |
| Upgraded gear | 8.8% | 10.0% | 5.9% |
| Extra ballast | 11.7% | 7.8% | 8.3% |
| Legacy test kit | 14.7% | 8.3% | 8.1% |
| Different venue | 7.5% | 10.9% | 6.0% |
| Longer glides | 8.8% | 7.9% | 7.3% |
| Combined trial | 6.5% | 8.6% | 6.4% |
| Race preview | 7.0% | 7.6% | 6.3% |
| Relaxed preview | 7.0% | 23.0% | 14.0% |

These are mean absolute percentage errors against estimated split midpoints. On the 55 m and 80 m swims the same race preview was 20.6% faster and 15.2% slower respectively. The [103 intermediate points](checkpoints.tsv) reveal something the totals miss. At the first available sample, the combined avatar was deeper than the swimmer in 14 of 15 trials. Across those 15 first samples it averaged 4.23 m too deep. The other 88 points are correlated with them. The first kicks deserve another look. The sample size is still 15.

Run `bun qa/bifin-validation.ts` for [the second group](validation.tsv), add `--preview` for [the two rhythms](validation-previews.tsv), or `--points` for depth at each visible time. Times and depths come from the [original observations](holdout.md). When an avatar finished before the last reading its depth is zero. Game coefficients, unknown equipment, selection and measurement uncertainty limit all these comparisons.

## Fresh player trials

[Surface protocol](finish) · [Speed and lift bag](wall)

## Bifins and block starts

[Flutter kick and two new meets](flutter/) · [CMAS speed starts and touch timing](block/)
