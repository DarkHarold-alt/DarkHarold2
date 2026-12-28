// Browser import: the stages of tools/setup.py that a playable start needs, in TypeScript,
// over the player's own .dat files (wiki/browser_import_plan.md). The output is the same
// project layout the Python pipeline writes (art/, proto/, maps/, lut/lst/, data/,
// audio/), so the engine loads it unchanged through the service worker (swServe.ts).
//
// export_movies and export_speech keep the .mve and .acm files as they are: mvePlayer.ts and
// speechAudio.ts decode them.
// Not here, as in the plan: crit_table (CE's tables are compiled in), decompile_scripts (the VM backend runs the
// .int files; main.ts falls back to it when data/scripts/obj_dude.lua is missing),
// build_mods, write_config (fallout2.cfg missing = CE defaults), compile_ts.
//
// Three games, as setup.py --game (wiki/dh1_plan.md): dh2 (Fallout 2), dh1 (Fallout 1: MASTER.DAT
// and CRITTER.DAT in DAT1) and dh1demo (the 1997 demo's Falldemo.dat alone). The Fallout 1 games
// skip make_cutouts and convert_endgame (dh1_skips), draw the world map from one picture
// (worldmap_dh1; the demo has none), read the protos in Fallout 1's layout (the demo's older one)
// and add sfx_list_dh1 to convert_lsts. The output paths are the same; the caller puts them under
// the game's folder (gameProfile.ts GAME_ROOTS: games/dh1/, games/dh1demo/).

import type { GameId } from '../gameProfile.js'
import { mountDat } from './dat.js'
import { convertEndgame } from './endgame.js'
import { convertGam } from './gam.js'
import { exportImages, Progress } from './images.js'
import { convertLsts, sfxListDh1 } from './lst.js'
import { exportMaps } from './maps.js'
import { mveInfo } from '../mve.js'
import { exportProtos } from './protos.js'
import { convertAudio } from './audio.js'
import { makeCutouts } from './cutouts.js'
import { exportFonts } from './fonts.js'
import { exportMaskFrms } from './masks.js'
import { keepForLaterStages, KeptSheets, stitchWorldmap, worldmapDh1 } from './worldmap.js'
import { BlobLike, Sink, SourceFS } from './vfs.js'

export interface NamedBlob {
    name: string // "master.dat", or a loose file's path under data/ ("sound/music/07desert.acm")
    blob: BlobLike
}

export interface StageReport {
    name: string
    ms: number
    files: number
    bytes: number
    note?: string
}

/** The game an import converts (gameProfile.ts GameId; tools/setup.py --game). */
export type ImportGame = GameId

export const IMPORT_GAMES: readonly ImportGame[] = ['dh2', 'dh1', 'dh1demo']

/** Fallout 1's games: setup.py DH1_GAMES. */
export function isFo1Game(game: ImportGame): boolean {
    return game === 'dh1' || game === 'dh1demo'
}

export interface ImportOptions {
    /** the game (default dh2): its stages and formats, as setup.py --game */
    game?: ImportGame
    /** stages to run (default: every required one, plus export_audio / export_speech / export_movies when set) */
    stages?: string[]
    audio?: boolean
    speech?: boolean
    movies?: boolean
    /** only these maps (the prototype's one-map import); default all */
    maps?: string[]
    progress?: (stage: string, done: number, total: number, label: string) => void
    log?: (line: string) => void
}

/** A Sink that counts per stage. */
class CountingSink implements Sink {
    files = 0
    bytes = 0
    constructor(private inner: Sink) {}
    async write(path: string, data: Uint8Array | string): Promise<void> {
        this.files++
        this.bytes += typeof data === 'string' ? data.length : data.length
        await this.inner.write(path, data)
    }
    async pack(path: string, data: Uint8Array): Promise<void> {
        if (!this.inner.pack) {
            return this.write(path, data)
        }
        this.files++
        this.bytes += data.length
        await this.inner.pack(path, data)
    }
}

/** Source files the engine reads as they are, under data/ (what tools/setup.py
 *  --delete-originals keeps: scripts, message texts, data/*.txt tables, premade characters,
 *  map masks, lip files …). Converted kinds and movies are left out. */
export function isRawCopy(path: string): boolean {
    if (/\.(frm|fr[0-5]|pro|map|acm|mve|pal|gam|lst)$/.test(path)) {
        // .lst: the engine reads lut/lst/*.json, except art/inven/inven.lst (main.ts bootFiles)
        return path === 'art/inven/inven.lst'
    }
    return true
}

/** The required stages in pipeline order (tools/setup.py STAGES); stage names as there. */
export const REQUIRED_STAGES = [
    'copy_raw',
    'export_images',
    'stitch_worldmap',
    'make_cutouts',
    'export_fonts',
    'export_pros',
    'convert_lsts',
    'convert_gam',
    'convert_endgame',
    'export_maps',
]
export const OPTIONAL_STAGES = ['export_audio', 'export_speech', 'export_movies']

/** The required stages one game runs: setup.py's dh1_skips (make_cutouts, convert_endgame) for the
 *  Fallout 1 games, and no world map for the demo (stitch_worldmap: "it has no world map"). */
export function requiredStages(game: ImportGame = 'dh2'): string[] {
    if (!isFo1Game(game)) {
        return [...REQUIRED_STAGES]
    }
    return REQUIRED_STAGES.filter(
        (s) => s !== 'make_cutouts' && s !== 'convert_endgame' && !(game === 'dh1demo' && s === 'stitch_worldmap'),
    )
}

/** The archives a game reads, in mount order (a later one wins), by lower-case name, as setup.py
 *  extract_dats: dh2 master.dat, critter.dat, patch000..099.dat (CE game.cc gameInit); dh1
 *  critter.dat, then master.dat; dh1demo Falldemo.dat alone. Other archives are not read. */
export function archiveOrder(game: ImportGame, names: string[]): string[] {
    const lower = names.map((n) => n.toLowerCase())
    const want =
        game === 'dh1demo'
            ? ['falldemo.dat']
            : game === 'dh1'
              ? ['critter.dat', 'master.dat']
              : [
                    'master.dat',
                    'critter.dat',
                    ...Array.from({ length: 100 }, (_, i) => `patch${String(i).padStart(3, '0')}.dat`),
                ]
    return want.filter((n) => lower.includes(n))
}

/** setup.py extract_dats for the demo: its texts are in text/game and text/dialog, the game reads
 *  them from text/english/ (fallout1-ce message.cc message_make_path). Returns the files moved. */
export function demoTextLayout(fs: SourceFS): number {
    let moved = 0
    for (const sub of ['game', 'dialog']) {
        moved += fs.moveFolder(`text/${sub}/`, `text/english/${sub}/`)
    }
    return moved
}

/** Mounts the archives in the given order (later wins: master, critter, patch000 …; archiveOrder)
 *  and the loose files on top. The demo's texts move to text/english/ (demoTextLayout). */
export async function mountSources(
    archives: NamedBlob[],
    loose: NamedBlob[] = [],
    game: ImportGame = 'dh2',
): Promise<SourceFS> {
    const fs = new SourceFS()
    for (const a of archives) {
        await mountDat(fs, a.blob)
    }
    if (game === 'dh1demo') {
        demoTextLayout(fs)
    }
    for (const f of loose) {
        const blob = f.blob
        fs.set(f.name, async () => new Uint8Array(await blob.slice(0, blob.size).arrayBuffer()), blob.size)
    }
    return fs
}

export async function runImport(src: SourceFS, out: Sink, opts: ImportOptions = {}): Promise<StageReport[]> {
    const game = opts.game ?? 'dh2'
    const fo1 = isFo1Game(game)
    const stages = opts.stages ?? [
        ...requiredStages(game),
        ...(opts.audio ? ['export_audio'] : []),
        ...(opts.speech ? ['export_speech'] : []),
        ...(opts.movies ? ['export_movies'] : []),
    ]
    const reports: StageReport[] = []
    const log = opts.log ?? (() => {})
    let kept: KeptSheets | undefined // export_images → stitch_worldmap, make_cutouts
    for (const name of stages) {
        const sink = new CountingSink(out)
        const progress: Progress = (done, total, label) => opts.progress?.(name, done, total, label)
        const t0 = performance.now()
        let note: string | undefined
        switch (name) {
            case 'copy_raw': {
                const paths = src.list(/./).filter(isRawCopy)
                // read a few at a time (loose files are read one by one), kept in order
                const step = 16
                for (let i = 0; i < paths.length; i += step) {
                    progress(i, paths.length, paths[i])
                    const batch = paths.slice(i, i + step)
                    const data = await Promise.all(batch.map((p) => src.read(p)))
                    for (const [k, p] of batch.entries()) {
                        await sink.pack(`data/${p}`, data[k])
                    }
                }
                break
            }
            case 'export_images': {
                const r = await exportImages(src, sink, { progress, keep: keepForLaterStages })
                kept = r.kept
                // setup.py export_images: egg / hilight masks over their palette pictures
                await exportMaskFrms(src, sink)
                note = `${Object.keys(r.imageMap).length} images`
                break
            }
            case 'stitch_worldmap':
                if (game === 'dh1demo') {
                    note = 'the demo has no world map'
                } else if (fo1) {
                    note = `from ${(await worldmapDh1(src, sink)) ?? 'nothing: no world map picture'}`
                } else {
                    await stitchWorldmap(src, sink, kept)
                }
                break
            case 'make_cutouts':
                // dh1_skips: the cutouts are pieces of Fallout 2's window art
                note = fo1 ? 'skipped for DH1' : `${await makeCutouts(src, sink, kept)} cutouts`
                kept = undefined
                break
            case 'export_fonts':
                note = `${await exportFonts(src, sink)} fonts`
                break
            case 'export_pros': {
                // setup.py export_pros: proto.FO1 / proto.DEMO
                const r = await exportProtos(src, sink, progress, { fo1, demo: game === 'dh1demo' })
                note = `${r.count} protos${r.errors.length ? `, ${r.errors.length} unreadable` : ''}`
                break
            }
            case 'convert_lsts': {
                note = `${await convertLsts(src, sink)} lists`
                if (fo1) {
                    const sfx = await sfxListDh1(src, sink)
                    note += sfx === null ? '' : `, sndlist of ${sfx} sound effects`
                }
                break
            }
            case 'convert_gam': {
                const r = await convertGam(src, sink)
                note = `${r.maps} map variable files`
                break
            }
            case 'convert_endgame':
                // dh1_skips: Fallout 1 has no endgame.txt / enddeath.txt (fallout1-ce endgame.cc)
                if (fo1) {
                    note = 'skipped for DH1'
                } else {
                    await convertEndgame(src, sink)
                }
                break
            case 'export_maps': {
                const r = await exportMaps(src, sink, { only: opts.maps, progress })
                note = `${r.converted.length} maps${r.failed.length ? `, failed: ${r.failed.join(' ')}` : ''}`
                break
            }
            case 'export_audio': {
                const r = await convertAudio(src, sink, { progress })
                note = `${r.files} sounds`
                break
            }
            case 'export_speech': {
                const paths = src.list(/^sound\/speech\/[^/]+\/[^/]+\.acm$/)
                for (let i = 0; i < paths.length; i++) {
                    progress(i, paths.length, paths[i])
                    await sink.write(`data/${paths[i]}`, await src.read(paths[i]))
                }
                note = `${paths.length} lines`
                break
            }
            case 'export_movies': {
                const paths = src.list(/^art\/cuts\/[^/]+\.mve$/)
                for (let i = 0; i < paths.length; i++) {
                    progress(i, paths.length, paths[i])
                    const bytes = await src.read(paths[i])
                    const json = paths[i].replace(/\.mve$/, '.json')
                    await sink.write(json, JSON.stringify({ ...mveInfo(bytes), mve: true }))
                    await sink.write(`data/${paths[i]}`, bytes)
                }
                note = `${paths.length} movies`
                break
            }
            default:
                throw new Error(`unknown stage ${name}`)
        }
        const report = { name, ms: Math.round(performance.now() - t0), files: sink.files, bytes: sink.bytes, note }
        reports.push(report)
        log(
            `${name}: ${(report.ms / 1000).toFixed(1)} s, ${report.files} files, ${(report.bytes / 1e6).toFixed(1)} MB${note ? ` (${note})` : ''}`,
        )
    }
    return reports
}
