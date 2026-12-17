// Draws one frame: background, the source video or image, then the particles added on top (screen blend).
import { lifeFade, type Particles } from "./particles"
import { isReady } from "./source-element"
import type { FrameSize, Params, SourceElement } from "./types"

type Layer = { w: number; h: number; acc: Float32Array; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData; pixels: Uint32Array }
const layers = new Map<string, Layer>()

/** One particle layer per canvas size (preview and export can differ). */
function getLayer(w: number, h: number): Layer | null {
  const key = `${w}x${h}`
  let layer = layers.get(key)
  if (!layer) {
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    const image = ctx.createImageData(w, h)
    layer = { w, h, acc: new Float32Array(w * h), canvas, ctx, image, pixels: new Uint32Array(image.data.buffer) }
    if (layers.size > 3) layers.clear()
    layers.set(key, layer)
  }
  return layer
}

function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = m ? parseInt(m[1], 16) : 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function renderFrame(canvas: HTMLCanvasElement, ps: Particles, p: Params, video: SourceElement | null, ref: FrameSize) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const { width: w, height: h } = canvas
  ctx.globalCompositeOperation = "source-over"
  ctx.globalAlpha = 1
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, w, h)
  if (video && p.source > 0 && isReady(video)) {
    ctx.globalAlpha = p.source
    ctx.drawImage(video, 0, 0, w, h)
    ctx.globalAlpha = 1
  }
  const layer = getLayer(w, h)
  if (!layer || ps.n === 0) return
  splatParticles(layer.acc, w, h, ps, p, w / ref.width)
  const [r, g, b] = hexToRgb(p.color)
  const { acc, pixels } = layer
  for (let i = 0; i < acc.length; i++) {
    const a = acc[i]
    if (a <= 0) {
      pixels[i] = 0xff000000
      continue
    }
    const k = 1 - Math.exp(-a)
    pixels[i] = 0xff000000 | (((b * k) | 0) << 16) | (((g * k) | 0) << 8) | ((r * k) | 0)
  }
  layer.ctx.putImageData(layer.image, 0, 0)
  ctx.globalCompositeOperation = "screen"
  ctx.drawImage(layer.canvas, 0, 0)
  ctx.globalCompositeOperation = "source-over"
}

/**
 * Adds every particle's energy into `acc`. Sizes are in reference px (short side 1080) and scale with
 * the canvas, so preview and export show the same picture; a particle smaller than a pixel keeps
 * its area's share of energy instead of vanishing.
 */
function splatParticles(acc: Float32Array, w: number, h: number, ps: Particles, p: Params, s: number) {
  acc.fill(0)
  const spread = 0.6 * p.sizeVariation
  const gain = p.brightness
  const life = p.life
  const { x, y, age, lifeK, sizeG, bright } = ps
  for (let k = 0; k < ps.n; k++) {
    const fade = lifeFade(age[k] / (life * lifeK[k]))
    if (fade <= 0) continue
    const sizeRef = p.size * Math.exp(spread * sizeG[k])
    const side = sizeRef * s
    // Brighter source pixels emit brighter particles; big ones are a little dimmer per pixel.
    const d = (0.35 + 0.65 * bright[k]) * fade * gain / Math.sqrt(Math.max(1, sizeRef))
    const px = x[k] * s
    const py = y[k] * s
    if (px < -side || py < -side || px > w + side || py > h + side) continue
    if (side <= 1) {
      const e = d * side * side
      const x0 = Math.floor(px)
      const y0 = Math.floor(py)
      if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) continue
      const fx = px - x0
      const fy = py - y0
      const i = y0 * w + x0
      acc[i] += e * (1 - fx) * (1 - fy)
      acc[i + 1] += e * fx * (1 - fy)
      acc[i + w] += e * (1 - fx) * fy
      acc[i + w + 1] += e * fx * fy
    } else if (side <= 2.5) boxSplat(acc, w, h, px, py, side, d)
    else discSplat(acc, w, h, px, py, side * DISC_RADIUS, d)
  }
}

const wx = new Float32Array(8)
const wy = new Float32Array(8)

/** Area-weighted square of side `side` px centred at (cx, cy). */
function boxSplat(acc: Float32Array, w: number, h: number, cx: number, cy: number, side: number, d: number) {
  const half = side / 2
  const xa = cx - half
  const ya = cy - half
  const ix0 = Math.floor(xa)
  const iy0 = Math.floor(ya)
  const nx = Math.min(8, Math.floor(cx + half) - ix0 + 1)
  const ny = Math.min(8, Math.floor(cy + half) - iy0 + 1)
  for (let i = 0; i < nx; i++) wx[i] = Math.max(0, Math.min(cx + half, ix0 + i + 1) - Math.max(xa, ix0 + i))
  for (let j = 0; j < ny; j++) wy[j] = Math.max(0, Math.min(cy + half, iy0 + j + 1) - Math.max(ya, iy0 + j))
  for (let j = 0; j < ny; j++) {
    const yy = iy0 + j
    if (yy < 0 || yy >= h || wy[j] === 0) continue
    const row = yy * w
    const dj = d * wy[j]
    for (let i = 0; i < nx; i++) {
      const xx = ix0 + i
      if (xx >= 0 && xx < w) acc[row + xx] += dj * wx[i]
    }
  }
}

/** Radius of a disc with the same area as a square of side 1. */
const DISC_RADIUS = 1 / Math.sqrt(Math.PI)

/** Anti-aliased disc of radius `r` px centred at (cx, cy). */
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
