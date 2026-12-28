import { clamp, ease, tau } from './bay.ts'
import { actions, mix, strain, tide } from './pace.ts'
import type { Swim } from './swim.ts'

// Snapshot shared by the audio thread and the offline render. Keep both
// clocks. Local noises keep moving during a hold, the tide cues wait.
export class Ear {
    seed = 0
    seconds = 0
    time = 0
    water = 0
    depth = 0
    swell = 1
    work = 0
    splash = 0
    turns = 0
    breath = 0
    pulse = 0
    gasp = 0
    ring = 0
    bell = 0
    kite = 0
    mast = 0
    bearing = 0
    tension = 0
    age = 0
    cut = 0
    clunk = false
    read(s: Swim) {
        this.seed = s.seed
        this.seconds = s.clock.timeS
        this.time = s.time
        this.water = ease(s.surface - s.y - s.cycle.lift, -0.232, -0.032)
        this.depth = s.depth
        this.swell = s.swell
        this.work = s.effort
        this.splash = s.cycle.splash
        this.turns = s.cycle.turns
        this.breath = s.breath + 0.24 * Math.sin(0.39 * this.seconds + s.seed) + 0.15 * Math.sin(0.72 * this.seconds)
        this.pulse = this.seconds - s.beatAt
        this.gasp = this.seconds - s.gasp
        this.ring = this.seconds - s.chime
        this.bell = this.seconds - s.rang
        this.kite = this.seconds - s.began.kite
        const dx = s.shipX - s.x
        const dz = s.shipZ - s.z
        this.mast = 1 / (1 + 0.063 * Math.hypot(dx, dz, s.shipY - s.y))
        this.bearing = Math.sin(Math.atan2(dx, -dz) - s.yaw)
        this.tension = s.hand.tension
        this.age = s.hand.age
        this.clunk = s.hand.tries === 3
        this.cut = s.hand.cut
        return this
    }
}

// Stateless draws for strokes and tides. Noise and each event lane have
// their own streams, so an extra bubble cannot reschedule a passing bird.
function fraction(seed: number, key: number) {
    let n = Math.imul(seed ^ key, 0x45d9f3b)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function decay(age: number, tail: number, attack = 0.024) {
    return age < 0 || age > tail * 9 ? 0 : ease(age, 0, attack) * Math.exp(-age / tail)
}
function swell(age: number, length: number) {
    return ease(age, 0, length * 0.32) * (1 - ease(age, length * 0.36, length))
}
class Lane {
    count = 0
    previous = 0
    at = 0
    next = 0
    color = 0
    pan = 0
    level = 0
    readonly key: number
    constructor(key: number) {
        this.key = key
    }
    sample(t: number, short: number, long: number) {
        while (t >= this.next) {
            const k = ++this.count * 4
            this.at = this.next
            this.next += short + (long - short) * fraction(this.key, k)
            this.color = fraction(this.key, k + 1)
            this.pan = 2 * fraction(this.key, k + 2) - 1
            this.previous = this.level
            this.level = 0.38 + 0.62 * fraction(this.key, k + 3)
        }
        return t - this.at
    }
    drift(t: number, short: number, long: number) {
        this.sample(t, short, long)
        return this.previous + (this.level - this.previous) * ease(t, this.at, this.next)
    }
}

// Both tone and filtered air carry their phase across blocks. A one-pole
// pair cuts a band out of a fresh sample stream. No audio buffers loop.
class Source {
    readonly rate: number
    state: number
    phase = 0
    slow = 0
    fast = 0
    l = 0
    r = 0
    constructor(rate: number, seed: number) {
        this.rate = rate
        this.state = seed
    }
    write(left: Float32Array, right: Float32Array, hz: number, gain: number, pan: number, noise = false) {
        if (gain === 0 && this.l === 0 && this.r === 0) {
            return
        }
        const length = left.length
        const step = (tau * hz) / this.rate
        const fast = 1 - Math.exp(-step * 1.7)
        const slow = 1 - Math.exp(-step * 0.48)
        const l = gain * Math.sqrt((1 - pan) * 0.5)
        const r = gain * Math.sqrt((1 + pan) * 0.5)
        const dl = (l - this.l) / length
        const dr = (r - this.r) / length
        for (let i = 0; i < length; i++) {
            let value: number
            if (noise) {
                this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
                const white = this.state / 2147483648 - 1
                this.slow += (white - this.slow) * slow
                this.fast += (white - this.fast) * fast
                value = this.fast - this.slow
            } else {
                this.phase += step
                if (this.phase >= tau) {
                    this.phase -= tau
                }
                value = Math.sin(this.phase)
            }
            this.l += dl
            this.r += dr
            left[i] = (left[i] ?? 0) + value * this.l
            right[i] = (right[i] ?? 0) + value * this.r
        }
        this.l = l
        this.r = r
    }
}

export class Seascape {
    readonly rate: number
    readonly seed: number
    readonly lanes: Lane[]
    readonly voices: Source[]
    private index = 0
    private left: Float32Array = new Float32Array(0)
    private right: Float32Array = new Float32Array(0)
    private lowL = 0
    private lowR = 0
    private wet = 0
    private gain = 0
    constructor(rate: number, seed: number) {
        this.rate = rate
        this.seed = seed
        this.lanes = Array.from({ length: 16 }, (_, k) => new Lane(seed + 2939 * (k + 1)))
        this.voices = Array.from({ length: 48 }, (_, k) => new Source(rate, seed + 107813 * (k + 1)))
    }
    private lane(n: number) {
        const lane = this.lanes[n]
        if (!lane) {
            throw new RangeError('Missing lane')
        }
        return lane
    }
    private play(hz: number, gain: number, pan: number, noise = false) {
        const source = this.voices[this.index++]
        if (!source) {
            throw new RangeError('Missing voice')
        }
        source.write(this.left, this.right, hz, gain, pan, noise)
    }
    private shore(s: Ear, holiday: number, wind: number) {
        const time = s.seconds
        // Three birds with different registers and contours. The last
        // departure follows the visible pairs, even on a delayed tide.
        for (let i = 0; i < 3; i++) {
            const gull = this.lane(4 + i)
            const age = gull.sample(time, 6 + i, 20 + 4 * i)
            const q = age - 0.71 - 0.94 * i - gull.level * 0.63
            const cry =
                swell(q, 0.42 + 0.49 * gull.color) +
                (gull.level < 0.56 ? 0 : 0.24 + 0.52 * gull.color) * swell(q - 0.57 - gull.color * 0.38, 0.47)
            const away = 1 - ease(s.time, tide.offWatch - 8 + 4 * i, tide.offWatch + 5 + 4 * i)
            const hz = 524 + 152 * i + 180 * gull.color + cry * (423 + 97 * wind) + 24 * Math.sin(q * 29)
            const amp = mix.gull * gull.level * cry * away
            this.play(hz, amp, gull.pan)
            this.play(hz * 2.013, amp * 0.29, gull.pan)
        }
        // Unintelligible vowel clusters carrying from the beach.
        for (let i = 0; i < 2; i++) {
            const crowd = this.lane(7 + i)
            const age = crowd.sample(time, 2.4, 9.2) - 0.67 - 0.62 * i
            const syllables =
                swell(age, 1.63) *
                (0.53 + 0.39 * Math.sin(age * (11 + 7 * crowd.level) + crowd.pan * 4) + 0.08 * Math.cos(age * 32))
            const base = 137 + 95 * i + 67 * crowd.color + 22 * Math.sin(age * 9)
            const level = holiday * syllables * crowd.level * 0.014
            this.play(base, level, crowd.pan)
            this.play(base * 2.007, level * 0.76, crowd.pan)
            this.play(base * (i === 0 ? 4 : 3), level * 0.62, crowd.pan)
            this.play(1070 + 380 * crowd.color, level * 2.3, crowd.pan, true)
        }
        // A few notes drifting over from shore. Phrases change register,
        // omit notes and disappear before the long quiet.
        const air = this.lane(9)
        const age = air.sample(time, 19, 38) - 5
        const root = air.color > 0.53 ? 294 : 330
        for (let i = 0; i < 4; i++) {
            const draw = fraction(air.key, air.count * 133 + i)
            const start = i * (0.73 + 0.35 * air.level) + i * i * 0.061 + draw * 0.32
            const interval = draw < 0.28 ? 1 : draw < 0.51 ? 1.5 : draw < 0.79 ? 1.25 : 0.75
            const note =
                (draw < 0.19 ? 0 : decay(age - start, 0.57 + 0.35 * draw, 0.096)) *
                holiday *
                (1 - ease(s.time, 107, 142))
            this.play(root * interval + air.pan * 2, note * (i === 2 ? 0.009 : 0.016) * air.level, air.pan * 0.74)
        }
        const ropes = this.lane(10)
        const knock = ropes.sample(time, 0.62, 6.72) - 0.52
        const ring =
            (decay(knock, 0.18, 0.008) + decay(knock - 0.16 - ropes.color * 0.22, 0.106, 0.009) * 0.49) *
            ropes.level *
            s.mast
        const mast = 845 + 226 * ropes.color
        const box = 1 - ease(s.time, tide.undertow, tide.open)
        this.play(mast, ring * 0.066 * box, s.bearing)
        this.play(mast * 2.67, ring * 0.032 * box, s.bearing)
        this.play(1810, ring * 0.175 * box, s.bearing, true)
    }
    private surface(s: Ear) {
        const seconds = s.seconds
        const body = this.lane(0)
        const roll = body.drift(seconds, 0.42, 2.47)
        const ear = this.lane(1)
        const lap = ear.sample(seconds, 0.37, 2.63)
        const breeze = this.lane(2)
        const wind = breeze.drift(seconds, 3.42, 12.2)
        const gust = this.lane(3).drift(seconds, 1.3, 4.8)
        const pan = Math.sin(seconds * 0.083 + 2.56 * wind)
        const holiday = 1 - ease(s.time, 69, 196)
        this.play(209 + 421 * roll, mix.sea * roll * s.swell, -0.47, true)
        this.play(
            610 + 938 * ear.color,
            ear.level * 0.29 * swell(lap, 0.26 + 0.81 * ear.color) * s.swell,
            ear.pan,
            true,
        )
        this.play(530 + 1487 * gust, mix.breeze * wind * gust, pan, true)
        this.play(164 + 344 * wind, 0.14 * gust, -pan, true)
        this.play(1180 + 426 * roll, 0.064 * holiday * wind, 0.55, true)
        this.shore(s, holiday, wind)
        const stroke = Math.floor(s.turns)
        const force = 0.71 + 0.55 * fraction(this.seed, stroke + 483)
        const pitch = 622 + 704 * fraction(this.seed, stroke + 179)
        this.play(pitch * (0.66 + s.splash * 0.7), s.splash * force * 0.46, body.pan * 0.49, true)
        this.play(pitch * 0.37, s.work * force * 0.18 * (0.35 + s.splash), -0.24, true)

        // Short responses from the things within reach.
        this.play(1362, 0.065 * decay(s.ring, 0.23), 0)
        this.play(668, 0.13 * decay(s.bell, 1.14), -0.33)
        this.play(239, 0.094 * decay(s.bell - actions.replyS, 1.68), 0.52)
        const thread = ease(s.kite, 0, 2) * (1 - ease(s.kite, 9, 15))
        this.play(1170 + 110 * wind + 180 * thread, thread * 0.12, 0.34, true)
    }
    private below(s: Ear) {
        const panic = ease(s.time, tide.measure, tide.below)
        const wet = this.wet
        const wind = this.lane(11).drift(s.seconds, 1.36, 4.84)
        this.play(118 + 95 * wind, wet * (0.31 + 0.37 * wind + 0.26 * panic), 0.13, true)
        const bubbles = this.lane(12)
        const age = bubbles.sample(s.seconds, 0.131, 1.09)
        const group = decay(age, 0.072, 0.009) + bubbles.color * 0.68 * decay(age - 0.11, 0.061, 0.008)
        const bubble = wet * (0.36 + s.work) * bubbles.level * group
        this.play(234 + 464 * bubbles.color + age * 1280, bubble * 0.069, bubbles.pan)
        this.play(1870, bubble * 0.112, bubbles.pan, true)
        const inhale = Math.sin(s.breath)
        const effort = 0.5 + s.work * 0.65 + panic * 0.66
        const rasp = 1 + 0.19 * Math.sin(s.seconds * 0.97) + 0.18 * Math.cos(s.seconds * 1.67)
        const air = mix.breath * effort * (1 - wet * 0.94) * Math.abs(inhale) ** 2.6 * rasp
        this.play(782 + 272 * inhale + 119 * wind, air + decay(s.gasp, 0.5, 0.08) * 0.39, -0.097, true)
        const lub = decay(s.pulse, 0.045 + 0.021 * wind)
        const dub = decay(s.pulse - 0.153 - 0.032 * wind, 0.076)
        this.play(56 + lub * 33 + dub * 21, (lub + 0.56 * dub) * mix.heart * (0.12 + 0.55 * wet + panic), 0)
        const slip = decay(s.cut, 0.094)
        const impact = decay(s.age - strain.slipS, 0.11)
        const latch = s.clunk ? decay(s.age - strain.latchS, 0.32) : 0
        this.play(122 - latch * 61 + impact * 18, impact * 0.065 + latch * 0.082, 0)
        this.play(320 + s.tension * 122 + slip * 670, 0.23 * s.tension + 0.49 * slip + 0.3 * impact, 0.28, true)
        // At first only a distant fundamental and its fifth carry. Later a
        // second call overlaps from the opposite bearing, below the waves.
        const ageOfCall = this.lane(13)
        const earlier = ageOfCall.sample(clamp(s.time - 116, 0, 220), 27, 61)
        const last = s.time - tide.gather - 3 - ageOfCall.color * 5
        const ageS = last < 0 ? earlier + Math.max(0, s.time - 336) : last
        const near = ease(s.time, tide.undertow, tide.gather)
        const length = 6.4 + ageOfCall.color * 4.6
        const low = mix.lowHz + ageOfCall.level * 9 - 7 * near
        const level = swell(ageS, length) * (mix.drone * 0.5 + 0.13 * near + wet * 0.031)
        const voice = low + 1.6 * Math.sin(ageS * 0.52) + 0.18 * Math.sin(ageS * 3.8)
        this.play(voice, level, -0.76)
        this.play(voice * 2.014, level * 0.51, -0.76)
        this.play(voice * 3.01, level * 0.29, -0.76)
        const delay = ageS - length * 0.74
        const answer = swell(delay, length * 1.35) * (0.13 + 0.06 * wet) * near
        const reply = low * 0.917 + 2.03 * Math.sin(delay * 0.39)
        this.play(reply, answer, 0.84)
        this.play(reply * 2.03, answer * 0.63, 0.84)
        this.play(reply * 3.024, answer * 0.34, 0.84)
    }
    render(s: Ear, left: Float32Array, right: Float32Array) {
        left.fill(0)
        right.fill(0)
        this.left = left
        this.right = right
        this.index = 0
        this.surface(s)
        // Two worlds on either side of the ear. The change in bandwidth
        // takes longer than the contact itself.
        this.wet += (s.water - this.wet) * (1 - Math.exp(-left.length / (this.rate * 0.061)))
        const cutoff = 11500 * (1 - this.wet) ** 3 + 365
        const alpha = 1 - Math.exp((-tau * cutoff) / this.rate)
        const outside = 1 - 0.81 * this.wet
        for (let i = 0; i < left.length; i++) {
            this.lowL += ((left[i] ?? 0) - this.lowL) * alpha
            this.lowR += ((right[i] ?? 0) - this.lowR) * alpha
            left[i] = this.lowL * outside
            right[i] = this.lowR * outside
        }
        this.below(s)
        const hush = ease(s.time, tide.lull - 4, tide.lull + 4) * (1 - ease(s.time, tide.shade, tide.shade + 9))
        const last = 1 - ease(s.time, 386, 395)
        const target = mix.master * (1 - 0.93 * hush) * last * ease(s.seconds, 0, 0.67)
        const change = (target - this.gain) / left.length
        for (let i = 0; i < left.length; i++) {
            this.gain += change
            left[i] = Math.tanh((left[i] ?? 0) * this.gain)
            right[i] = Math.tanh((right[i] ?? 0) * this.gain)
        }
        this.gain = target
    }
}
