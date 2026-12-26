// Art images in the 2D interface windows at the size the image map gives them. A mod may ship
// a PNG at any multiple of that size (HD sprites, wiki/upu_support.md), so a window must not
// take an image's own pixel size for its size on screen, nor image-map positions for positions
// in the PNG. DH2 only: CE has one size per FRM.

import { sheetScale, sheetSize, type SheetLayout } from '../render/sheetPixel.js'
import { assets } from '../state/assets.js'

/** The original size of the image `art` (path without .png); the image's own size when the
 *  image map does not list it. */
export function artSize(art: string, img: { naturalWidth: number; naturalHeight: number }): { w: number; h: number } {
    const info = assets.imageInfo?.[art]
    return info ? sheetSize(info) : { w: img.naturalWidth, h: img.naturalHeight }
}

/** CSS limits for an item's <img> in a list slot: shrunk to fit, never larger than the
 *  original image. */
export function itemImageLimits(art: string | undefined, maxHeight: string): { maxWidth: string; maxHeight: string } {
    const info = art ? assets.imageInfo?.[art] : undefined
    if (!info) {
        return { maxWidth: '100%', maxHeight }
    }
    const { w, h } = sheetSize(info)
    return { maxWidth: `min(100%, ${w}px)`, maxHeight: `min(${maxHeight}, ${h}px)` }
}

/** drawImage with the source rectangle in image-map pixels. */
export function drawSheetFrame(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    info: SheetLayout,
    from: { sx: number; sy: number; w: number; h: number },
    to: { x: number; y: number; w: number; h: number },
): void {
    const scale = sheetScale(info, img.naturalWidth, img.naturalHeight)
    if (scale.x > 1) {
        ctx.imageSmoothingQuality = 'high' // a large step down
    }
    ctx.drawImage(img, from.sx * scale.x, from.sy * scale.y, from.w * scale.x, from.h * scale.y, to.x, to.y, to.w, to.h)
}
