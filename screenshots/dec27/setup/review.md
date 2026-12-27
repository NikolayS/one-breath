# First play, file transfer and entry

A shallow daylight dive without a head torch can skip its lighting calculations. On this Mac, Sharm High reached play sooner in all four fresh pairs and all four pairs with the game files already cached but new shader text. **The difference persisted with zero bytes transferred during startup.** Molokini’s fresh medians also improved. Its Low return median increased 1.45 ms, with two faster and two slower pairs.

## First play

The figures are median milliseconds from navigation to a ready HUD with the loading cover gone. Each cell compares 79634f1 → 5c61522 across four alternating pairs. Parentheses count pairs in which the candidate was earlier.

| Site | Quality | Fresh files and shaders | Cached files, fresh shaders | Return visit |
| --- | --- | ---: | ---: | ---: |
| Sharm | High | 3976 → 3804 (4/4) | 4042 → 3901 (4/4) | 673 → 656 (3/4) |
| Sharm | Low | 3037 → 2666 (3/4) | 2732 → 2661 (4/4) | 581 → 577 (3/4) |
| Molokini | High | 2825 → 2778 (3/4) | 2834 → 2769 (3/4) | 689 → 661 (3/4) |
| Molokini | Low | 2576 → 2494 (3/4) | 2386 → 2318 (3/4) | 545 → 547 (2/4) |
| Es Vedrà | High | 2816 → 2813 (2/4) | 2809 → 2742 (3/4) | 638 → 624 (3/4) |
| Es Vedrà | Low | 2668 → 2383 (3/4) | 2360 → 2148 (3/4) | 534 → 537 (2/4) |

The two builds’ ranges overlap in each group. Sharm High had a median paired reduction of 154 ms fresh and 142 ms with files cached and fresh shaders. Its first animation callback after readiness also came sooner in all eight pairs, with fresh medians of 3983 → 3809 ms. Low varied considerably. One fresh Sharm candidate timed out before a successful retry, and the completed pairs ranged from 1033 ms faster to 609 ms slower. These samples support an improvement on this machine, without establishing a guaranteed saving or ruling out occasional regressions.

## What took the time

Graphics setup starts just before the game creates its shared renderer. It ends when the game’s existing one-pixel read returns after the first full scene draw. This wall time includes CPU work, asynchronous shader preparation, driver waits and any concurrent asset requests.

| High quality | Fresh graphics setup (ms) | File-preloaded graphics setup (ms) | Candidate HTML, CSS and JS available (ms) | Candidate file request union (ms) |
| --- | ---: | ---: | ---: | ---: |
| Sharm | 3793 → 3619 | 3842 → 3719 | 16.2 | 22.0 |
| Molokini | 2648 → 2594 | 2662 → 2579 | 16.2 | 19.0 |
| Es Vedrà | 2641 → 2637 | 2617 → 2568 | 13.1 | 16.6 |

The right two columns cover fresh local HTTP. The request union counts overlapping file requests once. At Sharm the last response finished about 487 ms into startup, but only about 3.6 ms of active requests overlapped scene construction and preparation. Later texture requests account for the difference. In the separate control, all 48 preloaded visits transferred zero bytes after navigation. Sharm High’s median paired graphics reduction was 159 ms fresh and 126 ms preloaded.

The Sharm High candidate spent 110 ms placing residents and 43 ms on living coral. Linking had already started during those calls. Es Vedrà High spent 142 ms painting its island during preparation, compared with 175 ms at Molokini. These are medians of overlapping phases. The longest pre-ready main-thread task at Sharm High grew from a median 1460 to 1603 ms, even though readiness came sooner. Driver synchronization can occupy the main thread.

All 48 fresh default-route visits transferred five images associated with opening the menu and the default site. Dean’s photo, coast0 and three destination atlases total **2,470,500 body bytes**. The candidate’s full uncompressed body totals were 8,562,837 bytes at Sharm and 7,718,469 each at Molokini and Es Vedrà. The HTML preloads Dean’s. The app initializes the default menu before processing a shared link. Deferring those initial assets on direct dive links merits a separate test. No menu behavior or network delivery was changed here.

## Water entry

Twelve candidate dives covered three sites, both qualities and fresh and return visits. The visible countdown responded 6.4–14.2 ms after Space. No interval exceeded 16.8 ms. The largest individual run p90 was 10.0 ms through entry, 10.1 ms during the crossing subset and 10.0 ms in steady descent. The maximum was 10.4 ms in each window. The 731 crossing intervals overlap the 3340 entry intervals. Steady descent to 8 m contributed 7477 intervals. Each High dive linked an eye-mist program 1.55–1.72 s before countdown release. No new program linked during these measured descents.

An initial Low Molokini return timed out. Its retry ended above the load ceiling at 5.111. Both fresh attempts and that return are retained outside the twelve-dive summary. A separate complete pair peaked at 3.646. Entry results use that pair. The preceding startup table uses a separate series, whose highest sampled load was 4.553 on 10 logical cores.

## Scope and data

Chromium 147.0.7727.15, headless and muted, Metal on Apple M5. High rendered at 1280 × 720. Low used a mobile viewport of 390 × 844 at 2× with a 335 × 725 buffer. Results describe desktop rendering and local, uncompressed HTTP. Public download speed, physical phones and rare stalls remain open.

[Timing medians](timings.csv) · [Paired measurements](pairs.csv) · [Phases](phase-medians.csv) · [File census](asset-census.csv) · [Entry checks](entry-checks.csv) · [All attempts](attempts.csv) · [Method](method.md)
