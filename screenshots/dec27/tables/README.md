# Blue Hole · table corals

The bright outline used to continue to the back of each plate. This made some colonies look suspended, even where they intersected the wall. The revised tables turn down into the rock. The growing edge catches more light than the sheltered rear. The rock just below the joint receives a soft shadow through its existing vertex lighting.

The seeded root positions stay fixed. Within a stand the plates vary in width, reach and heading, with different slopes between stands. The rendering uses the existing game textures, shader noise and procedural meshes.

## Matched views

The original game at `08013a9c` is on the left throughout. The revision is on the right. These are local renders of a daylight 20 m CWT session at Dahab. The review uses the game canvas without menus. All motion is at normal speed, with no audio.

- [Surface](surface.jpg) shows matching crops from the swimmer's camera, first High and then Low.
- [Descent](descent.jpg) shows the full game view at 4, 10 and 16 m on both settings.
- [Wall](wall.jpg) is a closer geometry check. A diagnostic camera looks at the wall from 3.9, 6.9 and 14 m with the swim detail active. Those close viewpoints are outside a surface swim.
- [High approach](swim-high.mp4) and [Low approach](swim-low.mp4) run for 6.5 seconds each at 24 fps. The swimmer's hands pass in front of the reef.

The outer plates still overhang the stone. The Low silhouettes retain straight segments and steeply angled close-ups can still stretch individual patches of grain.

## Photographic checks

The [Blue Hole wall at 2 m](https://snorkeling-report.com/spot/snorkeling-blue-hole-dahab/) in a guide updated September 2023 shows a broken cover of small colonies and bare patches of rock. A [Blue Hole photograph from January 2013](https://commons.wikimedia.org/wiki/File:Coral_(Red_sea).jpg) shows overlapping shelves. A [Dahab photographer's January 2019 colony and detail views](https://www.reef2reef.com/threads/wild-table-coral-red-sea-id.540432/) show pale upturned tips around a ragged edge, indentations, and shade under the projecting front. These references informed the forms. The last source does not establish a Blue Hole location or a confirmed species. No reference photograph was used as game art.

## Verification

At a 20 m target, all 403 High and 88 Low table meshes intersected the rock both before and after, in the swim and line detail states. This was a CPU triangle check before shader displacement. The median downward angle of the forward axis changed from 22.5° to 13.4° High and from 25.8° to 15.9° Low. At 10, 20, 40 and 60 m targets, both levels retained the same colony roots, types, geometry counts and all non-table transforms.

At a 40 m target the ordinary reef test's share of shallow rays meeting live cover first changed from 49% to 46% High and from 27% to 26% Low. The test now also checks that actual plate edges cross the rock over some width, that shaded backs have less light than exposed tips, and that narrow and broad proportions both occur. The old mesh failed the lighting check.

`bun run typecheck`, `bun qa/plate-coral.ts`, `bun qa/reef-fish.ts`, `bun qa/arch.ts`, `bun qa/red-sea.ts` and `bun qa/living-reef.ts` with `1 High`, `1 Low`, `24 High`, `45 Low`, `garden High` and `garden Low` passed.

Each plate still has 14, 20 or 52 triangles. With automatic quality changes disabled, 201 matched views per setting had equal camera positions, directions, FOV, zoom, time, dive depth and render dimensions. Program counts stayed fixed. Changes to bounds occasionally moved a batch across the frustum. High varied by at most one draw in either direction in six frames and by −416 to +924 triangles across all frames. Low retained the same draw counts and varied by at most 20 triangles.

## Cost

A separate Bun CPU check reran only the static rock shading on the 20 m scene. It restored the source light arrays outside the timer, alternated order and kept 32 pairs after eight warm-up pairs. High medians went from 1.07 to 2.39 ms (+1.31 ms median paired change), Low from 0.31 to 0.51 ms (+0.19 ms). The shadow work runs once during construction.

The [timings](timings.csv) cover 24 pairs in muted headless Chromium, with local assets, one browser at a time and no concurrent rendering scheduled. A is before and B is revised. For each setting and route, six fresh-context pairs alternate AB and BA. At each viewpoint six warm-up frames precede twelve timed frames, each including a synchronous one-pixel WebGL readback. The table shows the median of the run medians, in milliseconds. Parentheses give the median of the paired differences.

| Setting | Swimmer, five views | Wall, six views | Descent, seven depths | First synchronized view |
|---|---|---|---|---|
| High, 1280 × 720 viewport | 2.73 → 2.75 (+0.02) | 2.20 → 2.12 (−0.05) | 2.80 → 2.80 (0.00) | 795 → 793 (−9.5) |
| Low, 896 × 504 viewport | 1.50 → 1.50 (+0.03) | 1.20 → 1.20 (0.00) | 1.40 → 1.40 (0.00) | 591 → 599 (+20.8) |

The last column pools both routes per setting and starts at scene construction. All pairs and first launches are included. The first High pair took 2116 and 1046 ms. Low paired changes ranged from −47 to +53 ms with eight slower revisions out of twelve. A Low startup cost remains possible. Timing variation and process warm-up limit these local comparisons. The test does not estimate phone frame rates.

In the CSV, build, prepared and first are cumulative timings from scene construction. Native covers the swimmer or descent views, wall covers the diagnostic subset of Swim and is unused on Line, and worst is the highest retained frame time on the route. Timing fields are milliseconds.

## Reproducing the views

Use `#float-1`, a 20 m target, daylight and a 1216 × 684 viewport at DPR 1 for the stills. High rendered at 1216 × 684 and Low at 1045 × 588. The descent used the elite CWT training profile, an assisted hold at 30 Hz and the first frame reaching each labeled depth.

For the surface crops set the swimmer's x, z, heading and camera pitch in metres and radians to `(-3.7, 5.5, -0.63, 0.29)`, `(0.5, 9, 0, -0.15)`, `(-6, 7.6, -0.72, -0.1)` and `(0.5, 9, 0, -0.15)` in row order. Allow the shallow grain to load first. Diagnostic eye and aim pairs at 54° vertical FOV follow.

| Depth | Eye | Aim |
|---|---|---|
| 3.9 m | −5, −3.9, 7 | −6.1, −4.8, 9.85 |
| 6.9 m | −7.5, −6.9, 0.1 | −11.2, −6.1, 1.2 |
| 14 m | −4.5, −14, 2.9 | −11.4, −13, 3 |

The clips start in first-person swim mode at the buoy. After 75 idle updates, set scene time to 12, apply one `rotate(.69/.006,-.2/.005)` input, and swim forward at 24 Hz. The comparisons show updates 36–191 inclusive, starting at index zero. Capture widths were 960 px High and 743 px Low per side, reduced evenly for review.
