# First stroke after a wall turn

With a swim button held through Turn the game showed “First stroke queued”. Letting go during the tuck dropped that stroke. The new live stroke controller commits the same single stroke as an explicit tap. A previous-length input expires on contact even if Turn arrives before the next simulation tick. The change covers DNF, DYN and DYNB.

## Deterministic comparison

The paired data in wall.tsv use 75 m Training at site 4, stock kit, 1,100 XP, 300 event practice and a prior 100 m best. This is a trained avatar who can complete the turn. The 90 Hz simulation held the control to 50 m. Turn came immediately or 27 ticks later. After the turn the control either remained held, was released on the first tick to coast, was tapped once, or stayed held for 16 ticks then released during the tuck. At seven seconds all swimmers returned to continuous swimming and completed the surface actions.

| Event | Cycles six seconds after Turn | Metres into length two | Remaining reserve |
| --- | ---: | ---: | ---: |
| DNF | 0 → 1.000 | 5.962 → 5.455 | 67.12 → 66.23 |
| DYN | 0 → 1.173 | 4.791 → 5.547 | 70.14 → 69.31 |
| DYNB | 0 → 1.186 | 4.793 → 5.310 | 70.42 → 69.73 |

This table shows release during the tuck after a 300 ms wall wait. Values compare d34647f with 480c97e. Fin cycle counts include the trailing recovery. The no-fins pull increases drag while the wall push still carries the body. Players can preserve the glide by releasing before Turn.

Both builds returned 24 white results each. All 18 paired controls for continuous hold, tap and coast agreed on finish time, reserve and best glide at recorded precision. The six delayed releases on 480c97e matched the corresponding single taps. The committed qa/pool-keys.ts additionally checks exact distance, reserve and cycle equality after seven seconds, using the live keyboard and touch turn handlers. Its new release assertion failed on the parent build.

TypeScript plus pool-keys, glide, calibration, pool-motion, pool-deck, even-clock and pull-timing passed in the local clone. The comparison used the simulation without sound or a browser.
