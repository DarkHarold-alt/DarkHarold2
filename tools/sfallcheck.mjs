// npm run sfallcheck — every engine fix of `[dh2] engine_fixes=sfall` (wiki/rp_fixes.md 2.1), one small
// set-up each in a booted game, run with the switch off (`ce`: CE's behaviour) and on (`sfall`). The
// expected values follow CE's functions and sfall's BugFixes.cpp as rp_fixes.md lists them; the code
// comment at each fix names both. dialogue_reaction's mapping has a unit test (test/engineFixes.test.mjs).
//
//   node tools/sfallcheck.mjs [--only <part of a case's name>] [--verbose]
//
// Exit code: 0 all as expected, 1 a difference or a page error, 2 no game data.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { boot, close, dataDir, startServer, waitForServer, withTimeout } from './gameBrowser.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : ''
const verbose = args.includes('--verbose')
const PORT = 8197
const BATCH = 10
const BATCH_MS = 120000 // generous: other work on the computer slows the headless page down

/** Runs in the page: puts the cases on `window.sfallCases` and returns their names. */
async function install() {
    const load = (p) => import('/js/' + p)
    const { Script } = await load('scripting.js')
    const { timeEventList } = await load('scripting.js')
    const { createObjectWithPID } = await load('object/factories.js')
    const { Combat, aiFindAmmo, ceItemType } = await load('combat/Combat.js')
    const { AI } = await load('combat/AI.js')
    const { ActionPoints } = await load('combat/actionPoints.js')
    const { DAM_HIT, DAM_DEAD, DAM_KNOCKED_DOWN } = await load('combat/results.js')
    const { useDrug } = await load('drugs.js')
    const { world } = await load('state/world.js')
    const { uiState } = await load('state/uiState.js')
    const { Config } = await load('config.js')
    const worldmap = await load('worldmap/Worldmap.js')
    const { hexDistance, hexInDirection, hexInDirectionDistance } = await load('geometry.js')
    const { miscItemTurnOn } = await load('miscItem.js')
    const { setupDeathEnding, getDeathEndingFileName } = await load('endgame/deathEndings.js')
    const { characterSheetText } = await load('uiCharacter/printSheet.js')
    const { skillUse } = await load('skillUse.js')
    const { performObjectAction } = await load('uiContextMenu.js')
    const barter = await load('uiBarter/screen.js')
    const { uiCompanionTrade } = await load('uiCompanionTrade.js')
    const { getFileJSON, getFileText, getMessage } = await load('util.js')
    const { getGlobalVar, setGlobalVar } = await load('globalVars.js')
    const { randomSeedExact } = await load('random.js')
    const { lookupMapName } = await load('data.js')

    const dude = world.player
    const MULTIHEX = 0x800
    const CRITTER = 0x1000000
    const [MAN, DEATHCLAW, ROBOT] = [2, 8, 73].map((n) => CRITTER + n)
    const [SPEAR, STIMPAK, CAPS, ARMOR] = [7, 40, 41, 1]
    const [RIPPER, SOME_AMMO, SHIV, FLARE, LIT_FLARE] = [116, 29, 383, 79, 205]
    const [GEIGER, STEALTH_BOY, JET, JET_ANTIDOTE] = [52, 54, 259, 260]
    const [SMALL_ENERGY_CELL, GVAR_JET_ADDICTION, CAR_AREA] = [38, 296, 21]
    const DIRS = [0, 1, 2, 3, 4, 5]
    const tileOf = (p) => p.y * 200 + p.x

    const near = (pid, distance = 1, dir = 0) => {
        const o = createObjectWithPID(pid)
        o.position = hexInDirectionDistance(dude.position, dir, distance)
        o.elevation = dude.elevation
        return o
    }
    const npc = () => near(MAN)
    const item = (pid, props = {}) => Object.assign(createObjectWithPID(pid), props)
    const script = (self, target) =>
        Object.assign(Object.create(Script.prototype), { self_obj: self, target_obj: target, overriddenSelf: null })
    const who = (c, n) => (c === dude ? 'target' : c === n ? 'self' : 'nobody')
    const messagesOf = (fn) => {
        const log = document.getElementById('displayLog')
        log.innerHTML = ''
        fn()
        return [...log.children].map((li) => li.textContent.slice(1))
    }
    const fight = (...others) => {
        others.forEach((o) => (o.hostile = true))
        return new Combat([dude, ...others])
    }
    const duringCombat = (fn) => {
        world.inCombat = true
        try {
            return fn()
        } finally {
            world.inCombat = false
        }
    }
    const free = (p, forWhom) => world.gMap.blockingObjectAt(tileOf(p), dude.elevation, 0, forWhom) === null
    /** A hex the dude can walk to with everything within `radius` free. */
    const openSpot = (radius) => {
        for (let y = 60; y < 140; y += 2) {
            for (let x = 60; x < 140; x += 2) {
                const p = { x, y }
                const open =
                    free(p, null) &&
                    DIRS.every((d) => {
                        for (let r = 1; r <= radius; r++) {
                            const h = hexInDirectionDistance(p, d, r)
                            if (!free(h, null) || !DIRS.every((e) => free(hexInDirection(h, e), null))) {
                                return false
                            }
                        }
                        return true
                    })
                if (open && world.gMap.recalcPath(dude.position, p, false, dude).length > 0) {
                    return p
                }
            }
        }
        throw new Error('no open spot on the map')
    }
    const onMap = (objects, fn) => {
        objects.forEach((o) => world.gMap.addObject(o))
        try {
            return fn()
        } finally {
            objects.forEach((o) => world.gMap.destroyObject(o))
        }
    }

    // --- set-ups shared by several cases
    /** Combat.attack with the computed result replaced by `result`, under attack_complex's data. */
    const complexAttack = (result, data) => {
        const target = npc()
        target.stats.setBase('HP', 30)
        const c = fight(target)
        c.gcsd = {
            attacker: dude,
            defender: target,
            actionPointsBonus: 0,
            accuracyBonus: 0,
            damageBonus: 0,
            minDamage: 0,
            maxDamage: 2 ** 31 - 1,
            overrideAttackResults: false,
            attackerResults: 0,
            targetResults: 0,
            ...data,
        }
        let attack = null
        c.attackCompute = (a) => {
            attack = a
            Object.assign(a, result)
        }
        dude.staticAnimation = () => {} // the attack stops before its animation
        try {
            c.attack(dude, target, 'torso', () => {})
        } finally {
            delete dude.staticAnimation
            dude.clearAnim()
        }
        return `${attack.defenderDamage} ${attack.defenderFlags & DAM_DEAD ? 'dead' : 'alive'}`
    }
    /** The weapon an NPC picks with a Ripper holding `rounds` and no cells to reload it. */
    const picksRipper = (rounds) => {
        for (const n of [98, 100, 101, 97, 1, 3, 4, 5, 9, 11, 12, 20, 30, 40, 50, 60]) {
            const c = near(CRITTER + n)
            c.ai = new AI(c)
            c.ai.packet = { ...c.ai.packet, bestWeapon: 'no_pref', minToHit: -100 }
            c.AP = new ActionPoints(c)
            const ripper = item(RIPPER, { ammoQuantity: 30, ammoTypePid: SMALL_ENERGY_CELL })
            c.inventory = [ripper]
            c.rightHand = c.leftHand = undefined
            const foe = near(MAN, 2)
            if (Combat.aiSearchInvenWeap(c, foe, false) !== ripper) {
                continue // no art for it
            }
            ripper.ammoQuantity = rounds
            return Combat.aiSearchInvenWeap(c, foe, false) === ripper
        }
        throw new Error('no critter that can use a Ripper')
    }
    const heavyPickup = () => {
        const n = npc()
        n.canCarry = () => false
        n.walkInFrontOfToAct = (_p, act) => act()
        n.hasAnimation = () => false
        n.clearAnim = () => {}
        const it = item(STIMPAK, { position: { ...n.position } })
        world.gMap.addObject(it)
        const log = messagesOf(() => it.pickup(n))
        if (n.inventory.some((o) => o.pid === STIMPAK)) {
            return 'taken'
        }
        world.gMap.destroyObject(it)
        return log.some((l) => l.includes(`${n.name} cannot pick up the item`)) ? 'left, names the NPC' : 'left'
    }
    const pushes = (flags) => {
        const n = npc()
        const dir = DIRS.find((d) => free(hexInDirection(dude.position, d), dude))
        n.position = hexInDirection(dude.position, dir)
        n.injuryFlags = flags
        let runs = 0
        n._script = Object.assign(Object.create(Script.prototype), {
            push_p_proc() {
                runs++
                this._didOverride = true
            },
        })
        performObjectAction(n, 'push')
        return runs
    }
    const withdrawals = (c) =>
        timeEventList.filter((e) => e.obj === c && !e.cancelled && String(e.userdata).startsWith('withdrawal'))
    const addictingJet = () => {
        const jet = item(JET)
        jet.pro = { ...jet.pro, extra: { ...jet.pro.extra, addictionRate: 100 } }
        return jet
    }
    const nextWithdrawal = (c) => {
        const e = withdrawals(c)[0]
        timeEventList.splice(timeEventList.indexOf(e), 1)
        e.fn()
    }
    const dropEventsOf = (o) => {
        for (const e of timeEventList.filter((x) => x.obj === o)) {
            timeEventList.splice(timeEventList.indexOf(e), 1)
        }
    }
    /** Offers the first of `carried` for nothing: did the other side take it? */
    const giveAway = (open, carried) => {
        const other = near(MAN, 2)
        other.inventory = []
        dude.inventory = carried
        return onMap([other], () => {
            open(other)
            const b = barter.activeBarter
            const offered = b.playerInventory().find((o) => o.uid === carried[0].uid) ?? b.playerInventory()[0]
            b.put('player', offered, offered.amount)
            b.offer()
            const taken = other.inventory.length > 0
            b.end()
            const box = document.getElementById('barterBox')
            box.style.visibility = 'hidden'
            box.style.display = 'none'
            uiState.uiMode = 0
            dropEventsOf(carried[0])
            return taken
        })
    }
    const running = (pid) => {
        const it = item(pid, { amount: 1 })
        miscItemTurnOn(it, dude)
        if (!it.miscOn) {
            throw new Error(`item ${pid} did not turn on`)
        }
        return it
    }
    /** The world map with every tile dark, put back afterwards. */
    const darkWorldMap = (fn) => {
        const { squares } = worldmap.getWorldmap()
        const states = squares.map((col) => col.map((s) => s.state))
        squares.forEach((col) => col.forEach((s) => (s.state = 0)))
        try {
            return fn(squares)
        } finally {
            squares.forEach((col, i) => col.forEach((s, j) => (s.state = states[i][j])))
        }
    }

    // --- the cases: [name, run, expected with ce, expected with sfall]
    const cases = [
        [
            'critter_add_trait: 3 ranks of a perk',
            () => {
                script(dude, dude).critter_add_trait(dude, 0, 2, 3)
                return dude.perks.length
            },
            1,
            3,
        ],
        [
            'critter_rm_trait: 2 of 3 ranks',
            () => {
                const mode = Config.engine.engineFixes
                Config.engine.engineFixes = 'sfall'
                script(dude, dude).critter_add_trait(dude, 0, 2, 3)
                Config.engine.engineFixes = mode
                script(dude, dude).critter_rm_trait(dude, 0, 2, 2)
                return dude.perks.length
            },
            0,
            1,
        ],
        [
            'float_msg: black and purple',
            () =>
                [1, 5]
                    .map((type) => {
                        uiState.floatMessages.length = 0
                        script(dude, dude).float_msg(dude, 'x', type)
                        const { color } = uiState.floatMessages[0]
                        uiState.floatMessages.length = 0
                        return color
                    })
                    .join(' '),
            '#545454 #545454',
            '#202020 #c460a8',
        ],
        [
            'tile_is_visible: 90 rows away, own tile',
            () => {
                const { x, y } = dude.position
                const far = { x, y: y > 100 ? y - 90 : y + 90 }
                return [far, dude.position].map((p) => script(dude, dude).tile_is_visible(tileOf(p))).join(' ')
            },
            '1 1',
            '0 1',
        ],
        [
            'pickup_obj: who acts',
            () => {
                const n = npc()
                let actor
                script(n, dude).pickup_obj(item(CAPS, { pickup: (c) => (actor = c) }))
                return who(actor, n)
            },
            'target',
            'self',
        ],
        [
            'drop_obj: who acts',
            () => {
                const n = npc()
                let actor
                script(n, dude).drop_obj(item(STIMPAK, { drop: (c) => !!(actor = c) }))
                return who(actor, n)
            },
            'target',
            'self',
        ],
        [
            'use_obj: who acts',
            () => {
                const n = npc()
                let actor
                n.walkInFrontOfToAct = () => (actor = n)
                dude.walkInFrontOfToAct = () => (actor = dude)
                try {
                    script(n, dude).use_obj(item(STIMPAK))
                } finally {
                    delete dude.walkInFrontOfToAct
                }
                return who(actor, n)
            },
            'target',
            'self',
        ],
        [
            'attack_complex: minimum damage on a miss',
            () => complexAttack({ attackerFlags: 0, defenderDamage: 0 }, { minDamage: 20 }),
            '20 alive',
            '0 alive',
        ],
        [
            'attack_complex: minimum damage on a hit',
            () => complexAttack({ attackerFlags: DAM_HIT, defenderDamage: 3 }, { minDamage: 20 }),
            '20 alive',
            '20 alive',
        ],
        [
            'attack_complex: maximum damage saves the target',
            () =>
                complexAttack(
                    { attackerFlags: DAM_HIT, defenderDamage: 100, defenderFlags: DAM_DEAD },
                    { maxDamage: 5 },
                ),
            '5 dead',
            '5 alive',
        ],
        [
            'attack_complex: set results keep a death',
            () =>
                complexAttack(
                    { attackerFlags: DAM_HIT, defenderDamage: 100, defenderFlags: DAM_DEAD },
                    { overrideAttackResults: true, targetResults: DAM_KNOCKED_DOWN },
                ),
            '100 alive',
            '100 dead',
        ],
        [
            'instant death with 0 damage',
            () => {
                const n = npc()
                const c = fight(n)
                c.damageAgainst = () => ({ damage: 0, knockback: 0 })
                const a = {
                    attacker: dude,
                    defender: n,
                    attackerFlags: DAM_HIT,
                    defenderFlags: DAM_DEAD,
                    weapon: null,
                }
                c.attackComputeDamage(a, 1, 2)
                return a.defenderDamage
            },
            0,
            1,
        ],
        [
            "AP at a round's start: a waiting critter's 1 left over, the dude's",
            () => {
                const n = npc()
                const c = fight(n)
                c.combatants = [dude, n]
                c.whoseTurn = 0
                c.turnNum = 1
                n.AP.combat = 1
                c.beginTurn()
                return [n, dude].map((x) => (x.AP.combat === x.AP.getMaxAP() ? 'full' : x.AP.combat)).join(' ')
            },
            'full full',
            '1 full',
        ],
        [
            'knocked down when the combat ends',
            () => {
                const n = npc()
                const c = fight(n)
                n.injuryFlags = DAM_KNOCKED_DOWN
                c.combatOver()
                return n.injuryFlags & DAM_KNOCKED_DOWN ? 'lying' : 'standing'
            },
            'lying',
            'standing',
        ],
        [
            'AI armour: high EMP resistance or high AC',
            () => {
                const armor = (AC, emp) => {
                    const a = item(ARMOR)
                    a.pro = { ...a.pro, extra: { ...a.pro.extra, AC, stats: { 'DR EMP': emp } } }
                    return a
                }
                const n = npc()
                const [emp, ac] = [armor(10, 500), armor(30, 0)]
                n.inventory = [emp, ac]
                n.armor = undefined
                world.gParty.party = [n]
                const chosen = Combat.aiSearchInvenArmor(n)
                return chosen === emp ? 'EMP' : chosen === ac ? 'AC' : 'none'
            },
            'EMP',
            'AC',
        ],
        ['AI weapon: empty Ripper', () => picksRipper(0), true, false],
        ['AI weapon: loaded Ripper', () => picksRipper(30), true, true],
        [
            'AI ammo search keeps the weapon in hand',
            () => {
                const n = npc()
                const ripper = item(RIPPER, { ammoQuantity: 0 })
                n.inventory = [ripper, item(SOME_AMMO)]
                n.rightHand = ripper
                aiFindAmmo(n, ripper)
                return n.rightHand === ripper
            },
            false,
            true,
        ],
        ['item type of the Shiv', () => ceItemType(item(SHIV)), 'misc', 'weapon'],
        ['overloaded NPC picks up, in combat', () => duringCombat(heavyPickup), 'left', 'taken'],
        ['overloaded NPC picks up, no combat', heavyPickup, 'left', 'left, names the NPC'],
        ['push a knocked-down critter, in combat', () => duringCombat(() => pushes(DAM_KNOCKED_DOWN)), 1, 0],
        ['push a knocked-down critter, no combat', () => pushes(DAM_KNOCKED_DOWN), 1, 1],
        [
            'a multihex critter closes in: hexes left',
            () => {
                const spot = openSpot(1)
                dude.position = spot
                const dir = DIRS.find((d) => {
                    const c = near(DEATHCLAW, 7, d)
                    return free(c.position, null) && world.gMap.recalcPath(c.position, spot, false, c).length > 0
                })
                const c = near(DEATHCLAW, 7, dir)
                c.flags |= MULTIHEX
                return onMap([c], () => {
                    const f = fight(c)
                    c.ai.packet = { ...c.ai.packet, distance: 'charge' }
                    c.AP.combat = 30
                    let walked
                    c.walkTo = (_target, _run, _then, _max, way) => {
                        walked = way
                        c.path = { path: way }
                        return true
                    }
                    f.aiMoveStepsCloser(c, dude, 20, false, () => {})
                    const [x, y] = walked[walked.length - 1]
                    return hexDistance({ x, y }, dude.position)
                })
            },
            1,
            2,
        ],
        [
            'a multihex critter steps out of the line of fire',
            () => {
                // the hexes beside `spot`: on the first side something stands next to the free hex
                const spot = openSpot(3)
                const [mover, friend, foe, bystander] = [DEATHCLAW, MAN, MAN, MAN].map((p) => near(p))
                mover.flags |= MULTIHEX
                mover.stats.setBase('INT', 5)
                mover.position = hexInDirectionDistance(spot, 3, 3)
                bystander.position = hexInDirectionDistance(spot, 1, 2)
                friend.orientation = 0
                mover.teamNum = friend.teamNum = 9
                return onMap([bystander], () => {
                    const c = fight(mover, friend, foe)
                    friend.aiLastTarget = foe
                    c.combataiRating = () => 1
                    c.attackWouldIntersect = () => true
                    const to = c.retargetTileFromFriendlyFire(mover, foe, spot)
                    return DIRS.some((d) => tileOf(hexInDirection(to, d)) === tileOf(bystander.position))
                        ? 'overlaps'
                        : tileOf(to) === tileOf(spot)
                          ? 'stays'
                          : 'fits'
                })
            },
            'overlaps',
            'fits',
        ],
        [
            'NPC gets addicted while the dude is',
            () => {
                const n = near(DEATHCLAW)
                setGlobalVar(GVAR_JET_ADDICTION, 1)
                useDrug(addictingJet(), n)
                setGlobalVar(GVAR_JET_ADDICTION, 0)
                return withdrawals(n).length
            },
            0,
            1,
        ],
        [
            'Jet antidote on an NPC: withdrawals before, after',
            () => {
                const n = near(DEATHCLAW)
                useDrug(addictingJet(), n)
                const before = withdrawals(n).length
                useDrug(item(JET_ANTIDOTE), n)
                return `${before} ${withdrawals(n).length}`
            },
            '1 1',
            '1 0',
        ],
        [
            'Jet withdrawal comes back after it ends, for an NPC',
            () => {
                const n = near(DEATHCLAW)
                useDrug(addictingJet(), n)
                nextWithdrawal(n) // it starts
                nextWithdrawal(n) // it ends
                return withdrawals(n).length
            },
            0,
            1,
        ],
        [
            'light one of 5 flares',
            () => {
                const flares = item(FLARE, { amount: 5 })
                dude.inventory = [flares]
                flares.use(dude, true)
                dude.inventory.forEach(dropEventsOf)
                return dude.inventory.map((o) => `${o.pid}x${o.amount}`).join(' ')
            },
            `${LIT_FLARE}x5`,
            `${FLARE}x4 ${LIT_FLARE}x1`,
        ],
        [
            'message: repair a dead robot',
            () => {
                const robot = near(ROBOT)
                robot.dead = true
                const log = messagesOf(() => skillUse(dude, robot, 'Repair'))
                return [601, 1101].find((id) => log.includes(getMessage('skill', id))) ?? log.join(' | ')
            },
            1101,
            601,
        ],
        [
            'printed character sheet: the Sequence field',
            () => {
                const [strength, sequence] = [dude.getStat('STR'), dude.getStat('Sequence')]
                if (strength === sequence) {
                    throw new Error('Strength and Sequence are the same')
                }
                const line = characterSheetText(dude)
                    .split('\n')
                    .find((l) => l.includes(getMessage('editor', 626)))
                const value = Number(line.trim().split(/\s+/).pop())
                return value === strength ? 'Strength' : value === sequence ? 'Sequence' : value
            },
            'Strength',
            'Sequence',
        ],
        [
            'death endings: a disabled one chosen (600 deaths)',
            () => {
                const area = world.mapAreas[16] // named by enddeath.txt: known, it disables three endings
                const was = [area.state, area.visitedState]
                area.state = true
                area.visitedState = 1
                const known = (id) => world.mapAreas[id]?.state === true && (world.mapAreas[id].visitedState ?? 0) !== 0
                const enabled = getFileJSON('lut/enddeath.json').filter(
                    (e) =>
                        (e.gvar === -1 || getGlobalVar(e.gvar) < e.value) &&
                        (e.worldAreaKnown === -1 || known(e.worldAreaKnown)) &&
                        (e.worldAreaNotKnown === -1 || !known(e.worldAreaNotKnown)) &&
                        dude.getStat('Level') >= e.minLevel,
                )
                randomSeedExact(12345)
                let wrong = 0
                for (let i = 0; i < 600; i++) {
                    setupDeathEnding(0)
                    if (!enabled.some((e) => `narrator/${e.voiceOverBaseName}` === getDeathEndingFileName())) {
                        wrong++
                    }
                }
                ;[area.state, area.visitedState] = was
                return wrong > 0
            },
            true,
            false,
        ],
        [
            'back on a map with dead_bodies_age=No after 10 days',
            () => {
                const names = [...getFileText('data/data/maps.txt').matchAll(/map_name\s*=\s*(\w+)/gi)]
                const maps = [...new Set(names.map((m) => m[1].toLowerCase()))]
                const { ages } = window.dh2check.ageMaps(maps)
                const critter = { pid: MAN, elevation: 0, items: 0 }
                const [r] = window.dh2check.ageTry([
                    {
                        seed: 1,
                        map: maps.find((m) => !ages[m]),
                        now: 10 * 864000,
                        last: 0,
                        critters: [
                            { ...critter, tile: 15000, dead: false, hp: 1, flee: true },
                            { ...critter, tile: 15010, dead: true, hp: 0, flee: false },
                        ],
                        locks: [],
                        item: CAPS,
                    },
                ])
                if (r.error) {
                    throw new Error(r.error)
                }
                const [living, corpse] = r.critters
                return `${living.hp > 1 ? 'healed' : 'hurt'}, corpse ${corpse.present ? 'stays' : 'gone'}`
            },
            'hurt, corpse stays',
            'healed, corpse stays',
        ],
        [
            'world map: Fill_W uncovers up to the left edge',
            () =>
                darkWorldMap((squares) => {
                    const square = squares[16][5]
                    const was = square.fillType
                    square.fillType = 'fill_w'
                    worldmap.markSubTileRadiusVisited(16 * 50 + 5, 5 * 50 + 5)
                    square.fillType = was
                    const seen = (_, i) => worldmap.subTileVisitedState(i * 50 + 5, 5 * 50 + 5) === 2
                    return Array.from({ length: 17 }).every(seen)
                }),
            false,
            true,
        ],
        [
            'world map: the car stranded inside a town circle',
            () => {
                const areas = world.mapAreas
                const car = areas[CAR_AREA]
                const town = Object.values(areas).find((a) => a.id < CAR_AREA && a.size === 'large')
                const was = [car.state, car.worldPosition, town.state]
                car.state = town.state = true
                car.worldPosition = { ...town.worldPosition }
                const { x, y } = town.worldPosition // circle corner in view coordinates (view at 22, 21)
                const area = worldmap.withinArea({ x: x - 22 + 3, y: y - 21 + 3 })
                ;[car.state, car.worldPosition, town.state] = was
                return area === car ? 'car' : area === town ? 'town' : String(area?.name)
            },
            'town',
            'car',
        ],
        [
            'world map: a seen area made known, with Scout (its tile, two tiles east)',
            () =>
                darkWorldMap(() => {
                    const area = Object.values(world.mapAreas).find(
                        (a) => a.size === 'large' && a.worldPosition.x > 300 && a.worldPosition.y > 300,
                    )
                    const was = [area.state, area.visitedState]
                    const { x, y } = area.worldPosition
                    worldmap.markSubTileRadiusVisited(x, y, 0)
                    dude.perks = ['Scout']
                    area.state = true
                    worldmap.setAreaVisitedState(area.id, 1)
                    ;[area.state, area.visitedState] = was
                    return [x, x + 100].map((px) => worldmap.subTileVisitedState(px, y)).join(' ')
                }),
            '1 1', // darkened again, and Scout's wider circle
            '2 0',
        ],
        [
            'a multihex companion arrives',
            () => {
                dude.position = openSpot(3)
                const c = near(DEATHCLAW)
                c.flags |= MULTIHEX
                Config.ui.partyPlacement = 'ce'
                world.gParty.party = [c]
                world.gMap.placeParty()
                const room = DIRS.every((d) => free(hexInDirection(c.position, d), c))
                return `${hexDistance(dude.position, c.position) > 1 ? 'clear of' : 'touching'} the dude${room ? ', with room' : ''}`
            },
            'touching the dude',
            'clear of the dude, with room',
        ],
        [
            'overloaded dude gives to a merchant',
            () => giveAway(barter.uiBarterMode, [item(CAPS, { amount: 100 }), item(SPEAR, { amount: 2000 })]),
            false,
            true,
        ],
        [
            'overloaded dude gives to a companion',
            () => giveAway(uiCompanionTrade, [item(STIMPAK, { amount: 1 }), item(SPEAR, { amount: 2000 })]),
            false,
            true,
        ],
        ['sell a running Stealth Boy', () => giveAway(barter.uiBarterMode, [running(STEALTH_BOY)]), false, true],
        ['sell a running Geiger counter', () => giveAway(barter.uiBarterMode, [running(GEIGER)]), false, true],
        [
            'sell a burning flare',
            () => {
                const flare = item(FLARE, { amount: 1 })
                dude.inventory = [flare]
                flare.use(dude, true)
                return giveAway(barter.uiBarterMode, [flare])
            },
            false,
            false,
        ],
        // last: it loads the map again
        [
            'enter a map on an occupied tile',
            async () => {
                const c = world.gMap
                    .getObjects()
                    .find((o) => o.type === 'critter' && !o.isPlayer && !o.dead && !free(o.position, dude))
                const target = { ...c.position }
                const mapId = Array.from({ length: 200 }, (_, i) => i).find((i) => lookupMapName(i) === 'artemple')
                world.gMap.loadMapByID(mapId, target, dude.elevation, 0)
                do {
                    await new Promise((r) => setTimeout(r, 300))
                } while (window.globalState.isLoading)
                return tileOf(dude.position) === tileOf(target) ? 'on the critter' : 'on a free tile'
            },
            'on the critter',
            'on a free tile',
        ],
    ]

    window.runSfallCase = async (index, mode) => {
        const keep = {
            perks: dude.perks,
            inventory: dude.inventory,
            position: { ...dude.position },
            party: world.gParty.party,
            placement: Config.ui.partyPlacement,
            fixes: Config.engine.engineFixes,
        }
        const loadsMap = index === cases.length - 1
        dude.perks = []
        Config.engine.engineFixes = mode
        try {
            return { value: await cases[index][1]() }
        } catch (e) {
            return {
                error: String(e?.stack ?? e)
                    .split('\n')
                    .slice(0, 3)
                    .join(' < '),
            }
        } finally {
            Config.engine.engineFixes = keep.fixes
            Config.ui.partyPlacement = keep.placement
            world.gParty.party = keep.party
            dude.perks = keep.perks
            dude.inventory = keep.inventory
            if (!loadsMap) {
                dude.position = keep.position
            }
        }
    }
    return cases.map(([name, , ce, sfall]) => ({ name, ce, sfall }))
}

async function main() {
    const data = dataDir(root, undefined)
    if (!data) {
        console.log('sfallcheck: no extracted game data')
        process.exit(2)
    }
    const t0 = Date.now()
    const server = await startServer(root, data, PORT)
    let session = null
    let ran = 0
    let failed = 0
    try {
        const base = `http://localhost:${PORT}/`
        await waitForServer(base)
        session = await boot(base, 'artemple', 'lua')
        const { page, errors } = session
        const cases = await withTimeout(page.evaluate(install), BATCH_MS, 'set-up')
        const chosen = cases.map((c, i) => ({ ...c, i })).filter((c) => c.name.includes(only))
        // BATCH cases per call: between two calls the page draws a frame, slow in a headless browser
        for (let from = 0; from < chosen.length; from += BATCH) {
            const batch = chosen.slice(from, from + BATCH)
            const run = page.evaluate(
                async (indices) => {
                    const out = []
                    for (const i of indices) {
                        out.push({
                            ce: await window.runSfallCase(i, 'ce'),
                            sfall: await window.runSfallCase(i, 'sfall'),
                        })
                    }
                    return out
                },
                batch.map((c) => c.i),
            )
            const results = await withTimeout(run, BATCH_MS, `"${batch[0].name}" to "${batch.at(-1).name}"`)
            for (const [k, c] of batch.entries()) {
                ran++
                const wrong = ['ce', 'sfall'].filter((mode) => results[k][mode].value !== c[mode])
                if (wrong.length) {
                    failed++
                    console.log(`FAIL ${c.name}`)
                    for (const mode of wrong) {
                        const { error, value } = results[k][mode]
                        console.log(
                            `    ${mode}: ${error ?? JSON.stringify(value)}, expected ${JSON.stringify(c[mode])}`,
                        )
                    }
                } else if (verbose) {
                    console.log(`ok   ${c.name}: ce ${c.ce}, sfall ${c.sfall}`)
                }
            }
        }
        if (errors.length) {
            failed++
            console.log(`page errors: ${errors.slice(0, 5).join(' | ')}`)
        }
    } finally {
        await close(session?.browser)
        server.kill()
    }
    console.log(`sfallcheck: ${ran} cases, ${failed} failed, ${Math.round((Date.now() - t0) / 1000)} s`)
    process.exit(failed || !ran ? 1 : 0)
}

main().catch((e) => {
    console.error(e)
    process.exit(1)
})
