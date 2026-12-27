# Sprint timing pad QA

Pad contact was integrated in `602c1f3`. Tests used the current engine and replay files with the new CMAS pad finish and restoration of the previous wall contact time through 0.9 seconds of the push. The commit contains only the three pose files and three QA files. All measurements are CPU scene-graph samples with no browser, GPU draw or audio.

## Failure and correction

In the competition pool at 90 simulation ticks/s, a fresh 6.2 L beginner releasing Sprint at 39 m coasts until a simulated blackout at 49.45 m after 46.47 s. The mouth landmark used by qa/emergence.ts originally reached 86 mm above the reference surface. The same landmark now stays at least 484 mm below it in that case. A fully trained 6.2 L avatar using the maximum-value gear per slot and default tuning released at 36 m originally spent 9.73 s above the surface before the wall registered. With the revised effort model the same input reaches the pad at 55.69 s with lips 75 mm underwater.

## Checks

- `bun qa/speed-contact.ts` checks the two coasts, a direct restart, two short recoveries, a longer recovery, 2/4/8/16 lengths, live and replay positions at primary and final wall contact, backward seeks, the prior approach and the transition to the next leg. 3,292 frames, 64 touches, maximum deformed fingertip distance 0.74 mm, minimum lip depth at touch 59.9 mm and maximum sampled hip speed 5.76 m/s.
- `bun qa/playback.ts` checks the submerged arrival and completed rise after 0.4 seconds, waterline continuity in between and original non-sprint conditions. 119,536 frames across 72 venues passed.
- `bun qa/pool-motion.ts` checks the underwater touch before the grip, the grip and fingertip positions at the rim after the slide and the existing non-sprint tests. 2,856 frames passed.
- `bun qa/rig-audit.ts '2×50' --strict` checks the blended upper-body mesh in the competition pool. Maximum step change 35.8 mm against a 40 mm limit.
- `bun qa/speed-apnea.ts`, `bun qa/pool-keys.ts` and `bun run typecheck` passed.

These samples use the game’s mouth landmark and ideal water level. They do not measure a player’s perception or prove a hydrodynamic model.
