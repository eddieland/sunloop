# Decisions and lessons · Spoilers

## Keep the water inviting

The opening has to work as a swim. Give the hands weight, let a stroke carry the body after release and keep the ring
course on the shallow bar. The sand runs out at 4:46 on the tide. Keep the long return from 5:07 to 5:30. The swimmer
needs time to feel how little ground a stroke buys. The last 84 seconds overlap that return.

A stop can buy time once. All seven together add 79 seconds to 6:42. Each gives a different last view. The swimmer can
still turn away. Every swim ends below the surface, and the club still thanks the swimmer.

## Let the wheel answer

Two silent playtests, one with touch and one with a mouse, missed the cove in free play. Starting there, both players
counted thirteen marks, came back after a breath and tried again. Leave the cove optional. A drag on the wheel used to
feel like a fight with the camera. Give one contact one pull, close the fingers around the rim and let the metal spring
back. The fourth completed slip cuts the hand. The wheel never opens the hatch or delays the tide.

The old brown print on the hull must be visible before the fresh one lands. One player wondered where the other swimmer
had gone. Another wondered if both prints were theirs. Keep that interval, the two towels and the single oar. Leave the
question open.

## Check the whole frame

Still reviews caught net-like wrist foam, repeated buildings, clipped rails, flat fish tails and a mechanical spiral.
Break spray into patches, vary the shore and the folds, and keep the last rim of light on the hands. Check the mast,
kite and pen at both edges of the frame. Filter the near shadows where fingers touch the rails. Test the same view again
after switching Lower detail off.

A still can show contact. Play through the grip and the last slow turn to judge their timing. Listen on a phone, too. A
Web Audio clock check reached tick 24,120 at 402.03 seconds without drawing. That leaves the sound of the 41 Hz note on
a small speaker and the feel of breathing during a stroke to check by ear.

## Keep the far side out of sight

Showing the whole animal gave the eye a boundary to measure. Even a very long body looked small. In the Alongside study
the boat crossed one eye. Keep that relationship in a moving swim. The same roughly 430 m loft now supplies the low
ridges at the surface, an 18 m eye, four gill covers, the rolling shoulder and the two jaws. The pigment and old cuts
follow the skin through the turn. Separate raised scars looked like loose ropes at arm’s length.

Leave the cloud at 226 and the distant ridge at 246–264. The cross-current frees the swimmer at 330. The hull reaches
the trough first. Between 340 and 350 the pupil follows the swimmer once, independently of the reflection on the eye.
The pressure crest moves the hull, fish, air and swimmer at different distances from the flank. It leaves room to stroke
even while following a late Explore target. Its trailing lift gives the swimmer a breath near 357.

Give each choice its last glance, then let the loose gear drift clear. Let the water go empty before the scarred cheek
returns from below. At the same camera bearing, different angles of bank could hide the lower lip on desktop. Check the
two lips against both lenses on every route and inspect the pictures for things in front of them. A turn by hand still
wins. Use tide seconds for these checks, since visits buy elapsed time.

Check the ends of the fingers as well as the camera. In the closest sampled passes the camera came within a metre and
the reaching fingers within roughly 20 cm. A blind read of the five paired strips put the head at several boat lengths
and the eye at about one hull. Perspective and the crossing sail narrow the difference. Keep the sail in motion so the
pupil can be seen on both sides of it.

## Let the hands set the pace

At full effort a surface cycle lasts 84 ticks. The catch rolls the palms out before the elbows spread. The head lifts 38
mm on the pull. The hands gather under the chin before the kick, then stay out as speed falls. At depth a cycle takes
just over two seconds and the pull travels past the hips. There is no stroke roll. Gentle motion removes the lift.
Steering changes the target velocity on the next tick. Release carries the swimmer a fraction of a metre, then drag
increases.

For a strip, start with forward set to 1 and no guide. Draw ticks 89 to 166 at seven-tick intervals at both aspect
ratios. The first portrait pass showed foam stretching back like a web, and the wide pass hid the start of recovery. Cut
the foam back to the wrists, bring the fingers up sooner and check that the thumbs clear each other.

## Break the reflection before warming the skin

At tick 138 on the forward strip a single highlight used to run from the wrist to the elbow. Keep the specular response
small, break it with pores and put the bright points on separate beads. The travelling film follows the local wave
heights. Depth takes the gloss away. The hair needs very low contrast, especially against pale skin below the surface.

The thumbnail used to be about 3 mm below the thumb. Fit each plate to the remeshed digit with rays in Blender. The back
of the hand carries the vein colour, the raised tendons and the short folds. Keep the inside of the wrist paler. Compare
ticks 138 and 152 at 1600 × 1000, and tick 99 with forward and dive held at 1120 × 700.

## Listen across both clocks

Each swim gets a seed. The lab defaults to 1729 and accepts another seed as the third argument to `start`. The
instrument synthesises stereo samples continuously. Each layer has its own schedule. Beach voices, calls, halyards and
small waves follow elapsed time. The ebb, the two bearings of the low voice and the last silence follow the tide.
Pausing suspends the sample clock. Keep the harmonics of the low calls for speakers that cannot carry the fundamental.

Run `node tools/listen.ts` and then `python tools/repeats.py` with NumPy installed. The pen and float add 18 seconds for
a 420 s render at 48 kHz stereo. On seed 1729 the peak was −5.66 dBFS, RMS −28.75 dBFS and the last 7.066 s were silent.
The test compares changes in log band power in 100 ms Hann frames, skipping the silent tail. Of 8,243,830
non-overlapping pairs of three-second passages, none exceeded 0.85 cosine similarity. The highest was 0.603 at 0.1 and
243.9 seconds. Correlations at the old 7 and 15.4 second lags were 0.0063 and −0.0070. Across five bands the largest
absolute envelope-change correlation at the old 2.74 Hz bubble period was 0.0136. These checks find copied passages and
regular pulses. Only listening can tell whether a particular call or breath wears out its welcome.

## Test Enter at the wheel too

Explore uses the browser's focused button. At the wheel the swim reads a lower-case key. A check of the dialog alone
missed the broken key comparison. Each capture now starts the bell trip and takes the wheel with Enter at both sizes.
