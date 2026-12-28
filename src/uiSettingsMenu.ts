// The DH2 settings menu (F2 on the map and in the main menu; DH2 addition, CE has no such window):
// the [dh2] switches, each as DH2 or as the original (CE) does it, changeable while playing.
// Entries: uiOptions/dh2SettingsTable.ts; applying and storing: uiOptions/dh2Settings.ts. CE's own
// preferences (difficulty, volumes, ...) stay in the Preferences window (uiOptions.ts).

import { gameStorageName, isDh1 } from './gameProfile.js'
import { isSettingsKey } from './keyBindings.js'
import { zsortMap } from './object.js'
import { services } from './state/services.js'
import { uiState } from './state/uiState.js'
import { world } from './state/world.js'
import { makePanelDraggable } from './uiDrag.js'
import { CE_COLOR, font1, font3, FoText } from './uiFont.js'
import { UIMode } from './uiMode.js'
import { changeDh2Settings, exportDh2Settings, importDh2Settings, resetDh2Settings } from './uiOptions/dh2Settings.js'
import {
    DH2_SETTINGS,
    nextChoice,
    presetValues,
    SETTING_GROUPS,
    type Dh2Setting,
    type SettingGroup,
} from './uiOptions/dh2SettingsTable.js'
import type { WebGLRenderer } from './webglrenderer.js'

const WIDTH = 600
const TEXT_W = WIDTH - 2 * (16 + 2) // the panel's padding and border
const ROW_H = 22
const ROWS = 11 // the longest group
const BORDER = '1px solid #4c4420'

let closeMenu: (() => void) | null = null
let group: SettingGroup = 'Saves' // the tab opened last

const click = () => services.audioEngine?.playSfxByName?.('ib1p1xx1')

function box(parent: HTMLElement, style: Partial<CSSStyleDeclaration>): HTMLElement {
    const el = document.createElement('div')
    Object.assign(el.style, style)
    parent.appendChild(el)
    return el
}

function button(parent: HTMLElement, text: string, onClick: () => void, color: string = CE_COLOR.label): HTMLElement {
    const el = box(parent, {
        padding: '5px 9px',
        border: BORDER,
        background: '#1c1a10',
        cursor: 'pointer',
        lineHeight: '0',
        boxSizing: 'border-box',
    })
    new FoText(font1, text, color).appendTo(el)
    el.onclick = () => {
        click()
        onClick()
    }
    return el
}

/** `text` in lines as wide as the panel. */
function wrap(text: string): string[] {
    const lines: string[] = []
    for (const word of text.split(' ')) {
        const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word
        if (lines.length && font1.measureText(longer) <= TEXT_W) {
            lines[lines.length - 1] = longer
        } else {
            lines.push(word)
        }
    }
    return lines
}

function downloadText(text: string, name: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Let the player choose a text file (nothing happens when they cancel). */
function pickTextFile(onText: (text: string) => void, onError: () => void): void {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.cfg,.txt,.ini'
    input.onchange = () => {
        input.files?.[0]?.text().then(onText, onError)
    }
    input.click()
}

/** What the running game keeps of a switch and has to be told about; the rest reads Config as it goes. */
function refreshGame(): void {
    if (world.gMap) {
        zsortMap(world.gMap.objects)
        world.combat?.refreshHighlights()
    }
    const r = services.renderer as WebGLRenderer | undefined
    r?.invalidateFloorFBO?.()
}

/** Open the menu (over the map or the main menu). */
export function openSettingsMenu(): void {
    if (closeMenu) {
        return
    }
    const settings = DH2_SETTINGS.filter((s) => !s.dh2Only || !isDh1())
    const groups = SETTING_GROUPS.filter((g) => settings.some((s) => s.group === g))
    if (!groups.includes(group)) {
        group = groups[0]
    }

    const overlay = box(document.body, { position: 'fixed', inset: '0', zIndex: '20000' })
    overlay.id = 'dh2Settings'
    const panel = box(overlay, {
        position: 'absolute',
        left: `${Math.max(0, Math.trunc((window.innerWidth - WIDTH) / 2))}px`,
        top: `${Math.max(0, Math.trunc((window.innerHeight - 424) / 2))}px`,
        width: `${WIDTH}px`,
        boxSizing: 'border-box',
        padding: '14px 16px',
        background: '#0c0c08',
        border: '2px solid #6c5c20',
        boxShadow: '0 0 0 2px #000, 0 6px 24px #000',
        userSelect: 'none',
    })
    makePanelDraggable(panel, 'settings')

    const head = box(panel, { display: 'flex', justifyContent: 'space-between', marginBottom: '12px' })
    new FoText(font3, isDh1() ? 'DH1 SETTINGS' : 'DH2 SETTINGS', CE_COLOR.label).appendTo(head)
    const files = box(head, { display: 'flex', gap: '6px' })
    const tabs = box(panel, { display: 'flex', gap: '4px', marginBottom: '8px' })
    const rows = box(panel, { height: `${ROWS * ROW_H}px` })
    const help = box(panel, { height: '56px', borderTop: BORDER, paddingTop: '8px', boxSizing: 'border-box' })
    const foot = box(panel, { display: 'flex', gap: '6px', marginTop: '8px' })

    const showHelp = (...lines: string[]) => {
        font1.onLoad(() => {
            help.replaceChildren()
            for (const line of lines.flatMap(wrap)) {
                new FoText(font1, line, CE_COLOR.green).appendTo(box(help, { height: '14px', lineHeight: '0' }))
            }
        })
    }
    const drawTabs = () => {
        tabs.replaceChildren()
        for (const g of groups) {
            button(
                tabs,
                g,
                () => {
                    group = g
                    redraw()
                },
                g === group ? CE_COLOR.highlight : CE_COLOR.label,
            )
        }
    }
    const drawRow = (s: Dh2Setting) => {
        const value = s.get()
        const row = box(rows, { display: 'flex', alignItems: 'center', height: `${ROW_H}px` })
        new FoText(font1, s.label, CE_COLOR.label).appendTo(box(row, { flex: '1', lineHeight: '0' }))
        // whose setting it is; one that both share is just the default
        const side =
            s.dh2 === s.ce ? (value === s.ce ? 'DH2 + CE' : '') : value === s.ce ? 'CE' : value === s.dh2 ? 'DH2' : ''
        new FoText(font1, side, value === s.ce ? CE_COLOR.tagged : CE_COLOR.dialog).appendTo(
            box(row, { width: '80px', lineHeight: '0' }),
        )
        const text = s.choices.find(([v]) => v === value)?.[1] ?? value
        const btn = button(
            row,
            text,
            () => {
                changeDh2Settings({ [s.key]: nextChoice(s) })
                refreshGame()
                redraw()
                showHelp(s.help, s.when ?? '')
            },
            s.color?.(value) ?? CE_COLOR.green,
        )
        btn.dataset.setting = s.key
        Object.assign(btn.style, { width: '130px', padding: '4px 9px' })
        row.onmouseenter = () => showHelp(s.help, s.when ?? '')
    }
    const redraw = () => {
        drawTabs()
        rows.replaceChildren()
        settings.filter((s) => s.group === group).forEach(drawRow)
        showHelp('Click a value to change it. Changes are kept in this browser.')
    }
    const all = (change: () => void) => () => {
        change()
        refreshGame()
        redraw()
    }

    const fileName = `${gameStorageName('dh2_settings')}.cfg`
    const exportButton = button(files, 'EXPORT', () => {
        downloadText(exportDh2Settings(settings), fileName)
        showHelp(`Saved as ${fileName} in your downloads.`)
    })
    exportButton.onmouseenter = () => showHelp('Save all settings of this menu as a file.')
    const importButton = button(files, 'IMPORT', () => {
        pickTextFile(
            (text) => {
                const { taken, bad } = importDh2Settings(text)
                if (!closeMenu) {
                    return // closed while the file was read
                }
                refreshGame()
                redraw()
                showHelp(
                    taken ? `${taken} settings imported.` : 'No DarkHarold2 settings in this file.',
                    bad.length ? `Not understood: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ' ...' : ''}` : '',
                )
            },
            () => showHelp('The file could not be read.'),
        )
    })
    importButton.onmouseenter = () => showHelp('Load settings from an exported file or a fallout2.cfg.')

    button(
        foot,
        'ALL DH2',
        all(() => changeDh2Settings(presetValues('dh2', settings))),
    )
    button(
        foot,
        'ALL ORIGINAL (CE)',
        all(() => changeDh2Settings(presetValues('ce', settings))),
    )
    button(foot, isDh1() ? 'RESET TO FALLOUT.CFG' : 'RESET TO FALLOUT2.CFG', all(resetDh2Settings))
    box(foot, { flex: '1' })
    button(foot, 'DONE', () => closeMenu?.())
    redraw()

    // like CE's modal windows (hotkeys.ts showPause): the map stands still, no key reaches the game
    const before = uiState.uiMode
    uiState.uiMode = UIMode.dialog
    const onKey = (e: KeyboardEvent) => {
        if (/^F1[12]$/.test(e.key) || e.ctrlKey || e.metaKey) {
            return // the browser's own (its own full screen, developer tools)
        }
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'Escape' || e.key === 'Enter' || isSettingsKey(e)) {
            click()
            closeMenu?.()
        }
    }
    window.addEventListener('keydown', onKey, true)
    closeMenu = () => {
        closeMenu = null
        window.removeEventListener('keydown', onKey, true)
        overlay.remove()
        uiState.uiMode = before
    }
}
