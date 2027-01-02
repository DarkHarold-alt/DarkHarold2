// Fetches the sources DH2 is checked against, fallout2-ce and fallout1-ce, into raw/ at the commits the
// wiki and the tests were written for (raw/README.md). They are not part of this repository.
//   npm run fetch-ce              fetch what is missing or at another commit
//   npm run fetch-ce -- --force   also replace a folder this script did not write (your own copy)
//   node tools/fetchCe.mjs --check   exit 1 with a hint when one is missing (npm test)
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCES = [
    { name: 'fallout2-ce', file: 'src/combat.cc', commit: 'e97087b9582f37075db347a89898887320753f8b' },
    { name: 'fallout1-ce', file: 'src/game/combat.cc', commit: '0609bcfd0ec40ff0571d0f57fab2821eb461dc8b' },
]
const PARTS = ['src', 'LICENSE.md', 'README.md']
const raw = fileURLToPath(new URL('../raw/', import.meta.url))
// A source file, not the folder: git can leave empty folders behind when it removes the files.
const present = (s) => existsSync(path.join(raw, s.name, s.file))
const force = process.argv.includes('--force')

if (process.argv.includes('--check')) {
    const missing = SOURCES.filter((s) => !present(s))
    if (missing.length) {
        console.error(`raw/: ${missing.map((s) => s.name).join(' and ')} missing. Run "npm run fetch-ce" (raw/README.md).`)
        process.exit(1)
    }
    process.exit(0)
}

for (const source of SOURCES) {
    const { name, commit } = source
    const dir = path.join(raw, name)
    const marker = path.join(dir, '.commit')
    const have = present(source) && existsSync(marker) ? readFileSync(marker, 'utf8').trim() : null
    if (have === commit && !force) {
        console.log(`${name}: up to date (${commit.slice(0, 8)})`)
        continue
    }
    if (present(source) && !have && !force) {
        console.log(`${name}: raw/${name} is not from this script, left as it is (--force replaces it)`)
        continue
    }
    const tmp = mkdtempSync(path.join(tmpdir(), 'dh2-ce-'))
    try {
        const git = (...args) =>
            execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] })
        git('init', '-q')
        git('fetch', '-q', '--depth', '1', `https://github.com/alexbatalov/${name}.git`, commit)
        git('checkout', '-q', 'FETCH_HEAD', '--', ...PARTS)
        rmSync(dir, { recursive: true, force: true })
        mkdirSync(dir, { recursive: true })
        for (const part of PARTS) cpSync(path.join(tmp, part), path.join(dir, part), { recursive: true })
        writeFileSync(marker, commit + '\n')
        console.log(`${name}: fetched ${commit.slice(0, 8)} into raw/${name}`)
    } finally {
        rmSync(tmp, { recursive: true, force: true })
    }
}
