// Browser import: the two conversions that take the time, pictures and sounds, as tasks that need
// nothing but their bytes: run here, or in helper workers (pool.ts) on more than one core.
// DH2 addition, no CE counterpart; the conversions are frm.ts, png.ts and audio.ts.

import { musicWav, rawWav, sfxWav } from './audio.js'
import { frmSheet, frxSheet, Sheet } from './frm.js'
import { writeIndexedPNG } from './png.js'

export interface ImageTask {
    type: 'image'
    frx: boolean // `files` are a critter's .fr0-5, else one .frm
    files: Uint8Array[]
    palette: Uint8Array
    opaque: boolean
    keep: boolean // the sheet too, not only its PNG
}

export type SoundKind = 'sfx' | 'music' | 'snd' | 'mus'

export interface SoundTask {
    type: 'sound'
    kind: SoundKind
    data: Uint8Array
}

export type ConvertTask = ImageTask | SoundTask

/** `data`: the PNG or WAV; without it the file could not be converted (`error`). */
export interface Converted {
    data?: Uint8Array
    info?: unknown // a picture's art/imageMap.json entry
    sheet?: Sheet // with ImageTask.keep
    error?: string
}

/** Runs conversions, `lanes` of them at a time. */
export interface Converter {
    readonly lanes: number
    run(task: ConvertTask): Promise<Converted>
}

export async function convert(task: ConvertTask): Promise<Converted> {
    if (task.type === 'sound') {
        const { data, kind } = task
        const wav = kind === 'music' ? musicWav(data) : kind === 'sfx' ? sfxWav(data) : rawWav(data, kind === 'snd')
        return wav ? { data: wav } : { error: 'could not decode' }
    }
    let result
    try {
        result = task.frx ? frxSheet(task.files) : frmSheet(task.files[0])
    } catch (e) {
        return { error: String(e) }
    }
    const { sheet, info } = result
    const data = await writeIndexedPNG(sheet.width, sheet.height, sheet.pixels, task.palette, task.opaque)
    return { data, info, sheet: task.keep ? sheet : undefined }
}

/** On this thread, one after the other. */
export const inlineConverter: Converter = { lanes: 1, run: convert }

/** Starts `work` on up to `ahead` items at once and takes the results in the items' order. */
export async function inOrder<T, R>(
    items: T[],
    ahead: number,
    work: (item: T) => Promise<R>,
    take: (result: R, item: T, index: number) => Promise<void> | void,
): Promise<void> {
    const started: Promise<R>[] = []
    let next = 0
    for (let i = 0; i < items.length; i++) {
        for (; next < items.length && next < i + ahead; next++) {
            const p = work(items[next])
            p.catch(() => {}) // reported when its turn comes
            started.push(p)
        }
        await take(await started.shift()!, items[i], i)
    }
}
