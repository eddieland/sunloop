import { Object3D, Quaternion, Vector3 } from 'three'
import type { PerspectiveCamera, Mesh } from 'three'
import { uniform } from 'three/tsl'

import { ease, tau } from './bay.ts'
import { tide, strain } from './pace.ts'
import { cream, gold, Paint, red } from './paint.ts'
import type { Swim } from './swim.ts'

// Swim.y already follows the swell. A slight forward tilt keeps the
// shoulders near the waterline, independent of where the swimmer looks.
export class Torso extends Object3D {
    positionArms(s: Swim, cam: PerspectiveCamera, rung: number, rail: number, contact: number) {
        this.position.set(s.x, s.y + 0.436 * rung, s.z + 0.237 * rail - 0.124 * rung)
        // Follow the body's descent even if the swimmer looks back up.
        const pitch = -0.09 - 0.59 * ease(s.time, tide.gather, tide.gather + 9)
        // The wheel and the climbing poses have their own points of contact.
        this.rotation.set(pitch + (cam.rotation.x - pitch) * contact, -s.yaw, cam.rotation.z * contact, 'YXZ')
    }
}

export function band() {
    const p = new Paint()
    for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const pad = 0.001 * Math.sin(t * Math.PI)
        const c = i === 1 || i === 2 || i === 11 || i === 12 ? cream : red
        const r = 0.035 + pad + t * 0.003
        for (let j = 0; j < 52; j++) {
            const a = (j * tau) / 52
            const n = i * 52 + j
            const m = i * 52 + ((j + 1) % 52)
            p.vertex(Math.cos(a) * r, Math.sin(a) * (0.028 + t * 0.004 + pad) - 0.001, 0.027 + t * 0.04, c)
            if (i > 0) {
                p.indices.push(n - 52, m - 52, n, m - 52, m, n)
            }
        }
    }
    p.ball(0x9d4a21, 0, 0.03, 0.047, 0.011, 0.002, 0.011)
    p.ball(gold, 0, 0.032, 0.047, 0.01, 0.0032, 0.01)
    p.ball(cream, -0.003, 0.035, 0.044, 0.003, 0.0007, 0.0016)
    return p.geometry()
}

export function nick() {
    const p = new Paint()
    const cut = 0x9a341f
    p.rod(cut, -0.006, -0.027, -0.052, 0.032, -0.032, -0.045, 0.0031)
    p.rod(cut, 0.032, -0.032, -0.045, 0.054, -0.016, -0.064, 0.003)
    p.rod(cut, 0.054, -0.016, -0.064, 0.049, -0.001, -0.061, 0.0032)
    p.rod(cut, 0.049, -0.001, -0.061, 0.039, 0.006, -0.047, 0.0029)
    p.tri(cut, 0.034, 0.011, -0.047, 0.044, 0.006, -0.058, 0.017, 0.017, -0.04)
    return p.geometry()
}

// The wrist leads. Rotate the forearm back toward an elbow in swimmer
// space independently of the feathering palm. Never rotate a rail grip.
export class Elbow {
    readonly runoff = uniform(0)
    readonly axis = new Vector3(0, 0, 1)
    readonly shoulder = new Vector3()
    readonly pivot = uniform(0.29)
    readonly inverse = new Quaternion()
    aim(hand: Mesh, side: number, amount: number, wide: number) {
        // The deep pull carries the wrist past the usual elbow target.
        // Draw the elbow back and bend earlier along the mesh so the upper
        // arm still extends towards the shoulder as the hands pass the hips.
        const tuck = ease(hand.position.z, -0.15, -0.02) * amount
        const pivot = 0.29 - 0.07 * tuck
        this.pivot.value = pivot
        const direction = this.axis
        direction
            .set(side * (0.248 + 0.23 * wide), -0.42 + 0.08 * tuck, 0.03 + 0.24 * tuck)
            .sub(hand.position)
            .normalize()
        direction.applyQuaternion(this.inverse.copy(hand.quaternion).invert())
        direction.x *= -side
        direction.multiplyScalar(amount)
        direction.z += 1 - amount
        direction.normalize()
        // Solve from the band at 49 mm through the same pivot as the shader
        // to a fixed shoulder in torso space. The mesh ends behind it.
        const shoulder = this.shoulder
            .set(0.22 * side, -0.29, 0.29)
            .sub(hand.position)
            .applyQuaternion(this.inverse)
        shoulder.x *= -side
        shoulder.z -= 0.049
        shoulder.addScaledVector(direction, 0.049 - pivot).multiplyScalar(1 / (0.43 - pivot))
        shoulder.sub(direction).multiplyScalar(amount)
    }
}
function blend(power: number, small: number, idle: number, stroke: number, paddle: number) {
    return idle + power * (stroke + (paddle - stroke) * small - idle)
}
export function reach(
    hand: Mesh,
    elbow: Elbow,
    cam: PerspectiveCamera,
    s: Swim,
    side: number,
    motion: number,
    palm: Vector3,
    ladder: number,
) {
    const c = s.cycle
    const since = s.clock.timeS - s.gasp
    const exit = since >= 0 ? 1 - ease(since, 0.02, 0.94) : 0
    const shed = ease(c.phase, 0.36, 0.48) * (1 - ease(c.phase, 0.48, 0.91))
    elbow.runoff.value = Math.max(exit, shed * s.effort)
    const weak = side > 0 && s.hand.hurt
    const power = s.effort * (weak ? 1 - strain.weaker : 1)
    const rest = motion * Math.sin(s.breath + side) * 0.018
    const scull = motion * Math.sin(s.breath * 1.78 + side * 0.34)
    const pulling = ease(s.time, tide.gather, tide.below)
    const drop = ease(s.time, tide.below + 2, tide.dark - 3)
    const portrait = 1 - ease(cam.aspect, 0.44, 1.23)
    const lateral = Math.abs(c.lateral)
    const small = Math.min(1, c.reverse + lateral)
    const sweep = Math.sin(c.angle)
    const feather = Math.cos(c.angle)
    const smallWidth = 0.207 + 0.058 * sweep + c.lateral * side * (0.063 * feather + 0.026)
    const smallReach = 0.354 + 0.073 * c.reverse * feather + 0.045 * side * c.lateral * sweep
    const width = blend(power, small, 0.215 + 0.031 * scull, c.width, smallWidth)
    const outside = width - Math.max(0, width - 0.115) * 0.31 * portrait
    const distance = blend(power, small, 0.34 + rest, c.reach, smallReach) + 0.07 * pulling + (weak ? 0.016 : 0)
    const height = blend(power, small, 0.235 + rest, c.drop, 0.235 + 0.037 * sweep)
    const sink = height * (1 + 0.32 * portrait) - 0.074 * pulling + drop
    const pitch = blend(power, small, -0.08 + scull * 0.112, c.pitch, -0.13 + 0.23 * feather)
    const yaw = blend(power, small, 0.29 + rest, c.yaw, 0.25 - 0.32 * sweep)
    const roll = blend(power, small, -0.37 + 0.24 * scull, c.roll, -0.24 + feather * 0.45 + side * c.lateral * 0.36)
    const grip = s.hand.grip
    const shift = s.hand.tries > 1 ? 0.1 : -0.09
    const angle = s.hand.angle + shift
    const age = s.clock.timeS - s.arrived
    const press = side > 0 && s.aboard && weak ? ease(age, 0.58, 1.35) * (1 - ease(age, strain.printS, 2.44)) : 0
    const jerk = side > 0 ? s.hand.recoil : 0
    const wobble = s.hand.straining ? motion * s.hand.tension * Math.cos(32 * s.hand.age) * 0.004 : 0
    const normal = 1 - grip - press - ladder
    hand.position.set(
        normal * side * (outside - (s.holding && side < 0 ? 0.048 : 0)) +
            ladder * (palm.x + side * 0.061) +
            side * grip * 0.324 * Math.cos(angle) -
            jerk * 0.075 +
            press * (palm.x + 0.01),
        normal * (s.holding && side < 0 ? 0.083 - sink : -sink) +
            ladder * (palm.y - 0.093) +
            grip * (side * 0.27 * Math.sin(angle) - 0.069 + wobble) -
            jerk * 0.085 -
            press * (0.064 - palm.y),
        ladder * (palm.z + 0.117) -
            distance * normal -
            grip * (0.561 + 0.038 * s.hand.tension) +
            jerk * 0.17 -
            press * (-palm.z - 0.063),
    )
    hand.rotation.set(
        normal * (pitch + 0.22 * pulling) + 0.694 * ladder + 0.45 * grip + 0.24 * jerk + press * 1.25,
        side * (yaw * normal + grip * 0.055) + 0.23 * jerk,
        side * ((roll - (weak ? 0.36 : 0)) * normal - (grip + ladder) * 1.451) - jerk * 1.7,
    )
    elbow.aim(hand, side, normal, Math.max(0, width - 0.12))
}
