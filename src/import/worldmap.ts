// Browser import, stage stitch_worldmap: the 20 world map tiles (art/intrface/wrldmp00-19,
// from the install's WRLDMP*.FRM) stitched into art/worldmap.png, 1400x1500. A port of
// tools/stitchWorldmap.py stitch; CE worldmap.cc draws the same tiles, 4 across and 5 down,
// each 350x300.
//
// The tiles come from the palette-index sheets export_images kept in memory
// (exportImages keep → kept), or are read again from the FRM when the caller has none.

import { frmSheet, readPAL, Sheet } from './frm.js'
import { pictureToPng } from './images.js'
import { pyStrip, splitext } from './lst.js'
import { writeRGBAPNG } from './png.js'
import { latin1, Sink, SourceFS } from './vfs.js'

export type KeptSheets = Map<string, { sheet: Sheet; palette: Uint8Array }>

export const TILES_ACROSS = 4
export const TILES_DOWN = 5
export const TILE_W = 350
export const TILE_H = 300

/** The worldmap / cutout sources exportImages should keep (its `keep` option). */
export function keepForLaterStages(key: string): boolean {
    return /^art\/intrface\/(wrldmp\d\d|lsgame|pip)$/.test(key)
}

/**
 * The palette-index sheet of one picture ("art/intrface/pip"): the kept one, or the FRM
 * converted again (exportImagesPar: the picture's own .pal when it has one, else color.pal).
 */
export async function sheetOf(
    src: SourceFS,
    kept: KeptSheets | undefined,
    key: string,
): Promise<{ sheet: Sheet; palette: Uint8Array }> {
    const k = kept?.get(key)
    if (k) {
        return k
    }
    const own = await src.tryRead(`${key}.pal`)
    const palette = readPAL(own ?? (await src.read('color.pal')))
    return { sheet: frmSheet(await src.read(`${key}.frm`)).sheet, palette }
}

/**
 * Pillow's convert("RGBA") of the palette PNG export_images writes (transparency=0):
 * index 0 keeps its palette colour with alpha 0, every other index is opaque.
 */
export function sheetRGBA(sheet: Sheet, palette: Uint8Array): Uint8Array {
    const n = sheet.width * sheet.height
    const rgba = new Uint8Array(n * 4)
    for (let i = 0; i < n; i++) {
        const c = sheet.pixels[i]
        rgba[i * 4] = palette[c * 3]
        rgba[i * 4 + 1] = palette[c * 3 + 1]
        rgba[i * 4 + 2] = palette[c * 3 + 2]
        rgba[i * 4 + 3] = c === 0 ? 0 : 255
    }
    return rgba
}

/** stitchWorldmap.stitch: writes art/worldmap.png, returns its size in bytes. */
export async function stitchWorldmap(src: SourceFS, out: Sink, kept?: KeptSheets): Promise<number> {
    const W = TILE_W * TILES_ACROSS
    const H = TILE_H * TILES_DOWN
    const img = new Uint8Array(W * H * 4) // Image.new("RGBA"): (0, 0, 0, 0)
    for (let i = 0; i < TILES_ACROSS * TILES_DOWN; i++) {
        const key = `art/intrface/wrldmp${String(i).padStart(2, '0')}`
        const { sheet, palette } = await sheetOf(src, kept, key)
        const rgba = sheetRGBA(sheet, palette)
        const x0 = (i % TILES_ACROSS) * TILE_W
        const y0 = Math.floor(i / TILES_ACROSS) * TILE_H
        // Image.paste: the whole tile, clipped to the canvas
        const w = Math.min(sheet.width, W - x0)
        for (let y = 0; y < sheet.height && y0 + y < H; y++) {
            img.set(rgba.subarray(y * sheet.width * 4, (y * sheet.width + w) * 4), ((y0 + y) * W + x0) * 4)
        }
    }
    const png = await writeRGBAPNG(W, H, img)
    await out.write('art/worldmap.png', png)
    return png.length
}

/** Python str.splitlines() on latin-1 text: \r\n, and each of \n \r \v \f \x1c-\x1e \x85, ends a line. */
function pySplitlines(text: string): string[] {
    const breaks = new Set([0x0a, 0x0d, 0x0b, 0x0c, 0x1c, 0x1d, 0x1e, 0x85])
    const lines: string[] = []
    let start = 0
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i)
        if (breaks.has(c)) {
            lines.push(text.slice(start, i))
            if (c === 0x0d && text.charCodeAt(i + 1) === 0x0a) {
                i++
            }
            start = i + 1
        }
    }
    if (start < text.length) {
        lines.push(text.slice(start))
    }
    return lines
}

/** The line of art/intrface/intrface.lst Fallout 1's world map is drawn from: interface art 135
 *  (fallout1-ce worldmap.cc wmapids; art.cc art_get_name). */
export const DH1_WORLDMAP_LINE = 135

/** setup.py worldmap_dh1: Fallout 1 draws its world map from one picture, not 20 tiles, so
 *  art/worldmap.png is that picture's export_images PNG. Returns the source key, or null (setup.py
 *  warns and goes on) when intrface.lst or the picture is missing. */
export async function worldmapDh1(src: SourceFS, out: Sink): Promise<string | null> {
    const lst = await src.tryRead('art/intrface/intrface.lst')
    if (!lst) {
        return null
    }
    // open(..., encoding="latin-1").read().splitlines()[135].split(";")[0].strip().lower()
    const line = pySplitlines(latin1(lst))[DH1_WORLDMAP_LINE]
    if (line === undefined) {
        return null
    }
    const key = `art/intrface/${splitext(pyStrip(line.split(';')[0]).toLowerCase())[0]}`
    const png = await pictureToPng(src, key)
    if (!png) {
        return null
    }
    await out.write('art/worldmap.png', png)
    return key
}
