import { clamp, ease, tau } from './bay.ts'

// Stateless draws for strokes and tides. Noise and each event lane have
// their own streams, so an extra bubble cannot reschedule a passing bird.
export function fraction(seed: number, key: number) {
    let n = Math.imul(seed ^ key, 0x45d9f3b)
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function decay(age: number, tail: number, attack = 0.024) {
    return age < 0 || age > tail * 9 ? 0 : ease(age, 0, attack) * Math.exp(-age / tail)
}
export function swell(age: number, length: number) {
    return ease(age, 0, length * 0.32) * (1 - ease(age, length * 0.36, length))
}
export class Lane {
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

// A zero Q selects a continuous oscillator. Otherwise feed fresh turbulence
// through a two-integrator state variable bandpass. Normalise by its noise
// power so that closing the band or using a different DAC rate doesn't
// inadvertently change the force of a wave.
export class Source {
    readonly rate: number
    state: number
    private phase = 0
    private band = 0
    private low = 0
    private l = 0
    private r = 0
    constructor(rate: number, seed: number) {
        this.rate = rate
        this.state = seed
    }
    write(left: Float32Array, right: Float32Array, hz: number, level: number, side: number, q: number) {
        if (!level && !this.l && !this.r) {
            return
        }
        const step = tau * clamp(hz / this.rate, 0.00001, 0.38)
        const g = Math.tan(step * 0.5)
        const k = q ? 1 / q : 0
        const a = 1 / (1 + g * (g + k))
        const gain = q ? level * Math.sqrt((3 * k) / (a * g)) : level
        const pan = clamp(side, -0.89, 0.89)
        const l = gain * Math.sqrt((1 - pan) * 0.5)
        const r = gain * Math.sqrt((1 + pan) * 0.5)
        const dl = (l - this.l) / left.length
        const dr = (r - this.r) / left.length
        for (let i = 0; i < left.length; i++) {
            let value: number
            if (q) {
                this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
                const white = this.state / 2147483648 - 1
                value = a * (this.band + g * (white - this.low))
                this.band = 2 * value - this.band
                this.low += 2 * g * value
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

// Each stream is a succession of short, damped resonances. Air trapped
// in a small cavity rings higher as the cavity shrinks. Wait in samples,
// with an exponential distribution whose rate follows the local flow.
export class Drops {
    readonly rate: number
    readonly key: number
    private count = 0
    private wait = 1
    private age = 0
    private duration = 0
    private step = 0
    private sweep = 0
    private envelope = 0
    private loss = 0
    private pan = 0
    private phase = 0
    constructor(rate: number, key: number) {
        this.rate = rate
        this.key = key
    }
    write(left: Float32Array, right: Float32Array, density: number, level: number, side: number, hz: number) {
        const step = density / this.rate
        for (let i = 0; i < left.length; i++) {
            if (this.age >= this.duration) {
                this.wait -= step
                if (this.wait > 0) {
                    continue
                }
                const n = ++this.count * 6
                const radius = 0.48 + fraction(this.key, n) ** 2 * 2.1
                const f = Math.min(this.rate * 0.32, hz / radius)
                this.step = (tau * f) / this.rate
                this.duration = this.rate * (0.008 + 0.021 * radius) * (0.5 + fraction(this.key, n + 1))
                this.loss = Math.exp(-5 / this.duration)
                this.sweep = (this.step * (0.08 + fraction(this.key, n + 2) * 0.53)) / this.duration
                this.envelope = level * (0.24 + 0.76 * fraction(this.key, n + 3) ** 2)
                this.pan = clamp(side + 0.72 * (fraction(this.key, n + 4) - 0.5), -0.85, 0.85)
                this.wait = -Math.log(1 - fraction(this.key, n + 5))
                this.phase = 0
                this.age = 0
            }
            const value = this.envelope * Math.sin(this.phase) * Math.min(1, this.age * 0.04)
            left[i] = (left[i] ?? 0) + value * (0.75 - this.pan * 0.44)
            right[i] = (right[i] ?? 0) + value * (0.75 + this.pan * 0.44)
            this.phase += this.step
            this.step += this.sweep
            this.envelope *= this.loss
            this.age++
        }
    }
}

// Two paths back from the surface. Keep the dry arrivals clear of the
// returns. Unequal transit times spread the reflection without inverting
// either channel when the listener folds the sound down to mono.
export class Reflection {
    private readonly line: Float32Array
    private position = 0
    private direct = 0
    private echo = 0
    constructor(samples: number) {
        this.line = new Float32Array(Math.round(samples))
    }
    sample(value: number, cutoff: number, wet: number) {
        this.direct += cutoff * (value - this.direct)
        const back = this.line[this.position] ?? 0
        this.echo += cutoff * (back - this.echo)
        this.line[this.position] = this.direct + this.echo * 0.31
        this.position = (this.position + 1) % this.line.length
        return this.direct + this.echo * 0.41 * wet
    }
}
