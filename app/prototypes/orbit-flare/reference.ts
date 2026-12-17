// Values measured from the reference still (1125 × 2000, flare centre at 561, 557).
// Everything is in reference pixels around the flare; the renderer scales them to the canvas.

export const REF_WIDTH = 1125
export const REF_HEIGHT = 2000

/** Thin, almost solid circles around the flare: [radius, brightness 0..1]. */
export const RINGS: readonly (readonly [number, number])[] = [
  [46.5, 0.5],
  [56.5, 0.42],
  [64, 0.36],
  [72, 0.3],
  [98.5, 0.42],
  [105, 0.26],
  [136.5, 0.3],
  [158, 0.22],
  [181, 0.36],
  [227.5, 0.34],
  [283, 0.36],
  [344, 0.26],
  [418, 0.2],
  [492, 0.18],
]

/**
 * Big beads of light (A), as detected in the reference: [radius, angle°, contrast 0..255, blob size px].
 * Most sit on the rings above, at roughly even spacing.
 */
export const A_BEADS: readonly (readonly [number, number, number, number])[] = [
  [166, 34, 169, 119], [178, 90, 136, 55], [180, -86, 147, 53], [181, -22, 144, 58], [182, 160, 171, 124],
  [184, -157, 120, 67], [228, -22, 153, 164], [228, -116, 175, 112], [230, -149, 166, 135], [279, 90, 179, 105],
  [282, 129, 122, 45], [282, 59, 179, 71], [283, -86, 180, 73], [283, 0, 116, 40], [284, -39, 152, 50],
  [284, -116, 130, 42], [285, 159, 168, 136], [311, 136, 142, 48], [311, 89, 125, 44], [327, 115, 111, 63],
  [328, -39, 152, 153], [336, 103, 133, 87], [339, 83, 120, 65], [339, 68, 112, 46], [341, 38, 143, 74],
  [341, 52, 137, 72], [343, 8, 123, 78], [344, -60, 146, 63], [344, -116, 116, 70], [344, -44, 134, 73],
  [345, -121, 136, 75], [345, 146, 154, 78], [347, -15, 123, 76], [347, -156, 127, 87], [349, -167, 156, 62],
  [349, -145, 150, 95], [350, -180, 140, 74], [351, -113, 124, 44], [380, 4, 119, 37], [407, 159, 146, 51],
  [412, -98, 121, 68], [414, -50, 125, 44], [415, -125, 168, 93], [420, -16, 174, 88], [420, 23, 125, 165],
  [422, -157, 162, 96], [443, -89, 130, 43], [455, 165, 124, 25], [473, 141, 118, 50], [482, -71, 127, 55],
  [488, 90, 157, 152], [488, 1, 135, 34], [488, 101, 110, 42], [489, 12, 127, 45], [490, 122, 130, 50],
  [492, -56, 130, 91], [493, -46, 144, 79], [493, 37, 154, 61], [493, 141, 139, 59], [494, -83, 152, 61],
  [494, -106, 154, 58], [500, -165, 136, 47], [501, -180, 114, 75], [503, -121, 111, 61], [503, -67, 125, 38],
  [519, 25, 110, 51], [520, 162, 113, 43], [528, 146, 136, 37], [537, -133, 133, 47], [546, -35, 128, 32],
  [551, -49, 148, 33], [587, -106, 129, 32], [597, 51, 145, 42], [616, -33, 119, 28], [622, 38, 169, 39],
  [643, 142, 119, 26], [643, -53, 157, 36], [653, -141, 157, 32], [698, 127, 149, 28],
]

/**
 * Fine dust (C): relative number of dots per area at a radius. Measured as the share of bright pixels
 * in 50 px rings; the dense band at 300–500 px is the "galaxy" ring of dust.
 */
export const DUST_DENSITY: readonly (readonly [number, number])[] = [
  [30, 2],
  [60, 2.2],
  [100, 1.3],
  [150, 0.7],
  [200, 0.4],
  [285, 0.45],
  [305, 4.6],
  [350, 4.2],
  [400, 2.3],
  [460, 3.0],
  [520, 2.1],
  [580, 0.8],
  [700, 0.35],
  [900, 0.24],
  [1200, 0.2],
  [1700, 0.18],
]

/** Meteors (B): relative number per area at a radius. Mostly in the outer, trail-filled field. */
export const METEOR_DENSITY: readonly (readonly [number, number])[] = [
  [200, 0.05],
  [320, 0.5],
  [420, 0.8],
  [550, 1],
  [800, 1],
  [1100, 0.9],
  [1700, 0.55],
]

/** A band from `a` to `b` with soft edges `soft` wide: 1 inside, 0 well outside. */
function band(r: number, a: number, b: number, soft: number) {
  const s = (x: number) => Math.min(1, Math.max(0, x))
  const up = s((r - a + soft) / (2 * soft))
  const down = s((b + soft - r) / (2 * soft))
  return up * up * (3 - 2 * up) * down * down * (3 - 2 * down)
}

/** Bright band where dust (C) gathers more, and the darker band inside it where it thins out (reference px). */
export const DUST_RICH = { from: 333, to: 358, soft: 9, gain: 2.2 }
export const DUST_THIN = { from: 237, to: 293, soft: 14, gain: 0.25 }

/** Multiplier on dust density at radius r: more in the rich band, much less in the thin band. */
export function dustShape(r: number) {
  const rich = band(r, DUST_RICH.from, DUST_RICH.to, DUST_RICH.soft)
  const thin = band(r, DUST_THIN.from, DUST_THIN.to, DUST_THIN.soft)
  return (1 + (DUST_RICH.gain - 1) * rich) * (1 - (1 - DUST_THIN.gain) * thin)
}
export const DUST_SHAPE_MAX = DUST_RICH.gain

/** Glow around the flare (reference px from its centre, flare size 1): edge of the bright core, and where it ends. */
export const HALO_CORE = 34
export const HALO_OUTER = 340

/**
 * Light of the flare's glow at radius r, 0..1 (fitted to the reference's radial profile). It is drawn with
 * fine dust (C), so this sets how densely those grains crowd round the flare.
 */
export function haloLevel(r: number) {
  if (r >= HALO_OUTER) return 0
  const v =
    r <= HALO_CORE
      ? 0.76 - 0.16 * (r / HALO_CORE)
      : 0.6 * (HALO_CORE / r) ** 1.4 + 0.25 * Math.exp(-(r - HALO_CORE) / (HALO_CORE * 1.4))
  return v * (1 - r / HALO_OUTER)
}

/** Vignette (reference px from the flare): fully visible inside, black outside. */
export const VIGNETTE_INNER = 780
export const VIGNETTE_OUTER = 1200
/** Particles are generated out to here so moving the flare never shows an empty corner. */
export const FIELD_RADIUS = 2300
