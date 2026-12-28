// Browser import page (import.html): the player drops their own game files, a worker
// converts them into the browser's private storage (OPFS), and play.html then loads them
// through the service worker (sw.js → swServe.ts). Nothing is uploaded.
// wiki/browser_import_plan.md.
//
// The game comes from the files (detect.ts): Fallout 2, Fallout 1 (play.html#game=dh1) or the
// 1997 demo (#game=dh1demo); each game's import is kept apart (opfs.ts), so all three can be there.

import { inOrder } from './convert.js'
import { classifyPath, detectGame, GAME_TITLES, playUrl, selectSources } from './detect.js'
import { IMPORT_GAMES, ImportGame, requiredStages } from './importer.js'
import { clearImport, readManifest, ImportManifest } from './opfs.js'
import { overallProgress, stageLabel } from './progress.js'
import { storagePlace } from './storagePlace.js'
import { unzip, zipEntries } from './zip.js'
import type { StartMessage, WorkerMessage } from './worker.js'

interface Picked {
    archives: File[]
    loose: Map<string, File> // by the name in the game's data; a later file replaces an earlier one
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const picked: Picked = { archives: [], loose: new Map() }

function log(line: string): void {
    const el = $('log')
    el.textContent += line + '\n'
    el.scrollTop = el.scrollHeight
}

/** The box below the drop area, on screen while the page scrolls: a bar at `value` (0..1), one that
 *  only shows work going on (null) or none (undefined), and a line of text. */
function showStatus(text: string, value?: number | null): void {
    $('status').hidden = false
    const bar = $<HTMLProgressElement>('bar')
    bar.hidden = value === undefined
    if (typeof value === 'number') {
        bar.value = value
    } else {
        bar.removeAttribute('value')
    }
    $('progress').textContent = text
}

/** An import is running: the status box shows it, and no second one can start. */
let converting = false

/** Files looked at since the last drop (walk), for the status line. */
let filesSeen = 0

/** Reads dropped or chosen files (`collect`), with the status box showing it. */
async function pick(collect: () => Promise<void>): Promise<void> {
    if (!converting) {
        showStatus('Reading your files …', null)
    }
    filesSeen = 0
    try {
        await collect()
        await showPicked()
    } catch (e) {
        log('ERROR ' + String(e))
        if (!converting) {
            showStatus(e instanceof ZipError ? e.message : 'These files could not be read (see the log below).')
        }
        return
    }
    if (!converting) {
        showStatus(
            pickedGame
                ? `${GAME_TITLES[pickedGame]} found. Press Convert to start.`
                : 'No complete game found in these files (see Picked below).',
        )
    }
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
    picked.loose.delete(c.name) // (to the end: the last one dropped is the last in the list)
    picked.loose.set(c.name, file)
}

/** A .zip dropped or picked itself: one inside a dropped folder is not the game's. */
const isZip = (path: string) => /^[^/]+\.zip$/i.test(path)

class ZipError extends Error {}

/** The files of a .zip as if its folder had been dropped; only those the game reads are unpacked. */
async function classifyZip(zip: File): Promise<void> {
    try {
        const entries = (await zipEntries(zip)).filter((e) => classifyPath(e.path))
        const isArchive = (path: string) => classifyPath(path)?.kind === 'archive'
        const total = entries.reduce((n, e) => n + e.size, 0)
        let done = 0
        const unpack = (list: typeof entries) =>
            inOrder(
                list,
                8,
                (e) => unzip(zip, e),
                (file, e) => {
                    classify(e.path, file)
                    done += e.size
                    if (!converting) {
                        showStatus(`Unpacking ${zip.name} …`, total ? done / total : null)
                    }
                },
            )
        if (!converting) {
            showStatus(`Unpacking ${zip.name} …`, null)
        }
        await unpack(entries.filter((e) => isArchive(e.path)))
        const game = await detectGame(picked.archives.map((f) => ({ name: f.name, blob: f })))
        const loose = entries
            .filter((e) => !isArchive(e.path))
            .map((entry) => ({ entry, name: (classifyPath(entry.path) as { name: string }).name }))
        await unpack((game ? selectSources(game, picked.archives, loose).loose : loose).map((l) => l.entry))
    } catch (e) {
        throw new ZipError(`${zip.name}: ${e instanceof Error ? e.message : e}`)
    }
}

const looseFiles = () => Array.from(picked.loose, ([name, file]) => ({ name, file }))

const add = async (path: string, file: File) => (isZip(path) ? classifyZip(file) : classify(path, file))

const openFile = (entry: FileSystemEntry) =>
    new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail))

/** Reads dropped entries into `picked`, in order. The files of a batch are opened together, and only
 *  those an import reads: an install folder can hold tens of thousands. */
async function walk(entries: FileSystemEntry[], prefix: string): Promise<void> {
    const files = await Promise.all(
        entries.map((e) =>
            e.isFile && (classifyPath(prefix + e.name) || isZip(prefix + e.name)) ? openFile(e) : null,
        ),
    )
    for (const [i, entry] of entries.entries()) {
        const file = files[i]
        if (file) {
            await add(prefix + entry.name, file)
        }
        if (entry.isFile) {
            filesSeen++
            continue
        }
        const reader = (entry as FileSystemDirectoryEntry).createReader()
        for (;;) {
            const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail))
            if (batch.length === 0) {
                break
            }
            await walk(batch, prefix + entry.name + '/')
        }
    }
    if (!converting) {
        showStatus(`Reading your files … ${filesSeen}`, null)
    }
}

async function showPicked(): Promise<void> {
    const loose = looseFiles()
    pickedGame = await detectGame(picked.archives.map((f) => ({ name: f.name, blob: f })))
    const mb = (n: number) => (n / 1e6).toFixed(1) + ' MB'
    const lines: string[] = []
    if (pickedGame) {
        const used = selectSources(pickedGame, picked.archives, loose)
        lines.push(`Game: ${GAME_TITLES[pickedGame]}`)
        lines.push(...used.archives.map((f) => `${f.name} (${mb(f.size)})`))
        if (used.loose.length) {
            lines.push(`${used.loose.length} loose files (${mb(used.loose.reduce((n, l) => n + l.file.size, 0))})`)
        }
        const unused = picked.archives.length - used.archives.length + loose.length - used.loose.length
        if (unused) {
            lines.push(`(${unused} other files, not read for ${GAME_TITLES[pickedGame]})`)
        }
    } else if (picked.archives.length || loose.length) {
        lines.push(
            `${picked.archives.map((f) => f.name).join(', ') || 'no .dat files'}: not a game install yet ` +
                '(Fallout 2 or Fallout 1: master.dat and critter.dat; the Fallout demo: Falldemo.dat)',
        )
    }
    $('picked').textContent = lines.length ? lines.join('\n') : 'nothing yet'
    $<HTMLButtonElement>('start').disabled = pickedGame === null || converting
}

/** Asks before a delete; none while an import is being written. */
function mayDelete(what: string): boolean {
    if (converting) {
        alert('An import is running. Wait until it is done.')
        return false
    }
    return confirm(`Delete ${what}? Your saved games stay. To play again you need to import the game files again.`)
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
        line.className = 'import'
        line.textContent = `${GAME_TITLES[game]}: imported ${new Date(m.date).toLocaleString()}, ${m.files} files, ${(m.bytes / 1e6).toFixed(0)} MB from ${m.sources
            .filter((s) => /\.dat$/i.test(s.name))
            .map((s) => s.name)
            .join(', ')} `
        const play = document.createElement('a')
        play.href = playUrl(game)
        play.className = 'button'
        play.textContent = 'Play'
        const del = document.createElement('button')
        del.textContent = 'Delete'
        del.addEventListener('click', async () => {
            if (!mayDelete(`the import of ${GAME_TITLES[game]}`)) {
                return
            }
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

function showPlace(): void {
    const { browser, folder, hint } = storagePlace(navigator.userAgent)
    const el = $('place')
    if (folder) {
        const code = document.createElement('code')
        code.textContent = folder
        el.append(`Usually, in ${browser}: `, code, '. ', hint)
    } else {
        el.textContent = `In the profile folder of ${browser}. ${hint}`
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
    if (!game || converting) {
        return
    }
    converting = true
    showStatus('Preparing …', null)
    const worker = new Worker('js/import/worker.js', { type: 'module' })
    const maps = $<HTMLInputElement>('maps').value.trim()
    const used = selectSources(game, picked.archives, looseFiles())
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
    const stages = [
        ...requiredStages(game),
        ...(msg.audio ? ['export_audio'] : []),
        ...(msg.speech ? ['export_speech'] : []),
        ...(msg.movies ? ['export_movies'] : []),
    ]
    $<HTMLButtonElement>('start').disabled = true
    const failed = (message: string): void => {
        log('ERROR ' + message)
        converting = false
        showStatus('The import stopped with an error (see the log below).')
        worker.terminate()
        $<HTMLButtonElement>('start').disabled = false
    }
    worker.onerror = (e) => failed(e.message || 'the import worker could not start')
    const t0 = performance.now()
    worker.onmessage = async (e: MessageEvent<WorkerMessage>) => {
        const m = e.data
        if (m.type === 'progress') {
            const value = overallProgress(stages, m.stage, m.total ? m.done / m.total : 0)
            showStatus(`${Math.floor(value * 100)} % · ${stageLabel(m.stage)}: ${m.done} / ${m.total}`, value)
        } else if (m.type === 'log') {
            log(m.line)
        } else if (m.type === 'done') {
            log(`done in ${((performance.now() - t0) / 1000).toFixed(1)} s (page clock)`)
            converting = false
            showStatus(`Done. ${GAME_TITLES[game]} is ready to play.`, 1)
            worker.terminate()
            await notifyServiceWorker()
            await showImports()
            await showStorage()
            ;(window as unknown as { dh2ImportResult: ImportManifest }).dh2ImportResult = m.manifest
        } else {
            failed(m.message)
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
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }) // its js/import/swServe.js too
    if (navigator.storage.persist) {
        void navigator.storage.persist() // ask that the browser does not evict the import
    }
    showPlace()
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
        await pick(async () => {
            await walk(entries, '')
        })
    })
    const fromInput = (input: HTMLInputElement) =>
        pick(async () => {
            for (const f of Array.from(input.files ?? [])) {
                await add(f.webkitRelativePath || f.name, f)
            }
        })
    $<HTMLInputElement>('files').addEventListener('change', (e) => void fromInput(e.target as HTMLInputElement))
    $<HTMLInputElement>('folder').addEventListener('change', (e) => void fromInput(e.target as HTMLInputElement))
    // test aid (the automated browser cannot drop files): import.html#src=a/master.dat,a/critter.dat
    // fetches same-origin files and treats them as dropped; #autostart begins the import
    const srcList = /src=([^&]*)/.exec(location.hash)
    if (srcList) {
        const urls = decodeURIComponent(srcList[1]).split(',')
        await pick(async () => {
            for (const url of urls) {
                const blob = await (await fetch(url)).blob()
                const name = url.slice(url.lastIndexOf('/') + 1)
                await add(isZip(name) ? name : url, new File([blob], name))
            }
        })
    }
    $('start').addEventListener('click', start)
    if (srcList && location.hash.includes('autostart')) {
        start()
    }
    $('clear').addEventListener('click', async () => {
        if (!mayDelete('every import')) {
            return
        }
        for (const game of IMPORT_GAMES) {
            await clearImport(game)
        }
        await notifyServiceWorker()
        picked.archives = []
        picked.loose.clear()
        if (!converting) {
            $('status').hidden = true
        }
        await showPicked()
        await showImports()
        await showStorage()
        log('every import deleted')
    })
}

void init()
