// Browser import, stage export_pros: every proto/<subdir>/*.pro → proto/pro.json.
// A port of tools/exportPRO.py extractPROs + tools/proto.py readPRO. CE ref: proto.cc protoRead,
// protoItemDataRead; critter.cc protoCritterDataRead. ProtoFormat is proto.py's FO1 / DEMO
// switches (setup.py export_pros sets them for DH1 and the DH1 demo): Fallout 1's critters end
// before damageType (fallout1-ce critter.cc critter_read_data), and the 1997 demo's older layout
// (no sound byte in items and scenery, critters end after bodyType, 9-word drugs;
// wiki/dh1_plan.md "DH1 demo"). The Python also makes the empty proto/<subdir>/ folders; a Sink
// has no folders, so only pro.json is written.

import { inOrder } from './convert.js'
import { json, READ_AHEAD, Sink, SourceFS } from './vfs.js'

export const PRO_SUBDIRS = ['items', 'critters', 'scenery', 'walls', 'tiles', 'misc']

const TYPE_ITEM = 0
const TYPE_CRITTER = 1
const TYPE_SCENERY = 2
const TYPE_WALL = 3
const TYPE_TILE = 4
const TYPE_MISC = 5

const SUBTYPE_ARMOR = 0
const SUBTYPE_CONTAINER = 1
const SUBTYPE_DRUG = 2
const SUBTYPE_WEAPON = 3
const SUBTYPE_AMMO = 4
const SUBTYPE_MISC = 5
const SUBTYPE_KEY = 6

const SCENERY_DOOR = 0
const SCENERY_STAIRS = 1
const SCENERY_ELEVATOR = 2
const SCENERY_LADDER_BOTTOM = 3
const SCENERY_LADDER_TOP = 4

type Obj = Record<string, unknown>

/** proto.py FO1 / DEMO (the demo implies FO1). Default: Fallout 2. */
export interface ProtoFormat {
    fo1?: boolean
    demo?: boolean
}

/** A file read front to back; a short read throws, as struct.unpack / ord() do in proto.py. */
class ProReader {
    private pos = 0
    private view: DataView
    constructor(private bytes: Uint8Array) {
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    }
    get left(): number {
        return this.bytes.length - this.pos
    }
    private need(n: number): void {
        if (this.left < n) {
            throw new Error('short read')
        }
    }
    /** read32: big-endian signed int32 */
    i32(): number {
        this.need(4)
        const v = this.view.getInt32(this.pos, false)
        this.pos += 4
        return v
    }
    /** ord(f.read(1)) */
    u8(): number {
        this.need(1)
        return this.bytes[this.pos++]
    }
}

/** proto.py readSoundID: the one-byte sound id, absent in the demo's protos. */
function readSoundID(f: ProReader, fmt: ProtoFormat): number {
    return fmt.demo ? 0 : f.u8()
}

function readScenery(f: ProReader, fmt: ProtoFormat): Obj {
    const obj: Obj = {}
    obj.extendedFlags = f.i32()
    obj.scriptPID = f.i32()
    const subType = f.i32()
    obj.subType = subType
    obj.materialID = f.i32()
    obj.soundID = readSoundID(f, fmt)
    if (subType === SCENERY_DOOR) {
        obj.walkthroughFlag = f.i32()
    } else if (subType === SCENERY_STAIRS) {
        obj.destination = f.i32()
        obj.destinationMap = f.i32()
    } else if (subType === SCENERY_ELEVATOR) {
        obj.elevatorType = f.i32()
        obj.elevatorLevel = f.i32()
    } else if (subType === SCENERY_LADDER_BOTTOM || subType === SCENERY_LADDER_TOP) {
        obj.destination = f.i32()
    }
    return obj
}

/** readWall / readTile: the same three fields. */
function readWallOrTile(f: ProReader): Obj {
    const obj: Obj = {}
    obj.extendedFlags = f.i32()
    obj.scriptID = f.i32()
    obj.material = f.i32()
    return obj
}

function readMisc(f: ProReader): Obj {
    return { extendedFlags: f.i32() }
}

function readDrugEffect(f: ProReader): Obj {
    const obj: Obj = {}
    obj.duration = f.i32()
    obj.amount0 = f.i32()
    obj.amount1 = f.i32()
    obj.amount2 = f.i32()
    return obj
}

const ARMOR_STATS = [
    'DR Normal',
    'DR Laser',
    'DR Fire',
    'DR Plasma',
    'DR Electrical',
    'DR EMP',
    'DR Explosive',
    'DT Normal',
    'DT Laser',
    'DT Fire',
    'DT Plasma',
    'DT Electrical',
    'DT EMP',
    'DT Explosive',
]

function readItem(f: ProReader, fmt: ProtoFormat): Obj {
    const obj: Obj = {}
    // extendedFlags: three raw bytes, then the attackMode byte (protoItemDataRead)
    const flagsExt = [f.u8(), f.u8(), f.u8()]
    const attackMode = f.u8()
    const scriptID = f.i32()
    const subType = f.i32()
    const materialID = f.i32()
    const size = f.i32()
    const weight = f.i32()
    const cost = f.i32()
    const invFRM = f.i32()
    const soundID = readSoundID(f, fmt)

    obj.itemFlags = flagsExt[0]
    obj.actionFlags = flagsExt[1]
    obj.weaponFlags = flagsExt[2]
    obj.attackMode = attackMode
    obj.scriptID = scriptID
    obj.subType = subType
    obj.materialID = materialID
    obj.size = size
    obj.weight = weight
    obj.cost = cost
    obj.invFRM = invFRM
    obj.soundID = soundID

    if (subType === SUBTYPE_WEAPON) {
        for (const k of [
            'animCode',
            'minDmg',
            'maxDmg',
            'dmgType',
            'maxRange1',
            'maxRange2',
            'projPID',
            'minST',
            'APCost1',
            'APCost2',
            'critFail',
            'perk',
            'rounds',
            'caliber',
            'ammoPID',
            'maxAmmo',
        ]) {
            obj[k] = f.i32()
        }
        obj.soundID = f.u8()
    } else if (subType === SUBTYPE_AMMO) {
        for (const k of ['caliber', 'quantity', 'AC modifier', 'DR modifier', 'damMult', 'damDiv']) {
            obj[k] = f.i32()
        }
    } else if (subType === SUBTYPE_ARMOR) {
        obj.AC = f.i32()
        const stats: Obj = {}
        obj.stats = stats
        for (const s of ARMOR_STATS) {
            stats[s] = f.i32()
        }
        obj.perk = f.i32()
        obj.maleFID = f.i32()
        obj.femaleFID = f.i32()
    } else if (subType === SUBTYPE_DRUG && fmt.demo) {
        // the demo's drugs: 9 words, three (stat, amount) pairs and three unread zeros; no delayed
        // effects, no addiction (proto.py readItem, wiki/dh1_plan.md "DH1 demo")
        for (let i = 0; i < 3; i++) {
            obj[`stat${i}`] = f.i32()
            obj[`amount${i}`] = f.i32()
        }
        for (let i = 0; i < 3; i++) {
            f.i32()
        }
        const none = () => ({ duration: 0, amount0: 0, amount1: 0, amount2: 0 })
        obj.firstDelayed = none()
        obj.secondDelayed = none()
        obj.addictionRate = 0
        obj.addictionEffect = -1
        obj.addictionOnset = 0
    } else if (subType === SUBTYPE_DRUG) {
        for (const k of ['stat0', 'stat1', 'stat2', 'amount0', 'amount1', 'amount2']) {
            obj[k] = f.i32()
        }
        obj.firstDelayed = readDrugEffect(f)
        obj.secondDelayed = readDrugEffect(f)
        obj.addictionRate = f.i32()
        obj.addictionEffect = f.i32()
        obj.addictionOnset = f.i32()
    } else if (subType === SUBTYPE_CONTAINER) {
        obj.maxSize = f.i32()
        obj.openFlags = f.i32()
    } else if (subType === SUBTYPE_MISC) {
        obj.powerTypePid = f.i32()
        obj.powerType = f.i32()
        obj.charges = f.i32()
    } else if (subType === SUBTYPE_KEY) {
        obj.keyCode = f.i32()
    }
    return obj
}

const CRITTER_STATS = [
    'STR',
    'PER',
    'END',
    'CHR',
    'INT',
    'AGI',
    'LUK',
    'HP',
    'AP',
    'AC',
    'Unarmed',
    'Melee',
    'Carry',
    'Sequence',
    'Healing Rate',
    'Critical Chance',
    'Better Criticals',
    'DT Normal',
    'DT Laser',
    'DT Fire',
    'DT Plasma',
    'DT Electrical',
    'DT EMP',
    'DT Explosive',
    'DR Normal',
    'DR Laser',
    'DR Fire',
    'DR Plasma',
    'DR Electrical',
    'DR EMP',
    'DR Explosive',
    'DR Radiation',
    'DR Poison',
]

const CRITTER_SKILLS = [
    'Small Guns',
    'Big Guns',
    'Energy Weapons',
    'Unarmed',
    'Melee',
    'Throwing',
    'First Aid',
    'Doctor',
    'Sneak',
    'Lockpick',
    'Steal',
    'Traps',
    'Science',
    'Repair',
    'Speech',
    'Barter',
    'Gambling',
    'Outdoorsman',
]

function readNamed(f: ProReader, names: string[]): Obj {
    const o: Obj = {}
    for (const n of names) {
        o[n] = f.i32()
    }
    return o
}

function readCritter(f: ProReader, fmt: ProtoFormat): Obj {
    const obj: Obj = {}
    obj.actionFlags = f.i32()
    obj.scriptID = f.i32()
    obj.headFID = f.i32()
    obj.AI = f.i32()
    obj.team = f.i32()
    obj.flags = f.i32()
    obj.baseStats = readNamed(f, CRITTER_STATS)
    obj.age = f.i32()
    obj.gender = f.i32()
    obj.bonusStats = readNamed(f, CRITTER_STATS)
    obj.bonusAge = f.i32()
    obj.bonusGender = f.i32()
    obj.skills = readNamed(f, CRITTER_SKILLS)
    obj.bodyType = f.i32()
    if (fmt.demo) {
        // the demo's critters end here: no XP for a kill, the kill type of none
        obj.XPValue = 0
        obj.killType = -1
        obj.damageType = null
        return obj
    }
    obj.XPValue = f.i32()
    obj.killType = f.i32()
    if (fmt.fo1) {
        // fallout1-ce critter.cc critter_read_data: no damageType (proto.py: None)
        obj.damageType = null
        return obj
    }
    // critter.cc protoCritterDataRead: damageType read unconditionally; two vanilla protos
    // are 4 bytes short and CE takes DAMAGE_TYPE_NORMAL (proto.py: a short read → 0)
    obj.damageType = f.left >= 4 ? f.i32() : 0
    return obj
}

/** proto.py readPRO */
export function readPRO(bytes: Uint8Array, fmt: ProtoFormat = {}): Obj {
    const f = new ProReader(bytes)
    const obj: Obj = {}
    const objectTypeAndID = f.i32()
    const textID = f.i32()
    const frmTypeAndID = f.i32()
    const objType = (objectTypeAndID >> 24) & 0xff
    obj.pid = objectTypeAndID & 0xffff
    obj.textID = textID
    obj.type = objType
    obj.frmPID = frmTypeAndID & 0xffff
    obj.frmType = (frmTypeAndID >> 24) & 0xff

    // proto.cc protoRead: TileProto has no lightDistance / lightIntensity
    if (objType === TYPE_TILE) {
        obj.flags = f.i32()
        obj.extra = readWallOrTile(f)
        return obj
    }
    obj.lightDistance = f.i32()
    obj.lightIntensity = f.i32()
    obj.flags = f.i32()
    if (objType === TYPE_ITEM) {
        obj.extra = readItem(f, fmt)
    } else if (objType === TYPE_CRITTER) {
        obj.extra = readCritter(f, fmt)
    } else if (objType === TYPE_SCENERY) {
        obj.extra = readScenery(f, fmt)
    } else if (objType === TYPE_WALL) {
        obj.extra = readWallOrTile(f)
    } else if (objType === TYPE_MISC) {
        obj.extra = readMisc(f)
    }
    return obj
}

export interface ProtoResult {
    count: number
    /** the files readPRO failed on (exportPRO.py onError: "Error reading"), left out */
    errors: string[]
}

export type Progress = (done: number, total: number, label: string) => void

/** exportPRO.py extractPROs("data/proto", "proto") */
export async function exportProtos(
    src: SourceFS,
    out: Sink,
    progress?: Progress,
    fmt: ProtoFormat = {},
): Promise<ProtoResult> {
    const files = PRO_SUBDIRS.map((subdir) => ({
        subdir,
        paths: src.list(new RegExp(`^proto/${subdir}/[^/.][^/]*\\.pro$`, 'i')),
    }))
    const total = files.reduce((n, s) => n + s.paths.length, 0)
    const root: Record<string, Obj> = {}
    const errors: string[] = []
    let done = 0
    for (const { subdir, paths } of files) {
        const obj: Obj = {}
        await inOrder(paths, READ_AHEAD, src.read.bind(src), (data, path) => {
            const base = path.slice(`proto/${subdir}/`.length, -'.pro'.length)
            // int(baseFile) sits outside the try in extractPROs: a non-numeric name stops the stage
            if (!/^\s*[+-]?\d+(?:_\d+)*\s*$/.test(base)) {
                throw new Error(`invalid literal for int() with base 10: '${base}'`)
            }
            const id = parseInt(base.replace(/_/g, ''), 10)
            progress?.(done, total, `${subdir}/${base}`)
            done++
            try {
                obj[id] = readPRO(data, fmt)
            } catch {
                errors.push(path)
            }
        })
        root[subdir] = obj
    }
    await out.write('proto/pro.json', json(root))
    return { count: done - errors.length, errors }
}
