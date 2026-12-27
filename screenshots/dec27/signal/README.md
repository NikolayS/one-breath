# A relaxed OK signal

The middle, ring and little fingers used to bend almost equally at both hinges. Each now opens in its own plane. The tip bends less than the joint below, and the ring finger rests slightly farther forward.

- [Palm and back of the hand](raised-fingers.jpg)
- [Normal-speed comparison](raised-fingers-1x.mp4) · 6.67 seconds · 60 fps · silent

The same 10 m CWTB replay runs on both sides, from `bfba3c8` to `12ddd5d`. The first view uses 2.7× photo zoom. Three closer views follow the open part of the hand.

In 36 scripted finishes, all 11,880 sampled poses kept the same thumb and index contact and the same movement outside the three raised digits. The hands returned to their original pose after release. The raised fingertips' peak speed relative to the wrist went from 0.201 to 0.150 m/s. Peak acceleration went from 2.26 to 1.74 m/s².

In eight further replays the two 100 m pool finishes kept the original near-wall pose. The comparison matched all 593,928 sampled thumb and index pad vertices. In the changed poses the smallest sampled gap between adjacent fingertips was 4.5 mm, or 14.1 mm once the thumb and index were within 6 mm. These are sampled skin vertices, so they do not rule out contact at every point between samples.

The added check in `qa/surface.ts` caught the old equal bends. The updated motion passed that check, gesture, grip shading, hand outline, both straps, surface face, hands, tag grip, free immersion and typechecking.

[Measured performance on Low](low). This comparison covers the separate hand shading and signal commits. The labels in the measurement file identify the test builds by hash.
