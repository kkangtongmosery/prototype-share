"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { useControls } from "@/components/playground/controls"
import { MotionExportButtons, ToolControls, ToolSection, ToolShell, useToolClock } from "@/components/playground/tool"
import { CONTROLS, DEFAULT_SOURCE, SEED, SLUG, START_TIME } from "./data"
import { EmitterCanvas } from "./emitter-canvas"
import { Engine } from "./engine"
import { previewEmitterSize, refFrame } from "./frame"
import { PresetButtons } from "./preset-buttons"
import { defaultSeconds } from "./source-element"
import { SourceUpload } from "./source-upload"
import type { EmitterSource, SourceElement } from "./types"
import { useEmitterExport } from "./use-emitter-export"

export function LumaEmitterApp() {
  const controls = useControls(SLUG, CONTROLS)
  const clock = useToolClock({ start: START_TIME })
  const [source, setSource] = useState<EmitterSource>(DEFAULT_SOURCE)
  // 출력 길이: timeline and MP4 length for any source (a video's own length until changed).
  const [seconds, setSeconds] = useState(() => defaultSeconds(DEFAULT_SOURCE))
  // One preview engine per source: its emitter reads every pixel of the source (up to 1080×1920's worth).
  const engine = useMemo(
    () => new Engine(SEED, previewEmitterSize(source.width, source.height), refFrame(source.width, source.height)),
    [source]
  )
  const elementRef = useRef<SourceElement>(null)
  const exporter = useEmitterExport(engine, source, seconds, elementRef, controls.values)

  // An uploaded file lives as an object URL until it is replaced.
  useEffect(() => {
    if (source.name === null) return
    return () => URL.revokeObjectURL(source.full)
  }, [source])

  const changeSource = (next: EmitterSource | null) => {
    setSource(next ?? DEFAULT_SOURCE)
    setSeconds(defaultSeconds(next ?? DEFAULT_SOURCE))
    // Drop the old source's length first, or the start time would wrap around it.
    clock.setDuration(0)
    clock.seek(next ? 0 : START_TIME)
  }

  return (
    <ToolShell
      title="Luma Emitter"
      slug={SLUG}
      clock={clock}
      history={controls}
      onRandomize={controls.randomize}
      onReset={() => {
        controls.reset()
        if (source.name !== null) changeSource(null)
        else setSeconds(defaultSeconds(DEFAULT_SOURCE))
      }}
      panel={
        <ToolControls
          controls={controls}
          closed={["색"]}
          before={
            <>
              <ToolSection id="video" title="소스">
                <SourceUpload
                  source={source}
                  seconds={seconds}
                  onChange={changeSource}
                  onSecondsChange={setSeconds}
                  onError={(m) => toast.error(m)}
                />
              </ToolSection>
              <ToolSection id="preset" title="프리셋">
                <PresetButtons
                  params={controls.values}
                  seconds={seconds}
                  onLoad={(params, loaded) => {
                    controls.replace(params)
                    if (loaded !== null) setSeconds(loaded)
                  }}
                  onMessage={(kind, m) => (kind === "error" ? toast.error(m) : toast.success(m))}
                />
              </ToolSection>
            </>
          }
        />
      }
      footer={<MotionExportButtons motion={exporter} />}
    >
      <EmitterCanvas
        engine={engine}
        source={source}
        seconds={seconds}
        params={controls.values}
        clock={clock}
        elementRef={elementRef}
        frozen={exporter.progress !== null}
      />
    </ToolShell>
  )
}
