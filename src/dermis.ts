import { CanvasTexture } from 'three'

import { hash } from './paint.ts'

// Dorsal marks in the same millimetres as the sculpt. Red holds folds,
// green the tapered hair shafts and blue the sparse freckles. Keep pores
// separate so they filter away before the larger marks.
function marks() {
    const sheet = document.createElement('canvas')
    sheet.width = 512
    sheet.height = 1024
    const ink = sheet.getContext('2d')
    if (!ink) {
        throw new Error('Cannot paint wrist')
    }
    ink.fillStyle = '#000'
    ink.fillRect(0, 0, 512, 1024)
    ink.setTransform(3, 0, 0, 2, 256, 368)
    ink.globalCompositeOperation = 'lighter'
    ink.lineCap = 'round'
    for (let i = 1; i <= 1430; i++) {
        const x = hash(i) * 116 - 68
        const z = hash(i + 2700) * 383 - 58
        const r = hash(i + 931)
        if (i % 4 === 0) {
            ink.fillStyle = `rgba(0,0,255,${0.15 + r * 0.69})`
            ink.beginPath()
            ink.ellipse(x, z, 0.17 + r * 0.51, 0.28 + r * 0.62, r * Math.PI, 0, Math.PI * 2)
            ink.fill()
        }
        if (z < -3 && r < 0.82) {
            continue
        }
        const dx = 1.17 + Math.sin(z * 0.072 + x * 0.06) * 1.5 + hash(i + 170) * 1.75
        const dz = 1.74 + hash(i + 714) * 5.46
        ink.strokeStyle = `rgba(0,255,0,${0.36 + 0.62 * r})`
        ink.lineWidth = 0.12 + r * 0.18
        ink.beginPath()
        ink.moveTo(x, z)
        ink.quadraticCurveTo(x + 0.35 * dx, z + dz * 0.33, x + dx, z + dz)
        ink.stroke()
    }
    ink.strokeStyle = '#e00000'
    for (const [x, z] of [
        [-36, -110],
        [-13, -120],
        [10, -124],
        [34, -120],
        [-39, -128],
        [-15, -141],
        [10, -148],
        [34, -142],
        [62, -83],
        [0, 2],
        [0, 9],
    ] as const) {
        const width = z > 0 ? 23 : 6.4
        for (let i = 0; i < 3; i++) {
            const a = z + i * 1.73
            const b = width * (0.56 + 0.43 * hash(z + i))
            ink.lineWidth = i === 1 ? 0.68 : 0.35
            ink.beginPath()
            ink.moveTo(x - b, a)
            ink.bezierCurveTo(x - b * 0.61, a - 1.35, x + b * 0.32, a + 0.9, x + b, a - 1.17)
            ink.stroke()
        }
    }
    const map = new CanvasTexture(sheet)
    map.flipY = false
    map.name = 'sunloop-wrist'
    return map
}
export const dermis = marks()
