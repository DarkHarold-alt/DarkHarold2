// Browser import page (import.html): the player drops their own game files, a worker
// converts them into the browser's private storage (OPFS), and play.html then loads them
// through the service worker (sw.js → swServe.ts). Nothing is uploaded.
// wiki/browser_import_plan.md.
//
// The game comes from the files (detect.ts): Fallout 2, Fallout 1 (play.html#game=dh1) or the
// 1997 demo (#game=dh1demo); each game's import is kept apart (opfs.ts), so all three can be there.

import { classifyPath, detectGame, GAME_TITLES, playUrl, selectSources } from './detect.js'
import { IMPORT_GAMES, ImportGame } from './importer.js'
import { clearImport, readManifest, ImportManifest } from './opfs.js'
import type { StartMessage, WorkerMessage } from './worker.js'

interface Picked {
    archives: File[]
    loose: { name: string; file: File }[]
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const picked: Picked = { archives: [], loose: [] }

function log(line: string): void {
    const el = $('log')
    el.textContent += line + '\n'
    el.scrollTop = el.scrollHeight
}

/** The game of the picked files (detectGame), once showPicked ran. */
let pickedGame: ImportGame | null = null

function classify(path: string, file: File): void {
    const c = classifyPath(path)
    if (!c) {
        return
    }
    if (c.kind === 'archive') {
        if (!picked.archives.some((a) => a.name.toLowerCase() === c.base)) {
            picked.archives.push(file)
        }
        return
    }
    picked.loose = picked.loose.filter((l) => l.name !== c.name)
    picked.loose.push({ name: c.name, file })
}

async function walk(entry: FileSystemEntry, prefix: string): Promise<void> {
    if (entry.isFile) {
        const file = await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail))
        classify(prefix + entry.name, file)
        return
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail))
        if (batch.length === 0) {
            break
        }
        for (const e of batch) {
            await walk(e, prefix + entry.name + '/')
        }
    }
}

async function showPicked(): Promise<void> {
    pickedGame = await detectGame(picked.archives.map((f) => ({ name: f.name, blob: f })))
    const mb = (n: number) => (n / 1e6).toFixed(1) + ' MB'
    const lines: string[] = []
    if (pickedGame) {
        const used = selectSources(pickedGame, picked.archives, picked.loose)
        lines.push(`Game: ${GAME_TITLES[pickedGame]}`)
        lines.push(...used.archives.map((f) => `${f.name} (${mb(f.size)})`))
        if (used.loose.length) {
            lines.push(`${used.loose.length} loose files (${mb(used.loose.reduce((n, l) => n + l.file.size, 0))})`)
        }
        const unused = picked.archives.length - used.archives.length + picked.loose.length - used.loose.length
        if (unused) {
            lines.push(`(${unused} other files, not read for ${GAME_TITLES[pickedGame]})`)
        }
    } else if (picked.archives.length || picked.loose.length) {
        lines.push(
            `${picked.archives.map((f) => f.name).join(', ') || 'no .dat files'}: not a game install yet ` +
                '(Fallout 2 or Fallout 1: master.dat and critter.dat; the Fallout demo: Falldemo.dat)',
        )
    }
    $('picked').textContent = lines.length ? lines.join('\n') : 'nothing yet'
    $<HTMLButtonElement>('start').disabled = pickedGame === null
}

/** The imports in this browser, one line each with its Play link; `#play` opens the newest. */
async function showImports(): Promise<void> {
    const el = $('state')
    el.textContent = ''
    let newest: ImportManifest | null = null
    for (const game of IMPORT_GAMES) {
        const m = await readManifest(game)
        if (!m) {
            continue
        }
        if (!newest || m.date > newest.date) {
            newest = m
        }
        const line = document.createElement('div')
        line.textContent = `${GAME_TITLES[game]}: imported ${new Date(m.date).toLocaleString()}, ${m.files} files, ${(m.bytes / 1e6).toFixed(0)} MB from ${m.sources
            .filter((s) => /\.dat$/i.test(s.name))
            .map((s) => s.name)
            .join(', ')} `
        const play = document.createElement('a')
        play.href = playUrl(game)
        play.textContent = 'play'
        const del = document.createElement('button')
        del.textContent = 'delete'
        del.addEventListener('click', async () => {
            await clearImport(game)
            await notifyServiceWorker()
            log(`${GAME_TITLES[game]}: import deleted`)
            await showImports()
            await showStorage()
        })
        line.append(play, ' ', del)
        el.appendChild(line)
    }
    if (!el.childNodes.length) {
        el.textContent = 'No game imported in this browser.'
    }
    const play = $<HTMLAnchorElement>('play')
    play.hidden = !newest
    if (newest) {
        play.href = playUrl(newest.game ?? 'dh2')
        play.textContent = `Play ${GAME_TITLES[newest.game ?? 'dh2']}`
    }
}

async function showStorage(): Promise<void> {
    const est = await navigator.storage.estimate()
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false
    $('storage').textContent =
        `Browser storage: ${((est.usage ?? 0) / 1e6).toFixed(0)} MB used of ${((est.quota ?? 0) / 1e9).toFixed(1)} GB${persisted ? ' (persistent)' : ''}`
}

async function notifyServiceWorker(): Promise<void> {
    const reg = await navigator.serviceWorker.ready
    reg.active?.postMessage('reload')
}

function start(): void {
    const game = pickedGame
    if (!game) {
        return
    }
    const worker = new Worker('js/import/worker.js', { type: 'module' })
    const maps = $<HTMLInputElement>('maps').value.trim()
    const used = selectSources(game, picked.archives, picked.loose)
    log(`importing ${GAME_TITLES[game]} (${used.archives.map((a) => a.name).join(', ')})`)
    const msg: StartMessage = {
        type: 'start',
        game,
        archives: used.archives,
        loose: used.loose,
        audio: $<HTMLInputElement>('audio').checked,
        speech: $<HTMLInputElement>('speech').checked,
        movies: $<HTMLInputElement>('movies').checked,
        maps: maps ? maps.split(/[\s,]+/) : undefined,
    }
    $<HTMLButtonElement>('start').disabled = true
    const t0 = performance.now()
    worker.onmessage = async (e: MessageEvent<WorkerMessage>) => {
        const m = e.data
        if (m.type === 'progress') {
            $('progress').textContent = `${m.stage}: ${m.done} / ${m.total} ${m.label}`
            $<HTMLProgressElement>('bar').value = m.total ? m.done / m.total : 0
        } else if (m.type === 'log') {
            log(m.line)
        } else if (m.type === 'done') {
            log(`done in ${((performance.now() - t0) / 1000).toFixed(1)} s (page clock)`)
            $('progress').textContent = 'done'
            worker.terminate()
            await notifyServiceWorker()
            await showImports()
            await showStorage()
            ;(window as unknown as { dh2ImportResult: ImportManifest }).dh2ImportResult = m.manifest
        } else {
            log('ERROR ' + m.message)
            worker.terminate()
            $<HTMLButtonElement>('start').disabled = false
        }
    }
    worker.postMessage(msg)
}

async function init(): Promise<void> {
    if (!('serviceWorker' in navigator) || !navigator.storage?.getDirectory) {
        $('state').textContent =
            'This browser has no service workers or no private file system (OPFS): the import needs both.'
        return
    }
    await navigator.serviceWorker.register('sw.js')
    if (navigator.storage.persist) {
        void navigator.storage.persist() // ask that the browser does not evict the import
    }
    await showImports()
    await showStorage()
    await showPicked()

    const drop = $('drop')
    drop.addEventListener('dragover', (e) => {
        e.preventDefault()
        drop.classList.add('over')
    })
    drop.addEventListener('dragleave', () => drop.classList.remove('over'))
    drop.addEventListener('drop', async (e) => {
        e.preventDefault()
        drop.classList.remove('over')
        const entries = Array.from(e.dataTransfer?.items ?? [])
            .map((i) => i.webkitGetAsEntry())
            .filter((x): x is FileSystemEntry => x !== null)
        for (const entry of entries) {
            await walk(entry, '')
        }
        await showPicked()
    })
    const fromInput = async (input: HTMLInputElement) => {
        for (const f of Array.from(input.files ?? [])) {
            classify(f.webkitRelativePath || f.name, f)
        }
        await showPicked()
    }
    $<HTMLInputElement>('files').addEventListener('change', (e) => void fromInput(e.target as HTMLInputElement))
    $<HTMLInputElement>('folder').addEventListener('change', (e) => void fromInput(e.target as HTMLInputElement))
    // test aid (the automated browser cannot drop files): import.html#src=a/master.dat,a/critter.dat
    // fetches same-origin files and treats them as dropped; #autostart begins the import
    const srcList = /src=([^&]*)/.exec(location.hash)
    if (srcList) {
        for (const url of decodeURIComponent(srcList[1]).split(',')) {
            const blob = await (await fetch(url)).blob()
            classify(url, new File([blob], url.slice(url.lastIndexOf('/') + 1)))
        }
        await showPicked()
    }
    $('start').addEventListener('click', start)
    if (srcList && location.hash.includes('autostart')) {
        start()
    }
    $('clear').addEventListener('click', async () => {
        for (const game of IMPORT_GAMES) {
            await clearImport(game)
        }
        await notifyServiceWorker()
        picked.archives = []
        picked.loose = []
        await showPicked()
        await showImports()
        await showStorage()
        log('every import deleted')
    })
}

void init()
