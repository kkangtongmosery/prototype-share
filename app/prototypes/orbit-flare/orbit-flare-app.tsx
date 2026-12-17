"use client"

import { useCallback } from "react"

import { useControls } from "@/components/playground/controls"
import { MotionCanvas, MotionExportButtons, ToolControls, ToolShell, useMotionExport, useToolClock } from "@/components/playground/tool"
import { CONTROLS, FPS, SIZE, SLUG, START_TIME } from "./data"
import { drawFrame } from "./renderer"

export function OrbitFlareApp() {
  const controls = useControls(SLUG, CONTROLS)
  const params = controls.values
  const clock = useToolClock({ start: START_TIME })
  const draw = useCallback((canvas: HTMLCanvasElement, t: number) => drawFrame(canvas, params, t), [params])
  const motion = useMotionExport({ name: SLUG, draw, size: SIZE, fps: FPS, duration: params.loop, clock, pngScale: 1 })

  return (
    <ToolShell
      title="Orbit Flare"
      slug={SLUG}
      clock={clock}
      history={controls}
      onRandomize={controls.randomize}
      onReset={controls.reset}
      panel={<ToolControls controls={controls} />}
      footer={<MotionExportButtons motion={motion} />}
    >
      <MotionCanvas label="Orbit Flare" draw={draw} size={SIZE} duration={params.loop} clock={clock} frozen={motion.progress !== null} />
    </ToolShell>
  )
}
