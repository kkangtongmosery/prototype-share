// Intro timing: from black, the flare lights first, the solid circles draw themselves round, then meteors
// and, once the flare is fully lit, the dust (C) round it and across the frame fade in one by one (a few hundred per second at first, accelerating) until the frame
// is full at `D` seconds. The beads (A) come last, just after D. The beats overlap. Ring drawing and meteor tails are slower and may run past D.
// Pure functions of time.

export type Intro = {
  on: boolean
  /** Seconds until every particle has appeared. */
  D: number
  /** Early beats (flare, first rings) are timed for a 10 s intro and squeezed for shorter ones. */
  k: number
}

export const DEFAULT_INTRO = 10
/** Every particle fades in over this many seconds. */
export const FADE_IN = 0.6
/** Seconds for one ring to be drawn round, and between ring starts (not squeezed by D). */
export const RING_SWEEP = 4
export const RING_STAGGER = 0.35
/** Seconds for a meteor's tail to grow to full length (not squeezed by D). */
export const TAIL_GROW = 3

/** Seconds the flare takes to light up from black (at the default fill time). */
export const FLARE_IGNITE = 3.6

export function makeIntro(on: boolean, seconds: number): Intro {
  return { on, D: seconds, k: Math.min(1, seconds / DEFAULT_INTRO) }
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** Flare brightness 0..1 and size factor while it ignites. */
export function flareIn(intro: Intro, t: number) {
  if (!intro.on) return { light: 1, size: 1 }
  const x = smooth(t / (FLARE_IGNITE * intro.k))
  return { light: x, size: 0.35 + 0.65 * x }
}

/** Seconds after the flare is fully lit over which the dust of its glow gathers (at the default fill time). */
export const HALO_GATHER = 3

/**
 * When a grain of the flare's glow fades in: only once the flare is fully lit, inner grains first
 * (`at` is its radius as a share of the glow's reach).
 */
export function haloBirth(intro: Intro, born: number, at: number) {
  const start = FLARE_IGNITE * intro.k
  const span = Math.max(0, Math.min(HALO_GATHER * intro.k, intro.D - FADE_IN - start))
  return start + span * (0.45 * born + 0.55 * at)
}

/** How much of ring `index` (inner first) has been drawn, 0..1. */
export function ringProgress(intro: Intro, index: number, t: number) {
  if (!intro.on) return 1
  const start = 0.4 * intro.k + index * RING_STAGGER
  return smooth((t - start) / RING_SWEEP)
}

/** Length of a ring's soft front while it is drawn, as a share of the circle. */
export const RING_FEATHER = 0.45

/**
 * Light of a point at `rel` (0..1 along the ring from where it starts) when the ring is `done` drawn.
 * The front moves past the end by the feather length, so at done = 1 the whole ring is fully lit.
 */
export function ringFeather(done: number, rel: number) {
  const front = done * (1 + RING_FEATHER)
  return smooth((front - rel) / RING_FEATHER)
}

/** Where on its circle each ring starts drawing (radians, in the rings' own turning frame). */
export const ringStart = (index: number) => index * 2.4

/** Share of the fill time over which the beads (A) appear, after everything else. */
export const BEAD_SPAN = 0.3

/** When a bead (A) starts to fade in: last of all, once the dust and meteors have filled the frame. */
export function beadBirth(intro: Intro, born: number) {
  return Math.max(0, intro.D - FADE_IN) + intro.D * BEAD_SPAN * born
}

/**
 * When a dust grain (C) or meteor (B) starts to fade in. The share already visible grows as
 * ((t − start)/(D − start))³: slow at first, then filling quickly.
 */
export function grainBirth(intro: Intro, born: number) {
  const start = 0.7 * intro.k
  return start + (Math.max(start, intro.D - FADE_IN) - start) * Math.cbrt(born)
}

/** When a dust grain (C) starts to fade in: like grainBirth, but only after the flare is fully lit. */
export function dustBirth(intro: Intro, born: number) {
  const start = FLARE_IGNITE * intro.k
  return start + (Math.max(start, intro.D - FADE_IN) - start) * Math.cbrt(born)
}

/** Share of its full tail a meteor born at T shows at time t. */
export function tailGrowth(t: number, T: number) {
  const x = Math.min(1, Math.max(0, (t - T) / TAIL_GROW))
  return 1 - (1 - x) ** 2
}

/** Light multiplier for something born at T: nothing before, then a smooth fade in. */
export function fadeIn(t: number, T: number) {
  return smooth((t - T) / FADE_IN)
}
