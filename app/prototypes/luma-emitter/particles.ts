// Particle pool: emission from a luminance map, motion, ageing. Pure logic, no React, no DOM.
//
// Positions are pixels of the reference frame (short side 1080, see frame.ts). Each particle stores only its own
// random factors (direction, speed, size, life); the sliders multiply them every step, so
// moving a slider changes particles already in flight.
import { sampleField, type Field } from "./field"
import { pickPixel, type LumaMap } from "./luma"
import type { FrameSize, Params } from "./types"

/** Most particles alive at once; beyond this the oldest are replaced. */
export const CAPACITY = 240000

export type Particles = {
  n: number
  /** Next slot to overwrite once the pool is full. */
  recycle: number
  x: Float32Array
  y: Float32Array
  /** Unit direction × this particle's speed factor (0.5–1.5). */
  dx: Float32Array
  dy: Float32Array
  age: Float32Array
  /** Life factor (0.7–1.3) × the Lifetime slider. */
  lifeK: Float32Array
  /** Size factor, roughly standard normal; Size Variation spreads it. */
  sizeG: Float32Array
  /** Luminance of the emitting pixel. */
  bright: Float32Array
}

export function createParticles(): Particles {
  const f = () => new Float32Array(CAPACITY)
  return { n: 0, recycle: 0, x: f(), y: f(), dx: f(), dy: f(), age: f(), lifeK: f(), sizeG: f(), bright: f() }
}

const DEG = Math.PI / 180

/** Emits `count` particles from bright pixels of `map`. */
export function emit(ps: Particles, map: LumaMap, ref: FrameSize, count: number, p: Params, rand: () => number) {
  if (count <= 0 || map.strength <= 0) return
  // Map pixel → reference px (a 4K map pixel is half a reference px).
  const cw = ref.width / map.w
  const ch = ref.height / map.h
  const dir = p.angle * DEG
  const spread = p.spread * DEG
  const uniform = p.mode === "uniform"
  for (let c = 0; c < count; c++) {
    let k: number
    if (ps.n < CAPACITY) k = ps.n++
    else {
      k = ps.recycle
      ps.recycle = (ps.recycle + 1) % CAPACITY
    }
    const pix = pickPixel(map, rand())
    const px = pix % map.w
    const py = (pix - px) / map.w
    ps.x[k] = (px + rand()) * cw
    ps.y[k] = (py + rand()) * ch
    // Screen y points down, so +90° (up) is −y.
    const a = uniform ? rand() * Math.PI * 2 : dir + (rand() - 0.5) * spread
    const sp = 0.5 + rand()
    ps.dx[k] = Math.cos(a) * sp
    ps.dy[k] = -Math.sin(a) * sp
    ps.age[k] = 0
    ps.lifeK[k] = 0.7 + 0.6 * rand()
    const g = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
    ps.sizeG[k] = g < -2.5 ? -2.5 : g > 2.5 ? 2.5 : g
    ps.bright[k] = map.lum[pix]
  }
}

const vel = new Float32Array(2)

/** Moves and ages every particle by dt seconds; dead ones are removed (swap with the last). */
export function advance(ps: Particles, field: Field, dt: number, p: Params) {
  const speed = p.speed
  const turb = p.turbulence
  const life = p.life
  const { x, y, dx, dy, age, lifeK } = ps
  let i = 0
  while (i < ps.n) {
    const a = age[i] + dt
    if (a >= life * lifeK[i]) {
      removeAt(ps, i)
      continue
    }
    age[i] = a
    let vx = dx[i] * speed
    let vy = dy[i] * speed
    if (turb > 0) {
      sampleField(field, x[i], y[i], vel)
      vx += vel[0] * turb
      vy += vel[1] * turb
    }
    x[i] += vx * dt
    y[i] += vy * dt
    i++
  }
}

function removeAt(ps: Particles, i: number) {
  const last = --ps.n
  if (ps.recycle >= ps.n) ps.recycle = 0
  if (i === last) return
  ps.x[i] = ps.x[last]
  ps.y[i] = ps.y[last]
  ps.dx[i] = ps.dx[last]
  ps.dy[i] = ps.dy[last]
  ps.age[i] = ps.age[last]
  ps.lifeK[i] = ps.lifeK[last]
  ps.sizeG[i] = ps.sizeG[last]
  ps.bright[i] = ps.bright[last]
}

/** Opacity over a particle's life: a quick fade in, then a long fade out. */
export function lifeFade(t: number) {
  if (t <= 0 || t >= 1) return 0
  const fin = t < 0.08 ? t / 0.08 : 1
  const out = 1 - t
  return fin * out * (2 - out)
}
