// Browser import: which game the dropped files hold, and what of them that game reads.
//
// tools/setup.py is told the game (--game dh2 / dh1 / dh1demo) and checks the install against it
// (setup_check). The import page has the files only, so it decides from them by the same tests:
// a Fallout 1 install's MASTER.DAT is a DAT1 archive (dat1.isDAT1; Fallout 2's is DAT2), and
// the 1997 demo's folder holds Falldemo.dat (the name in any case) and no master.dat.
//
// No DOM: page.ts uses it, and the unit tests in Node (test/importDetect.test.mjs).

import { datKind } from './dat.js'
import { archiveOrder, ImportGame, isFo1Game } from './importer.js'
import { BlobLike } from './vfs.js'

/** A dropped file, sorted: an archive (.dat in the install folder), sfall's ddraw.ini, or a loose
 *  data file under its data/ path ("sound/music/07desert.acm"). */
export type Classified = { kind: 'archive'; base: string } | { kind: 'loose'; name: string } | null

/** A dropped file at `path` (relative to what was dropped) → an archive, a loose data file, or
 *  nothing. The install's data/ folder lies over the archives (CE: the data folder is searched
 *  first); its sound/music folder is copied as setup.py copy_music does, and sfall's ddraw.ini
 *  (the install folder's, not one in data/ or mods/) into data/ as setup.py extract_dats does
 *  (sfallIni.ts reads data/ddraw.ini). selectSources then keeps what the game reads. */
export function classifyPath(path: string): Classified {
    const p = path.replace(/\\/g, '/').toLowerCase()
    const base = p.slice(p.lastIndexOf('/') + 1)
    if (/\.dat$/.test(base) && !p.includes('/data/') && !p.startsWith('data/') && !p.includes('/mods/')) {
        if (base === 'f2_res.dat' || base === 'sfall.dat') {
            return null // SKIPPED_MOD_ARCHIVES in tools/setup.py
        }
        return { kind: 'archive', base }
    }
    if (base === 'ddraw.ini' && !/(?:^|\/)(?:data|mods)\//.test(p)) {
        return { kind: 'loose', name: 'ddraw.ini' }
    }
    const music = /(?:^|\/)sound\/music\/([^/]+\.acm)$/.exec(p)
    if (music && !/(?:^|\/)data\//.test(p)) {
        return { kind: 'loose', name: `sound/music/${music[1]}` }
    }
    const data = /(?:^|\/)data\/(.+)$/.exec(p)
    if (data && !/\.(sav|bak|lnk|dat)$/.test(base)) {
        return { kind: 'loose', name: data[1] }
    }
    return null
}

/** The game of the dropped archives (setup.py setup_check): master.dat → Fallout 1 when it is DAT1
 *  (needs critter.dat too, as setup.py does), else Fallout 2; no master.dat but Falldemo.dat → the
 *  demo; null when neither can run. */
export async function detectGame(archives: { name: string; blob: BlobLike }[]): Promise<ImportGame | null> {
    const find = (n: string) => archives.find((a) => a.name.toLowerCase() === n)
    const master = find('master.dat')
    if (master) {
        const fo1 = (await datKind(master.blob)) === 'dat1'
        if (fo1 && !find('critter.dat')) {
            return null // setup.py: "does not contain master.dat or critter.dat"
        }
        return fo1 ? 'dh1' : 'dh2'
    }
    return find('falldemo.dat') ? 'dh1demo' : null
}

/** The dropped files a game reads, archives in mount order (importer.ts archiveOrder). Fallout 1
 *  and the demo read the archives and the music only, as setup.py extract_dats for DH1: the
 *  install's loose data\ folder may be a broken extraction (wiki/fallout1.md "The install"), and
 *  ddraw.ini is sfall's (Fallout 2). */
export function selectSources<A extends { name: string }, L extends { name: string }>(
    game: ImportGame,
    archives: A[],
    loose: L[],
): { archives: A[]; loose: L[] } {
    const order = archiveOrder(
        game,
        archives.map((a) => a.name),
    )
    const byName = (n: string) => archives.find((a) => a.name.toLowerCase() === n)!
    return {
        archives: order.map(byName),
        loose: isFo1Game(game) ? loose.filter((l) => /^sound\/music\/[^/]+\.acm$/.test(l.name)) : loose,
    }
}

/** What each game is called on the import page. */
export const GAME_TITLES: { readonly [g in ImportGame]: string } = {
    dh2: 'Fallout 2',
    dh1: 'Fallout 1',
    dh1demo: 'the 1997 Fallout demo',
}

/** play.html for a game (gameProfile.ts gameFromHash). */
export function playUrl(game: ImportGame): string {
    return game === 'dh2' ? 'play.html' : `play.html#game=${game}`
}
