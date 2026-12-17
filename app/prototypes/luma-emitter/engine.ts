// The simulation for one output: samples the video or image, emits, moves, draws. Used by the preview
// and (in its own instance) by the MP4 export, so both behave the same.
import { createField, createNoise, updateField } from "./field"
import { buildWeights, createLumaMap, readLumaPlane, readLuminance, type LumaMap } from "./luma"
import { makeRandom } from "./noise"
import { advance, createParticles, emit } from "./particles"
import { renderFrame } from "./renderer"
import { frameKey, isReady } from "./source-element"
import type { FrameSize, Params, SourceElement } from "./types"

/** Longest stretch simulated in one go when jumping to a time (seek, paused edits). */
const WARM_SECONDS = 3
const WARM_STEP = 1 / 20

export class Engine {
  readonly particles = createParticles()
  private readonly luma: LumaMap
  private readonly field = createField()
  private noise = createNoise(1)
  private rand = makeRandom(1)
  private fieldTime = 0
  private carry = 0
  private sampler: CanvasRenderingContext2D | null = null
  private sampledAt = -1
  private sampledThreshold = -1

  /**
   * `emitter`: the size the video is read at for emission (the video's own size keeps every pixel).
   * `ref`: the reference frame the simulation runs in (see frame.ts).
   */
  constructor(
    private readonly seed: number,
    emitter: FrameSize,
    readonly ref: FrameSize
  ) {
    this.luma = createLumaMap(emitter.width, emitter.height)
    this.reset()
  }

  /** Empties the pool and restarts every random stream, so a run from here is repeatable. */
  reset() {
    this.particles.n = 0
    this.particles.recycle = 0
    this.noise = createNoise(this.seed)
    this.rand = makeRandom(this.seed + 1)
    this.fieldTime = 0
    this.carry = 0
  }

  /** Reads the current frame (or the image) into the emitter; skipped when picture and threshold are unchanged. */
  sample(video: SourceElement, p: Params) {
    if (!isReady(video)) return
    const at = frameKey(video)
    if (at !== this.sampledAt) {
      const { w, h } = this.luma
      if (!this.sampler) {
        const c = document.createElement("canvas")
        c.width = w
        c.height = h
        this.sampler = c.getContext("2d", { willReadFrequently: true })
      }
      if (!this.sampler) return
      // Same size as the source → a 1:1 copy, no resampling.
      this.sampler.drawImage(video, 0, 0, w, h)
      readLuminance(this.luma, this.sampler.getImageData(0, 0, w, h).data)
      this.sampledAt = at
      this.sampledThreshold = -1
    }
    if (p.threshold !== this.sampledThreshold) {
      buildWeights(this.luma, p.threshold)
      this.sampledThreshold = p.threshold
    }
  }

  /**
   * Same as `sample`, but reads the decoded frame's luma plane directly (VideoFrame.copyTo):
   * about twice as fast at 4K. Falls back to `sample` when the browser or frame format can't.
   */
  async sampleFrame(video: HTMLVideoElement, p: Params) {
    if (video.readyState < 2) return
    const at = video.currentTime
    if (at !== this.sampledAt && (await this.copyLumaPlane(video))) {
      this.sampledAt = at
      this.sampledThreshold = -1
    }
    this.sample(video, p)
  }

  private plane: Uint8Array<ArrayBuffer> | null = null

  private async copyLumaPlane(video: HTMLVideoElement) {
    if (typeof VideoFrame === "undefined") return false
    let frame: VideoFrame | null = null
    try {
      frame = new VideoFrame(video)
      const { w, h } = this.luma
      const rect = frame.visibleRect
      const planar = frame.format === "I420" || frame.format === "NV12" || frame.format === "I420A"
      if (!planar || !rect || rect.x !== 0 || rect.y !== 0 || rect.width !== w || rect.height !== h) return false
      const size = frame.allocationSize()
      if (!this.plane || this.plane.length < size) this.plane = new Uint8Array(size)
      const layout = await frame.copyTo(this.plane)
      readLumaPlane(this.luma, this.plane, layout[0].offset, layout[0].stride)
      return true
    } catch {
      return false
    } finally {
      frame?.close()
    }
  }

  /** Advances the simulation by dt seconds with the current emitter. */
  step(dt: number, p: Params) {
    if (dt <= 0) return
    this.fieldTime += dt * p.evolution
    if (p.turbulence > 0) updateField(this.field, this.noise, p.turbScale, this.fieldTime, this.ref)
    advance(this.particles, this.field, dt, p)
    const want = p.amount * this.luma.strength * dt + this.carry
    const count = Math.floor(want)
    this.carry = want - count
    emit(this.particles, this.luma, this.ref, count, p, this.rand)
  }

  /** Starts over and runs the current frame's emitter for a while, so a still frame looks settled. */
  warmUp(p: Params) {
    this.reset()
    const seconds = Math.min(WARM_SECONDS, p.life * 1.3)
    for (let t = 0; t < seconds; t += WARM_STEP) this.step(WARM_STEP, p)
  }

  render(canvas: HTMLCanvasElement, p: Params, video: SourceElement | null) {
    renderFrame(canvas, this.particles, p, video, this.ref)
  }
}
