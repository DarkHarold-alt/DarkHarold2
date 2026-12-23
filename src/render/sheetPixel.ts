import type { Point } from '../geometry.js'

/** The pixel of a sprite sheet image that is drawn at `p`, a position in image-map pixels
 *  (frame origin + offset in the frame). The WebGL draw maps an image onto its image-map
 *  size by UV, so a mod may ship a sheet at any multiple of that size (HD sprites); the
 *  middle of the image-map pixel is what shows at zoom 1. Returns `p` itself for a sheet
 *  of the original size. */
export function sheetPixel(
    p: Point,
    info: { frameWidth: number; frameHeight: number; totalFrames: number; columns?: number; rows?: number },
    imageWidth: number,
    imageHeight: number,
): Point {
    const scaleX = imageWidth / ((info.columns ?? info.totalFrames) * info.frameWidth)
    const scaleY = imageHeight / ((info.rows ?? 1) * info.frameHeight)
    return { x: (p.x + 0.5) * scaleX - 0.5, y: (p.y + 0.5) * scaleY - 0.5 }
}
