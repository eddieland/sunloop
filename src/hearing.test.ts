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
