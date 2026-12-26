import type { Point } from '../geometry.js'

/** The parts of an image-map entry that give a sheet's size. */
export interface SheetLayout {
    frameWidth: number
    frameHeight: number
    totalFrames: number
    columns?: number
    rows?: number
}

/** The size of a sprite sheet in image-map pixels: the size of the original image, whatever
 *  the size of the PNG a mod ships for it. */
export function sheetSize(info: SheetLayout): { w: number; h: number } {
    return { w: (info.columns ?? info.totalFrames) * info.frameWidth, h: (info.rows ?? 1) * info.frameHeight }
}

/** Image pixels per image-map pixel: 1 for a sheet of the original size, more for the HD
 *  sprites of a mod. */
export function sheetScale(info: SheetLayout, imageWidth: number, imageHeight: number): Point {
    const { w, h } = sheetSize(info)
    return { x: imageWidth / w, y: imageHeight / h }
}

/** The pixel of a sprite sheet image that is drawn at `p`, a position in image-map pixels
 *  (frame origin + offset in the frame). The WebGL draw maps an image onto its image-map
 *  size by UV, so a mod may ship a sheet at any multiple of that size (HD sprites); the
 *  middle of the image-map pixel is what shows at zoom 1. Returns `p` itself for a sheet
 *  of the original size. */
export function sheetPixel(p: Point, info: SheetLayout, imageWidth: number, imageHeight: number): Point {
    const scale = sheetScale(info, imageWidth, imageHeight)
    return { x: (p.x + 0.5) * scale.x - 0.5, y: (p.y + 0.5) * scale.y - 0.5 }
}
