// render/sheetPixel.ts: the mouse hit test on sprite sheets larger than the image map says
// (HD sprites from a mod folder). DH2 only: CE has no such images, so nothing to cite.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sheetPixel } from '../js/render/sheetPixel.js'

const grid = { frameWidth: 10, frameHeight: 20, totalFrames: 6, columns: 3, rows: 2 }

test('a sheet of the original size is read at the same pixel', () => {
    for (const p of [{ x: 0, y: 0 }, { x: 29, y: 39 }, { x: 12, y: 7 }]) {
        assert.deepEqual(sheetPixel(p, grid, 30, 40), p)
    }
})

test('a sheet of 8x the size is read in the middle of the 8x8 block, in every cell', () => {
    for (let y = 0; y < 40; y++) {
        for (let x = 0; x < 30; x++) {
            const q = sheetPixel({ x, y }, grid, 240, 320)
            assert.deepEqual(q, { x: x * 8 + 3.5, y: y * 8 + 3.5 })
        }
    }
})

test('sheets from before the grid are one row of totalFrames', () => {
    const row = { frameWidth: 10, frameHeight: 20, totalFrames: 6 }
    assert.deepEqual(sheetPixel({ x: 59, y: 19 }, row, 60, 20), { x: 59, y: 19 })
    assert.deepEqual(sheetPixel({ x: 59, y: 19 }, row, 120, 40), { x: 118.5, y: 38.5 })
})
