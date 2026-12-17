// Shared types for luma-emitter.
import type { ControlValues } from "@/components/playground/controls"
import type { CONTROLS } from "./data"

export type Params = ControlValues<typeof CONTROLS>

export type FrameSize = { width: number; height: number }

/**
 * Where the emitter's picture comes from: the bundled vine video, or a video or still image
 * the user picked (kept in memory as an object URL).
 */
export type EmitterSource = {
  kind: "video" | "image"
  /** File name of an upload; null for the bundled vine. */
  name: string | null
  /** Shown in the preview. */
  preview: string
  /** Read at full resolution by PNG/MP4 export. */
  full: string
  /** Native size of `full`. */
  width: number
  height: number
  /** A video's own length (s); null for a still image. */
  duration: number | null
}

/** Anything the engine can read and draw. */
export type SourceElement = HTMLVideoElement | HTMLImageElement
