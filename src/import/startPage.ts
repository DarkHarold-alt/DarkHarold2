// Start page (index.html): one card per game, "Play" when its data is there, else "Import";
// "Change import" next to Play for a browser import.
// The data is there after a browser import (opfs.ts import.json) or when the Python pipeline's
// files are on this server (the same probe as dataGuard.ts). DH2 addition, no CE counterpart.

import { GAME_ROOTS } from '../gameProfile.js'
import { playUrl } from './detect.js'
import { IMPORT_GAMES, ImportGame } from './importer.js'
import { readManifest } from './opfs.js'

async function onServer(game: ImportGame): Promise<boolean> {
    try {
        return (await fetch(`${GAME_ROOTS[game]}art/imageMap.json`, { method: 'HEAD', cache: 'no-cache' })).ok
    } catch {
        return false
    }
}

/** What an import made by an older version, or without that box ticked, leaves out. */
function missingParts(stages: string[]): string {
    const parts = [
        ...(stages.includes('export_movies') ? [] : ['movies']),
        ...(stages.includes('export_speech') ? [] : ['voices']),
    ]
    return parts.length ? `. No ${parts.join(' and no ')}: import again to get them.` : ''
}

async function showGame(game: ImportGame): Promise<void> {
    const card = document.querySelector<HTMLElement>(`[data-game="${game}"]`)!
    const manifest = await readManifest(game)
    const ready = manifest !== null || (await onServer(game))
    card.classList.toggle('ready', ready)
    card.querySelector('.state')!.textContent = manifest
        ? `Imported ${new Date(manifest.date).toLocaleDateString()}, ${(manifest.bytes / 1e6).toFixed(0)} MB` +
          missingParts(manifest.stages.map((s) => s.name))
        : ready
          ? 'Game files found on this server'
          : 'Not imported yet'
    const go = card.querySelector<HTMLAnchorElement>('.go')!
    go.textContent = ready ? 'Play' : 'Import'
    go.href = ready ? playUrl(game) : 'import.html'
    card.querySelector<HTMLElement>('.change')!.hidden = manifest === null
}

function showGames(): void {
    for (const game of IMPORT_GAMES) {
        void showGame(game)
    }
}

showGames()
// back from the import page through the browser's page cache: look again
window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
        showGames()
    }
})
