// The browser import for the three games (src/import/detect.ts, importer.ts; wiki/browser_import_plan.md).
// Expected values come from the Python pipeline the import follows: tools/setup.py setup_check (the game
// from master.dat's format / Falldemo.dat), extract_dats (the archives and their order per game, the
// demo's text/<sub> → text/english/<sub>), dh1_skips + stitch_worldmap (the stages), sfx_list_dh1;
// tools/proto.py readPRO with FO1 / DEMO; tools/convertAudio.py convertRawDir (the demo's .snd); and
// fallout1-ce critter.cc critter_read_data (no damageType in Fallout 1's critter protos). The bytes are
// synthetic: no game file is read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyPath, detectGame, playUrl, selectSources } from '../js/import/detect.js'
import {
    archiveOrder,
    demoTextLayout,
    mountSources,
    REQUIRED_STAGES,
    requiredStages,
    runImport,
} from '../js/import/importer.js'
import { readPRO } from '../js/import/protos.js'
import { rawWav, DEMO_RATE } from '../js/import/audio.js'
import { sfxListDh1 } from '../js/import/lst.js'
import { MemorySink, SourceFS } from '../js/import/vfs.js'

/** A DAT2's last 4 bytes are its size (dat2.py readDAT, CE dbOpen); a DAT1 starts with a big-endian
 *  directory count (dat1.py isDAT1, fallout1-ce db.cc). */
function dat2Blob() {
    const b = new Uint8Array(64)
    new DataView(b.buffer).setInt32(60, 64, true)
    return new Blob([b])
}
function dat1Blob() {
    const b = new Uint8Array(64)
    new DataView(b.buffer).setUint32(0, 3, false)
    return new Blob([b])
}

test('setup_check: the game from the archives', async () => {
    assert.equal(
        await detectGame([
            { name: 'master.dat', blob: dat2Blob() },
            { name: 'critter.dat', blob: dat2Blob() },
        ]),
        'dh2',
    )
    assert.equal(
        await detectGame([
            { name: 'MASTER.DAT', blob: dat1Blob() },
            { name: 'CRITTER.DAT', blob: dat1Blob() },
        ]),
        'dh1',
    )
    // Fallout 1 needs critter.dat as setup.py does ("does not contain master.dat or critter.dat")
    assert.equal(await detectGame([{ name: 'MASTER.DAT', blob: dat1Blob() }]), null)
    assert.equal(await detectGame([{ name: 'FALLDEMO.DAT', blob: dat1Blob() }]), 'dh1demo')
    assert.equal(await detectGame([{ name: 'Falldemo.dat', blob: dat1Blob() }]), 'dh1demo')
    assert.equal(await detectGame([{ name: 'patch000.dat', blob: dat2Blob() }]), null)
    assert.equal(await detectGame([]), null)
})

test('extract_dats: the archives each game reads, in order (a later one wins)', () => {
    const f2 = ['patch000.dat', 'critter.dat', 'master.dat', 'other.dat']
    assert.deepEqual(archiveOrder('dh2', f2), ['master.dat', 'critter.dat', 'patch000.dat'])
    // DH1: critter.dat, then master.dat; no patch archives
    assert.deepEqual(archiveOrder('dh1', ['MASTER.DAT', 'CRITTER.DAT', 'patch000.dat']), ['critter.dat', 'master.dat'])
    assert.deepEqual(archiveOrder('dh1demo', ['Falldemo.dat', 'master.dat']), ['falldemo.dat'])
})

test('selectSources: Fallout 1 reads its archives and the music, nothing else of the loose files', () => {
    const archives = [{ name: 'MASTER.DAT' }, { name: 'CRITTER.DAT' }]
    const loose = [
        { name: 'sound/music/01hub.acm' },
        { name: 'art/critters/hapowraa.frm' },
        { name: 'ddraw.ini' },
        { name: 'sound/music/readme.txt' },
    ]
    const dh1 = selectSources('dh1', archives, loose)
    assert.deepEqual(
        dh1.archives.map((a) => a.name),
        ['CRITTER.DAT', 'MASTER.DAT'],
    )
    assert.deepEqual(
        dh1.loose.map((l) => l.name),
        ['sound/music/01hub.acm'],
    )
    // Fallout 2 keeps every loose file (the install's data/ over the archives, as before)
    assert.equal(selectSources('dh2', [{ name: 'master.dat' }], loose).loose.length, 4)
})

test('classifyPath: archives, music, data files', () => {
    assert.deepEqual(classifyPath('Fallout/MASTER.DAT'), { kind: 'archive', base: 'master.dat' })
    assert.deepEqual(classifyPath('demo/FALLDEMO.DAT'), { kind: 'archive', base: 'falldemo.dat' })
    assert.equal(classifyPath('Fallout 2/f2_res.dat'), null)
    assert.deepEqual(classifyPath('Fallout/DATA/SOUND/MUSIC/01HUB.ACM'), {
        kind: 'loose',
        name: 'sound/music/01hub.acm',
    })
    assert.deepEqual(classifyPath('Fallout 2/sound/music/07desert.acm'), {
        kind: 'loose',
        name: 'sound/music/07desert.acm',
    })
    assert.deepEqual(classifyPath('Fallout 2/ddraw.ini'), { kind: 'loose', name: 'ddraw.ini' })
    assert.equal(classifyPath('Fallout/DATA/SAVEGAME/SLOT01/SAVE.DAT'), null)
})

test('dh1_skips and stitch_worldmap: the stages per game', () => {
    assert.deepEqual(requiredStages('dh2'), REQUIRED_STAGES)
    const dh1 = requiredStages('dh1')
    assert.ok(!dh1.includes('make_cutouts') && !dh1.includes('convert_endgame'))
    assert.ok(dh1.includes('stitch_worldmap')) // worldmap_dh1
    const demo = requiredStages('dh1demo')
    assert.ok(!demo.includes('stitch_worldmap') && !demo.includes('make_cutouts') && !demo.includes('convert_endgame'))
    assert.ok(demo.includes('export_maps') && demo.includes('export_pros'))
})

test('the demo: text/game and text/dialog move to text/english/', async () => {
    const fs = new SourceFS()
    const bytes = (s) => async () => new TextEncoder().encode(s)
    fs.set('text/game/proto.msg', bytes('new'), 3)
    fs.set('text/dialog/lex.msg', bytes('lex'), 3)
    fs.set('text/english/game/proto.msg', bytes('old'), 3)
    fs.set('text/english/game/only_old.msg', bytes('gone'), 4)
    assert.equal(demoTextLayout(fs), 2)
    assert.equal(fs.has('text/game/proto.msg'), false)
    assert.equal(new TextDecoder().decode(await fs.read('text/english/game/proto.msg')), 'new')
    assert.equal(fs.has('text/english/dialog/lex.msg'), true)
    // rmtree first: the old folder's other files go
    assert.equal(fs.has('text/english/game/only_old.msg'), false)
    assert.equal(await fs.sizeOf('text/english/dialog/lex.msg'), 3)
})

test('sfx_list_dh1: the sound list from sound/sfx, sizes from the archive', async () => {
    const fs = new SourceFS()
    fs.set('sound/sfx/wae1xxx1.acm', async () => new Uint8Array(10), 1234)
    fs.set('sound/sfx/iisxxxx1.acm', async () => new Uint8Array(5))
    const out = new MemorySink()
    assert.equal(await sfxListDh1(fs, out), 2)
    assert.deepEqual(JSON.parse(out.files.get('lut/lst/sound_sfx_sndlist.json')), {
        IISXXXX1: { file: 'IISXXXX1.ACM', filesize: 5, samples: 0 },
        WAE1XXX1: { file: 'WAE1XXX1.ACM', filesize: 1234, samples: 0 },
    })
    // the demo: .snd files, still named .ACM
    const demo = new SourceFS()
    demo.set('sound/sfx/dogbark.snd', async () => new Uint8Array(7), 7)
    const out2 = new MemorySink()
    await sfxListDh1(demo, out2)
    assert.deepEqual(JSON.parse(out2.files.get('lut/lst/sound_sfx_sndlist.json')), {
        DOGBARK: { file: 'DOGBARK.ACM', filesize: 7, samples: 0 },
    })
    // an install with a sndlist.lst: convert_lsts converted it
    fs.set('sound/sfx/sndlist.lst', async () => new Uint8Array(0), 0)
    assert.equal(await sfxListDh1(fs, new MemorySink()), null)
})

/** A critter proto: pid/textID/fid, light, flags, then the critter data (proto.py readCritter). */
function critterPro(words) {
    const head = [0x01000001, 100, 0x01000002, 0, 0, 0]
    const all = [...head, ...words]
    const b = new Uint8Array(all.length * 4)
    const dv = new DataView(b.buffer)
    all.forEach((w, i) => dv.setInt32(i * 4, w, false))
    return b
}

test('proto.py FO1 / DEMO: the critter layouts', () => {
    // actionFlags..flags 6, base 33 + age + gender, bonus 33 + 2, 18 skills, bodyType = 95 words
    const body = Array.from({ length: 95 }, (_, i) => i)
    const f2 = readPRO(critterPro([...body, 50, 2, 6]))
    assert.equal(f2.extra.XPValue, 50)
    assert.equal(f2.extra.damageType, 6)
    // fallout1-ce critter_read_data: no damageType
    const f1 = readPRO(critterPro([...body, 50, 2]), { fo1: true })
    assert.equal(f1.extra.killType, 2)
    assert.equal(f1.extra.damageType, null)
    // the demo: ends after bodyType
    const demo = readPRO(critterPro(body), { fo1: true, demo: true })
    assert.equal(demo.extra.bodyType, 94)
    assert.equal(demo.extra.XPValue, 0)
    assert.equal(demo.extra.killType, -1)
    assert.equal(demo.extra.damageType, null)
})

test('proto.py DEMO: items have no sound byte, drugs are 9 words', () => {
    // item common: 4 bytes flags/attackMode, scriptID, subType 2 (drug), material, size, weight,
    // cost, invFRM; then the demo's 9 drug words
    const words = [0x01020304, -1, 2, 1, 1, 1, 25, 0x07000001, 35, 12, 4, 5, 6, 7, 0, 0, 0]
    const head = [0x00000001, 200, 0x00000003, 0, 0, 0]
    const all = [...head, ...words]
    const b = new Uint8Array(all.length * 4)
    all.forEach((w, i) => new DataView(b.buffer).setInt32(i * 4, w, false))
    const p = readPRO(b, { fo1: true, demo: true })
    assert.equal(p.extra.soundID, 0)
    assert.equal(p.extra.stat0, 35)
    assert.equal(p.extra.amount0, 12)
    assert.equal(p.extra.stat2, 6)
    assert.equal(p.extra.amount2, 7)
    assert.equal(p.extra.addictionEffect, -1)
    assert.deepEqual(p.extra.firstDelayed, { duration: 0, amount0: 0, amount1: 0, amount2: 0 })
})

test('convertRawDir: the demo .snd is unsigned 8-bit mono at 22050 Hz', () => {
    const wav = rawWav(new Uint8Array([0x80, 0xff, 0x00]), true)
    const dv = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
    assert.equal(dv.getUint16(22, true), 1) // channels
    assert.equal(dv.getUint32(24, true), DEMO_RATE)
    assert.equal(dv.getUint32(40, true), 6) // 3 samples, 16 bit
    assert.deepEqual([dv.getInt16(44, true), dv.getInt16(46, true), dv.getInt16(48, true)], [0, 127 * 256, -128 * 256])
    // .mus: 16-bit little-endian, an odd last byte dropped
    const mus = rawWav(new Uint8Array([0x01, 0x02, 0x03]), false)
    assert.equal(new DataView(mus.buffer, mus.byteOffset).getUint32(40, true), 2)
})

test('runImport for the demo skips the Fallout 2 stages and writes no world map', async () => {
    const fs = await mountSources([], [], 'dh1demo')
    const out = new MemorySink()
    const reports = await runImport(fs, out, {
        game: 'dh1demo',
        stages: ['stitch_worldmap', 'make_cutouts', 'convert_endgame'],
    })
    assert.deepEqual(
        reports.map((r) => [r.name, r.files]),
        [
            ['stitch_worldmap', 0],
            ['make_cutouts', 0],
            ['convert_endgame', 0],
        ],
    )
    assert.equal(out.files.size, 0)
})

test('the Play link opens the imported game', () => {
    assert.equal(playUrl('dh2'), 'play.html')
    assert.equal(playUrl('dh1'), 'play.html#game=dh1')
    assert.equal(playUrl('dh1demo'), 'play.html#game=dh1demo')
})

test('export_speech: every head and the narrator keep their .acm files under data/', async () => {
    const src = new SourceFS()
    for (const name of ['elder/eld1.acm', 'narrator/nar_1.acm', 'elder/eld1.txt']) {
        src.set(`sound/speech/${name}`, async () => new TextEncoder().encode(name), 4)
    }
    const sink = new MemorySink()
    await runImport(src, sink, { stages: ['export_speech'] })
    assert.deepEqual([...sink.files.keys()].sort(), [
        'data/sound/speech/elder/eld1.acm',
        'data/sound/speech/narrator/nar_1.acm',
    ])
})
