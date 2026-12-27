# Choosing a target beyond the training range

The range belongs to the simulated diver. A difficult attempt can end with a tag, an early stop or a blackout. A warning based on range alone cannot predict the card.

The previous editor used a dark 38 px action where the other two views used a gold 44 px action. The new editor uses the same risk message, goal and button size as the setup and the buoy.

* [Before](before-fit.csv) and [after](after-fit.csv) compare button sizes, hit tests and clipping in 72 cases per build. They use the actual web UI on simulated screens.
* [Career checks](reported.csv) vary the previous discipline best, equipment, the equalization option, pacing and time step. Each row is a game simulation. The FIM tests use a 7 L avatar, 1,100 XP, a 220 ms input delay and four pacing choices. The three groups in the table are `reported`, `none` and `trained`. Fresh CWT attempts are included as controls. White, yellow and red are the resulting game cards.

| Previous results | New target | Tagged | White |
| --- | --- | ---: | ---: |
| CWT 125 m and FIM 20 m | FIM 100 m | 0 of 72 | 0 |
| CWT 125 m, no FIM result | FIM 100 m | 0 of 72 | 0 |
| CWT 125 m and FIM 95 m | FIM 100 m | 72 of 72 | 60 |

These are distinct trials of a deterministic game. The fractions do not estimate real outcomes. Choosing several large intermediate jumps is being tracked [separately](https://github.com/NikolayS/one-breath/issues/25).
