// Turbulence: a divergence-free (curl) noise field on a coarse grid, evolving over time. Pure logic.
//
// Units are pixels of the reference frame (short side 1080, see frame.ts). The grid reaches PAD px past every edge,
// so particles that drift off screen still feel the field.
import { makeSimplex3 } from "./noise"
import type { FrameSize } from "./types"

const PAD = 240

export type Field = {
  cell: number
  cols: number
  rows: number
  /** Unitless curl velocity per node (about -2..2): multiply by strength in px/s. */
  vx: Float32Array
  vy: Float32Array
  pot: Float32Array
}

export function createField(): Field {
  return { cell: 0, cols: 0, rows: 0, vx: new Float32Array(0), vy: new Float32Array(0), pot: new Float32Array(0) }
}

export function createNoise(seed: number) {
  return makeSimplex3(seed)
}

/**
 * Rebuilds the field for noise scale `scale` (px) at evolution time `z`.
 * The potential is two octaves of simplex noise; its curl (dψ/dy, −dψ/dx) swirls without
 * bunching particles together.
 */
export function updateField(field: Field, noise: (x: number, y: number, z: number) => number, scale: number, z: number, ref: FrameSize) {
  const cell = Math.max(4, Math.min(40, scale / 6))
  const cols = Math.ceil((ref.width + PAD * 2) / cell) + 1
  const rows = Math.ceil((ref.height + PAD * 2) / cell) + 1
  const n = cols * rows
  if (field.pot.length !== n) {
    field.pot = new Float32Array(n)
    field.vx = new Float32Array(n)
    field.vy = new Float32Array(n)
  }
  field.cell = cell
  field.cols = cols
  field.rows = rows
  const { pot, vx, vy } = field
  const inv = 1 / scale
  for (let j = 0; j < rows; j++) {
    const y = (j * cell - PAD) * inv
    for (let i = 0; i < cols; i++) {
      const x = (i * cell - PAD) * inv
      pot[j * cols + i] = noise(x, y, z) + 0.5 * noise(x * 2.03 + 17.1, y * 2.03 - 5.3, z * 1.7 + 3.3)
    }
  }
  // Central differences, scaled by `scale` so the result doesn't depend on the noise size.
  const k = scale / (2 * cell)
  for (let j = 0; j < rows; j++) {
    const jm = j > 0 ? j - 1 : j
    const jp = j < rows - 1 ? j + 1 : j
    for (let i = 0; i < cols; i++) {
      const im = i > 0 ? i - 1 : i
      const ip = i < cols - 1 ? i + 1 : i
      const idx = j * cols + i
      vx[idx] = (pot[jp * cols + i] - pot[jm * cols + i]) * k * (2 / (jp - jm || 1))
      vy[idx] = -(pot[j * cols + ip] - pot[j * cols + im]) * k * (2 / (ip - im || 1))
    }
  }
}

/** Bilinear lookup; writes the velocity into out[0], out[1]. */
export function sampleField(field: Field, x: number, y: number, out: Float32Array) {
  const { cell, cols, rows, vx, vy } = field
  let gx = (x + PAD) / cell
  let gy = (y + PAD) / cell
  gx = gx < 0 ? 0 : gx > cols - 1.001 ? cols - 1.001 : gx
  gy = gy < 0 ? 0 : gy > rows - 1.001 ? rows - 1.001 : gy
  const i = gx | 0
  const j = gy | 0
  const fx = gx - i
  const fy = gy - j
  const a = j * cols + i
  const b = a + cols
  out[0] = (vx[a] * (1 - fx) + vx[a + 1] * fx) * (1 - fy) + (vx[b] * (1 - fx) + vx[b + 1] * fx) * fy
  out[1] = (vy[a] * (1 - fx) + vy[a + 1] * fx) * (1 - fy) + (vy[b] * (1 - fx) + vy[b + 1] * fx) * fy
}
