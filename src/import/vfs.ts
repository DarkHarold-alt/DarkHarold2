// Browser import (wiki/browser_import_plan.md): the files the converters read and write.
//
// SourceFS is the merged view of the player's own game files, as tools/setup.py
// extract_dats lays them out in data/: master.dat, then critter.dat, then patch000.dat …
// on top (a later archive wins, CE game.cc gameInit / db.cc), plus loose files the player
// dropped (data/sound/music/*.acm). Paths are lower case with forward slashes, relative to
// data/ ("art/critters/hmjmpsaa.frm", "scripts/obj_dude.int").
//
// Sink takes the converter output under its project path ("art/critters/hmjmpsaa.png",
// "proto/pro.json", "data/scripts/obj_dude.int"): OPFS in the browser (opfs.ts), a folder
// or a memory map in the Node checks.
//
// Nothing here imports game or DOM code: the converters run in a worker, the page and Node.

/** A byte source a DAT reader can slice: a browser File / Blob, Node's fs.openAsBlob. */
export interface BlobLike {
    readonly size: number
    slice(start?: number, end?: number): { arrayBuffer(): Promise<ArrayBuffer> }
}

/** Files a stage reads ahead: a loose file costs the browser milliseconds, waiting included. */
export const READ_AHEAD = 16

const BLOCK = 1 << 20
const BLOCKS_KEPT = 16

/** A blob read in blocks of 1 MiB, the last 16 kept: an archive's small files lie side by side, and
 *  every read of a File costs the browser milliseconds however short it is. */
export class BlockBlob implements BlobLike {
    readonly size: number
    private blocks = new Map<number, Promise<ArrayBuffer>>()

    constructor(private inner: BlobLike) {
        this.size = inner.size
    }

    slice(start = 0, end = this.size): { arrayBuffer(): Promise<ArrayBuffer> } {
        const n = Math.floor(start / BLOCK)
        if (end <= start || end > this.size || Math.floor((end - 1) / BLOCK) !== n) {
            return this.inner.slice(start, end) // across blocks, or longer than one
        }
        return { arrayBuffer: async () => (await this.block(n)).slice(start - n * BLOCK, end - n * BLOCK) }
    }

    private block(n: number): Promise<ArrayBuffer> {
        const data =
            this.blocks.get(n) ?? this.inner.slice(n * BLOCK, Math.min(this.size, (n + 1) * BLOCK)).arrayBuffer()
        this.blocks.delete(n) // the last one used goes last
        this.blocks.set(n, data)
        if (this.blocks.size > BLOCKS_KEPT) {
            this.blocks.delete(this.blocks.keys().next().value!)
        }
        return data
    }
}

export type Reader = () => Promise<Uint8Array>

export function normalizePath(path: string): string {
    return path
        .replace(/\\/g, '/')
        .replace(/^\.?\//, '')
        .toLowerCase()
}

export class SourceFS {
    private files = new Map<string, Reader>()
    private sizes = new Map<string, number>()
    private protos = new Map<string, Promise<Uint8Array>>()

    /** Adds or replaces a file (a later layer wins). `size`: its unpacked size, when known
     *  without reading it (a DAT entry's directory record, a loose file's blob). */
    set(path: string, read: Reader, size?: number): void {
        const key = normalizePath(path)
        this.protos.delete(key)
        this.files.set(key, read)
        if (size === undefined) {
            this.sizes.delete(key)
        } else {
            this.sizes.set(key, size)
        }
    }

    /** Removes a file (setup.py's rmtree / rename of an extracted folder). */
    delete(path: string): void {
        const key = normalizePath(path)
        this.protos.delete(key)
        this.files.delete(key)
        this.sizes.delete(key)
    }

    /** Moves every file under `from` (a folder, "text/game/") to `to` ("text/english/game/"),
     *  replacing what `to` held: setup.py's rmtree + os.rename of an extracted folder. */
    moveFolder(from: string, to: string): number {
        from = normalizePath(from)
        to = normalizePath(to)
        const moving = Array.from(this.files.keys()).filter((p) => p.startsWith(from))
        if (moving.length === 0) {
            return 0
        }
        for (const p of Array.from(this.files.keys()).filter((q) => q.startsWith(to))) {
            this.delete(p)
        }
        for (const p of moving) {
            const read = this.files.get(p)!
            const size = this.sizes.get(p)
            this.delete(p)
            this.set(to + p.slice(from.length), read, size)
        }
        return moving.length
    }

    /** The file's size in bytes (os.path.getsize of the extracted file): from set(), else read. */
    async sizeOf(path: string): Promise<number> {
        const known = this.sizes.get(normalizePath(path))
        return known ?? (await this.read(path)).length
    }

    has(path: string): boolean {
        return this.files.has(normalizePath(path))
    }

    async read(path: string): Promise<Uint8Array> {
        const r = this.files.get(normalizePath(path))
        if (!r) {
            throw new Error(`not in the game files: ${path}`)
        }
        return this.open(path, r)
    }

    /** The protos stay in memory (2 MB): export_pros reads them all, export_maps again. */
    private open(path: string, read: Reader): Promise<Uint8Array> {
        const key = normalizePath(path)
        if (!key.endsWith('.pro')) {
            return read()
        }
        let bytes = this.protos.get(key)
        if (!bytes) {
            bytes = read()
            this.protos.set(key, bytes)
        }
        return bytes
    }

    /** read(), or null when the file is missing. */
    async tryRead(path: string): Promise<Uint8Array | null> {
        const r = this.files.get(normalizePath(path))
        return r ? this.open(path, r) : null
    }

    /** latin-1 text (the game's .msg, .txt, .lst, .gam files). */
    async readText(path: string): Promise<string> {
        return latin1(await this.read(path))
    }

    /** Every path matching `pattern`, sorted. */
    list(pattern: RegExp): string[] {
        return Array.from(this.files.keys())
            .filter((p) => pattern.test(p))
            .sort()
    }

    get size(): number {
        return this.files.size
    }
}

export interface Sink {
    write(path: string, data: Uint8Array | string): Promise<void>
}

/** A Sink that keeps everything in memory (tests, the Node check). */
export class MemorySink implements Sink {
    readonly files = new Map<string, Uint8Array | string>()
    async write(path: string, data: Uint8Array | string): Promise<void> {
        this.files.set(path, data)
    }
}

export function latin1(bytes: Uint8Array): string {
    let s = ''
    for (let i = 0; i < bytes.length; i += 8192) {
        s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)))
    }
    return s
}

/** Python's json.dump(..., separators default) spacing is not needed: the engine parses JSON. */
export function json(value: unknown): string {
    return JSON.stringify(value)
}
