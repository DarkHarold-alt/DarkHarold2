// npm run statecheck — leftover state and late callbacks around state transitions. The agent
// playthroughs found most of DH2's remaining bugs there (known_bugs CA300: an AI turn callback after
// _combat_over; CA253 / AG170: the drag's click blocker ate the next click; CA181; the death screen),
// and unit tests do not reach them. Each scenario plays a transition in a headless game (dh2agent,
// the mouse, the keys; src/statecheck.ts helpers), waits a few ticks, then checks CE's invariants
// (src/statecheck.ts stateProbe):
//   - no page errors, uncaught exceptions or unhandled rejections;
//   - outside combat no combat state (combat.cc _combat_over / combatReset): no Combat, no AI turn
//     state on any critter, combat not active;
//   - no queue event for an object that left the game (queue.cc _queue_leaving_map / queueExit), no
//     animation callback or walk left on one, and none of those callbacks running later;
//   - no UI mode, modal window, drag image or input block without its window (CE runs each window
//     as its own loop, which leaves nothing behind when it returns);
//   - the next click does something: a click on a free hex walks the dude there;
//   - the game loop goes on (frames run, game time passes outside combat).
//
// Scenarios (--only a,b):
//   combat-win        two hostile scorpions, killed: combat ends on its own
//   combat-leave      a map change (load_map / an exit grid: map.cc mapSetTransition) mid-combat
//   death-load        the dude killed in combat, the death screen, the main menu, a load
//   load-combat       a load in the dude's turn, and one while an AI turn animates
//   load-walk         a load while the dude walks
//   load-dialogue     a load with the dialogue open, and with the barter screen open (klamall)
//   map-pending       a map change with a script timer pending and the dude walking
//   drag-inventory    a drag in the inventory, then a click on Done (also a drag without the click a
//                     real release sends: released outside the window)
//   drag-loot         the same in the loot screen (a corpse), then Done
//   drag-barter       the same in the barter screen, then Talk
//   close-walking     Pip-Boy, inventory and dialogue closed while the dude walks
//
//   node tools/statecheck.mjs [--only a,b] [--verbose] [--trace] [--json out.json]
// Exit code: 1 if a scenario found a problem, 2 without the game data.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { dataDir, startServer, waitForServer, launchBrowser, withTimeout, close } from './gameBrowser.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const ANT = 0x01000005 // a lesser scorpion (the Temple of Trials' caves)
const START_MAP = 'artemple'
const TOWN_MAP = 'klamall'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TRACE = process.argv.includes('--trace')
const T0 = Date.now()
const trace = (what, args) =>
    TRACE &&
    console.log(`  . ${((Date.now() - T0) / 1000).toFixed(1)} ${what} ${JSON.stringify(args ?? []).slice(0, 80)}`)

// ─── One game ─────────────────────────────────────────────────────────────────

class Game {
    constructor(base) {
        this.base = base
        this.errors = []
    }

    async open(map) {
        this.browser = await launchBrowser()
        this.page = await this.browser.newPage({ viewport: { width: 800, height: 600 } })
        this.page.on('pageerror', (e) => {
            this.errors.push(e.message.split('\n')[0])
            trace('pageerror', [e.message.split('\n')[0]])
        })
        this.page.on('console', (m) => {
            if (m.type() === 'error' && /unhandled|uncaught/i.test(m.text())) {
                this.errors.push(m.text().split('\n')[0])
            }
        })
        // #dev, not #agent: the agent's background clock steps missed frames from a worker, which stalls
        // a headless swiftshader page for seconds per frame (dh2agent and dh2check are there with #dev)
        await this.page.goto(`${this.base}play.html?${map}#nomovies&dev&script_backend=lua`, { timeout: 60000 })
        await this.ready()
    }

    /** The game booted (or reloaded) with a map and no load running. */
    async ready(timeout = 120000) {
        await this.page.waitForFunction(
            () =>
                window.globalState &&
                window.globalState.gMap &&
                window.globalState.player &&
                window.dh2check &&
                window.dh2agent &&
                !window.globalState.isLoading &&
                !window.globalState.isInitializing,
            null,
            { timeout, polling: 250 },
        )
    }

    ev(fn, arg, what = 'evaluate') {
        return withTimeout(this.page.evaluate(fn, arg), 180000, what)
    }
    agent(name, ...args) {
        trace(`agent.${name}`, args)
        return this.ev(([n, a]) => window.dh2agent[n](...a), [name, args], `dh2agent.${name}`)
    }
    check(name, ...args) {
        trace(`check.${name}`, args)
        return this.ev(([n, a]) => window.dh2check[n](...a), [name, args], `dh2check.${name}`)
    }
    /** Wait until the game waits for the player (stateQuiet), at most `ms`. */
    async settle(ms = 20000) {
        trace('settle', [ms])
        return this.waitFor(() => window.dh2check.stateQuiet(), null, ms)
    }
    async waitFor(fn, arg, timeout = 20000) {
        try {
            await this.page.waitForFunction(fn, arg, { timeout, polling: 100 })
            return true
        } catch {
            return false
        }
    }
    async key(k) {
        await this.page.keyboard.press(k)
        await sleep(150)
    }
    async closeBrowser() {
        await close(this.browser)
    }
}

// ─── The invariants ───────────────────────────────────────────────────────────

/** stateProbe after a few ticks, plus the page errors since the last probe and the game loop. */
async function invariants(g, label, { click = true } = {}) {
    await g.settle(20000)
    await sleep(300)
    const a = await g.check('stateProbe')
    await sleep(700)
    const b = await g.check('stateProbe')
    const problems = [...a.problems, ...b.problems.filter((p) => !a.problems.includes(p))]
    for (const e of g.errors.splice(0)) {
        problems.push(`page error: ${e}`)
    }
    if (!(b.lastFrame > a.lastFrame)) {
        problems.push('loop: no frame ran in 0.7 s')
    }
    if (!b.inCombat && !b.loading && b.uiMode === 'none' && !(b.tick > a.tick)) {
        problems.push(`loop: game time stood still outside combat (tick ${a.tick})`)
    }
    if (click && b.uiMode === 'none' && !b.inCombat && !b.endgame && !b.loading) {
        problems.push(...(await clickWalks(g)))
    }
    return { label, map: b.map, uiMode: b.uiMode, problems }
}

/** A real click on a free hex near the dude: he walks there (input.ts → playerUse). */
async function clickWalks(g) {
    const pt = await g.check('stateClickPoint')
    if (!pt) {
        return ['click: no free hex on screen to click']
    }
    const before = await g.check('stateDude')
    await g.page.mouse.move(pt.x, pt.y)
    await sleep(80)
    await g.page.mouse.click(pt.x, pt.y)
    const moved = await g.waitFor(
        ([x, y]) => {
            const p = window.globalState.player
            return !!p.path || p.position.x !== x || p.position.y !== y
        },
        [before.pos.x, before.pos.y],
        4000,
    )
    await g.settle(15000)
    if (moved) {
        return []
    }
    const why = await g.ev(
        ([x, y]) => {
            const gs = window.globalState
            const top = document.elementFromPoint(x, y)
            return `cursor ${gs.cursorMode}, mode ${gs.uiMode}, under the mouse ${top?.id || top?.tagName}, dude at ${gs.player.position.x},${gs.player.position.y}`
        },
        [pt.x, pt.y],
    )
    return [`click: a click on the free hex ${pt.hex.x},${pt.hex.y} did not move the dude (${why})`]
}

// ─── Scenario steps ───────────────────────────────────────────────────────────

async function baseline(g, name) {
    await g.agent('save', name)
    await g.check('stateErrorsBaseline')
}

async function loadBase(g, name) {
    // the Pip-Boy from the start (fallout2.cfg pipboy_available_at_gamestart; the temple has none,
    // misc.msg 7000); set again after the death screen's page reload
    await g.ev(() => {
        window.Config.engine.pipboyAvailableAtStart = true
    })
    const err = await g.check('stateLoad', name)
    if (err) {
        throw new Error(err)
    }
    await g.ready()
    await g.settle()
    g.errors.length = 0
    await g.check('stateErrorsBaseline')
}

/** Combat with `n` ants of `hp` HP, the first starting it (its turn first). */
async function startFight(g, n, hp) {
    await g.check('stateClear')
    const uids = await g.check('stateSpawn', ANT, n, hp)
    await g.check('stateCombat', uids[0])
    return uids
}

/** Wait for the dude's turn (or the end of the combat). */
async function dudeTurn(g, timeout = 30000) {
    return g.waitFor(
        () => !window.globalState.inCombat || window.globalState.combat?.inPlayerTurn === true,
        null,
        timeout,
    )
}

/** Fight until no hostile ant is left: a click on the nearest living one (walk up and attack),
 *  Space to end the turn when nothing happens. */
async function fightOut(g, uids, maxTurns = 30) {
    for (let i = 0; i < maxTurns; i++) {
        await dudeTurn(g, 60000)
        await g.settle(20000)
        const st = await g.ev(() => ({
            inCombat: window.globalState.inCombat,
            dead: window.globalState.player.dead,
            ap: window.globalState.player.AP?.getAvailableCombatAP() ?? 0,
        }))
        if (!st.inCombat || st.dead) {
            return st
        }
        const alive = await g.ev(
            (ids) =>
                window.globalState.gMap
                    .getObjects()
                    .filter((o) => ids.includes(o.uid) && !o.dead)
                    .map((o) => o.uid),
            uids,
        )
        const apBefore = st.ap
        if (alive.length && st.ap >= 3) {
            await g.check('stateUse', alive[0])
            await sleep(300)
            await g.settle(30000)
        }
        const after = await g.ev(() => ({
            inCombat: window.globalState.inCombat,
            turn: window.globalState.combat?.inPlayerTurn === true,
            ap: window.globalState.player.AP?.getAvailableCombatAP() ?? 0,
        }))
        if (after.inCombat && after.turn && (after.ap === apBefore || after.ap < 3 || !alive.length)) {
            await g.key('Space')
            await sleep(300)
        }
    }
    return { inCombat: true, stuck: true }
}

/** Talk to the nearest critter that opens a dialogue (barter: one that trades). */
async function openDialogue(g, barter = false) {
    const list = await g.check('stateCritters')
    for (const c of list.filter((x) => x.scripted && (!barter || x.barter)).slice(0, 12)) {
        await g.check('stateTalk', c.uid)
        if (await g.waitFor(() => window.globalState.uiMode === 1, null, 6000)) {
            await sleep(500)
            return c
        }
        await g.settle()
    }
    return null
}

/** Leave the dialogue by its last option, as a player ends it (at most 8 replies). */
async function endDialogue(g) {
    for (let i = 0; i < 8; i++) {
        const st = await g.ev(() => ({
            mode: window.globalState.uiMode,
            n: document.getElementById('dialogueBoxTextArea')?.children.length ?? 0,
        }))
        if (st.mode !== 1 || st.n === 0) {
            return st.mode
        }
        await g.page.click('#dialogueBoxTextArea > :last-child', { timeout: 3000 }).catch(() => {})
        await sleep(400)
        await g.waitFor(
            () => window.globalState.uiMode !== 1 || !!document.getElementById('dialogueBoxTextArea')?.children.length,
            null,
            8000,
        )
    }
    return g.ev(() => window.globalState.uiMode)
}

async function elementCenter(g, selector) {
    const box = await g.page.locator(selector).first().boundingBox()
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null
}

/** A drag from `from` to `to` with the mouse; `synthetic`: press, moves and release as events with
 *  no click after the release (a release outside the window sends none). */
async function drag(g, from, to, synthetic) {
    if (!from || !to) {
        return false
    }
    if (synthetic) {
        await g.ev(
            ([a, b]) => {
                const at = document.elementFromPoint(a.x, a.y)
                const ev = (type, p, el) =>
                    (el ?? window).dispatchEvent(
                        new MouseEvent(type, {
                            bubbles: true,
                            cancelable: true,
                            clientX: p.x,
                            clientY: p.y,
                            button: 0,
                            buttons: type === 'mouseup' ? 0 : 1,
                        }),
                    )
                ev('mousedown', a, at)
                for (let i = 1; i <= 6; i++) {
                    ev('mousemove', { x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 }, document)
                }
                ev('mouseup', b, document.elementFromPoint(b.x, b.y))
            },
            [from, to],
        )
    } else {
        await g.page.mouse.move(from.x, from.y)
        await g.page.mouse.down()
        for (let i = 1; i <= 6; i++) {
            await g.page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6)
        }
        await g.page.mouse.up()
    }
    await sleep(300)
    // an amount box (a stack): take it all
    const mult = await g.ev(() => {
        const m = document.getElementById('moveMultOverlay')
        return !!m && m.offsetParent !== null && getComputedStyle(m).visibility !== 'hidden'
    })
    if (mult) {
        await g.page.click('#moveMultDoneBtn')
        await sleep(200)
    }
    return true
}

const uiMode = (g) => g.ev(() => window.globalState.uiMode)

// ─── Scenarios ────────────────────────────────────────────────────────────────

const SCENARIOS = {
    async 'combat-win'(g, out) {
        await loadBase(g, 'sc_temple')
        const uids = await startFight(g, 2, 1)
        const r = await fightOut(g, uids)
        if (r.stuck) {
            out.push({ label: 'combat-win: fight', problems: ['combat did not end within 30 turns'] })
        }
        out.push(await invariants(g, 'combat-win: after the last kill'))
    },

    async 'combat-leave'(g, out) {
        await loadBase(g, 'sc_temple')
        await startFight(g, 1, 200)
        await dudeTurn(g)
        await g.check('stateRemember')
        await g.check('stateLoadMap', 'arvillag', 0)
        const left = await g.waitFor(() => window.globalState.gMap?.name === 'arvillag', null, 30000)
        if (!left) {
            const s = await g.check('stateProbe')
            out.push({
                label: 'combat-leave: map change',
                problems: [`the map change mid-combat did not happen (map ${s.map}, combat ${s.inCombat})`],
            })
            return
        }
        await g.ready()
        out.push(await invariants(g, 'combat-leave: on the new map'))
    },

    async 'death-load'(g, out) {
        await loadBase(g, 'sc_temple')
        const uids = await startFight(g, 1, 200)
        await dudeTurn(g)
        await g.check('stateKillDude', uids[0])
        const shown = await g.waitFor(() => !!document.getElementById('endgame-overlay'), null, 20000)
        if (!shown) {
            out.push({ label: 'death-load: death screen', problems: ['no death screen after the dude died'] })
            out.push(await invariants(g, 'death-load: after the death', { click: false }))
            return
        }
        // the death screen ends on a key and goes back to the main menu (a page reload)
        await sleep(1500)
        const nav = g.page.waitForNavigation({ timeout: 60000 }).catch(() => null)
        await g.key('Escape')
        await g.key('Escape')
        const reloaded = !!(await nav)
        await g.ready(180000)
        const menu = await uiMode(g)
        await loadBase(g, 'sc_temple')
        const r = await invariants(g, 'death-load: loaded after the death screen')
        r.note = `death screen shown, ${reloaded ? 'main menu (page reload)' : 'no page reload'}, mode ${menu} before the load`
        out.push(r)
    },

    async 'load-combat'(g, out) {
        await loadBase(g, 'sc_temple')
        await startFight(g, 2, 200)
        await dudeTurn(g)
        await g.check('stateRemember')
        await loadBase(g, 'sc_temple')
        out.push(await invariants(g, "load-combat: loaded in the dude's turn"))

        const uids = await startFight(g, 2, 200)
        // the ant's turn first (forceTurn): load while its animation runs
        await g.waitFor(
            (ids) =>
                window.globalState.gMap.getObjects().some((o) => ids.includes(o.uid) && (o.animCallback || o.path)),
            uids,
            10000,
        )
        await g.check('stateRemember')
        await g.check('stateLoad', 'sc_temple')
        await g.ready()
        out.push(await invariants(g, 'load-combat: loaded during an AI turn animation'))
    },

    async 'load-walk'(g, out) {
        await loadBase(g, 'sc_temple')
        await g.check('stateWalk', 8)
        await sleep(200)
        await g.check('stateRemember')
        await g.check('stateLoad', 'sc_temple')
        await g.ready()
        out.push(await invariants(g, 'load-walk: loaded while the dude walked'))
    },

    async 'load-dialogue'(g, out) {
        await loadBase(g, 'sc_town')
        const who = await openDialogue(g)
        if (!who) {
            out.push({ label: 'load-dialogue', problems: [], note: 'no dialogue partner found' })
            return
        }
        await g.check('stateRemember')
        // the load's own path (saveload.ts load) with the dialogue open: CE's dialogue loop takes no
        // save keys, but a load must clear whatever is open (the agent, an autosave restore)
        await g.check('stateLoad', 'sc_town')
        await g.ready()
        out.push(await invariants(g, `load-dialogue: loaded with ${who.name}'s dialogue open`))

        const m = await openDialogue(g, true)
        if (!m) {
            out.push({ label: 'load-dialogue: barter', problems: [], note: 'no merchant found' })
            return
        }
        await g.page.click('#dialogueBarterButton', { timeout: 3000 }).catch(() => {})
        const barter = await g.waitFor(() => window.globalState.uiMode === 2, null, 5000)
        if (!barter) {
            out.push({ label: 'load-dialogue: barter', problems: [], note: `${m.name}: no barter screen` })
            await endDialogue(g)
            return
        }
        await g.check('stateRemember')
        await g.check('stateLoad', 'sc_town')
        await g.ready()
        out.push(await invariants(g, `load-dialogue: loaded with ${m.name}'s barter screen open`))
    },

    async 'map-pending'(g, out) {
        await loadBase(g, 'sc_temple')
        const timer = await g.check('stateTimer', 600)
        await g.check('stateSpawn', ANT, 1, 30)
        await g.check('stateWalk', 8)
        await sleep(150)
        await g.check('stateRemember')
        await g.check('stateLoadMap', 'arvillag', 0)
        const left = await g.waitFor(() => window.globalState.gMap?.name === 'arvillag', null, 30000)
        if (!left) {
            out.push({ label: 'map-pending', problems: ['the map change did not happen'] })
            return
        }
        await g.ready()
        out.push(await invariants(g, `map-pending: new map (timer on uid ${timer}, dude walking)`))
    },

    async 'drag-inventory'(g, out) {
        await loadBase(g, 'sc_temple')
        for (const synthetic of [false, true]) {
            await g.key('i')
            if (!(await g.waitFor(() => window.globalState.uiMode === 4, null, 5000))) {
                out.push({ label: 'drag-inventory', problems: ['the inventory did not open'] })
                return
            }
            const from = await elementCenter(g, '#inventoryBoxList img')
            const to = await elementCenter(g, '#inventoryBoxArmor')
            const dragged = await drag(g, from, to, synthetic)
            await g.page.click('#inventoryDoneButton')
            const closed = await g.waitFor(() => window.globalState.uiMode === 0, null, 3000)
            const label = `drag-inventory: ${synthetic ? 'released outside' : 'dragged'}, then Done`
            const r = await invariants(g, label)
            if (!dragged) {
                r.note = 'no item to drag'
            }
            if (!closed) {
                r.problems.unshift('click: Done after the drag did not close the inventory')
                await g.key('Escape')
                await g.ev(() => {
                    window.dh2agent.clickId('inventoryDoneButton')
                })
            }
            out.push(r)
        }
    },

    async 'drag-loot'(g, out) {
        for (const synthetic of [false, true]) {
            await loadBase(g, 'sc_temple')
            // a corpse with something on it, next to the dude
            const uid = await g.check('stateCorpse', ANT)
            await g.settle()
            const r0 = await g.check('stateUse', uid)
            if (!(await g.waitFor(() => window.globalState.uiMode === 3, null, 20000))) {
                out.push({ label: 'drag-loot', problems: [], note: `no loot screen (${r0 ?? ''})` })
                return
            }
            const from = await elementCenter(g, '#lootBoxRight img')
            const to = await elementCenter(g, '#lootBoxLeft')
            const dragged = await drag(g, from, to, synthetic)
            await g.page.click('#lootBoxDoneButton')
            const closed = await g.waitFor(() => window.globalState.uiMode === 0, null, 3000)
            const r = await invariants(g, `drag-loot: ${synthetic ? 'released outside' : 'dragged'}, then Done`)
            if (!dragged) {
                r.note = 'no item to drag'
            }
            if (!closed) {
                r.problems.unshift('click: Done after the drag did not close the loot screen')
                await g.agent('lootDone')
            }
            out.push(r)
        }
    },

    async 'drag-barter'(g, out) {
        for (const synthetic of [false, true]) {
            await loadBase(g, 'sc_town')
            const m = await openDialogue(g, true)
            if (!m) {
                out.push({ label: 'drag-barter', problems: [], note: 'no merchant found' })
                return
            }
            await g.page.click('#dialogueBarterButton', { timeout: 3000 }).catch(() => {})
            if (!(await g.waitFor(() => window.globalState.uiMode === 2, null, 5000))) {
                out.push({ label: 'drag-barter', problems: [], note: `${m.name}: no barter screen` })
                await endDialogue(g)
                return
            }
            // the box slides up once the dialogue panel is down (uiBarter/screen.ts)
            await g.waitFor(
                () => getComputedStyle(document.getElementById('barterBox')).visibility === 'visible',
                null,
                5000,
            )
            await sleep(1200)
            const from = await elementCenter(g, '#barterBoxInventoryLeft img')
            const to = await elementCenter(g, '#barterBoxLeft')
            const dragged = await drag(g, from, to, synthetic)
            await g.page.click('#barterTalkButton')
            const talked = await g.waitFor(() => window.globalState.uiMode === 1, null, 3000)
            const problems = talked ? [] : ['click: Talk after the drag did not go back to the dialogue']
            const mode = await endDialogue(g)
            const r = await invariants(g, `drag-barter: ${synthetic ? 'released outside' : 'dragged'}, then Talk`)
            r.problems.unshift(...problems)
            if (mode !== 0) {
                r.problems.push(`the dialogue did not end (mode ${mode})`)
            }
            if (!dragged) {
                r.note = 'no item to drag'
            }
            out.push(r)
        }
    },

    async 'close-walking'(g, out) {
        await loadBase(g, 'sc_temple')
        for (const [label, open, shut, mode] of [
            ['Pip-Boy', 'p', 'Escape', 13],
            ['inventory', 'i', 'Escape', 4],
        ]) {
            await g.check('stateRemember')
            await g.check('stateWalk', 8)
            await sleep(120)
            await g.key(open)
            const opened = await g.waitFor((m) => window.globalState.uiMode === m, mode, 3000)
            await sleep(600)
            await g.key(shut)
            const closed = await g.waitFor(() => window.globalState.uiMode === 0, null, 3000)
            const r = await invariants(g, `close-walking: ${label} opened and closed during a walk`)
            if (!opened) {
                r.note = `${label} did not open`
            } else if (!closed) {
                r.problems.unshift(`${label}: ${shut} did not close it`)
            }
            out.push(r)
        }
        await loadBase(g, 'sc_town')
        const who = await openDialogue(g)
        if (!who) {
            out.push({ label: 'close-walking: dialogue', problems: [], note: 'no dialogue partner found' })
            return
        }
        await g.check('stateRemember')
        const mode = await endDialogue(g)
        const r = await invariants(g, `close-walking: ${who.name}'s dialogue ended`)
        if (mode !== 0) {
            r.problems.unshift(`the dialogue did not end (mode ${mode})`)
        }
        out.push(r)
    },
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
    const args = process.argv.slice(2)
    const opt = (name, def) => {
        const i = args.indexOf(name)
        return i >= 0 ? args[i + 1] : def
    }
    const root = path.join(here, '..')
    const data = dataDir(root, undefined)
    if (!data) {
        console.log('statecheck: no game data (run the asset pipeline first)')
        process.exit(2)
    }
    const only = opt('--only', null)?.split(',')
    const names = Object.keys(SCENARIOS).filter((n) => !only || only.includes(n))
    const port = Number(process.env.STATECHECK_PORT || 8128)
    const server = await startServer(root, data, port)
    const base = `http://localhost:${port}/`
    const results = []
    const t0 = Date.now()
    try {
        await waitForServer(base)
        let g = null
        const fresh = async () => {
            if (g) {
                await g.closeBrowser()
            }
            g = new Game(base)
            await g.open(START_MAP)
            await g.settle()
            // fists: a punch costs 3 AP, and kills a 1 HP ant
            await g.agent('unwield', 'both')
            await baseline(g, 'sc_temple')
            await g.check('enterMap', TOWN_MAP)
            await g.ready()
            await g.settle()
            await baseline(g, 'sc_town')
        }
        await fresh()
        for (const name of names) {
            const out = []
            const s0 = Date.now()
            try {
                await withTimeout(SCENARIOS[name](g, out), 300000, name)
            } catch (e) {
                out.push({
                    label: `${name}: aborted`,
                    problems: [`scenario error: ${String(e.message ?? e).split('\n')[0]}`],
                })
                await fresh().catch((err) => console.log(`statecheck: restart failed: ${err.message}`))
            }
            for (const r of out) {
                results.push({ scenario: name, secs: (Date.now() - s0) / 1000, ...r })
            }
            const bad = out.filter((r) => r.problems.length)
            console.log(
                `${bad.length ? 'FAIL' : 'ok  '} ${name.padEnd(16)} ${out.length} checks, ${bad.reduce((n, r) => n + r.problems.length, 0)} problems (${Math.round((Date.now() - s0) / 1000)} s)`,
            )
            for (const r of out) {
                if (r.problems.length || args.includes('--verbose') || r.note) {
                    console.log(`     ${r.label}${r.note ? ` (${r.note})` : ''}`)
                    for (const p of r.problems) {
                        console.log(`       - ${p}`)
                    }
                }
            }
        }
        if (g) {
            await g.closeBrowser()
        }
    } finally {
        server.kill()
    }
    const json = opt('--json', null)
    if (json) {
        fs.writeFileSync(json, JSON.stringify(results, null, 1))
    }
    const bad = results.filter((r) => r.problems.length)
    // a scenario that did not get to its transition (no merchant, a window that did not open)
    const missed = results.filter((r) => r.note && /(^|: )no (dialogue|merchant|barter|loot|item)|did not open/.test(r.note))
    console.log(
        `statecheck: ${names.length} scenarios, ${results.length} transitions checked, ${bad.length} with problems (${bad.reduce((n, r) => n + r.problems.length, 0)} problems), ${missed.length} not reached, in ${Math.round((Date.now() - t0) / 1000)} s`,
    )
    if (bad.length || missed.length) {
        process.exitCode = 1
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((e) => {
        console.error(e)
        process.exit(2)
    })
}
