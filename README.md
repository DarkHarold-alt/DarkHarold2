# DarkHarold2

Fallout 2 — and Fallout 1 — in the browser: a TypeScript / WebGL 2 reimplementation of the engine, based on
[darkfo](https://github.com/darkf/darkfo), inspired by [jsFO](https://github.com/ajxs/jsFO) and checked against
[fallout2-ce](https://github.com/alexbatalov/fallout2-ce).
You bring your own copy of the game ([GOG](https://www.gog.com/en/game/fallout_2) or Steam), or the free 1997 demo; the repository holds no game data.

<img src="docs/ncr.jpg" width="720" alt="The NCR downtown in DarkHarold2, from one of the agent playthroughs">

<sub>NCR downtown, taken by the test agent on one of its playthroughs to the ending.</sub>

---

## Play in the browser — nothing to install

1. Open **[DarkHarold2](https://darkharold-alt.github.io/DarkHarold2/)** (Chrome or Edge recommended) and click **Import** under your game.
2. Drag your game folder, or a `.zip` of it, onto the page (or click and pick it): **Fallout 2**, **Fallout 1** or the **1997 Fallout
   demo**. The page recognises which one it is.
3. Click **Convert**, wait a few minutes, then click **Play**.

The conversion runs only once per game: the result stays in your browser's private storage and is never uploaded.
**Change import** on the start page replaces or deletes it and shows where it is on your disk.
All three can be installed side by side. Next time, choose the game on the [start page](https://darkharold-alt.github.io/DarkHarold2/), or open it directly:

| Game | Address |
|---|---|
| Fallout 2 | [`play.html`](https://darkharold-alt.github.io/DarkHarold2/play.html) |
| Fallout 1 | [`play.html#game=dh1`](https://darkharold-alt.github.io/DarkHarold2/play.html#game=dh1) |
| Fallout demo (1997) | [`play.html#game=dh1demo`](https://darkharold-alt.github.io/DarkHarold2/play.html#game=dh1demo) |

### Where is my game folder?

**Steam:** open the Steam app → **Library** → in the list on the left, find **Fallout** or **Fallout 2** →
right-click it → **Manage** → **Browse local files**. The folder that opens is the one to drop.

| Game | Steam | GOG | Files that matter |
|---|---|---|---|
| Fallout 2 | `C:\Program Files (x86)\Steam\steamapps\common\Fallout 2` | `C:\GOG Games\Fallout 2` | `master.dat`, `critter.dat`, `patch000.dat`, `sound\music` |
| Fallout 1 | `C:\Program Files (x86)\Steam\steamapps\common\Fallout` | `C:\GOG Games\Fallout` | `MASTER.DAT`, `CRITTER.DAT`, `DATA\SOUND\MUSIC` |
| Fallout demo (1997) | — | — | `Falldemo.dat` in the `falldemo` folder, see below |

### No copy of Fallout? Try the free demo

Interplay gave the 1997 Fallout demo away for free: one town (Scrapheap) with content the full game does not have.
It is kept at the Internet Archive: **[Fallout Demo — archive.org](https://archive.org/details/FalloutDemo)**
(`falldemo.zip`, about 20 MB, unofficial mirror). Drop the zip on the import page as it is.

### Settings

Press **F2** in the game or in the main menu: play it as DarkHarold2 or as the original does it, and turn off the
action recording that makes save files grow.

## Run it yourself — with Node

You need [Node.js](https://nodejs.org/) 22 or later and [Git](https://git-scm.com/).

```
git clone https://github.com/DarkHarold-alt/DarkHarold2.git
cd DarkHarold2
npm install
npm start
```

Then open **http://localhost:8000**, choose your game and import it as above. After that, the same page starts it.
`Ctrl+C` in the terminal stops the server.

## Run it yourself — with Python (the full asset pipeline)

The pipeline converts everything once on disk (sound, movies, talking heads, mods such as the Unofficial Patch)
and suits development. You need [Node.js](https://nodejs.org/) 22+, [Python](https://www.python.org/) 3.11+,
[Pipenv](https://pipenv.pypa.io/) (`pip install pipenv`) and, for speech and movies, [FFmpeg](https://ffmpeg.org/)
on the PATH.

```
git clone https://github.com/DarkHarold-alt/DarkHarold2.git
cd DarkHarold2
npm install
pipenv install
pipenv run python tools/setup.py "C:\Program Files (x86)\Steam\steamapps\common\Fallout 2"
```

Use the path to your own Fallout 2 folder. For Fallout 1 add `--game dh1`, for the demo's `falldemo` folder
`--game dh1demo` (see [`wiki/dh1_plan.md`](wiki/dh1_plan.md)). The conversion takes a few minutes. If you would rather click than type,
`pipenv run python tools/pipeline_gui.py` does the same in a window.

Then start a web server in the project folder, either of the two:

```
npm start
```

```
python -m http.server 8000
```

and open **http://localhost:8000** to choose the game.

## Trouble?

- **Black screen or the page asks for an import:** no game data yet — use `import.html` or the Python pipeline.
- **`npm start` says the port is in use:** `npm start -- --port 8080` and use that port in the address.
- **Something else:** open the browser console (F12) and [file an issue](https://github.com/DarkHarold-alt/DarkHarold2/issues)
  with what it says. `exportBugReport("what happened")` typed in that console saves a file with the details to attach.

## More

[`DEVELOPMENT.md`](DEVELOPMENT.md) has everything else: project status, the code and wiki index, the pipeline's
stages, the checks, debugging, saves, the action recorder and the AutoCrawler.

## License

DarkHarold2 is free and **non-commercial**. Its own code and darkfo's are under the Apache License 2.0
([`LICENSE.txt`](LICENSE.txt)); the parts ported from fallout1-ce and fallout2-ce are under the Sustainable Use License
([`LICENSE-CE.md`](LICENSE-CE.md)). What that means is in [`NOTICE.md`](NOTICE.md); credits are in [`CREDITS.md`](CREDITS.md).

This is an unofficial fan project, not affiliated with or endorsed by Bethesda Softworks or Interplay. Fallout, Fallout 2
and their data belong to their owners and are not part of this repository.
