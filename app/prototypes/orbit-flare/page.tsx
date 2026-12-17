import type { Metadata } from "next"

import { OrbitFlareApp } from "./orbit-flare-app"

export const metadata: Metadata = { title: "Orbit Flare" }

export default function Page() {
  return <OrbitFlareApp />
}
