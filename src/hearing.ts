import { decay, Drops, fraction, Lane, Reflection, Source, swell } from './acoustics.ts'
import type { Bearing } from './acoustics.ts'
import { clamp, ease, tau } from './bay.ts'
import type { Ear } from './listener.ts'
import { actions, mix, pace, strain, tide } from './pace.ts'
import { pressure } from './passage.ts'

export { Ear } from './listener.ts'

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
    private elapsed = 0
    private foam = 0
    private rush = 0
    private exertion = 0
    private debt = 0
    private breathAt = -10
    private readonly sprayL: Drops
    private readonly sprayR: Drops
    private readonly bubbles: Drops
    private readonly returnL: Reflection
    private readonly returnR: Reflection
    private gain = 0
    constructor(rate: number, seed: number) {
        this.rate = rate
        this.seed = seed
        this.returnL = new Reflection(rate * 0.0317)
        this.returnR = new Reflection(rate * 0.0523)
        this.sprayL = new Drops(rate, seed + 143)
        this.sprayR = new Drops(rate, seed + 527)
        this.bubbles = new Drops(rate, seed + 817)
        this.lanes = Array.from({ length: 24 }, (_, k) => new Lane(seed + 2939 * (k + 1)))
        this.voices = Array.from({ length: 72 }, (_, k) => new Source(rate, seed + 107813 * (k + 1)))
    }
    private lane(n: number) {
        const lane = this.lanes[n]
        if (!lane) {
            throw new RangeError('Missing lane')
        }
        return lane
    }
    private play(hz: number, gain: number, pan: number | Bearing, q = 0) {
        const source = this.voices[this.index++]
        if (!source) {
            throw new RangeError('Missing voice')
        }
        source.write(this.left, this.right, hz, gain, pan, q)
    }
    private shore(s: Ear, holiday: number, wind: number) {
        const time = this.elapsed
        for (let i = 0; i < s.birds.length; i++) {
            const bird = s.birds[i]
            if (!bird) {
                continue
            }
            const gull = this.lane(4 + i)
            const age = gull.sample(time, 5 + i, 20 + 4 * i) - 0.66 - i * 1.23 - gull.level
            const rasp = fraction(gull.key, gull.count + 109)
            const duration = 0.24 + 0.81 * gull.color
            const cry = swell(age, duration)
            const again = age - duration * (0.72 + rasp * 0.64)
            const answer = gull.level < 0.61 ? 0 : swell(again, 0.19 + 0.34 * rasp) * gull.level
            const away = 1 - ease(s.time, tide.offWatch - 6 + 4 * i, tide.offWatch + 8 + 4 * i)
            const pitch = 563 + 152 * i + 175 * rasp + 21 * Math.sin(age * (21 + 14 * rasp))
            const hz = pitch + 492 * cry - 173 * ease(age, 0, duration) + 316 * answer
            const level = mix.gull * (cry + answer) * away * gull.level
            this.play(hz, level, bird)
            this.play(hz * (2.007 + 0.02 * rasp), level * (0.22 + 0.17 * wind), bird)
            this.play(hz * 1.21, level * 0.24, bird, 3.8)
        }
        // Sound carries off the strand in short, unintelligible clusters.
        for (let i = 0; i < 2; i++) {
            const crowd = this.lane(7 + i)
            const age = crowd.sample(time, 1.94, 10.3) - 0.55 - 1.52 * i
            const cadence = 9 + 12 * crowd.level
            const syllables =
                swell(age, 0.69 + 1.48 * crowd.color) *
                (0.56 + 0.34 * Math.sin(age * cadence + crowd.pan * 4) + 0.1 * Math.cos(age * 32))
            const base = 137 + 95 * i + 67 * crowd.color + 22 * Math.sin(age * 9)
            const level = holiday * syllables * crowd.level * 0.022
            this.play(base, level * 0.63, s.beach)
            this.play(base * 2.007, level * 0.81, s.beach)
            this.play(base * (i === 0 ? 4 : 3), level * 0.46, s.beach)
            this.play(860 + 560 * crowd.color, level * 0.71, s.beach, 1.73)
        }
        const surf = this.lane(9).drift(time, 1.8, 5.3)
        this.play(1140 + surf * 627, holiday * (0.008 + 0.016 * wind) * surf, s.beach, 0.72)
        const ropes = this.lane(10)
        const knock = ropes.sample(time, 0.86, 11.8 - 3.4 * wind) - 0.38 - 0.33 * ropes.level
        const second = knock - 0.12 - ropes.color * 0.31
        const bounce = ropes.pan < -0.18 ? 0 : decay(second, 0.08, 0.009) * 0.56
        const tail = ropes.pan < 0.68 ? 0 : decay(second - 0.09 - ropes.level * 0.23, 0.096, 0.012) * 0.27
        const ring =
            (decay(knock, 0.04 + 0.18 * ropes.color, 0.006 + 0.018 * (1 - ropes.level)) + bounce + tail) *
            ropes.level *
            (0.21 + wind) *
            (1 - ease(s.time, tide.undertow, tide.open))
        const mast = 795 + 221 * ropes.color
        this.play(mast, ring * 0.061, s.mast)
        this.play(mast * 2.67, ring * 0.029, s.mast)
        this.play(1810, ring * 0.025, s.mast, 0.8)
        this.play(223 + 119 * surf, (wind + 0.12) * surf * 0.016, s.pier, 3.5)

        const age = s.bell + this.elapsed - s.seconds
        const strike = fraction(this.seed, Math.round((s.seconds - s.bell) * pace.hz))
        const bronze = decay(age, 0.78 + strike * 0.52, 0.017)
        this.play(668, 0.095 * bronze, s.bellAt)
        this.play(671.4, 0.036 * bronze, s.bellAt)
        this.play(1732, 0.051 * decay(age, 0.18 + 0.2 * strike, 0.009), s.bellAt)
        const reply = age - actions.replyS
        this.play(239, 0.074 * decay(reply, 1.23), s.line)
        this.play(623, 0.039 * decay(reply, 0.71), s.line)
        const paper = this.lane(19)
        const flutter = swell(paper.sample(time, 0.15, 1.49), 0.12 + paper.color * 0.33)
        const thread = ease(s.kite, 0, 1) * (0.46 + wind) * paper.level
        this.play(1200 + 590 * wind, thread * (0.008 + 0.026 * flutter), s.paper, 1.12)
        this.play(395 + 315 * flutter, thread * 0.016 * flutter, s.paper, 2.1)
    }

    private gear(s: Ear) {
        // A faint slosh at the floating target. A short hollow tap at
        // contact, then water falling back. Small loops have a harder rim.
        const touch = Math.round((s.seconds - s.ring) * pace.hz)
        const size = fraction(this.seed, touch + 1302)
        const tilt = fraction(this.seed, touch + 5163)
        const small = s.leg >= 5 && s.leg <= 7
        const age = s.ring + this.elapsed - s.seconds
        const pitch = (small ? 861 : 581) + 186 * size
        const bounce = fraction(this.seed, touch + 739)
        const tap = decay(age, 0.039 + 0.109 * tilt, (small ? 0.005 : 0.009) + 0.029 * size)
        const flick = decay(age - 0.044 - 0.117 * size, 0.028 + 0.064 * size, 0.009)
        const rim = (0.96 + 0.23 * size) * tap + ease(bounce, 0.26, 0.94) * 0.69 * flick
        const near = s.visible ? ease(s.target.gain, 0.25, 0.55) : 0
        this.play(884 + 183 * s.splash, near * (0.006 + 0.011 * this.foam), s.target, 1.93)
        this.play(pitch * (1 + 0.14 * tap - 0.07 * flick), 0.064 * rim, s.contact)
        this.play(pitch * (2.17 + 0.38 * tilt), (0.026 + 0.027 * bounce) * tap, s.contact)
        this.play(1080 + 530 * tilt, 0.018 * tap + 0.021 * flick, s.contact, 1.25)
        this.play(350 + 270 * s.work, s.holding ? this.foam * 0.015 : 0, 0.21, 2.3)

        const drag = fraction(this.seed, s.tries + 291)
        const slip = decay(s.cut, 0.094)
        const impact = decay(s.age - strain.slipS, 0.082 + 0.06 * drag)
        const latch = s.tries === 3 ? decay(s.age - strain.latchS, 0.32) : 0
        const grind = this.lane(20).drift(this.elapsed, 0.037, 0.31)
        this.play(122 - latch * 61 + impact * 18 + 23 * drag, impact * 0.065 + latch * 0.082, s.wheel)
        this.play(
            313 + s.tension * 149 + slip * 670,
            0.026 * s.tension * grind + 0.047 * slip + 0.024 * impact,
            s.wheel,
            1.42,
        )
        this.play(670 + 130 * grind, 0.013 * grind * s.tension * drag, s.wheel, 6)
    }
    private surface(s: Ear, dt: number) {
        const time = this.elapsed
        const roll = this.lane(0).drift(time, 0.52, 3.4)
        const breeze = this.lane(2).drift(time, 3.42, 12.2)
        const gust = this.lane(3).drift(time, 0.7, 4.8)
        const wind = breeze * (0.33 + gust) * s.swell
        const crest = ease(s.surface, -0.13, 0.18)
        const close = 1 - ease(s.lift, 0.3, 1.6)
        const wash = (0.105 + 0.895 * s.swell) * (0.38 + 0.62 * close) * (0.54 + 0.56 * roll + 0.37 * wind)
        const holiday = 1 - ease(s.time, 69, 196)
        const direction = Math.sin(2.04 - s.yaw + 0.48 * (gust - 0.5))
        this.play(132 + 90 * roll, 0.015 * wash, direction * 0.37, 0.84)
        this.play(463 + 470 * crest, (0.004 + 0.01 * wind) * wash, -direction * 0.55, 0.6)
        this.play(280 + 215 * gust, 0.012 * wind, direction, 0.67)
        this.play(1120 + 1780 * wind, 0.006 * wind * gust, direction * 0.78, 0.52)

        // A breaststroke moves both hands together. The opening fan, return
        // and trailing wake carry different amounts of air on either side.
        const stroke = Math.floor(s.turns * 2)
        const out = stroke % 2 === 0
        const travel = clamp(s.speed / 3.2)
        const energy = s.work * s.drive * 0.38 + travel * 0.47
        const foam = s.splash * (out ? 0.8 : 0.54) + energy * 0.25 + 0.52 * this.rush
        this.foam += (foam - this.foam) * (1 - Math.exp(-dt / (foam > this.foam ? 0.038 : 0.34)))
        this.play(188 + 163 * travel, 0.021 * energy, s.side * 0.48, 1.15)
        for (let i = 0; i < 2; i++) {
            const side = 2 * i - 1
            const lap = this.lane(i ? 1 : 14)
            const age = lap.sample(time, 0.21 + 0.24 * (1 - wind), 2.95 - 1.05 * wind)
            const duration = 0.19 + 0.87 * lap.color
            const curl = swell(age, duration) * lap.level * wash * (0.36 + 0.81 * crest)
            const fizz = this.lane(15 + i).drift(time, 0.037, 0.24)
            const force = fraction(this.seed, 7 * stroke + i + 382)
            const reach = side * (0.18 + 1.24 * s.width)
            // Only part of the fan breaks the surface. A crest catches
            // the palm earlier, and the rest of the water drains off later.
            const onset = 0.08 + 0.31 * fraction(this.seed, stroke * 7 + i + 384) - 0.11 * crest
            const fan = swell(2 * s.turns - stroke - onset, 0.16 + 0.33 * force)
            const burst = (0.16 + 0.37 * fizz + 1.17 * fan) * (0.33 + 0.91 * force)
            const spray = s.splash * burst * (1 + 0.45 * s.side * side) * (out ? 1 : 0.73)
            const edge = (0.4 + fizz) * (curl + 0.62 * this.foam)
            const band = 580 + 1250 * lap.color + 419 * fizz
            this.play(225 + 233 * fizz + 140 * crest, wash * (0.005 + 0.009 * fizz) + curl * 0.018, side * 0.77, 0.87)
            this.play(band, 0.017 * edge, side * (0.53 + 0.28 * lap.color), 0.74)
            this.play((out ? 430 : 780) + 660 * force + 342 * fizz, 0.023 * spray, reach, 0.86 + fizz)
            this.play(2100 + 2480 * fizz, (0.007 * edge + 0.009 * spray) * close, side * 0.65, 1.04)
            const drops = i ? this.sprayR : this.sprayL
            const flux = close * (0.12 * wind + edge + 1.4 * spray)
            drops.write(this.left, this.right, 2 + 18 * flux, 0.078 * Math.min(1, flux), side * 0.56, 910 + 1320 * fizz)
        }
        this.shore(s, holiday, wind)
    }

    private waterline(s: Ear, dt: number) {
        const before = this.wet
        this.wet += (s.water - before) * (1 - Math.exp(-dt / (s.water > before ? 0.042 : 0.096)))
        this.rush = Math.min(1, this.rush * Math.exp(-dt * 3.8) + Math.abs(this.wet - before))
        // The ear clears slowly on the way up. Distance from the interface
        // determines how much of the outside world is still transmitted.
        const cutoff = 11400 * (1 - this.wet) ** 3 + 190 + 265 / (1 + s.depth)
        const alpha = 1 - Math.exp((-tau * cutoff) / this.rate)
        const outside = 1 - this.wet * (1 - 0.41 / (1 + s.depth * 0.42))
        const left = this.left
        const right = this.right
        for (let i = 0; i < left.length; i++) {
            this.lowL += ((left[i] ?? 0) - this.lowL) * alpha
            this.lowR += ((right[i] ?? 0) - this.lowR) * alpha
            left[i] = this.lowL * outside
            right[i] = this.lowR * outside
        }
    }

    private below(s: Ear) {
        const wet = this.wet
        const compression = s.depth / (s.depth + 7)
        const flow = this.lane(11).drift(this.elapsed, 1.36, 4.84)
        const current = wet * (0.42 + 0.47 * flow + 0.63 * compression)
        const motion = clamp((Math.abs(s.vertical) + s.speed) / 4)
        this.play(98 - 57 * compression + 19 * flow, current * 0.027, -0.12, 1.7)
        this.play(161 + 84 * flow, 0.013 * current, 0.52, 0.96)
        this.play(212 + 159 * motion, wet * (0.023 * motion + 0.012 * s.work * s.drive), s.side * 0.6 - 0.24, 0.92)
        this.play(332 + 260 * flow, 0.032 * this.rush, 0.17, 0.74)
        const trail = this.lane(12)
        const age = trail.sample(this.elapsed, 0.38, 3.41)
        const air = swell(age, 0.12 + 0.69 * trail.color) * trail.level * wet
        const flux = air * (0.46 + 0.56 * s.work) + this.rush + wet * this.foam
        this.play(552 + 290 * trail.color, flux * 0.011, trail.pan * 0.66, 1.64)
        this.bubbles.write(this.left, this.right, 1.2 + 41 * flux, 0.069 * flux, trail.pan * 0.61, 470 + 327 * flow)
    }

    private body(s: Ear, dt: number) {
        const load = Math.max(s.work, s.tension, clamp((s.bpm - mix.restBpm) / 68))
        this.exertion += (load - this.exertion) * (1 - Math.exp(-dt / (load > this.exertion ? 0.79 : 4.9)))
        this.debt = Math.max(1 - s.air, this.debt * Math.exp(-dt * 0.53))
        const extra = this.elapsed - s.seconds
        if (s.gasp >= 0 && s.gasp < 1) {
            this.breathAt = s.seconds - s.gasp
        }
        const drift = this.lane(18).drift(this.elapsed, 2.8, 7.1)
        const cycle = (s.breath + (extra * tau * (1 + 0.52 * s.work)) / mix.inhaleS) / tau + 0.37 * drift
        const count = Math.floor(cycle)
        const width = fraction(this.seed, count + 43)
        const shape = fraction(this.seed, count + 2175)
        const u = cycle - count
        const draw = swell(u - 0.03 * shape, 0.24 + 0.16 * width)
        const letOut = swell(u - 0.37 - 0.16 * width, 0.29 + 0.17 * shape)
        const rasp = this.lane(17).drift(this.elapsed, 0.026, 0.114)
        const age = this.elapsed - this.breathAt
        const refill = decay(age, 0.28 + this.debt * 0.66, 0.115 + width * 0.07)
        const effort = 0.27 + this.exertion * 0.61 + this.debt * 0.48
        const breath = mix.breath * (1 - this.wet) * (0.056 + 0.041 * rasp)
        const inhale = draw * effort * ease(age, 0.45, 1.6) + (0.73 + 3.9 * this.debt) * refill
        const exhale = letOut * effort * (0.53 + width * 0.25) * ease(age, 0.7, 1.36)
        this.play(375 + 223 * shape + 87 * inhale, breath * (0.54 * inhale + exhale), 0.065, 1.43)
        this.play(960 + 264 * rasp + 319 * draw, breath * (inhale + exhale * 0.36), -0.082, 1.26)
        this.play(2310 + 320 * width, breath * (0.39 * inhale + 0.12 * exhale), 0.158, 0.91)

        // Felt through the chest. The two valves don't shut at a fixed
        // interval. Little carries in open air, even when the rate is high.
        const id = Math.round((s.seconds - s.pulse) * pace.hz)
        const strength = fraction(this.seed, id + 8231)
        const gap = fraction(this.seed, id + 1377)
        const beat = s.pulse + extra
        const first = decay(beat, 0.036 + 0.045 * gap, 0.019 + strength * 0.014)
        const second = decay(beat - 0.096 - 0.11 * gap, 0.043 + 0.038 * strength, 0.018)
        const contact = 0.027 + this.wet * (0.22 + 0.36 * this.debt) + 0.081 * this.exertion
        const weight = mix.heart * contact * (0.34 + 0.63 * strength)
        this.play(49 + 19 * first + 16 * second, weight * (first + 0.43 * second), 0)
        this.play(103 + 21 * gap, 0.34 * weight * (first + 0.63 * second), -0.08, 2.4)
    }
    private distance(s: Ear) {
        // A long, uncertain sound across the bay. Each occurrence has its
        // own contour and gaps. Let its upper texture carry on small speakers.
        const call = this.lane(13)
        const age = call.sample(Math.max(0, s.time - 116), 31, 59)
        const length = 5.7 + 7.2 * call.color
        const bend = fraction(this.seed, 517 + call.count)
        const broken = 1 - (0.26 + bend * 0.67) * swell(age - 0.27 * length, 0.37 * length)
        const ripple = this.lane(21).drift(this.elapsed, 0.13, 0.82)
        const fold = swell(age, length) * broken * (0.54 + 0.46 * ripple)
        const hz = mix.lowHz + 11 * call.level + 6.4 * bend - (3.6 + 4.2 * bend) * ease(age, 1, length)
        const level = mix.drone * fold * (0.61 + 0.53 * this.wet) * (1 - ease(s.time, 301, 322))
        const from = call.pan < 0 ? s.west : s.east
        this.play(hz + ripple, level, from)
        this.play(hz * 2.06 + 2 * ripple, level * 0.41, from, 6.7)
        this.play(318 + 96 * bend, level * 0.19 * ripple, from, 4.8)

        // The far pass and the rolling wake use the same 3D trajectory as
        // the view. The displacement builds over seconds, then releases into
        // the air. Leave space afterwards even as the distance closes.
        const crest = pressure(s.time)
        const surge = pressure(s.time - 0.94)
        const recede = 1 - ease(s.time, 360, 382) * 0.76
        const weight = s.clarity * (0.41 + 0.63 * this.wet) * recede
        const rumble = this.lane(22).drift(this.elapsed, 0.54, 3.3)
        const grain = this.lane(23).drift(this.elapsed, 0.12, 0.41)
        const low = 31 + 7 * rumble + 1.38 * grain - 4.2 * crest
        const voice = ease(rumble, 0.41, 0.91) * (1 - 0.76 * swell(s.time - 337, 7.3))
        const body = weight * (0.18 + 0.78 * voice + 0.76 * crest)
        this.play(low, body * 0.076, s.passing)
        this.play(low * 1.87 + grain * 4, body * 0.039, s.passing, 4.1)
        this.play(low * 3.23, body * 0.026 * grain, s.passing, 3.7)
        this.play(366 + 84 * rumble, body * 0.014 * grain, s.passing, 2.8)
        this.play(144 + 61 * rumble, weight * 0.145 * crest, s.passing, 1.26)
        this.play(426 + 164 * grain, weight * 0.134 * surge, s.passing, 1.13)
        // Displaced water spreads around us, but still favours the
        // approaching side and falls away with the source.
        const wake = weight * surge * s.passing.gain
        this.play(814 + 172 * grain, wake * (0.072 + 0.102 * grain), 0.32 * s.passing.pan, 1.33)
        this.play(206 + 69 * grain, wake * 0.233, 0.46 * s.passing.pan, 0.97)
    }
    render(s: Ear, left: Float32Array, right: Float32Array) {
        left.fill(0)
        right.fill(0)
        this.left = left
        this.right = right
        this.index = 0
        // Bound extrapolation between snapshots. Keep tide events on the
        // simulation clock through holds, even at low display rates.
        const dt = left.length / this.rate
        this.elapsed = clamp(this.elapsed + dt, s.seconds, s.seconds + 0.065)
        this.surface(s, dt)
        this.waterline(s, dt)
        this.below(s)
        this.gear(s)
        this.distance(s)
        const cutoff = 1 - this.wet * Math.exp((-tau * (540 + 890 / (1 + s.depth))) / this.rate)
        const transit = 0.41 + 0.46 * (s.depth / (s.depth + 9))
        const motion = clamp(s.surface * 0.39, -0.11, 0.11)
        for (let i = 0; i < left.length; i++) {
            left[i] = this.returnL.sample(left[i] ?? 0, cutoff, this.wet, transit + motion)
            right[i] = this.returnR.sample(right[i] ?? 0, cutoff, this.wet, transit - motion)
        }
        this.body(s, dt)
        const hush = ease(s.time, tide.lull - 4, tide.lull + 4) * (1 - ease(s.time, tide.shade, tide.shade + 9))
        const last = 1 - ease(s.time, 386, 395)
        const still = ease(s.time, tide.lull + 4, tide.lull + 9) * (1 - ease(s.time, tide.shade - 6, tide.shade))
        const target = mix.master * (1 - 0.89 * hush) * (1 - still) * last * ease(s.seconds, 0, 0.67)
        const change = (target - this.gain) / left.length
        // Reserve reconstruction headroom even if several events coincide.
        for (let i = 0; i < left.length; i++) {
            this.gain += change
            left[i] = 0.45 * Math.tanh(((left[i] ?? 0) * this.gain) / 0.45)
            right[i] = 0.45 * Math.tanh(((right[i] ?? 0) * this.gain) / 0.45)
        }
        this.gain = target
    }
}
