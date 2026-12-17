// Luminance map of one video frame, turned into a sampling table for the emitter. Pure logic.
//
// The map has whatever size the engine samples at: the preview uses 1080×1920, the export the
// 4K source's full 2160×3840, so particles leave from the exact bright pixels.

/**
 * Weight sum per pixel that counts as strength 1. Measured at full resolution, the grown vine
 * reaches ~0.011 at the default threshold (strength ≈ 0.9), the same particle count the
 * earlier 270×480 emitter gave, so the default look didn't change.
 */
const FULL_COVERAGE = 0.012

export type LumaMap = {
  w: number
  h: number
  /** Rec. 709 luminance per pixel, 0..1. */
  lum: Float32Array
  /** Running sum of emission weights, for picking a pixel in proportion to its weight. */
  cdf: Float64Array
  /** Total weight divided by FULL_COVERAGE × pixel count: 1 ≈ the full vine, 0 = black. Independent of size. */
  strength: number
}

export function createLumaMap(w: number, h: number): LumaMap {
  const n = w * h
  return { w, h, lum: new Float32Array(n), cdf: new Float64Array(n), strength: 0 }
}

/** Reads luminance out of RGBA pixels (map.w × map.h). */
export function readLuminance(map: LumaMap, rgba: Uint8ClampedArray) {
  const { lum } = map
  const kr = 0.2126 / 255
  const kg = 0.7152 / 255
  const kb = 0.0722 / 255
  for (let i = 0, o = 0; i < lum.length; i++, o += 4) {
    lum[i] = kr * rgba[o] + kg * rgba[o + 1] + kb * rgba[o + 2]
  }
}

/** Limited-range (16–235) video luma → 0..1. */
const Y_TO_LUM = new Float32Array(256).map((_, y) => Math.min(1, Math.max(0, (y - 16) / 219)))

/**
 * Reads luminance straight from a decoded frame's Y (luma) plane (I420/NV12, limited range):
 * no colour conversion or canvas round trip. `stride` is the plane's row length in bytes.
 */
export function readLumaPlane(map: LumaMap, plane: Uint8Array, offset: number, stride: number) {
  const { lum, w, h } = map
  for (let y = 0; y < h; y++) {
    const row = offset + y * stride
    const o = y * w
    for (let x = 0; x < w; x++) lum[o + x] = Y_TO_LUM[plane[row + x]]
  }
}

/** Rebuilds the sampling table: pixels brighter than `threshold` emit, brighter ones more. */
export function buildWeights(map: LumaMap, threshold: number) {
  const { lum, cdf } = map
  const inv = 1 / Math.max(0.01, 1 - threshold)
  let sum = 0
  for (let i = 0; i < lum.length; i++) {
    const w = lum[i] - threshold
    if (w > 0) sum += w * inv
    cdf[i] = sum
  }
  map.strength = sum / (lum.length * FULL_COVERAGE)
}

/** Index of the pixel for a uniform random number r in [0, 1). */
export function pickPixel(map: LumaMap, r: number) {
  const { cdf } = map
  const target = r * cdf[cdf.length - 1]
  let lo = 0
  let hi = cdf.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (cdf[mid] <= target) lo = mid + 1
    else hi = mid
  }
  return lo
}
