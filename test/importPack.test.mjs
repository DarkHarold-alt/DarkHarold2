// The browser import's pack of small files (src/import/opfs.ts pack.bin / pack.json) and the block-wise
// archive reads (vfs.ts BlockBlob): DH2 additions, no CE counterpart. A memory folder stands in for OPFS.
import test from 'node:test'
import assert from 'node:assert/strict'
import { OpfsSink, readPacked, PACK_FILE } from '../js/import/opfs.js'
import { BlockBlob } from '../js/import/vfs.js'

class MemoryDir {
    entries = new Map()
    async getDirectoryHandle(name, { create } = {}) {
        if (!this.entries.has(name)) {
            if (!create) throw new Error('NotFoundError')
            this.entries.set(name, new MemoryDir())
        }
        return this.entries.get(name)
    }
    async getFileHandle(name, { create } = {}) {
        if (!this.entries.has(name)) {
            if (!create) throw new Error('NotFoundError')
            this.entries.set(name, { bytes: new Uint8Array(0) })
        }
        const f = this.entries.get(name)
        return {
            getFile: async () => new Blob([f.bytes]),
            createSyncAccessHandle: async () => ({
                truncate: (n) => (f.bytes = f.bytes.slice(0, n)),
                write(data, { at }) {
                    const grown = new Uint8Array(Math.max(f.bytes.length, at + data.length))
                    grown.set(f.bytes)
                    grown.set(data, at)
                    f.bytes = grown
                    return data.length
                },
                flush() {},
                close() {},
            }),
        }
    }
}
const bytes = (...n) => new Uint8Array(n)

test('packed files come back whole, an empty one and one written again included', async () => {
    const root = new MemoryDir()
    const sink = new OpfsSink(root)
    await sink.pack('data/Scripts/A.int', bytes(1, 2, 3))
    await sink.pack('data/text/empty.msg', bytes())
    await sink.pack('data/data/b.txt', bytes(4, 5))
    await sink.pack('data/data/c.txt', bytes(6))
    await sink.write('data/data/b.txt', bytes(7)) // a later stage's own file wins
    await sink.finish()
    const packed = await readPacked(root, (p) => p.startsWith('data/'))
    assert.deepEqual([...packed].sort(), [
        ['data/data/c.txt', bytes(6)],
        ['data/scripts/a.int', bytes(1, 2, 3)],
        ['data/text/empty.msg', bytes()],
    ])
    assert.equal(sink.files, 6) // with pack.json
})

test('an import without a pack: nothing packed, no pack file', async () => {
    const root = new MemoryDir()
    const sink = new OpfsSink(root)
    await sink.write('art/a.png', bytes(1))
    await sink.finish()
    assert.equal(root.entries.has(PACK_FILE), false)
    assert.equal((await readPacked(root, () => true)).size, 0)
})

test('BlockBlob reads what the blob holds: in a block, across blocks, at the end', async () => {
    const data = new Uint8Array((1 << 20) * 2 + 1234).map((_, i) => (i * 31) >> 3)
    const inner = new Blob([data])
    const blob = new BlockBlob(inner)
    for (const [from, to] of [
        [0, 10],
        [(1 << 20) - 5, 1 << 20],
        [(1 << 20) - 5, (1 << 20) + 5],
        [1 << 20, (1 << 20) + 1],
        [data.length - 8, data.length],
        [data.length - 8, data.length + 100],
        [5, 5],
        [100, data.length],
    ]) {
        const got = new Uint8Array(await blob.slice(from, to).arrayBuffer())
        assert.deepEqual(got, data.slice(from, to), `${from}-${to}`)
    }
})
