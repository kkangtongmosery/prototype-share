// Preset files: the panel's parameters as JSON, for saving to disk and loading back. Pure logic.
import type { ControlValues } from "@/components/playground/controls"
import { sanitizeValue, type Control } from "@/components/playground/controls/schema"

import { CONTROLS, OUTPUT_SECONDS, SLUG } from "./data"

type Values = ControlValues<typeof CONTROLS>

const VERSION = 1

export type PresetFile = {
  app: typeof SLUG
  version: number
  params: Values
  /** 출력 길이: timeline and MP4 length (s). */
  seconds: number
}

export function toPresetFile(params: Values, seconds: number): PresetFile {
  return { app: SLUG, version: VERSION, params, seconds }
}

export function presetFileName(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0")
  const stamp = `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`
  return `${SLUG}-preset-${stamp}.json`
}

/** Whether a value from a file has the right kind for its control (numbers are clamped later). */
function isUsable(c: Control, v: unknown) {
  switch (c.type) {
    case "number":
      return typeof v === "number" && Number.isFinite(v)
    case "boolean":
      return typeof v === "boolean"
    case "select":
      return c.options.some((o) => o.value === v)
    case "color":
      return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)
  }
}

/**
 * Reads a preset file. Only known parameters are taken, numbers clamped to their range and step;
 * ones the file leaves out or gets wrong keep their current value. Throws an Error with a message for the user.
 */
export function parsePresetFile(text: string): { params: Partial<Values>; seconds: number | null; count: number } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("JSON 파일이 아닙니다.")
  }
  if (!data || typeof data !== "object") throw new Error("프리셋 형식이 아닙니다.")
  const obj = data as Record<string, unknown>
  if (obj.app !== undefined && obj.app !== SLUG) throw new Error(`다른 프로토타입(${String(obj.app)})의 프리셋입니다.`)
  const raw = obj.params
  if (!raw || typeof raw !== "object") throw new Error("프리셋에 파라미터가 없습니다.")
  const src = raw as Record<string, unknown>
  const params: Record<string, unknown> = {}
  for (const [key, control] of Object.entries(CONTROLS)) {
    if (isUsable(control, src[key])) params[key] = sanitizeValue(control, src[key])
  }
  const count = Object.keys(params).length
  if (count === 0) throw new Error("이 프로토타입의 파라미터가 하나도 없습니다.")
  // `imageSeconds` is the older name of the same value.
  const s = obj.seconds ?? obj.imageSeconds
  const { min, max, step } = OUTPUT_SECONDS
  const seconds = typeof s === "number" && Number.isFinite(s) ? Math.min(max, Math.max(min, Math.round(s / step) * step)) : null
  return { params: params as Partial<Values>, seconds, count }
}
