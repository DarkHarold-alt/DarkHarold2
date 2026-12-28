// Browser import: the service worker that serves the imported game files.
//
// sw.js (the project root, so its scope covers play.html and every asset path) loads this
// file with importScripts. A same-origin GET / HEAD whose path is in the import
// (OPFS dh2import/<path>, opfs.ts) is answered from there; everything else — the engine's
// own js/, lut/color_*.json, a file the import does not have — goes to the network as
// before. So assetUrl() (src/modAssets.ts), the getFile* helpers (src/util.ts), <img>,
// CSS url() and the synchronous XHRs of fileCache.ts all load unchanged.
//
// Fallout 1 and the 1997 demo (play.html#game=dh1 / dh1demo) ask for games/dh1/<path> and
// games/dh1demo/<path> (gameProfile.ts gamePath): their imports are in those OPFS folders, each with
// its own import.json (opfs.ts), and each is served only once its manifest is there.
//
// A plain script (no import / export): a classic service worker runs in every browser,
// a module one not yet in all. Its own small types, as tsconfig has no WebWorker lib.
;(() => {
    const ROOT = 'dh2import'

    interface FetchEventLike {
        request: Request
        respondWith(r: Promise<Response>): void
        waitUntil(p: Promise<unknown>): void
    }
    interface SwScope {
        registration: { scope: string }
        clients: { claim(): Promise<void> }
        skipWaiting(): Promise<void>
        addEventListener(type: string, listener: (event: FetchEventLike) => void): void
    }
    const sw = self as unknown as SwScope

    const TYPES: Record<string, string> = {
        png: 'image/png',
        json: 'application/json',
        txt: 'text/plain; charset=iso-8859-1',
        msg: 'text/plain; charset=iso-8859-1',
        lst: 'text/plain; charset=iso-8859-1',
        cfg: 'text/plain; charset=iso-8859-1',
        wav: 'audio/wav',
        mp3: 'audio/mpeg',
        webm: 'video/webm',
        woff: 'font/woff',
        lua: 'text/plain; charset=utf-8',
    }

    /** A Fallout 1 game's folder in front of a path (gameProfile.ts GAME_ROOTS). */
    const GAME_PATH = /^games\/(?:dh1|dh1demo)\//
    const SERVED = /^(?:games\/(?:dh1|dh1demo)\/)?(?:art|proto|maps|lut|data|audio|fallout2\.cfg)/i

    interface GameImport {
        dir: FileSystemDirectoryHandle
        stamp: string // the import's time: Last-Modified
        pack: { file: File; index: Record<string, [number, number]> } | null // opfs.ts pack.bin, pack.json
    }
    /** per game folder ('' = DH2, 'games/dh1/', 'games/dh1demo/'): its import, or null */
    let roots = new Map<string, Promise<GameImport | null>>()

    function root(gameRoot: string): Promise<GameImport | null> {
        let r = roots.get(gameRoot)
        if (!r) {
            r = (async () => {
                try {
                    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT)
                    for (const name of gameRoot.split('/').filter(Boolean)) {
                        dir = await dir.getDirectoryHandle(name)
                    }
                    const manifest = JSON.parse(await (await (await dir.getFileHandle('import.json')).getFile()).text())
                    return { dir, stamp: new Date(manifest.date).toUTCString(), pack: await openPack(dir) }
                } catch {
                    return null // nothing imported (yet): every request goes to the network
                }
            })()
            roots.set(gameRoot, r)
        }
        return r
    }

    async function openPack(dir: FileSystemDirectoryHandle): Promise<GameImport['pack']> {
        try {
            const index = JSON.parse(await (await (await dir.getFileHandle('pack.json')).getFile()).text())
            return { file: await (await dir.getFileHandle('pack.bin')).getFile(), index }
        } catch {
            return null // an import from before the pack
        }
    }

    /** The import's file for a project path, and the import's time. */
    async function lookup(path: string): Promise<{ file: Blob; stamp: string } | null> {
        const lower = path.toLowerCase()
        const game = GAME_PATH.exec(lower)
        const gameRoot = game ? game[0] : ''
        const rest = lower.slice(gameRoot.length)
        const imp = await root(gameRoot)
        if (!imp || !rest || rest === 'import.json') {
            return null
        }
        const packed = imp.pack?.index[rest]
        if (packed) {
            return { file: imp.pack!.file.slice(packed[0], packed[0] + packed[1]), stamp: imp.stamp }
        }
        let d = imp.dir
        const parts = rest.split('/')
        try {
            for (const p of parts.slice(0, -1)) {
                d = await d.getDirectoryHandle(p)
            }
            return { file: await (await d.getFileHandle(parts[parts.length - 1])).getFile(), stamp: imp.stamp }
        } catch {
            return null
        }
    }

    async function serve(request: Request, path: string): Promise<Response> {
        const found = await lookup(path)
        if (!found) {
            return fetch(request)
        }
        const { file, stamp } = found
        const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase()
        const headers = {
            'Content-Type': TYPES[ext] ?? 'application/octet-stream',
            'Content-Length': String(file.size),
            'Last-Modified': stamp,
            'X-DH2-Import': '1',
        }
        return new Response(request.method === 'HEAD' ? null : file, { status: 200, headers })
    }

    sw.addEventListener('install', () => {
        void sw.skipWaiting()
    })
    sw.addEventListener('activate', (event) => {
        event.waitUntil(sw.clients.claim())
    })
    sw.addEventListener('message', () => {
        roots = new Map() // the import page finished or cleared an import: look again
    })
    sw.addEventListener('fetch', (event) => {
        const request = event.request
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return
        }
        const url = new URL(request.url)
        const scope = new URL(sw.registration.scope)
        if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) {
            return
        }
        const path = decodeURIComponent(url.pathname.slice(scope.pathname.length))
        // only the folders the import writes (DH2's, or a Fallout 1 game's under games/<game>/);
        // the engine's code never comes from OPFS
        if (!SERVED.test(path)) {
            return
        }
        event.respondWith(serve(request, path))
    })
})()
