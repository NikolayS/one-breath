# Bifins · an independent check on two more meets

[Try a 15 m dive](https://freediver.dev/#surface-0?code=CWTB&target=15) · [Physics change](https://github.com/NikolayS/one-breath/commit/ff52078) · [Checks](https://github.com/NikolayS/one-breath/tree/ff52078/qa/bifin-response.ts)

In the first 15 validation dives the avatar went too deep early, then lost too much speed in the passive part of the descent. Now the thrust of the flutter kick falls off with water speed. The moving legs still use reserve. Drag eases as the arms settle and the diver coasts. A second change forecasts the cost of tagging the plate when a late response to a low reserve warning could start a tag instead of an early turn.

| Entry | Turn short | Return |
|---|---|---|
| ![Bifins after entry](live-webkit-flutter-entry.jpg) | ![Rotation beside the line](live-webkit-flutter-early.jpg) | ![Ascent and glide cue](live-webkit-flutter-rise.jpg) |
| [Desktop](live-chromium-flutter-entry.jpg) | [Desktop](live-chromium-flutter-early.jpg) | [Desktop](live-chromium-flutter-rise.jpg) |

Both muted sessions used the deployed `ff52078` bundle at 1×. Release at 2.1 m, tap, resume, request an early turn at 8 m and do the surface protocol. The 15 m target stayed in place. Both swims earned a yellow card for 8.1 m. Chromium took 16.66 s and [WebKit](live-webkit-flutter-finish.jpg) 16.74 s. These are browser runs on a computer. The input checks also exercise individual strokes, glides and reversals at 30, 60, 90 and 120 Hz.

## What changed in the original groups

[First 23 dives](trials.tsv) · [18 full dive previews](previews.tsv) · [15 further swims](additional.tsv) · [Preview results](race.tsv) · [103 points](depth.tsv) · [Original readings](../holdout.md)

The second group informed this change. With the combined inputs the mean absolute miss at the first visible depth fell from 4.29 to 1.89 m. Thirteen of 15 started ahead of the reading, with a mean signed difference of +1.75 m. Across 103 readings the error went from 6.00 to 5.78 m. These are averages per reading. Both groups were already known when the changes were made.

## Two further checks

The control profiles were fixed at [af72a45](https://github.com/NikolayS/one-breath/commit/af72a45). The revised game was committed at [ff52078](https://github.com/NikolayS/one-breath/commit/ff52078) before opening either new set of readings. The runs below change no setting for a particular swimmer. Each row is a simulated avatar, independent of the named swimmer. A failed game run says nothing about that athlete's result.

Read each pair as **before → after**. Timing columns give mean absolute percentage differences from broadcast midpoints or observed total times. Return includes time at the plate. Depth columns give the first absolute difference and the mean absolute difference over the whole dive, averaged with one vote per swimmer. They include only completed games. The full tables keep the failures. A simulated swimmer already at the surface scores zero metres for subsequent readings.

### Roatán · CMAS 2023

[24 swimmers and 238 readings](roatan/) · [Previous runs](roatan/old-trials.tsv) · [Revised runs](roatan/new-trials.tsv) · [Previews](roatan/new-preview.tsv) · [Depth errors](roatan/new-points.tsv)

| Preset | Finished | Down % | Back % | Total % | First depth error (m) | All depths (m) |
|---|--:|--:|--:|--:|--:|--:|
| club | 23 | 14.10 → 11.90 | 11.97 → 11.96 | 8.19 → 7.44 | 2.44 → 3.34 | 7.74 → 7.36 |
| shop | 24 | 9.90 → 8.76 | 18.37 → 18.37 | 8.58 → 8.76 | 2.35 → 2.77 | 8.01 → 8.47 |
| ballast | 24 | 11.32 → 9.01 | 14.20 → 14.20 | 12.54 → 11.20 | 3.19 → 2.51 | 11.93 → 10.55 |
| reference | 24 | 13.86 → 10.85 | 12.47 → 12.47 | 12.35 → 10.89 | 3.46 → 2.49 | 12.68 → 10.88 |
| current | 24 | 8.39 → 7.78 | 19.37 → 19.37 | 9.69 → 9.70 | 2.45 → 2.70 | 8.61 → 8.90 |
| glide | 24 | 9.90 → 8.76 | 13.46 → 13.43 | 7.15 → 7.10 | 2.35 → 2.77 | 6.88 → 7.19 |
| combined | 24 | 7.02 → 6.75 | 12.75 → 12.74 | 7.77 → 7.60 | 2.52 → 2.68 | 7.07 → 7.21 |
| race | 24 | 7.82 → 7.24 | 12.92 → 12.92 | 7.30 → 7.35 | — | — |
| relaxed | 24 | 7.82 → 7.24 | 13.05 → 13.04 | 8.49 → 8.17 | — | — |

The combined profile gained slightly in timing but lost ground on depth. Its first depth bias shifted from +1.27 to −1.44 m. Both versions had one unsuccessful game attempt on club equipment. The early 16 m reading at eight seconds remains in the data. The underlying observations explain its uncertainty.

### Ajaccio · AIDA 2024

[22 swimmers and 239 readings](ajaccio/) · [Previous runs](ajaccio/old-trials.tsv) · [Revised runs](ajaccio/new-trials.tsv) · [Previews](ajaccio/new-preview.tsv) · [Depth errors](ajaccio/new-points.tsv)

There is no Ajaccio venue in the game. These trials use Villefranche, a French Mediterranean proxy, with the same presets. The first displayed depths are well after entry. Across both new groups the race preview can still miss a return by more than 35%. A good total does not establish a match to the actual movement.

| Preset | Finished | Down % | Back % | Total % | First depth error (m) | All depths (m) |
|---|--:|--:|--:|--:|--:|--:|
| club | 22 | 14.42 → 12.17 | 13.04 → 13.03 | 10.45 → 9.91 | 2.35 → 1.52 | 9.22 → 8.64 |
| shop | 22 | 10.27 → 9.66 | 18.08 → 18.08 | 9.31 → 9.47 | 4.14 → 2.00 | 7.44 → 7.07 |
| ballast | 22 | 13.84 → 10.79 | 15.07 → 15.07 | 13.31 → 11.90 | 5.15 → 2.45 | 9.52 → 7.83 |
| reference | 22 | 16.65 → 12.88 | 14.04 → 14.04 | 13.42 → 11.84 | 5.39 → 2.62 | 10.18 → 8.22 |
| current | 22 | 9.33 → 9.06 | 18.92 → 18.92 | 10.17 → 10.16 | 4.28 → 2.06 | 7.28 → 6.99 |
| glide | 22 | 10.27 → 9.66 | 15.09 → 15.09 | 9.07 → 9.00 | 4.14 → 2.00 | 7.72 → 7.32 |
| combined | 22 | 8.60 → 8.49 | 14.34 → 14.33 | 9.44 → 9.26 | 4.36 → 2.09 | 7.15 → 6.85 |
| race | 22 | 8.83 → 8.25 | 13.62 → 13.62 | 10.05 → 9.61 | — | — |
| relaxed | 22 | 8.83 → 8.25 | 19.15 → 19.17 | 10.16 → 10.53 | — | — |

### Repeat

From a source checkout at [2109822](https://github.com/NikolayS/one-breath/tree/2109822) with dependencies installed, use the download path of the JSON file.

```sh
bun qa/bifin-validation.ts --field=/path/to/roatan.json
bun qa/bifin-validation.ts --field=/path/to/roatan.json --points
bun qa/bifin-validation.ts --field=/path/to/roatan.json --preview
bun qa/bifin-validation.ts --field=/path/to/ajaccio.json --proxy=22
```

The older run used [2bb0eb4](https://github.com/NikolayS/one-breath/tree/2bb0eb4) with the same external-file reader. The named `current` profile always uses site 0. The two preview series run the game's two AIDA preview paces for parity with the first two groups. Observed depths, reference clocks and identities come from public results and graphics. Unknown tracking delay, turn windows, water, equipment, selection and individual differences all affect the errors. No motion or audio from broadcasts is included.
