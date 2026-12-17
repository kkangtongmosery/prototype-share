import type { Metadata } from "next"

import { DustDriftApp } from "./dust-drift-app"

export const metadata: Metadata = { title: "Dust Drift" }

export default function Page() {
  return <DustDriftApp />
}
