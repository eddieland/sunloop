import {
    attribute,
    cameraPosition,
    cos,
    dot,
    exp,
    length,
    mix,
    normalize,
    modelWorldMatrix,
    normalGeometry,
    fract,
    varying,
    float,
    positionGeometry,
    positionWorld,
    pow,
    sin,
    smoothstep,
    texture,
    uniform,
    cross,
    vec2,
    vec3,
    vec4,
} from 'three/tsl'
import { MeshBasicNodeMaterial } from 'three/webgpu'

import { dermis } from './dermis.ts'
import type { Light } from './light.tsl.ts'
import { waves } from './spectrum.tsl.ts'
import type { Elbow } from './stroke.ts'

export function skin(light: Light, side: number, arm: Elbow, nail = false) {
    const m = new MeshBasicNodeMaterial({ transparent: true })
    const g = positionGeometry
    const reach = g.z.negate()
    const digit = g.x.mul(94)
    const kick = light.cycle.add(digit.mul(0.23)).add(side * 0.084)
    const free = light.squeeze.oneMinus()
    const flex = smoothstep(0.088, 0.19, reach)
    // Flex the elbow toward the shoulder when the palm is flat on the rail.
    const elbow = smoothstep(0.048, 0.562, g.z)
        .mul(light.brace)
        .mul(side > 0 ? 1 : 0)
    const palm = smoothstep(0.052, 0.103, g.x)
    const bend = sin(kick).mul(-0.012).add(0.009).mul(free).sub(light.squeeze.mul(0.081))
    const curl = smoothstep(0.124, 0.174, reach).mul(light.squeeze)
    const axis = uniform(arm.axis)
    // Shortest arc from local +Z to the elbow. A gradual blend just
    // behind the band lets the wrist hinge without tearing the mesh.
    const v = vec3(axis.y.negate(), axis.x, 0)
    const point = g.sub(vec3(0, 0, 0.049))
    const first = cross(v, point)
    const rotated = first.add(cross(v, first).div(axis.z.add(1).max(0.01)))
    // Integrate a linear ramp across the hinge. Its slope stays between
    // zero and one, so the skin cannot fold back inside the bend.
    const span = 0.1
    const offset = g.z.sub(arm.pivot)
    const ramp = offset.add(span / 2).clamp(0, span)
    const hinge = offset
        .sub(span / 2)
        .max(0)
        .add(ramp.mul(ramp).mul(0.5 / span))
    const forearm = rotated.mul(smoothstep(0.052, 0.108, g.z)).add(uniform(arm.shoulder).mul(hinge))
    m.positionNode = vec3(
        g.x
            .mul(flex.mul(free).mul(0.193).add(1))
            .add(cos(kick).mul(flex).mul(0.0045))
            .sub(palm.mul(light.squeeze).mul(0.016)),
        g.y.add(flex.mul(bend)),
        g.z.add(curl.mul(0.048)).add(smoothstep(0.102, 0.51, g.z).mul(light.squeeze).mul(0.228)),
    )
        .add(forearm)
        .add(vec3(-0.327, 0.601, 0.198).mul(elbow))
    const p = positionWorld
    const view = normalize(cameraPosition.sub(p))
    const distance = length(p.sub(cameraPosition))
    const base = attribute('pigment', 'vec3')
    // Transform the forearm normal with the same rotation as the wrist.
    const tilted = cross(v, normalGeometry)
    const normal = normalGeometry.add(
        tilted.add(cross(v, tilted).div(axis.z.add(1).max(0.01))).mul(smoothstep(0.052, 0.108, g.z)),
    )
    const outward = normalize(varying(modelWorldMatrix.mul(vec4(normal, 0)).xyz))
    const uv = vec2(g.x.add(g.y.mul(0.39)), g.z)
    const atlas = texture(dermis, g.xz.mul(vec2(3000 / 512, 2000 / 1024)).add(vec2(0.5, 368 / 1024)))
    const pores = texture(light.map, uv.mul(34).add(side * 0.17))
    const fleck = texture(light.map, uv.mul(6.31))
    const back = smoothstep(-0.28, 0.51, normalGeometry.y)
    const hair = atlas.g.mul(back).mul(smoothstep(-0.04, 0.03, g.z))
    const lines = atlas.r.mul(back)
    const moles = atlas.b.mul(back)
    const grain = pores.gba.sub(0.5).mul(nail ? 0.028 : 0.19)
    const n = normalize(outward.add(grain))
    const sun = normalize(vec3(-0.52, 0.61, -0.81))
    const rim = dot(n, view).abs().oneMinus().clamp()
    const sky = n.y.mul(0.5).add(0.5)
    const wrap = dot(n, sun).mul(0.51).add(0.46).clamp()
    const ambient = mix(vec3(0.49, 0.53, 0.59), vec3(0.73, 0.759, 0.78), sky)
    const diffuse = ambient.add(vec3(0.48, 0.413, 0.337).mul(wrap))
    const warm = vec3(0.22, 0.069, 0.054)
        .mul(pow(rim, 2.36))
        .mul(smoothstep(0.054, 0.129, reach))
        .mul(dot(sun, view).negate().max(0.16))
    const uneven = pores.a.sub(0.5).mul(0.079).add(fleck.b.sub(0.5).mul(0.049))
    const mark = hair.mul(0.171).add(lines.mul(0.295)).add(moles.mul(0.194)).add(pores.r.mul(0.064))
    const variation = nail ? float(1) : mark.oneMinus().add(uneven)
    const shade = base
        .mul(diffuse)
        .mul(variation)
        .add(warm)
        .add(nail ? vec3(0.051, 0.082, 0.075) : vec3(0))
    const half = normalize(view.add(sun))
    const pool = dot(half, n).max(0)
    const gloss = pow(pool, nail ? 58 : 37)
        .mul(nail ? 0.184 : 0.075)
        .mul(pores.a.mul(1.5).add(0.19))

    // Measure the film against the local wave crest. On exit a broken
    // second line drains back to the surface, leaving isolated lenses.
    const crest = varying(waves(p.xz, light.time, 12).height.mul(light.swell))
    const altitude = p.y.sub(crest)
    const wet = smoothstep(-0.028, 0.012, altitude).oneMinus().max(light.below)
    const runoff = arm.runoff
    const ragged = fleck.b.sub(0.5).mul(0.029).add(pores.r.mul(0.003))
    const edge = altitude.sub(ragged).sub(runoff.mul(0.164))
    const film = smoothstep(0.001, 0.007, edge.abs()).oneMinus().mul(runoff)
    const damp = smoothstep(-0.01, 0.024, edge).oneMinus()
    const land = g.xz.add(g.y.mul(vec2(0.57, 0.23))).add(vec2(0, runoff.mul(0.032)))
    const grid = land.mul(vec2(81, 69))
    const cell = texture(
        light.map,
        grid
            .floor()
            .mul(0.217)
            .add(side * 0.138),
    )
    const local = fract(grid).sub(0.5).add(cell.gb.sub(0.5).mul(0.47))
    const size = cell.a.mul(cell.a).mul(0.255).add(0.02)
    const r = length(local).div(size)
    const drop = smoothstep(0.74, 1, r).oneMinus()
    const lightPoint = length(local.div(size).sub(vec2(-0.29, 0.34)))
    const bead = smoothstep(0.06, 0.54, lightPoint)
        .oneMinus()
        .mul(0.72)
        .add(smoothstep(0.46, 0.94, r).mul(0.22))
        .sub(0.14)
    const glisten = drop.mul(bead).mul(damp.mul(0.54).add(0.46)).mul(back)
    const sheen = shade
        .mul(damp.mul(-0.064).add(1))
        .add(vec3(1, 0.95, 0.92).mul(gloss.add(film.mul(0.24)).add(glisten)))
    const net = texture(light.map, p.xz.add(p.y.mul(-0.21)).mul(0.32).add(light.time.mul(0.056)))
    const depth = cameraPosition.y.min(0).negate()
    const fade = exp(vec3(-0.138, -0.041, -0.021).mul(p.y.negate().max(0).add(distance)))
    const deep = exp(depth.mul(-0.048))
    const milk = mix(shade, vec3(0.75, 0.768, 0.768).mul(diffuse).mul(variation), 0.34)
    const below = milk
        .mul(fade)
        .mul(net.r.mul(0.16).add(light.focus.sample().mul(light.sunlight.on).mul(0.36)).add(0.87))
        .add(vec3(0.024, 0.052, 0.073))
        .mul(deep)
    const contour = rim
        .mul(rim)
        .mul(smoothstep(15, 32, p.y.negate()))
        .mul(vec3(0.04, 0.141, 0.179))
    const color = mix(sheen, below.add(contour), wet).mul(smoothstep(0.48, 1, light.close).oneMinus())
    m.fragmentNode = vec4(color.mul(color), 1)
    return m
}
