# See the clip come off

At the wall, the swimmer looked across the lane while the clip moved out in front of the chest. The fingers crossed the screen and the clip missed it completely. Now the swimmer glances down between the grip and the responder. At opposite walls the free hand switches, so the view moves to the other eye. The swimmer looks back up before lifting the goggles.

**Watch the two walls.** The 10.2 s silent comparison shows a 50 m DYN training swim followed by a 100 m DYN competition swim. Both used stock swim goggles and a spring clip on Low, with the live controls at 390 × 844. Compare the grip at about 1.35 s and 6.45 s. The two runs use the same action sequence at 1×. They are aligned to the first tap, so the game clock and waves can differ. Source captures used local headless Chromium with synthetic profiles.

**What the camera actually drew.** In separate WebGL replays with a sliding clip, I compared the same frame with and without its geometry. At each wall, all ten 60 Hz samples between 0.59 and 0.75 s into removal showed zero clip pixels before. Each now shows at least 376 changed pixels in the 335 × 725 game render, with at least 340 above the prompt area. The colour difference threshold was 9 out of 255 in any RGB channel. Repeat controls changed at most one pixel.

**Coverage.** The simulated camera projected the clip centre outside the screen in 984 of 1,568 mid-pull samples before and zero after. This covered DYN, DYNB, DNF and STA, with both modes, four input times and seven aspect ratios. The responder stayed in frame after the first second. Three outside cameras gave matching positions in all 324 sampled comparisons. Type checking and the eyes, own-eyes, observer, protocol, pool-view, gesture, surface, finish, facemask and strap regressions passed.

The clip still leaves the picture as it drops onto the keeper. A deliberate pan can move it out of view. The phone checks use browser emulation. The comparison covers b3d0ba4 and a10a3cf.

[Watch the side-by-side clip](nose-clip-1x.mp4) · [Compare one frame](nose-clip.jpg)
