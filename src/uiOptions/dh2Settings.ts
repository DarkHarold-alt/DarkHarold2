// The settings menu's changes (F2, src/uiSettingsMenu.ts): applied at once and kept in localStorage,
// as a browser can't write fallout2.cfg back. Only the switches changed in the menu are stored; at
// the next start they go on top of the file's [dh2] section, as the options screen's do
// (preferences.ts). DH1 and the demo have their own (gameProfile.ts gameStorageName).

import { notifySettingsChanged } from '../actionLog.js'
import { gameStorageName } from '../gameProfile.js'
import { applyProfile } from './ceProfile.js'
import { applyDh2, parseCfg } from './fallout2Cfg.js'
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

/** The menu's settings as they are now, as a file: a [dh2] section, so it can also be pasted into
 *  fallout2.cfg. Every setting is in it, changed or not: an import gives the same game everywhere. */
export function exportDh2Settings(settings = DH2_SETTINGS): string {
    const lines = ['; DarkHarold2 settings: IMPORT in the settings menu (F2), or a part of fallout2.cfg', '[dh2]']
    for (const s of settings) {
        const value: string | undefined = s.get() // damage_formula: none for a type the menu does not know
        if (value !== undefined) {
            lines.push(`${s.key}=${value}`)
        }
    }
    return lines.join('\r\n') + '\r\n'
}

/** Take the settings of an exported file or a fallout2.cfg (its [dh2] section, profile=ce included):
 *  applied and stored. Only the menu's own keys; one the file leaves out stays as it is.
 *  Returns how many were taken and the entries with a value that is none. */
export function importDh2Settings(text: string): { taken: number; bad: string[] } {
    const section = applyProfile(parseCfg(text)['dh2'] ?? {})
    const values: Values = {}
    const bad: string[] = []
    for (const s of DH2_SETTINGS) {
        const value = section[s.key]?.trim().toLowerCase()
        if (value === undefined) {
            continue
        }
        const before = s.get()
        applyDh2({ [s.key]: value })
        const now = s.get()
        if (now !== undefined && (now === value || now !== before)) {
            values[s.key] = now
        } else {
            bad.push(`${s.key}=${value}`)
        }
    }
    const taken = Object.keys(values).length
    if (taken > 0) {
        changeDh2Settings(values)
    }
    return { taken, bad }
}

/** Forget the menu's changes: back to fallout2.cfg (or the defaults without one). */
export function resetDh2Settings(): void {
    changed = {}
    store()
    applyDh2(fromFile)
    notifySettingsChanged()
}
