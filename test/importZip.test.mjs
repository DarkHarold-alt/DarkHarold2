// Import page (src/import/zip.ts, a DH2 addition): .zip files as PKWARE's APPNOTE lays them out,
// built here by hand (node:zlib for the deflate).
import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { unzip, zipEntries } from '../js/import/zip.js'

/** files: [path, text, { stored, encrypted, method }] */
function makeZip(files, { zip64 = false, comment = '' } = {}) {
    const parts = []
    const dir = []
    let at = 0
    for (const [path, text, o = {}] of files) {
        const name = Buffer.from(path)
        const raw = Buffer.from(text)
        const data = o.stored ? raw : deflateRawSync(raw)
        const method = o.method ?? (o.stored ? 0 : 8)
        const local = Buffer.alloc(30)
        local.writeUInt32LE(0x04034b50, 0)
        local.writeUInt16LE(name.length, 26)
        local.writeUInt16LE(3, 28) // an extra field only the local header has
        const extra = Buffer.alloc(zip64 ? 28 : 0)
        const head = Buffer.alloc(46)
        head.writeUInt32LE(0x02014b50, 0)
        head.writeUInt16LE(o.encrypted ? 1 : 0, 8)
        head.writeUInt16LE(method, 10)
        head.writeUInt32LE(zip64 ? 0xffffffff : data.length, 20)
        head.writeUInt32LE(zip64 ? 0xffffffff : raw.length, 24)
        head.writeUInt16LE(name.length, 28)
        head.writeUInt16LE(extra.length, 30)
        head.writeUInt32LE(zip64 ? 0xffffffff : at, 42)
        if (zip64) {
            extra.writeUInt16LE(1, 0)
            extra.writeUInt16LE(24, 2)
            extra.writeBigUInt64LE(BigInt(raw.length), 4)
            extra.writeBigUInt64LE(BigInt(data.length), 12)
            extra.writeBigUInt64LE(BigInt(at), 20)
        }
        dir.push(head, name, extra)
        parts.push(local, name, Buffer.alloc(3), data)
        at += 33 + name.length + data.length
    }
    const d = Buffer.concat(dir)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt32LE(zip64 ? 0xffffffff : d.length, 12)
    end.writeUInt32LE(zip64 ? 0xffffffff : at, 16)
    end.writeUInt16LE(comment.length, 20)
    const e64 = Buffer.alloc(zip64 ? 76 : 0)
    if (zip64) {
        e64.writeUInt32LE(0x06064b50, 0)
        e64.writeBigUInt64LE(BigInt(d.length), 40)
        e64.writeBigUInt64LE(BigInt(at), 48)
        e64.writeUInt32LE(0x07064b50, 56)
        e64.writeBigUInt64LE(BigInt(at + d.length), 64)
    }
    return new Blob([...parts, d, e64, end, Buffer.from(comment)])
}

const FILES = [
    ['game/', '', { stored: true }],
    ['game/Falldemo.dat', 'x'.repeat(5000)],
    ['game\\DATA\\a.txt', 'stored', { stored: true }],
    ['empty', '', { stored: true }],
]

for (const [what, options] of [
    ['a plain .zip', {}],
    ['with a comment at its end', { comment: 'from the archive' }],
    ['ZIP64 (over 4 GB, or 65535 files)', { zip64: true }],
]) {
    test(`${what}: its files, folders left out`, async () => {
        const zip = makeZip(FILES, options)
        const entries = await zipEntries(zip)
        assert.deepEqual(
            entries.map((e) => [e.path, e.size]),
            [
                ['game/Falldemo.dat', 5000],
                ['game/DATA/a.txt', 6],
                ['empty', 0],
            ],
        )
        const files = await Promise.all(entries.map((e) => unzip(zip, e)))
        assert.deepEqual(
            files.map((f) => f.name),
            ['Falldemo.dat', 'a.txt', 'empty'],
        )
        assert.equal(await files[0].text(), 'x'.repeat(5000))
        assert.equal(await files[1].text(), 'stored')
    })
}

test('what cannot be read says so', async () => {
    await assert.rejects(zipEntries(new Blob(['no zip at all, only some text'])), /not a \.zip file/)
    const zip = makeZip([
        ['a', 'secret', { encrypted: true }],
        ['b', 'old', { method: 6 }],
    ])
    const [a, b] = await zipEntries(zip)
    await assert.rejects(unzip(zip, a), /password/)
    await assert.rejects(unzip(zip, b), /unzip it yourself/)
    const cut = makeZip([['c', 'y'.repeat(300)]])
    const [c] = await zipEntries(cut)
    await assert.rejects(unzip(cut, { ...c, packed: c.packed - 3 }), /could not be unpacked/)
    await assert.rejects(unzip(cut, { ...c, size: 299 }), /damaged/)
})
