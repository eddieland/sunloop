# Replaying a swim · Spoilers

Open `/?lab` and wait for **Go swimming**. The title is paused. The game prefers WebGPU and can fall back to WebGL 2.
Use `/?lab&gl` to force WebGL 2, as the capture script does. Only `?lab` loads [the controls](../src/controls.ts).

## Two clocks

The simulation runs at 60 ticks per second. The sixteen cues in [pace.ts](../src/pace.ts) use tide time. First visits
spend some ticks without advancing that clock, up to 79 extra seconds on top of the 402-second tide. Repeat visits and
the wheel buy no extra time.

In the console, request the boat at 30 seconds and draw the view from the deck ten seconds later.

```js
const lab = window.sunloop
lab.start(0.5, [{ at: 30, visit: 'boat' }])
lab.until(40)
const phone = lab.frame(390, 844)
const desktop = lab.frame(1440, 900)
console.log(phone.drawCalls, phone.triangles, phone.frameCalls, phone.textureMiB)
```

- `start(minutes, choices, seed = 1729)` resets the swim, queues choices in stable time order, steps to the requested
  minute and stays paused. Each `at` is in seconds. Events run before the first tick beginning at that time. The seed
  sets the sound and pulse variations. A normal swim draws a fresh seed.
- `step(count = 1)` and `until(seconds)` run the same tick as live play without drawing. Use `start` to go back.
- `pause(false)` resumes. `pause()` stops. A hidden tab or open menu suspends the live loop.
- `frame(width, height, simple = currentSetting)` draws once at exactly those pixels and returns the canvas PNG as
  `url`, plus backend and render counters. The HUD is HTML outside the canvas. The setting and dimensions persist until
  another call or window resize.
- Choices accept `visit` with `boat`, `pier`, `pen`, `bell`, `kite`, `dive`, `float` or `null` to leave. `keys` updates
  any of `forward`, `side`, `turn`, `tilt`, `yaw`, `pitch`, `guide` and `diving`. Angles are radians. A `pull: true`
  event has the same reach and air checks as touching the wheel.
- Read `lab.swim.clock.timeS` for elapsed seconds and `lab.swim.time` for tide seconds. The difference is deliberate.

## Twelve views

`npm run capture` saves the title, opening, wheel and last light. Add `-- --all` for the full set below.
[The capture script](../tools/capture.ts) contains the camera positions and inputs. It starts a fresh swim for each view
after the title. To repeat a camera study by hand, advance the clock first and use
`Object.assign(lab.swim, { x, y, z, pitch, yaw })` with the listed pose. Positive pitch looks up.

For comparisons, use the same browser, backend, detail and viewport at device pixel ratio 1. Capture the whole page to
include the controls. Compare PNGs byte for byte on the same system and inspect them at both sizes. The automated checks
catch blank canvases, missed ticks and browser warnings or errors. They also press Enter in Explore and at the wheel.
They cannot tell whether a hand touches a rail.

These are full-detail WebGL 2 counts in headless Chromium. Draws, submitted triangles and renderer calls matched at 390
× 844 and 1440 × 900. The opening uses an estimated 122.9 MiB and 178.6 MiB of textures respectively.

| View                  |     Elapsed time | Draws | Triangles | Renderer calls |
| --------------------- | ---------------: | ----: | --------: | -------------: |
| Title                 |                0 |   121 | 5,254,938 |             10 |
| Guided stroke         |         67 ticks |   130 | 5,514,776 |             10 |
| Beach                 |             18 s |   130 | 5,514,776 |             10 |
| Ladder · pier         |             43 s |   131 | 5,444,878 |             10 |
| School                |             10 s |    96 | 3,934,444 |              8 |
| Window                |             13 s |    96 | 3,934,444 |              8 |
| Deck · boat           |             40 s |   120 | 4,551,447 |             10 |
| Cove                  |             35 s |    93 | 3,958,611 |              8 |
| Wheel                 | 35 s + 136 ticks |    97 | 3,965,171 |              8 |
| First drop · boat     |            351 s |    66 | 2,187,855 |              8 |
| Under the mast · boat |            380 s |    59 |   994,767 |              8 |
| Last light · float    |            394 s |    28 |   897,097 |              4 |

A hull drawn in a shadow, a reflection and the main image counts three times. The texture estimate includes mipmaps,
depth, reflection, refraction and full-detail multisampling after visiting the surface and deep water. Geometry,
shaders, presentation and driver overhead are extra. Measure frame time on hardware. To check Lower detail, pass `true`
as the third argument to `frame`, then pass `false` and compare the restored full view.

## Five paired strips

Use seed 1729, full detail and the default look. With no visits, elapsed time equals tide time. Draw both views before
advancing the clock. The frames are in reading order, with eight per strip. The camera, boat and swimmer come from the
simulation. These 40 pairs ranged from 28 to 78 draws, 897,097 to 2,188,995 submitted triangles and four to eight
renderer calls. At 345 s both sizes used 72 draws, 2,188,767 triangles and eight renderer calls.

```js
const lab = window.sunloop
const moments = [
    [333, 334, 335, 336, 337, 338, 339, 340],
    [340.5, 341.5, 342.5, 343.5, 344.5, 345, 346, 347.5],
    [348, 349, 350, 351, 352.75, 353.5, 355, 356],
    [369, 372, 373, 374, 375, 376, 377, 378],
    [379, 380, 381, 382, 383.5, 385, 386.5, 388],
]
lab.start(0, [], 1729)
const strips = moments.map((times) =>
    times.map((t) => {
        lab.until(t)
        return [lab.frame(1440, 900, false), lab.frame(390, 844, false)]
    }),
)
```

To check the seven approaches, start a fresh swim for each stop with a visit at 30 s. Advance to the desired tide second
plus that stop’s delay in [pace.ts](../src/pace.ts). Check the held gaze at 345, the last glance at 362 and the turn at
377, 381.5 and 384. The boat and swimmer should separate before the flank reaches the swimmer. Check the light on the
teeth as the kite, bell and dive lights drift out of the way.

## One stroke

This samples a full cycle after the swimmer has gathered speed. Set `diving` to `true` for the longer pull. Each pair of
frames shares a tick. Check when the thumbs part, the elbows leave the frame and the hands come back together.

```js
const lab = window.sunloop
const diving = false
lab.start(0, [{ at: 0, keys: { forward: 1, diving } }])
const strip = []
for (let i = 0; i < 12; i++) {
    const tick = diving ? 109 + Math.round(i * 10.3) : 89 + 7 * i
    lab.until(tick / 60)
    strip.push([lab.frame(1440, 900, false), lab.frame(390, 844, false)])
}
```

To check the sound without drawing, run `node tools/listen.ts` followed by `python tools/repeats.py` with NumPy
installed. The seven-minute stereo render is `captures/swim.wav`. See [Decisions](DECISIONS.md) for the test results.

## Four pulls and two prints

This sequence starts in the cove. It uses the real air checks, two dives and the boarding delay. It never sets the
injury or the prints. Draw after the fourth pull, as the hand comes up to the boat and after the transfer.

```js
const lab = window.sunloop
lab.start(0.6)
const s = lab.swim
Object.assign(s, { x: -16.3, z: 9.2, yaw: -1.25, pitch: -0.21, diving: true })
lab.step(108)
s.hand.take(s)
lab.step(240)
s.hand.take(s)
lab.step(240)
s.kickUp()
lab.step(420)
s.diving = true
lab.step(144)
s.hand.take(s)
lab.step(240)
s.hand.take(s)
lab.step(184)
const slip = lab.frame(390, 844)
lab.step(56)
s.kickUp()
lab.step(240)
s.trip = 'boat'
for (let i = 0; i < 1800 && !s.aboard; i++) lab.step()
lab.step(75)
const hold = lab.frame(390, 844)
lab.step(84)
const marks = lab.frame(390, 844)
```
