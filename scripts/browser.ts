// Shared by verify.ts and capture-thumbnails.ts: launching the test browser and stopping helper servers.
import { spawnSync, type ChildProcess } from "node:child_process"

import { chromium, type Browser } from "playwright"

/**
 * Full Chromium in new headless mode (the default headless shell has no WebGPU adapter).
 * Some Windows machines can't start Playwright's Chromium ("side-by-side configuration is incorrect");
 * fall back to Microsoft Edge, which ships with Windows and is Chromium too.
 */
export async function launchBrowser(): Promise<Browser> {
  const args = ["--enable-unsafe-webgpu"]
  try {
    return await chromium.launch({ channel: "chromium", args })
  } catch (e) {
    if (process.platform !== "win32") throw e
    console.log("  (Playwright Chromium didn't start; using Microsoft Edge)")
    return await chromium.launch({ channel: "msedge", args })
  }
}

/** Stops a detached server and its children. Negative-pid process groups don't exist on Windows. */
export function stopServer(server?: ChildProcess) {
  if (!server?.pid) return
  try {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" })
    else process.kill(-server.pid, "SIGTERM")
  } catch {}
}
