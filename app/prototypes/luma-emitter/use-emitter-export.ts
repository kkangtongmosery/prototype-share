"use client"

import { useState, type RefObject } from "react"
import { toast } from "sonner"

import { downloadBlob, saveCanvasPng } from "@/lib/download"
import { recordMp4 } from "@/lib/mp4"
import { FPS, SEED, SLUG } from "./data"
import { Engine } from "./engine"
import { outputSize } from "./frame"
import type { EmitterSource, FrameSize, Params, SourceElement } from "./types"

const showError = (e: unknown) => toast.error(e instanceof Error ? e.message : String(e))

function makeCanvas(size: FrameSize) {
  const canvas = document.createElement("canvas")
  canvas.width = size.width
  canvas.height = size.height
  return canvas
}

function once(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const ok = () => {
      video.removeEventListener("error", fail)
      resolve()
    }
    const fail = () => {
      video.removeEventListener(event, ok)
      reject(new Error("영상을 불러오지 못했습니다."))
    }
    video.addEventListener(event, ok, { once: true })
    video.addEventListener("error", fail, { once: true })
  })
}

async function loadVideo(src: string) {
  const video = document.createElement("video")
  video.muted = true
  video.preload = "auto"
  const ready = once(video, "loadeddata")
  video.src = src
  await ready
  return video
}

async function loadImage(src: string) {
  const img = new Image()
  img.src = src
  try {
    await img.decode()
  } catch {
    throw new Error("이미지를 불러오지 못했습니다.")
  }
  return img
}

const loadSource = (source: EmitterSource) => (source.kind === "image" ? loadImage(source.full) : loadVideo(source.full))

function release(el: SourceElement | null) {
  if (el instanceof HTMLVideoElement) {
    el.removeAttribute("src")
    el.load()
  }
}

async function seek(video: HTMLVideoElement, t: number) {
  const done = once(video, "seeked")
  video.currentTime = t
  await done
}

/**
 * Both at the source's own resolution (the 4K original for the bundled vine; scaled down only
 * beyond 4K), read from its full-size file. PNG: the preview's particles. MP4: 출력 길이
 * seconds of the source (a video past its end holds its last frame), simulated from the start frame by frame in a separate
 * engine, so the file doesn't depend on playback speed.
 * Same shape as useMotionExport, so it works with MotionExportButtons.
 */
export function useEmitterExport(
  engine: Engine,
  source: EmitterSource,
  seconds: number,
  elementRef: RefObject<SourceElement | null>,
  params: Params
) {
  const [progress, setProgress] = useState<number | null>(null)
  const size = outputSize(source.width, source.height)

  async function savePng() {
    // The particles are the preview's; the picture comes from the full-size file at the same time.
    const p = params
    const shown = elementRef.current
    const at = shown instanceof HTMLVideoElement ? shown.currentTime : 0
    let el: SourceElement | null = null
    try {
      el = await loadSource(source)
      if (el instanceof HTMLVideoElement) await seek(el, Math.min(el.duration - 0.001, at))
      const canvas = makeCanvas(size)
      engine.render(canvas, p, el)
      await saveCanvasPng(canvas, SLUG)
    } catch (e) {
      showError(e)
    } finally {
      release(el)
    }
  }

  async function saveMp4() {
    setProgress(0)
    const p = params
    let el: SourceElement | null = null
    try {
      el = await loadSource(source)
      const media = el
      // Emitter at the output size: every pixel of the source (unless it was scaled down beyond 4K).
      const sim = new Engine(SEED, size, engine.ref)
      const canvas = makeCanvas(size)
      const step = 1 / FPS
      const video = media instanceof HTMLVideoElement ? media : null
      if (!video) {
        // A still image has no build-up: start with particles already in flight.
        sim.sample(media, p)
        sim.warmUp(p)
      }
      const blob = await recordMp4({
        canvas,
        seconds,
        fps: FPS,
        draw: async (t) => {
          if (video) {
            // Aim a little past the frame's start so the decoder doesn't land on the previous one.
            // Past the end it stays on the last frame (no seek: the same time would never fire "seeked").
            const at = Math.min(video.duration - 0.001, t + step * 0.25)
            if (Math.abs(video.currentTime - at) > 1e-4) await seek(video, at)
            await sim.sampleFrame(video, p)
          } else sim.sample(media, p)
          if (t > 0 || video) sim.step(step, p)
          sim.render(canvas, p, media)
        },
        onProgress: setProgress,
      })
      downloadBlob(blob, `${SLUG}-${Date.now()}.mp4`)
    } catch (e) {
      showError(e)
    } finally {
      release(el)
      setProgress(null)
    }
  }

  return { progress, savePng, saveMp4 }
}
