// Copyright 2026 DarkHarold2 contributors
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// Fills uiPort (uiPort.ts) with the UI windows. Imported first thing by main.ts.
import {
    uiAddDialogueOption,
    uiBarterMode,
    uiCalledShot,
    uiCloseCalledShot,
    uiCloseWorldMap,
    uiEndButtonsGreenLights,
    uiEndButtonsRedLights,
    uiEndCombat,
    uiEndDialogue,
    uiHideCombatHover,
    uiLoot,
    uiSetDialogueReply,
    uiShowCombatHover,
    uiStartCombat,
    uiWhenCombatPanelOpen,
    uiStartDialogue,
    uiWorldMap,
    uiWorldMapShowArea,
} from './ui.js'
import { openAutomap } from './uiAutomap.js'
import { applyArmorArt } from './uiInventory/dragdrop.js'
import { uiSteal } from './uiSteal.js'
import { uiPort, type UiPort } from './uiPort.js'
import { uiCloseBarterForLoad } from './uiBarter.js'
import { uiEndLoot } from './uiLoot.js'
import { closeAllPanels } from './uiPanels.js'
import { uiState } from './state/uiState.js'
import { UIMode } from './uiMode.js'

// A load closes the game's windows first (known_bugs CA320). CE needs no such step: its load screen
// opens from the map's key handler, the main menu or the options menu (loadsave.cc lsgLoadGame), each
// reached only after every other window's own loop has returned. DH2's load can come with a window
// still open (the dev console, the agent, a script-driven test); the window's mode stayed behind and
// the map took no clicks or keys, and no map transition ran, until a reload.
function uiCloseWindowsForLoad(): void {
    const m = uiState.uiMode
    if (m === UIMode.barter) {
        uiCloseBarterForLoad()
    }
    if (m === UIMode.barter || m === UIMode.dialogue) {
        uiEndDialogue()
    }
    if (m === UIMode.loot) {
        uiEndLoot()
    }
    if (m === UIMode.calledShot) {
        uiCloseCalledShot()
    }
    if (m === UIMode.inventory || m === UIMode.pipBoy || m === UIMode.automap || m === UIMode.char) {
        closeAllPanels()
    }
}

const impl: UiPort = {
    applyArmorArt,
    openAutomap,
    uiAddDialogueOption,
    uiBarterMode,
    uiCalledShot,
    uiCloseCalledShot,
    uiCloseWindowsForLoad,
    uiCloseWorldMap,
    uiEndButtonsGreenLights,
    uiEndButtonsRedLights,
    uiEndCombat,
    uiEndDialogue,
    uiHideCombatHover,
    uiLoot,
    uiSetDialogueReply,
    uiShowCombatHover,
    uiStartCombat,
    uiWhenCombatPanelOpen,
    uiStartDialogue,
    uiSteal,
    uiWorldMap,
    uiWorldMapShowArea,
}
Object.assign(uiPort, impl)
