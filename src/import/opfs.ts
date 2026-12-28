// Browser import: the converted files in the Origin Private File System (OPFS).
//
// Everything lives under one folder, IMPORT_ROOT/<path> (the project path the engine asks
// for: "art/critters/hmjmpsaa.png", "data/scripts/obj_dude.int"), plus IMPORT_ROOT/
// import.json (what was imported, when, from which files). The service worker
// (swServe.ts) answers the engine's requests from here; nothing leaves the browser.
//
// Each game has its own import (tools/setup.py --game): Fallout 2 in IMPORT_ROOT itself, Fallout 1
// and the 1997 demo under IMPORT_ROOT/games/dh1/ and games/dh1demo/ (gameProfile.ts GAME_ROOTS), each
// with its own import.json. So the project paths the engine asks for in DH1 ("games/dh1/art/…")
// are the OPFS paths, and the imports of the three games live side by side.
//
// The converted files lie together in one file, pack.bin, with pack.json giving each one's place: the
// browser takes 10-30 ms to make a file, however small, and an import is 20 000 of them. The readers
// (swServe.ts, importCache.ts) look there first; an import made before 2026-12-28 has no pack, or one
// with only some of its files, and the others are files of their own.
//
// The worker writes with createSyncAccessHandle (dedicated workers only; Chrome 102,
// Firefox 111, Safari 15.2).

import { GAME_ROOTS, GameId } from '../gameProfile.js'
import { Sink } from './vfs.js'

export const IMPORT_ROOT = 'dh2import'
export const IMPORT_MANIFEST = 'import.json'
export const PACK_FILE = 'pack.bin'
export const PACK_INDEX = 'pack.json'

/** pack.json: a packed file's path → its offset and size in pack.bin. */
export type PackIndex = Record<string, [number, number]>

export interface ImportManifest {
    game: GameId // 'dh2' (Fallout 2), 'dh1' (Fallout 1), 'dh1demo' (the 1997 demo)
    date: string // ISO time of the import: the service worker's Last-Modified
    sources: { name: string; size: number }[]
    stages: { name: string; ms: number; files: number; bytes: number }[]
    files: number
    bytes: number
}

/** The minimal slice of the OPFS API the importer uses (lib.dom of TS 6 has it; kept
 *  local so the worker and the service worker share one shape). */
interface SyncHandle {
    write(buffer: Uint8Array, options?: { at?: number }): number
    truncate(size: number): void
    flush(): void
    close(): void
}

type Dir = FileSystemDirectoryHandle

/** The OPFS folders of a game's import below IMPORT_ROOT: [] for DH2, ['games', 'dh1'] for DH1. */
export function gameDirs(game: GameId): string[] {
    return GAME_ROOTS[game].split('/').filter(Boolean)
}

/** The folder of a game's import (DH2: IMPORT_ROOT itself), or null when it is not there. */
export async function importRoot(game: GameId = 'dh2', create = true): Promise<Dir | null> {
    try {
        let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(IMPORT_ROOT, { create })
        for (const name of gameDirs(game)) {
            dir = await dir.getDirectoryHandle(name, { create })
        }
        return dir
    } catch {
        return null
    }
}

/** Deletes one game's import (DH2's leaves games/ with the others). */
export async function clearImport(game: GameId = 'dh2'): Promise<void> {
    const dirs = gameDirs(game)
    try {
        if (dirs.length) {
            const parent = await importRoot('dh2', false)
            let d = parent!
            for (const name of dirs.slice(0, -1)) {
                d = await d.getDirectoryHandle(name)
            }
            await d.removeEntry(dirs[dirs.length - 1], { recursive: true })
            return
        }
        const root = await importRoot('dh2', false)
        if (!root) {
            return
        }
        const names: string[] = []
        for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) {
            if (name !== 'games') {
                names.push(name)
            }
        }
        for (const name of names) {
            await root.removeEntry(name, { recursive: true })
        }
    } catch {
        // nothing imported
    }
}

export async function readManifest(game: GameId = 'dh2'): Promise<ImportManifest | null> {
    const dir = await importRoot(game, false)
    if (!dir) {
        return null
    }
    try {
        const file = await (await dir.getFileHandle(IMPORT_MANIFEST)).getFile()
        return JSON.parse(await file.text()) as ImportManifest
    } catch {
        return null
    }
}

/** Reads closer together than this come from the pack in one piece. */
const GAP = 1 << 16

/** The packed files of an import (opfs.ts pack.bin) for which `wanted` holds; none without a pack. */
export async function readPacked(dir: Dir, wanted: (path: string) => boolean): Promise<Map<string, Uint8Array>> {
    const out = new Map<string, Uint8Array>()
    let index: PackIndex
    let pack: File
    try {
        index = JSON.parse(await (await (await dir.getFileHandle(PACK_INDEX)).getFile()).text()) as PackIndex
        pack = await (await dir.getFileHandle(PACK_FILE)).getFile()
    } catch {
        return out // an import without a pack
    }
    const files = Object.entries(index)
        .filter(([path]) => wanted(path))
        .map(([path, [offset, size]]) => ({ path, start: offset, end: offset + size }))
        .sort((a, b) => a.start - b.start)
    const pieces: { start: number; end: number; files: typeof files }[] = []
    for (const f of files) {
        const last = pieces[pieces.length - 1]
        if (last && f.start - last.end <= GAP) {
            last.end = Math.max(last.end, f.end)
            last.files.push(f)
        } else {
            pieces.push({ start: f.start, end: f.end, files: [f] })
        }
    }
    await Promise.all(
        pieces.map(async (piece) => {
            const bytes = await pack.slice(piece.start, piece.end).arrayBuffer()
            for (const f of piece.files) {
                out.set(f.path, new Uint8Array(bytes.slice(f.start - piece.start, f.end - piece.start)))
            }
        }),
    )
    return out
}

const encoder = new TextEncoder()

async function openSync(dir: Dir, name: string): Promise<SyncHandle> {
    const handle = await dir.getFileHandle(name, { create: true })
    const access = await (
        handle as unknown as { createSyncAccessHandle(): Promise<SyncHandle> }
    ).createSyncAccessHandle()
    access.truncate(0)
    return access
}

/** One file of its own in `dir` (the manifest, the pack's index). */
export async function writeFile(dir: Dir, name: string, text: string): Promise<void> {
    const access = await openSync(dir, name)
    try {
        writeAll(access, encoder.encode(text), 0, name)
        access.flush()
    } finally {
        access.close()
    }
}

function writeAll(access: SyncHandle, data: Uint8Array, at: number, name: string): void {
    if (access.write(data, { at }) !== data.length) {
        throw new Error(`the browser's storage is full (${name})`)
    }
}

/** A Sink into an import's pack (dedicated workers only); counts what it writes. */
export class OpfsSink implements Sink {
    files = 0
    bytes = 0
    private pack: Promise<SyncHandle> | null = null
    private index = new Map<string, [number, number]>()
    private end = 0

    constructor(private root: Dir) {}

    async write(path: string, data: Uint8Array | string): Promise<void> {
        const bytes = typeof data === 'string' ? encoder.encode(data) : data
        this.pack ??= openSync(this.root, PACK_FILE)
        const pack = await this.pack
        writeAll(pack, bytes, this.end, path)
        // the engine asks for "art/imageMap.json" and the game for "ART/INTRFACE/…": every name is
        // kept lower case, swServe.ts looks up lower case; one written twice is the later one
        this.index.set(path.toLowerCase(), [this.end, bytes.length])
        this.end += bytes.length
        this.files++
        this.bytes += bytes.length
    }

    /** Closes the pack and writes its index: before the manifest that makes the import valid. */
    async finish(): Promise<void> {
        const pack = await this.pack
        pack?.flush()
        pack?.close()
        this.pack = null
        await writeFile(this.root, PACK_INDEX, JSON.stringify(Object.fromEntries(this.index)))
    }
}
