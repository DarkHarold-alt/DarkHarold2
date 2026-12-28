// Browser import, stage export_audio: the game's sounds → audio/sfx and audio/music. A port of
// tools/convertAudio.py main; the decoding is audio.ts.

import { Converter, inlineConverter, inOrder, SoundKind } from './convert.js'
import { Sink, SourceFS } from './vfs.js'

export type Progress = (done: number, total: number, label: string) => void

/** convertAudio.py main: the sound effects (mono), the music, then the demo's raw .snd / .mus. */
export async function convertAudio(
    src: SourceFS,
    out: Sink,
    opts: { progress?: Progress; converter?: Converter } = {},
): Promise<{ files: number; bytes: number }> {
    if (!src.list(/^sound\/sfx\//).length) {
        // convertAudio.main: "need SFX/" — nothing converted, music neither
        return { files: 0, bytes: 0 }
    }
    const tasks: { p: string; kind: SoundKind }[] = [
        ...src.list(/^sound\/sfx\/[^/]+\.acm$/).map((p) => ({ p, kind: 'sfx' as SoundKind })),
        ...src.list(/^sound\/music\/[^/]+\.acm$/).map((p) => ({ p, kind: 'music' as SoundKind })),
        ...src.list(/^sound\/sfx\/[^/]+\.snd$/).map((p) => ({ p, kind: 'snd' as SoundKind })),
        ...src.list(/^sound\/music\/[^/]+\.mus$/).map((p) => ({ p, kind: 'mus' as SoundKind })),
    ]
    let files = 0
    let bytes = 0
    const converter = opts.converter ?? inlineConverter
    const load = async ({ p, kind }: (typeof tasks)[number]) =>
        converter.run({ type: 'sound', kind, data: await src.read(p) })
    await inOrder(tasks, converter.lanes * 2, load, async (result, { p, kind }, i) => {
        const base = p.slice(p.lastIndexOf('/') + 1, -4)
        const dir = kind === 'music' || kind === 'mus' ? 'music' : 'sfx'
        opts.progress?.(i, tasks.length, `${dir}/${base}`)
        if (!result.data) {
            console.warn(`could not decode ${p}`)
            return
        }
        await out.write(`audio/${dir}/${base}.wav`, result.data)
        files++
        bytes += result.data.length
    })
    opts.progress?.(tasks.length, tasks.length, 'audio')
    return { files, bytes }
}
