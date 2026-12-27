# FIM grip and lift retest · abf565b

These are deterministic simulations and skinned-hand geometry checks in the game. They do not measure device frame rate. No browser, playback, or sound was used.

## Gameplay

The 1,260 fresh setups in controls.tsv cover five 10 m venues and one 5 m pool. Each venue was tested at 210 combinations of suit thickness and weight with Pull held and Auto EQ, 90 Hz, Training. Compared with R14 ce2efda, all 1,123 previously white runs remained white. The other 137 still fell short. The 44 previously lost 10 m runs and 15 lost 5 m runs all recovered. The added tests in qa/fim-contact.ts include the three principal cases.

| Site | Game loadout | R14 plate | abf565b plate |
| --- | --- | ---: | ---: |
| La Jolla Shores | 3 mm, 1.5 kg | 12.744 s | 12.756 s |
| Dean’s Blue Hole | 3 mm, 1.25 kg | 12.733 s | 12.733 s |
| TODI | 5 mm, 1 kg | 6.556 s | 6.511 s |

All 71 starter sites also returned white on each stock control sequence. The median change in time to the plate was +0.178 s on a hold, +0.222 s on staggered taps, and +0.122 s on a 1 m interruption. The assisted controller lets go at the last metre, then presses when forward speed falls below 0.12 m/s or after 2.4 s, with 2.3 s between presses.

On interruptions, 12 of 71 sites took over two seconds longer than R14, down from 21 on e71da04. The largest gap was +2.256 s at San Andrés, Manta Point, and Es Vedrà. In the San Andrés trace, R14 supplied thrust in 64 frames of the last metre with both hands more than 25 mm off the line. Speed rose from 0.522 to 0.978 m/s during release. The revised dive coasts, accepts another command, and only accelerates after regripping. All 44 driven frames in that final metre had contact.

## Motion

The paired gear-comparison.tsv examines the 59 restored setups and three additional borderline cases. The final two metres were sampled live and in a reverse replay. The 25 mm condition measures the nearest skinned hand vertex to the line axis. A high-load sample requires linePull above 0.75 and drive above 0.75 with 0.2–1.6 m remaining. The separate draw test checks every positive line draw in the sampled window, including partial pulls. The line and stopper exclusion radii are 8 and 60 mm.

| Measure | R14 | abf565b |
| --- | ---: | ---: |
| High-load frames without either hand | 1,756 / 3,151 | 0 / 3,620 |
| Powered frames without either hand | 3,793 / 9,393 | 0 / 6,601 |
| Live frames below 8 mm to the line | 156 | 0 |
| Live frames below 60 mm to the stopper | 6 | 0 |
| Cases above 720°/s | 14 / 62 | 15 / 62 |
| Frames above 720°/s | 52 / 20,444 | 68 / 20,411 |

The 6,601 revised draw frames all have the intended hand within 25 mm. The minimum line distance was 8.12 mm and stopper distance 62.28 mm. Peak wrist speed was 4.48 m/s. All 62 reverse seeks cleared the same thresholds for the rope and stopper. Maximum station deviation on a loaded seek was 0.48 mm.

An unloaded wrist rotation remains open. All 68 frames flagged in abf565b are during left-hand recovery with zero applied draw. The peak was 933°/s at TODI 7 mm, 2 kg at game time 5.056 s, up from 810°/s in R14 for that case. Two more TODI combinations exceeded 720°/s and one stopped exceeding it. wrist-outliers.tsv identifies each frame.

In contact-summary.tsv, rel1 covers the stock candidate with live and reverse seeks. rel2 repeats all 2,122 live checks on the frozen build. All live metrics matched per case. The 816 synthetic starts impose 0 and ±0.12 m/s from either arm and reset recording at that instant. The other 1,306 checks cover natural inputs. All 2,122 returned white and the 481,096 live frames included no contact or exclusion failures. Peak stock wrist speed was 4.46 m/s, peak spin 715°/s. The 62 paired gear runs are separate and use the frozen build in both live motion and reverse replay.
