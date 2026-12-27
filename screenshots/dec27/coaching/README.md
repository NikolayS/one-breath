# Practice cards • One Breath

[Try 10 m CNF](https://freediver.dev/#surface-0?code=CNF&target=10) · [Try 10 m FIM](https://freediver.dev/#surface-0?code=FIM&target=10) · [First cards](starter.png) · [Full technique](career.png)

## The first 10 m

At Dean’s Blue Hole, the starter avatar had upward lift throughout the dive. The first CNF card now asks the player to hold Stroke through the turn and let go at the ascent cue. With the same kit and starting reserve, the repeat left **37%**. The earlier rhythm left **29%**. Both earned ten points.

![First CNF card and repeat at Dean’s Blue Hole](starter.png)

The [site results](repeats.csv) cover all 64 non-pool venues with room for the next 15 m goal. Each pair starts from the same first white card. The game checks rounded reserve against the 36% threshold.

| Discipline | Reached 36% on attempt two with previous advice | With revised advice | Reached it by attempt three |
|---|---:|---:|---:|
| CNF | 0/64 | 45/64 | 64/64 |
| FIM | 64/64 | 64/64 | 64/64 |
| CWTB | 64/64 | 64/64 | 64/64 |
| CWT | 64/64 | 64/64 | 64/64 |

All 256 revised repeats left more reserve. The controls started with a held first dive. For the repeat, the previous rhythm released for one second in three on ascent. The new one held Stroke or Kick, or tapped Pull every two seconds, until 300 ms after the ascent glide cue. The simulations used Auto EQ, a 200 ms tag delay and full recovery. A change in kit can still put the start of freefall above the tag, even at 10 m. The card checks the recorded lift.

## Three matching results

At full XP and technique, three consecutive comparable white cards below the reserve goal now point to **Gear shop → Tune kit**. At Dean’s, one free change took CNF from 7% to 11% on the same 90 m goal. The game then offered 95 m. A follow-up earned a white card.

![Third 90 m result, free adjustment and next goal](career.png)

The [career checks](career.csv) followed four fresh profiles to five matching fully rested results. One free setting change opened the next step in each discipline. All four next steps earned white cards. A tired start or a different setup breaks the sequence.

These are simulated game outcomes. The images compare [8a2b521](https://github.com/NikolayS/one-breath/commit/8a2b52107761c9723e99d4380bd76878d0a554f1) and the revised code in local Chromium. They show the tops of the rendered scorecards at 390 × 760, plus the action bar on the adjusted 90 m card. The simulation ran at 90 ticks per second of game time. The test advanced the recovery clock between attempts. The shop, free save and next-goal button were exercised in the game. Run `bun qa/practice-card.ts` for the five-site regression and the four career cases.
