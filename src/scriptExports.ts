/*
Copyright 2026 DarkHarold2 contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/

// The exported variables of the scripts (SSL `export variable`), kept on the map script by both
// backends (vmBridge.ts 0x8014-0x8016, lua/luaRuntime.ts __host_get_ext / __host_set_ext).
// CE finds one by its name in any case: export.cc findVar compares with stricmp (fallout1-ce
// int/export.cc the same). The 1997 demo needs it: junkdemo exports Crypt_counter, Baka reads
// Crypt_Counter, and a count of 0 there ends the game.

const namesOf = new WeakMap<object, Map<string, string>>()

/** Record an exported variable of `owner` (the map script). Returns the spelling it is kept under:
 *  the first one exported. */
export function exportName(owner: object, name: string): string {
    let names = namesOf.get(owner)
    if (!names) {
        names = new Map()
        namesOf.set(owner, names)
    }
    const key = name.toLowerCase()
    const known = names.get(key)
    if (known !== undefined) {
        return known
    }
    names.set(key, name)
    return name
}

/** The spelling `owner` keeps the exported variable `name` under; `name` itself if none is exported. */
export function resolveExport(owner: object, name: string): string {
    return namesOf.get(owner)?.get(String(name).toLowerCase()) ?? name
}
