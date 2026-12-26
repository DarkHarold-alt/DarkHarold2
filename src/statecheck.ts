// In-page part of tools/statecheck.mjs (npm run statecheck): leftover state and late callbacks around
// state transitions — the end of a combat, death, a load, a map change, a drag and drop, closing a
// window. DH2 test tooling, no CE counterpart; the invariants are CE's: after
//   - combat.cc _combat_over / combatReset: no combat state outside combat (no turn, no AI turn
//     state, combat input on, the dude's turn flags gone);
//   - queue.cc _queue_leaving_map / queueExit: no event for an object that is not in the game;
//   - a window's own loop returning (CE runs each window as a modal loop): no UI mode or blocker
//     left without its window;
//   - the main loop going on: frames run, game time passes outside combat.
// tools/statecheck.mjs drives the scenarios (dh2agent, the mouse) and calls stateProbe() after each.

import { world } from './state/world.js'
import { uiState } from './state/uiState.js'
import { view } from './state/view.js'
import globalState from './globalState.js'
import { heart } from './heart.js'
import { Critter, Obj } from './object.js'
import { createObjectWithPID } from './object/factories.js'
import { Combat, isCombatActive } from './combat.js'
import { ActionPoints } from './combat.js'
import * as Scripting from './scripting.js'
import { scriptingState } from './scripting.js'
import { UIMode } from './uiMode.js'
import { hexToScreen, hexFromScreen, hexDistance, Point } from './geometry.js'
import { getZoom } from './render/camera.js'
import { centerCamera } from './renderer.js'
import { isPipBoyOpen } from './uiPipBoy.js'
import { isAutomapOpen } from './uiAutomap.js'
import { isInventoryOpen } from './uiPanels.js'
import { hideMainMenu, isMainMenuVisible } from './uiMainMenu.js'
import { critterDamage, critterKill } from './critter/lifecycle.js'
import { gameErrorLog, isExpected } from './errorLog.js'
import { finishLoadingIfReady } from './gameTick.js'
import { playerUse } from './playerUse.js'
import { load as gameLoad, saveMetaList } from './saveload.js'
import { assets } from './state/assets.js'

// ─── Objects the game still holds ─────────────────────────────────────────────

function inventoryOf(o: Obj, into: Set<Obj>, depth = 0): void {
    if (depth > 10) {
        return
    }
    for (const it of o.inventory ?? []) {
        into.add(it)
        inventoryOf(it, into, depth + 1)
    }
    const c = o as Critter
    for (const h of [c.leftHand, c.rightHand, c.armor]) {
        if (h) {
            into.add(h)
            inventoryOf(h, into, depth + 1)
        }
    }
}

/** Every object the game holds: the map's (all elevations), the dude, the party, and what they carry. */
export function liveObjects(): Set<Obj> {
    const out = new Set<Obj>()
    const add = (o: Obj | null | undefined): void => {
        if (o && !out.has(o)) {
            out.add(o)
            inventoryOf(o, out)
        }
    }
    for (const level of world.gMap?.objects ?? []) {
        for (const o of level) {
            add(o)
        }
    }
    add(world.player)
    for (const m of world.gParty?.getPartyMembers() ?? []) {
        add(m)
    }
    return out
}

// The objects of the map before a transition (stateRemember), to find the ones that went with it
let remembered: Obj[] = []
// calls of an animation callback of an object that had left the game (stateProbe arms them)
const lateCalls: string[] = []

/** Remember the objects the game holds now; stateProbe reports the ones gone since with work left. */
export function stateRemember(): number {
    remembered = [...liveObjects()]
    return remembered.length
}

function objName(o: Obj): string {
    return `${o.name ?? o.art ?? o.type} (uid ${o.uid}, pid ${o.pid})`
}

// ─── The probe ────────────────────────────────────────────────────────────────

const MODAL_IDS = [
    'lootBox',
    'dialogueContainer',
    'barterBox',
    'inventoryBox',
    'moveMultOverlay',
    'elevatorBox',
    'calledShotBox',
    'companionControlBox',
]

function shown(el: HTMLElement | null): boolean {
    if (!el || !el.isConnected) {
        return false
    }
    const cs = getComputedStyle(el)
    return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0
}

export interface StateProbe {
    map: string
    uiMode: string
    inCombat: boolean
    loading: boolean
    tick: number
    lastFrame: number
    windows: string[]
    endgame: boolean
    problems: string[]
}

/** The invariants, now. `inCombatOk`: combat state is expected (the probe runs mid-combat). */
export function stateProbe(): StateProbe {
    const problems: string[] = []
    const live = liveObjects()
    const map = world.gMap
    const combat = world.combat

    // combat: CE _combat_over / combatReset leave nothing behind
    if (!world.inCombat) {
        if (combat) {
            problems.push('combat: world.combat is set outside combat')
        }
        if (isCombatActive()) {
            problems.push('combat: combatState.combatActive outside combat')
        }
        for (const o of live) {
            const c = o as Critter
            if (o.type !== 'critter') {
                continue
            }
            if (c._aiTurn !== undefined) {
                problems.push(`combat: ${objName(o)} keeps its AI turn state (phase ${c._aiTurn?.phase})`)
            }
        }
    } else if (!combat) {
        problems.push('combat: inCombat without a combat')
    } else {
        for (const c of combat.combatants) {
            if (!live.has(c)) {
                problems.push(`combat: combatant ${objName(c)} is not in the game`)
            }
        }
    }

    // timed events (CE queue.cc): an event's object is in the game
    for (const e of Scripting.timeEventList) {
        if (e.obj && !e.cancelled && !live.has(e.obj)) {
            problems.push(`queue: event ${String(e.userdata)} for ${objName(e.obj)}, which is not in the game`)
        }
    }

    // critters that left the game in the middle of an animation: its callback must not run any more
    for (const o of remembered) {
        // (scenery loops its animation with a callback that stays set: CE's looping anims)
        if (live.has(o) || o.type !== 'critter') {
            continue
        }
        // a critter dropped with its map (a load, a map change) keeps the callback of the animation it
        // was in; harmless while nothing runs it — one that still runs is reported by the next probe
        if (o.animCallback) {
            const cb = o.animCallback
            if (cb && !(cb as { __stateArmed?: boolean }).__stateArmed) {
                const name = objName(o)
                const armed = (() => {
                    lateCalls.push(name)
                    return cb()
                }) as (() => void) & { __stateArmed?: boolean }
                armed.__stateArmed = true
                o.animCallback = armed
            }
        }
    }
    for (const name of lateCalls.splice(0)) {
        problems.push(`anim: the animation callback of ${name} ran after it left the game`)
    }

    // UI: no mode or blocker without its window
    const windows = MODAL_IDS.filter((id) => shown(document.getElementById(id)))
    if (isPipBoyOpen()) {
        windows.push('pipBoy')
    }
    if (isAutomapOpen()) {
        windows.push('automap')
    }
    if (isInventoryOpen() && !windows.includes('inventoryBox')) {
        windows.push('inventory')
    }
    const popups = Array.from(document.querySelectorAll<HTMLElement>('[data-dialog]')).filter((el) => el.isConnected)
    if (popups.length) {
        windows.push(`popup "${popups[popups.length - 1].dataset.dialog}"`)
    }
    const mode = uiState.uiMode
    const endgame = !!document.getElementById('endgame-overlay')
    if (mode === UIMode.none && windows.length && !endgame) {
        problems.push(`ui: mode none with ${windows.join(', ')} showing`)
    }
    const MODE_WINDOW: Partial<Record<UIMode, string>> = {
        [UIMode.dialogue]: 'dialogueContainer',
        [UIMode.barter]: 'barterBox',
        [UIMode.loot]: 'lootBox',
        [UIMode.inventory]: 'inventoryBox',
        [UIMode.elevator]: 'elevatorBox',
        [UIMode.calledShot]: 'calledShotBox',
        [UIMode.pipBoy]: 'pipBoy',
        [UIMode.automap]: 'automap',
    }
    const needs = MODE_WINDOW[mode]
    if (needs && !windows.includes(needs) && !(needs === 'inventoryBox' && windows.includes('inventory'))) {
        problems.push(`ui: mode ${UIMode[mode]} with no ${needs} showing`)
    }
    if (isMainMenuVisible() && mode !== UIMode.mainMenu) {
        problems.push(`ui: the main menu shows in mode ${UIMode[mode]}`)
    }
    if (document.body.classList.contains('dh2ItemDrag')) {
        problems.push('ui: the item drag class is still on the page')
    }
    const ghosts = Array.from(document.body.children).filter(
        (el) => (el as HTMLElement).style?.zIndex === '100000' && (el as HTMLElement).style?.pointerEvents === 'none',
    )
    if (ghosts.length) {
        problems.push(`ui: ${ghosts.length} drag image(s) left on the page`)
    }
    if (uiState.gameUIDisabled && !world.inCombat) {
        problems.push('ui: game UI disabled (game_ui_disable) outside combat')
    }
    if (scriptingState.pendingMapTransition !== null && mode === UIMode.none && !globalState.isLoading) {
        problems.push(
            `map: a map transition (${String(scriptingState.pendingMapTransition)}) waits with no window open`,
        )
    }

    // errors the game logged (uncaught, rejections) since the last probe
    for (const [key, e] of Object.entries(gameErrorLog.toJSON().entries)) {
        const added = e.count - (errorsSeen.get(key) ?? 0)
        errorsSeen.set(key, e.count)
        if (added > 0 && !isExpected(e) && (e.level === 'uncaught' || e.level === 'rejection')) {
            problems.push(`error: ${e.level} ${e.text.split(/\r?\n/)[0].slice(0, 200)}`)
        }
    }

    return {
        map: map?.name ?? '',
        uiMode: UIMode[mode] ?? String(mode),
        inCombat: world.inCombat,
        loading: !!globalState.isLoading,
        tick: world.gameTickTime,
        lastFrame: heart._lastTick ?? 0,
        windows,
        endgame,
        problems,
    }
}
const errorsSeen = new Map<string, number>()

/** Forget the errors logged so far (the probe reports only new ones). */
export function stateErrorsBaseline(): void {
    for (const [key, e] of Object.entries(gameErrorLog.toJSON().entries)) {
        errorsSeen.set(key, e.count)
    }
}

// ─── Scenario helpers ─────────────────────────────────────────────────────────

async function waitUntil(cond: () => boolean, timeoutMs: number): Promise<boolean> {
    const t0 = performance.now()
    while (!cond()) {
        if (performance.now() - t0 > timeoutMs) {
            return false
        }
        await new Promise<void>((r) => setTimeout(r, 10))
    }
    return true
}

/** Load the newest save named `name` (the Load screen's path, saveload.ts load) and wait until it
 *  applied: a new StatSet on the dude and no load running (as autocheck.ts saveLoad). The windows
 *  that are open stay as they are: a load from any state is what the scenarios check. */
export async function stateLoad(name: string, timeoutMs = 150000): Promise<string | null> {
    const metas = await new Promise<{ id?: number; name: string }[]>((r) => saveMetaList(r))
    const id = metas.filter((m) => m.name === name).pop()?.id
    if (id === undefined) {
        return `no save named ${name}`
    }
    const oldStats = world.player!.stats
    heart.paused = false
    // from the main menu (after the death screen), as its Load Game button does (uiMainMenu.ts)
    if (uiState.uiMode === UIMode.mainMenu) {
        hideMainMenu()
    }
    gameLoad(id)
    const done = await waitUntil(() => {
        if (globalState.isLoading && assets.loadingAssetsLoaded === assets.loadingAssetsTotal) {
            finishLoadingIfReady()
        }
        return world.player!.stats !== oldStats && !globalState.isLoading
    }, timeoutMs)
    return done ? null : `the load of ${name} did not end in ${timeoutMs / 1000} s`
}

function freeHexesNear(center: Point, min: number, max: number): Point[] {
    const map = world.gMap!
    const blocked = new Set<string>()
    for (const o of map.getObjects()) {
        if (o.blocks?.() !== false) {
            blocked.add(`${o.position.x},${o.position.y}`)
        }
    }
    const out: Point[] = []
    for (let y = center.y - max; y <= center.y + max; y++) {
        for (let x = center.x - max; x <= center.x + max; x++) {
            const p = { x, y }
            const d = hexDistance(center, p)
            if (d >= min && d <= max && !blocked.has(`${x},${y}`) && x >= 0 && y >= 0 && x < 200 && y < 200) {
                out.push(p)
            }
        }
    }
    return out.sort((a, b) => hexDistance(center, a) - hexDistance(center, b))
}

/** Hostile critters of `pid` next to the dude (as aicheck.ts sets up its attackers), `hp` hit points
 *  each; their uids. */
export function stateSpawn(pid: number, n: number, hp: number): number[] {
    const p = world.player!
    const spots = freeHexesNear(p.position, 1, 3)
    const out: number[] = []
    for (let i = 0; i < n && i < spots.length; i++) {
        const c = createObjectWithPID(pid) as Critter
        c.position = { ...spots[i] }
        c.elevation = p.elevation
        c.teamNum = p.teamNum + 7
        c.hostile = true
        c.stats.setBase('HP', hp)
        c.AP = new ActionPoints(c)
        world.gMap!.addObject(c)
        out.push(c.uid)
    }
    return out
}

/** Take every critter other than the dude and the party off the map (no destroy_p_proc), so a fight
 *  with the spawned ones ends when they are dead (CE combat.cc _combat_should_end: any combatant of
 *  another team keeps a combat going). */
export function stateClear(): number {
    const map = world.gMap!
    const gone = map
        .getObjects()
        .filter((o) => o.type === 'critter' && !(o as Critter).isPlayer && !world.gParty?.isPartyMember(o as Critter))
    for (const o of gone) {
        map.destroyObject(o, true)
    }
    return gone.length
}

/** Combat started by the critter `uid` (as a script's attack: forceTurn) or by the dude. */
export function stateCombat(uid?: number): boolean {
    const c = uid === undefined ? undefined : (world.gMap!.getObjects().find((o) => o.uid === uid) as Critter)
    Combat.start(c)
    return world.inCombat
}

/** Damage the dude to death, from the critter `uid` (critterDamage → critterKill, the death scene). */
export function stateKillDude(uid?: number): void {
    const p = world.player!
    const src = (world.gMap!.getObjects().find((o) => o.uid === uid) as Critter | undefined) ?? p
    critterDamage(p, p.getStat('HP') + 50, src, true, true, 'normal')
}

/** A corpse to loot: a hostile ant next to the dude with the dude's first item (not money) on it,
 *  killed without an animation (critterKill); its uid. */
export function stateCorpse(pid: number): number {
    const [uid] = stateSpawn(pid, 1, 1)
    const p = world.player!
    const c = world.gMap!.getObjects().find((o) => o.uid === uid) as Critter
    const it = p.inventory.find((x) => x.pid !== 41) ?? p.inventory[0]
    if (it) {
        p.inventory.splice(p.inventory.indexOf(it), 1)
        c.inventory.push(it)
    }
    critterKill(c, p, false, { animate: false })
    return uid
}

/** A script timer (add_timer_event) on the nearest scripted object other than the dude; its uid. */
export function stateTimer(ticks: number): number | null {
    const p = world.player!
    const o = world
        .gMap!.getObjects()
        .filter((x) => x._script && x !== p && !world.gParty?.isPartyMember(x as Critter))
        .sort((a, b) => hexDistance(p.position, a.position) - hexDistance(p.position, b.position))[0]
    if (!o) {
        return null
    }
    o._script!.add_timer_event(o, ticks, 4242)
    return o.uid
}

/** A map change as a script's load_map does it (interpreter_extra.cc opLoadMap → mapSetTransition;
 *  the game loop takes it once no window is open). */
export function stateLoadMap(map: string, entrance = 0): void {
    Scripting.setGlobalVar(27, entrance)
    scriptingState.pendingMapTransition = map
    Scripting.startTransitionPrefetch(map)
}

/** Start the dude walking to a free hex `dist` away (no wait); the hex. */
export function stateWalk(dist: number): Point | null {
    const p = world.player!
    const to = freeHexesNear(p.position, dist, dist + 2)[0]
    if (!to) {
        return null
    }
    p.walkTo(to, false)
    return to
}

/** Client coordinates of the centre of a free hex 2–4 hexes from the dude, for a real click; the
 *  hex too. The input's own mapping (input.ts: canvas offset, zoom, camera, hexFromScreen) checks
 *  it. */
export function stateClickPoint(): { x: number; y: number; hex: Point } | null {
    const p = world.player!
    const k = getZoom()
    const canvas = heart.canvas
    if (!canvas) {
        return null
    }
    const rect = canvas.getBoundingClientRect()
    for (const hex of freeHexesNear(p.position, 2, 4)) {
        const s = hexToScreen(hex.x, hex.y)
        for (const [dx, dy] of [
            [0, 0],
            [0, -4],
            [0, 3],
            [-3, 0],
            [3, 0],
        ]) {
            const cx = (s.x + dx - view.cameraPosition.x) * k
            const cy = (s.y + dy - view.cameraPosition.y) * k
            if (cx < 20 || cy < 20 || cx > rect.width - 20 || cy > rect.height - 120) {
                continue
            }
            const back = hexFromScreen(cx / k + view.cameraPosition.x, cy / k + view.cameraPosition.y)
            if (back.x === hex.x && back.y === hex.y) {
                return { x: rect.left + cx + window.scrollX, y: rect.top + cy + window.scrollY, hex }
            }
        }
    }
    return null
}

/** The nearest living critter that is not the dude or in the party (a dialogue partner). */
export function stateCritters(): { uid: number; name: string; dist: number; scripted: boolean; barter: boolean }[] {
    const p = world.player!
    return world
        .gMap!.getObjects()
        .filter(
            (o): o is Critter =>
                o instanceof Critter && !o.dead && !o.isPlayer && !world.gParty?.isPartyMember(o as Critter),
        )
        .map((c) => ({
            uid: c.uid,
            name: c.name ?? '',
            dist: hexDistance(p.position, c.position),
            scripted: !!c._script,
            barter: ((c.pro?.extra?.flags ?? 0) & 0x02) !== 0, // CRITTER_BARTER (obj_types.h)
        }))
        .sort((a, b) => a.dist - b.dist)
}

/** The game waits for the player: no load, the dude standing, out of combat or in his turn. The
 *  scenarios wait for this from outside the page (dh2agent's settle steps the frames itself, which a
 *  headless swiftshader page cannot keep up with). */
export function stateQuiet(): boolean {
    const p = world.player
    if (globalState.isLoading || !p) {
        return false
    }
    if (document.getElementById('endgame-overlay')) {
        return true
    }
    if (uiState.uiMode !== UIMode.none) {
        return true
    }
    return !p.inAnim() && !p.path && (!world.inCombat || world.combat?.inPlayerTurn === true)
}

/** A click on the object `uid` as the move / attack cursor does it (playerUse: walk there, then
 *  talk, loot, or in combat attack); no wait. */
export function stateUse(uid: number): string | null {
    const o = world.gMap?.getObjects().find((x) => x.uid === uid)
    if (!o) {
        return `no object ${uid}`
    }
    playerUse(o)
    if (uiState.uiMode === UIMode.calledShot) {
        document.getElementById('calledShot-torso-label')?.click()
    }
    return null
}

/** Put the dude on a free hex next to the critter `uid` (no spatials) and click it (playerUse: talk
 *  out of combat); the scenarios then wait for the dialogue. */
export function stateTalk(uid: number): string | null {
    const c = world.gMap?.getObjects().find((x) => x.uid === uid)
    if (!c) {
        return `no object ${uid}`
    }
    const spot = freeHexesNear(c.position, 1, 2)[0]
    if (!spot) {
        return 'no free hex next to it'
    }
    world.player!.move(spot, undefined, false)
    centerCamera(spot) // as the view follows a walk there
    return stateUse(uid)
}

/** The dude's tile, map, elevation, and whether he walks. */
export function stateDude(): { pos: Point; map: string; walking: boolean; anim: string | null } {
    const p = world.player!
    return { pos: { ...p.position }, map: world.gMap?.name ?? '', walking: !!p.path, anim: p.anim ?? null }
}
