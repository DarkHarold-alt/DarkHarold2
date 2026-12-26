// src/engineFixes.ts: [dh2] engine_fixes=sfall, the bug fixes sfall makes beyond CE (wiki/rp_fixes.md).
// Expected values from sfall's own code, which is the reference for these fixes (CE lacks them):
// sfall/Modules/BugFixes.cpp op_dialogue_reaction_hook, scripts_tile_is_visible_hack.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Config } from '../js/config.js'
import { engineFixes, hexBoxOnScreen, sfallDialogueReaction } from '../js/engineFixes.js'

test('engine_fixes is off by default (CE) and on with sfall', () => {
    assert.equal(Config.engine.engineFixes, 'ce')
    assert.equal(engineFixes(), false)
    Config.engine.engineFixes = 'sfall'
    assert.equal(engineFixes(), true)
    Config.engine.engineFixes = 'ce'
})

test('dialogue_reaction: below 4 good (-1), 4 neutral (0), above bad (1)', () => {
    assert.equal(sfallDialogueReaction(1), -1)
    assert.equal(sfallDialogueReaction(3), -1)
    assert.equal(sfallDialogueReaction(4), 0)
    assert.equal(sfallDialogueReaction(5), 1)
    assert.equal(sfallDialogueReaction(7), 1)
})

test('tile_is_visible: the 32x16 hex box overlaps the view', () => {
    // view 0..639 × 0..479
    assert.equal(hexBoxOnScreen(0, 0, 0, 0, 640, 480), true)
    assert.equal(hexBoxOnScreen(-31, -15, 0, 0, 640, 480), true) // its last pixel is on screen
    assert.equal(hexBoxOnScreen(-32, 0, 0, 0, 640, 480), false)
    assert.equal(hexBoxOnScreen(0, -16, 0, 0, 640, 480), false)
    assert.equal(hexBoxOnScreen(639, 479, 0, 0, 640, 480), true)
    assert.equal(hexBoxOnScreen(640, 0, 0, 0, 640, 480), false)
    assert.equal(hexBoxOnScreen(0, 480, 0, 0, 640, 480), false)
})
