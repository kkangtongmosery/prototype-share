"use client"

import { useEffect, useRef, type RefObject } from "react"

import { useFitSize, type ToolClock } from "@/components/playground/tool"
import { PREVIEW_MAX_PIXELS, START_TIME } from "./data"
import type { Engine } from "./engine"
import { isReady } from "./source-element"
import type { EmitterSource, Params, SourceElement } from "./types"

type Props = {
  engine: Engine
  source: EmitterSource
  /** 출력 길이: the timeline's length (s) for any source. Past a video's end its last frame holds. */
  seconds: number
  params: Params
  clock: ToolClock
  /** The element currently shown (video or image), for the PNG export. */
  elementRef: RefObject<SourceElement | null>
  /** Holds everything still (while an MP4 is being written). */
  frozen: boolean
}

/** Last time a video can show (just before its end, so the last frame stays decoded). */
const videoEnd = (video: HTMLVideoElement) => Math.max(0, video.duration - 0.001)

/** Drift between the timeline and the playing video that triggers a resync (s). */
const MAX_DRIFT = 0.25

/**
 * Preview: shows the source (a video played in step with the timeline, or a still image),
 * feeds it to the engine and draws. Seeking or looping restarts the particles from a settled
 * state at that time.
 */
export function EmitterCanvas({ engine, source, seconds, params, clock, elementRef, frozen }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const fit = useFitSize(wrapRef, source.width / source.height)
  const live = useRef({ params, frozen, seconds })
  const dirty = useRef(true)
  const isImage = source.kind === "image"

  useEffect(() => {
    live.current = { params, frozen, seconds }
    dirty.current = true
  }, [params, frozen, seconds])

  useEffect(() => {
    let el: SourceElement
    let cleanup = () => {}
    let settle = true
    if (isImage) {
      const img = new Image()
      img.onload = () => (settle = true)
      img.src = source.preview
      el = img
    } else {
      const video = videoRef.current
      if (!video) return
      // Stays attached: a new source (upload) loads into the same element.
      const onMeta = () => {
        video.currentTime = Math.min(clock.t, videoEnd(video))
        settle = true
      }
      video.addEventListener("loadedmetadata", onMeta)
      if (video.readyState >= 1) onMeta()
      cleanup = () => {
        video.removeEventListener("loadedmetadata", onMeta)
        video.pause()
      }
      el = video
    }
    elementRef.current = el
    const video = el instanceof HTMLVideoElement ? el : null

    let raf = 0
    let last = performance.now()
    let lastT = clock.t
    let paramsSeen = live.current.params

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1)
      last = now
      const { params: p, frozen: hold, seconds: length } = live.current
      const canvas = canvasRef.current
      if (!canvas || canvas.width < 2) return
      if (video && video.readyState < 1) return
      if (hold) {
        if (video && !video.paused) video.pause()
        return
      }
      clock.setDuration(length)

      const t = clock.advance(dt)
      const playing = clock.playing
      const seeked = clock.consumeSeek()
      const wrapped = playing && t + 0.5 < lastT
      lastT = t
      // Past the video's end (출력 길이 longer than the video) its last frame holds.
      const end = video ? videoEnd(video) : Infinity
      const vt = Math.min(t, end)
      const past = t >= end
      if (seeked || wrapped) {
        if (video) video.currentTime = vt
        settle = true
      }
      if (video) {
        const run = playing && !past
        if (run && video.paused && !video.seeking) video.play().catch(() => clock.setPlaying(false))
        if (!run && !video.paused) {
          video.pause()
          video.currentTime = vt
        }
        if (run && !video.seeking && Math.abs(video.currentTime - t) > MAX_DRIFT) video.currentTime = t
        if (video.seeking) return
      }
      // Paused: settings changes re-run the warm-up, so the still frame shows them.
      if (!playing && p !== paramsSeen) settle = true
      paramsSeen = p

      if (!isReady(el)) return
      engine.sample(el, p)
      if (settle) {
        engine.warmUp(p)
        settle = false
        dirty.current = true
      } else if (playing) engine.step(dt, p)

      if (playing || dirty.current) {
        dirty.current = false
        engine.render(canvas, p, el)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      cleanup()
      if (elementRef.current === el) elementRef.current = null
    }
  }, [clock, engine, isImage, source.preview, elementRef])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !fit) return
    // Capped: the particle splat runs on the CPU. Sizes are resolution-independent, so the full-size export looks the same.
    const scale = Math.min(Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(PREVIEW_MAX_PIXELS / (fit.w * fit.h)))
    canvas.width = Math.round(fit.w * scale)
    canvas.height = Math.round(fit.h * scale)
    dirty.current = true
  }, [fit])

  return (
    <div ref={wrapRef} className="flex size-full min-h-0 min-w-0 items-center justify-center">
      <canvas ref={canvasRef} role="img" aria-label="Luma Emitter" style={fit ? { width: fit.w, height: fit.h } : undefined} className="block shrink-0" />
      {!isImage && (
        <video
          ref={videoRef}
          src={source.name === null ? `${source.preview}#t=${START_TIME}` : source.preview}
          muted
          playsInline
          preload="auto"
          aria-hidden
          className="pointer-events-none absolute size-px opacity-0"
        />
      )}
    </div>
  )
}
