// The browser import (wiki/browser_import_plan.md) for the headless scripts: SMOKE_IMPORT=1 npm run smoke,
// STORY_IMPORT=1 npm run storycrawl. A Node server serves the project without its game data, so every
// game file comes from the service worker (sw.js) out of OPFS, and a persistent Playwright profile holds
// the import (OPFS is per origin: the scripts use one port, IMPORT_PORT, default 8131).
//
// Environment: IMPORT_SRC (the install folder; default the Steam one of the game; SMOKE_IMPORT_SRC too),
// IMPORT_PROFILE (default <tmp>/dh2-smoke-import; SMOKE_IMPORT_PROFILE too), IMPORT_PORT.
// The game (`game`: dh2, dh1 = Fallout 1, dh1demo = the 1997 demo; the scripts' --game) only picks the
// default install and where its import lives (OPFS dh2import/ or dh2import/games/<game>/, src/import/opfs.ts):
// one profile can hold the imports of all three. The import stays in the profile: never commit it.
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const STEAM = 'C:/Program Files (x86)/Steam/steamapps/common/'
/** The install folder (or a .zip of it) imported for a game. */
export function importSrcFor(game = 'dh2') {
    return (
        process.env.IMPORT_SRC ||
        process.env.SMOKE_IMPORT_SRC ||
        (game === 'dh1' ? STEAM + 'Fallout' : game === 'dh1demo' ? '' : STEAM + 'Fallout 2')
    )
}
export const importSrc = importSrcFor('dh2')
export const importProfile =
    process.env.IMPORT_PROFILE || process.env.SMOKE_IMPORT_PROFILE || join(tmpdir(), 'dh2-smoke-import')
export const importPort = Number(process.env.IMPORT_PORT || 8131)
/** What the service worker answers from the import (src/import/swServe.ts); a sync XHR there misses it. */
export const IMPORT_PATH = /^(games\/(dh1|dh1demo)\/)?(art|proto|maps|lut|data|audio|fallout2\.cfg)/

/** Exits when the install is not there. */
export function checkImportSrc(tool, game = 'dh2') {
    const src = importSrcFor(game)
    const needs = game === 'dh1demo' ? 'falldemo.dat' : 'master.dat'
    if (!src || !existsSync(/\.zip$/i.test(src) ? src : join(src, needs))) {
        const what = { dh2: 'the Fallout 2 install', dh1: 'the Fallout 1 install', dh1demo: "the Fallout demo's" }[game]
        console.error(`${tool}: no ${needs} in ${src || '(no folder)'}. Set IMPORT_SRC to ${what} folder.`)
        process.exit(2)
    }
}

const TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.wasm': 'application/wasm',
    '.glsl': 'text/plain',
    '.txt': 'text/plain',
    '.woff': 'font/woff',
}

/** The project at `root` without art/ proto/ maps/ data/ audio/ mods/ games/ fallout2.cfg and the generated
 *  lut/ files (the git-tracked lut/ files stay). Returns { kill }. */
export function startImportServer(root, port) {
    const tracked = new Set(execFileSync('git', ['ls-files', 'lut'], { cwd: root, encoding: 'utf8' }).split('\n'))
    const hidden = (p) =>
        /^(art|proto|maps|data|audio|mods|games|fallout2\.cfg)(\/|$)/i.test(p) || (/^lut\//i.test(p) && !tracked.has(p))
    const server = createServer((req, res) => {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html'
        const file = !path.includes('..') && !hidden(path) ? join(root, path) : null
        let stat = null
        try {
            stat = file && statSync(file)
        } catch {
            // missing
        }
        if (!stat || !stat.isFile()) {
            res.writeHead(404).end()
            return
        }
        res.writeHead(200, {
            'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Last-Modified': stat.mtime.toUTCString(),
            'Cache-Control': 'no-cache',
        })
        if (req.method === 'HEAD') res.end()
        else createReadStream(file).pipe(res)
    })
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ kill: () => server.close() })))
}

/** The persistent profile with the import (OPFS + the service worker). A persistent context is its own
 *  browser: close() closes both. */
export async function launchImportProfile(args) {
    const opts = { headless: true, args, viewport: { width: 800, height: 600 } }
    try {
        return await chromium.launchPersistentContext(importProfile, opts)
    } catch {
        return await chromium.launchPersistentContext(importProfile, { ...opts, channel: 'chrome' })
    }
}

/** import.html's manifest of a game in the page's OPFS, or null. */
function readImportManifest(page, game = 'dh2') {
    return page.evaluate(async (game) => {
        try {
            let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('dh2import')
            for (const name of game === 'dh2' ? [] : ['games', game]) dir = await dir.getDirectoryHandle(name)
            return JSON.parse(await (await (await dir.getFileHandle('import.json')).getFile()).text())
        } catch {
            return null
        }
    }, game)
}

/** Makes sure the profile has an import: once by picking the install folder in import.html's folder
 *  input, as a player does (the .dat files, the loose data/ files, sound/music; ~10 min headless), or
 *  again with `fresh` (deletes the profile first: after a change to src/import/). Throws on failure. */
export async function ensureImport(base, args, fresh, game = 'dh2') {
    const importSrc = importSrcFor(game)
    if (fresh) rmSync(importProfile, { recursive: true, force: true })
    const context = await launchImportProfile(args)
    try {
        const page = context.pages()[0] || (await context.newPage())
        await page.goto(base + 'import.html', { timeout: 60000 })
        let manifest = await readImportManifest(page, game)
        if (manifest) {
            console.log(`using the import of ${manifest.date} in ${importProfile} (=fresh imports again)`)
            return
        }
        console.log(`importing ${importSrc} into ${importProfile} ...`)
        const t0 = Date.now()
        await page.setInputFiles(/\.zip$/i.test(importSrc) ? '#files' : '#folder', importSrc)
        await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 300000 })
        const picked = await page.textContent('#picked')
        console.log('  picked: ' + picked.split('\n').join(', '))
        if (!picked.includes({ dh2: 'Fallout 2', dh1: 'Fallout 1', dh1demo: 'Fallout demo' }[game])) {
            throw new Error(`import.html did not recognise ${importSrc} as ${game}`)
        }
        await page.click('#start')
        await page.waitForFunction(
            () => window.dh2ImportResult || document.getElementById('log').textContent.includes('ERROR'),
            null,
            { timeout: 30 * 60000, polling: 1000 },
        )
        const log = await page.evaluate(() => document.getElementById('log').textContent)
        if (log.includes('ERROR')) {
            throw new Error(
                'import failed:\n' +
                    log
                        .split('\n')
                        .filter((l) => l.includes('ERROR'))
                        .join('\n'),
            )
        }
        manifest = await readImportManifest(page, game)
        console.log(
            `imported in ${Math.round((Date.now() - t0) / 1000)} s: ${manifest.files} files, ${Math.round(manifest.bytes / 1e6)} MB`,
        )
    } finally {
        await context.close().catch(() => {})
    }
}

/** Page init script: window.__syncXhr lists the synchronous XHRs (wiki/code_quality.md Q13). */
export function countSyncXhr() {
    const open = XMLHttpRequest.prototype.open
    window.__syncXhr = []
    XMLHttpRequest.prototype.open = function (method, url, async, ...rest) {
        if (async === false) window.__syncXhr.push(String(url))
        return open.call(this, method, url, async === undefined ? true : async, ...rest)
    }
}

/** The synchronous requests for game files a page made: each one missed the service worker. */
export async function missedSyncXhr(page) {
    return (await page.evaluate(() => window.__syncXhr ?? []))
        .map((u) => u.replace(/^https?:\/\/[^/]+\//, ''))
        .filter((u) => IMPORT_PATH.test(u))
}
