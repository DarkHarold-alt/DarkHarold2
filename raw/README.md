# Reference sources (not in the repository)

DarkHarold2 is checked against two C++ reimplementations of the originals. Their sources belong in this folder
for comparing, and everything here but this file is ignored by git:

| Folder | Source | Commit |
|---|---|---|
| `raw/fallout2-ce/` | [alexbatalov/fallout2-ce](https://github.com/alexbatalov/fallout2-ce) | `e97087b9582f37075db347a89898887320753f8b` (2025-02-16) |
| `raw/fallout1-ce/` | [alexbatalov/fallout1-ce](https://github.com/alexbatalov/fallout1-ce) | `0609bcfd0ec40ff0571d0f57fab2821eb461dc8b` (2025-01-15) |

```
npm run fetch-ce
```

fetches `src/`, `LICENSE.md` and `README.md` of both (needs Git). You can also copy them in by hand; the script
leaves a folder it did not write alone unless you add `-- --force`.

**Who needs them:** `npm test` and several of the `npm run *check` scripts read expected values straight from the CE
code, and the file names cited in DH2's comments and wiki are found here. Playing or building DH2 does not need them.

The commits are those the wiki and the tests were written for. To move to a newer one, change it in
`tools/fetchCe.mjs` and here. Both projects are under the Sustainable Use License (`LICENSE.md` in each folder).
