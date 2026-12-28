// Import page: the files of a .zip, so that a downloaded or zipped game need not be unzipped first.
// Reads the list at the archive's end (PKWARE APPNOTE 4.3: end record, ZIP64 included, and central
// directory) and unpacks single files. DH2 addition, no CE counterpart.

export interface ZipEntry {
    path: string
    size: number // unpacked
    packed: number
    method: number // 0 stored, 8 deflate: the two every program writes today
    encrypted: boolean
    offset: number // of its local header
}

const END = 0x06054b50
const END64 = 0x06064b50
const LOCATOR64 = 0x07064b50
const ENTRY = 0x02014b50
const LOCAL = 0x04034b50
const END_SIZE = 22
const LONGEST_COMMENT = 0xffff
const IN_ZIP64 = 0xffffffff

async function view(zip: Blob, start: number, end: number): Promise<DataView> {
    return new DataView(await zip.slice(start, end).arrayBuffer())
}

const big = (v: DataView, at: number) => Number(v.getBigUint64(at, true))

/** Where the central directory is, how long and with how many entries. */
async function directory(zip: Blob): Promise<{ start: number; size: number }> {
    const tailStart = Math.max(0, zip.size - END_SIZE - LONGEST_COMMENT)
    const tail = await view(zip, tailStart, zip.size)
    let at = tail.byteLength - END_SIZE
    while (at >= 0 && tail.getUint32(at, true) !== END) {
        at--
    }
    if (at < 0) {
        throw new Error('not a .zip file, or not complete')
    }
    const size = tail.getUint32(at + 12, true)
    const start = tail.getUint32(at + 16, true)
    const locator = at - 20
    if (locator >= 0 && tail.getUint32(locator, true) === LOCATOR64) {
        const end64At = big(tail, locator + 8)
        const end64 = await view(zip, end64At, end64At + 56)
        if (end64.byteLength === 56 && end64.getUint32(0, true) === END64) {
            return { size: big(end64, 40), start: big(end64, 48) }
        }
    }
    return { start, size }
}

/** The files in `zip` (folders left out), paths with "/". */
export async function zipEntries(zip: Blob): Promise<ZipEntry[]> {
    const { start, size } = await directory(zip)
    const dir = await view(zip, start, start + size)
    const entries: ZipEntry[] = []
    const text = new TextDecoder()
    for (let at = 0; at < size;) {
        if (at + 46 > dir.byteLength || dir.getUint32(at, true) !== ENTRY) {
            throw new Error('the .zip file is damaged')
        }
        const nameLength = dir.getUint16(at + 28, true)
        const extraLength = dir.getUint16(at + 30, true)
        const extra = at + 46 + nameLength
        const next = extra + extraLength + dir.getUint16(at + 32, true)
        if (next > dir.byteLength) {
            throw new Error('the .zip file is damaged')
        }
        const path = text.decode(new Uint8Array(dir.buffer, at + 46, nameLength)).replace(/\\/g, '/')
        const entry: ZipEntry = {
            path,
            size: dir.getUint32(at + 24, true),
            packed: dir.getUint32(at + 20, true),
            method: dir.getUint16(at + 10, true),
            encrypted: (dir.getUint16(at + 8, true) & 1) !== 0,
            offset: dir.getUint32(at + 42, true),
        }
        // the ZIP64 field holds, in this order, those of the three that did not fit
        for (let e = extra; e + 4 <= extra + extraLength; e += 4 + dir.getUint16(e + 2, true)) {
            if (dir.getUint16(e, true) !== 1) {
                continue
            }
            let field = e + 4
            for (const key of ['size', 'packed', 'offset'] as const) {
                if (entry[key] === IN_ZIP64) {
                    entry[key] = big(dir, field)
                    field += 8
                }
            }
        }
        if (!path.endsWith('/')) {
            entries.push(entry)
        }
        at = next
    }
    return entries
}

/** One file of `zip`, unpacked. */
export async function unzip(zip: Blob, entry: ZipEntry): Promise<File> {
    const name = entry.path.slice(entry.path.lastIndexOf('/') + 1)
    if (entry.encrypted) {
        throw new Error(`${name} is locked with a password: unzip it yourself first`)
    }
    if (entry.method !== 0 && entry.method !== 8) {
        throw new Error(`${name} is packed in a way this page cannot read: unzip it yourself first`)
    }
    const local = await view(zip, entry.offset, entry.offset + 30)
    if (local.byteLength < 30 || local.getUint32(0, true) !== LOCAL) {
        throw new Error('the .zip file is damaged')
    }
    const start = entry.offset + 30 + local.getUint16(26, true) + local.getUint16(28, true)
    const packed = zip.slice(start, start + entry.packed)
    const data = entry.method === 0 ? packed : await inflate(packed, name)
    if (data.size !== entry.size) {
        throw new Error(`the .zip file is damaged (${name})`)
    }
    return new File([data], name)
}

function inflate(packed: Blob, name: string): Promise<Blob> {
    const stream = packed.stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return new Response(stream).blob().catch((e) => {
        throw new Error(`${name} could not be unpacked: ${e}`)
    })
}
