# Free immersion · turn and catch

At a shallow early turn, the far fingers used to close around empty water as the shoulder rolled up. They cut through the line briefly before finding the grip. The revised fingers stay open until the wrist arrives. At the target plate the index finger now rests against the grip a little later.

[Watch at 1×](turn.mp4) · [Catch in detail](catch.jpg) · [Frame counts](contacts.csv) · [Individual close samples](cases.csv)

## How to read the counts

- Each sample is one animated hand in one rendered pose, relative to the simulated centreline of the rope. The diagnostic flags a skin vertex within 8 mm of the centre. The drawn line has a radius of 10.5 mm. A pass means no sampled vertex crossed the tighter tolerance. It does not rule out all visible contact, and a firm grip should touch the rope.
- In the plate set, 80 of 108 attempted dives reached the area within 1.75 m of the plate. In the other two sets the sampled ascent extends from 14 m and 48 m respectively, stopping at 1.95 m. A repeated pose in both sets counts in each.
- At 60 Hz, the plate set went from 4 flagged hand frames to 0 in 21,052. The 14 m set went from 24 to 0 in 58,280. The 48 m set went from 4 to 0 in 44,556.
- At 30, 90 and 120 Hz, there were no *new* flags across the same three sets. The original contact before the turn and a few late releases are still visible in the data. Those cases are outside the turn correction. See [#27](https://github.com/NikolayS/one-breath/issues/27).
- The matched trials compare `79634f1` and `464e7cb`. Dive progression, wrist position and orientation are unchanged. The movement differences are in the fingers. The movie compares muted local renders of the same simulated dives with a close camera on the same line.

The regression is in [qa/pulls.ts](https://github.com/NikolayS/one-breath/blob/464e7cb22e2abedf1a522ddd39b21e9a9a5e9978/qa/pulls.ts).

The left half is the prior build. The right half is the revision. The 3.52 s comparison at 60 fps first follows the whole body, then the reaching hand on the same turn, then a separate approach to the bottom plate.
