import { DoubleSide, Vector3 } from 'three'
import type { Mesh } from 'three'
import {
    attribute,
    atan,
    cameraPosition,
    cos,
    dot,
    exp,
    Fn,
    Discard,
    length,
    mix,
    normalize,
    normalWorld,
    normalGeometry,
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

import type { Light } from './light.tsl.ts'
import { model } from './model.ts'
import { Passage } from './passage.ts'
import type { Swim } from './swim.ts'
import { scars, tissue } from './tissue.ts'

const body = await model(new URL('./art/oar.bin', import.meta.url), true)

export class Oarback {
    readonly geometry = body
    readonly material = new MeshBasicNodeMaterial({ side: DoubleSide })
    readonly pose = new Passage()
    readonly clarity = uniform(0)
    readonly time = uniform(0)
    readonly jaw = uniform(0)
    readonly gaze = uniform(new Vector3())
    constructor(light: Light) {
        const g = positionGeometry
        const tag = attribute('joint', 'float')
        const eye = smoothstep(218, 225, tag)
        const d = g.x.negate()
        const muscle = smoothstep(37, 390, d)
        const span = smoothstep(22, 94, g.z.abs())
        const wave = this.time.mul(0.49).sub(d.mul(0.047))
        const tail = sin(wave).mul(muscle)
        const beat = cos(wave.sub(g.z.abs().mul(0.021))).mul(span)
        const keel = cos(wave).mul(muscle).mul(g.z).mul(0.3)
        const away = smoothstep(154, 391, d).mul(78)
        const hinge = tag.sub(100).mul(eye.oneMinus()).mul(this.jaw).mul(0.5)
        const ribs = smoothstep(78, 104, d).mul(smoothstep(129, 149, d).oneMinus())
        const breath = sin(this.time.mul(0.75).sub(d.mul(0.062)))
            .mul(ribs)
            .mul(0.024)
        this.material.positionNode = vec3(
            g.x.add(keel),
            g.y.add(hinge).add(tail.mul(3.8)).add(beat.mul(2.7)).sub(away.mul(0.37)),
            g.z.mul(breath.add(1)).add(tail.mul(13)).sub(away),
        )

        const p = positionWorld
        const dist = length(cameraPosition.sub(p))
        const view = normalize(cameraPosition.sub(p))
        const sheet = tissue()
        // Triplanar colour and relief in the unflexed skin. The same marks
        // travel through the light even as the shoulder rolls past.
        const l = normalGeometry.mul(normalGeometry)
        const w = l.div(l.x.add(l.y).add(l.z).max(0.001))
        const sample = (f: number) =>
            texture(sheet, g.zy.mul(f))
                .mul(w.x)
                .add(texture(sheet, g.xz.mul(f)).mul(w.y))
                .add(texture(sheet, g.xy.mul(f)).mul(w.z))
        const derm = sample(0.019)
        const grain = sample(0.21)
        const abrasion = sample(0.062)
        const n = normalize(normalWorld.add(derm.rgb.sub(0.5).mul(0.21)).add(grain.rgb.sub(0.5).mul(0.14)))
        const key = normalize(vec3(-0.54, 1, 0.16))
        const sun = dot(n, key).mul(0.5).add(0.5).clamp()
        const rim = pow(dot(n, view).abs().oneMinus().clamp(), 3.2)
        const pigment = attribute('pigment', 'vec3')
        const marks = smoothstep(0.51, 0.68, derm.r.mul(0.7).add(abrasion.r.mul(0.3)))
        const salt = marks.mul(grain.b.mul(0.13).add(abrasion.a.mul(0.18)))
        const detail = grain.r.mul(0.45).add(abrasion.r.mul(0.44)).add(derm.r.mul(0.67)).add(0.08)
        const accent = derm.g.mul(0.026).add(salt)
        const worn = texture(scars(), vec2(d, g.y.add(10).add(grain.r.sub(0.5).mul(0.56))).div(vec2(256, 64)))
        const seam = worn.r.mul(0.69).oneMinus()
        const pale = worn.g.mul(grain.r.add(0.22)).mul(0.34)
        const fine = sample(1.14)
        const pores = fine.r.mul(0.78).add(0.6).sub(fine.g.mul(0.29))
        // The close shoulder has fine longitudinal striae in between
        // the much larger creases. Break them up with the skin grain.
        const striae = g.y.add(g.z.mul(0.37)).mul(12).add(grain.r.mul(6)).add(derm.r.mul(15))
        const lines = smoothstep(0.63, 0.98, sin(striae)).mul(smoothstep(0.36, 0.67, grain.b))
        const wear = lines
            .mul(0.23)
            .mul(smoothstep(5, 38, dist).oneMinus())
            .oneMinus()
            .add(grain.a.mul(0.6))
        const mottled = pigment.mul(detail).add(accent).mul(seam).add(pale).mul(pores).mul(wear)
        const pool = exp(p.y.min(0).mul(0.018))
        const illumination = sun.mul(1.6).add(0.56).mul(pool.mul(0.74).add(0.48))
        const sheen = pow(dot(n, normalize(view.add(key))).clamp(), 31)
        const skin = mottled
            .mul(illumination)
            .mul(vec3(0.49, 0.92, 1.13))
            .add(
                vec3(0.17, 0.46, 0.61)
                    .mul(rim.mul(0.27).add(sheen.mul(0.23)))
                    .mul(pool),
            )
        const falloff = smoothstep(-76, -3, p.y).mul(0.72).add(0.46)
        const throat = smoothstep(0.009, 0.04, pigment.r.sub(pigment.g))
        const inside = pigment
            .mul(detail)
            .mul(vec3(0.89, 0.74, 0.73))
            .mul(exp(d.mul(-0.023)))
        const coat = mix(skin.mul(falloff), inside, throat)

        // The eye turns in its socket once. Keep the reflection of the
        // surface on the cornea independent of the fibres below it.
        const radial = normalize(pigment.mul(2).sub(1))
        const aim = normalize(mix(vec3(0.95, 0.02, 0.65), vec3(this.gaze.xy, 1), this.gaze.z))
        const polar = radial.sub(aim)
        const radius = length(polar.mul(vec3(1.43, 0.92, 1)))
        const angle = atan(polar.y, polar.x)
        const fibres = sin(angle.mul(81).add(derm.r.mul(7)))
            .mul(0.16)
            .add(sin(angle.mul(155).add(radius.mul(4))).mul(0.12))
        const disc = smoothstep(0.31, 0.34, radius).mul(smoothstep(0.51, 0.64, radius).oneMinus())
        const iris = mix(vec3(0.39, 0.29, 0.15), vec3(0.08, 0.23, 0.24), smoothstep(0.34, 0.52, radius))
            .mul(disc)
            .mul(fibres.add(grain.r.mul(0.24)).add(0.81))
        const glass = pow(dot(normalWorld, normalize(view.add(vec3(-0.2, 0.47, 0.38)))).clamp(), 65)
        const glint = vec3(0.009, 0.023, 0.036)
            .add(vec3(0.63, 0.83, 0.92).mul(glass))
            .add(vec3(0.05, 0.22, 0.27).mul(rim))
            .add(iris.mul(smoothstep(363, 373, this.time).mul(-0.76).add(1)))
        const base = mix(coat, glint, eye)
        const sea = light.background()
        const fog = exp(
            dist
                .sub(6)
                .max(0)
                .mul(-0.011)
                .sub(smoothstep(62, 148, dist).mul(3.2)),
        ).mul(this.clarity)
        const rgb = mix(sea, base.add(light.shafts().mul(0.12)), fog).mul(light.close.oneMinus())
        this.material.fragmentNode = Fn(() => {
            Discard(light.mirroring.greaterThan(0.5).and(p.y.lessThan(0)))
            return vec4(rgb.mul(rgb), mix(1, p.y.negate().div(16).clamp(), light.mapping))
        })()
    }

    update(s: Swim, mesh: Mesh) {
        const pose = this.pose
        pose.at(s)
        mesh.visible = pose.clarity > 0
        if (!mesh.visible) {
            return
        }
        mesh.position.set(pose.x, pose.y, pose.z)
        mesh.rotation.set(pose.roll, pose.yaw, pose.pitch, 'YZX')
        this.clarity.value = pose.clarity
        this.time.value = s.time
        this.jaw.value = pose.jaw
        const pupil = mesh.worldToLocal(this.gaze.value.set(s.x, s.y, s.z))
        pupil.set(pupil.x + 67.56, pupil.y - 26.07, pupil.z - 40.15).normalize()
        pupil.set((pupil.x - 0.17 * pupil.z) * 1.14, (pupil.y - 0.36 * pupil.z) * 0.98, pose.gaze)
    }
}
