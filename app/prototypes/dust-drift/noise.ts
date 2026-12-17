// Seeded random numbers, 2D gradient noise that can tile along x, and 3D simplex noise. No React, no DOM.

/** Small fast seeded PRNG (mulberry32). Returns numbers in [0, 1). */
export function makeRandom(seed: number) {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(ix: number, iy: number, seed: number) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2246822519)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

function grad(ix: number, iy: number, seed: number, dx: number, dy: number) {
  const a = hash(ix, iy, seed) * Math.PI * 2
  return Math.cos(a) * dx + Math.sin(a) * dy
}

/** Gradient noise in about [-1, 1]. When `period` > 0 it repeats every `period` units in x. */
export function noise2(x: number, y: number, seed: number, period = 0) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  let ix0 = x0
  let ix1 = x0 + 1
  if (period > 0) {
    ix0 = ((ix0 % period) + period) % period
    ix1 = ((ix1 % period) + period) % period
  }
  const n00 = grad(ix0, y0, seed, fx, fy)
  const n10 = grad(ix1, y0, seed, fx - 1, fy)
  const n01 = grad(ix0, y0 + 1, seed, fx, fy - 1)
  const n11 = grad(ix1, y0 + 1, seed, fx - 1, fy - 1)
  const u = fade(fx)
  const v = fade(fy)
  return (n00 + (n10 - n00) * u + (n01 - n00) * v + (n00 - n10 - n01 + n11) * u * v) * 1.41
}

/** Fractal noise; each octave doubles the frequency and the x period, so tiling is kept. */
export function fbm2(x: number, y: number, seed: number, period: number, octaves: number) {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let f = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * f, y * f, seed + i * 131, period * f)
    norm += amp
    amp *= 0.5
    f *= 2
  }
  return sum / norm
}
const GRAD3 = new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1])
const F3 = 1 / 3
const G3 = 1 / 6

/** 3D simplex noise in about [-1, 1], with a permutation table built from `seed`. */
export function makeSimplex3(seed: number) {
  const rand = makeRandom(seed)
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = p[i]
    p[i] = p[j]
    p[j] = t
  }
  const perm = new Uint8Array(512)
  const mod12 = new Uint8Array(512)
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255]
    mod12[i] = perm[i] % 12
  }

  return (x: number, y: number, z: number) => {
    const s = (x + y + z) * F3
    const i = Math.floor(x + s)
    const j = Math.floor(y + s)
    const k = Math.floor(z + s)
    const t = (i + j + k) * G3
    const x0 = x - (i - t)
    const y0 = y - (j - t)
    const z0 = z - (k - t)
    // Which simplex corners to visit, by the order of x0, y0, z0 (no arrays: this runs per sample).
    let i1 = 0, j1 = 0, k1 = 0, i2 = 0, j2 = 0, k2 = 0
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; i2 = 1; j2 = 1 }
      else if (x0 >= z0) { i1 = 1; i2 = 1; k2 = 1 }
      else { k1 = 1; i2 = 1; k2 = 1 }
    } else {
      if (y0 < z0) { k1 = 1; j2 = 1; k2 = 1 }
      else if (x0 < z0) { j1 = 1; j2 = 1; k2 = 1 }
      else { j1 = 1; i2 = 1; j2 = 1 }
    }
    const x1 = x0 - i1 + G3
    const y1 = y0 - j1 + G3
    const z1 = z0 - k1 + G3
    const x2 = x0 - i2 + 2 * G3
    const y2 = y0 - j2 + 2 * G3
    const z2 = z0 - k2 + 2 * G3
    const x3 = x0 - 1 + 3 * G3
    const y3 = y0 - 1 + 3 * G3
    const z3 = z0 - 1 + 3 * G3
    const ii = i & 255
    const jj = j & 255
    const kk = k & 255
    let n = 0
    let c = 0.6 - x0 * x0 - y0 * y0 - z0 * z0
    if (c > 0) {
      const g = mod12[ii + perm[jj + perm[kk]]] * 3
      c *= c
      n += c * c * (GRAD3[g] * x0 + GRAD3[g + 1] * y0 + GRAD3[g + 2] * z0)
    }
    c = 0.6 - x1 * x1 - y1 * y1 - z1 * z1
    if (c > 0) {
      const g = mod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3
      c *= c
      n += c * c * (GRAD3[g] * x1 + GRAD3[g + 1] * y1 + GRAD3[g + 2] * z1)
    }
    c = 0.6 - x2 * x2 - y2 * y2 - z2 * z2
    if (c > 0) {
      const g = mod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3
      c *= c
      n += c * c * (GRAD3[g] * x2 + GRAD3[g + 1] * y2 + GRAD3[g + 2] * z2)
    }
    c = 0.6 - x3 * x3 - y3 * y3 - z3 * z3
    if (c > 0) {
      const g = mod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3
      c *= c
      n += c * c * (GRAD3[g] * x3 + GRAD3[g + 1] * y3 + GRAD3[g + 2] * z3)
    }
    return 32 * n
  }
}
