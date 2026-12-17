// Control schema and export settings for orbit-flare.
import { defineControls } from "@/components/playground/controls"

export const SLUG = "orbit-flare"
export const SIZE = { width: 2160, height: 3840 }
export const FPS = 30
// The intro (on by default) is over by ~19 s at a 15 s fill time; the preview and thumbnails start after it.
export const START_TIME = 20

export const CONTROLS = defineControls({
  direction: {
    type: "select",
    label: "방향",
    options: [
      { value: "ccw", label: "반시계" },
      { value: "cw", label: "시계" },
    ],
    default: "ccw",
    group: "전체",
    randomize: false,
  },
  brightness: { type: "number", label: "전체 밝기", min: 0, max: 3, step: 0.01, default: 1, group: "전체" },
  amount: { type: "number", label: "전체 양", min: 0, max: 2, step: 0.01, default: 1, group: "전체", randomize: false },
  seed: { type: "number", label: "시드", min: 1, max: 999, step: 1, default: 7, group: "전체" },
  loop: { type: "number", label: "길이 (초)", min: 5, max: 120, step: 1, default: 60, group: "전체", randomize: false },

  flareX: { type: "number", label: "위치 X (%)", min: 0, max: 100, step: 0.1, default: 49.9, group: "섬광" },
  flareY: { type: "number", label: "위치 Y (%)", min: 0, max: 100, step: 0.1, default: 27.9, group: "섬광" },
  flareSize: { type: "number", label: "크기", min: 0.2, max: 3, step: 0.01, default: 1.17, group: "섬광" },
  flareGlow: { type: "number", label: "밝기", min: 0, max: 2, step: 0.01, default: 1, group: "섬광" },
  rays: { type: "number", label: "십자 광선", min: 0, max: 2, step: 0.01, default: 1.5, group: "섬광" },

  // Speeds in degrees per second around the flare. C at 6°/s takes 60 s per turn.
  // Speed variation: each particle's speed is ± this share off the type's speed.
  // Size variation: 0 makes every particle the type's average size, 1 is the reference's spread, more exaggerates it.
  aSpeed: { type: "number", label: "속도 (°/초)", min: 0, max: 30, step: 0.05, default: 4.5, group: "A 큰 빛" },
  aSpeedVar: { type: "number", label: "속도 편차", min: 0, max: 0.5, step: 0.01, default: 0.25, group: "A 큰 빛" },
  aSizeVar: { type: "number", label: "크기 편차", min: 0, max: 3, step: 0.01, default: 1, group: "A 큰 빛" },
  aTwinkle: { type: "number", label: "반짝임 속도", min: 0, max: 4, step: 0.01, default: 0.6, group: "A 큰 빛" },
  aBright: { type: "number", label: "밝기", min: 0, max: 3, step: 0.01, default: 1, group: "A 큰 빛" },
  aAmount: { type: "number", label: "양", min: 0, max: 2, step: 0.01, default: 0.75, group: "A 큰 빛", randomize: false },
  aGlow: { type: "number", label: "빛 번짐", min: 0, max: 3, step: 0.01, default: 1, group: "A 큰 빛" },

  bSpeed: { type: "number", label: "속도 (°/초)", min: 0, max: 30, step: 0.05, default: 3.6, group: "B 별똥별" },
  bSpeedVar: { type: "number", label: "속도 편차", min: 0, max: 0.5, step: 0.01, default: 0.35, group: "B 별똥별" },
  bSizeVar: { type: "number", label: "머리 크기 편차", min: 0, max: 3, step: 0.01, default: 1, group: "B 별똥별" },
  bTwinkle: { type: "number", label: "반짝임 속도", min: 0, max: 4, step: 0.01, default: 0.89, group: "B 별똥별" },
  bBright: { type: "number", label: "밝기", min: 0, max: 3, step: 0.01, default: 1, group: "B 별똥별" },
  bAmount: { type: "number", label: "양", min: 0, max: 2, step: 0.01, default: 0.35, group: "B 별똥별", randomize: false },
  tail: { type: "number", label: "꼬리 길이", min: 0, max: 4, step: 0.01, default: 1, group: "B 별똥별" },

  cSpeed: { type: "number", label: "속도 (°/초)", min: 0, max: 30, step: 0.05, default: 2.2, group: "C 입자" },
  cSpeedVar: { type: "number", label: "속도 편차", min: 0, max: 0.5, step: 0.01, default: 0.46, group: "C 입자" },
  cSizeVar: { type: "number", label: "크기 편차", min: 0, max: 3, step: 0.01, default: 1, group: "C 입자" },
  cTwinkle: { type: "number", label: "반짝임 속도", min: 0, max: 4, step: 0.01, default: 0.73, group: "C 입자" },
  cTwinkleAmt: { type: "number", label: "반짝임 강도", min: 0, max: 1, step: 0.01, default: 1, group: "C 입자" },
  cBright: { type: "number", label: "밝기", min: 0, max: 3, step: 0.01, default: 1, group: "C 입자" },
  cAmount: { type: "number", label: "양", min: 0, max: 2, step: 0.01, default: 1.2, group: "C 입자", randomize: false },
  cSize: { type: "number", label: "크기", min: 0.3, max: 3, step: 0.01, default: 0.7, group: "C 입자" },

  rings: { type: "number", label: "원 밝기", min: 0, max: 3, step: 0.01, default: 1, group: "원" },
  ringAmount: { type: "number", label: "원 양", min: 0, max: 2, step: 0.01, default: 1, group: "원", randomize: false },
  ringOpacity: { type: "number", label: "원 불투명도", min: 0, max: 1, step: 0.01, default: 1, group: "원" },

  vignette: { type: "number", label: "강도", min: 0, max: 1, step: 0.01, default: 1, group: "비네팅" },
  vignetteSize: { type: "number", label: "크기", min: 0.3, max: 2.5, step: 0.01, default: 1, group: "비네팅" },
  vignetteSoft: { type: "number", label: "부드러움", min: 0.05, max: 1, step: 0.01, default: 0.5, group: "비네팅" },

  intro: { type: "boolean", label: "도입부 연출", default: true, group: "도입부", randomize: false },
  introRings: { type: "boolean", label: "원 그리기", default: true, group: "도입부", randomize: false },
  introTime: { type: "number", label: "채워지는 시간 (초)", min: 1, max: 30, step: 0.1, default: 15, group: "도입부", randomize: false },

  ink: { type: "color", label: "빛", default: "#f4f4f2", group: "색", randomize: false },
  bg: { type: "color", label: "배경", default: "#000000", group: "색", randomize: false },
})
