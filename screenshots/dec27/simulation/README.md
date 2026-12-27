# One Breath game calibration review

Reviewed the TypeScript game at a0d8c86. Used synthetic profiles, local in-memory storage and Bun simulation. The measurements describe game mechanics only. No browser sessions, user data, audio, scenery, character rigs, animation or balance coefficients changed.

## Pressure stop and mouthfill

Commit `2acfc18cde432380c754373ca1ed1ffa415616c9` fixes one tick in which a mouthfill charge was accepted after crossing the ordinary equalization threshold. On the 90 Hz CWT run with the 6.2 L avatar preset, the crossing was at 15.352 m on an 80 m target. The pressure fraction was 1.00117, but the input code still saw 0.99963. Q was allowed. The game now pauses immediately there, clears any queued tag, and asks for E before Q. The pressure threshold and the later permanent cutoff stay unchanged.

The 588 runs per build in `timing.ts` used CWT, CWTB, FIM, CNF, VWT, NLT and SKA, three avatar presets, and simulation steps of 1/30, 1/60, 1/90 and 1/120 s. The live game uses 1/90 s. These are simulated input timings, independent of screen refresh rate. All had an 80 m target and used the live stroke controller where applicable. The two complete data sets are `timing-before.json` and `timing-after.json`.

| Input | Before | After |
| --- | --- | --- |
| Q on the first tick at or past the ordinary EQ threshold after two successful EQs | 84/84 charged and earned a white card | 0/84 charged, 0 tags |
| Q one tick earlier | 84 white | 84 white |
| E then Q when the first Q is refused | Q alone was accepted in 84 cases | E then Q worked in all 84, all white |
| Q at the ordinary game prompt, manual or automatic EQ | 168 white | 168 white |
| No charge until the permanent cutoff, manual or automatic EQ | 168 yellow, no tags | 168 yellow, no tags |

In the first row the simulated player keeps using ordinary E after trying Q once, so all 84 eventually reach the permanent cutoff without a charge. The 168 permanent-cutoff runs rejected both E and Q at 31.16–33.45 m, depending on preset and simulation step. The prior-tick, prompt and permanent-cutoff groups produced identical recorded outcomes and costs across the two builds. The late hard lock is separate from the recoverable ordinary pause.

The committed regression in `qa/equalize.ts` checks 21 pressure crossings, the previous tick, the prompt, and a single successful charge after E. The previous build failed on CWT at 30 Hz.

## Recovery, switching and progression

The local `reload.ts` diagnostic ran a competition CWT 80 m with a 75 m best, max XP and CWT practice, a standard avatar and stock equipment. A paced attempt spent 80.63 game points, including 25.25 on strokes. Holding the control spent 97.74 points, including 48.37 on strokes. The resulting full recovery times were 355 s and 361 s. At 15 s the paced case had 7% reserve with 44.8% starting effort. Holding left 6% with 56.0% starting effort.

After local save and reload or a JSON export and import, 42 combinations of the seven depth disciplines and three modes preserved the paced attempt's 7% reserve, 44.8% starting effort and 340 s still owed. Changing the discipline on a World tour stage switched to Training as expected. The repeated dives earned no tag or progression. A CWT best of 80 m opened 40 m in CWTB and FIM and 30 m in CNF, with zero technique in the new disciplines. See `reload.log` and `reload-after.log`.

## Imported range explanation

Commit `f8de1d5c10c2ffed4003408366ab27f43e037368` preserves the source of a range on imported cards. After earning an 80 m CWT best, change to FIM at the buoy, choose 10 m, earn a white card, export the backup and import it. The 40 m FIM range was correct in both builds. Before the fix the imported card said “One step past your 10 m best.” It now says “About half of your 80 m CWT best.” The reader previously required the older depth field. It now accepts current range records and preserves the cross-event flag used for pool and static messages. Early depth-only records still load. Already imported logs that lost this detail require a copy of the original backup to recover it.

The regression in `qa/backup.ts` checks FIM, DYN and STA plus the legacy format and malformed inputs. The first new check failed on the previous build with a missing source.

## Targeted verification

Passed `bun qa/equalize.ts`, `bun qa/deep.ts`, `bun qa/fill-depth.ts`, `bun qa/recovery.ts`, `bun qa/profile.ts`, `bun qa/backup.ts` and `git diff --check`.

Final checked revisions also passed `bun run typecheck`, `bun qa/backup.ts`, `bun qa/carry-over.ts` including 396 earlier profiles, and `bun qa/tired-start.ts`.

[Before](timing-before.json) and [after](timing-after.json) contain the individual synthetic attempts. The corresponding regressions are in [qa/equalize.ts](https://github.com/NikolayS/one-breath/blob/2acfc18cde432380c754373ca1ed1ffa415616c9/qa/equalize.ts) and [qa/backup.ts](https://github.com/NikolayS/one-breath/blob/f8de1d5c10c2ffed4003408366ab27f43e037368/qa/backup.ts).
