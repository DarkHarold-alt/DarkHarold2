// The browser import's small files in memory before the game starts (wiki/browser_import_plan.md §3).
//
// The engine reads many files synchronously (fileCache.ts), and a synchronous request does not reach
// the import's service worker: under an import such a file is a 404. So the scripts, texts, tables
// and premade characters are read here from the import's folder itself, all of them, whatever a
// script asks for later. A file these folders do not have is known to be missing, without a request.

import { keepFolder } from './fileCache.js'
import { game } from './gameProfile.js'
import { importRoot, readManifest, readPacked } from './import/opfs.js'
import { dbg } from './logger.js'

const FOLDERS = ['data/scripts', 'data/text', 'data/data', 'data/premade', 'data/maps', 'lut/lst']

let fromImport = false

/** The game's files come from a browser import (known once preloadImport has started reading it). */
export function runsFromImport(): boolean {
    return fromImport
}

type Entries = { entries(): AsyncIterable<[string, FileSystemHandle]> }

async function readFolder(dir: FileSystemDirectoryHandle, path: string, into: Map<string, Uint8Array>): Promise<void> {
    const reads: Promise<void>[] = []
    for await (const [name, handle] of (dir as unknown as Entries).entries()) {
        const at = `${path}/${name}`
        reads.push(
            handle.kind === 'directory'
                ? readFolder(handle as FileSystemDirectoryHandle, at, into)
                : (handle as FileSystemFileHandle)
                      .getFile()
                      .then((file) => file.arrayBuffer())
                      .then((buffer) => void into.set(at, new Uint8Array(buffer))),
        )
    }
    await Promise.all(reads)
}

/** Reads the running game's import into the file cache; nothing to do without one. */
export async function preloadImport(): Promise<void> {
    if (!navigator.serviceWorker?.controller || !(await readManifest(game()))) {
        return // the pipeline's files: synchronous requests work
    }
    fromImport = true
    const started = performance.now()
    const root = await importRoot(game(), false)
    const packed = await readPacked(root!, (path) => FOLDERS.some((f) => path.startsWith(f + '/')))
    let count = 0
    await Promise.all(
        FOLDERS.map(async (path) => {
            const files = new Map<string, Uint8Array>()
            try {
                let dir = root!
                for (const name of path.split('/')) {
                    dir = await dir.getDirectoryHandle(name)
                }
                await readFolder(dir, path, files)
            } catch {
                files.clear() // no folder of its own: packed, or not in this import
            }
            for (const [name, bytes] of packed) {
                if (name.startsWith(path + '/')) {
                    files.set(name, bytes)
                }
            }
            if (files.size === 0) {
                return // not in this import (the demo has no premade/…): asked for as before
            }
            count += files.size
            keepFolder(path, files)
        }),
    )
    dbg('load', `browser import: ${count} files in memory in ${Math.round(performance.now() - started)} ms`)
}
