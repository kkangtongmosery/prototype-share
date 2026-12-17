// Seeded random numbers and 3D simplex noise. No React, no DOM.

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
