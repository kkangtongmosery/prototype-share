// Turbulence: a divergence-free (curl) noise field on a coarse grid, rebuilt for each frame's time. Pure logic.
//
// Same field as Luma Emitter's: units are pixels of the 1080×1920 reference frame, and the grid reaches
// PAD px past every edge. Dust Drift has no particle state (each frame is a function of t), so the field
// pushes each dot by its velocity × TURB_SECONDS instead of being integrated over time.
import { REF_HEIGHT, REF_WIDTH } from "./field"
import { makeSimplex3 } from "./noise"

const PAD = 240
/** How long the field "pushes" a dot: offset = velocity (px/s) × this. */
export const TURB_SECONDS = 1

export type CurlField = {
  cell: number
  cols: number
  rows: number
  /** Unitless curl velocity per node (about -2..2): multiply by strength in px/s. */
  vx: Float32Array
  vy: Float32Array
  pot: Float32Array
  /** Largest |vx| or |vy| on the grid (per axis), for culling dots the push can't bring on screen. */
  maxSpeed: number
}

const field: CurlField = { cell: 0, cols: 0, rows: 0, vx: new Float32Array(0), vy: new Float32Array(0), pot: new Float32Array(0), maxSpeed: 0 }
let noiseSeed = -1
let noise = makeSimplex3(1)

/**
 * The field for noise scale `scale` (px) at evolution time `z`. The potential is two octaves of
 * simplex noise; its curl (dψ/dy, −dψ/dx) swirls without bunching the dust together.
 */
export function getCurlField(seed: number, scale: number, z: number): CurlField {
  if (seed !== noiseSeed) {
    noise = makeSimplex3(seed + 101)
    noiseSeed = seed
  }
  const cell = Math.max(4, Math.min(40, scale / 6))
  const cols = Math.ceil((REF_WIDTH + PAD * 2) / cell) + 1
  const rows = Math.ceil((REF_HEIGHT + PAD * 2) / cell) + 1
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
  let max = 0
  for (let j = 0; j < rows; j++) {
    const jm = j > 0 ? j - 1 : j
    const jp = j < rows - 1 ? j + 1 : j
    for (let i = 0; i < cols; i++) {
      const im = i > 0 ? i - 1 : i
      const ip = i < cols - 1 ? i + 1 : i
      const idx = j * cols + i
      vx[idx] = (pot[jp * cols + i] - pot[jm * cols + i]) * k * (2 / (jp - jm || 1))
      vy[idx] = -(pot[j * cols + ip] - pot[j * cols + im]) * k * (2 / (ip - im || 1))
      const m = Math.max(Math.abs(vx[idx]), Math.abs(vy[idx]))
      if (m > max) max = m
    }
  }
  field.maxSpeed = max
  return field
}

/** Bilinear lookup at reference px (x, y); writes the velocity into out[0], out[1]. */
export function sampleCurl(f: CurlField, x: number, y: number, out: Float32Array) {
  const { cell, cols, rows, vx, vy } = f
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
