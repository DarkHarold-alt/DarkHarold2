# Licensing of DarkHarold2

DarkHarold2 is an unofficial, non-commercial fan project. It is not affiliated with, endorsed by or supported by
Bethesda Softworks, Interplay Entertainment or any other rights holder of the Fallout games. *Fallout* and
*Fallout 2* are trademarks of their owners. No game data is part of this repository: you need your own copy.

The code is under two licenses, depending on where it comes from:

| Part | License |
|---|---|
| Code from [DarkFO](https://github.com/darkf/darkfo) (Copyright darkf and contributors), and DarkHarold2's own code | Apache License 2.0, [`LICENSE.txt`](LICENSE.txt) |
| Code, tables and data ported or derived from [fallout2-ce](https://github.com/alexbatalov/fallout2-ce) and [fallout1-ce](https://github.com/alexbatalov/fallout1-ce) (Alexander Batalov and contributors), and the copies of their sources in `raw/fallout2-ce/` and `raw/fallout1-ce/` | Sustainable Use License 1.0, [`LICENSE-CE.md`](LICENSE-CE.md) |
| Libraries in `lib/` | their own licenses, kept next to them |

**How to tell them apart:** the ported parts name the CE file or function they follow in their comments (for example
`combat.cc attackDetermineToHit`). Many files hold both kinds of code. When in doubt, treat a part as derived from CE.

**What it means for DarkHarold2 as a whole:** because the CE-derived parts run through the entire engine, you may use
it only within the Sustainable Use License's limits (non-commercial or personal use, or your own internal business
purposes), and pass it on only free of charge and for non-commercial purposes, together with these notices and both
license texts.

**Changes:** DarkHarold2 is a modified version. DarkFO's files were changed and extended, and CE's C++ code was
translated to TypeScript, JavaScript and Python and adapted to the browser.

Everyone whose work DarkHarold2 builds on is named in [`CREDITS.md`](CREDITS.md).
