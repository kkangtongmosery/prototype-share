// Draws one frame. Depends only on (params, t) and the canvas size, so previews and exports match.
import { getField, MAX_AMOUNT, type Orbiters, type Ring } from "./field"
import {
  beadBirth,
  fadeIn,
  flareIn,
  dustBirth,
  grainBirth,
  haloBirth,
  makeIntro,
  ringFeather,
  ringProgress,
  ringStart,
  tailGrowth,
  type Intro,
} from "./intro"
import { flush, getRaster, splatBox, splatDisc, splatPoint, type Raster } from "./raster"
import { HALO_OUTER, REF_WIDTH, VIGNETTE_INNER, VIGNETTE_OUTER } from "./reference"
import type { Params } from "./types"

const DEG = Math.PI / 180
const TAU = Math.PI * 2

/** Average sizes (reference px) of each set; size variation scales every size's distance from these. */
const A_MEAN = 6.6
const B_MEAN = 1.9
const C_MEAN = 1
/** Flare core: peak strength and the falloff length (reference px) of its soft exponential glow. */
const CORE_PEAK = 1.8
const CORE_BLUR = 14

/** A fixed pseudo-random 0..1 per index and salt (twinkle phases and rates, ray grains). */
function hash(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Size with its variation: 0 → the mean, 1 → as generated, above 1 → exaggerated. */
function vary(size: number, mean: number, v: number) {
  return v === 1 ? size : mean * (size / mean) ** v
}

type Frame = {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  /** Canvas px per reference px. */
  s: number
  fx: number
  fy: number
  dir: number
  t: number
  /** Beyond this radius (reference px) the vignette hides everything. */
  cull: number
  glow: HTMLCanvasElement
  R: Raster
  intro: Intro
}

let glowCache: { ink: string; canvas: HTMLCanvasElement } | null = null

/** A soft round glow in the ink colour, drawn scaled for beads and meteor heads. */
function getGlow(ink: string) {
  if (glowCache && glowCache.ink === ink) return glowCache.canvas
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const g = c.getContext("2d")!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  const stops: [number, number][] = [
    [0, 1],
    [0.08, 0.95],
    [0.16, 0.55],
    [0.3, 0.2],
    [0.5, 0.07],
    [0.75, 0.018],
    [1, 0],
  ]
  for (const [at, a] of stops) grad.addColorStop(at, withAlpha(ink, a))
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  glowCache = { ink, canvas: c }
  return c
}

function withAlpha(hex: string, a: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  const n = m ? parseInt(m[1], 16) : 0xffffff
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** How many of a set to draw for an amount (global × per type). */
function countFor(o: Orbiters, amount: number) {
  return Math.min(o.count, Math.round((o.count * amount) / MAX_AMOUNT))
}

export function drawFrame(canvas: HTMLCanvasElement, p: Params, t: number) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const { width: w, height: h } = canvas
  const s = w / REF_WIDTH
  const field = getField(Math.round(p.seed))
  const vInner = VIGNETTE_INNER * p.vignetteSize
  const vOuter = vInner + (VIGNETTE_OUTER - VIGNETTE_INNER) * p.vignetteSize * (p.vignetteSoft / 0.5)
  const f: Frame = {
    ctx,
    w,
    h,
    s,
    fx: (p.flareX / 100) * w,
    fy: (p.flareY / 100) * h,
    dir: p.direction === "cw" ? -1 : 1,
    t,
    cull: p.vignette >= 0.999 ? vOuter : Infinity,
    glow: getGlow(p.ink),
    R: getRaster(ctx, w, h),
    intro: makeIntro(p.intro, p.introTime),
  }

  const g = p.brightness
  // Fine light goes into the buffer (dust, ring grains, meteor tails and small heads) …
  const { dust, ringDots } = field
  const intro = f.intro
  // Dust: fades in during the intro, and twinkles (each grain at its own rate and phase).
  const tw = p.cTwinkleAmt
  const twRate = p.cTwinkle * TAU
  const dustLight = (i: number) => {
    let m = intro.on ? fadeIn(t, dustBirth(intro, dust.born[i])) : 1
    if (m > 0 && tw > 0) m *= 1 - tw * (0.5 + 0.5 * Math.sin(twRate * (0.6 + 0.8 * hash(i, 1)) * t + TAU * hash(i, 2)))
    return m
  }
  drawDust(f, dust, countFor(dust, p.amount * p.cAmount), p.cSpeed, p.cSpeedVar, p.cBright * g, p.cSize, p.cSizeVar, dustLight)
  // The flare's glow is fine dust too, crowded round it (sized with the flare, lit with its brightness).
  // In the intro it gathers while the flare lights up, inner grains first.
  const { haloDust } = field
  const haloLight = (i: number) => {
    let m = intro.on ? fadeIn(t, haloBirth(intro, haloDust.born[i], haloDust.r[i] / HALO_OUTER)) : 1
    if (m > 0 && tw > 0) m *= 1 - tw * (0.5 + 0.5 * Math.sin(twRate * (0.6 + 0.8 * hash(i, 12)) * t + TAU * hash(i, 13)))
    return m
  }
  drawDust(
    f,
    haloDust,
    countFor(haloDust, p.amount * p.cAmount),
    p.cSpeed,
    p.cSpeedVar,
    p.cBright * p.flareGlow * g,
    p.cSize,
    p.cSizeVar,
    haloLight,
    p.flareSize
  )
  // Ring grains appear as their ring is drawn round.
  // Rings shown by the ring amount, inner first (the intro draws them in this order).
  const order = ringOrder(field.rings, p.ringAmount)
  const ringIn = (i: number) => {
    const k = ringDots.tail[i]
    if (order[k] < 0) return 0
    const done = ringProgress(intro, order[k], t)
    if (done >= 1) return 1
    if (done <= 0 || !p.introRings) return done
    const rel = ((((f.dir * (ringDots.angle[i] - ringStart(k))) % TAU) + TAU) % TAU) / TAU
    return ringFeather(done, rel)
  }
  drawDust(f, ringDots, ringDots.count, p.aSpeed, 0, p.rings * p.ringOpacity * g * 0.9, 1.1, 1, ringIn)
  drawRayGrains(f, p, g)
  const meteorCount = countFor(field.meteors, p.amount * p.bAmount)
  drawTails(f, field.meteors, meteorCount, p, g)

  ctx.save()
  ctx.globalCompositeOperation = "source-over"
  ctx.globalAlpha = 1
  flush(ctx, f.R, p.ink, p.bg)
  // … then the few soft glows are added on top with canvas calls.
  ctx.globalCompositeOperation = "lighter"
  ctx.fillStyle = p.ink
  ctx.strokeStyle = p.ink
  drawRings(f, p, g, field.rings, order)
  drawHeads(f, field.meteors, meteorCount, p, g)
  drawBeads(f, field.beads, countFor(field.beads, p.amount * p.aAmount), p, g)
  drawFlare(f, p, g)

  // Vignette around the flare, in the background colour.
  if (p.vignette > 0) {
    ctx.globalCompositeOperation = "source-over"
    ctx.globalAlpha = 1
    const grad = ctx.createRadialGradient(f.fx, f.fy, vInner * s, f.fx, f.fy, Math.max(vInner + 1, vOuter) * s)
    for (let k = 0; k <= 8; k++) {
      const x = k / 8
      grad.addColorStop(x, withAlpha(p.bg, p.vignette * x * x * (3 - 2 * x)))
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

/** How far a speed variation of 1 spreads speeds: each grain runs at 1 ± SPEED_SPREAD × variation of its set's speed. */
const SPEED_SPREAD = 2.5

function angleAt(f: Frame, o: Orbiters, i: number, degPerSec: number, variation: number) {
  return o.angle[i] + f.dir * degPerSec * DEG * (1 + SPEED_SPREAD * variation * o.speed[i]) * f.t
}

function drawDust(
  f: Frame,
  o: Orbiters,
  n: number,
  speed: number,
  jitter: number,
  gain: number,
  sizeMul: number,
  sizeVar: number,
  light: ((i: number) => number) | null,
  /** Scales every radius (the flare's glow grows with the flare size). */
  rScale = 1
) {
  if (gain <= 0) return
  const { s, fx, fy, w, h, cull, R } = f
  for (let i = 0; i < n; i++) {
    const r = o.r[i] * rScale
    if (r > cull) continue
    const m = light ? light(i) : 1
    if (m <= 0) continue
    const a = angleAt(f, o, i, speed, jitter)
    const x = fx + r * s * Math.cos(a)
    const y = fy - r * s * Math.sin(a)
    if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue
    const side = vary(o.size[i], C_MEAN, sizeVar) * sizeMul * s
    const e = o.bright[i] * gain * 2 * m
    // Up to ~1 px: the dot's light on the nearest pixels; then a covered square; large dots are round.
    if (side <= 1.2) splatPoint(R, x, y, e * side * side)
    else if (side <= 2.5) splatBox(R, x, y, side, e)
    else splatDisc(R, x, y, side, e)
  }
}

/** Pieces a ring is cut into while its feathered front is drawn. */
const RING_SEGMENTS = 96

/** For each ring, its place among the rings shown (inner first), or −1 when the ring amount hides it. */
function ringOrder(rings: Ring[], amount: number) {
  const order = new Int16Array(rings.length).fill(-1)
  rings
    .map((ring, k) => ({ ring, k }))
    .filter(({ ring }) => ring.rank < amount / 2)
    .sort((a, b) => a.ring.r - b.ring.r)
    .forEach(({ k }, place) => (order[k] = place))
  return order
}

function drawRings(f: Frame, p: Params, g: number, rings: Ring[], order: Int16Array) {
  const { ctx, s, fx, fy } = f
  const gain = p.rings * p.ringOpacity * g
  if (gain <= 0) return
  const lw = 0.9 * s
  ctx.lineWidth = Math.max(1, lw)
  const thin = Math.min(1, lw)
  // The rings turn with the beads; during the intro each one is drawn round from its own start angle.
  const turned = f.dir * p.aSpeed * DEG * f.t
  rings.forEach(({ r, b }, k) => {
    if (order[k] < 0) return
    const done = ringProgress(f.intro, order[k], f.t)
    if (done <= 0) return
    const alpha = Math.min(1, b * 0.9 * gain * thin)
    // Without ring drawing, each ring fades in whole over the same time.
    if (done >= 1 || !p.introRings) {
      ctx.globalAlpha = alpha * done
      ctx.beginPath()
      ctx.arc(fx, fy, r * s, 0, TAU)
      ctx.stroke()
      return
    }
    // While it is drawn, the line seeps in: a long feathered front, no bright head.
    const a0 = ringStart(k) + turned
    for (let j = 0; j < RING_SEGMENTS; j++) {
      const m = ringFeather(done, (j + 0.5) / RING_SEGMENTS)
      if (m <= 0.002) continue
      const s0 = a0 + (f.dir * TAU * j) / RING_SEGMENTS
      const s1 = a0 + (f.dir * TAU * (j + 1)) / RING_SEGMENTS
      ctx.globalAlpha = alpha * m
      ctx.beginPath()
      // Canvas angles run clockwise (y down), so a screen angle a is −a on the canvas.
      ctx.arc(fx, fy, r * s, -s0, -s1, f.dir > 0)
      ctx.stroke()
    }
  })
}

/** Meteor tails: arcs behind each head along its own circle, sampled into the buffer, fading to the end. */
function drawTails(f: Frame, o: Orbiters, n: number, p: Params, g: number) {
  const gain = p.bBright * g
  if (gain <= 0) return
  const { s, fx, fy, w, h, cull, dir, R } = f
  const step = 0.8
  for (let i = 0; i < n; i++) {
    const r = o.r[i]
    if (r > cull) continue
    const a = angleAt(f, o, i, p.bSpeed, p.bSpeedVar)
    const rs = r * s
    let dx = Math.cos(a) * rs
    let dy = -Math.sin(a) * rs
    const reach = o.tail[i] * p.tail * s + 20 * s
    const hx = fx + dx
    const hy = fy + dy
    if (hx < -reach || hy < -reach || hx > w + reach || hy > h + reach) continue
    let b = o.bright[i] * gain
    let tailLen = o.tail[i] * p.tail * s
    if (f.intro.on) {
      const T = grainBirth(f.intro, o.born[i])
      const m = fadeIn(f.t, T)
      if (m <= 0) continue
      b *= m
      // A meteor streaks in: its tail grows to full length after it appears (may outlast the intro).
      tailLen *= tailGrowth(f.t, T)
    }
    const size = vary(o.size[i], B_MEAN, p.bSizeVar)
    // Head core, flickering (the soft glow of bright heads is drawn later).
    const fl = headFlicker(p, i, f.t)
    const core = size * 0.9 * s * fl.size
    const hb = b * fl.light
    if (hb > 0) {
      if (core <= 1.2) splatPoint(R, hx, hy, hb * core * core)
      else splatBox(R, hx, hy, core, hb)
    }
    if (tailLen < 1) continue
    // A line thinner than a pixel keeps its share of light, so every canvas size shows the same picture.
    const width = size * 0.55 * s
    const samples = Math.ceil(tailLen / step)
    // Walk back along the circle by rotating the radius vector a little each sample.
    const da = -dir * (step / rs)
    const c = Math.cos(da)
    const sn = Math.sin(da)
    const e0 = b * 1.15 * Math.min(1, width) * step
    for (let k = 1; k <= samples; k++) {
      // Screen y is flipped, so rotate (dx, −dy) and flip back.
      const nx = dx * c + dy * sn
      const ny = -dx * sn + dy * c
      dx = nx
      dy = ny
      const x = fx + dx
      const y = fy + dy
      if (x < -1 || y < -1 || x > w + 1 || y > h + 1) continue
      const fade = (1 - k / samples) ** 1.6
      splatPoint(R, x, y, e0 * fade)
    }
  }
}

/** Soft glow around the brighter meteor heads. */
function drawHeads(f: Frame, o: Orbiters, n: number, p: Params, g: number) {
  const gain = p.bBright * g
  if (gain <= 0) return
  const { ctx, s, fx, fy, w, h, cull, glow } = f
  for (let i = 0; i < n; i++) {
    const r = o.r[i]
    if (r > cull || o.bright[i] < 0.55) continue
    const m = f.intro.on ? fadeIn(f.t, grainBirth(f.intro, o.born[i])) : 1
    if (m <= 0) continue
    const fl = headFlicker(p, i, f.t)
    if (fl.light <= 0) continue
    const a = angleAt(f, o, i, p.bSpeed, p.bSpeedVar)
    const x = fx + r * s * Math.cos(a)
    const y = fy - r * s * Math.sin(a)
    const d = vary(o.size[i], B_MEAN, p.bSizeVar) * 4.2 * s * fl.size
    if (x < -d || y < -d || x > w + d || y > h + d) continue
    ctx.globalAlpha = Math.min(1, o.bright[i] * gain * 0.8 * m * fl.light)
    ctx.drawImage(glow, x - d / 2, y - d / 2, d, d)
  }
}

/**
 * Meteor head twinkle: a slight swell and shrink, and now and then a short blink out. Two sines at
 * unrelated rates rarely peak together, which gives the occasional blink. At rate 0 it holds still.
 */
function headFlicker(p: Params, i: number, t: number) {
  const rate = p.bTwinkle * TAU
  if (rate <= 0) return { size: 1, light: 1 }
  const ph = TAU * hash(i, 5)
  const f1 = 0.6 + 0.8 * hash(i, 6)
  const size = 1 + 0.15 * Math.sin(rate * f1 * t + ph)
  const q = Math.sin(rate * 0.37 * f1 * t + ph * 1.7) * Math.sin(rate * 0.23 * (0.7 + 0.6 * hash(i, 7)) * t + ph * 2.3)
  const x = Math.min(1, Math.max(0, (q - 0.72) / 0.16))
  return { size, light: 1 - x * x * (3 - 2 * x) }
}

/** The cross through the flare, drawn like the rings: grains along a faint line, denser near the flare. */
function drawRayGrains(f: Frame, p: Params, g: number) {
  const gain = p.rays * p.flareGlow * g * flareIn(f.intro, f.t).light
  if (gain <= 0) return
  const { s, fx, fy, R } = f
  const len = 330 * p.flareSize
  const step = 2.4
  const n = Math.floor(len / step)
  for (let k = 0; k < 4; k++) {
    const ax = Math.cos((k * Math.PI) / 2)
    const ay = Math.sin((k * Math.PI) / 2)
    for (let j = 4; j < n; j++) {
      const id = k * 1000 + j
      if (hash(id, 8) < 0.3) continue
      const dist = j * step + (hash(id, 9) - 0.5) * 1.2
      const side = (hash(id, 10) - 0.5) * 0.9
      const x = fx + (ax * dist - ay * side) * s
      const y = fy + (ay * dist + ax * side) * s
      const e = gain * (0.18 + 0.7 * Math.exp(-dist / (110 * p.flareSize))) * (0.4 + 0.6 * hash(id, 11))
      splatPoint(R, x, y, e * Math.min(1, s * s) * 1.4)
    }
  }
}

function drawBeads(f: Frame, o: Orbiters, n: number, p: Params, g: number) {
  const gain = p.aBright * g
  if (gain <= 0) return
  const { ctx, s, fx, fy, w, h, glow } = f
  for (let i = 0; i < n; i++) {
    const r = o.r[i]
    const m = f.intro.on ? fadeIn(f.t, beadBirth(f.intro, o.born[i])) : 1
    if (m <= 0) continue
    const a = angleAt(f, o, i, p.aSpeed, p.aSpeedVar)
    const x = fx + r * s * Math.cos(a)
    const y = fy - r * s * Math.sin(a)
    // Twinkle: each bead swells and shrinks a little at its own rate.
    const pulse = Math.sin(TAU * p.aTwinkle * (0.6 + 0.8 * hash(i, 3)) * f.t + TAU * hash(i, 4))
    const size = vary(o.size[i], A_MEAN, p.aSizeVar) * s * (1 + 0.22 * pulse)
    const d = size * (2.5 + 5 * p.aGlow)
    if (x < -d || y < -d || x > w + d || y > h + d) continue
    const b = o.bright[i] * gain * m * (1 + 0.15 * pulse)
    // Wide glow, then a crisp core.
    ctx.globalAlpha = Math.min(1, b * 0.9)
    ctx.drawImage(glow, x - d / 2, y - d / 2, d, d)
    const core = size * 1.6
    ctx.globalAlpha = Math.min(1, b)
    ctx.drawImage(glow, x - core / 2, y - core / 2, core, core)
  }
}

function drawFlare(f: Frame, p: Params, g: number) {
  const { ctx, s, fx, fy } = f
  const ignite = flareIn(f.intro, f.t)
  const gain = p.flareGlow * g * ignite.light
  if (gain <= 0) return
  const scale = p.flareSize * ignite.size * s
  // The glow round the core is drawn by the halo dust (C grains), not here.
  // Core: pure white in the middle with almost no edge: an exponential glow with a long tail, so the
  // white melts into the dust round it.
  const blur = CORE_BLUR * scale
  const reach = blur * 6
  const cg = ctx.createRadialGradient(fx, fy, 0, fx, fy, reach)
  const a = Math.min(1, gain)
  for (let k = 0; k <= 24; k++) {
    const x = k / 24
    const v = Math.min(1, CORE_PEAK * Math.exp(-(x * reach) / blur) * (1 - x * x))
    cg.addColorStop(x, `rgba(255,255,255,${a * v})`)
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(fx, fy, reach, 0, TAU)
  ctx.fill()
  ctx.fillStyle = p.ink

  // The cross's faint line under its grains (grains are in the light buffer), like the rings.
  if (p.rays > 0) {
    const len = 330 * p.flareSize * s
    const lw = 0.9 * s
    ctx.lineWidth = Math.max(1, lw)
    const thin = Math.min(1, lw)
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2
      const ex = fx + Math.cos(ang) * len
      const ey = fy + Math.sin(ang) * len
      const lg = ctx.createLinearGradient(fx, fy, ex, ey)
      lg.addColorStop(0, withAlpha(p.ink, Math.min(1, 0.16 * p.rays * gain * thin)))
      lg.addColorStop(0.35, withAlpha(p.ink, Math.min(1, 0.07 * p.rays * gain * thin)))
      lg.addColorStop(1, withAlpha(p.ink, 0))
      ctx.strokeStyle = lg
      ctx.beginPath()
      ctx.moveTo(fx, fy)
      ctx.lineTo(ex, ey)
      ctx.stroke()
    }
    ctx.strokeStyle = p.ink
  }
}
