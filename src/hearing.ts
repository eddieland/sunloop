import { decay, Drops, fraction, Lane, Reflection, Source, swell } from './acoustics.ts'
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
    surface = 0
    lift = 0
    vertical = 0
    speed = 0
    width = 0
    drive = 0
    side = 0
    yaw = 0
    air = 1
    bpm = 0
    read(s: Swim) {
        this.seed = s.seed
        this.seconds = s.clock.timeS
        this.time = s.time
        this.surface = s.surface
        this.lift = s.y + s.cycle.lift - this.surface
        this.water = 1 - ease(this.lift, 0.032, 0.232)
        this.depth = Math.max(0, this.surface - s.y)
        this.vertical = s.vy
        this.speed = Math.hypot(s.vx, s.vz)
        this.width = s.cycle.width
        this.drive = s.cycle.drive
        this.side = s.cycle.lateral
        this.yaw = s.yaw
        this.air = s.air
        this.bpm = s.bpm
        this.swell = s.swell
        this.work = s.effort
        this.splash = s.cycle.splash
        this.turns = s.cycle.turns
        this.breath = s.breath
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
    private play(hz: number, gain: number, pan: number, q = 0) {
        const source = this.voices[this.index++]
        if (!source) {
            throw new RangeError('Missing voice')
        }
        source.write(this.left, this.right, hz, gain, pan, q)
    }
    private shore(s: Ear, holiday: number, wind: number) {
        const time = this.elapsed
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
            this.play(1070 + 380 * crowd.color, level * 0.41, crowd.pan, 0.9)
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
        this.play(1810, ring * 0.027 * box, s.bearing, 0.8)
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
            const spray = s.splash * (0.29 + force) * (1 + 0.45 * s.side * side) * (out ? 1 : 0.73)
            const edge = (0.4 + fizz) * (curl + 0.62 * this.foam)
            const band = 580 + 1250 * lap.color + 419 * fizz
            this.play(225 + 233 * fizz + 140 * crest, wash * (0.005 + 0.009 * fizz) + curl * 0.018, side * 0.77, 0.87)
            this.play(band, 0.017 * edge, side * (0.53 + 0.28 * lap.color), 0.74)
            this.play((out ? 430 : 780) + 660 * force + 342 * fizz, 0.026 * spray, reach, 0.86 + fizz)
            this.play(2100 + 2480 * fizz, (0.007 * edge + 0.009 * spray) * close, side * 0.65, 1.04)
            const drops = i ? this.sprayR : this.sprayL
            const flux = close * (0.12 * wind + edge + 1.4 * spray)
            drops.write(this.left, this.right, 2 + 18 * flux, 0.078 * Math.min(1, flux), side * 0.56, 910 + 1320 * fizz)
        }
        this.shore(s, holiday, wind)
        // Short responses from the things within reach.
        this.play(1362, 0.065 * decay(s.ring, 0.23), 0)
        this.play(668, 0.13 * decay(s.bell, 1.14), -0.33)
        this.play(239, 0.094 * decay(s.bell - actions.replyS, 1.68), 0.52)
        const thread = ease(s.kite, 0, 2) * (1 - ease(s.kite, 9, 15))
        this.play(1170 + 110 * wind + 180 * thread, thread * 0.016, 0.34, 1.2)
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
        const id = Math.round((s.seconds - s.pulse) * 60)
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
        const wet = this.wet
        const slip = decay(s.cut, 0.094)
        const impact = decay(s.age - strain.slipS, 0.11)
        const latch = s.clunk ? decay(s.age - strain.latchS, 0.32) : 0
        this.play(122 - latch * 61 + impact * 18, impact * 0.065 + latch * 0.082, 0)
        this.play(320 + s.tension * 122 + slip * 670, 0.017 * s.tension + 0.052 * slip + 0.021 * impact, 0.28, 1.2)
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
        // Bound extrapolation between snapshots. Keep tide events on the
        // simulation clock through holds, even at low display rates.
        const dt = left.length / this.rate
        this.elapsed = clamp(this.elapsed + dt, s.seconds, s.seconds + 0.065)
        this.surface(s, dt)
        this.waterline(s, dt)
        this.below(s)
        const cutoff = 1 - this.wet * Math.exp((-tau * (540 + 890 / (1 + s.depth))) / this.rate)
        for (let i = 0; i < left.length; i++) {
            left[i] = this.returnL.sample(left[i] ?? 0, cutoff, this.wet)
            right[i] = this.returnR.sample(right[i] ?? 0, cutoff, this.wet)
        }
        this.body(s, dt)
        this.distance(s)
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
