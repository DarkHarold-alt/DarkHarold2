// The buttons at the top right of the screen (DH2 addition): Settings (F2) and Fullscreen (F5), and the
// fullscreen key itself, which works in every window. [dh2] screen_buttons=0 hides both; the keys stay.

import { addSettingsChangedListener } from './actionLog.js'
import { Config } from './config.js'
import globalState from './globalState.js'
import { isFullscreenKey } from './keyBindings.js'
import { uiState } from './state/uiState.js'
import { world } from './state/world.js'
import { isMainMenuVisible } from './uiMainMenu.js'
import { UIMode } from './uiMode.js'
import { openSettingsMenu } from './uiSettingsMenu.js'

function toggleFullscreen(): void {
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
    } else {
        document.documentElement.requestFullscreen().catch(() => {})
    }
}

/** Where F2 opens the menu: the main menu, or the map outside other windows and the others' turns. */
function settingsAllowed(): boolean {
    if (globalState.isLoading || globalState.isInitializing) {
        return false
    }
    if (isMainMenuVisible()) {
        return true
    }
    const mode = uiState.uiMode
    return (
        !!world.gMap &&
        !uiState.gameUIDisabled &&
        (mode === UIMode.none || mode === UIMode.useSkill) &&
        (!world.inCombat || !!world.combat?.inPlayerTurn)
    )
}

/** Show or hide the buttons as the settings say (also once fallout2.cfg is read). */
export function updateScreenButtons(): void {
    const box = document.getElementById('screenButtons')
    const full = document.getElementById('fullscreenBtn')
    if (box) {
        box.style.display = Config.ui.screenButtons ? '' : 'none'
    }
    const fps = document.getElementById('fpsOverlay')
    if (fps) {
        fps.style.top = Config.ui.screenButtons ? '38px' : '' // below the buttons
    }
    if (full) {
        const on = !!document.fullscreenElement
        full.textContent = on ? 'Exit Fullscreen (F5)' : 'Fullscreen (F5)'
        // [dh2] fullscreen_exit_button=0: no button in fullscreen (F5 or Esc leaves it)
        full.style.display = on && !Config.ui.fullscreenExitButton ? 'none' : ''
    }
}

export function installScreenButtons(): void {
    const onClick = (id: string, action: () => void) => {
        const btn = document.getElementById(id)
        btn?.addEventListener('click', () => {
            btn.blur() // else Space / Enter (end turn, end combat) would press it again
            action()
        })
    }
    onClick('fullscreenBtn', toggleFullscreen)
    onClick('settingsBtn', () => {
        if (settingsAllowed()) {
            openSettingsMenu()
        }
    })
    document.addEventListener('fullscreenchange', updateScreenButtons)
    addSettingsChangedListener(updateScreenButtons)
    updateScreenButtons()

    // first in line (capture, at boot), so no window takes F5 as one of its keys
    window.addEventListener(
        'keydown',
        (e) => {
            if (isFullscreenKey(e)) {
                e.preventDefault() // the browser's reload
                e.stopImmediatePropagation()
                if (!e.repeat) {
                    toggleFullscreen()
                }
            } else if (e.key === 'F5' && e.shiftKey && !e.ctrlKey && !e.metaKey) {
                e.preventDefault() // load game: never the browser's reload, which would lose the game
            }
        },
        true,
    )
}
