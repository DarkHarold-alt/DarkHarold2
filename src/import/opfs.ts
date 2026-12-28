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
// The files copied as they are (scripts, texts, tables: thousands of a few KB) lie together in one
// file, pack.bin, with pack.json giving each one's place: the browser takes 10-30 ms to make a file,
// however small. The readers (swServe.ts, importCache.ts) look there first; an import made before
// 2026-12-28 has no pack, and its files are all their own.
//
// The worker writes with createSyncAccessHandle (dedicated workers only; Chrome 102,
// Firefox 111, Safari 15.2) — the fast path for tens of thousands of files.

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

/** The packed files of an import (opfs.ts pack.bin) for which `wanted` holds; none without a pack. */
export async function readPacked(dir: Dir, wanted: (path: string) => boolean): Promise<Map<string, Uint8Array>> {
    const out = new Map<string, Uint8Array>()
    try {
        const index = JSON.parse(await (await (await dir.getFileHandle(PACK_INDEX)).getFile()).text()) as PackIndex
        const pack = await (await (await dir.getFileHandle(PACK_FILE)).getFile()).arrayBuffer()
        for (const [path, [offset, size]] of Object.entries(index)) {
            if (wanted(path)) {
                out.set(path, new Uint8Array(pack.slice(offset, offset + size)))
            }
        }
    } catch {
        // an import without a pack
    }
    return out
}

const encoder = new TextEncoder()

/** A Sink into OPFS; counts what it writes. */
export class OpfsSink implements Sink {
    files = 0
    bytes = 0
    private dirs = new Map<string, Promise<Dir>>()
    private index = new Map<string, [number, number]>()
    private packHandle: SyncHandle | null = null
    private packSize = 0

    constructor(private root: Dir) {}

    private dir(path: string): Promise<Dir> {
        let d = this.dirs.get(path)
        if (!d) {
            const slash = path.lastIndexOf('/')
            d =
                slash < 0
                    ? this.root.getDirectoryHandle(path, { create: true })
                    : this.dir(path.slice(0, slash)).then((parent) =>
                          parent.getDirectoryHandle(path.slice(slash + 1), { create: true }),
                      )
            this.dirs.set(path, d)
        }
        return d
    }

    async pack(path: string, data: Uint8Array): Promise<void> {
        if (!this.packHandle) {
            const handle = await this.root.getFileHandle(PACK_FILE, { create: true })
            const open = (handle as unknown as { createSyncAccessHandle?: () => Promise<SyncHandle> })
                .createSyncAccessHandle
            if (!open) {
                return this.write(path, data)
            }
            this.packHandle = await open.call(handle)
            this.packHandle.truncate(0)
        }
        const written = this.packHandle.write(data, { at: this.packSize })
        if (written !== data.length) {
            throw new Error(`the browser's storage is full (${path})`)
        }
        this.index.set(path.toLowerCase(), [this.packSize, data.length])
        this.packSize += data.length
        this.files++
        this.bytes += data.length
    }

    /** Closes the pack and writes its index: before the manifest that makes the import valid. */
    async finish(): Promise<void> {
        if (!this.packHandle) {
            return
        }
        this.packHandle.flush()
        this.packHandle.close()
        this.packHandle = null
        await this.write(PACK_INDEX, JSON.stringify(Object.fromEntries(this.index)))
    }

    async write(path: string, data: Uint8Array | string): Promise<void> {
        // OPFS names are case-sensitive; the engine asks for "art/imageMap.json" and the game
        // for "ART/INTRFACE/…": every name is stored lower case, swServe.ts looks up lower case
        path = path.toLowerCase()
        this.index.delete(path) // written again: no longer the packed one
        const bytes = typeof data === 'string' ? encoder.encode(data) : data
        const slash = path.lastIndexOf('/')
        const dir = slash < 0 ? this.root : await this.dir(path.slice(0, slash))
        const handle = await dir.getFileHandle(path.slice(slash + 1), { create: true })
        const create = (handle as unknown as { createSyncAccessHandle?: () => Promise<SyncHandle> })
            .createSyncAccessHandle
        if (create) {
            const access = await create.call(handle)
            try {
                access.truncate(0)
                access.write(bytes, { at: 0 })
                access.flush()
            } finally {
                access.close()
            }
        } else {
            // the page (no sync handles outside a worker)
            const w = await handle.createWritable()
            await w.write(bytes as BlobPart)
            await w.close()
        }
        this.files++
        this.bytes += bytes.length
    }
}
