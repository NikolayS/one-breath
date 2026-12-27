# Surface hands

The palm folds now taper into the hollow of the hand. Rounded pads catch light at the base of each finger. Where the thumb and index touch, or the hand lifts the mask, the parts facing one another fall into shadow.

- [Paired close views](surface-hands.jpg)
- [Normal-speed comparison](surface-hands-1x.mp4) · 7.17 seconds · 60 fps · silent

The same 10 m CWTB replay runs on both sides. The first view uses the game's photo camera at 2.7×. Two closer review views then follow the hands. Both sides use the same frames and lenses from the game renderer. The comparison runs from `49bec2e` to `bfba3c8`.

In the earlier shader, the thumb's contact patch received the same light whether open or touching. The regression now checks local occlusion on both sides of the gesture and tracks the mask shadow from the face into the hand. The effect uses approximate fingertip radii and a disc for the nearest pane. It is most visible up close.

Across 1,635 sampled poses, the old and new joint transforms, straps and mask positions matched. All 256,085 sampled fingertip vertices also kept their positions and normals. The comparison covered flat and curved masks, membrane and fluid goggles, and pool goggles. The separate surface suite passed 20,160 poses and 840 checks of the OK contact. Both strap checks passed, as did hand shape, skin lighting, face, gesture, tag contact, free immersion and typechecking.

These are local synthetic replays and shader checks. Physical phone rendering and performance remain unverified.
