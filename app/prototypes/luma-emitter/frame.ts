// Sizes derived from a source video's dimensions. Pure logic.
import type { FrameSize } from "./types"

/** Short side of the reference frame: particle sizes, speeds and turbulence are in these px. */
export const REF_SHORT = 1080
/** Most pixels exported: 4K UHD (keeps H.264 within level 5.1). */
const MAX_OUTPUT_PIXELS = 3840 * 2160
/** Most pixels read per frame by the preview's emitter. */
const MAX_PREVIEW_EMITTER_PIXELS = 1080 * 1920

/**
 * Reference frame for a video: its shorter side is 1080 px. A 9:16 video gives 1080×1920 and
 * a 16:9 one 1920×1080, so settings look the same on any resolution of the same shape.
 */
export function refFrame(width: number, height: number): FrameSize {
  const k = REF_SHORT / Math.min(width, height)
  return { width: width * k, height: height * k }
}

function fitPixels(width: number, height: number, max: number, even: boolean): FrameSize {
  const k = Math.min(1, Math.sqrt(max / (width * height)))
  const round = (v: number) => (even ? Math.max(2, Math.floor(v / 2) * 2) : Math.max(1, Math.round(v)))
  return { width: round(width * k), height: round(height * k) }
}

/** Export size: the video's own resolution (even, as H.264 needs), scaled down only beyond 4K. */
export function outputSize(width: number, height: number) {
  return fitPixels(width, height, MAX_OUTPUT_PIXELS, true)
}

/** Preview emitter resolution: every pixel up to 1080×1920's worth, scaled down beyond. */
export function previewEmitterSize(width: number, height: number) {
  return fitPixels(width, height, MAX_PREVIEW_EMITTER_PIXELS, false)
}
