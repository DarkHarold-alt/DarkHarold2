// The Interplay MVE decoder (src/mve.ts) against fallout2-ce movie_lib.cc: _MVE_rmStepMovie (the records),
// _nfPkDecomp (the block codes), _MVE_sndDecompS16 + word_51EBE0 (packed sound). The bytes are synthetic:
// no game file is read. (On the real files the pictures equal ffmpeg's.)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mveInfo, mveSound, MveVideo } from '../js/mve.js'

const u16 = (...values) => values.flatMap((v) => [v & 255, (v >> 8) & 255])
const record = (type, version, bytes) => [...u16(bytes.length), type, version, ...bytes]
const chunk = (...records) => {
    const body = [...records.flat(), ...record(1, 0, [])]
    return [...u16(body.length, 0), ...body]
}
const movie = (...chunks) =>
    new Uint8Array([
        ...Buffer.from('Interplay MVE File\x1a\0', 'latin1'),
        ...u16(26, 256, 4659 - 256),
        ...chunks.flat(),
        ...chunk(record(0, 0, [])),
    ])

/** A picture of 2 blocks (16x8), coded `codes` with `data`; `swap` as every picture after the first. */
const picture = (codes, data, swap) =>
    chunk(
        record(15, 0, [codes[0] | (codes[1] << 4)]),
        record(17, 3, [...u16(0, 0, 0, 0, 2, 1, swap ? 1 : 0), ...data]),
        record(7, 0, u16(0, 0)),
    )
const setup = chunk(record(2, 0, [...u16(8341, 0), ...u16(8)]), record(5, 2, u16(2, 1, 1, 0)))
const block = (video, n) =>
    Array.from({ length: 8 }, (_, y) => [...video.pixels.subarray(y * 16 + n * 8, y * 16 + n * 8 + 8)])

test('the timer rate, frame count and size (syncInit, nfConfig)', () => {
    const info = mveInfo(movie(setup, picture([14, 14], [1, 2], false)))
    assert.equal(info.frames, 1)
    assert.equal(info.width, 16)
    assert.equal(info.height, 8)
    assert.ok(Math.abs(info.fps - 14.986) < 0.001)
    assert.throws(() => mveInfo(new Uint8Array(40)))
})

test('one-colour, dithered and patterned blocks (codes 14, 15, 7)', () => {
    const video = new MveVideo(
        movie(
            setup,
            picture([14, 15], [9, 3, 4], false),
            // 7/2: a[0] <= a[1], one bit per pixel, the lowest first; 7/1: a[0] > a[1], one bit per 2x2
            picture([7, 7], [5, 6, 1, 0, 0, 0, 0, 0, 0, 128, 8, 2, 1, 0], true),
        ),
    )
    assert.ok(video.next())
    assert.deepEqual(block(video, 0)[7], Array(8).fill(9))
    assert.deepEqual(block(video, 1)[0], [3, 4, 3, 4, 3, 4, 3, 4])
    assert.deepEqual(block(video, 1)[1], [4, 3, 4, 3, 4, 3, 4, 3])
    assert.ok(video.next())
    assert.deepEqual(block(video, 0)[0], [6, 5, 5, 5, 5, 5, 5, 5])
    assert.deepEqual(block(video, 0)[7], [5, 5, 5, 5, 5, 5, 5, 6])
    assert.deepEqual(block(video, 1)[1], [2, 2, 8, 8, 8, 8, 8, 8])
    assert.equal(video.next(), false)
})

test('copies: 0 = the picture before, 1 = the one before that, 5 = moved', () => {
    const video = new MveVideo(
        movie(
            setup,
            picture([14, 14], [1, 2], false),
            picture([14, 14], [3, 4], true),
            picture([0, 1], [], true),
            picture([5, 14], [8, 0, 7], true), // 8 pixels to the right in the picture before
        ),
    )
    const seen = []
    while (video.next()) {
        seen.push([block(video, 0)[0][0], block(video, 1)[0][0]])
    }
    assert.deepEqual(seen, [
        [1, 2],
        [3, 4],
        [3, 2],
        [2, 7],
    ])
})

test('packed stereo sound: a plain sample, then steps from word_51EBE0; record 9 is silence', () => {
    const bytes = movie(
        chunk(record(3, 1, [...u16(0, 7, 22050), ...u16(1000, 0)])),
        // 12 bytes unpacked = 3 samples per side: 100 and -100, then the steps of 1, 255, 2, 254
        chunk(record(8, 0, [...u16(0, 1, 12), ...u16(100, 65436), 1, 255, 2, 254])),
        chunk(record(9, 0, u16(1, 1, 8))),
    )
    const sound = mveSound(bytes)
    assert.equal(sound.rate, 22050)
    assert.deepEqual([...sound.channels[0]], [100, 101, 103, 0, 0])
    assert.deepEqual([...sound.channels[1]], [-100, -101, -103, 0, 0])
    assert.equal(mveSound(movie(setup)), null)
})
