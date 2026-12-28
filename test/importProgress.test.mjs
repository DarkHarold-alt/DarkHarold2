// The import page's bar (src/import/progress.ts, DH2 addition): one bar over all stages that only moves forward.
import test from 'node:test'
import assert from 'node:assert/strict'
import { overallProgress } from '../js/import/progress.js'
import { requiredStages } from '../js/import/importer.js'

test('the bar runs from 0 to 1 over all stages without stepping back', () => {
    const stages = [...requiredStages('dh2'), 'export_audio', 'export_speech', 'export_movies']
    let last = 0
    assert.equal(overallProgress(stages, stages[0], 0), 0)
    for (const s of stages) {
        for (const f of [0, 0.5, 1]) {
            const p = overallProgress(stages, s, f)
            assert.ok(p >= last - 1e-9, `${s} ${f}`)
            last = p
        }
    }
    assert.ok(Math.abs(last - 1) < 1e-9)
})

test('an unknown stage counts as nothing done', () => {
    assert.equal(overallProgress(['copy_raw'], 'other', 1), 0)
})
