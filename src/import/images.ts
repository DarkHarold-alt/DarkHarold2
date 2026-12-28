// Browser import, stage export_images: every FRM / FR0-5 under the art folders the engine
// reads → art/<subdir>/<name>.png + art/imageMap.json. A port of
// tools/exportImagesPar.py convertAll (SUBDIRS, ownPalettes, getFRXTasks, getFRMTasks).

import { Converter, inlineConverter, inOrder } from './convert.js'
import { frmSheet, readPAL, Sheet } from './frm.js'
import { writeIndexedPNG } from './png.js'
import { json, Sink, SourceFS } from './vfs.js'

export const SUBDIRS = [
    'inven',
    'tiles',
    'critters',
    'items',
    'scenery',
    'walls',
    'misc',
    'intrface',
    'skilldex',
    'heads',
    'backgrnd',
]

export type Progress = (done: number, total: number, label: string) => void

export interface ImageOptions {
    /** only the images whose key ("art/critters/hmjmpsaa") passes (the prototype's one-map import) */
    filter?: (key: string) => boolean
    progress?: Progress
    /** keep the sheets in memory for the cutout / world map stages */
    keep?: (key: string) => boolean
    converter?: Converter // default: on this thread
}

export interface ImageResult {
    imageMap: Record<string, unknown>
    kept: Map<string, { sheet: Sheet; palette: Uint8Array }>
    bytesWritten: number
}

/** One .frm picture as export_images writes it (`key` "art/intrface/worldmap"): its own .pal when
 *  it has one (then opaque, CA252), else color.pal. Null when there is no such .frm. */
export async function pictureToPng(src: SourceFS, key: string): Promise<Uint8Array | null> {
    const frm = await src.tryRead(`${key}.frm`)
    if (!frm) {
        return null
    }
    const own = await src.tryRead(`${key}.pal`)
    const { sheet } = frmSheet(frm)
    const pal = readPAL(own ?? (await src.read('color.pal')))
    return writeIndexedPNG(sheet.width, sheet.height, sheet.pixels, pal, own !== null)
}

export async function exportImages(src: SourceFS, out: Sink, opts: ImageOptions = {}): Promise<ImageResult> {
    const palette = readPAL(await src.read('color.pal'))
    const imageMap: Record<string, unknown> = {}
    const kept = new Map<string, { sheet: Sheet; palette: Uint8Array }>()
    let bytesWritten = 0
    const tasks: { key: string; subdir: string; base: string; frx: boolean }[] = []
    for (const subdir of SUBDIRS) {
        // FR0-5 first, then FRM (exportImagesPar convertAll order: a .frm wins over .fr0-5)
        for (const p of src.list(new RegExp(`^art/${subdir}/[^/]+\\.fr0$`))) {
            const base = p.slice(`art/${subdir}/`.length, -4)
            tasks.push({ key: `art/${subdir}/${base}`, subdir, base, frx: true })
        }
    }
    for (const subdir of SUBDIRS) {
        for (const p of src.list(new RegExp(`^art/${subdir}/[^/]+\\.frm$`))) {
            const base = p.slice(`art/${subdir}/`.length, -4)
            tasks.push({ key: `art/${subdir}/${base}`, subdir, base, frx: false })
        }
    }
    const todo = opts.filter ? tasks.filter((t) => opts.filter!(t.key)) : tasks
    const ownPalettes = new Map<string, Uint8Array>()
    for (const p of src.list(/^art\/[^/]+\/[^/]+\.pal$/)) {
        ownPalettes.set(p.slice(4, -4), readPAL(await src.read(p)))
    }
    const converter = opts.converter ?? inlineConverter
    const load = async (t: (typeof tasks)[number]) => {
        // exportImagesPar getFRMTasks: a picture with its own palette (CA252); the FR0-5 use color.pal
        const own = t.frx ? undefined : ownPalettes.get(`${t.subdir}/${t.base}`)
        const names = t.frx ? [0, 1, 2, 3, 4, 5].map((n) => `${t.key}.fr${n}`) : [`${t.key}.frm`]
        let files
        try {
            files = await Promise.all(names.map((n) => src.tryRead(n)))
        } catch (e) {
            return { error: String(e) } // a broken archive entry
        }
        return converter.run({
            type: 'image',
            frx: t.frx,
            files: files.filter((b) => b !== null),
            palette: own ?? palette,
            opaque: own !== undefined,
            keep: opts.keep?.(t.key) ?? false,
        })
    }
    await inOrder(todo, converter.lanes * 4, load, async (result, t, i) => {
        opts.progress?.(i, todo.length, t.key)
        if (!result.data) {
            // exportImagesPar would stop the pool; one broken picture should not end the import
            console.warn(`${t.key}: ${result.error}`)
            return
        }
        imageMap[t.key] = result.info
        bytesWritten += result.data.length
        await out.write(`${t.key}.png`, result.data)
        if (result.sheet) {
            kept.set(t.key, {
                sheet: result.sheet,
                palette: (t.frx ? undefined : ownPalettes.get(`${t.subdir}/${t.base}`)) ?? palette,
            })
        }
    })
    opts.progress?.(todo.length, todo.length, 'art/imageMap.json')
    await out.write('art/imageMap.json', json(imageMap))
    return { imageMap, kept, bytesWritten }
}
