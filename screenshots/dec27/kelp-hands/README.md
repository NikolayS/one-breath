# Daylight in the kelp

Watch the hand against the rope in [La Jolla Cove](https://freediver.dev/#surface-30?code=FIM&target=15) and the open fingers during the [Casino Point](https://freediver.dev/#surface-39?code=CNF&target=20) no-fins sweep. The shader applies a soft return from the open water to exposed skin and the sleeve. The face and the fingers share the same exposure, which fades with depth. No extra geometry or light passes.

| Shot | Before | After |
| --- | --- | --- |
| Fingers closing on the line | ![First grip before](FIM40-old.jpg) | ![First grip after](FIM40-new.jpg) |
| Lower grip in shadow | ![Second grip before](FIM72-old.jpg) | ![Second grip after](FIM72-new.jpg) |
| Sweep at the wrist | ![Wrist before](CNF16-old.jpg) | ![Wrist after](CNF16-new.jpg) |
| Palm against the kelp | ![Palm before](CNF32-old.jpg) | ![Palm after](CNF32-new.jpg) |

Each pair uses the same input and camera path in a muted browser. Each image is a 1,080 × 540 game capture with the controls hidden. Select an image for the original size.

[Small sample measurements](samples.csv) · In the second row, an 8 × 8 pixel patch on the hand increased from 40 to 49 on a 0–255 brightness scale. An unchanged reference patch in the water on that row measured 25 both times. Measurements use the displayed JPEGs. An earlier attempt made the hand lighter than the face and flattened the highlights on the nails. Both original shader tests now pass, including extra checks in shade at the Cove and Casino Point. The nearby kelp varies in colour, so a brighter palm can still blend into a bright leaf.

A separate check compared WebGL output at four instants per control. All four samples matched exactly in each of the Cove night view, the Shores sand and Dean’s Blue Hole. Three of four matched in first person at the Cove. The remaining first-person image had 87 dB PSNR between JPEGs and no difference visible in inspection. Physical phone testing remains in [#14](https://github.com/NikolayS/one-breath/issues/14).
