// Draws one frame. Depends only on (params, t) and the canvas size, so previews and exports match.
import { TURB_SECONDS, getCurlField, sampleCurl } from "./curl-field"
import { BASE_COUNT, FLOW_LENGTH, MAX_DENSITY, REF_HEIGHT, REF_WIDTH, getDust, type Dust } from "./field"
import { SEAM_SECONDS } from "./data"
import type { Params } from "./types"

type Buffers = { w: number; h: number; acc: Float32Array; image: ImageData; pixels: Uint32Array }
let buffers: Buffers | null = null

function getBuffers(ctx: CanvasRenderingContext2D, w: number, h: number) {
  if (!buffers || buffers.w !== w || buffers.h !== h) {
    const image = ctx.createImageData(w, h)
    buffers = { w, h, acc: new Float32Array(w * h), image, pixels: new Uint32Array(image.data.buffer) }
  }
  return buffers
}

function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = m ? parseInt(m[1], 16) : 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

export function drawFrame(canvas: HTMLCanvasElement, p: Params, t: number) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return
  const { width: w, height: h } = canvas
  const { acc, image, pixels } = getBuffers(ctx, w, h)
  shadeFrame(acc, pixels, w, h, p, t)
  ctx.putImageData(image, 0, 0)
}

/** Fills `pixels` (RGBA, little-endian) with the frame at time t; `acc` is scratch space of the same length. */
export function shadeFrame(acc: Float32Array, pixels: Uint32Array, w: number, h: number, p: Params, t: number) {
  acc.fill(0)

  // Seamless loop: over the last few seconds the frame dissolves into the loop's first frame
  // (the same dust at t − loop). Splatting is additive, so the two layers' weights sum to 1;
  // at t = loop only the t = 0 layer is left, which is exactly frame 0.
  const seam = Math.min(SEAM_SECONDS, p.loop / 3)
  const mix = seam > 0 ? ease((t - (p.loop - seam)) / seam) : 0
  if (mix < 0.999) splat(acc, w, h, p, t, 1 - mix)
  if (mix > 0.001) splat(acc, w, h, p, t - p.loop, mix)

  const [ir, ig, ib] = hexToRgb(p.ink)
  const [br, bg, bb] = hexToRgb(p.bg)
  const gain = p.exposure
  for (let i = 0; i < acc.length; i++) {
    const a = acc[i]
    const k = a > 0 ? (1 - Math.exp(-a * gain)) : 0
    const r = br + (ir - br) * k
    const g = bg + (ig - bg) * k
    const b = bb + (ib - bb) * k
    pixels[i] = 0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)
  }
}

const vel = new Float32Array(2)

/**
 * Slow lanes: speed varies across the current, so neighbouring bands slide past each other.
 * Depends only on a dot's v and the seed, so it is computed once per dust set.
 */
const laneCache = new WeakMap<Dust, { phase: number; lane: Float64Array }>()
function getLanes(dust: Dust, seedPhase: number) {
  const hit = laneCache.get(dust)
  if (hit && hit.phase === seedPhase) return hit.lane
  const lane = new Float64Array(dust.count)
  for (let k = 0; k < dust.count; k++) {
    const v0 = dust.v[k]
    lane[k] = 0.65 * Math.sin(v0 * (1 / 170) + seedPhase) + 0.35 * Math.sin(v0 * (1 / 63) + seedPhase * 2.3)
  }
  laneCache.set(dust, { phase: seedPhase, lane })
  return lane
}

/** Adds every dot at time t, its energy × `weight`. */
function splat(acc: Float32Array, w: number, h: number, p: Params, t: number, weight: number) {
  const dust = getDust(Math.round(p.seed), p.turbulence)
  const count = Math.min(dust.count, Math.round(BASE_COUNT * Math.min(p.density, MAX_DENSITY)))
  const s = w / REF_WIDTH
  // Dots are sized in reference px and scaled with the canvas, so every resolution shows the
  // same picture: a dot smaller than a pixel keeps only its area's share of energy.
  const sizeVar = p.sizeVariation
  // Big dots: 1 + 3·variation reference px (2.5 at the default 0.5).
  const bigFactor = 1 + 3 * sizeVar
  const smallSpread = 0.8 * sizeVar
  // Bigger dots overlap more, so the global size dims each pixel: total brightness grows only
  // gently (size^0.6) instead of with the dot's area.
  const sizeDim = Math.pow(p.dotSize, -1.4)
  const theta = (p.angle * Math.PI) / 180
  const dx = Math.cos(theta)
  const dy = -Math.sin(theta)
  const nx = -dy
  const ny = dx
  const rx = REF_WIDTH / 2
  const ry = REF_HEIGHT / 2
  const curl = p.curl > 0 ? getCurlField(Math.round(p.seed), p.curlScale, t * p.curlSpeed) : null
  const push = p.curl * TURB_SECONDS
  const half = FLOW_LENGTH / 2
  const kindGain = [p.ribbons * weight, p.haze * weight, p.grain * weight]
  const tw = p.twinkle
  const seedPhase = p.seed * 1.618
  const lanes = getLanes(dust, seedPhase)
  // Before sway and turbulence move a dot, skip it if it can't reach the frame (reference px).
  // A bilinear lookup never exceeds the largest grid node, so maxSpeed × push bounds the turbulence offset.
  const margin = Math.abs(p.sway) + (curl ? curl.maxSpeed * push : 0) + 2 / s + p.dotSize * 8 + 1
  const xLo = -margin
  const xHi = REF_WIDTH + margin
  const yLo = -margin
  const yHi = REF_HEIGHT + margin

  for (let k = 0; k < count; k++) {
    const kind = dust.kind[k]
    let b = dust.bright[k] * kindGain[kind]
    if (b <= 0) continue
    const u0 = dust.u[k]
    const v0 = dust.v[k]
    const travel = p.speed * (1 + p.shear * lanes[k]) * t
    let u = u0 + travel
    u = ((u % FLOW_LENGTH) + FLOW_LENGTH) % FLOW_LENGTH
    if (u >= half) u -= FLOW_LENGTH
    const xc = rx + u * dx + v0 * nx
    const yc = ry + u * dy + v0 * ny
    if (xc < xLo || xc > xHi || yc < yLo || yc > yHi) continue
    // Sway: a slow sideways undulation that travels with the dust.
    const m = u0 + travel * 0.5
    const sway = p.sway * (Math.sin(m * 0.0049 + t * 0.07 + v0 * 0.0031) * 0.7 + Math.sin(m * 0.0113 - t * 0.05 + seedPhase) * 0.3)
    const v = v0 + sway
    // Reference px, then the turbulence push, then canvas px.
    let xr = rx + u * dx + v * nx
    let yr = ry + u * dy + v * ny
    if (curl) {
      sampleCurl(curl, xr, yr, vel)
      xr += vel[0] * push
      yr += vel[1] * push
    }
    const x = xr * s
    const y = yr * s
    const pad = 2 + s * p.dotSize * 8
    if (x < -pad || y < -pad || x > w + pad || y > h + pad) continue
    if (tw > 0) b *= 1 - tw * (0.5 + 0.5 * Math.sin(t * dust.rate[k] + dust.phase[k]))
    // Dot size in reference px: the global size × this dot's spread (big dots stand out).
    const sizeRef = p.dotSize * (dust.big[k] === 1 ? bigFactor : Math.exp(smallSpread * dust.jitter[k]))
    // Larger dots are a little less bright per pixel, so they read as soft grains, not blobs.
    const spread = sizeRef / p.dotSize
    const d = b * sizeDim * (1 - 0.25 * Math.min(1, Math.max(0, (spread - 1) / 1.5)))
    const side = sizeRef * s
    if (side <= 1) {
      // Smaller than a pixel: bilinear splat of the dot's whole energy. Keeps very slow motion smooth.
      const e = d * side * side
      const x0 = Math.floor(x)
      const y0 = Math.floor(y)
      const fx = x - x0
      const fy = y - y0
      const i = y0 * w + x0
      if (x0 >= 0 && y0 >= 0 && x0 + 1 < w && y0 + 1 < h) {
        acc[i] += e * (1 - fx) * (1 - fy)
        acc[i + 1] += e * fx * (1 - fy)
        acc[i + w] += e * (1 - fx) * fy
        acc[i + w + 1] += e * fx * fy
      }
      continue
    }
    // Up to 2 px: an area-weighted square (smooth sub-pixel motion); larger: a round, anti-aliased dot.
    if (side <= 2) boxSplat(acc, w, h, x + 0.5, y + 0.5, side, d)
    else discSplat(acc, w, h, x + 0.5, y + 0.5, side * DISC_RADIUS, d)
  }
}

const wx = new Float32Array(32)
const wy = new Float32Array(32)

/** Adds a square of side `side` px centred at (cx, cy) (pixel-edge coordinates), `d` per covered pixel. */
function boxSplat(acc: Float32Array, w: number, h: number, cx: number, cy: number, side: number, d: number) {
  const half = side / 2
  const xa = cx - half
  const ya = cy - half
  const ix0 = Math.floor(xa)
  const iy0 = Math.floor(ya)
  const nx = Math.min(32, Math.floor(cx + half) - ix0 + 1)
  const ny = Math.min(32, Math.floor(cy + half) - iy0 + 1)
  for (let i = 0; i < nx; i++) wx[i] = Math.max(0, Math.min(cx + half, ix0 + i + 1) - Math.max(xa, ix0 + i))
  for (let j = 0; j < ny; j++) wy[j] = Math.max(0, Math.min(cy + half, iy0 + j + 1) - Math.max(ya, iy0 + j))
  for (let j = 0; j < ny; j++) {
    const yy = iy0 + j
    if (yy < 0 || yy >= h || wy[j] === 0) continue
    const row = yy * w
    const dj = d * wy[j]
    for (let i = 0; i < nx; i++) {
      const xx = ix0 + i
      if (xx < 0 || xx >= w) continue
      acc[row + xx] += dj * wx[i]
    }
  }
}

/** Radius of a disc with the same area as a square of side 1. */
const DISC_RADIUS = 1 / Math.sqrt(Math.PI)

/** Adds an anti-aliased disc of radius `r` px centred at (cx, cy) (pixel-edge coordinates). */
function discSplat(acc: Float32Array, w: number, h: number, cx: number, cy: number, r: number, d: number) {
  const x0 = Math.max(0, Math.floor(cx - r - 0.5))
  const x1 = Math.min(w - 1, Math.floor(cx + r + 0.5))
  const y0 = Math.max(0, Math.floor(cy - r - 0.5))
  const y1 = Math.min(h - 1, Math.floor(cy + r + 0.5))
  for (let yy = y0; yy <= y1; yy++) {
    const py = yy + 0.5 - cy
    const row = yy * w
    for (let xx = x0; xx <= x1; xx++) {
      const px = xx + 0.5 - cx
      const cover = r + 0.5 - Math.sqrt(px * px + py * py)
      if (cover > 0) acc[row + xx] += d * (cover < 1 ? cover : 1)
    }
  }
}
