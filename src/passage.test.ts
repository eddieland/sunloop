import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { Box3, Euler, Vector3 } from 'three'

import { entries, visit } from './attempts.ts'
import { pace, tide } from './pace.ts'
import { Passage } from './passage.ts'
import { Swim } from './swim.ts'

// Read the actual paired lip vertices from the Blender export. They
// coincide at rest, but the last byte gives them different travel.
function landmarks() {
    const bytes = readFileSync(new URL('./art/oar.bin', import.meta.url))
    const eye = new Box3()
    const lip = new Vector3(-25.55, -6, 28.81)
    const corner = new Vector3()
    let upper = 0
    let lower = 0
    for (let i = 0; i < bytes.readUInt32LE(0); i++) {
        const at = 8 + 22 * i
        const joint = bytes.readUInt8(at + 21)
        corner.set(bytes.readFloatLE(at), bytes.readFloatLE(at + 4), bytes.readFloatLE(at + 8))
        if (joint === 230 && corner.z > 0) {
            eye.expandByPoint(corner)
        }
        if (corner.distanceTo(lip) < 0.05) {
            upper = Math.max(upper, (joint - 100) / 2)
            lower = Math.min(lower, (joint - 100) / 2)
        }
    }
    assert.ok(upper > 7 && lower < -25)
    assert.ok(eye.getSize(corner).x > 2 * 7.4)
    return { eye: eye.getCenter(corner), lip, upper, lower }
}

test('the eye follows once and both jaws pass through both default views on every route', () => {
    const { eye, lip, upper, lower } = landmarks()
    const pose = new Passage()
    const head = new Euler()
    const look = new Euler()
    const relative = new Vector3()
    const v = new Vector3()
    // Intersection of the two frusta with a small inset. The horizontal
    // limit comes from 390 x 844, the vertical one from the 65 degree lens.
    function inside(point: Vector3, travel: number) {
        v.copy(point)
        v.y += travel
        v.applyEuler(head).add(relative).applyEuler(look)
        return Math.abs(v.x) < -0.58 * v.z && Math.abs(v.y) < -0.62 * v.z
    }

    for (const [stop] of entries) {
        const s = new Swim()
        let matches = 0
        let tracking = 0
        let visible = 0
        let longest = 0
        let breath = false
        while (s.time < tide.dark) {
            if (s.clock.tick === 30 * pace.hz) {
                visit(s, stop)
            }
            s.tick()
            const t = s.time
            pose.at(s)
            if (t < tide.shade) {
                assert.equal(pose.clarity, 0)
            }
            if (t < tide.measure) {
                continue
            }
            head.set(pose.roll, pose.yaw, pose.pitch, 'YZX')
            relative.set(pose.x - s.x, pose.y - s.y, pose.z - s.z)
            look.set(-s.pitch, s.yaw, 0, 'ZXY')
            if (pose.gaze === 1) {
                assert.ok(inside(eye, 0), stop)
                if (tracking === 0) {
                    matches++
                }
                tracking++
            } else {
                if (tracking) {
                    assert.ok(tracking > 5 * pace.hz)
                }
                tracking = 0
            }
            if (t > 355 && t < 359 && s.depth === 0) {
                breath = true
            }
            const open = pose.clarity === 1 && pose.jaw > 0.4
            const framed = open && inside(lip, upper * pose.jaw) && inside(lip, lower * pose.jaw)
            visible = framed ? visible + 1 : 0
            longest = Math.max(visible, longest)
        }
        assert.equal(s.choice, stop)
        assert.equal(matches, 1, stop)
        assert.ok(breath, stop)
        assert.ok(longest > 3 * pace.hz, stop)
    }
})

test('the wake carries a swimmer who looks away without turning their head back', () => {
    const s = new Swim()
    while (s.time < 345) {
        s.tick()
    }
    const before = s.z
    while (s.time < 353) {
        s.looked = s.clock.timeS
        s.look(-1.8 - s.yaw, 0.42 - s.pitch)
        s.forward = 1
        s.tick()
        assert.ok(Math.abs(s.yaw + 1.8) < 0.001 && Math.abs(s.pitch - 0.42) < 0.001)
    }
    assert.ok(s.z > before + 6)
})
