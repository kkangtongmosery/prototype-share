"use client"

import { Download, Upload } from "lucide-react"
import { useRef } from "react"

import { ToolButton } from "@/components/playground/tool"
import { downloadBlob } from "@/lib/download"
import { parsePresetFile, presetFileName, toPresetFile } from "./preset-file"
import type { Params } from "./types"

type Props = {
  params: Params
  seconds: number
  onLoad: (params: Partial<Params>, seconds: number | null) => void
  onMessage: (kind: "success" | "error", message: string) => void
}

/** Saves the panel's parameters to a JSON file, or loads them back from one. */
export function PresetButtons({ params, seconds, onLoad, onMessage }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  const save = () => {
    const json = JSON.stringify(toPresetFile(params, seconds), null, 2)
    downloadBlob(new Blob([json], { type: "application/json" }), presetFileName())
  }

  const load = async (file: File) => {
    try {
      const { params: loaded, seconds: length } = parsePresetFile(await file.text())
      onLoad(loaded, length)
      onMessage("success", `프리셋을 불러왔습니다: ${file.name}`)
    } catch (e) {
      onMessage("error", e instanceof Error ? e.message : "프리셋을 불러올 수 없습니다.")
    }
  }

  return (
    <div className="flex gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) void load(file)
        }}
      />
      <ToolButton onClick={save} className="flex-1">
        <Download /> 저장
      </ToolButton>
      <ToolButton onClick={() => inputRef.current?.click()} className="flex-1">
        <Upload /> 불러오기
      </ToolButton>
    </div>
  )
}
