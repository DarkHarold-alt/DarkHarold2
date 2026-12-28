// The browser import's pack of small files (src/import/opfs.ts pack.bin / pack.json) and the block-wise
// archive reads (vfs.ts BlockBlob): DH2 additions, no CE counterpart. A memory folder stands in for OPFS.
import test from 'node:test'
import assert from 'node:assert/strict'
import { OpfsSink, readPacked } from '../js/import/opfs.js'
import { inOrder } from '../js/import/convert.js'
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
    await sink.write('data/Scripts/A.int', bytes(1, 2, 3))
    await sink.write('data/text/empty.msg', bytes())
    await sink.write('data/data/b.txt', bytes(4, 5))
    await sink.write('data/data/c.txt', bytes(6))
    await sink.write('data/data/b.txt', bytes(7)) // a later stage's own file wins
    await sink.finish()
    const packed = await readPacked(root, (p) => p.startsWith('data/'))
    assert.deepEqual([...packed].sort(), [
        ['data/data/b.txt', bytes(7)],
        ['data/data/c.txt', bytes(6)],
        ['data/scripts/a.int', bytes(1, 2, 3)],
        ['data/text/empty.msg', bytes()],
    ])
    assert.equal(sink.files, 5)
})

test('files far apart in the pack are read apart, and only the wanted ones', async () => {
    const root = new MemoryDir()
    const sink = new OpfsSink(root)
    await sink.write('a/1', bytes(1))
    await sink.write('b/big', new Uint8Array(200000))
    await sink.write('a/2', 'x')
    await sink.finish()
    const packed = await readPacked(root, (p) => p.startsWith('a/'))
    assert.deepEqual([...packed].sort(), [
        ['a/1', bytes(1)],
        ['a/2', bytes(120)],
    ])
})

test('an import without a pack: nothing packed', async () => {
    assert.equal((await readPacked(new MemoryDir(), () => true)).size, 0)
})

test('inOrder: at most `ahead` at once, results in order, an error comes through', async () => {
    let running = 0
    let most = 0
    const got = []
    const work = async (n) => {
        most = Math.max(most, ++running)
        await new Promise((r) => setTimeout(r, 12 - n))
        running--
        return n * 2
    }
    await inOrder([1, 2, 3, 4, 5, 6, 7], 3, work, (r, item, i) => void got.push([r, item, i]))
    assert.deepEqual(
        got,
        [1, 2, 3, 4, 5, 6, 7].map((n, i) => [n * 2, n, i]),
    )
    assert.equal(most, 3)
    await assert.rejects(
        inOrder(
            [1, 2],
            2,
            async (n) => {
                if (n === 2) throw new Error('two')
            },
            () => {},
        ),
        /two/,
    )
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
