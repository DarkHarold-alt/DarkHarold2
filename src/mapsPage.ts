// maps.html — a DH2 test page (not in CE): every map of maps.txt as a link that starts the game
// on it, play.html#map=<map>[&elev=N][&tile=N] (init.ts directMapStart). The list is read from
// the game data at run time, through assetUrl like every asset load, so an active mod's copy
// counts (wiki/upu_support.md):
//   data/data/maps.txt               the maps in CE's order (worldmap.cc wmMapInit): lookup_name, map_name, saved
//   data/data/city.txt               the town of a map: the area with an entrance to it (CE worldmap.cc
//                                    wmMatchAreaContainingMapIdx); the group here
//   data/text/english/game/map.msg   {1500 + area} the town's name (CE map.cc mapGetCityName)
//   maps/<map>.json                  the elevations the map has; read when its group is opened (119 MB in all)
// Elevations: the header's (map.cc mapLoad) without a tile; another one at the tile an exit grid
// of the group leads to (CE exit grid: map, elevation, tile), else its header start position.

import { Config } from './config.js'
import { initModAssets } from './modAssets.js'
import { assetUrl } from './modAssets.js'
import { loadFallout2Cfg, loadModsOrder } from './uiOptions/fallout2Cfg.js'
import { parseIni } from './util.js'

interface MapEntry {
    index: number // maps.txt [Map NNN]
    name: string // map_name, lower case (maps/<name>.json)
    lookup: string // lookup_name
    town: string // the town (mapGetCityName); random encounter maps: their lookup_name without its number
    random: boolean // saved=No: a random encounter map (CE wmMapIdxIsSaveable)
}

interface MapJSON {
    startElevation?: number
    levels: { objects?: { extra?: { exitMapID?: number; startingPosition?: number; startingElevation?: number } }[] }[]
}

async function fetchText(path: string): Promise<string> {
    const response = await fetch(assetUrl(path))
    if (!response.ok) {
        throw new Error(`${path}: ${response.status}`)
    }
    return response.text()
}

/** {num}{audio}{text} lines of a .msg file (data.ts parseMsgFile reads them the same way). */
function parseMsg(text: string): Map<number, string> {
    const out = new Map<number, string>()
    for (const m of text.matchAll(/\{(\d+)\}\{[^}]*\}\{([^}]*)\}/g)) {
        out.set(parseInt(m[1], 10), m[2].trim())
    }
    return out
}

/** maps.txt index -> city.txt area index (CE wmMatchAreaContainingMapIdx: the first area with an
 *  entrance to the map; entrance_N=state,x,y,<lookup_name>,elev,tile,orient). */
function areasOfMaps(cityTxt: string, indexByLookup: Map<string, number>): Map<number, number> {
    const ini = parseIni(cityTxt)
    const out = new Map<number, number>()
    for (const category in ini) {
        const m = /Area (\d+)/.exec(category)
        if (!m) {
            continue
        }
        for (const key in ini[category]) {
            if (!/^entrance_\d+$/.test(key)) {
                continue
            }
            const lookup = (ini[category][key].split(';')[0].split(',')[3] ?? '').trim().toLowerCase()
            const index = indexByLookup.get(lookup)
            if (index !== undefined && !out.has(index)) {
                out.set(index, parseInt(m[1], 10))
            }
        }
    }
    return out
}

function readMaps(mapsTxt: string, cityTxt: string, mapMsg: Map<number, string>): MapEntry[] {
    const ini = parseIni(mapsTxt)
    const maps: MapEntry[] = []
    for (const category in ini) {
        const m = /Map (\d+)/.exec(category)
        const name = ini[category].map_name
        if (!m || !name) {
            continue
        }
        maps.push({
            index: parseInt(m[1], 10),
            name: name.trim().toLowerCase(),
            lookup: (ini[category].lookup_name ?? name).trim(),
            town: '',
            random: (ini[category].saved ?? 'Yes').split(';')[0].trim().toLowerCase() === 'no',
        })
    }
    const areas = areasOfMaps(cityTxt, new Map(maps.map((e) => [e.lookup.toLowerCase(), e.index])))
    for (const entry of maps) {
        const area = areas.get(entry.index)
        entry.town =
            area !== undefined
                ? mapMsg.get(1500 + area) || `Area ${area}`
                : entry.random
                  ? entry.lookup.replace(/\s*\d+$/, '')
                  : 'No world map entrance'
    }
    return maps.sort((a, b) => a.index - b.index)
}

function option(id: string): boolean {
    return (document.getElementById(id) as HTMLInputElement | null)?.checked ?? false
}

/** play.html#map=… with the page's options (dev console, no movies). */
function playUrl(name: string, elevation?: number, tile?: number): string {
    const params = [`map=${encodeURIComponent(name)}`]
    if (elevation !== undefined) {
        params.push(`elev=${elevation}`)
    }
    if (tile !== undefined) {
        params.push(`tile=${tile}`)
    }
    if (option('optDev')) {
        params.push('dev')
    }
    if (option('optNovid')) {
        params.push('novid')
    }
    return `play.html#${params.join('&')}`
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag)
    if (text !== undefined) {
        e.textContent = text
    }
    if (cls) {
        e.className = cls
    }
    return e
}

function mapLink(entry: MapEntry, label: string, elevation?: number, tile?: number): HTMLAnchorElement {
    const a = el('a', label)
    a.href = playUrl(entry.name, elevation, tile)
    a.dataset.map = entry.name
    if (elevation !== undefined) {
        a.dataset.elev = String(elevation)
    }
    if (tile !== undefined) {
        a.dataset.tile = String(tile)
    }
    return a
}

/** The elevation links of every map in a group, from the maps' JSON. */
async function addElevations(maps: MapEntry[], rows: Map<string, HTMLElement>): Promise<void> {
    const loaded = await Promise.all(
        maps.map(async (entry): Promise<MapJSON | null> => {
            try {
                return JSON.parse(await fetchText(`maps/${entry.name}.json`)) as MapJSON
            } catch {
                return null
            }
        }),
    )
    // where the group's exit grids lead: map index -> elevation -> tile
    const arrivals = new Map<number, Map<number, number>>()
    for (const map of loaded) {
        for (const level of map?.levels ?? []) {
            for (const obj of level.objects ?? []) {
                const x = obj.extra
                if (x?.exitMapID === undefined || x.exitMapID < 0 || (x.startingPosition ?? -1) < 0) {
                    continue
                }
                const byElev = arrivals.get(x.exitMapID) ?? new Map<number, number>()
                if (!byElev.has(x.startingElevation ?? 0)) {
                    byElev.set(x.startingElevation ?? 0, x.startingPosition!)
                }
                arrivals.set(x.exitMapID, byElev)
            }
        }
    }
    maps.forEach((entry, i) => {
        const cell = rows.get(entry.name)!.querySelector('.elevs')!
        cell.textContent = ''
        const map = loaded[i]
        if (map === null) {
            cell.append(el('span', 'no map file', 'missing'))
            rows.get(entry.name)!.classList.add('missing')
            return
        }
        const start = Number(map.startElevation) || 0
        map.levels.forEach((_, elev) => {
            const tile = elev === start ? undefined : arrivals.get(entry.index)?.get(elev)
            const a = mapLink(entry, `elev ${elev}`, elev, tile)
            a.title =
                elev === start
                    ? 'the map header start'
                    : tile !== undefined
                      ? `tile ${tile}, where an exit grid leads`
                      : 'the header start position on this elevation (no exit grid leads here)'
            cell.append(a, ' ')
        })
    })
}

function render(maps: MapEntry[]): void {
    const root = document.getElementById('maps')!
    root.textContent = ''
    // towns in maps.txt order, then the random encounter maps by terrain
    const groups = new Map<string, MapEntry[]>()
    for (const entry of maps) {
        const key = (entry.random ? 'Random: ' : '') + entry.town
        groups.set(key, [...(groups.get(key) ?? []), entry])
    }
    const keys = [...groups.keys()].sort((a, b) => Number(a.startsWith('Random: ')) - Number(b.startsWith('Random: ')))
    for (const key of keys) {
        const group = groups.get(key)!
        const details = el('details')
        details.dataset.group = key
        details.append(el('summary', `${key} (${group.length})`))
        const table = el('table')
        const rows = new Map<string, HTMLElement>()
        for (const entry of group) {
            const tr = el('tr')
            tr.dataset.map = entry.name
            tr.append(el('td', String(entry.index).padStart(3, '0'), 'num'))
            const name = el('td')
            name.append(mapLink(entry, entry.name))
            tr.append(name, el('td', entry.lookup), el('td', '…', 'elevs'))
            table.append(tr)
            rows.set(entry.name, tr)
        }
        details.append(table)
        let done = false
        details.addEventListener('toggle', () => {
            if (details.open && !done) {
                done = true
                void addElevations(group, rows)
            }
        })
        root.append(details)
    }
}

function applyFilter(): void {
    const q = (document.getElementById('filter') as HTMLInputElement).value.trim().toLowerCase()
    for (const details of document.querySelectorAll<HTMLDetailsElement>('#maps details')) {
        let any = false
        for (const tr of details.querySelectorAll<HTMLElement>('tr')) {
            const hit =
                q === '' ||
                (tr.textContent ?? '').toLowerCase().includes(q) ||
                details.dataset.group!.toLowerCase().includes(q)
            tr.hidden = !hit
            any ||= hit
        }
        details.hidden = !any
        if (q !== '' && any && !details.open) {
            details.open = true
        }
    }
}

/** The links follow the options when they change. */
function refreshLinks(): void {
    for (const a of document.querySelectorAll<HTMLAnchorElement>('#maps a[data-map]')) {
        const elev = a.dataset.elev === undefined ? undefined : parseInt(a.dataset.elev, 10)
        const tile = a.dataset.tile === undefined ? undefined : parseInt(a.dataset.tile, 10)
        a.href = playUrl(a.dataset.map!, elev, tile)
    }
}

async function main(): Promise<void> {
    const status = document.getElementById('status')!
    try {
        // the active mods as play.html finds them (main.ts): mods_order.txt, then fallout2.cfg [dh2] mods=
        loadModsOrder()
        loadFallout2Cfg()
        await initModAssets(Config.scripting.mods)
        const [mapsTxt, cityTxt, mapMsg] = await Promise.all([
            fetchText('data/data/maps.txt'),
            fetchText('data/data/city.txt'),
            fetchText('data/text/english/game/map.msg'),
        ])
        const maps = readMaps(mapsTxt, cityTxt, parseMsg(mapMsg))
        render(maps)
        const towns = new Set(maps.filter((m) => !m.random).map((m) => m.town)).size
        const mods = Config.scripting.mods.length ? ` · mods: ${Config.scripting.mods.join(', ')}` : ''
        status.textContent = `${maps.length} maps (${towns} towns, ${maps.filter((m) => m.random).length} random encounter maps)${mods}`
    } catch (e) {
        status.textContent = `Could not read the map list: ${(e as Error).message} — run the asset pipeline (README.md).`
        status.className = 'missing'
    }
    document.getElementById('filter')!.addEventListener('input', applyFilter)
    for (const id of ['optDev', 'optNovid']) {
        document.getElementById(id)!.addEventListener('change', refreshLinks)
    }
    document.getElementById('openAll')!.addEventListener('click', () => {
        for (const d of document.querySelectorAll<HTMLDetailsElement>('#maps details')) {
            d.open = true
        }
    })
}

void main()
