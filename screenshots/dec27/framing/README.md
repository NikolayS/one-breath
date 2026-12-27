# Dahab free-swim camera

The original follow camera aimed past the swimmer at the reef. At the Saddle the cliff also pushes the camera inward. The change reserves space for the mask vertically, eases the lateral aim inside a portrait view, and widens the view when the boom shortens. It keeps the existing lens position and leaves the first-person camera, controls, animals and course alone.

## Results

The 18.5-second route ran at 30 simulated frames per second, with a 13-second swim, a stop and a turn looking back. Each comparison used the same CWTB avatar and inputs. For the follow view we projected a hood-sized envelope into the image and counted a crop when any point crossed an edge. These are game camera checks. They do not measure the rendering speed of a device.

| Underwater follow view | Original crops | Revised crops | Smallest top margin |
|---|---:|---:|---:|
| Desktop, Low and High | 1,110 of 1,110 | 0 | 18.6% |
| Portrait phone, Low and High | 240 of 1,110 | 0 | 18.8% |
| Landscape phone, Low | 555 of 555 | 0 | 18.6% |

The fastest camera turn on the revised route was 2.64° per frame or less, compared with 2.48° previously. The lens position matched in all 6,660 paired frames. Across above-water views and both first-person modes, directions also matched in all 3,885 paired frames, and all 147 sampled JPEGs were byte-identical. The independent reef tests measured at least 0.56 m clearance to rock on High and 0.59 m on Low.

The check concerns the head in ordinary follow mode. A tight turn can still put the fins outside the frame. Wildlife close-ups deliberately follow the animal. Rapid manual steering beside the safety diver can still swing the camera faster than on this route. The captures render the real scene at simulated viewport sizes in muted headless Chromium. They exclude the HUD and physical devices.

## Evidence

* Both JPG comparisons show the original above and revised below. Frames 0, 150, 300, 390, 467 and 540 are sampled from the same route.
* The desktop MP4 stacks the original over the revision. The phone MP4 shows the original on the left. Both files contain 555 H.264 frames at 30 fps and no audio stream.
* The two after-up JPGs show the above-water view. See framing.csv for per-route figures. Width and height are rendering buffer sizes.

The baseline is 8f391b8 and the local revision is acd08bd. The new excursion test failed on frame zero before the fix. Typecheck passed, as did qa/excursion.ts, qa/snorkel.ts, qa/orbit.ts, qa/lens-clearance.ts, qa/reef-fish.ts, qa/eyes.ts and qa/at-buoy.ts. The camera regression uses a scene graph without WebGL and covers the desktop, portrait and landscape layouts. The stills and clips were produced by a separate local renderer. The [combined comparison](../shoulder) also includes the later coral changes.
