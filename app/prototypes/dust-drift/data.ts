// Control schema and export settings for dust-drift.
import { defineControls } from "@/components/playground/controls"

export const SLUG = "dust-drift"
export const SIZE = { width: 2160, height: 3840 }
export const FPS = 30
export const START_TIME = 0
/** The last this-many seconds of the loop dissolve into its first frame (at most a third of the loop). */
export const SEAM_SECONDS = 8

export const CONTROLS = defineControls({
  angle: { type: "number", label: "방향 (°)", min: -180, max: 180, step: 1, default: 24, group: "흐름" },
  speed: { type: "number", label: "속도", min: 0, max: 150, step: 0.5, default: 6, group: "흐름" },
  shear: { type: "number", label: "결마다 속도 차", min: 0, max: 0.9, step: 0.01, default: 0.45, group: "흐름" },
  sway: { type: "number", label: "일렁임", min: 0, max: 40, step: 1, default: 14, group: "흐름" },

  density: { type: "number", label: "밀도", min: 0.2, max: 1.6, step: 0.01, default: 1, group: "점", randomize: false },
  dotSize: { type: "number", label: "점 크기", min: 0.3, max: 4, step: 0.01, default: 1, group: "점" },
  sizeVariation: { type: "number", label: "크기 바리에이션", min: 0, max: 1, step: 0.01, default: 0.5, group: "점" },
  turbulence: { type: "number", label: "줄기 난류 크기", min: 0.03, max: 30, step: 0.01, default: 1, group: "점" },
  ribbons: { type: "number", label: "줄기 밝기", min: 0, max: 2, step: 0.01, default: 1, group: "점" },
  haze: { type: "number", label: "안개 밝기", min: 0, max: 2, step: 0.01, default: 1, group: "점" },
  grain: { type: "number", label: "바탕 입자", min: 0, max: 2, step: 0.01, default: 1, group: "점" },
  twinkle: { type: "number", label: "반짝임", min: 0, max: 1, step: 0.01, default: 0.35, group: "점" },
  exposure: { type: "number", label: "노출", min: 0.2, max: 3, step: 0.01, default: 1, group: "점", randomize: false },
  seed: { type: "number", label: "시드", min: 1, max: 999, step: 1, default: 7, group: "점" },

  // Same turbulence controls as Luma Emitter: strength in px/s, noise size in px, evolution rate.
  curl: { type: "number", label: "난류 강도", min: 0, max: 100, step: 0.01, default: 0, group: "난류" },
  curlScale: { type: "number", label: "난류 크기", min: 30, max: 1000, step: 1, default: 220, group: "난류" },
  curlSpeed: { type: "number", label: "난류 속도", min: 0, max: 3, step: 0.01, default: 0.35, group: "난류" },

  loop: { type: "number", label: "길이 (초)", min: 10, max: 120, step: 1, default: 40, group: "시간", randomize: false },

  ink: { type: "color", label: "점", default: "#f4f4f2", group: "색", randomize: false },
  bg: { type: "color", label: "배경", default: "#000000", group: "색", randomize: false },
})
