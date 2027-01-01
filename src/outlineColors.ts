// The combat outlines' colours ([dh2] outline_enemy / outline_neutral / outline_ally, the settings menu's
// Combat page) and CE's shimmer. CE object.cc objectDrawOutline: OUTLINE_TYPE_HOSTILE starts at palette
// 243 and takes the next of 5 entries every frameHeight / 5 rows, OUTLINE_TYPE_FRIENDLY 4 entries from
// 229 — the entries cycle.cc colorCycleTicker turns (fire_fast and slime), so CE's outlines flicker like
// fire. Kept free of game imports.

import { Config } from './config.js'

export type Rgb = readonly [number, number, number]

/** The colours to choose from (DH2 addition); 'ce' next to them is CE's own palette entries. */
export const OUTLINE_COLORS: { readonly [name: string]: Rgb } = {
    red: [1, 0, 0],
    orange: [1, 0.5, 0],
    yellow: [1, 1, 0],
    green: [0, 1, 0],
    cyan: [0, 1, 1],
    blue: [0.3, 0.6, 1],
    purple: [0.8, 0.3, 1],
    white: [1, 1, 1],
}

// cycle.cc fire_fast / slime: the first palette entry, how many, and their brightest colour (for the
// fill and for an outline that does not shimmer)
const CE_ENEMY = { first: 243, count: 5, rgb: [176 / 255, 0, 0] as Rgb }
const CE_ALLY = { first: 229, count: 4, rgb: [40 / 255, 128 / 255, 24 / 255] as Rgb }

// OUTLINE_TYPE_32 (palette 61): a critter out of sight but within PER × 5 ([dh2] combat_outline=ce)
const UNSEEN: Rgb = [164 / 255, 136 / 255, 48 / 255]

export interface OutlineLook {
    rgb: Rgb
    /** colour bands down the sprite that cycle; 0 = one flat colour */
    bands: number
    /** the palette entry of the first band; 0 = shades of `rgb` in fire_fast's rhythm */
    palette: number
}

/** How an `obj.outline` is drawn: 'red' enemy, 'blue' neutral, 'green' ally, 'yellow' item, 'unseen'. */
export function outlineLook(outline: string): OutlineLook {
    if (outline === 'unseen' || outline === 'yellow') {
        return { rgb: outline === 'unseen' ? UNSEEN : OUTLINE_COLORS.yellow, bands: 0, palette: 0 } // flat in CE too
    }
    const shimmer = Config.ui.outlineShimmer
    const [chosen, ce] =
        outline === 'green'
            ? [Config.ui.outlineAlly, CE_ALLY]
            : outline === 'blue'
              ? [Config.ui.outlineNeutral, null]
              : [Config.ui.outlineEnemy, CE_ENEMY]
    if (chosen === 'ce' && ce) {
        return { rgb: ce.rgb, bands: shimmer ? ce.count : 0, palette: shimmer ? ce.first : 0 }
    }
    return { rgb: OUTLINE_COLORS[chosen] ?? OUTLINE_COLORS.red, bands: shimmer ? 5 : 0, palette: 0 }
}

/** A colour choice as a CSS colour, for the menu's text. */
export function outlineCss(choice: string, ally = false): string {
    const rgb = OUTLINE_COLORS[choice] ?? (ally ? CE_ALLY : CE_ENEMY).rgb
    return (
        '#' +
        rgb
            .map((c) =>
                Math.round(c * 255)
                    .toString(16)
                    .padStart(2, '0'),
            )
            .join('')
    )
}
