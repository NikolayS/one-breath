# California kelp · issue 13

Compared `ade656d` on the left with `8bca0c3` on the right. The two day and night pairs show the revised scene only. The camera position, direction, replay sample and viewport matched across versions.

## What changed

The overlapping strips had made a dense rope of the backlit fronds, especially on Low. Each strip now folds around a spine, with one or two stems, more varied blade spacing and a darker stem. The middle quarter of the mature texture went from 55.8% to 43.4% mean alpha on Low and from 48.1% to 37.1% on High. All four frond masks remained connected at the shader cutoff. See [backlit Cove](line/cove-Low-6m.jpg), [Cove at depth](line/cove-Low-12m.jpg) and the [Casino Point approach](portrait/casino-survey.jpg).

The modeled floats now attach to the rendered segments. In the four 15 m forests, 1,481 of 5,832 underwater float bases had started outside the stipe radius in the static geometry. The largest centerline error was 16.7 mm. All 5,547 new bases were within 0.002 mm. The reduced count accommodates the folds and rock algae within the same vertex limits.

Rock algae now grow in crossed fans and stay anchored on the ledge as the swell passes. The shader check measured zero camera-driven rotation across 12 bearings for the sampled fans and fronds. Thin round stems retain their existing cylindrical shading. Both plants still use one mesh and 16-bit indices.

## Captures

The silent clips below use the same frame rate and dimensions as the original recordings. Playback checks refer to the original files.

- [Orbit sheets](orbit/) cover all 96 line views across the Cove and Casino Point, Low and High, near 6 and 12 m of a 15 m CWT descent. Each half reads left to right from zero yaw in 30° steps.
- [Line](line/) and [swim](swim/) contain selected larger pairs. The translated camera probes move laterally past the plants at fixed depth. Rock close-ups use the actual depth of the ledge.
- [Cove](portrait/cove.mp4) and [Casino Point](portrait/casino.mp4) show a 6 m orbit, a 6 m lateral pass, a 12 m orbit and a 12 m lateral pass, each three seconds. The [Casino Point survey](portrait/casino-survey.mp4) uses the photo swim's real controls from a preset position near 6 m. The outer plants still use a texture at arm's length and fade within 86 cm.
- The [Cove](portrait/cove-day-night.jpg) and [Casino Point](portrait/casino-day-night.jpg) show the garibaldi in daylight and the same view in Low light without it.
- All eight Shores seabed pairs matched byte for byte, including [Low](line/shores-Low.jpg) and [High](line/shores-High.jpg). One of four extra open-water controls differed by at most 2/255 luma on Low at 6 m. No kelp mesh appeared.

## Performance and checks

Muted, isolated headless Chromium on Apple M5 Metal. All three silent clips are 12 seconds at 30 fps and played at 1×. The player reported 5 dropped frames of 360 on the Cove clip and zero on the other two. The encoded files contain all frames. Live rendering was measured separately on Low at 390 × 844 CSS pixels with a 335 × 725 buffer, after 15 warmup frames. These are desktop measurements.

| Site | Old median / p95 | New median / p95 | New max | Intervals over 25 ms |
| --- | --- | --- | --- | --- |
| Cove | 8.3 / 9.4 ms | 8.3 / 9.8 ms | 10.4 ms | 0 / 504 |
| Casino Point | 8.3 / 8.7 ms | 8.3 / 9.3 ms | 10.3 ms | 0 / 505 |

Typecheck and the Bun checks for california-light, la-jolla, catalina-bed, california-benthos, water-light, garibaldi, garibaldi-home, shores-bed and night-teams passed. The separate release run owns full-suite verification. This review covers the underwater vegetation and associated controls. Coast landmark references remain separate.
