// The import page's one bar over the whole import: how much of it lies before and within a stage.
// The worker reports progress per stage (importer.ts); the weights are the stages' seconds in a
// measured Fallout 2 import (wiki/browser_import_plan.md), a stage not listed counts 1.
// DH2 addition, no CE counterpart.

const STAGE_SECONDS: { [stage: string]: number } = {
    copy_raw: 40, // many small files: 13 s to minutes, depending on the disk
    export_images: 90,
    export_pros: 6,
    export_maps: 6,
    export_audio: 8,
    export_speech: 5,
    export_movies: 5,
}

const STAGE_LABELS: { [stage: string]: string } = {
    copy_raw: 'copying game data',
    export_images: 'converting the graphics',
    export_pros: 'converting items and critters',
    export_maps: 'converting the maps',
    export_audio: 'converting sounds and music',
    export_speech: 'copying the voices',
    export_movies: 'copying the movies',
}

const seconds = (stage: string): number => STAGE_SECONDS[stage] ?? 1

export function stageLabel(stage: string): string {
    return STAGE_LABELS[stage] ?? 'converting'
}

/** 0..1 over `stages` (in the order they run) with `fraction` of `stage` done. */
export function overallProgress(stages: string[], stage: string, fraction: number): number {
    const at = stages.indexOf(stage)
    if (at < 0) {
        return 0
    }
    const total = stages.reduce((sum, s) => sum + seconds(s), 0)
    const before = stages.slice(0, at).reduce((sum, s) => sum + seconds(s), 0)
    return (before + seconds(stage) * Math.min(1, Math.max(0, fraction))) / total
}
