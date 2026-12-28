import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Mesh, PerspectiveCamera, Vector3 } from 'three'

import { wave } from './bay.ts'
import { Elbow, reach, Torso } from './stroke.ts'
import { Swim } from './swim.ts'

// Follow the mesh centre line beyond both bends in the vertex shader.
function upperArmAt(hand: Mesh, elbow: Elbow, point: Vector3, z: number) {
    point
        .set(0, 0, 0.049)
        .addScaledVector(elbow.axis, z - 0.049)
        .addScaledVector(elbow.shoulder, z - elbow.pivot.value)
    return hand.localToWorld(point)
}

function checkStroke(aspect: number, guide: boolean, gentle: boolean, side: number) {
    const s = new Swim()
    s.guide = guide
    s.forward = guide ? 0 : 1
    const cam = new PerspectiveCamera(aspect > 1 ? 65 : 104, aspect)
    const body = new Torso()
    const hand = new Mesh()
    const elbow = new Elbow()
    hand.scale.x = -side
    body.add(hand)
    const point = new Vector3()
    const level = new Vector3()
    const shoulder = new Vector3(0.22 * side, -0.29, 0.29)
    let lowest = Infinity
    let highest = -Infinity
    // The first steady surface cycle in the replay guide.
    for (let tick = 1; tick <= 172; tick++) {
        s.tick()
        if (tick < 89) {
            continue
        }
        const pitch = s.pitch
        for (const look of [0, 0.55, 1.35, -1.52]) {
            s.pitch = look
            cam.rotation.set(look, -s.yaw, 0, 'YXZ')
            body.positionArms(s, cam, 0, 0, 0)
            cam.position.copy(body.position)
            cam.position.y += gentle ? 0 : s.cycle.lift
            cam.updateMatrixWorld()
            reach(hand, elbow, cam, s, side, gentle ? 0 : 1, point, 0)
            hand.getWorldPosition(point)
            if (look === 0) {
                level.copy(point)
                const height = point.y - wave(point.x, point.z, s.clock.timeS)
                lowest = Math.min(lowest, height)
                highest = Math.max(highest, height)
            } else {
                assert.ok(point.distanceTo(level) < 1e-6, 'looking moved the wrist')
            }
            if (look === 1.35) {
                cam.worldToLocal(point)
                assert.ok(point.y < point.z * Math.tan((cam.fov * Math.PI) / 360), 'wrist in the sky')
            }
            assert.ok(Math.abs(upperArmAt(hand, elbow, point, 0.43).y - s.surface) < 0.18)
            assert.ok(body.worldToLocal(point).distanceTo(shoulder) < 1e-6, 'shoulder detached')
            if (look === -1.52) {
                const end = upperArmAt(hand, elbow, point, 0.52).project(cam)
                assert.ok(Math.abs(end.x) > 1 || end.y < -1, 'arm ends in view')
            }
        }
        s.pitch = pitch
    }
    assert.ok(lowest < 0 && highest > 0 && lowest > -0.25 && highest < 0.25, 'wrist should cross the surface')
}

test('free look leaves the stroke at the waterline in manual and Follow, with either motion setting', () => {
    for (const aspect of [1440 / 900, 390 / 844]) {
        for (const guide of [false, true]) {
            for (const gentle of [false, true]) {
                checkStroke(aspect, guide, gentle, -1)
                checkStroke(aspect, guide, gentle, 1)
            }
        }
    }
})

test('the elbows stay attached without inverting on consecutive underwater recoveries', () => {
    const s = new Swim()
    // Hold W, Space and ArrowDown from the first tick.
    s.forward = 1
    s.diving = true
    s.tilt = -1
    const hand = new Mesh()
    const elbow = new Elbow()
    const point = new Vector3()
    const shoulder = new Vector3()
    const cameras = [new PerspectiveCamera(65, 1440 / 900), new PerspectiveCamera(104, 390 / 844)]
    // Two complete submerged strokes, including ticks 166–168 and 290–292.
    for (let tick = 1; tick <= 356; tick++) {
        s.tick()
        if (tick < 109) {
            continue
        }
        assert.ok(s.depth > 0.76 && s.pitch < -1.5, 'expected a full dive looking down')
        for (const cam of cameras) {
            cam.rotation.set(s.pitch, -s.yaw, 0, 'YXZ')
            for (const side of [-1, 1]) {
                hand.scale.x = -side
                shoulder.set(0.22 * side, -0.29, 0.29)
                for (const motion of [1, 0]) {
                    reach(hand, elbow, cam, s, side, motion, point, 0)
                    // The hinge interpolates from unit axial scale to this
                    // value. If it crosses zero, the skin turns inside out.
                    const scale = 1 + elbow.axis.dot(elbow.shoulder)
                    const pose = `tick ${tick}, side ${side}, aspect ${cam.aspect}, motion ${motion}`
                    assert.ok(scale > 0, `inverted elbow at ${pose}`)
                    const joint = upperArmAt(hand, elbow, point, 0.43)
                    assert.ok(joint.distanceTo(shoulder) < 1e-6, `shoulder detached at ${pose}`)
                }
            }
        }
    }
})
