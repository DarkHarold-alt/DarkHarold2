// The settings menu (F2, a DH2 addition: CE has no such window and no [dh2] section, so there is no CE
// function to cite). Checked: every entry against Config's defaults, ceProfile.ts CE_PROFILE and what
// applyDh2 makes of its values; what is stored; and the F2 key beside CE's volume down
// (fallout2-ce game.cc gameHandleKey KEY_F2).
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const storage = new Map()
globalThis.localStorage = {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
}
const { DH2_SETTINGS, SETTING_GROUPS, nextChoice, presetValues } = await import('../js/uiOptions/dh2SettingsTable.js')
const { CE_PROFILE } = await import('../js/uiOptions/ceProfile.js')
const { applyDh2 } = await import('../js/uiOptions/fallout2Cfg.js')
const { loadDh2Settings, changeDh2Settings, resetDh2Settings } = await import('../js/uiOptions/dh2Settings.js')
const { addSettingsChangedListener } = await import('../js/actionLog.js')
const { applyKeysSection, isSettingsKey, resetGameKeys, translateGameKey } = await import('../js/keyBindings.js')
const { setGame } = await import('../js/gameProfile.js')

const get = (key) => DH2_SETTINGS.find((s) => s.key === key).get()
const defaults = Object.fromEntries(DH2_SETTINGS.map((s) => [s.key, s.get()])) // Config untouched yet

beforeEach(() => {
    storage.clear()
    applyDh2(defaults)
    loadDh2Settings()
    resetGameKeys()
})

test("each entry's DH2 value is Config's default, its CE value the CE profile's", () => {
    for (const s of DH2_SETTINGS) {
        assert.equal(defaults[s.key], s.dh2, s.key)
        assert.equal(s.ce, CE_PROFILE[s.key] ?? s.dh2, s.key)
        assert.ok(SETTING_GROUPS.includes(s.group), s.key)
    }
    assert.equal(new Set(DH2_SETTINGS.map((s) => s.key)).size, DH2_SETTINGS.length)
})

test('the CE profile switches missing from the menu are those DH2 already has as CE', () => {
    const missing = Object.keys(CE_PROFILE).filter((k) => !DH2_SETTINGS.some((s) => s.key === k))
    assert.deepEqual(missing, ['anim_offset_model'])
})

test('applyDh2 takes every choice, and clicking goes through them all', () => {
    for (const s of DH2_SETTINGS) {
        const seen = new Set()
        for (let i = 0; i < s.choices.length; i++) {
            const next = nextChoice(s)
            applyDh2({ [s.key]: next })
            assert.equal(s.get(), next, s.key)
            seen.add(next)
        }
        assert.equal(seen.size, s.choices.length, s.key)
        assert.ok(seen.has(s.dh2) && seen.has(s.ce), s.key)
    }
})

test('a value outside the choices (fallout2.cfg) goes to the first one', () => {
    applyDh2({ autosave_minutes: '7' })
    assert.equal(nextChoice(DH2_SETTINGS.find((s) => s.key === 'autosave_minutes')), '0')
})

test('changes are stored and go on top of fallout2.cfg at the next start; reset is the file again', () => {
    applyDh2({ mouse_mode: 'ce' }) // the file
    loadDh2Settings()
    changeDh2Settings({ record_actions: '0', mouse_mode: 'dh2' })
    assert.deepEqual(JSON.parse(storage.get('dh2_settings')), { record_actions: '0', mouse_mode: 'dh2' })

    applyDh2({ ...defaults, mouse_mode: 'ce' }) // the next start
    loadDh2Settings()
    assert.equal(get('record_actions'), '0')
    assert.equal(get('mouse_mode'), 'dh2')

    resetDh2Settings()
    assert.equal(get('record_actions'), '1')
    assert.equal(get('mouse_mode'), 'ce')
    assert.equal(storage.has('dh2_settings'), false)
})

test('broken or foreign stored values are ignored', () => {
    for (const raw of ['{', 'null', '[]', '{"mouse_mode":1,"script_backend":"vm","talk_mode":"x"}']) {
        storage.set('dh2_settings', raw)
        loadDh2Settings()
        assert.equal(get('mouse_mode'), 'dh2')
        assert.equal(get('talk_mode'), 'dh2')
    }
})

test('DH1 stores its own', () => {
    setGame('dh1')
    try {
        changeDh2Settings({ drag_windows: '0' })
        assert.deepEqual([...storage.keys()], ['dh2_settings-dh1'])
    } finally {
        setGame('dh2')
    }
})

test('presets: CE turns the recorder off, DH2 does not turn it back on', () => {
    changeDh2Settings(presetValues('ce'))
    for (const s of DH2_SETTINGS) assert.equal(s.get(), s.ce, s.key)
    changeDh2Settings(presetValues('dh2'))
    for (const s of DH2_SETTINGS) assert.equal(s.get(), s.key === 'record_actions' ? '0' : s.dh2, s.key)
})

test('a change is announced after Config has it (the recorder stops on it)', () => {
    let seen
    const remove = addSettingsChangedListener(() => (seen = get('record_actions')))
    changeDh2Settings({ record_actions: '0' })
    remove()
    assert.equal(seen, '0')
})

const press = (key, mods = {}) => isSettingsKey({ key, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods })

test('F2 opens the menu, Shift+F2 stays volume down; [keys] dh2_settings= moves it', () => {
    assert.equal(press('F2'), true)
    assert.equal(press('F2', { shiftKey: true }), false)
    assert.equal(translateGameKey('F2'), 'F2')
    applyKeysSection({ volume_down: 'f2' }) // the template's own line
    assert.equal(press('F2'), true)
    assert.deepEqual(applyKeysSection({ dh2_settings: 'f9' }), [])
    assert.equal(press('F9'), true)
    assert.equal(press('F2'), false)
    assert.deepEqual(applyKeysSection({ dh2_settings: 'nokey' }), ['dh2_settings=nokey'])
})

test('another action put on F2 keeps it', () => {
    applyKeysSection({ volume_down: 'f9', inventory: 'f2' })
    assert.equal(press('F2'), false)
})
