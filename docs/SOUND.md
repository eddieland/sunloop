# Listening notes · spoilers

## Reference swim

Run `node tools/listen.ts` on Node 26, then `python3 tools/repeats.py --levels` with NumPy and FFmpeg. Omit `--levels`
to run without FFmpeg. This is the normal instrument, 48 kHz stereo, in 128-sample blocks. Seed 1729 visits the pen and
floats. Its two holds bring 402 tide seconds to exactly 420 elapsed seconds. Keep the choices, ticks and output gain
identical when comparing revisions.

### Before · ca30a23

The mix hides some very regular sounds. In 8,571,870 pairs of disjoint three-second windows over the full recording, the
strongest cosine similarity of log spectrum changes was 0.604. Even a perfectly repeated single tone can pass that test
if it sits under fresh noise.

For that reason I also traced the frequency, gain and pan sent to each voice by `Seascape.play` once per block before
filtering, up to the silent tail at 413 s. Counts include masked events. Split at each lane change, beat, half breath,
half stroke or contact. Count peak gains over 0.000001, or 0.05 for splashes to exclude gliding. Compare successive gain
envelopes of the first voice in each group by cosine similarity, aligned at the trigger and zero padded, with no
stretching. Limit each half stroke to its first 670 ms. A value near one means similar shape even if the level or sound
colour changed.

| Source                                   |             Count | Separation and variation                                                                                                        |
| ---------------------------------------- | ----------------: | ------------------------------------------------------------------------------------------------------------------------------- |
| Water body, breeze, gust, submerged wash | 306, 52, 135, 135 | Continuous fresh noise. These are changes of interpolation target. The body always leans left.                                  |
| Close laps                               |               286 | Median 1.42 s. Band and pan vary, but one swell shape. Median similarity 0.849.                                                 |
| Catch and recovery                       |            56, 60 | Median gaps 1.92 and 1.65 s. Both use the same random filter and force per turn. Both median similarities 0.998.                |
| Bird pairs                               |           9, 7, 7 | Median 12–18 s within a pair. Different registers, single and double cries, arbitrary pan.                                      |
| Beach voices                             |            38, 39 | Median 5.63 and 5.35 s. Pitch and syllable speed change within the same 1.63 s outline.                                         |
| Beach phrases                            |                 6 | 20 notes, two roots and omissions. First notes about 25 s apart.                                                                |
| Halyard                                  |                87 | Median 3.75 s. Distance and pan track the mast. Always a pair of hits with a variable gap, similarity 0.922.                    |
| Ring                                     |                22 | Median 5.48 s, as close as 0.65 s. Identical centred 1362 Hz decay. All 21 comparisons above 0.95.                              |
| Bubbles                                  |               299 | Median 0.77 s between peaks. Different pitches and sides, fixed 110 ms echo and rise rate. Similarity 0.901.                    |
| Breathing                                |   188 half cycles | Median 2.27 s. The same power of a sine in both directions, 100 of 187 comparisons above 0.95.                                  |
| Return to air                            |                 6 | Every crossing adds the same 80 ms attack and half-second decay regardless of the dive.                                         |
| Pulse                                    |               489 | Median 0.88 s. Rate responds to effort, but 476 of 488 comparisons exceed 0.95.                                                 |
| Low calls and replies                    |              7, 3 | About 40 and 45 s apart. Pitch drifts. Bearings are fixed at −0.76 and +0.84 even during turns.                                 |
| Bell, reply, kite, wheel                 |                 0 | Off this route. Fixed bell tones and pans, one cloth wash and the same strain and impact apart from the third and fourth tries. |

Stereo measured −25.9 LUFS integrated, −17.9 LUFS loudest three seconds, −5.6 dBTP. The phone proxy peaked much earlier
in the swim. Check both the low tones and what carries above 350 Hz.

### Comparing runs

The spectrum test uses summed channel powers in 100 ms Hann frames, then differences of standardised log band energy. A
second test scans for repeated volume contours in five bands at 10 ms resolution over the active portion. It subtracts a
local three-second mean and looks for autocorrelation peaks from 350 ms to one minute. Dive spacing and the swimmer's
own cadence also contribute. Neither test measures perception.

Measure the exported PCM with the EBU R128 meter. Leave at least 3 dB of true peak headroom, keep integrated level at or
below −20 LUFS and the loudest three seconds at or below −16 LUFS. These are mix limits. Playback gain and headphones
determine the level at the ear. Also check each channel alone, their average and a mono phone approximation with two 350
Hz high-pass stages and a 6.5 kHz low-pass.

## Second mix · f67697c

The surface follows the local wave height, wind, hand spread and pull. Each palm sheds its own spray. The spray also
feeds a slower wash that carries on between strokes. A different stream of damped, rising resonances follows air
released underwater. Two short reflection paths vary with depth and wave motion. Air spent below the surface and recent
exertion affect the next breath. There are no recordings or musical phrases.

The rim gives a short tap, sometimes with a second splash. It stays where it was touched when the next goal moves. For
world sounds the camera's right vector gives the side, distance sets the level, and sounds behind the head lose some
high frequencies. The nearer ear leads by up to half a millisecond. The wash follows the moving source. Keeping a little
direct sound in both ears helps in mono. An early version put too much of the wash on the opposite side. At 355 tide
seconds the corrected source on the right measured about 6 dB stronger in the right ear. Doubling its distance cost
about 4.5 dB.

### What still repeats

Use the same trigger windows as the reference, including the same 116 half strokes. Compare the first palm's spray with
the old splash and the hollow tap with the old ring. A similar envelope is still possible, especially for adjacent
beats. The 22 contacts have 22 distinct starting frequencies.

| Gain shape | Before, median | After, median | Pairs over 0.95, before → after |
| ---------- | -------------: | ------------: | ------------------------------: |
| Catch      |          0.998 |         0.833 |                         37 → 12 |
| Recovery   |          0.998 |         0.732 |                         43 → 11 |
| Rim        |          0.998 |         0.935 |                          21 → 8 |
| Pulse      |          0.993 |         0.928 |                       476 → 156 |

The new spectrogram loses the old repeated stacks of low tones. The highest three-second similarity was 0.546 at 264.9
and 329.3 seconds, both near the end of dives. No pair passed 0.85. The strongest recurrence across the five envelope
bands was 0.102, down from 0.120. The 7 s and 15.4 s correlations were 0.0008 and −0.0067. The largest absolute value at
the older bubble period was 0.0182. The seven-minute render has a stretch of digital silence around 3:52 and ends with
7.098 silent seconds. Timing follows the existing tide, including holds.

### Level and playback checks

| Output              | Integrated LUFS | Loudest 3 s LUFS | True peak dBTP |
| ------------------- | --------------: | ---------------: | -------------: |
| Stereo              |           −26.9 |            −20.7 |          −10.1 |
| Left only           |           −30.1 |            −26.2 |          −12.3 |
| Right only          |           −29.8 |            −22.0 |          −10.1 |
| Mono                |           −30.4 |            −24.4 |          −12.4 |
| Phone approximation |           −32.4 |            −28.1 |          −13.4 |

The peak came at 6:12.06 during the long swell. The loudest 400 ms ended at 6:15.1 as the swimmer took air. An
independent 8× interpolation check gave −10.07 dBTP. Averaging the two channels lost 0.47 dB relative to mean channel
power. The phone approximation loses the lowest register. Its loudest three seconds came earlier, around 1:20, but the
strongest brief breath still carried at 6:15.

Additional full swims with all seven holds, a guided relay and repeated dives and turns stayed at or below −9.3 dBTP
across 44.1, 48 and 96 kHz. In muted headless Chromium, check the title with sound off, pause in the middle, resume,
mute while time continues, finish and start again. The context suspended on pause, and neither the worklet nor the
fallback played old buffers on restart. The fallback can run dry if drawing blocks the main thread longer than its short
queue. Separate checks without drawing found no gaps at 20, 30 and 60 updates per second. If a slow display skips a
contact tick, the last observed target position is an approximation.

Nobody has heard this mix. These checks used signals and software models. Hardware, headphone imaging and listening
fatigue are untested.
