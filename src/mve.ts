// Interplay MVE decoder: a movie file (art/cuts/*.mve) → palette frames and 16-bit sound.
// Port of fallout2-ce movie_lib.cc (_MVE_rmStepMovie, _nfPkDecomp, _MVE_sndAdd): the browser import
// plays the game's own movie files with it (mvePlayer.ts); the Python pipeline converts them to WebM.
//
// No DOM: the unit test (test/mve.test.mjs) decodes in Node.

const SIGNATURE = 'Interplay MVE File\x1a\0'
const HEADER_SIZE = 26 // the signature and three words (movie_lib.cc MveHeader without chunk_hdr)

/** movie_lib.cc word_51EBE0: the sample step of each compressed sound byte. */
// prettier-ignore
const SOUND_STEPS = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
    31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 47, 51, 56, 61, 66, 72, 79, 86, 94, 102, 112, 122, 133, 145,
    158, 173, 189, 206, 225, 245, 267, 292, 318, 348, 379, 414, 452, 493, 538, 587, 640, 699, 763, 832, 908, 991,
    1081, 1180, 1288, 1405, 1534, 1673, 1826, 1993, 2175, 2373, 2590, 2826, 3084, 3365, 3672, 4008, 4373, 4772, 5208,
    5683, 6202, 6767, 7385, 8059, 8794, 9597, 10472, 11428, 12471, 13609, 14851, 16206, 17685, 19298, 21060, 22981,
    25078, 27367, 29864, 32589, -29973, -26728, -23186, -19322, -15105, -10503, -5481, -1, 1, 1, 5481, 10503, 15105,
    19322, 23186, 26728, 29973, -32589, -29864, -27367, -25078, -22981, -21060, -19298, -17685, -16206, -14851,
    -13609, -12471, -11428, -10472, -9597, -8794, -8059, -7385, -6767, -6202, -5683, -5208, -4772, -4373, -4008,
    -3672, -3365, -3084, -2826, -2590, -2373, -2175, -1993, -1826, -1673, -1534, -1405, -1288, -1180, -1081, -991,
    -908, -832, -763, -699, -640, -587, -538, -493, -452, -414, -379, -348, -318, -292, -267, -245, -225, -206, -189,
    -173, -158, -145, -133, -122, -112, -102, -94, -86, -79, -72, -66, -61, -56, -51, -47, -43, -42, -41, -40, -39,
    -38, -37, -36, -35, -34, -33, -32, -31, -30, -29, -28, -27, -26, -25, -24, -23, -22, -21, -20, -18, -19, -17, -16,
    -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1,
]

export interface MveInfo {
    fps: number // the timer rate (record 2): what .sve and .cfg frame numbers count in
    frames: number
    width: number
    height: number
}

export interface MveSound {
    rate: number
    channels: Int16Array[] // one (mono) or two (left, right)
}

/** Calls `visit` for each record of the file until it returns false or the movie ends (record 0). */
function eachRecord(
    data: DataView,
    from: number,
    visit: (type: number, version: number, at: number, size: number) => boolean | void,
): void {
    let chunk = from
    while (chunk + 4 <= data.byteLength) {
        const end = Math.min(chunk + 4 + data.getUint16(chunk, true), data.byteLength)
        let p = chunk + 4
        while (p + 4 <= end) {
            const size = data.getUint16(p, true)
            const type = data.getUint8(p + 2)
            if (type === 0 || visit(type, data.getUint8(p + 3), p + 4, size) === false) {
                return
            }
            p += 4 + size
        }
        chunk = end
    }
}

function open(bytes: Uint8Array): DataView {
    if (String.fromCharCode(...bytes.subarray(0, SIGNATURE.length)) !== SIGNATURE) {
        throw new Error('not an Interplay MVE file')
    }
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

/** The timer rate, frame count and picture size (tools/convertMovies.py mveInfo). */
export function mveInfo(bytes: Uint8Array): MveInfo {
    const data = open(bytes)
    const info: MveInfo = { fps: 15, frames: 0, width: 0, height: 0 }
    eachRecord(data, HEADER_SIZE, (type, _version, at) => {
        if (type === 2) {
            info.fps = 1e6 / (data.getUint32(at, true) * data.getUint16(at + 4, true))
        } else if (type === 5) {
            info.width = data.getUint16(at, true) * 8
            info.height = data.getUint16(at + 2, true) * 8
        } else if (type === 7) {
            info.frames++
        }
    })
    return info
}

/** The whole sound of the movie (records 3, 8 and 9: _MVE_sndConfigure, _CallsSndBuff_Loc), track 0;
 *  null when it has none. */
export function mveSound(bytes: Uint8Array): MveSound | null {
    const data = open(bytes)
    let rate = 0
    let stereo = false
    let wide = false // 16-bit samples
    let packed = false
    let total = 0
    const blocks: { at: number; samples: number }[] = [] // at -1: silence
    eachRecord(data, HEADER_SIZE, (type, version, at) => {
        if (type === 3) {
            const flags = data.getUint16(at + 2, true)
            rate = data.getUint16(at + 4, true)
            stereo = (flags & 1) !== 0
            wide = (flags & 2) !== 0
            packed = version >= 1 && (flags & 4) !== 0
        } else if ((type === 8 || type === 9) && data.getUint16(at + 2, true) & 1) {
            const size = data.getUint16(at + 4, true) // unpacked, in bytes
            const samples = Math.floor(size / ((wide ? 2 : 1) * (stereo ? 2 : 1)))
            blocks.push({ at: type === 8 ? at + 6 : -1, samples })
            total += samples
        }
    })
    if (rate === 0 || total === 0) {
        return null
    }
    const count = stereo ? 2 : 1
    const channels = Array.from({ length: count }, () => new Int16Array(total))
    let out = 0
    for (const block of blocks) {
        if (block.at >= 0) {
            let p = block.at
            for (let i = 0; i < block.samples; i++) {
                for (const channel of channels) {
                    if (packed && i > 0) {
                        // _MVE_sndDecompM16 / S16; an Int16Array wraps as the 16-bit sums do
                        channel[out + i] = channel[out + i - 1] + SOUND_STEPS[bytes[p++]]
                    } else if (wide) {
                        channel[out + i] = data.getInt16(p, true) // packed: each block starts with a plain sample
                        p += 2
                    } else {
                        channel[out + i] = (bytes[p++] - 128) << 8
                    }
                }
            }
        }
        out += block.samples
    }
    return { rate, channels }
}

/** Decodes the pictures one after the other: `next()` until it returns false. */
export class MveVideo {
    width = 0
    height = 0
    frame = 0 // frames shown so far (movie_lib.cc rm_FrameCount)
    /** the shown picture (palette indices) and its palette (0..63 per colour) */
    pixels: Uint8Array = new Uint8Array(0)
    readonly palette = new Uint8Array(768)

    private data: DataView
    private previous: Uint8Array = new Uint8Array(0)
    private records: { type: number; at: number; size: number }[] = []
    private position = 0
    private map = 0 // record 15: four bits per 8x8 block

    constructor(private bytes: Uint8Array) {
        this.data = open(bytes)
        eachRecord(this.data, HEADER_SIZE, (type, _version, at, size) => {
            this.records.push({ type, at, size })
        })
    }

    next(): boolean {
        while (this.position < this.records.length) {
            const { type, at } = this.records[this.position++]
            const word = (i: number) => this.data.getUint16(at + i * 2, true)
            switch (type) {
                case 5: // nfConfig
                    this.width = word(0) * 8
                    this.height = word(1) * 8
                    this.pixels = new Uint8Array(this.width * this.height)
                    this.previous = new Uint8Array(this.width * this.height)
                    break
                case 7:
                    this.frame++
                    return true
                case 12: // palLoadPalette
                    this.palette.set(this.bytes.subarray(at + 4, at + 4 + word(1) * 3), word(0) * 3)
                    break
                case 15:
                    this.map = at
                    break
                case 17:
                    if (word(6) & 1) {
                        // movieSwapSurfaces: the new picture is drawn over the one before the last
                        const shown = this.pixels
                        this.pixels = this.previous
                        this.previous = shown
                    }
                    this.decode(at + 14, word(2), word(3), word(4), word(5))
                    break
            }
        }
        return false
    }

    /** _nfPkDecomp: each 8x8 block by its code (four bits, the low half of a byte first). */
    private decode(at: number, left: number, top: number, columns: number, rows: number): void {
        const { bytes, width } = this
        const out = this.pixels
        let p = at

        const copy = (from: Uint8Array, to: number, dx: number, dy: number) => {
            const start = to + dx + dy * width
            for (let y = 0; y < 8; y++) {
                for (let x = 0; x < 8; x++) {
                    out[to + y * width + x] = from[start + y * width + x]
                }
            }
        }
        /** w x h cells of cw x ch pixels, `bits` per cell from `source` (lowest first), its colour from
         *  `colours` */
        const pattern = (
            to: number,
            w: number,
            h: number,
            cw: number,
            ch: number,
            bits: number,
            colours: number,
            source: number,
        ) => {
            let bit = 0
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const index = (bytes[source + (bit >> 3)] >> (bit & 7)) & ((1 << bits) - 1)
                    bit += bits
                    const colour = bytes[colours + index]
                    for (let cy = 0; cy < ch; cy++) {
                        const line = to + (y * ch + cy) * width + x * cw
                        for (let cx = 0; cx < cw; cx++) {
                            out[line + cx] = colour
                        }
                    }
                }
            }
        }
        /** codes 8 and 10: the block in halves or quarters, each with its colours and one pattern */
        const parts = (to: number, bits: number) => {
            const colours = 1 << bits
            const half = colours + 4 * bits
            if (bytes[p] <= bytes[p + 1]) {
                for (const corner of [0, 4 * width, 4, 4 * width + 4]) {
                    pattern(to + corner, 4, 4, 1, 1, bits, p, p + colours)
                    p += colours + 2 * bits
                }
            } else {
                const sideBySide = bytes[p + half] <= bytes[p + half + 1]
                for (const second of [0, sideBySide ? 4 : 4 * width]) {
                    pattern(to + second, sideBySide ? 4 : 8, sideBySide ? 8 : 4, 1, 1, bits, p, p + colours)
                    p += half
                }
            }
        }

        for (let i = 0; i < columns * rows; i++) {
            const code = (bytes[this.map + (i >> 1)] >> ((i & 1) * 4)) & 15
            const to = (top + Math.floor(i / columns)) * 8 * width + (left + (i % columns)) * 8
            switch (code) {
                case 0:
                    copy(this.previous, to, 0, 0)
                    break
                case 1: // as it was two pictures ago
                    break
                case 2:
                case 3: {
                    // word_51F618: from this picture, 2 = ahead (still the one before the last), 3 = behind
                    const b = bytes[p++]
                    const dx = b < 56 ? 8 + (b % 7) : -14 + ((b - 56) % 29)
                    const dy = b < 56 ? Math.floor(b / 7) : 8 + Math.floor((b - 56) / 29)
                    copy(out, to, code === 2 ? dx : -dx, code === 2 ? dy : -dy)
                    break
                }
                case 4: {
                    const b = bytes[p++]
                    copy(this.previous, to, (b & 15) - 8, (b >> 4) - 8) // word_51F418
                    break
                }
                case 5:
                    copy(this.previous, to, this.data.getInt8(p), this.data.getInt8(p + 1))
                    p += 2
                    break
                case 7: {
                    const fine = bytes[p] <= bytes[p + 1]
                    const cell = fine ? 1 : 2
                    pattern(to, 8 / cell, 8 / cell, cell, cell, 1, p, p + 2)
                    p += fine ? 10 : 4
                    break
                }
                case 8:
                    parts(to, 1)
                    break
                case 9: {
                    const cw = bytes[p] <= bytes[p + 1] ? (bytes[p + 2] <= bytes[p + 3] ? 1 : 2) : 0
                    if (cw) {
                        pattern(to, 8 / cw, 8 / cw, cw, cw, 2, p, p + 4)
                        p += 4 + 16 / (cw * cw)
                    } else {
                        const wide = bytes[p + 2] <= bytes[p + 3]
                        pattern(to, wide ? 4 : 8, wide ? 8 : 4, wide ? 2 : 1, wide ? 1 : 2, 2, p, p + 4)
                        p += 12
                    }
                    break
                }
                case 10:
                    parts(to, 2)
                    break
                case 11:
                    for (let y = 0; y < 8; y++, p += 8) {
                        out.set(bytes.subarray(p, p + 8), to + y * width)
                    }
                    break
                case 12:
                case 13: {
                    const cell = code === 12 ? 2 : 4
                    for (let y = 0; y < 8; y++) {
                        for (let x = 0; x < 8; x++) {
                            out[to + y * width + x] =
                                bytes[p + Math.floor(y / cell) * (8 / cell) + Math.floor(x / cell)]
                        }
                    }
                    p += code === 12 ? 16 : 4
                    break
                }
                case 14:
                case 15:
                    for (let y = 0; y < 8; y++) {
                        for (let x = 0; x < 8; x++) {
                            out[to + y * width + x] = bytes[p + (code === 15 ? (x + y) & 1 : 0)]
                        }
                    }
                    p += code - 13
                    break
                default:
                    // 6 (skip a run of blocks): no Fallout movie uses it
                    throw new Error('MVE: block code 6')
            }
        }
    }
}
