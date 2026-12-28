import { DoubleSide, Vector3 } from 'three'
import type { Mesh } from 'three'
import {
    attribute,
    atan,
    cameraPosition,
    cos,
    dot,
    float,
    Fn,
    Discard,
    length,
    mix,
    normalize,
    normalWorld,
    positionGeometry,
    positionWorld,
    pow,
    sin,
    smoothstep,
    texture,
    uniform,
    vec2,
    vec3,
    vec4,
} from 'three/tsl'
import { MeshBasicNodeMaterial } from 'three/webgpu'

import { ease } from './bay.ts'
import type { Light } from './light.tsl.ts'
import { model } from './model.ts'
import { tide } from './pace.ts'
import type { Swim } from './swim.ts'
import { tissue } from './tissue.ts'

const bankByStop = { boat: -0.21, pier: 0.18, pen: -0.09, bell: 0.12, kite: -0.25, dive: 0.23, float: 0 }
const body = await model(new URL('./art/oar.bin', import.meta.url), true)

// The old cloud shadow crosses at 226. Only the dorsal scutes breach on
// the first pass. Keep the other two passes well outside the shelf.
export class Oarback {
    readonly geometry = body
    readonly material = new MeshBasicNodeMaterial({ side: DoubleSide })
    readonly jaw = uniform(0)
    readonly gaze = uniform(new Vector3())
    readonly clarity = uniform(0)
    readonly turn = uniform(0)
    constructor(light: Light) {
        const sheet = tissue()
        const g = positionGeometry
        const tag = attribute('joint', 'float')
        const orbit = smoothstep(204, 216, tag)
        const weight = tag.min(198).sub(100).mul(orbit.oneMinus()).add(orbit.mul(25))
        const eye = smoothstep(241, 250, tag)
        const d = g.z.negate()
        const flex = smoothstep(19, 133, d)
        const oar = smoothstep(16, 45, g.x.abs()).mul(smoothstep(76, 99, d).oneMinus())
        const phase = light.time.mul(0.55).sub(d.mul(0.035))
        const sweep = sin(phase).mul(13).add(this.turn.mul(28)).mul(flex)
        const rise = cos(phase.mul(0.81))
            .mul(flex)
            .mul(8)
            .add(sin(phase.add(0.56)).mul(oar).mul(7))
        const breath = sin(phase.mul(0.84))
            .mul(smoothstep(10, 22, d))
            .mul(flex.oneMinus())
        const y = g.y.mul(breath.mul(0.034).add(1)).add(rise).add(weight.mul(0.113).mul(this.jaw))
        this.material.positionNode = vec3(
            g.x.add(sweep),
            y,
            g.z.add(flex.mul(this.turn).mul(5)).add(g.x.mul(flex).mul(cos(phase)).mul(0.31)),
        )

        const p = positionWorld
        const look = normalize(cameraPosition.sub(p))
        const range = length(cameraPosition.sub(p))
        const skin = attribute('pigment', 'vec3')
        const patch = vec2(g.x.add(g.y.mul(0.43)), g.z.add(g.y.mul(0.86)))
        const hide = texture(sheet, patch.mul(0.047))
        const pores = texture(sheet, patch.mul(0.42).add(hide.gb.mul(0.076)))
        const ridges = sin(g.z.mul(3).add(hide.b.mul(8)).add(g.y.mul(2))).mul(0.035)
        const bubbles = smoothstep(0.66, 0.78, hide.b.add(pores.r.mul(0.17)))
        const speckle = pores.a.mul(0.47).add(hide.a.mul(0.69)).mul(bubbles)
        const wet = normalize(normalWorld.add(pores.rgb.sub(0.5).mul(0.27)).add(hide.rgb.sub(0.5).mul(0.17)))
        const sky = normalize(vec3(-0.56, 0.9, 0.27))
        const lightSide = dot(wet, sky).mul(0.56).add(0.52).clamp()
        const grazing = dot(wet, look).abs().oneMinus().clamp()
        const high = pow(dot(wet, normalize(look.add(sky))).max(0), 32)
        const pearl = vec3(0.33, 0.74, 0.82).mul(pow(grazing, 3).mul(0.37).add(high.mul(0.43)).add(speckle))
        const pigment = skin.mul(hide.r.mul(0.77).add(pores.b.mul(0.27)).add(ridges).add(0.45))
        const throat = smoothstep(0.002, 0.053, skin.r.sub(skin.g))
        const surface = pigment
            .add(pearl.mul(throat.oneMinus()))
            .mul(lightSide.mul(0.87).add(0.26))
            .mul(mix(1, smoothstep(-22, -1, g.z), throat))
        // A transparent dark limbus around a streaked amber iris. Track the
        // swimmer in skull space, never the camera of a reflection pass.
        const side = g.x.sign()
        const center = vec3(side.mul(13.2), 7.12, -7.8)
        const radial = normalize(g.sub(center))
        const axis = normalize(vec3(side.mul(0.39), 0.19, 0.85))
        const aim = normalize(mix(axis, normalize(this.gaze.sub(center)), 0.32))
        const polar = radial.sub(aim)
        const dist = length(polar)
        const angle = atan(polar.y, polar.x)
        const fibres = sin(angle.mul(67).add(hide.r.mul(6)))
            .mul(0.13)
            .add(sin(angle.mul(129)).mul(0.083))
        const iris = smoothstep(0.376, 0.43, dist).mul(smoothstep(0.59, 0.708, dist).oneMinus())
        const gold = vec3(1.08, 0.52, 0.155)
            .mul(iris)
            .mul(fibres.add(pores.b.mul(0.28)).add(0.84))
        const glint = pow(dot(radial, normalize(aim.add(vec3(-0.19, 0.27, 0.04)))).max(0), 188)
        const globe = vec3(0.012, 0.027, 0.044)
            .add(gold)
            .add(vec3(0.77, 1, 1.12).mul(glint))
            .add(high.mul(0.35))
        const color = mix(surface, globe, eye)
        const clear = smoothstep(0, 2, p.y.add(1))
        const density = mix(this.clarity, float(1), clear).mul(smoothstep(142, 226, range).oneMinus())
        const wetColor = color.mul(mix(vec3(0.64, 0.9, 1), vec3(1), clear))
        const sea = light.background()
        const rgb = mix(sea, wetColor.add(light.shafts().mul(0.61)), density).mul(light.close.oneMinus())
        this.material.fragmentNode = Fn(() => {
            Discard(light.mirroring.greaterThan(0.5).and(p.y.lessThan(0)))
            return vec4(rgb.mul(rgb), mix(1, p.y.negate().div(16).clamp(), light.mapping))
        })()
    }
    update(s: Swim, mesh: Mesh) {
        const t = s.time
        mesh.visible = false
        if (t < tide.stern || (t >= tide.undertow && t < 300)) {
            return
        }
        mesh.visible = true
        this.turn.value = 0
        this.jaw.value = 0.06 + 0.035 * Math.sin(t * 0.72)
        if (t < tide.undertow) {
            const crest = ease(t, 246, 253) * (1 - ease(t, 257, 264))
            mesh.position.set(21 + (t - 246) * 2, -36 + 21.9 * crest, -50)
            mesh.rotation.set(0, Math.PI / 2, 0)
            this.clarity.value = 0.44 * crest
        } else if (t < 328) {
            const cross = ease(t, 300, 305) * (1 - ease(t, 321, 328))
            mesh.position.set((t - 301) * 6.5, -Math.max(25, s.depth + 21) - 32 * (1 - cross), -35 - s.offset)
            mesh.rotation.set(0, Math.PI / 2, -0.18)
            this.clarity.value = 0.76 * cross
        } else if (t < 355) {
            const bank = ease(t, 335, 352)
            mesh.position.set(26 + 39 * ease(t, 328, 340) - 53 * bank, -114 + 28 * bank, -99 - 52 * bank)
            mesh.rotation.set(-0.18 * bank, 1.48 + 2.16 * bank, 0.24 * Math.sin(t * 0.41), 'YXZ')
            this.clarity.value = 0.35 * ease(t, 328, 334) * (1 - ease(t, 346, 354))
            this.turn.value = bank
        } else {
            const close = ease(t, 360, 396)
            const face = ease(t, 367, 385)
            const swallow = ease(t, 385, 398)
            const approach = 1 - close
            const bank = bankByStop[s.choice] * face * (1 - swallow)
            const angle = bank + 1.47 * (1 - face) - 0.065 * Math.sin(t * 0.54) * (1 - swallow)
            const pitch = 0.28 + 0.33 * face
            const distance = 98 * approach + 22 - 41 * swallow
            const across = 34 * (1 - face) + 6 * Math.sin(t * 0.32) * (1 - ease(t, 378, 390))
            mesh.position.set(
                s.x + across,
                s.y - distance * Math.sin(pitch) - 37 * approach,
                s.z - distance * Math.cos(pitch),
            )
            mesh.rotation.set(-pitch, angle, bank * 0.62 + 0.16 * Math.sin(t * 0.43) * (1 - swallow), 'YXZ')
            this.turn.value = -Math.sin(Math.PI * face)
            this.jaw.value += 0.94 * ease(t, 377, 391) * (1 - ease(t, 394, 400))
            this.clarity.value = ease(t, 362, 374) * (0.48 + 0.42 * face)
        }
        mesh.worldToLocal(this.gaze.value.set(s.x, s.y, s.z))
    }
}
