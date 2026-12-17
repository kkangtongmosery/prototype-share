import type { Metadata } from "next"

import { LumaEmitterApp } from "./luma-emitter-app"

export const metadata: Metadata = { title: "Luma Emitter" }

export default function Page() {
  return <LumaEmitterApp />
}
