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
