// Control schema, bundled source and simulation constants for luma-emitter.
import { defineControls } from "@/components/playground/controls"

import type { EmitterSource } from "./types"

export const SLUG = "luma-emitter"
/**
 * The bundled vine: a light 1080×1920 copy plays in the preview, the 4K original (2160×3840)
 * is read by export. An uploaded video or image is used for both.
 */
export const DEFAULT_SOURCE: EmitterSource = {
  kind: "video",
  name: null,
  preview: "/prototypes/luma-emitter/vine.mp4",
  full: "/prototypes/luma-emitter/vine-4k.mp4",
  width: 2160,
  height: 3840,
  duration: 34.933333,
}
/** Preview canvas pixel cap (1080×1920's worth): the particle splat runs on the CPU. */
export const PREVIEW_MAX_PIXELS = 1080 * 1920
export const FPS = 30
/**
 * 출력 길이: the timeline and MP4 length (s) for any source. Defaults to a video's own length,
 * or `image` seconds for a still image. Past a video's end its last frame holds.
 */
export const OUTPUT_SECONDS = { image: 10, min: 1, max: 300, step: 0.1 }
/** Opens when the vine has grown, so the first look (and the thumbnail) is full. */
export const START_TIME = 14
/** Fixed seed: an MP4 export always comes out the same for the same settings. */
export const SEED = 7

export const CONTROLS = defineControls({
  amount: { type: "number", label: "입자 양 (/초)", min: 0, max: 40000, step: 100, default: 9000, group: "방출" },
  threshold: { type: "number", label: "밝기 기준", min: 0, max: 0.95, step: 0.01, default: 0.2, group: "방출" },
  source: { type: "number", label: "원본 영상", min: 0, max: 1, step: 0.01, default: 1, group: "방출", randomize: false },

  size: { type: "number", label: "크기", min: 0.2, max: 6, step: 0.05, default: 1.2, group: "입자" },
  sizeVariation: { type: "number", label: "크기 바리에이션", min: 0, max: 1, step: 0.01, default: 0.5, group: "입자" },
  life: { type: "number", label: "수명 (초)", min: 0.2, max: 10, step: 0.1, default: 3, group: "입자" },
  brightness: { type: "number", label: "밝기", min: 0.1, max: 4, step: 0.01, default: 1.4, group: "입자" },

  speed: { type: "number", label: "이동 속도", min: 0, max: 400, step: 0.01, default: 40, group: "방향" },
  mode: {
    type: "select",
    label: "방향성",
    options: [
      { value: "uniform", label: "Uniform" },
      { value: "directional", label: "Directional" },
    ],
    default: "directional",
    group: "방향",
  },
  angle: { type: "number", label: "방향 (°)", min: -180, max: 180, step: 1, default: 90, group: "방향" },
  spread: { type: "number", label: "방향 퍼짐각 (°)", min: 0, max: 360, step: 1, default: 50, group: "방향" },

  turbulence: { type: "number", label: "난류 강도", min: 0, max: 100, step: 0.01, default: 0, group: "난류" },
  turbScale: { type: "number", label: "난류 크기", min: 30, max: 1000, step: 1, default: 220, group: "난류" },
  evolution: { type: "number", label: "난류 속도", min: 0, max: 3, step: 0.01, default: 0.35, group: "난류" },

  color: { type: "color", label: "입자", default: "#ffffff", group: "색", randomize: false },
  bg: { type: "color", label: "배경", default: "#000000", group: "색", randomize: false },
})
