// ui/artImage.ts: art images in the interface windows when a mod ships them larger than the
// image map says (HD sprites). DH2 only: CE has no such images, so nothing to cite.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { artSize, drawSheetFrame, itemImageLimits } from '../js/ui/artImage.js'
import { assets } from '../js/state/assets.js'

const pistol = { frameWidth: 70, frameHeight: 63, totalFrames: 1, columns: 1, rows: 1 }
const critter = { frameWidth: 10, frameHeight: 20, totalFrames: 6, columns: 3, rows: 2 }
assets.imageInfo = { 'art/inven/pistol': pistol }

const image = (naturalWidth, naturalHeight) => ({ naturalWidth, naturalHeight })
function drawn(img, info, from, to) {
    const calls = []
    const ctx = { imageSmoothingQuality: 'low', drawImage: (_img, ...a) => calls.push(a) }
    drawSheetFrame(ctx, img, info, from, to)
    return { args: calls[0], quality: ctx.imageSmoothingQuality }
}

test('an item image keeps its original size at any PNG size', () => {
    for (const k of [1, 4, 8]) {
        assert.deepEqual(artSize('art/inven/pistol', image(70 * k, 63 * k)), { w: 70, h: 63 })
    }
})

test('an image the image map does not list has its own size', () => {
    assert.deepEqual(artSize('art/inven/other', image(30, 20)), { w: 30, h: 20 })
    assert.deepEqual(itemImageLimits('art/inven/other', '60px'), { maxWidth: '100%', maxHeight: '60px' })
    assert.deepEqual(itemImageLimits(undefined, '60px'), { maxWidth: '100%', maxHeight: '60px' })
})

test('a list slot shrinks an item image but never enlarges it', () => {
    assert.deepEqual(itemImageLimits('art/inven/pistol', '60px'), {
        maxWidth: 'min(100%, 70px)',
        maxHeight: 'min(60px, 63px)',
    })
})

test('a frame is cut out at the same place of the sheet at any PNG size', () => {
    const from = { sx: 20, sy: 20, w: 7, h: 15 }
    const to = { x: 1, y: 2, w: 7, h: 15 }
    assert.deepEqual(drawn(image(30, 40), critter, from, to), { args: [20, 20, 7, 15, 1, 2, 7, 15], quality: 'low' })
    assert.deepEqual(drawn(image(240, 320), critter, from, to), {
        args: [160, 160, 56, 120, 1, 2, 7, 15],
        quality: 'high',
    })
})
