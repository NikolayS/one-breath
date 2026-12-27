# Watch the left hand at TODI

[Play the line](https://freediver.dev/#surface-64?code=FIM&target=5) · [Measurements](data/README.md) · [Display checks](data/full-display.md) · [Frame times](frames.tsv)

In a 5 m free immersion game with a 7 mm suit and 2 kg, the left wrist used to spin as it released the line. The change eases the hand into the recovery and steers it around the red stopper. It changes the pose only. In this example the tag still comes at 7.744 s and both dives finish with 62.72% reserve. The peak wrist rotation in the comparison is 933°/s before and 647°/s after.

In the four strips, each column shows the same instant in two versions. **Top** is [c5c0f4f](https://github.com/NikolayS/one-breath/commit/c5c0f4ffc895c595e241d23091abf16b1dcbb107). **Bottom** is [d34647f](https://github.com/NikolayS/one-breath/commit/d34647fa930cc19c6d9dfac53f5365d0b14b22a0). The left hand is mint and the right hand is gold. These motion checks display the actual skinned mesh with flat diagnostic colours.

**Before the release**

![The left hand on the line](grip.png)

**Left palm turns away from the line**

![Side view of the wrist on release](roll.png)

**Same frames from the other side**

![Closer view of the open fingers](away.png)

**Right hand reaches around the stopper**

![The reach into the plate](stopper.png)

The [fixed-step check](data/README.md) examined all 293,281 simulated poses in 1,123 successful approaches, then sought through them backwards. No powered draw missed the assigned hand. The line and stopper both cleared the geometry checks. The wrist stayed below the test limit of 720°/s.

With the [countdown, moving line and display interpolation](data/full-display.md) included, some clearances are smaller. Across 195,324 sampled pictures at 60 Hz, the count above the wrist speed limit fell from 209 to 1. Rope overlaps fell from 70 to 54 and stopper overlaps from 29 to 8. Four combinations gained a brief unloaded rope graze. The difference between these tests matters for replay. Both use a simulated clock and provide no phone frame-rate measurement.

[Earlier test](../release-gear) · [Wrist speed](https://github.com/NikolayS/one-breath/issues/52) · [Hand clearance](https://github.com/NikolayS/one-breath/issues/53) · [Early turns](https://github.com/NikolayS/one-breath/issues/54)
