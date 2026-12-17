"use client"

import { Upload, X } from "lucide-react"
import { useRef } from "react"

import { ToolButton, ToolIconButton, ToolNumberField } from "@/components/playground/tool"
import { OUTPUT_SECONDS } from "./data"
import { defaultSeconds } from "./source-element"
import type { EmitterSource } from "./types"

type Props = {
  source: EmitterSource
  seconds: number
  onChange: (source: EmitterSource | null) => void
  onSecondsChange: (seconds: number) => void
  onError: (message: string) => void
}

/** Reads a video's size and length before it is used. The file stays in memory (never uploaded or stored). */
function probeVideo(file: File, url: string): Promise<EmitterSource> {
  const video = document.createElement("video")
  video.muted = true
  video.preload = "metadata"
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () => {
      const { videoWidth: width, videoHeight: height, duration } = video
      video.removeAttribute("src")
      video.load()
      if (!width || !height || !Number.isFinite(duration) || duration <= 0) reject(new Error("영상 크기나 길이를 읽을 수 없습니다."))
      else resolve({ kind: "video", name: file.name, preview: url, full: url, width, height, duration })
    }
    video.onerror = () => reject(new Error("이 브라우저에서 재생할 수 없는 영상입니다."))
    video.src = url
  })
}

async function probeImage(file: File, url: string): Promise<EmitterSource> {
  const img = new Image()
  img.src = url
  try {
    await img.decode()
  } catch {
    throw new Error("이 브라우저에서 열 수 없는 이미지입니다.")
  }
  const { naturalWidth: width, naturalHeight: height } = img
  if (!width || !height) throw new Error("이미지 크기를 읽을 수 없습니다.")
  return { kind: "image", name: file.name, preview: url, full: url, width, height, duration: null }
}

function probe(file: File): Promise<EmitterSource> {
  const url = URL.createObjectURL(file)
  const isImage = file.type.startsWith("image/")
  return (isImage ? probeImage(file, url) : probeVideo(file, url)).catch((e: Error) => {
    URL.revokeObjectURL(url)
    throw e
  })
}

/** Picks the emitter's source (a video or a still image; ✕ goes back to the bundled vine) and the output length. */
export function SourceUpload({ source, seconds, onChange, onSecondsChange, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const uploaded = source.name !== null

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1">
        <input
          ref={inputRef}
          type="file"
          accept="video/*,image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) probe(file).then(onChange, (err: Error) => onError(err.message))
          }}
        />
        <ToolButton onClick={() => inputRef.current?.click()} className="flex-1" title={source.name ?? undefined}>
          <Upload /> <span className="truncate">{uploaded ? source.name : "영상·이미지 업로드"}</span>
        </ToolButton>
        {uploaded && (
          <ToolIconButton onClick={() => onChange(null)} aria-label="기본 영상으로" title="기본 영상으로">
            <X />
          </ToolIconButton>
        )}
      </div>
      <p className="text-[12px] text-muted-foreground tabular-nums">
        {source.width}×{source.height}
        {source.duration !== null && ` · 영상 길이 ${Number(source.duration.toFixed(2))}초`}
        {uploaded ? (source.kind === "image" ? " · 이미지" : "") : " · 기본 영상"}
      </p>
      <div className="pt-2">
        <ToolNumberField
          label="출력 길이 (초)"
          value={seconds}
          min={OUTPUT_SECONDS.min}
          max={OUTPUT_SECONDS.max}
          step={OUTPUT_SECONDS.step}
          defaultValue={defaultSeconds(source)}
          onChange={onSecondsChange}
        />
      </div>
    </div>
  )
}
