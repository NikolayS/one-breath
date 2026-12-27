# Turning short of the tag · [#54](https://github.com/NikolayS/one-breath/issues/54)

**The lower row is an experiment. It did not ship.** Both strips use the [5 m FIM dive at TODI](https://freediver.dev/#surface-64?code=FIM&target=5) with a 7 mm suit and 2 kg selected in Training. Hold Pull with Auto EQ and press Turn early at the indicated gap.

Read left to right. The first two panels show the same instant just before and after the command. The remaining panels are 1, 9, 16, 20 and 30 simulation steps later at 90 Hz. The top row shows d34647f. The right hand is orange and the left is teal. These diagnostic views use the animated suit vertices and simplified rope and stopper geometry.

## 40 cm to go

![The live wrist jumps as the command lands. The experiment reduces the jump.](turn-compare-40.png)

The larger palm rotation over the first step falls from 96.23° to 2.45°. Wrist travel falls from 652 mm to 27 mm.

## 65 cm to go

![The lower hand cuts into the stopper during braking.](turn-compare-65.png)

In column six, 222 ms after the command, the draft passes within 3.16 mm of the centre of a stopper with a 60 mm radius. The [frame measurements](turn-compare-frames.tsv) distinguish contact from perspective. The live wrist has its own later intersection at 478 ms. A fix needs to cover braking, the pivot and the first draw up.
