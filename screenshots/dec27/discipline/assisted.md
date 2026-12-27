# Assisted returns, 480c97e to 9177bec

Run `bun qa/assisted.ts` for the in-game comparison. The two tables preserve a wider set of runs from the original and revised physics.

The reference rows use the existing qa/attempt.ts competition script, 90 Hz, immediate turn, held input. No site, athlete or target modifiers were added. The response to a release and to a different belt weight is covered separately by qa/assisted.ts.

| Code | m | Reference s | Before s | After s | New error |
| --- | ---: | ---: | ---: | ---: | ---: |
| SKA | 61.5 | 108 | 72.60 | 108.91 | +0.84% |
| SKA | 80.7 | 148 | 95.10 | 145.49 | −1.70% |
| NLT | 106 | 151 | 110.16 | 138.90 | −8.01% |
| NLT | 160 | 206 | 165.97 | 209.34 | +1.62% |
| NLT | 162 | 216 | 168.03 | 211.96 | −1.87% |

Times and source links come from [the timing study](https://github.com/NikolayS/one-breath/blob/main/qa/competition-study.md). Both stone times include another person's work. The historical NLT attempts have different equipment and procedures. Full times alone cannot verify descent and return splits. In the game, launch recovery stays fast when interrupted at the buoy. The body and gear exert changing lift against the deployed rig. The simulated team's effort follows the stone animation and the bag's lift grows as it fills. Reserve charges full elapsed time with a smaller charge per new metre on the automatic descent. At the optimized held maximum SKA 90 m stays white at 9.11 points, NLT 200 m at 7.09.
