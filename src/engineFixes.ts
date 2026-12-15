// [dh2] engine_fixes=sfall: the engine bug fixes sfall makes and CE does not (sfall
// Modules/BugFixes.cpp BugFixes::init). Each place that applies one tests engineFixes() and names
// its row in wiki/rp_fixes.md 2.1. Off by default: DH2 follows CE (CLAUDE.md). Kept free of game
// imports so the formula modules and tests can use it.

import { Config } from './config.js'

/** True when [dh2] engine_fixes=sfall: apply sfall's bug fixes beyond CE. */
export function engineFixes(): boolean {
    return Config.engine.engineFixes === 'sfall'
}

/** dialogue_reaction's script value as sfall passes it on (BugFixes.cpp op_dialogue_reaction_hook):
 *  below the neutral fidget 4 → -1 (good), 4 → 0, above → 1 (bad), _talk_to_critter_reacts' range. */
export function sfallDialogueReaction(value: number): number {
    return value < 4 ? -1 : value === 4 ? 0 : 1
}

/** tile_is_visible as sfall tests it (BugFixes.cpp scripts_tile_is_visible_hack): the hex's 32×16 box
 *  from its top-left (left, top) overlaps the view rectangle (rect_inside_bound against scr_size). */
export function hexBoxOnScreen(
    left: number,
    top: number,
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number,
): boolean {
    return left + 31 >= viewX && left < viewX + viewW && top + 15 >= viewY && top < viewY + viewH
}
