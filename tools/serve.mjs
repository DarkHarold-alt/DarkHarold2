// `npm start`: serves the project folder on http://localhost:8000 (no Python needed) and prints the
// page to open: play.html when the Python pipeline's game data is there (maps/), else import.html,
// where the browser converts the player's own Fallout 2 files (README.md). Node's own http module
// only — no runtime npm modules (CLAUDE.md).
//
//   node tools/serve.mjs [--port 8000]      (environment: PORT)
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const i = process.argv.indexOf('--port')
const port = Number((i >= 0 && process.argv[i + 1]) || process.env.PORT || 8000)

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.webm': 'video/webm',
    '.mp4': 'video/mp4',
    '.glsl': 'text/plain; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.lua': 'text/plain; charset=utf-8',
}

const server = createServer((req, res) => {
    let path
    try {
        path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
    } catch {
        res.writeHead(400).end()
        return
    }
    if (path.endsWith('/')) path += 'index.html'
    const file = normalize(join(root, path))
    if (!file.startsWith(normalize(root + sep)) || !existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('404 Not Found')
        return
    }
    res.writeHead(200, {
        'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'content-length': statSync(file).size,
        'cache-control': 'no-cache',
    })
    if (req.method === 'HEAD') {
        res.end()
        return
    }
    createReadStream(file).pipe(res)
})

server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use: npm start -- --port 8080` : `serve: ${e.message}`)
    process.exit(1)
})

server.listen(port, '127.0.0.1', () => {
    const base = `http://localhost:${port}/`
    const hasData = existsSync(join(root, 'maps'))
    if (!existsSync(join(root, 'js', 'main.js'))) console.log('No js/ yet: run `npm run build` first.')
    console.log(`DarkHarold2 is served at ${base}`)
    console.log(
        hasData
            ? `  Play:   ${base}play.html  (game data from the Python pipeline found)`
            : `  Start:  ${base}import.html  (drop your Fallout 2 folder there; once, then it plays)`,
    )
    if (hasData) console.log(`  Import: ${base}import.html  (the browser import instead)`)
    console.log('Ctrl+C stops the server.')
})
