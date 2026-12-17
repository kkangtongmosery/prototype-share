// Helpers for the element the engine reads and draws: a <video> or a still <img>.
import { OUTPUT_SECONDS } from "./data"
import type { EmitterSource, SourceElement } from "./types"

/** True when the element has a picture to read. */
export function isReady(el: SourceElement) {
  return el instanceof HTMLVideoElement ? el.readyState >= 2 : el.complete && el.naturalWidth > 0
}

/** Identifies the picture currently shown: a video's time, or a constant for a still image. */
export const frameKey = (el: SourceElement) => (el instanceof HTMLVideoElement ? el.currentTime : -2)

/** 출력 길이 for a newly picked source: the video's own length (to the field's step), or the image default. */
export function defaultSeconds(source: EmitterSource) {
  if (source.duration === null) return OUTPUT_SECONDS.image
  const { min, max, step } = OUTPUT_SECONDS
  return Math.min(max, Math.max(min, Math.round(source.duration / step) * step))
}
