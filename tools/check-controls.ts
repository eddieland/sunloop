import assert from 'node:assert/strict'

import type { Page } from 'playwright'

import type { Swim } from '../src/swim.ts'

declare const sunloop: { swim: Swim; start: () => void; step: (ticks: number) => void }

export async function checkControls(page: Page) {
    const keys = page.keyboard
    const reset = () => page.evaluate(() => sunloop.start())
    const step = (ticks: number) => page.evaluate((n) => sunloop.step(n), ticks)
    const following = () => page.evaluate(() => sunloop.swim.following)
    const diving = () => page.evaluate(() => sunloop.swim.diving)
    const motion = () => page.evaluate(() => [sunloop.swim.turn, sunloop.swim.forward])
    const menu = page.locator('#menu')

    // Key repeat must not close the dialog or activate its newly focused button.
    await reset()
    await keys.down('Escape')
    await keys.down('Escape')
    await keys.up('Escape')
    assert.ok(await menu.isVisible())
    await keys.press('Escape')
    assert.ok(await menu.isHidden())
    await keys.down('Space')
    await step(30)
    assert.ok(await diving())
    await keys.press('p')
    await page.focus('#resume')
    await keys.down('Space')
    await keys.up('Space')
    assert.ok(await menu.isVisible())
    assert.equal(await diving(), false)
    await keys.press('Space')
    assert.ok(await menu.isHidden())

    // A short tap stays down past the hold threshold. A second tap surfaces.
    await reset()
    await keys.down('Space')
    await step(6)
    await keys.up('Space')
    await step(30)
    assert.ok(await diving())
    await keys.press('Space')
    assert.equal(await diving(), false)

    // The swim clock stands still during a long Space hold across Pause.
    await reset()
    await keys.down('Space')
    await keys.press('p', { delay: 500 })
    assert.ok(await menu.isVisible())
    await keys.press('Escape')
    assert.ok(await diving())
    await keys.up('Space')
    assert.equal(await diving(), false)

    // A tap gives a short assist. Either held key can keep it going.
    await reset()
    await page.focus('#swim')
    await keys.press('Enter')
    assert.ok(await following())
    await step(30)
    assert.equal(await following(), false)
    await keys.down('Enter')
    await step(30)
    assert.ok(await following())
    await keys.down('f')
    await keys.up('Enter')
    assert.ok(await following())
    await keys.up('f')
    assert.equal(await following(), false)

    // Use real pointer capture and its implicit release on touch cancellation.
    const session = await page.context().newCDPSession(page)
    async function touch(button: string) {
        const box = await page.locator(button).boundingBox()
        assert.ok(box)
        const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
        return point
    }
    const move = (x: number, y: number) =>
        session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    const steering = () => page.evaluate(() => [Math.sign(sunloop.swim.turn), sunloop.swim.forward])
    const release = (type: 'touchEnd' | 'touchCancel') =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: [] })

    await touch('#swim')
    await step(30)
    await keys.press('Tab')
    assert.ok(await following())

    // Keep the finger still. A keyup after Resume could restore Swim on its own.
    await page.locator('#pause').click()
    assert.ok(await menu.isVisible())
    assert.equal(await following(), false)
    const closed = page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                document.addEventListener('close', () => resolve(), { capture: true, once: true })
            }),
    )
    await page.locator('#resume').click()
    assert.ok(await menu.isHidden())
    await closed
    assert.ok(await page.evaluate(() => sunloop.swim.guide), 'Pointer Resume must restore a stationary Swim hold')

    await keys.press('p')
    await page.focus('#resume')
    await keys.press('Enter')
    await page.waitForFunction(() => sunloop.swim.guide)
    await keys.down('w')
    await release('touchEnd')
    assert.equal(await following(), false)
    assert.deepEqual(await motion(), [0, 1])
    await keys.up('w')
    assert.deepEqual(await motion(), [0, 0])

    // Drag against the held arrow. No repeat or new keydown should be needed.
    async function drag(key: 'ArrowLeft' | 'ArrowRight', end: 'touchEnd' | 'touchCancel', liftKeyFirst = false) {
        const direction = key === 'ArrowLeft' ? -1 : 1
        await reset()
        await keys.down(key)
        assert.deepEqual(await motion(), [direction, 0])
        const { x, y } = await touch('#dive')
        await move(x - direction * 48, y - 40)
        await step(30)
        if (liftKeyFirst) {
            await keys.up(key)
        }
        assert.deepEqual(await steering(), [-direction, 1])
        assert.ok(await diving())
        await release(end)
        assert.equal(await diving(), false)
        assert.deepEqual(await motion(), [liftKeyFirst ? 0 : direction, 0])
        if (!liftKeyFirst) {
            await keys.up(key)
        }
        await step(30)
        assert.deepEqual(await motion(), [0, 0])
    }
    await drag('ArrowLeft', 'touchEnd')
    await drag('ArrowRight', 'touchEnd')
    await drag('ArrowLeft', 'touchCancel')
    await drag('ArrowRight', 'touchCancel')
    await drag('ArrowLeft', 'touchCancel', true)

    // Reverse the drag, then change the held keys without lifting the finger.
    async function reverse(button: '#swim' | '#dive', end: 'touchEnd' | 'touchCancel') {
        await reset()
        await keys.down('ArrowRight')
        await keys.down('s')
        const { x, y } = await touch(button)
        await move(x - 48, y - 40)
        await step(15)
        assert.deepEqual(await steering(), [-1, 1])
        await move(x + 48, y + 40)
        // Chromium can deliver the second pointermove on the next frame.
        await page.waitForFunction(() => sunloop.swim.forward === -1, undefined, { timeout: 5000 })
        await step(15)
        assert.deepEqual(await steering(), [1, -1])
        await keys.up('ArrowRight')
        await keys.up('s')
        await keys.down('ArrowLeft')
        await keys.down('w')
        assert.deepEqual(await steering(), [1, -1])
        assert.equal(await diving(), button === '#dive')
        await release(end)
        assert.equal(await diving(), false)
        assert.deepEqual(await motion(), [-1, 1])
        const yaw = await page.evaluate(() => sunloop.swim.yaw)
        await step(12)
        assert.ok((await page.evaluate(() => sunloop.swim.yaw)) < yaw)
        await keys.up('w')
        assert.deepEqual(await motion(), [-1, 0])
        await keys.up('ArrowLeft')
        assert.deepEqual(await motion(), [0, 0])
    }
    await reverse('#swim', 'touchEnd')
    await reverse('#swim', 'touchCancel')
    await reverse('#dive', 'touchEnd')
    await reverse('#dive', 'touchCancel')
}
