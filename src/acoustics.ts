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

// Dot the source direction into the camera's right and forward vectors.
// Distance softens the upper partials first. Straight above and below the
// swimmer the two ears are equidistant, even during a turn.
export class Bearing {
    pan = 0
    gain = 0
    detail = 0
    at(
        head: { x: number; y: number; z: number; yaw: number; pitch: number },
        x: number,
        y: number,
        z: number,
        scale: number,
    ) {
        const dx = x - head.x
        const dy = y - head.y
        const dz = z - head.z
        const distance = Math.hypot(dx, dy, dz)
        const cos = Math.cos(head.yaw)
        const sin = Math.sin(head.yaw)
        const range = Math.max(distance, 0.8)
        const front = ((dx * sin - dz * cos) * Math.cos(head.pitch) + dy * Math.sin(head.pitch)) / range
        this.pan = (dx * cos + dz * sin) / range
        this.gain = scale / (scale + distance)
        this.detail = (0.77 + 0.23 * front) * (0.52 + 0.48 * this.gain)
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
    private readonly history = new Float32Array(256)
    private index = 0
    private lag = 0
    private l = 0
    private r = 0
    constructor(rate: number, seed: number) {
        this.rate = rate
        this.state = seed
    }
    write(left: Float32Array, right: Float32Array, hz: number, level: number, side: number | Bearing, q: number) {
        if (!level && !this.l && !this.r) {
            return
        }
        const step = tau * clamp(hz / this.rate, 0.00001, 0.38)
        const g = Math.tan(step * 0.5)
        const k = q ? 1 / q : 0
        const a = 1 / (1 + g * (g + k))
        const local = typeof side === 'number'
        const attenuation = local ? 1 : side.gain * (1 - (1 - side.detail) * ease(hz, 105, 1850))
        const gain = level * attenuation * (q ? Math.sqrt((3 * k) / (a * g)) : 1)
        const pan = clamp(local ? side : side.pan, -0.89, 0.89)
        const lag = local ? 0 : pan * 0.00055 * this.rate
        const delta = (lag - this.lag) / left.length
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
            // For world sources the near ear leads. Slide the fractional
            // delay through turns and retain some direct sound in both ears.
            let far = value
            if (!local) {
                this.lag += delta
                this.history[this.index] = value
                const read = this.index + 256 - Math.abs(this.lag)
                const base = Math.floor(read)
                const a0 = this.history[base & 255] ?? 0
                const a1 = this.history[(base + 1) & 255] ?? 0
                far = 0.27 * value + 0.73 * (a0 + (a1 - a0) * (read - base))
                this.index = (this.index + 1) & 255
            }
            left[i] = (left[i] ?? 0) + (this.lag > 0 ? far : value) * this.l
            right[i] = (right[i] ?? 0) + (this.lag < 0 ? far : value) * this.r
        }
        if (!level && !local) {
            this.history.fill(0)
        }
        this.lag = lag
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
    private travel = 0.75
    constructor(samples: number) {
        this.line = new Float32Array(Math.round(samples))
    }
    sample(value: number, cutoff: number, wet: number, distance: number) {
        // Vary the path length slowly with depth and surface motion to
        // avoid a fixed comb of resonances.
        this.travel += (distance - this.travel) * (0.12 / this.line.length)
        const read = this.position + (1 - this.travel) * this.line.length
        const i = Math.floor(read)
        const a = this.line[i % this.line.length] ?? 0
        const b = this.line[(i + 1) % this.line.length] ?? 0
        const back = a + (b - a) * (read - i)
        this.direct += cutoff * (value - this.direct)
        this.echo += cutoff * (back - this.echo)
        this.line[this.position] = this.direct + this.echo * 0.22
        this.position = (this.position + 1) % this.line.length
        return this.direct + this.echo * 0.38 * wet
    }
}
