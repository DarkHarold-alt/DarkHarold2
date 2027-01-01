// The settings menu's entries (F2, src/uiSettingsMenu.ts): the [dh2] switches a player may want to
// change while playing, each with its DH2 and its CE value. The values are fallout2.cfg's own
// strings (applyDh2 in fallout2Cfg.ts reads them), `get` gives the one Config has now. A DH2
// addition: CE has no such window. Left out on purpose: the switches without a DH2 / CE difference
// that are only developer aids (debug_overlay, script_backend, walk_model, scroll_bounds, ...),
// which stay in fallout2.cfg. Kept free of game imports (test/dh2Settings.test.mjs).

import { Config } from '../config.js'
import { OUTLINE_COLORS, outlineCss } from '../outlineColors.js'

export type SettingGroup = 'Saves' | 'Controls' | 'Interface' | 'Graphics' | 'Combat' | 'Gameplay' | 'World map'
export const SETTING_GROUPS: readonly SettingGroup[] = [
    'Saves',
    'Controls',
    'Interface',
    'Graphics',
    'Combat',
    'Gameplay',
    'World map',
]

export interface Dh2Setting {
    /** the [dh2] key */
    key: string
    group: SettingGroup
    label: string
    /** what it does, shown at the bottom of the menu */
    help: string
    /** DH2's default and CE's setting (the same: CE's is the default, the others are extras) */
    dh2: string
    ce: string
    /** [value, text] in the order a click goes through them */
    choices: readonly (readonly [string, string])[]
    get: () => string
    /** the value's text in its own colour */
    color?: (value: string) => string
    /** when it takes effect, if not at once */
    when?: string
    /** DH2 only: Fallout 1's world map (src/worldmap/fo1/) does not read it */
    dh2Only?: boolean
}

const flag = (on: boolean): string => (on ? '1' : '0')
const ON_OFF = [
    ['1', 'On'],
    ['0', 'Off'],
] as const
const COLORS = Object.keys(OUTLINE_COLORS).map((c) => [c, c[0].toUpperCase() + c.slice(1)] as const)
const NEXT_MAP = 'From the next map on.'

export const DH2_SETTINGS: readonly Dh2Setting[] = [
    // ── Saves ──
    {
        key: 'record_actions',
        group: 'Saves',
        label: 'Record every action',
        help: 'Test tool: saves keep every action you made, for replays and bug reports, and grow with play time. Off: smaller saves.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.engine.recordActions),
        when: 'Off: at once. On: from the next load or new game.',
    },
    {
        key: 'autosave_minutes',
        group: 'Saves',
        label: 'Autosave',
        help: 'A save named AUTOSAVE, overwritten every few minutes of play at a quiet moment.',
        dh2: '5',
        ce: '0',
        choices: [
            ['0', 'Off'],
            ['5', '5 minutes'],
            ['10', '10 minutes'],
            ['15', '15 minutes'],
            ['30', '30 minutes'],
        ],
        get: () => String(Config.engine.autosaveMinutes),
    },
    {
        key: 'save_slots',
        group: 'Saves',
        label: 'Save slots',
        help: 'Any number of saves, with DELETE, or the original ten slots.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'Unlimited'],
            ['ce', 'Ten'],
        ],
        get: () => Config.ui.saveSlots,
    },
    {
        key: 'save_text',
        group: 'Saves',
        label: 'Save description',
        help: 'How the description is written while you type it.',
        dh2: 'center',
        ce: 'ce',
        choices: [
            ['center', 'Centred'],
            ['ce', 'Left-aligned'],
        ],
        get: () => Config.ui.saveText,
    },

    // ── Controls ──
    {
        key: 'mouse_mode',
        group: 'Controls',
        label: 'Mouse clicks',
        help: 'DH2: a move click also uses or attacks, an arrow click opens the action menu. Original: hold the button for the menu.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'DH2'],
            ['ce', 'Original'],
        ],
        get: () => Config.ui.mouseMode,
    },
    {
        key: 'mouse_wheel',
        group: 'Controls',
        label: 'Mouse wheel',
        help: 'The wheel zooms the map or scrolls it.',
        dh2: 'zoom',
        ce: 'ce',
        choices: [
            ['zoom', 'Zoom'],
            ['ce', 'Scroll'],
        ],
        get: () => Config.ui.mouseWheel,
    },
    {
        key: 'scroll_mode',
        group: 'Controls',
        label: 'Map scrolling',
        help: 'Smooth scrolling, or the original 32 x 24 pixel steps.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'Smooth'],
            ['ce', 'Steps'],
        ],
        get: () => Config.ui.scrollMode,
    },
    {
        key: 'scroll_edge',
        group: 'Controls',
        label: 'Scroll border',
        help: 'How close to the edge of the screen the mouse starts scrolling.',
        dh2: '10',
        ce: '0',
        choices: [
            ['0', 'Screen edge'],
            ['10', '10 pixels'],
            ['20', '20 pixels'],
        ],
        get: () => String(Config.ui.scrollPadding),
    },
    {
        key: 'scroll_return',
        group: 'Controls',
        label: 'Free a stuck view',
        help: 'A view behind a scroll blocker may move back toward the player.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.scrollReturn),
    },
    {
        key: 'talk_mode',
        group: 'Controls',
        label: 'Talking',
        help: 'Walk up to people first, or talk from where you stand when they are near and in sight.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'Walk up first'],
            ['ce', 'From a distance'],
        ],
        get: () => Config.engine.talkMode,
    },
    {
        key: 'elevator_use',
        group: 'Controls',
        label: 'Use on elevators',
        help: 'A Use action on elevators walks you in. Off: only stepping in works.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.elevatorUse),
    },

    // ── Interface ──
    {
        key: 'drag_windows',
        group: 'Interface',
        label: 'Movable windows',
        help: 'Drag windows by their background. Off: they stay in place.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.dragWindows),
    },
    {
        key: 'inventory_drag_drop',
        group: 'Interface',
        label: 'Drop items by dragging',
        help: 'An item dragged out of the inventory window is dropped. Off: only with the Drop action.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.inventoryDragDrop),
    },
    {
        key: 'fps_overlay',
        group: 'Interface',
        label: 'Frame rate display',
        help: 'The fps counter at the edge of the screen.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.showFPS),
    },
    {
        key: 'screen_buttons',
        group: 'Interface',
        label: 'Settings and Fullscreen buttons',
        help: 'The two buttons at the top right of the screen. Off: use the keys, F2 for this menu and F5 for full screen.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.screenButtons),
    },
    {
        key: 'menu_text',
        group: 'Interface',
        label: 'Main menu text',
        help: 'The colour of the main menu buttons.',
        dh2: 'white',
        ce: 'ce',
        choices: [
            ['white', 'White'],
            ['ce', 'Yellow'],
        ],
        get: () => Config.ui.menuText,
        when: 'After reloading the page.',
    },
    {
        key: 'barter_running_item',
        group: 'Interface',
        label: 'Refused barter items',
        help: 'Offering a burning flare or an armed explosive: the merchant says why not, or gives the usual refusal.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'Say why'],
            ['ce', 'Usual refusal'],
        ],
        get: () => Config.engine.barterRunningItem,
    },

    // ── Graphics ──
    {
        key: 'day_night_cycle',
        group: 'Graphics',
        label: 'Day and night light',
        help: 'The light changes smoothly over the day, or only when a map script sets it.',
        dh2: '1',
        ce: '0',
        choices: [
            ['1', 'Smooth'],
            ['0', 'Map scripts'],
        ],
        get: () => flag(Config.engine.dayNightCycle),
    },
    {
        key: 'light_dim',
        group: 'Graphics',
        label: 'Darker nights',
        help: 'How much darker the dark is drawn. The picture only: hit chances do not change.',
        dh2: '5',
        ce: '0',
        choices: [
            ['0', 'Off'],
            ['5', '5 %'],
            ['10', '10 %'],
            ['15', '15 %'],
        ],
        get: () => String(Config.engine.lightDim),
    },
    {
        key: 'light_shading',
        group: 'Graphics',
        label: 'Shading',
        help: "The original's moody shading in the dark, or an even and brighter one.",
        dh2: 'ce',
        ce: 'ce',
        choices: [
            ['ce', 'Original'],
            ['smooth', 'Even'],
        ],
        get: () => Config.engine.lightShading,
    },
    {
        key: 'egg_mode',
        group: 'Graphics',
        label: 'See-through walls',
        help: 'Which walls turn transparent around the player.',
        dh2: 'dh2-egg',
        ce: 'ce-egg',
        choices: [
            ['dh2-egg', 'DH2'],
            ['ce-egg', 'Original'],
        ],
        get: () => Config.ui.eggMode,
    },
    {
        key: 'object_sort',
        group: 'Graphics',
        label: 'Draw order',
        help: 'DH2 draws a wall before the other objects on its tile.',
        dh2: 'ce-dh2',
        ce: 'ce',
        choices: [
            ['ce-dh2', 'Walls first'],
            ['ce', 'Original'],
        ],
        get: () => Config.engine.objectSort,
    },
    {
        key: 'elevation_fade',
        group: 'Graphics',
        label: 'Fade between floors',
        help: 'A short fade from black on stairs, ladders and elevators.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.elevationFade),
    },
    {
        key: 'stand_offset',
        group: 'Graphics',
        label: 'Armed critters standing',
        help: 'Original: they shift a few pixels after their first idle animation. DH2: no shift.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'No shift'],
            ['ce', 'Original'],
        ],
        get: () => Config.engine.standOffset,
        when: NEXT_MAP,
    },
    {
        key: 'ladder_down',
        group: 'Graphics',
        label: 'Climbing down ladders',
        help: 'Show the climb at the bottom of a ladder, or arrive standing.',
        dh2: 'climb',
        ce: 'ce',
        choices: [
            ['climb', 'Climb'],
            ['ce', 'Arrive standing'],
        ],
        get: () => Config.ui.ladderDown,
    },

    // ── Combat ──
    {
        key: 'combat_start',
        group: 'Combat',
        label: 'Start of combat',
        help: 'The first blow lands while the combat panel opens, or after it.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'At once'],
            ['ce', 'After the panel'],
        ],
        get: () => Config.engine.combatStart,
    },
    {
        key: 'combat_outline',
        group: 'Combat',
        label: 'Who gets an outline',
        help: 'DH2: everyone. Original: who is in your line of fire, dimmer who is near but hidden. When: Target Highlight in the Preferences.',
        dh2: 'dh2',
        ce: 'ce',
        choices: [
            ['dh2', 'DH2'],
            ['ce', 'Original'],
        ],
        get: () => Config.ui.combatOutline,
    },
    {
        key: 'outline_enemy',
        group: 'Combat',
        label: 'Enemies',
        help: 'The colour of hostile critters.',
        dh2: 'red',
        ce: 'ce',
        choices: [['ce', 'Original'], ...COLORS],
        get: () => Config.ui.outlineEnemy,
        color: (v) => outlineCss(v),
    },
    {
        key: 'outline_neutral',
        group: 'Combat',
        label: 'Neutrals',
        help: 'The colour of critters that are not hostile. The original has none for them.',
        dh2: 'blue',
        ce: 'blue',
        choices: COLORS,
        get: () => Config.ui.outlineNeutral,
        color: (v) => outlineCss(v),
    },
    {
        key: 'outline_ally',
        group: 'Combat',
        label: 'Allies',
        help: 'The colour of your companions.',
        dh2: 'green',
        ce: 'ce',
        choices: [['ce', 'Original'], ...COLORS],
        get: () => Config.ui.outlineAlly,
        color: (v) => outlineCss(v, true),
    },
    {
        key: 'outline_fill',
        group: 'Combat',
        label: 'Colour over the sprite',
        help: 'How strongly the colour covers the figure. Off: only the outline, as in the original.',
        dh2: '35',
        ce: '0',
        choices: [
            ['0', 'Off'],
            ['10', '10 %'],
            ['20', '20 %'],
            ['35', '35 %'],
            ['50', '50 %'],
            ['75', '75 %'],
        ],
        get: () => String(Math.round(Config.ui.outlineFillAlpha * 100)),
    },
    {
        key: 'outline_through_walls',
        group: 'Combat',
        label: 'Sprite through walls',
        help: 'Behind a wall you see the whole figure in its colour. Off: only its outline, as in the original.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.outlineThroughWalls),
    },
    {
        key: 'outline_border',
        group: 'Combat',
        label: 'Outline strength',
        help: 'How solid the line around the figure is.',
        dh2: '50',
        ce: '100',
        choices: [
            ['0', 'Off'],
            ['25', '25 %'],
            ['50', '50 %'],
            ['75', '75 %'],
            ['100', '100 %'],
        ],
        get: () => String(Math.round(Config.ui.outlineBorderAlpha * 100)),
    },
    {
        key: 'outline_shimmer',
        group: 'Combat',
        label: 'Flickering outline',
        help: 'The outline flickers like fire, as in the original. Off: one steady colour.',
        dh2: '1',
        ce: '1',
        choices: ON_OFF,
        get: () => flag(Config.ui.outlineShimmer),
    },

    // ── Gameplay ──
    {
        key: 'script_fixes',
        group: 'Gameplay',
        label: 'Script bug fixes',
        help: 'Repairs a few bugs in the original scripts. A save made with the other setting warns when you load it.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.scripting.scriptFixes),
    },
    {
        key: 'engine_fixes',
        group: 'Gameplay',
        label: 'sfall engine fixes',
        help: 'Fixes for bugs of the original engine, from sfall. The Unofficial Patch and the Restoration Project expect them.',
        dh2: 'ce',
        ce: 'ce',
        choices: [
            ['ce', 'Off'],
            ['sfall', 'On'],
        ],
        get: () => Config.engine.engineFixes,
    },
    {
        key: 'damage_formula',
        group: 'Gameplay',
        label: 'Damage formula',
        help: "The original's, or one of the Glovz and YAAM ammo mods.",
        dh2: 'vanilla',
        ce: 'vanilla',
        choices: [
            ['vanilla', 'Original'],
            ['glovz', 'Glovz'],
            ['glovz_tweak', 'Glovz tweaked'],
            ['yaam', 'YAAM'],
        ],
        get: () => ({ 0: 'vanilla', 1: 'glovz', 2: 'glovz_tweak', 5: 'yaam' })[Config.combat.damageCalculationType],
    },
    {
        key: 'party_placement',
        group: 'Gameplay',
        label: 'Companions arrive',
        help: 'Next to you, or up to 8 hexes away as in the original.',
        dh2: 'near',
        ce: 'ce',
        choices: [
            ['near', 'Next to you'],
            ['ce', 'Original'],
        ],
        get: () => Config.ui.partyPlacement,
    },
    {
        key: 'walk_limit',
        group: 'Gameplay',
        label: 'Stop at the map border',
        help: 'Nobody walks past the black border around a map.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.walkLimitToBorder),
    },

    // ── World map (Fallout 2's) ──
    {
        key: 'encounter_rate',
        group: 'World map',
        label: 'Random encounters',
        help: 'How often they happen, compared with the original chance.',
        dh2: '100',
        ce: '100',
        choices: [
            ['50', 'Half'],
            ['100', 'Original'],
            ['200', 'Double'],
        ],
        get: () => String(Config.engine.encounterRate),
        dh2Only: true,
    },
    {
        key: 'encounter_interval',
        group: 'World map',
        label: 'Encounter rolls',
        help: 'One roll per 24 game hours of walking, or per 1.5 seconds of real time.',
        dh2: '24',
        ce: '0',
        choices: [
            ['24', 'Game time'],
            ['0', 'Real time'],
        ],
        get: () => String(Config.engine.encounterInterval),
        dh2Only: true,
    },
    {
        key: 'worldmap_fps',
        group: 'World map',
        label: 'Travel speed',
        help: 'A fixed number of steps a second, or one step a frame.',
        dh2: '30',
        ce: '0',
        choices: [
            ['30', '30 a second'],
            ['60', '60 a second'],
            ['0', 'Frame rate'],
        ],
        get: () => String(Config.engine.worldmapFps),
        dh2Only: true,
    },
    {
        key: 'worldmap_entry',
        group: 'World map',
        label: 'Arriving in a town',
        help: "At the map's exit to the world map, or at its start position.",
        dh2: 'exit',
        ce: 'ce',
        choices: [
            ['exit', 'At the exit'],
            ['ce', 'Map start'],
        ],
        get: () => Config.ui.worldmapEntry,
        dh2Only: true,
    },
    {
        key: 'car_marker',
        group: 'World map',
        label: 'Mark a car left behind',
        help: 'A car left in an encounter map gets a circle on the world map.',
        dh2: '1',
        ce: '0',
        choices: ON_OFF,
        get: () => flag(Config.ui.carMarker),
        dh2Only: true,
    },
]

/** The choice a click on `setting` goes to (a value from fallout2.cfg that is none of them: the first). */
export function nextChoice(setting: Dh2Setting): string {
    const at = setting.choices.findIndex(([v]) => v === setting.get())
    return setting.choices[(at + 1) % setting.choices.length][0]
}

/** What a preset button sets. ALL DH2 leaves the action recorder alone: it is a test tool that makes
 *  saves grow, not part of how DH2 plays, so it is only ever turned on by its own switch. */
export function presetValues(preset: 'dh2' | 'ce', settings = DH2_SETTINGS): { [key: string]: string } {
    const out: { [key: string]: string } = {}
    for (const s of settings) {
        if (preset === 'dh2' && s.key === 'record_actions') {
            continue
        }
        out[s.key] = s[preset]
    }
    return out
}
