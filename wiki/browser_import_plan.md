# Browser import: start DarkHarold2 without the Python pipeline

Status: plan + working prototype (2026-12-17, branch `claude/browser-import`). Measured on the
Steam Fallout 2 1.02 US install, Windows 11, 22 logical cores, Chromium (the desktop app's
browser pane), Node 24, CPython 3.12.

## Goal and rules

The player drops their **own** game files on a page (Fallout 2: `master.dat`, `critter.dat`,
`patch000.dat`, plus the install's `sound/music` folder; Fallout 1: `MASTER.DAT`, `CRITTER.DAT`;
the 1997 demo: `Falldemo.dat`). The browser converts them **once** into the layout the engine
already reads (PNG, JSON, WAV, the raw `.int` / `.msg` / `.txt` files), keeps the result in the
browser's private storage (OPFS) and the engine loads it as before.

- The engine still reads only pre-baked files — no DAT parsing at run time (CLAUDE.md). The
  conversion is a one-time import step, like `tools/setup.py`, just running in the browser.
- No game data in the repo or on a server: nothing is uploaded; the files go from the player's
  disk into the worker and from there into OPFS of the same origin.
- The Python pipeline stays as it is (`tools/` unchanged). The TypeScript import is a second
  front end that writes the same output.

## 1. Which `tools/setup.py` stages a playable start needs

| Stage (`STAGES`) | Needed? | Why / browser import |
|---|---|---|
| `crit_table` | no | CE's critical tables are compiled in (`src/criticalEffects/ceTables.ts`); `lut/criticalTables.json` is no longer read. |
| `extract_dats` | **yes** (as a mount) | The import reads the DATs in place (`src/import/dat.ts`); only what the engine reads raw is copied (`copy_raw`: scripts `.int`, `text/**`, `data/*.txt`, premade characters, `.msk`, `.lip`, fonts `.fon`/`.aaf`, `art/inven/inven.lst`). |
| `export_images` | **yes** | Every sprite sheet + `art/imageMap.json`; also the egg / highlight alpha masks (`export_mask_frms`). |
| `stitch_worldmap` | yes (world map) | `art/worldmap.png`; the first map plays without it, travel needs it. |
| `make_cutouts` | yes (UI) | Two interface cut-outs (load/save plate, Pip-Boy socket). |
| `export_fonts` | yes (UI) | Font atlases + `font*_aaf.woff` (`[dh2] pixel_font`; without it the browser font). |
| `export_pros` | **yes** | `proto/pro.json`. |
| `export_maps` | **yes** | `maps/*.json` + `.images.json`. |
| `convert_lsts` | **yes** | `lut/lst/*.json`. |
| `convert_endgame` | yes (ending) | `lut/endgame.json`, `lut/enddeath.json`. |
| `convert_gam` | **yes** | `data/gvars.json`, `data/maps/*.mvars.json`. |
| `export_audio` | optional | Sound effects + music as WAV. The game runs silent without it. |
| `export_movies` | optional | **Done 2026-12-26** without ffmpeg: the import keeps the `.mve` files (about 210 MB for Fallout 2) and `src/mvePlayer.ts` plays them with `src/mve.ts`, a port of CE `movie_lib.cc`. |
| `export_speech` | optional | **Done 2026-12-26** without ffmpeg: the import keeps the `.acm` files (92 MB for Fallout 2, 110 MB for Fallout 1; as WAV about 400 MB) and `src/speechAudio.ts` decodes a line when it is spoken (2 ms on average, 30 ms the longest). |
| `decompile_scripts` | optional | The VM backend runs the `.int` files; `main.ts` already falls back to it when `data/scripts/obj_dude.lua` is missing (verified in the prototype: "no decompiled scripts … running the .int scripts"). |
| `write_config` | no | Without `fallout2.cfg` the engine uses CE defaults (`loadFallout2Cfg`); options persist in localStorage. |
| `build_mods` | optional | The Unofficial Patch etc.: a second import of the mod `.dat` into `mods/<name>/` — later. |
| `compile_ts` | no | The deployed site ships `js/`. |

## 2. Two ways, measured

### (a) Run the Python tools under Pyodide

Pyodide 0.29 / "314.0.8" (CPython 3.14, numpy 2.4.6, Pillow 12.2.0, fontTools 4.62.1), measured in
Node (same V8 / WebAssembly engine as Chrome) on the unmodified `tools/*.py`:

| Workload | native CPython | Pyodide | ratio |
|---|---|---|---|
| dat2: patch000.dat, all 489 files | 0.045 s | 0.050 s | 1.1× |
| dat2: master.dat fully unpacked (543 MB) | 2.83 s | 3.26 s (MEMFS 4.10 s) | 1.15–1.45× |
| frmpixels.exportFRM, 200 FRMs → PNG | 2.22 s | 2.88 s | 1.3× |
| fomap.exportMap, 5 maps | 2.46 s | 2.38 s | ~1.0–1.4× |
| acmDecoder, 20 sfx | 1.12 s | 1.60 s | 1.4–2.1× |
| int2lua, 20 scripts | 1.31 s | 1.36 s | 1.0–1.5× |

- **Download**: 17.8 MB raw / ~10 MB Brotli (pyodide.asm.wasm 9.2 MB, stdlib 2.4 MB, numpy 2.8 MB,
  Pillow 1.0 MB, fontTools 1.1 MB), plus the `tools/*.py` sources. **Cold start** 3–4 s.
- **Does not run as is**: `multiprocessing.Pool` (`exportImagesPar`), threads, `subprocess`
  (ffmpeg for movies / speech). Parallel work means N workers, each with its own Pyodide
  (~3 s and ≥150 MB each).
- **Memory**: the three DATs in MEMFS + a full unpack: ~750 MB process peak; the wasm heap
  itself stays small (155 MB).
- **Estimate**: the native pipeline's single-process time × 1.3–1.5. Native times of the stages
  (this machine, `tools/setup.py --stages <one>`): extract_dats 16 s, export_images 138 s
  (2 processes, ~260 s of CPU), stitch_worldmap 2 s, make_cutouts 1 s, export_fonts 3 s,
  export_pros 52 s, export_maps 56 s, decompile_scripts 57 s, export_audio 342 s. Without audio
  and Lua that is ~330 s of CPU → **~7–8 min in one Pyodide worker, ~3 min with 4 workers**,
  plus the OPFS writes. With audio add another 7–8 min.

### (b) Port the needed stages to TypeScript (the prototype)

`src/import/` (21 files, ~170 kB source, compiled into `js/import/`, no runtime dependency):

| Module | Port of | Checked against the Python output (whole vanilla F2) |
|---|---|---|
| `dat.ts` | `dat2.py` (+ DAT1 / LZSS for Fallout 1 and the demo, fallout1-ce db.cc / lzss.cc) | F2 DATs and F1 `MASTER.DAT` (19 784 entries, 477 MB) unpack without an error |
| `frm.ts`, `images.ts`, `png.ts` | `frmpixels.py`, `exportImagesPar.py`, `pal.py` | imageMap 12 715 / 12 715 entries equal; 500 sampled sheets pixel-equal |
| `masks.ts`, `worldmap.ts`, `cutouts.ts` | `export_mask_frms.py`, `stitchWorldmap.py`, `makeCutouts.py` | pixel-equal (incl. Pillow's ellipse rasteriser) |
| `fonts.ts` | `exportFonts.py` incl. the fontTools WOFF (glyf, cmap, COLRv1/CPAL) | 10 atlases pixel-equal, JSON equal, 5 WOFF table-equal and rendering-equal in Chromium |
| `protos.ts` | `exportPRO.py`, `proto.py` | `pro.json` value- and key-order-equal (7 650 protos) |
| `lst.ts`, `gam.ts`, `endgame.ts` | `convertLST.py`, `parse_gam.py`, `convertEndgame.py` | 24 / 157 / 2 files equal |
| `maps.ts` | `fomap.py` + `setup.py export_maps` | 153 / 153 maps equal, `.images.json` set-equal |
| `audio.ts` | `acmDecoder.py`, `acmMono.py`, `convertAudio.py` | 1 382 / 1 382 WAV byte-equal |
| `importer.ts`, `worker.ts`, `opfs.ts`, `page.ts` | `setup.py` main | — |
| `swServe.ts` (+ `/sw.js`) | — (the server) | see 3 |

Timings — Node, one thread, everything in memory:

| Stage | TS (Node) | Python native |
|---|---|---|
| DAT directories (master + critter + patch000) | 0.05–0.15 s | (part of extract 16 s) |
| export_images (12 715 sheets) | 68 s | 138 s with 2 processes |
| export_pros | 5.8 s | 52 s |
| export_maps (153) | 8.6 s | 56 s |
| convert_lsts + gam + endgame | 0.3 s | ~2 s |
| fonts + worldmap + cutouts + masks | ~1.1 s | ~6 s |
| export_audio (1 382 files) | 6–9 s | 342 s |

**In the browser** (Chromium, one dedicated worker, from the three dropped DATs into OPFS,
music not dropped; complete run with every required stage plus sound effects):

| Stage | time | files | MB written |
|---|---|---|---|
| read the archive directories | 0.05–0.11 s | 30 262 entries | — |
| copy_raw | 13 s | 4 622 | 23.9 |
| export_images (+ masks) | 88–92 s | 12 716 | 242.6 |
| export_pros | 5.8 s | 1 | 2.0 |
| convert_lsts / gam / endgame | 0.5 s | 183 | 0.4 |
| export_maps | 5.3 s | 306 | 110.6 |
| export_audio (sfx; music when dropped) | 5.1 s | 1 361 | 72.4 |
| stitch_worldmap + make_cutouts + export_fonts | ~2 s | 28 | 2.2 |
| **total** | **~2 min** (123 s; 184 s on a busy machine) | ~19 200 | **~457 MB** OPFS |

Three full runs: 121 s, 123 s, 184 s (the last while other sessions loaded the CPU — export_images
133 s instead of 88 s). Music adds 21 files, ~300 MB of WAV (Python's audio/ is 380 MB with them).

**2026-12-28: the pack and the helper workers.** Making a file in OPFS took 25–35 ms on another run of the
same machine (mostly `createSyncAccessHandle`), whatever its size, and an install with 29 520 loose files
took 698 s. Now everything goes into one file (`opfs.ts`: `pack.bin`, places in `pack.json`); archives are
read in blocks of 1 MiB (`vfs.ts BlockBlob`), loose files 16 ahead (`convert.ts inOrder`); pictures and
sounds are converted in up to 8 helper workers, half of the cores (`pool.ts`, `convertWorker.ts`), on the
import worker itself where it cannot start any. The same install: 86 s with reading the folder
(copy_raw 6.7, export_images 38, export_pros 4.2, export_maps 3.0, export_audio 2.2, speech and movies
1.5 s). The service worker and `importCache.ts` look in the pack first; older imports still work. The
table above and the next paragraph are from before it.

Where the time goes: `copy_raw` writes 4 622 small files at ~3 ms each — the OPFS per-file cost
(open + sync access handle + close), not the bytes. `export_images` is ~70 % PNG deflate
(`CompressionStream`) and ~30 % OPFS writes. Both parallelise: the DAT `File` objects can be
posted to N workers, each takes every N-th image (no shared state but the image map, merged at
the end) — expected ~25–30 s with 4 workers.

### Comparison

| Criterion | (a) Pyodide | (b) TypeScript port |
|---|---|---|
| Import time (F2, no movies / speech / Lua) | ~7–8 min one worker, ~3 min with 4 (estimate) + OPFS | **~2 min measured** one worker; ~45 s expected with 4 |
| Import time with sound | +7–8 min | **+5 s** |
| Peak memory | ~750 MB per worker (DATs in MEMFS) | DATs read in place with `Blob.slice`; per file only its bytes (largest sheet ~50 MB) |
| Extra download | ~10 MB Brotli (17.8 MB raw), every first visit | **0** (the ~170 kB source compiles into `js/import/`, loaded only by `import.html`) |
| Movies / speech | no (subprocess / ffmpeg) | the original files, decoded while playing (2026-12-26) |
| Lua scripts | int2lua runs (1.0–1.5×) | **not ported**: VM backend (`.int`) instead |
| Maintenance | **one** code base: a pipeline fix lands in both | two implementations of the same converters; drift risk |
| Correctness risk | none beyond Pyodide quirks | every port checked value / pixel / byte-equal against Python on the full vanilla data |

### Recommendation

**(b) the TypeScript port**, with a parity check as the guard against drift:

1. The TS port is 3–4× faster on one core and needs no 10 MB runtime; for audio it is ~60×
   faster (the Python ACM decoder is the slowest stage of the whole pipeline).
2. The maintenance cost is real but small: the converters change rarely (the last format
   changes were the sheet grid and `actionFrame`); each port is a file of 80–850 lines.
   `npm run importcheck` (local, needs the game data, like `parity`; **done**, see below) runs the
   TS port on the install and diffs its output with the Python pipeline's — the Node checks of
   this prototype, made permanent. A change to `tools/*.py` then fails the check until the TS
   side follows.
3. Lua stays the Python pipeline's job for now: the browser import runs the VM backend, which
   both backends share (`Script`), so gameplay is the same. Porting `int2lua.py` (2 255 lines)
   is the largest single piece and can come later — or that one stage can run under Pyodide on
   demand, only when the player asks for the Lua backend (int2lua needs no numpy/Pillow:
   Pyodide core alone, ~6 MB).

Pyodide remains the fallback for any stage that is not worth porting (int2lua above).

### Drift check: `npm run importcheck` (2026-12-18)

`tools/importcheck.mjs` runs the compiled `js/import/` stages in Node on the install, in memory,
and compares every file they write with what `tools/setup.py` wrote:

```
npm run importcheck -- [<install> [<reference>]] [--game dh2|dh1|dh1demo] [--stages a,b] [--sample N] [--no-audio] [--maps a,b] [--show N]
```

`--game dh1` / `dh1demo` (2026-12-20): the Fallout 1 install (default the Steam folder) or the
demo's folder, mounted as `setup.py --game` does, against `games/dh1` / `games/dh1demo`.

- `<install>`: the folder with `master.dat`, `critter.dat`, `patch000.dat` (default: the Steam
  install, as `tools/dat2.mjs masterDatPath`; `DH2_INSTALL`). Mounted as `extract_dats` reads
  it: the DATs in order plus the music folders of `copy_music`. The install's loose `data/` is not
  read, because `setup.py` does not read it (`import.html` does lay it over the DATs).
- `<reference>`: where `setup.py` wrote `art/`, `proto/`, `maps/`, `lut/`, `data/`, `audio/`
  (default: the repo root; `DH2_REFERENCE`). Without an install or that output: exit 2 (skipped).
- `--sample N` compares ~N of the `export_images` sheets (`art/imageMap.json` always).
  `export_audio` runs when the reference has `audio/`.
- Comparison: JSON parsed and compared deeply (`maps/*.images.json` as a set). PNG decoded:
  RGBA pixels, plus the palette entries in use when both are palette pictures. WAV and the raw
  copies byte for byte. WOFF per uncompressed sfnt table: the zlib level differs, and so does
  fontTools' table encoding. So `COLR` is compared by what each glyph paints (fontTools'
  `buildCOLR` shares layer runs), `cmap` by its Unicode mapping, `glyf`/`loca` by the decoded
  outlines, and `head` without its checksum and timestamps. Every other table is byte-equal.
- Per stage: equal / differs / missing (TS wrote it, the reference lacks it) / extra (the
  reference has it in the stage's output, TS did not write it). Exit 1 on any of them. Shown but
  not failing: *stale* means an export_images PNG with no `.frm` / `.fr0` in the install, a
  leftover of an older run (`art/intrface/egg2.png` here). For copy_raw, an extra counts only
  if it is a kind of file the DATs supply, so `decompile_scripts`' `variable_names.tsv` is not one.
  A path written twice is judged by its last write: `egg.png` / `hilight*.png` are painted, then
  `export_mask_frms` rewrites them.
- Part of `npm run checks`. A full run takes ~5 min, most of it decoding 12 715 reference PNGs;
  `--sample 500 --no-audio` takes ~1 min.

First run (Steam F2 1.02 US, 2026-12-18): every stage equal. copy_raw 4 622, export_images
12 716 (`imageMap.json` + sheets + masks), world map, 2 cutouts, fonts 25, `pro.json`, LST 24,
GAM 157, endgame 2, maps 306 (153 maps), audio 1 382. It found one drift on the way: CA252
(`66fc31ee`, "pictures with their own palette are exported opaque") had changed
`exportImagesPar.py` / `frmpixels.py` after the port. The 32 ending slides, death, help and seq
screens came out with index 0 transparent. `images.ts` / `png.ts` now follow it.

## 3. How the engine loads from the browser storage

**Service worker** (`/sw.js` → `js/import/swServe.js`, prototype): registered by
`import.html`, scope = the site root. For a same-origin `GET` / `HEAD` under `art/`, `proto/`,
`maps/`, `lut/`, `data/`, `audio/` or `fallout2.cfg` it looks the path up in OPFS
`dh2import/<path>` (lower case) and answers from there; everything else — `js/`, `shaders/`,
the tracked `lut/color_*.json`, a file the import lacks — goes to the network unchanged.
`Last-Modified` is the import time, so `main.ts fileStamp` / `cachedJSON` and the art version
(`setArtVersion`) change after a new import exactly as after a pipeline re-run.

So **no engine code changes** (except the one prefetch below): `assetUrl()`, the `getFile*` helpers, `<img>`, CSS `url()`,
`fetch`, `new Audio`, and the synchronous XHRs of `fileCache.ts` all hit the service worker.
Verified in the prototype: `play.html` served from a checkout with **no** `art/`, `proto/`,
`maps/`, `data/`, `audio/` loads its interface art, texts, `.lst` tables, `gvars.json`, fonts
and the map from OPFS (network log: those requests answered by the worker, `X-DH2-Import: 1`).

Limits of the service worker way:
- **Synchronous XHRs bypass the service worker in Chromium** (tested: `open(…, false)` on a file
  the worker serves returns the plain server's 404). The engine already loads almost everything
  asynchronously first (`fileCache.ts prefetchAssets`, `map/prefetch.ts`, code_quality Q13); in the
  test the only blocking request was `data/scripts/obj_dude.int` after the Lua → VM fallback
  (the boot prefetch had asked for the `.lua`). Fixed in `main.ts` (the `.int` is prefetched when the
  backend falls back). Any other synchronous read would fail under the import. **Done
  (2026-12-19):** `SMOKE_IMPORT=1 npm run smoke` (below) fails a map on every synchronous request for
  a game file; a CI-style check per map (`storycrawl`) is still worth it before the import ships.
- A hard reload (Ctrl+Shift+R) bypasses the worker for that load, and the first visit after an
  import may come before the worker controls the page. **Done (2026-12-19):** the `play.html` guard
  (`src/dataGuard.ts`, first thing in `main.ts window.onload`) — see "The play.html guard" below.
- Private browsing / storage eviction: the page asks `navigator.storage.persist()`. Quota is
  ample (Chrome: 6.4 GB in the test profile; the import needs ~0.5 GB, ~0.8 GB with music).

**The play.html guard** (`src/dataGuard.ts`, 2026-12-19). Before any asset load (only the static
`<img>`s and `ui.css` of `play.html` come earlier):
- page controlled by the worker → one `HEAD art/imageMap.json` (the worker answers from the import,
  else the network) → boot; a 404 → the message below;
- not controlled → the same `HEAD` and, beside it, an OPFS look-up of `dh2import/import.json`. An
  import exists → register / await the worker (10 s at most), set the sessionStorage flag
  `dh2.importReload`, reload once (a controlled load clears the flag; a second uncontrolled one with
  the flag set does not reload again: no loop). No import, but the pipeline's `art/imageMap.json` →
  boot as before (one `HEAD` more than before);
- no data at all → a full-page message linking to `import.html` and naming `tools/setup.py`; no boot.

**Smoke test of an import-only setup** (`SMOKE_IMPORT=1 npm run smoke`, 2026-12-19). `tools/importProfile.mjs`
serves the project without `art/`, `proto/`, `maps/`, `data/`, `audio/`, `mods/`, `fallout2.cfg` and the
generated `lut/` files (the git-tracked `lut/` stay). The import lives in a persistent Playwright profile
(`IMPORT_PROFILE`, default `<tmp>/dh2-smoke-import`; OPFS is per origin, so the scripts share one port,
`IMPORT_PORT`, default 8131). It is made once by picking the install folder (`IMPORT_SRC`, default the
Steam folder) in import.html's folder input, as a player does, and reused; `SMOKE_IMPORT=fresh` deletes
the profile and imports again (after a change to `src/import/`). Checks: a profile without the import
shows the guard's message; the first map survives a hard reload (CDP `Page.reload ignoreCache`); each
map boots under the worker with 0 page errors and 0 synchronous requests for a game file (they would
miss the worker).

**Story crawl under the import** (`STORY_IMPORT=1 npm run storycrawl`, 2026-12-19): the same server and
profile, the VM only (an import has no `.lua`); fails on page errors and on every synchronous request
for a game file, listed by folder. `--compare` a pipeline run (`--save`) checks that the import plays the
same story.

The synchronous reads it found, each fixed by a prefetch (2026-12-19):
- `data/ddraw.ini` (`sfallIni.ts`): `criticalEffects/table.ts` built its tables while the modules
  loaded — now on first use (`criticalHitTables()`); `main.ts` prefetches the file before the
  `SkipOpeningMovies` check (an install without sfall has no `ddraw.ini`: a kept 404, CE's defaults).
  The import copies the install folder's `ddraw.ini` to `data/ddraw.ini` as `setup.py` does
  (`page.ts classify`: a loose file, written by `copy_raw`; 2026-12-19);
- `data/scripts/scripts.lst` (`data.ts lookupScriptName`): read from `lut/lst/scripts.json`, the same
  lines, prefetched at boot; the import keeps no `.lst` but `art/inven/inven.lst`;
- `lut/lst/art_*.json` (`pro.ts lookupArt`): every art list in `bootFiles`, not only items / intrface;
- `data/text/english/dialog/<script>.msg` (`loadMessageFile`, a script's first `message_str`):
  `map/prefetch.ts` fetches the .msg of every script it fetches (a script without one: a 404 there);
- scripts the map's scripts create objects with (`create_object_sid` with a constant sid: the car
  and its trunk on `denbus1`): `map/prefetch.ts` scans the prefetched `.int`s (op `0x80b7` after a
  constant push) and fetches those scripts and their .msg too. Not for the `.lua` backend, which the
  import does not have.

Found by the story crawl (arvillag, klamall, kladwtwn, denbus1), each fixed without a synchronous
request (2026-12-19):
- `data/text/english/game/inventry.msg` and the other game texts read on first use (barter, the
  character screen, Pip-Boy, combat, examine — `pro_scen` / `pro_wall` / `pro_misc` / `pro_tile` names
  the scenery): all in `bootFiles` (the crawl stopped at the first barter);
- other scripts' messages (`message_str(SCRIPT_GENERIC, …)`, the door and container texts; 526
  requests in one crawl, a failed load is not kept): the `.int` scan also takes `message_str` (op
  `0x8105` after two constant pushes) and prefetches those `.msg`, for the created scripts too;
- the talking heads' `data/sound/speech/<head>/*.lip` (`talkingHead.ts startLips`): fetched
  asynchronously, then the speech and lip sync start (the speech's `Audio` loads asynchronously
  anyway); a newer line or `endLips` meanwhile drops the start;
- the movie side files (`art/cuts/<name>.json`, `data/art/cuts/<name>.cfg`, the `.sve` subtitles —
  `vsuit` in arvillag): `gameMoviePlay` fetches them before it builds the player;
- the crawler itself loaded each map without the prefetch the game's map changes do
  (`autocrawler/story.ts loadMapQuietly` → `prefetchMap` now).

Result (Steam install picked as a folder; 19 418 files, 777 MB, 575 s headless): smoke — artemple,
klamall, denbus1 `ok`, `syncXhr` 0 each, the hard-reload and no-data checks `ok`; storycrawl — 4 maps,
6922 trace lines, 0 page errors, 0 synchronous requests. With the pipeline's data
(`SMOKE_SYNC_XHR=1 npm run smoke`): synchronous requests 0 / 0 / 2 (were 1 / 3 / 6 on 2026-12-08, the
2 are the car's `.lua` scripts). Story traces: the pipeline crawl of this branch is the same as the
base commit's (VM and Lua; kladwtwn inconclusive, the crawler's dialogue timing), and the import's VM
traces the same as the pipeline's for klamall and denbus1 (arvillag, kladwtwn inconclusive the same way,
as VM against Lua on the pipeline).
World-map exits (2026-12-19): `enterArea` (an area without a town map), `enterWilderness` and a town
map's entrance (`uiWorldmap.ts enterAreaEntrance`) called `loadMap` straight away, so every file of the
map was a synchronous request. They now go through `Worldmap.ts loadMapFromWorldmap`: the map's files
first (`prefetchMap`), then the state changes and `loadMap`; the world map stays open meanwhile and
ignores a second exit. They return a promise that resolves once `loadMap` ran, and the action
recorder's replay awaits it (the reason they had stayed synchronous, code_quality Q13). `prefetchMap`
also takes the map script from the map JSON (`script`, as `mapLoader.ts`): the random desert maps run
`rnddsrt`, not `desert1`. Checked under the import with each exit driven in the page (Klamath without
its town map → kladwtwn, the wilderness → desert1, the Den's entrance 0 → denbus1): 0 synchronous
requests, 0 page errors. A recording of the three replays (`STORY_IMPORT=1 npm run storycrawl --
--replay … --backends vm`) with each map loaded in order and 0 synchronous requests; its other
divergences only say the test recording did not open the world map first (a recording made in play
does, by walking onto an exit grid).

Still synchronous, and so failing under the import when they happen: a script a script creates with a
computed sid or from its proto, and a `.msg` read with a computed list number.

**2026-12-26, no more single fixes for the small files:** a player's import showed no premade characters, no
splash pictures, and the exit grid into the Temple of Trials did not load its map — all synchronous reads.
Now `src/importCache.ts` reads the import's small folders (`data/scripts`, `data/text`, `data/data`,
`data/premade`, `data/maps`, `lut/lst`) from OPFS into `fileCache.ts` before the game starts, so a synchronous
read of any of them (the ones above included) is answered from memory, a missing file too. Every change of map
— exit grids, stairs, elevators, Fallout 1's town map, a save on another map — goes through
`map/prefetch.ts whenMapFetched`, which fetches the map's files first. The splash fetches its picture.

**Alternative: a resolver in `assetUrl()`** (`blob:` URLs from OPFS). Rejected: `assetUrl` is
synchronous while OPFS is async, so every asset would need a pre-built path → blob URL table
(~19 000 entries) before boot; the synchronous `getFile*` XHRs cannot read OPFS at all; CSS
`url()` in `ui.css` would need rewriting like `overrideStylesheets`. The service worker needs
none of that.

## 4. Prototype

- A `.zip` of an install (or the demo's `falldemo.zip`) is dropped or picked as it is (2026-12-28,
  `src/import/zip.ts`): `page.ts` unpacks only the files the game reads, stored or deflate, ZIP64 included;
  one inside a dropped folder is left alone.
- `import.html#imports` (2026-12-28, **Change import** on the start page) — the imports with Play / Delete (asks
  first) and their usual folder on the disk (`src/import/storagePlace.ts`, from the user agent).
- `index.html` (`src/import/startPage.ts`, 2026-12-25) — start page: a card per game, **Play** when it is
  imported or the pipeline's files are on the server, else **Import**.
- `import.html` — drop zone (files or the whole install folder; `.dat` files sorted in CE load
  order, `f2_res.dat` / `sfall.dat` skipped as in `setup.py`, `sound/music/*.acm` and loose
  `data/**` files laid over the archives as CE's data folder), options (sound, a map subset),
  progress, timings, storage use, "Delete the import", "Play".
  Since 2026-12-28 a status bar under the drop area stays on screen: moving while the dropped files are
  read, then one bar over the whole conversion (`progress.ts`). Dropped files are opened in batches.
- Test aid: `import.html#src=<url>,<url>&autostart` fetches same-origin files instead of a drop
  (the automated browser cannot drop files). Used with a local junction to the install, never
  committed.
- Fallout 1 / the demo: **done 2026-12-20**, see "Fallout 1 and the 1997 demo" below.

### Fallout 1 and the 1997 demo (2026-12-20)

The import page recognises the game from the dropped files (`src/import/detect.ts detectGame`, the
tests of `setup.py setup_check`): `master.dat` in DAT1 (with `critter.dat`) → Fallout 1 (`dh1`),
`master.dat` in DAT2 → Fallout 2, no `master.dat` but `Falldemo.dat` (any case) → the demo
(`dh1demo`). The page shows the game and what it reads; "Play" opens `play.html#game=dh1` /
`#game=dh1demo` (`playUrl`).

What differs per game follows `setup.py --game` (`importer.ts`):
- Archives (`archiveOrder`): DH1 `critter.dat` then `master.dat` (master wins), no patch archives;
  the demo `Falldemo.dat` alone, its `text/game` and `text/dialog` moved to `text/english/`
  (`demoTextLayout`, `extract_dats`). Of the loose files only `sound/music/*.acm` (`selectSources`;
  DH1 reads the DATs and the music only, the Steam install's `DATA\` may be a broken extraction).
- Stages (`requiredStages`): no `make_cutouts`, no `convert_endgame` (`dh1_skips`); `stitch_worldmap`
  is `worldmap_dh1` (art/worldmap.png = interface art 135's picture, `worldmap.ts worldmapDh1`), none
  for the demo; `export_pros` with `proto.py` FO1 / DEMO (`protos.ts ProtoFormat`); `convert_lsts`
  adds `sfx_list_dh1` (`lst.ts sfxListDh1`, sizes from the archive directory, `SourceFS.sizeOf`).
- Converters that tell the format from the file, for every game as in Python: map version 16 (the
  demo's junkdemo: 10 more words per script entry, no `field_80`) and F1's stairs (map first), both
  `maps.ts`; the demo's raw `.snd` / `.mus` sounds (`audio.ts rawWav`, 22050 Hz).
- Storage: each game has its own import, `dh2import/` (DH2, as before) and
  `dh2import/games/dh1/`, `dh2import/games/dh1demo/`, each with its own `import.json`
  (`opfs.ts importRoot(game)`); a new import replaces only its game's. The service worker serves
  `games/dh1/…` and `games/dh1demo/…` from those folders once their manifest is there, with the
  import's own time as `Last-Modified` (`swServe.ts`). The `play.html` guard looks for the page's
  game's import and names that game's files and `setup.py --game` in its message (`dataGuard.ts`).
- Checks: `npm run importcheck -- --game dh1 [<install> [<reference>]]` (default reference
  `games/dh1`; `--game dh1demo` needs the demo's folder); `SMOKE_IMPORT=1 node tools/smoke.mjs --game
  dh1` imports the Fallout 1 folder (`IMPORT_SRC`, default the Steam one) into the profile and boots
  `play.html?<map>#game=dh1` from it; `test/importGames.test.mjs` (detection, archive order, stages,
  the demo's text move, sndlist, the FO1 / demo proto layouts, raw sound).

Results on the Steam Fallout 1 install (against the Python output of 2026-12-14): every stage equal
— copy_raw 7 878, export_images 7 914, world map, fonts 25, `pro.json` (4 306 protos), LST 24 (with
the sndlist of 864 effects), GAM 77, maps 144 (72 maps), audio 883 — except two pictures with their
own palette, `intrface/dp.png` and `seq5b.png`: the reference was written before CA252 (opaque
own-palette pictures) reached it. Today's `exportImagesPar` / `frmpixels` give the TS result (checked
by converting the two with the current Python). Booted from the import alone
(`SMOKE_IMPORT=1 node tools/smoke.mjs --game dh1 v13ent vault13`; the picked folder: CRITTER.DAT,
MASTER.DAT and the 19 music files, the other 25 326 loose files left out): 16 950 files, 593 MB in
167 s; the guard, the hard reload, v13ent and vault13 `ok`, 0 synchronous requests, under the worker.

The demo (`Falldemo.dat` of the archive.org release, 2026-12-20): against a fresh
`setup.py --game dh1demo` every stage equal — copy_raw 202, export_images 1 374, fonts 25,
`pro.json` (2 754 protos), LST 20 (sndlist of 105 effects), GAM 2, junkdemo (version 16), audio 106
(the raw `.snd` / `.mus`). `SMOKE_IMPORT=1 node tools/smoke.mjs --game dh1demo`: recognised as the
demo, 1 735 files, 28 MB in 16 s; junkdemo boots from the import alone (1 946 objects, 0 synchronous
requests).

Open: the boot asks for some shared interface files without the game folder (`art/intrface/alltlk.png`,
`hilight1.png`, `stdarrow.png`, `loot.png`, `art/worldmap.png` …; 404 under the import server, which
hides the project's own `art/`); they come from paths that do not go through `assetUrl` in DH1 —
not new with the import, but not checked here.

## 5. Effort for the full feature

| Step | Effort |
|---|---|
| Parallel image stage (N workers) + batched OPFS writes | 0.5 day |
| ~~`npm run importcheck`~~ (TS vs Python output on the install; local like `parity`) | done 2026-12-18 (§2 "Drift check") |
| `play.html` guard for a hard reload; link to `import.html` from the main menu when nothing is installed | **done** 2026-12-19 (`src/dataGuard.ts`: the message links to `import.html` instead of booting) |
| `npm run smoke` against an import-only setup (0 page errors, 0 synchronous requests that miss the worker) | **done** 2026-12-19 (`SMOKE_IMPORT=1`) |
| Mods (`build_mods`: a mod `.dat` → `mods/<name>/` + manifest) | 1 day |
| DH1 / `dh1demo` output layout and profile switch on the import page | **done** 2026-12-20 (§4 "Fallout 1 and the 1997 demo"; both checked end to end) |
| Movies: an MVE decoder port | **done** 2026-12-26 (`src/mve.ts`) |
| Speech | **done** 2026-12-26 (`src/speechAudio.ts`) |
| Lua: int2lua under Pyodide on demand, or a TS port | 1 day (Pyodide) / 5+ days (port) |

The `src/import/` modules import no game or DOM code (they run in a worker and in Node), so
they fall under `npm run cycles` and the lint ratchet like the rest of `src/`.
