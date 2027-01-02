// scriptExports.ts: the scripts' exported variables are found by name in any case (CE export.cc
// findVar, stricmp; fallout1-ce int/export.cc findVar the same).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exportName, resolveExport } from '../js/scriptExports.js'

test('an exported variable is found in any spelling, under the first one', () => {
    const map = {}
    assert.equal(exportName(map, 'Crypt_counter'), 'Crypt_counter')
    assert.equal(resolveExport(map, 'Crypt_Counter'), 'Crypt_counter')
    assert.equal(exportName(map, 'CRYPT_COUNTER'), 'Crypt_counter')
})

test('a name nobody exports, and another map script, keep the name as it is', () => {
    const map = {}
    exportName(map, 'Is_Fool')
    assert.equal(resolveExport(map, 'Is_Crypt'), 'Is_Crypt')
    assert.equal(resolveExport({}, 'is_fool'), 'is_fool')
})
