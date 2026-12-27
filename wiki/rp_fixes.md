# Restoration Project / Unofficial Patch: which fixes belong in the engine

Audit 2026-12-15. Goal: take the *engine* fixes that RP and UP rely on into DH2 itself, and leave the
rest (script and data fixes, restored content) to the mod, read from the user's own install as
`wiki/upu_support.md` already does for UPU.

Sources (read, not copied):
- Unofficial Patch, updated (UPU) — `BGforgeNet/Fallout2_Unofficial_Patch`, `docs/changelog.md`,
  `docs/up-changelog.txt` (killap's UP), `extra/package/ddraw.ini`
- Restoration Project, updated (RPU) — `BGforgeNet/Fallout2_Restoration_Project`, `docs/changelog.md`,
  `docs/rp-changelog.txt`, `docs/rp-new_content.txt`
- sfall — `sfall-team/sfall`, `sfall/Modules/BugFixes.cpp` (`BugFixes::init`, last commit 6bcfc6f051,
  2026-12-01)
- CE — `raw/fallout2-ce/src/` (ported sfall fixes carry a `SFALL` comment, 445 of them)

## 1. What RP and UP actually change

| Part | What it is | Where it belongs in DH2 |
|---|---|---|
| Script / data fixes | Almost every UP changelog entry (~870 in killap's list, ~480 more in UPU): quests, dialogue, protos, maps | **Mod.** It is UPU's data; DH2 already loads it (`mods/upu/`, `wiki/upu_support.md`) |
| Restored content | RP's new locations (EPA, Abbey, Vault Village, Slaver's Camp, Den residential …), perks, karma titles | **Mod**, optionally as its own game profile (as `dh1demo`) |
| Engine fixes | Not part of UP/RP at all: they come from **sfall**, which both require. UP's own changelog credits the few that need it ("thanks to Timeslip's engine tweaks") | **DH2 code** — this document |

UPU's shipped `ddraw.ini` switches on no bug fix: sfall's fixes in `BugFixes::init` are on
unconditionally (a handful have an ini switch, default on). So the engine side of "RP's fixes" is
exactly sfall's `BugFixes::init` list.

Script fixes must stay data. They are other people's work, and DH2's own script fixes
(`[dh2] script_fixes`, `wiki/lua_scripts.md` → "Script fixes") are a separate thing.

## 2. sfall's bug fixes against CE and DH2

193 entries checked (3 slices of `BugFixes::init`). Counts:

| | Count |
|---|---|
| CE has it, DH2 has it | 55 |
| CE has it, DH2 n.a. (DOM UI, JSON saves, JS numbers) | ~14 |
| CE lacks it, DH2 avoids the bug anyway (own design) | 13 |
| **CE lacks it, DH2 lacks it** (sfall-only gaps) | **32** |
| Platform / debug only (Windows, DirectX, HRP, memory leaks) | ~11 |
| Not decided in at least one column | ~55 |

Nothing was found that CE has and DH2 definitely lacks.

### 2.1 The gaps: sfall-only fixes DH2 does not have (32)

These go beyond CE, so each needs a switch (CLAUDE.md: DH2 follows CE). Decided 2026-12-15: **one
`[dh2]` key for all of them**, `engine_fixes=ce` (default, CE's behaviour) or `engine_fixes=sfall`
(every fix in this section).

`[dh2] profile=ce` keeps it at `ce`; a game profile for UPU / RP sets them to `sfall`, since those
mods' scripts were written and tested against sfall. A key written in `[dh2]` still wins.

**Script functions** — matter most for mods, whose scripts expect sfall's behaviour. **Done 2026-12-15**
(known_bugs EF1), all six under `engine_fixes=sfall`:

| Fix | CE | DH2 |
|---|---|---|
| `critter_add_trait` / `critter_rm_trait` honour the amount argument | `interpreter_extra.cc opCritterAddTrait` | `scripting/opcodes/critter.ts` |
| `attack_complex`: result flags, death flag, minimum damage on a miss | `combat.cc` (FIXME ~3516) | `scripting/opcodes/combat.ts` |
| `dialogue_reaction`: argument mapped to good / neutral / bad | `opGameDialogReaction` | `scripting/opcodes/dialogue.ts` |
| `float_msg` purple and black use the right colours | `opFloatMessage` | `floatText.ts` |
| `tile_is_visible` tests the real screen rectangle | `tileIsVisible` | `scripting/opcodes/map.ts` |
| `pickup_obj` / `drop_obj` / `use_obj` act on self, not target_obj | `opPickup`, `opDrop`, `opUseObject` | `opcodes/inventory.ts`, `objects.ts` — **DH2 follows CE on purpose (AG61)**; only under the switch |

**Combat and AI, items, world map, other** — done 2026-12-15 under `engine_fixes=sfall` (known_bugs EF2:
21 done (push with EF4), the empty encounter table already in DH2; multihex
closing-in and the dead_bodies_age fix in part). The rows as found:

**Combat and AI:**

| Fix | CE | DH2 |
|---|---|---|
| AP refilled at each critter's own turn, not at round start | `combat.cc _combat_set_move_all` | `combat/Combat.ts setMoveAll` |
| Knocked-down NPCs stand up when combat ends | `combat.cc _combat_over` | `Combat.ts` (player only) |
| Instant-death critical with 0 damage still deals 1 | `attackComputeDamage` | `combat/` |
| Can't push a knocked-down teammate | `actions.cc actionCheckPush` | `uiContextMenu.ts` |
| Multihex critters don't overlap their target when closing in; retarget tile checked for the mover's size; no animation loop next to a multihex target | `combat_ai.cc _ai_move_steps_closer`, `_cai_retargetTileFromFriendlyFire` | `combat/combatAiActions.ts` |
| AI armour score leaves out EMP | `_ai_search_inven_armor` | `Combat.ts` |
| NPCs don't try to reload empty melee weapons / the Solar Scorcher | `_ai_search_inven_weap` | `Combat.ts` |
| NPCs don't unequip powered melee / unarmed weapons when looking for ammo | `aiHaveAmmo` | `Combat.ts` |
| NPC pickup loop in combat; right "too heavy" message for NPCs | `proto_instance.cc _obj_pickup` | `object/objUse.ts` |
| Shiv counts as a weapon | `item.cc itemGetType` (kept as MISC **on purpose**) | `Combat.ts ceItemType` |

**Items and barter:**

| Fix | CE | DH2 |
|---|---|---|
| Addiction tracked per NPC, not through the player's GVARs; Jet re-arms every 7 days | `item.cc dudeIsAddicted` | `drugs.ts` |
| Used Geiger counter / Stealth Boy can be sold | `inventory.cc` barter | `uiBarter/screen.ts` |
| Overloaded player / NPC can still sell or give in barter | `_barter_attempt_transaction` | `uiBarter/screen.ts` |
| Lighting a stacked flare lights only one | `_obj_use_flare` | `object/Obj.ts useFlare` |

**World map and maps:**

| Fix | CE | DH2 |
|---|---|---|
| Marking an area known: Scout ignored, circle-corrected position, visited tiles not re-darkened | `worldmap.cc wmAreaMarkVisitedState` | `worldmap/Worldmap.ts` |
| "Fill_W" uncovers every tile to the left edge | `wmSubTileMarkRadiusVisited` | `Worldmap.ts` |
| Out-of-gas car area not matched before a town circle covering it | `wmMatchWorldPosToArea` | `Worldmap.ts withinArea` |
| An empty encounter table doesn't leave the player on an empty map | `wmRndEncounterPick` | `worldmap/encounters.ts` |
| Player put on a nearby free tile when the entrance tile is occupied | `map.cc mapHandleTransition` | `map/mapLoader.ts` |
| Multihex party members placed correctly on map entry | `_partyMemberSyncPosition` | `map/GameMap.ts placeParty` |
| Critters don't heal on map entry with `dead_bodies_age=No` | `_map_age_dead_critters` | `map/mapLoader.ts` |

**Other:**

| Fix | CE | DH2 |
|---|---|---|
| Right death ending when some endings are disabled | `endgameSetupDeathEnding` | `endgame/deathEndings.ts` |
| Right message when repairing a dead robot | `skill.cc` | `skillUse.ts` |
| Print-to-file sheet shows Sequence, not Strength | `characterPrintToFile` (FIXME) | `uiCharacter/printSheet.ts` (copies CE) |

### 2.2 DH2 already avoids, CE does not (13)

Bonus Move after save/load in combat · drug-effect saves keep the pid · party armour AC on level-up ·
party level-up while drugged · SPECIAL ≤ 0 in character creation · equipped items' weight when stealing ·
dodge animation on doors · destroy_p_proc on explosion deaths · AI retrieve (partial) · start_gdialog
speaker (partial) · combat end with no hostiles (partial) · level-97 double level-up and Here and Now at
max level (side effects of DH2's XP formula). Check these are intended before the switch decides them.

### 2.3 Not decided yet

Each needs a closer look before it goes into 2.1 or out. sfall slice 1 (lines 3996–4310): AI cap reset
on load, Pip-Boy stray clicks and duplicate sound, picking up a single item over a stack, drag-reload
with two ammo boxes, pathing to a multihex centre, `critter_state` after a wake-up, stand-up rules,
"NPC turns into a container" on load, `gdialog_mod_barter` without the flag, bag in hand, opening a bag
ignores worn items. Slice 2 (4311–4630): AP lights after load, stray-shot hit message, damage_p_proc on
misses, arrival hex, script-killed critters moving, `\n` in barter examine, multi-line item separator,
Tag! exploit, `has_skill` with a bad skill, party corpse removal, automap reveal, start-procedure slot,
move-to-tile distance, Bonus Move for walking to objects. Slice 3 (4631–4946): death-screen narration,
review window name, pending events after each combat sequence, multihex shot-blocked walk, dying player
knocked onto an exit grid, `obj_open` on non-doors, `create_object_sid` script init and sid 0,
main-menu music, load-time ammo fix, Tag!/Mutate! windows, over-filled weapon reload, file list end,
double click sound, powered melee out of ammo, failed encounter group, `proto_data`, map index bounds,
AI distance cap, combat XP when combat ends by elevation change, weapon FID after load.

## 3. Next steps

1. ~~Add the `engine_fixes` key~~ — done 2026-12-15 (`src/engineFixes.ts`, `Config.engine.engineFixes`).
2. Settle 2.3 (read CE + DH2 for each), move rows to 2.1 or drop them.
3. ~~Implement 2.1~~ — done (EF1, EF2), each fix checked off and on by `npm run sfallcheck`
   (wiki/autocrawler.md §70, 2026-12-27). Next: play-test with `engine_fixes=sfall` (UPU install), and
   the two CE gaps found on the way (EF4) — fixed 2026-12-15.
4. RP's restored content: a `setup.py --game` profile once an RP install is at hand (pipeline change,
   needs approval).
