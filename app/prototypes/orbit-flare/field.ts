// The particle sets, generated once per seed. Pure data: no canvas, no time.
import { A_BEADS, DUST_DENSITY, DUST_SHAPE_MAX, dustShape, FIELD_RADIUS, haloLevel, HALO_OUTER, METEOR_DENSITY, RINGS } from "./reference"

/** Dots generated at amount 1 (most lie outside the vignette and are skipped while drawing). */
export const C_BASE = 140000
export const B_BASE = 5200
/** Highest amount multiplier (global × per type) the sets are generated for. */
export const MAX_AMOUNT = 4

export type Orbiters = {
  count: number
  r: Float32Array
  angle: Float32Array
  /** 0..1, multiplied by the type's brightness. */
  bright: Float32Array
  /** Reference px. */
  size: Float32Array
  /** −1..1, scaled by the type's speed variation into a speed offset. */
  speed: Float32Array
  /** Meteors only: tail length in reference px. */
  tail: Float32Array
  /** 0..1 rank in a random order; the first `amount` share of it is drawn. */
  rank: Float32Array
  /** 0..1, when this one appears during the intro (from its own PRNG, so the field itself is unchanged). */
  born: Float32Array
}

/** A solid circle: radius and brightness (reference px, 0..1); drawn while rank < ring amount / 2. */
export type Ring = { r: number; b: number; rank: number }

export type Field = {
  dust: Orbiters
  /** Fine dust (C) crowded round the flare: it draws the flare's glow. */
  haloDust: Orbiters
  meteors: Orbiters
  beads: Orbiters
  ringDots: Orbiters
  rings: Ring[]
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lookup(table: readonly (readonly [number, number])[], x: number) {
  if (x <= table[0][0]) return table[0][1]
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i]
    if (x <= x1) {
      const [x0, y0] = table[i - 1]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  }
  return table[table.length - 1][1]
}

function alloc(count: number): Orbiters {
  return {
    count,
    r: new Float32Array(count),
    angle: new Float32Array(count),
    bright: new Float32Array(count),
    size: new Float32Array(count),
    speed: new Float32Array(count),
    tail: new Float32Array(count),
    rank: new Float32Array(count),
    born: new Float32Array(count),
  }
}

const peaks = new Map<object, number>()

/** Radius drawn with probability ∝ density(r) · r (uniform per area, shaped by the table). */
function sampleRadius(rand: () => number, table: readonly (readonly [number, number])[], rMin: number) {
  let peak = peaks.get(table)
  if (peak === undefined) {
    peak = 0
    for (let r = rMin; r <= FIELD_RADIUS; r += 2) peak = Math.max(peak, lookup(table, r) * r)
    peak *= 1.01
    peaks.set(table, peak)
  }
  for (;;) {
    const r = rMin + rand() * (FIELD_RADIUS - rMin)
    if (rand() * peak <= lookup(table, r) * r) return r
  }
}

/** Lumpy, slightly spiralling clumps in the dust band, so it reads as clouds rather than an even ring. */
function clump(r: number, a: number, ph: number[]) {
  const s = a + r / 380
  return (
    0.5 +
    0.28 * Math.sin(3 * s + ph[0]) +
    0.18 * Math.sin(7 * s - r / 70 + ph[1]) +
    0.12 * Math.sin(13 * s + r / 40 + ph[2])
  )
}

/** Average grain brightness and squared size of dust, used to turn the halo's light into a grain count. */
const DUST_MEAN_BRIGHT = 0.3 + 0.7 / 2.6
const DUST_MEAN_SIZE2 = 0.99
/** Dust splats 2 × brightness × size² of energy; the buffer shows energy a as 1 − e^(−a). */
const DUST_ENERGY = 2 * DUST_MEAN_BRIGHT * DUST_MEAN_SIZE2

/** Energy per reference px² that makes the halo look as bright as its fitted profile. */
const haloEnergy = (r: number) => -Math.log(1 - Math.min(0.95, haloLevel(r)))

const HALO_FILL = 1.8

/** Grains needed at amount 1 so their light matches the halo profile. */
export const HALO_BASE = (() => {
  let total = 0
  for (let r = 0.5; r < HALO_OUTER; r += 1) total += haloEnergy(r) * 2 * Math.PI * r
  // Grains overlap and twinkle, so it takes more of them than the plain sum to match the old glow.
  return Math.round((HALO_FILL * total) / DUST_ENERGY)
})()

/** Dust round the flare, as many as the halo's light needs at each radius. */
function makeHaloDust(rand: () => number): Orbiters {
  const n = HALO_BASE * MAX_AMOUNT
  const o = alloc(n)
  let peak = 0
  for (let r = 0; r < HALO_OUTER; r += 1) peak = Math.max(peak, haloEnergy(r) * r * dustShape(r))
  peak *= 1.02
  for (let i = 0; i < n; i++) {
    let r = 0
    for (;;) {
      r = rand() * HALO_OUTER
      if (rand() * peak <= haloEnergy(r) * r * dustShape(r)) break
    }
    o.r[i] = r
    o.angle[i] = rand() * Math.PI * 2
    o.bright[i] = 0.3 + 0.7 * rand() ** 1.6
    o.size[i] = 0.8 + 0.7 * rand() ** 3
    o.speed[i] = rand() * 2 - 1
    o.born[i] = rand()
    o.rank[i] = i / n
  }
  return o
}

function makeDust(rand: () => number): Orbiters {
  const n = C_BASE * MAX_AMOUNT
  const o = alloc(n)
  const ph = [rand() * 6.28, rand() * 6.28, rand() * 6.28]
  for (let i = 0; i < n; i++) {
    let r = 0
    let a = 0
    for (;;) {
      r = sampleRadius(rand, DUST_DENSITY, 28)
      // Reshape the measured density: denser in the bright band, sparse in the dark band inside it.
      if (rand() * DUST_SHAPE_MAX > dustShape(r)) continue
      a = rand() * Math.PI * 2
      // Clumping is strongest in the band and fades towards the core and the outer field.
      const band = Math.exp(-(((r - 420) / 190) ** 2))
      const keep = 1 - band + band * Math.min(1, Math.max(0, (clump(r, a, ph) - 0.15) * 1.6))
      if (rand() < keep) break
    }
    o.r[i] = r
    o.angle[i] = a
    // Most dust is faint; a few grains catch the light. Grains near the flare are brighter.
    const near = 1 + 1.2 * Math.exp(-r / 120)
    o.bright[i] = Math.min(1, (0.3 + 0.7 * rand() ** 1.6) * near)
    o.size[i] = 0.8 + 0.7 * rand() ** 3
    o.speed[i] = rand() * 2 - 1
    o.rank[i] = i / n
  }
  return o
}

function makeMeteors(rand: () => number): Orbiters {
  const n = B_BASE * MAX_AMOUNT
  const o = alloc(n)
  for (let i = 0; i < n; i++) {
    const r = sampleRadius(rand, METEOR_DENSITY, 160)
    o.r[i] = r
    o.angle[i] = rand() * Math.PI * 2
    // Some heads are bright with a glow; many trails are only faint lines.
    const u = rand()
    o.bright[i] = u < 0.3 ? 0.6 + 0.4 * rand() : 0.2 + 0.45 * rand()
    o.size[i] = u < 0.3 ? 1.6 + 1.6 * rand() : 1 + 0.6 * rand()
    o.tail[i] = 50 + 650 * rand() ** 1.3
    o.speed[i] = rand() * 2 - 1
    o.rank[i] = i / n
  }
  return o
}

/** Measured beads first (amount 1 shows exactly those); more beads on the rings above that. */
function makeBeads(rand: () => number): Orbiters {
  const extra = A_BEADS.length * (MAX_AMOUNT - 1)
  const n = A_BEADS.length + extra
  const o = alloc(n)
  const ringRadii = [181, 228, 283, 344, 418, 492]
  for (let i = 0; i < n; i++) {
    if (i < A_BEADS.length) {
      const [r, deg, contrast, size] = A_BEADS[i]
      o.r[i] = r
      o.angle[i] = (deg * Math.PI) / 180
      o.bright[i] = Math.min(1, contrast / 150)
      o.size[i] = 2.6 + Math.sqrt(size) * 0.5
    } else {
      o.r[i] = ringRadii[Math.floor(rand() * ringRadii.length)] + (rand() - 0.5) * 6
      o.angle[i] = rand() * Math.PI * 2
      o.bright[i] = 0.6 + 0.4 * rand()
      o.size[i] = 2.6 + Math.sqrt(30 + 120 * rand()) * 0.5
    }
    o.speed[i] = 0
    // Measured beads come first in the order, so amounts ≤ 1 thin them evenly and > 1 adds extras.
    o.rank[i] = i < A_BEADS.length ? (rand() * A_BEADS.length) / n : i / n
  }
  return o
}

/**
 * The measured rings (ranks spread over 0..0.5, so amounts below 1 thin them evenly), then as many extra
 * rings in the gaps between them (ranks 0.5..1, shown above amount 1). From their own PRNG.
 */
function makeRings(rand: () => number): Ring[] {
  // Fisher–Yates shuffle of the measured rings' order.
  const order = RINGS.map((_, k) => k)
  for (let k = order.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1))
    ;[order[k], order[j]] = [order[j], order[k]]
  }
  const rings: Ring[] = RINGS.map(([r, b], k) => ({ r, b, rank: (order.indexOf(k) + 0.5) / (2 * RINGS.length) }))
  const extras: Ring[] = []
  for (let tries = 0; extras.length < RINGS.length && tries < 2000; tries++) {
    const r = 40 + rand() * 520
    if ([...rings, ...extras].some((g) => Math.abs(g.r - r) < 7)) continue
    extras.push({ r, b: 0.16 + 0.2 * rand(), rank: 0.5 + (extras.length + 0.5) / (2 * RINGS.length) })
  }
  return [...rings, ...extras]
}

/** Grains along each solid ring: they make the rings look beaded and show that they turn. */
function makeRingDots(rand: () => number, rings: Ring[], extraRand: () => number): Orbiters {
  const per = rings.map(({ r }) => Math.round((2 * Math.PI * r) / 5))
  const n = per.reduce((s, k) => s + k, 0)
  const o = alloc(n)
  let i = 0
  rings.forEach(({ r, b }, k) => {
    // Measured rings keep the original random sequence; extra rings use their own.
    const rnd = k < RINGS.length ? rand : extraRand
    for (let j = 0; j < per[k]; j++, i++) {
      o.r[i] = r + (rnd() - 0.5) * 0.8
      o.angle[i] = ((j + rnd() * 0.8) / per[k]) * Math.PI * 2
      o.bright[i] = b * (0.4 + 0.6 * rnd())
      o.size[i] = 1
      o.rank[i] = rnd()
      // Ring grains keep their ring's index here (they have no tail), for ring amount and the intro.
      o.tail[i] = k
    }
  })
  return o
}

let cache: { seed: number; field: Field } | null = null

export function getField(seed: number): Field {
  if (cache && cache.seed === seed) return cache.field
  const rings = makeRings(mulberry32(seed * 7919 + 13))
  const field: Field = {
    dust: makeDust(mulberry32(seed * 7919 + 1)),
    haloDust: makeHaloDust(mulberry32(seed * 7919 + 15)),
    meteors: makeMeteors(mulberry32(seed * 7919 + 2)),
    beads: makeBeads(mulberry32(seed * 7919 + 3)),
    ringDots: makeRingDots(mulberry32(seed * 7919 + 4), rings, mulberry32(seed * 7919 + 14)),
    rings,
  }
  const order = mulberry32(seed * 7919 + 11)
  for (const o of [field.dust, field.meteors, field.beads, field.ringDots]) {
    for (let i = 0; i < o.count; i++) o.born[i] = order()
  }
  // Beads were generated without speed offsets; give them their own, also from a separate PRNG.
  const beadSpeed = mulberry32(seed * 7919 + 12)
  for (let i = 0; i < field.beads.count; i++) field.beads.speed[i] = beadSpeed() * 2 - 1
  cache = { seed, field }
  return field
}
