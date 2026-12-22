# Competition motion references

## Pool wall

The [underwater turn demonstration around 2m07s](https://www.youtube.com/watch?v=SuafUuowfRY&t=127s) shows a one-hand reach, a roll, a compact tuck and a long extension. The [turn breakdown](https://apneeaufeminin.blog/2023/02/05/developper-sa-technique-dondulation-develop-your-waving-technique/) describes how the blade changes orientation. One Breath models a single compact turn with different timing for fins and no fins. The timing, lane depth, push speed and glide are game settings. Other athletes use different techniques.

Check [Entry](critique.html?site=4&code=DYN&mode=Entry&target=100) and [Wall](critique.html?site=4&code=DYN&mode=Wall&target=100) for both sides of the movement. Run `bun qa/pool-motion.ts` to check timing, contact, lane clearance, cameras and replay seeking. For a silent local session, start `bun run preview 5101` and open `http://127.0.0.1:5101/docs/?silent=1#setup?site=4&code=DYN&target=100&system=AIDA`. This leaves saved sound preferences unchanged.

## Depth events

The [SSI no-fins module](https://training.divessi.com/index.php?id=21586643) describes the inward arm sweep, heels drawing up, feet turning out and the change in glide duration as buoyancy changes. The game shortens the glide against negative buoyancy and extends it closer to neutral. The force curves and timings are game tuning. Run `bun qa/cnf.ts` to measure both leg and arm travel on the live rig, separate thrust peaks, tap timing and the glide. The FIM ascent checks in `qa/pulls.ts` measure contact for immediate and delayed first pulls.

The player uses original, procedural motion on the game's skinned diver. No broadcast clips, athlete likenesses or tracked bodies are distributed. These are specific dives, not a universal style.

- [Free immersion at 1m08s](https://www.youtube.com/watch?v=AZ7YCiNH28A&t=68s) shows an elbow bending past the rope and the far arm reaching for the next catch. Around 1m18s both hands trail the thighs. [Thibault Guignes on free immersion](https://alchemy.gr/blogs/news/progress-in-free-immersion) describes long pulls with a pause between hands. In the game the hand stays on a fixed station during the draw. The release cuts thrust to zero and the opposite hand reaches while the body coasts. The ankles trail separately, with a small delay from hip to knee to foot and no kick force. The timing and joint curves are game tuning.
- [Constant weight without fins at 1m05s](https://www.youtube.com/watch?v=vF4PN8-2YSk&t=65s) shows a wide outsweep, hands passing the ribs and legs closing into a long glide. In the game the arm and leg actions have separate thrust peaks and restart in order.
- [Monofin at 55s](https://www.youtube.com/watch?v=4B2H9Fz5xyY&t=55s) shows the reversal moving through the torso, hips and flexible blade. The rig uses a series of phase offsets, plus separate hip and blade timing for the duck dive.
- [Bifins at 1m02s](https://www.youtube.com/watch?v=wmrZm1yVcL8&t=62s) shows alternating kicks and a quieter trunk. Separate tips bend after each ankle. The player uses a two-arm streamline between EQ actions.

The [AIDA 3 manual](https://www.nucsubaquatique.com/wp-content/uploads/go-x/u/88fb099f-3f1b-43ef-b7e3-65d5ff7dae7e/Manuel-AIDA-3.pdf#page=53) describes the effort change after a turn under negative buoyancy. The cadence, timing and reserve costs in One Breath are original game tuning. Open **Ascent** in the [frame viewer](critique.html?site=0&code=CWT&mode=Ascent&target=90) to inspect the loaded blade and the change from a tuck to the first complete cycle. Run `bun qa/ascent.ts` for 90 m tests at four update rates, tap timing, blade clearance and replay scrubbing.

Run `bun qa/pulls.ts` for tap restarts at four update rates, freefall and successive FIM catches through backwards replay seeks. It also follows both hands on an Angelita dive, measures wrist travel, checks that the knees and feet flex without crossing, and verifies that the glide has drag and buoyancy alone. It measures the middle knuckle during the loaded part of the grip only. Relaxed hands are free to slide, and an EQ or a turn can interrupt the contact. See also `qa/rig-audit.ts` for full-cycle discontinuities and `qa/entry.ts` for monofin clearance.

## Freefall and the plate

Compare [one correction](critique.html?site=2&code=CNF&target=35&mode=Correction&side=1&yaw=55) with a [full no-fins cycle](critique.html?site=2&code=CNF&target=35&mode=Kick&side=1&yaw=55). In the game, a short tap with both hands parked starts at the heel recovery. Hold through the snap to resume a full pull. On the [plate approach](critique.html?site=2&code=CNF&target=35&mode=Plate&phone=1), follow the raised tab, the grip on the line and the opening kick. The depth readout should wait for the pivot.

## Releasing the rope and surfacing

Compare the [early grip](critique.html?site=2&code=CWTB&target=40&mode=Early%20grip&at=12) with the [side view of the release](critique.html?site=2&code=CWTB&target=40&mode=Release&at=12&side=1&yaw=180). The first view stays on the rope. The second follows the swimmer from 0.68 to 1.15 seconds after the request to turn. The elbow should start to travel out and forward as the fingers come free. Run `bun qa/early-turn.ts` to check contact and release speed.

In the [last seven metres](critique.html?site=2&code=FIM&target=10&mode=Escort&phone=1), watch the space between the safety diver’s fins and the approaching swimmer’s head. Compare the [bifin return](critique.html?site=0&code=CWTB&target=10&mode=Escort) near 1 m with the first frame of [surface protocol](critique.html?site=0&code=CWTB&target=10&mode=Finish). On the [reverse view of entry](critique.html?site=1&code=CWT&target=30&mode=Entry&yaw=180), the lens should pass below the escort. Run `bun qa/finish.ts` and `bun qa/entry.ts` to check the moving rig and camera.

## Sled and stone

[Carlos Coste’s overview](https://blog.carloscoste.com/how-to-freedive-in-variable-weight) distinguishes the head-down sled from other variable-weight arrangements. [CMAS](https://www.cmas.org/freediving/how-to-regulations.html) describes the stone and rope in skandalopetra. [Herbert Nitsch’s event notes](https://www.herbertnitsch.com/world-records.html) describe a standing return with a surface partner.

Watch the [stone return from the side](critique.html?site=1&code=SKA&target=30&mode=Ascent&side=1) and the [last few metres in portrait](critique.html?site=1&code=SKA&target=30&mode=Rise&phone=1). The swimmer brings each hand to the rope, steps onto the slab and bends at the knees as the line moves. The player controls the unseen surface partner. The tag, the shared plate turn and parking the stone below the float are game conventions. Very shallow turns can skip the standing phase.

Use [Ride](critique.html?site=1&code=VWT&target=30&mode=Ride&phone=1) to check that the grips wait for the hands. Compare the [variable-weight release](critique.html?site=1&code=VWT&target=10&mode=Plate&phone=1), [lift bag](critique.html?site=1&code=NLT&target=30&mode=Ascent&phone=1) and [stone](critique.html?site=1&code=SKA&target=30&mode=Ride&phone=1). Run `bun qa/emergence.ts` for interrupted launches and `bun qa/stroke-quality.ts` to catch arm movement through equipment between settled poses. The geometric checks approximate the skin and the equipment envelope. Sub-frame contact and exact fingertip pressure remain outside the simulation.

## Comparing strokes

Watch the wrist and hip against a fixed reference in the [bifin study](critique.html?site=4&code=DYNB&mode=Kick&target=100). The [SSI finning reference](https://training.divessi.com/index.php?id=8300) describes how the hips initiate the kick. The knee and ankle follow, then the tip changes direction. For the monofin, look for a wave through the hips while the outstretched hands stay relatively still.

Run `bun qa/stroke-quality.ts` to sample the rig through each stroke, check the timing of the two no-fins impulses, compare wall contact before and after a backwards seek, and measure both hands against the moving sled or stone. For the team haul it also checks heels and toes against the curved face of the slab, the grip on the moving rope, a seven-second wait and an early turn. The distances and angles in this test are regression limits for this avatar. They are game settings.
