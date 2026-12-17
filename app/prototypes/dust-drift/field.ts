// Builds the dust: where the dots sit along the current. Pure logic, no React, no DOM.
//
// Everything lives in "flow space": u runs along the current and repeats every FLOW_LENGTH,
// v runs across it. Units are pixels of the 1080×1920 reference frame (9:16).
import { fbm2, makeRandom, noise2 } from "./noise"

export const REF_WIDTH = 1080
export const REF_HEIGHT = 1920
/** Half-diagonal of the frame: the screen fits inside |u|,|v| < this at any angle. */
export const REACH = Math.hypot(REF_WIDTH, REF_HEIGHT) / 2
/** The field repeats every FLOW_LENGTH along u, so dots can wrap without a seam. */
export const FLOW_LENGTH = 2560
/** Densest setting; lower densities use a prefix of the same dots. */
export const MAX_DENSITY = 1.6

const CELL = 3

const NU = Math.ceil(FLOW_LENGTH / CELL) // last column is partial; u wraps
const NV = Math.ceil((REACH * 2) / CELL)

export type Kind = 0 | 1 | 2 // 0 ribbon, 1 haze, 2 grain

export type Dust = {
  count: number
  u: Float32Array
  v: Float32Array
  bright: Float32Array
  kind: Uint8Array
  big: Uint8Array
  phase: Float32Array
  rate: Float32Array
  /** Per-dot size spread, roughly standard normal (clamped to ±2.5). */
  jitter: Float32Array
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Ribbon and haze densities on a CELL-sized grid over the flow-space torus. */
/**
 * `turbulence` is the scale of the warp field that bends the ribbons: 1 is the reference,
 * larger gives broader, lazier bends, smaller gives tighter, busier kinks. Along the current
 * the frequency is rounded to whole periods so the field still tiles.
 */
function buildFields(seed: number, turbulence: number) {
  const ts = Math.max(0.1, turbulence)
  const fu = Math.max(1, Math.round(5 / ts))
  const fu2 = Math.max(1, Math.round(40 / ts))
  const amp = Math.sqrt(ts)
  const ribbon = new Float32Array(NU * NV)
  const haze = new Float32Array(NU * NV)
  for (let j = 0; j < NV; j++) {
    const v = -REACH + (j + 0.5) * CELL
    for (let i = 0; i < NU; i++) {
      const u = (i + 0.5) * CELL
      const U = u / FLOW_LENGTH
      // Domain warp: bends the ribbons into slow meanders.
      const wu = 90 * amp * fbm2(U * fu, v / (260 * ts), seed + 11, fu, 3)
      const wv = 42 * amp * fbm2(U * fu + 7.3, v / (260 * ts) + 3.1, seed + 23, fu, 3)
      const wv2 = 7 * amp * noise2(U * fu2, v / (40 * ts), seed + 29, fu2)
      const Uw = (u + wu) / FLOW_LENGTH
      const vw = v + wv + wv2
      // Thin bright ribbons: ridges of a noise stretched along the current.
      const n = fbm2(Uw * 10, vw / 95, seed + 37, 10, 3)
      const ridge = 1 - Math.min(1, Math.abs(n) * 2.2)
      // Ribbons only show in some patches.
      const patch = smooth(0.02, 0.4, fbm2(U * 4, v / 380 + 9.7, seed + 41, 4, 3))
      const r = (Math.pow(ridge, 26) + 0.12 * Math.pow(ridge, 6)) * patch
      // Haze: broad soft bands with a fine rippled grain, thicker around the ribbons.
      const band = smooth(-0.25, 0.55, fbm2(U * 5 + 2.1, v / 320 - 4.4, seed + 53, 5, 4))
      const ripple = 0.25 + 0.75 * smooth(-0.5, 0.5, noise2(Uw * 120, vw / 7, seed + 61, 120))
      const h = (band * band * 1.1 + Math.pow(ridge, 4) * patch * 0.5 + 0.04) * ripple
      ribbon[j * NU + i] = r
      haze[j * NU + i] = h
    }
  }
  return { ribbon, haze }
}

function cdf(weights: Float32Array) {
  const c = new Float64Array(weights.length)
  let s = 0
  for (let i = 0; i < weights.length; i++) {
    s += weights[i]
    c[i] = s
  }
  return c
}

function pick(c: Float64Array, r: number) {
  const target = r * c[c.length - 1]
  let lo = 0
  let hi = c.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (c[mid] < target) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Dot counts per kind at density 1. */
// Counts cover the whole flow-space torus (about 2.7× the visible frame).
const BASE = { ribbon: 92000, haze: 199000, grain: 46000 }

/** Recent results, so dragging a slider back and forth doesn't rebuild every time. */
const cache = new Map<string, Dust>()
const CACHE_SIZE = 6

/** All dots for a seed and turbulence scale, interleaved so any prefix keeps the same mix. */
export function getDust(seed: number, turbulence = 1): Dust {
  const key = `${seed}:${turbulence.toFixed(2)}`
  const hit = cache.get(key)
  if (hit) return hit
  const { ribbon, haze } = buildFields(seed, turbulence)
  const ribbonCdf = cdf(ribbon)
  const hazeCdf = cdf(haze)
  const rand = makeRandom(seed + 1)
  const sizeRand = makeRandom(seed + 2)
  const total = Math.round((BASE.ribbon + BASE.haze + BASE.grain) * MAX_DENSITY)
  const dust: Dust = {
    count: total,
    u: new Float32Array(total),
    v: new Float32Array(total),
    bright: new Float32Array(total),
    kind: new Uint8Array(total),
    big: new Uint8Array(total),
    phase: new Float32Array(total),
    rate: new Float32Array(total),
    jitter: new Float32Array(total),
  }
  const sum = BASE.ribbon + BASE.haze + BASE.grain
  for (let k = 0; k < total; k++) {
    const r = rand() * sum
    const kind: Kind = r < BASE.ribbon ? 0 : r < BASE.ribbon + BASE.haze ? 1 : 2
    let u: number
    let v: number
    if (kind === 2) {
      u = rand() * FLOW_LENGTH
      v = -REACH + rand() * REACH * 2
    } else {
      const cell = pick(kind === 0 ? ribbonCdf : hazeCdf, rand())
      const i = cell % NU
      const j = (cell - i) / NU
      u = (i + rand()) * CELL
      v = -REACH + (j + rand()) * CELL
    }
    const b = rand()
    dust.u[k] = u % FLOW_LENGTH
    dust.v[k] = v
    dust.kind[k] = kind
    dust.bright[k] = kind === 0 ? 0.75 + 1.3 * b * b : kind === 1 ? 0.32 + 0.5 * b : 0.15 + 0.3 * b
    dust.big[k] = kind === 0 ? (rand() < 0.07 ? 1 : 0) : rand() < 0.015 ? 1 : 0
    dust.phase[k] = rand() * Math.PI * 2
    dust.rate[k] = 0.15 + rand() * 0.45
    // Own stream, so adding sizes left every dot's position unchanged.
    const g = Math.sqrt(-2 * Math.log(1 - sizeRand())) * Math.cos(2 * Math.PI * sizeRand())
    dust.jitter[k] = Math.max(-2.5, Math.min(2.5, g))
  }
  cache.set(key, dust)
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string)
  return dust
}

export const BASE_COUNT = BASE.ribbon + BASE.haze + BASE.grain
