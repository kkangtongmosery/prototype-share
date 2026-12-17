// A light accumulation buffer: dots and trail samples add energy, then one pass turns it into pixels.
// Much faster than one canvas call per dot when there are 100k+ of them.

export type Raster = { w: number; h: number; acc: Float32Array; image: ImageData; pixels: Uint32Array }

let raster: Raster | null = null

export function getRaster(ctx: CanvasRenderingContext2D, w: number, h: number): Raster {
  if (!raster || raster.w !== w || raster.h !== h) {
    const image = ctx.createImageData(w, h)
    raster = { w, h, acc: new Float32Array(w * h), image, pixels: new Uint32Array(image.data.buffer) }
  }
  raster.acc.fill(0)
  return raster
}

/** Adds energy `e` at (x, y), split over the four nearest pixels (smooth sub-pixel motion). */
export function splatPoint(R: Raster, x: number, y: number, e: number) {
  const fx0 = x - 0.5
  const fy0 = y - 0.5
  const x0 = Math.floor(fx0)
  const y0 = Math.floor(fy0)
  if (x0 < 0 || y0 < 0 || x0 + 1 >= R.w || y0 + 1 >= R.h) return
  const fx = fx0 - x0
  const fy = fy0 - y0
  const i = y0 * R.w + x0
  const acc = R.acc
  acc[i] += e * (1 - fx) * (1 - fy)
  acc[i + 1] += e * fx * (1 - fy)
  acc[i + R.w] += e * (1 - fx) * fy
  acc[i + R.w + 1] += e * fx * fy
}

/** Adds a square of side `side` px centred at (x, y), `d` per fully covered pixel. */
export function splatBox(R: Raster, x: number, y: number, side: number, d: number) {
  const half = side / 2
  const xa = x - half
  const xb = x + half
  const ya = y - half
  const yb = y + half
  const ix0 = Math.max(0, Math.floor(xa))
  const ix1 = Math.min(R.w - 1, Math.floor(xb))
  const iy0 = Math.max(0, Math.floor(ya))
  const iy1 = Math.min(R.h - 1, Math.floor(yb))
  const acc = R.acc
  for (let yy = iy0; yy <= iy1; yy++) {
    const wy = Math.min(yb, yy + 1) - Math.max(ya, yy)
    if (wy <= 0) continue
    const row = yy * R.w
    for (let xx = ix0; xx <= ix1; xx++) {
      const wx = Math.min(xb, xx + 1) - Math.max(xa, xx)
      if (wx > 0) acc[row + xx] += d * wx * wy
    }
  }
}

/** Adds a round dot of diameter `side` px centred at (x, y), `d` per covered pixel (anti-aliased edge). */
export function splatDisc(R: Raster, x: number, y: number, side: number, d: number) {
  const rad = side / 2
  const ix0 = Math.max(0, Math.floor(x - rad - 1))
  const ix1 = Math.min(R.w - 1, Math.floor(x + rad + 1))
  const iy0 = Math.max(0, Math.floor(y - rad - 1))
  const iy1 = Math.min(R.h - 1, Math.floor(y + rad + 1))
  const acc = R.acc
  for (let yy = iy0; yy <= iy1; yy++) {
    const dy = yy + 0.5 - y
    const row = yy * R.w
    for (let xx = ix0; xx <= ix1; xx++) {
      const dx = xx + 0.5 - x
      const cover = Math.min(1, Math.max(0, rad + 0.5 - Math.sqrt(dx * dx + dy * dy)))
      if (cover > 0) acc[row + xx] += d * cover
    }
  }
}

function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = m ? parseInt(m[1], 16) : 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Writes the buffer to the canvas: background mixed towards ink by 1 − e^(−energy). */
export function flush(ctx: CanvasRenderingContext2D, R: Raster, ink: string, bg: string) {
  const [ir, ig, ib] = hexToRgb(ink)
  const [br, bgG, bb] = hexToRgb(bg)
  const { acc, pixels } = R
  const base = 0xff000000 | (bb << 16) | (bgG << 8) | br
  for (let i = 0; i < acc.length; i++) {
    const a = acc[i]
    if (a <= 0.002) {
      pixels[i] = base
      continue
    }
    const k = 1 - Math.exp(-a)
    pixels[i] =
      0xff000000 | (((bb + (ib - bb) * k) | 0) << 16) | (((bgG + (ig - bgG) * k) | 0) << 8) | ((br + (ir - br) * k) | 0)
  }
  ctx.putImageData(R.image, 0, 0)
}
