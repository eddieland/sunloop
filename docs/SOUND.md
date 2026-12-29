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
