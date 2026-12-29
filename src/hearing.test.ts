import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Ear, Seascape } from './hearing.ts'
import { Swim } from './swim.ts'

function sample(seed: number, wet: number, time: number) {
    const s = new Swim()
    s.seed = seed
    const ear = new Ear().read(s)
    ear.water = wet
    ear.seconds = time
    ear.time = time
    const sea = new Seascape(48000, seed)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    let total = 0
    let high = 0
    let previous = 0
    for (let i = 0; i < 240; i++) {
        sea.render(ear, left, right)
        if (i >= 120) {
            for (const v of left) {
                total += v * v
                high += (v - previous) ** 2
                previous = v
            }
        }
        ear.time += left.length / 48000
        ear.seconds = ear.time
    }
    return { left, right, total, high }
}

test('the two channels are distinct and the same seed exactly replays the sound', () => {
    const a = sample(1729, 0, 18)
    assert.deepEqual(a, sample(1729, 0, 18))
    assert.notDeepEqual(a.left, a.right)
    assert.notDeepEqual(a.left, sample(1730, 0, 18).left)
})
test('the submerged ear attenuates fast changes and the last seconds are silent', () => {
    const dry = sample(1729, 0, 35)
    const wet = sample(1729, 1, 35)
    assert.ok(wet.total > 0 && dry.total > 0)
    assert.ok(wet.high / wet.total < (0.5 * dry.high) / dry.total)
    const end = sample(1729, 1, 396)
    assert.equal(end.total, 0)
    assert.ok(end.right.every((v) => v === 0))
})

function energy(ear: Ear, rate = 48000) {
    const sea = new Seascape(rate, ear.seed)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    let sum = 0
    const dt = left.length / rate
    for (let t = 0; t < 0.8; t += dt) {
        sea.render(ear, left, right)
        for (let i = 0; i < left.length; i++) {
            const l = left[i] ?? Number.NaN
            const r = right[i] ?? Number.NaN
            assert.ok(Math.abs(l) <= 0.451 && Math.abs(r) <= 0.451)
            if (t > 0.2) {
                sum += l * l + r * r
            }
        }
        ear.seconds += dt
        ear.time += dt
        ear.gasp += dt
        ear.pulse += dt
    }
    return sum / rate
}

function pose(fields: Partial<Ear>) {
    return Object.assign(new Ear().read(new Swim()), { time: 38, seconds: 38, pulse: 1 }, fields)
}

test('the moving hands and local chop both reach the ear', () => {
    const flat = energy(pose({ swell: 0.02 }))
    const moving = energy(pose({ swell: 0.02, splash: 0.86, drive: 1.2, work: 1, speed: 2 }))
    assert.ok(moving > 4 * flat)
    assert.ok(energy(pose({ swell: 1 })) > 2 * flat)
})
test('a long dive costs a larger breath on surfacing, with no intake underwater', () => {
    for (const rate of [44100, 48000]) {
        const short = energy(pose({ gasp: 0, air: 0.91 }), rate)
        const long = energy(pose({ gasp: 0, air: 0.26 }), rate)
        assert.ok(long > short * 1.4)
        const deep = { water: 1, depth: 8, air: 0.26 }
        assert.ok(energy(pose(deep), rate) < long)
    }
})
test('the quiet interval follows the tide even after a long hold', () => {
    assert.equal(energy(pose({ seconds: 291, time: 216, work: 1, splash: 1 })), 0)
    assert.ok(energy(pose({ seconds: 291, time: 239 })) > 0)
})

function bell(yaw: number, distance: number) {
    const swim = new Swim()
    swim.yaw = yaw
    swim.x = swim.bellX - distance
    swim.z = swim.bellZ
    swim.clock.timeS = 30
    swim.rang = 30
    const ear = new Ear()
    const sea = new Seascape(48000, swim.seed)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    let l = 0
    let r = 0
    let mono = 0
    for (let i = 0; i < 120; i++) {
        sea.render(ear.read(swim), left, right)
        swim.clock.timeS += left.length / 48000
        for (const [k, x] of left.entries()) {
            const y = right[k] ?? Number.NaN
            l += x * x
            r += y * y
            mono += ((x + y) / 2) ** 2
        }
    }
    return { l, r, mono }
}

test('the bell changes ears on turning, falls off with distance and survives mono', () => {
    const east = bell(0, 2)
    const west = bell(Math.PI, 2)
    assert.ok(east.r > 2 * east.l)
    assert.ok(west.l > 2 * west.r)
    assert.ok(east.mono > 0.2 * (east.l + east.r))
    assert.ok(east.mono > bell(0, 45).mono * 1.5)
})
test('a contact stays behind when the goal moves and the next pass follows the turn', () => {
    const s = new Swim()
    const ear = new Ear()
    s.targetX = -1
    s.targetZ = s.z
    s.clock.timeS = 0.98
    ear.read(s)
    s.chime = 1
    s.clock.timeS = 1.02
    s.targetX = s.x + 1
    s.time = 341
    ear.read(s)
    assert.ok(ear.contact.pan < 0 && ear.target.pan > 0)
    const side = ear.passing.pan
    s.yaw += Math.PI
    ear.read(s)
    assert.ok(ear.passing.pan * side < 0)
    assert.ok(ear.contact.pan > 0 && ear.target.pan < 0)
})

test('turning through the strongest wash changes the leading ear, including the diffuse water', () => {
    const swim = new Swim()
    while (swim.time < 355) {
        swim.tick()
    }
    for (const side of [-1, 1]) {
        swim.yaw = side === 1 ? 0 : Math.PI
        const ear = new Ear().read(swim)
        assert.ok(ear.passing.pan * side > 0.6)
        const sea = new Seascape(48000, swim.seed)
        const left = new Float32Array(128)
        const right = new Float32Array(128)
        let l = 0
        let r = 0
        for (let i = 0; i < 150; i++) {
            sea.render(ear, left, right)
            for (const [k, x] of left.entries()) {
                l += x * x
                r += (right[k] ?? Number.NaN) ** 2
            }
        }
        assert.ok((side * (r - l)) / (l + r) > 0.19)
    }
})

// Subtract the same water without a contact. Fresh background noise
// shouldn't be enough for a repeated cue to pass this check.
function isolatedTap(t: number) {
    const s = new Swim()
    s.targetZ = s.z
    s.chime = t
    const ear = new Ear()
    const on = new Seascape(48000, s.seed)
    const off = new Seascape(48000, s.seed)
    const left = new Float32Array(128)
    const right = new Float32Array(128)
    const bed = new Float32Array(128)
    const signal = new Float32Array(128 * 80)
    for (let i = 0; i < signal.length; i += left.length) {
        s.clock.timeS = t + i / 48000
        on.render(ear.read(s), left, right)
        ear.ring = 10
        off.render(ear, bed, right)
        for (const [k, x] of left.entries()) {
            signal[i + k] = x - (bed[k] ?? Number.NaN)
        }
    }
    return signal
}

test('successive rim contacts have distinct waveforms even at the same position', () => {
    const first = isolatedTap(2)
    const next = isolatedTap(4.45)
    let cross = 0
    let a = 0
    let b = 0
    for (const [i, x] of first.entries()) {
        const y = next[i] ?? Number.NaN
        a += x * x
        b += y * y
        cross += x * y
    }
    assert.ok(a > 0 && b > 0)
    assert.ok(Math.abs(cross) < 0.5 * Math.sqrt(a * b))
})
