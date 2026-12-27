# Fitting the kit

[Open Gear shop](https://freediver.dev/#shop) and select **Tune kit**. Change Stroke from monofin to free immersion. The old preview stopped on the previous monofin frame. The label changed even though the swimmer couldn’t complete the pose.

| Before | Free immersion after the fix |
| --- | --- |
| ![Old preview showing a monofin with Free immersion selected](before.png) | ![No fins, hand reaching up beside the line](pull.png) |

[Monofin](mono.png) · [Bifins](bi.png) · [No fins](bare.png)

The preview now passes in both the lead hand’s reach and the axis of a straight line. The camera leaves space for the controls and the name of the suit. Reduced motion keeps the swimmer still until you drag to rotate.

[Browser regression](https://github.com/NikolayS/one-breath/blob/72e499f532df02d6504f9b9e00fb06eef222ae99/qa/tune-kit.ts) covers repeated changes, the pool, landscape rotation, reduced motion and dragging. The narrow screenshots are from muted Chromium with a 388 × 818 viewport. These are simulated phone dimensions.
