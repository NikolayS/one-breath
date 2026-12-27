# One Breath #21 • First breaths and eye contact

Compared ade656d99bc27404aa7174a0cc8172d0bbacb30f with local commit 177677317c422fe50316307321bf8d5244fc3fd8. These isolated comparisons use the game source before the combined release build. The silent review copies here are compressed at the same frame rate and resolution.

## What changed

The athlete was looking past the judge. The previous pose assumed a stationary target, and both irises converged at a fixed distance of roughly 44 cm. In a free immersion finish, a blink could also snap open when the dive clock stopped.

The head now turns partway towards the person answering while the eyes track the moving face. Each iris converges from its own centre. The diver still glances at the lifting mask, shifts focus across the face and nods during the reply. A blink underway on ascent finishes on the surface clock. Seeking backward gives the same pose.

## Evidence

- [gaze-1x.mp4](gaze-1x.mp4) shows matched competition replays from the judge's sightline at 30 fps. The upper pair shows CWTB with a mask and the lower pair shows FIM with a clip and goggles. The left side is the base revision. The right side is the change. A diagnostic camera sits 65 cm from the eyes along the line to the real judge to make the irises legible. This close view is only for review. **gaze.jpg** shows the same comparison 3.93 s after surfacing. **blink.jpg** isolates the first 133 ms of the FIM blink through the goggles.
- [phone-mask-1x.mp4](phone-mask-1x.mp4) and [phone-goggles-1x.mp4](phone-goggles-1x.mp4) show the outside training view from the final ascent through the reply. Each pair starts about 2.5 s before the surface controls appear.
- [phone-first-1x.mp4](phone-first-1x.mp4) and [phone-judge-1x.mp4](phone-judge-1x.mp4) show the first-person training view and the outside competition view. CWTB uses a mask and FIM uses a clip and goggles. The FIM excerpt begins 1.35 s later relative to surfacing to align the lift and reply.
- All phone pairs have CWTB at Dean’s Blue Hole on the left and FIM at La Jolla Cove on the right, both targeting 10 m. All eight sessions returned the tag and received white cards. These are live 1× AIDA sessions in isolated headless Chromium at 390 × 844 CSS pixels per viewport with the controls visible. Separate disposable profiles ran the local game with audio disabled. Screen captures use their original timestamps on a 30 fps video timeline. All five videos have one video stream and no audio.
- [measurements.csv](measurements.csv) contains 44 paired checks of the gaze during the OK and nod. [checks.txt](checks.txt) includes the test list, first-breath and blink measurements, the lighting comparisons and the mask, drainage, finish and observer results.

## Measurements

| Measurement | Base | Change |
| --- | ---: | ---: |
| CWTB mask, mean first-breath error in competition | 15.0° | 1.9° |
| FIM goggles, mean first-breath error in competition | 16.2° | 1.9° |
| CWTB mask, share of open-eye time looking within 10° of the judge | 24% | 91% |
| FIM goggles, share of open-eye time looking within 10° of the judge | 37% | 92% |
| Peak error across 5,692 individual eye samples during the OK and nod | 26.16° | 1.04° |
| FIM training, closure on last frame before surfacing | 89.3% | 89.3% |
| FIM training, closure on first frame at surface | 8.0% | 79.2% |

The frame checks run at 60 Hz. The FIM lids reach 8.0% closure after seven frames of reopening. First-breath error uses the central gaze direction between 0.20 and 1.25 seconds with the lids less than halfway closed. The 10 m training and competition dives kept small gaze changes between blinks. The longest still interval in those AIDA fixtures was 0.13 s.

For the sign and nod, the QA shader interpreter evaluates each iris direction against the actual midpoint of the responder’s eyes. The same tests ran against an isolated copy of the old code with its original inline iris formula exposed for measurement. The largest original error occurred in a 100 m pool training finish. The cases include open water, both pool walls, mid-lane, static, training and competition under AIDA and CMAS.

## Other checks

Type checking, whitespace checks and 30 targeted QA commands passed. The observer run covered 40,270 frames. In its 3,168 samples with the mask in hand, the safety diver obscured at most 1% of the mask. The shortest physical distance from the responder to the float was 18 cm. In the live sequences the safety diver and judge can appear in front of the buoy. In the FIM competition view, the lower edge of the goggles can line up with the orange buoy at the waterline. The white card remains readable in front of the buoy. The controls stay clear of the athlete’s face and the reply. The mask passes in front of the first-person lens during removal.

The skin test evaluates the shader at matching cheek and hand samples under daylight, shade, dusk, night and torchlight. Shade uses normals turned away from the sun. For the athlete the largest reported colour-ratio difference was 3% and the largest luminance difference was 2%. The safety diver's hands remained up to 15% darker in deep daylight, within the existing 16% tolerance. No material colour was changed.
