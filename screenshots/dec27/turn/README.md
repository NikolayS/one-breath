# Free immersion · The hand leaving the plate

[Watch the three views](pivot.mp4) · [Compare the palms](pivot.jpg) · [Code](https://github.com/NikolayS/one-breath/commit/92dfc842a4526698bf246e224eff8f00fbfd8476) · [Issue 12](https://github.com/NikolayS/one-breath/issues/12)

The support hand turns toward the ribs as the elbow folds. A vertical reference for the thumb made that rotation happen in a burst. Angling it toward the shoulder lets the wrist use more of the release to settle.

The left half shows the previous release and the right half shows the change. The silent clip repeats one second of the same 12 m dive at 1× from three camera positions. The simulation runs at 120 Hz and the capture shows every second frame. Watch the hand with the watch.

| Simulation | Turns | Median peak speed, °/s | Highest speed, °/s |
| --- | ---: | ---: | ---: |
| [30 Hz](turn30.csv) | 80 | 817 → 535 | 854 → 570 |
| [60 Hz](turn60.csv) | 80 | 859 → 544 | 942 → 590 |
| [90 Hz](turn90.csv) | 80 | 873 → 546 | 962 → 592 |
| [120 Hz](turn120.csv) | 80 | 878 → 547 | 966 → 593 |

Each rate starts with 108 attempts across three skill profiles, nine depths from 10 to 50 m and four input patterns. The 28 attempts without the tag carry phase at each rate are excluded. The figures use the support hand's rotation in world space, including the body turn. Each row in a CSV records the highest frame-to-frame rate during one release, the angular distance travelled and the nearest sampled hand vertex to the centre of the rope. All paired peaks dropped. No measured vertex entered the 8 mm rope radius in either version. The smallest distance was 11.02 mm.

This is a game animation comparison. The 720°/s limit in the 12 m regression case guards against this particular snap. It is not a measured human motion standard.
