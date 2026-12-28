import { clamp, ease, tau } from './bay.ts'
import { pace } from './pace.ts'

// One periodic spline in swimmer space. Wrist offset, drop, extension
// (metres), palm pitch, yaw, roll (radians), drive, head lift and splash.
// Each row is 1/12 of a stroke. Both arms take the same catch.
type Pose = readonly [number, number, number, number, number, number, number, number, number]
const keys: readonly Pose[] = [
    [0.105, 0.247, 0.56, -0.08, 0.09, -0.13, 0.64, -0.012, 0.02],
    [0.16, 0.25, 0.548, -0.19, -0.21, -0.36, 0.73, -0.008, 0.36],
    [0.269, 0.261, 0.525, -0.29, -0.5, -0.67, 0.96, 0.002, 0.88],
    [0.395, 0.307, 0.429, -0.53, -0.41, -0.89, 1.42, 0.023, 0.42],
    [0.436, 0.374, 0.242, -0.48, 0.25, -1.19, 1.31, 0.038, 0.07],
    [0.286, 0.324, 0.152, -0.12, 0.92, -1.27, 0.93, 0.033, 0.02],
    [0.145, 0.213, 0.201, 0.19, 0.51, -1.08, 0.67, 0.019, 0.08],
    [0.095, 0.19, 0.345, 0.074, 0.105, -0.68, 0.8, 0.001, 0.46],
    [0.091, 0.211, 0.475, 0.02, 0.034, -0.32, 1.58, -0.013, 0.87],
    [0.088, 0.236, 0.556, -0.018, 0.012, -0.15, 1.29, -0.019, 0.28],
    [0.09, 0.242, 0.569, -0.046, 0.038, -0.09, 0.99, -0.018, 0.056],
    [0.094, 0.246, 0.566, -0.067, 0.063, -0.085, 0.78, -0.015, 0.015],
]
function cubic(a: number, b: number, c: number, d: number, t: number) {
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
export class Cycle {
    phase = 0
    turns = 0
    width = 0
    drop = 0
    reach = 0
    pitch = 0
    yaw = 0
    roll = 0
    drive = 0
    lift = 0
    splash = 0
    underwater = 0
    reverse = 0
    lateral = 0
    advance(dt: number, effort: number, depth: number, push: number, side: number) {
        const deep = ease(depth, 0.055, 0.76)
        this.underwater += (deep - this.underwater) * dt * 7
        this.reverse += (clamp(-push) - this.reverse) * dt * 11
        this.lateral += (side - this.lateral) * dt * 11
        const wet = this.underwater
        // A longer outsweep and a pull all the way to the hips below water.
        const duration = pace.strokeS + 0.66 * wet
        this.turns += (dt * effort) / duration
        this.phase = this.turns % 1
        const u = this.phase * keys.length
        const i = Math.floor(u)
        const a = keys[(i + keys.length - 1) % keys.length]
        const b = keys[i]
        const c = keys[(i + 1) % keys.length]
        const d = keys[(i + 2) % keys.length]
        if (!a || !b || !c || !d) {
            return
        }
        const t = u - i
        const sweep = wet * ease(this.phase, 0.12, 0.34) * (1 - ease(this.phase, 0.43, 0.67))
        this.width = cubic(a[0], b[0], c[0], d[0], t) + 0.09 * sweep
        this.drop = cubic(a[1], b[1], c[1], d[1], t) + 0.112 * sweep
        this.reach = cubic(a[2], b[2], c[2], d[2], t) - 0.17 * sweep
        this.pitch = cubic(a[3], b[3], c[3], d[3], t) - 0.45 * sweep
        this.yaw = cubic(a[4], b[4], c[4], d[4], t) - 0.56 * sweep
        this.roll = cubic(a[5], b[5], c[5], d[5], t)
        const small = Math.max(this.reverse, Math.abs(this.lateral) * 0.78)
        this.drive = cubic(a[6], b[6], c[6], d[6], t) * (1 - small * 0.34) + sweep * 0.21
        this.lift = cubic(a[7], b[7], c[7], d[7], t) * (1 - wet * 0.84) * (1 - small * 0.67) * effort
        this.splash = clamp(cubic(a[8], b[8], c[8], d[8], t)) * (1 - small * 0.69) * effort
    }
    get angle() {
        return this.turns * tau
    }
}
