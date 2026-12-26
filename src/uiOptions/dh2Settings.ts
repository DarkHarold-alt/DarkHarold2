// The settings menu's changes (F2, src/uiSettingsMenu.ts): applied at once and kept in localStorage,
// as a browser can't write fallout2.cfg back. Only the switches changed in the menu are stored; at
// the next start they go on top of the file's [dh2] section, as the options screen's do
// (preferences.ts). DH1 and the demo have their own (gameProfile.ts gameStorageName).

import { notifySettingsChanged } from '../actionLog.js'
import { gameStorageName } from '../gameProfile.js'
import { applyDh2 } from './fallout2Cfg.js'
import { DH2_SETTINGS } from './dh2SettingsTable.js'

type Values = { [key: string]: string }

const storageKey = (): string => gameStorageName('dh2_settings')

let changed: Values = {}
let fromFile: Values = {} // the values before the menu's changes: built-in defaults + fallout2.cfg

function store(): void {
    try {
        if (Object.keys(changed).length === 0) {
            localStorage.removeItem(storageKey())
        } else {
            localStorage.setItem(storageKey(), JSON.stringify(changed))
        }
    } catch {
        /* storage blocked: the change lasts until the page is closed */
    }
}

/** Start-up, after fallout2.cfg: the stored changes on top of it. */
export function loadDh2Settings(): void {
    fromFile = Object.fromEntries(DH2_SETTINGS.map((s) => [s.key, s.get()]))
    changed = {}
    let saved: unknown
    try {
        saved = JSON.parse(localStorage.getItem(storageKey()) ?? '{}')
    } catch {
        return
    }
    for (const s of DH2_SETTINGS) {
        const v = (saved as Values | null)?.[s.key]
        if (typeof v === 'string') {
            changed[s.key] = v
        }
    }
    applyDh2(changed)
}

/** Change switches from the menu: applied and stored. */
export function changeDh2Settings(values: Values): void {
    Object.assign(changed, values)
    store()
    applyDh2(values)
    notifySettingsChanged()
}

/** Forget the menu's changes: back to fallout2.cfg (or the defaults without one). */
export function resetDh2Settings(): void {
    changed = {}
    store()
    applyDh2(fromFile)
    notifySettingsChanged()
}
