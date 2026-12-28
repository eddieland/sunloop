import { clamp, ease } from './bay.ts'
import { tide } from './pace.ts'
import type { Swim } from './swim.ts'

// The bow wave reaches the boat first. The shoulder follows, then the
// trailing current carries the swimmer with it. Seconds on the tide.
export function pressure(t: number) {
    return ease(t, 345, 353) * (1 - ease(t, 353, 360))
}

export function crossCurrent(s: Swim) {
    const t = s.time
    if (t < 326 || t >= 363) {
        return
    }
    const crest = pressure(t)
    // Even a swimmer still headed to a stop is carried on the cushion
    // in front of the rolling flank. Preserve steering along it.
    const slope = clamp((s.y + 18.7) * 0.81, 0, 2.5)
    s.z = Math.max(s.z, -151 + (40.35 - slope) * crest)
    if (s.trip || s.attached) {
        return
    }
    const catchUp = ease(t, 326, 335) * (1 - ease(t, 357, 363))
    const flow = s.clock.stepS * catchUp * (0.8 + 1.35 * crest)
    s.z += (-117 - (t - 340) * 0.26 + 9 * crest - s.z) * flow
    s.x += (-0.7 + 0.28 * (t - 340) + 6 * pressure(t - 2) - s.x) * flow
}

const heel = { boat: -0.21, pier: 0.18, pen: -0.09, bell: 0.12, kite: -0.25, dive: 0.23, float: 0 }

// One rigid head. Axes are +X towards the nose, +Y up, +Z on the
// passing side. YZX applies the bank about the long axis first.
export class Passage {
    x = 0
    y = 0
    z = 0
    roll = 0
    yaw = 0
    pitch = 0
    jaw = 0
    clarity = 0
    gaze = 0

    at(s: Swim) {
        const t = s.time
        this.jaw = 0
        this.gaze = 0
        this.clarity = 0
        if (t < tide.stern || (t >= tide.undertow && t < 313) || (t >= 364 && t < 366) || t >= tide.dark) {
            return
        }
        if (t < tide.undertow) {
            const crest = ease(t, tide.stern, 253) * (1 - ease(t, 257, tide.undertow))
            this.x = 142 + (t - 255) * 5.8
            this.y = -89 + crest * 44.8
            this.z = -94
            this.roll = -0.025
            this.pitch = 0
            this.yaw = -0.016
            this.clarity = 0.76 * crest
            return
        }
        if (t < 364) {
            const beat = t - 345
            const bow = pressure(t)
            const deep = 1 - ease(t, 315, 338)
            const leave = ease(t, 354, 364)
            // The wake takes the swimmer along with the shoulder.
            const shoulder = 1.72 * Math.tanh((t - 352.5) / 1.72)
            this.x = 84 + 12.1 * beat - 14 * Math.tanh(beat * 0.54) - 7.6 * shoulder * ease(t, 346, 351)
            this.y = -54 - beat * 0.091 - 32 * deep - 36 * leave
            this.z = -186.5 + 2.6 * Math.sin((t - 340) * 0.25) - 35 * deep + bow * 8.6 - 60 * leave
            this.roll = -0.105 - 0.12 * Math.sin(beat * 0.36)
            this.pitch = -0.019 + 0.018 * Math.sin(beat * 0.22)
            this.yaw = -0.135 + 0.33 * bow
            this.clarity = ease(t, 313, 339) * (1 - leave)
            this.gaze = ease(t, 340.7, 342.4) * (1 - ease(t, 347.7, 350))
            return
        }

        // The same head sweeps up obliquely. Aim the swimmer through the
        // moving gap between the jaws, not towards the origin of the mesh.
        const face = ease(t, 369, 389)
        const take = ease(t, 383, 395)
        const lean = heel[s.choice] * (1 - take)
        this.clarity = ease(t, 366, 375)
        this.roll = -0.08 + lean - 0.18 * take + 0.085 * Math.sin((t - 376) * 0.34)
        this.pitch = 0.27 + 0.41 * face
        this.yaw = -Math.PI / 2 + 1.06 * (1 - face) + (0.54 + lean * 0.6) * (1 - take)
        this.jaw = ease(t, 372, 387) * (1 - ease(t, 394, 400))
        const distance =
            (392 - t) * 3.64 + 55 * (1 - ease(t, 366, 379)) - 2 * ease(t, 370, 377) * (1 - ease(t, 377, 384))
        // Compensate for the different banks so that both lips cross
        // the narrow part shared by the wide and upright views.
        const lift = (0.083 + 0.67 * lean) * ease(t, 375, 381) * (1 - take)
        const tilt = 0.68 + 0.48 * (1 - ease(t, 369, 383)) - lift
        const offset = 8 + 12.5 * this.jaw
        const side = Math.sin(this.roll) * offset
        const up = Math.cos(this.roll) * offset
        const fore = -Math.sin(this.pitch) * up
        this.x = s.x + 78 * (1 - face) + 18 * (1 - take) + Math.cos(this.yaw) * fore + Math.sin(this.yaw) * side
        this.y = s.y - distance * Math.sin(tilt) + Math.cos(this.pitch) * up
        this.z = s.z - distance * Math.cos(tilt) - Math.sin(this.yaw) * fore + Math.cos(this.yaw) * side
    }
}
