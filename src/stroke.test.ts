import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Mesh, PerspectiveCamera, Vector3 } from 'three'

import { wave } from './bay.ts'
import { Elbow, reach, Torso } from './stroke.ts'
import { Swim } from './swim.ts'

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
    // Follow the centre line through the two bends in the vertex shader.
    function armAt(z: number) {
        point
            .set(0, 0, 0.049)
            .addScaledVector(elbow.axis, z - 0.049)
            .addScaledVector(elbow.shoulder, z - 0.29)
        return hand.localToWorld(point)
    }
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
            assert.ok(Math.abs(armAt(0.43).y - s.surface) < 0.18)
            assert.ok(body.worldToLocal(point).distanceTo(shoulder) < 1e-6, 'shoulder detached')
            if (look === -1.52) {
                const end = armAt(0.52).project(cam)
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
