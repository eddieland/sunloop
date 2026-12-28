import assert from 'node:assert/strict'
import { closeSync, mkdirSync, openSync, writeSync } from 'node:fs'

import { visit } from '../src/attempts.ts'
import { Ear, Seascape } from '../src/hearing.ts'
import { pace, tide } from '../src/pace.ts'
import { Swim } from '../src/swim.ts'

// node tools/listen.ts. Two first visits add 11 and 7 seconds to the
// 402-second tide. Drive the worklet instrument without drawing or a DAC.
const s = new Swim()
const rate = 48000
const seconds = 420
const ear = new Ear()
const sea = new Seascape(rate, s.seed)
const left = new Float32Array(128)
const right = new Float32Array(128)
const frames = seconds * rate
const pcm = Buffer.alloc(4 * left.length)
const header = Buffer.alloc(44)
header.write('RIFF')
header.writeUInt32LE(36 + 4 * frames, 4)
header.write('WAVEfmt ', 8)
header.writeUInt32LE(16, 16)
header.writeUInt16LE(1, 20)
header.writeUInt16LE(2, 22)
header.writeUInt32LE(rate, 24)
header.writeUInt32LE(rate * 4, 28)
header.writeUInt16LE(4, 32)
header.writeUInt16LE(16, 34)
header.write('data', 36)
header.writeUInt32LE(4 * frames, 40)
mkdirSync('captures', { recursive: true })
const file = openSync('captures/swim.wav', 'w')
function tick() {
    const t = s.clock.timeS
    if (t === 12) {
        visit(s, 'pen')
    }
    if (t === 115) {
        visit(s, 'float')
    }
    s.guide = t < 12 || (t > 52 && t < 101) || (t > 153 && t < 196) || (t > 234 && t < 320)
    s.diving = (t > 66 && t < 75) || (t > 172 && t < 181) || (t > 253 && t < 264) || (t > 319 && t < 326)
    s.tick()
}
try {
    writeSync(file, header)
    for (let p = 0; p < frames; p += left.length) {
        while (s.clock.tick * rate < p * pace.hz) {
            assert.ok(!s.finished)
            tick()
        }
        sea.render(ear.read(s), left, right)
        for (const [i, l] of left.entries()) {
            const r = right[i] ?? Number.NaN
            assert.ok(Number.isFinite(l + r) && Math.max(Math.abs(l), Math.abs(r)) < 1)
            pcm.writeInt16LE(Math.round(l * 32767), i * 4)
            pcm.writeInt16LE(Math.round(r * 32767), i * 4 + 2)
        }
        writeSync(file, pcm)
    }
    while (s.clock.tick < seconds * pace.hz && !s.finished) {
        tick()
    }
    assert.equal(s.time, tide.end)
    assert.equal(s.clock.timeS, seconds)
    console.log('captures/swim.wav', s.seed, s.clock.timeS, rate, 'Hz stereo')
} finally {
    closeSync(file)
}
