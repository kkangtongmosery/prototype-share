# Luma Emitter — How It Works

## What It Does
A source plays on the stage — the bundled video (a white vine growing on black, 2160×3840, 35 s), or any video or still image the user uploads — and every bright pixel acts as a particle emitter: fine particles spray out of it, travel in a chosen direction and get swirled by an evolving turbulence field, fading out over their lifetime. Exports a PNG of the current frame or an MP4 of a chosen length (출력 길이; a video holds its last frame past its end), both at the source's own resolution (scaled down only beyond 4K).

## Architecture
```
useControls("luma-emitter", CONTROLS) ─┐ (방출 / 입자 / 방향 / 난류 / 색; persisted, undoable)
useToolClock({ start: 14 }) ───────────┤ (timeline = 출력 길이; play/pause/scrub)
                                       ▼
PresetButtons ── preset-file.ts: params + seconds ⇄ JSON file (저장 / 불러오기 → controls.replace)
SourceUpload ── EmitterSource {kind: video|image, preview, full, width, height}
                │ (bundled vine or object URL)   + seconds (출력 길이, any source)
                                       ▼
                               LumaEmitterApp ── Engine(seed, emitter size, ref frame) — one per source/output
          ┌────────────────────────┴──────────────────────────────┐
   ToolControls (소스 section first)                     EmitterCanvas (rAF loop, aspect = source's)
   MotionExportButtons ── useEmitterExport                 │ preview <video> synced to the clock, or an <img>
       PNG: preview particles + full-size picture          │ engine.sample(el) → step(dt) → render
       MP4: new Engine(output size) + own full source:      ▼
            video: seek → sampleFrame → step(1/30)       engine.ts
            image: warmUp, then sample → step(1/30)
            → render → recordMp4
                                                           │ luma.ts      full-res luminance → weight CDF
                                                           │ particles.ts emit (CDF pick) / advance / remove
                                                           │ field.ts     curl-noise grid (simplex, evolving in z)
                                                           │ renderer.ts  bg + video + particle splat (screen blend)
                                                           ▼
                                                         noise.ts (seeded PRNG, 3D simplex)
```

## Frontend
- **소스 (upload)**: the first panel section. 영상·이미지 업로드 picks any video or image the browser can open (`accept="video/*,image/*"`, image when the file's type is `image/*`); it is probed for size (and a video's length), kept in memory as an object URL (never uploaded or stored, so a reload returns to the bundled vine) and revoked when replaced. ✕ (기본 영상으로) and 모두 초기화 go back to the bundled vine. The size line shows the source's resolution and, for a video, its own length ("영상 길이 6초"), or "이미지" for an image. Switching sources rebuilds the preview engine, resizes the stage to the source's aspect, and moves the timeline to 0 (uploads) or 14 s (the vine).
- **출력 길이 (초)** (any source, 1–300 s, step 0.1): always under the upload button; sets the timeline and MP4 length. Picking a source sets it to the video's own length (rounded to 0.1 s; 34.9 s for the vine) or 10 s for an image, and double-click resets it to that. Longer than the video: past its end the last frame holds while particles keep moving; shorter: the video is cut. A still image emits the same way every frame; the motion comes from the particles and turbulence. Not persisted; 모두 초기화 sets it back to the source's default.
- **프리셋 (preset files)**: the second panel section. 저장 downloads every panel parameter as `luma-emitter-preset-YYYYMMDD-HHMMSS.json` (`{ app: "luma-emitter", version: 1, params: {…16 controls}, seconds }`; the source video/image itself is not included). 불러오기 opens a `.json` file and applies it through `controls.replace`, so one 실행 취소 undoes the whole load. Only known parameters with the right kind of value are taken, numbers clamped to their range and step; anything missing or wrong keeps its current value, so older or hand-edited files still load. `seconds` is applied too (clamped to 1–300 s, step 0.1); older files' `imageSeconds` is read the same way. A toast confirms the load or says why it failed.
- **Reference frame** (`frame.ts`): the simulation runs in px of a frame whose shorter side is 1080 (1080×1920 for 9:16, 1920×1080 for 16:9), so 크기, 이동 속도, 난류 크기 etc. look the same on any resolution of the same shape.
- **Output size**: the source's own resolution, rounded to even numbers for H.264 and scaled down only beyond 3840×2160's pixel count. The MP4 is 30 fps and 출력 길이 long.
- **Bundled vine, two files**: the preview plays a 1080×1920 copy (smooth playback); PNG and MP4 export load the 4K original (2160×3840). An uploaded video is used for both.
- **Emitter at full resolution**: every pixel of the video drives emission, never a downscaled copy. The preview engine reads up to 1080×1920's worth of pixels (all of them for the vine's preview copy; larger uploads are scaled to that pixel count); the export engine reads every pixel at the output size (all 2160×3840 of the 4K vine), so particles leave exactly from bright pixels (measured on a 4K frame: 100 % of particles start on a pixel above the threshold, against 79 % with the earlier 270×480 map).
  - Preview: canvas `drawImage` + `getImageData`, Rec. 709 luminance from RGB (~24 ms per new video frame).
  - Export: the decoded frame's Y (luma) plane via `VideoFrame.copyTo`, limited range 16–235 → 0..1 (~42 ms at 4K instead of ~80 ms); falls back to the canvas path when `VideoFrame` or a planar format (I420/NV12) isn't available.
  - Pixels above 밝기 기준 get weight `(lum − threshold) / (1 − threshold)`; a running sum (CDF) picks emitting pixels in proportion to their weight, with a random offset inside the pixel. Particle brightness follows the source pixel's luminance.
  - Emission rate = `입자 양 × strength`, strength = the frame's mean weight / 0.012 (resolution-independent; ≈ 0.9 for the grown vine), so a black frame emits nothing and the amount grows with the vine.
- **Particle state** (pool of 240 000, swap-remove on death, oldest recycled when full): position in 1080×1920 reference px, unit direction × a 0.5–1.5 speed factor, age, a 0.7–1.3 life factor, a normal size factor, source luminance. Sliders multiply these per frame, so changes apply to particles already in flight.
- **이동 속도**: 0–400 px/s in 0.01 steps (typeable to two decimals).
- **Direction**: Uniform = random 360°; Directional = 방향 (°, 90 = up) ± half of 방향 퍼짐각.
- **Turbulence**: a stream function ψ = two octaves of 3D simplex noise at (x/난류 크기, y/난류 크기, z), z advancing by 난류 속도 × dt. Its curl (∂ψ/∂y, −∂ψ/∂x) is computed on a grid (cell = 난류 크기/6, 4–40 px, reaching 240 px past the frame) and sampled bilinearly; velocity = direction × 이동 속도 + curl × 난류 강도 (px/s; 0–100 in 0.01 steps, default 0 = off). Curl noise swirls without clumping.
- **Lifetime fade**: 8 % fade in, then `out·(2−out)` fade out.
- **Rendering**: background colour, then the video at 원본 영상 opacity, then particles splatted into a float buffer (bilinear below 1 px, area-weighted box up to 2.5 px, anti-aliased disc above), tone-mapped `1 − exp(−a)` in the particle colour and composited with `screen`. Sizes are in 1080-wide reference px scaled to the canvas, so the 4K export looks like the preview, only finer. Size Variation spreads sizes log-normally (`size · exp(0.6 · variation · g)`).
- **Source element** (`source-element.ts`): the engine and renderer take a `<video>` or an `<img>`; `isReady` checks `readyState` or `complete`, and a still image is sampled once (its frame key never changes) and re-weighted only when 밝기 기준 moves.
- **Timeline sync**: the clock's duration is 출력 길이. Playing plays the video and resyncs it when it drifts > 0.25 s; past the video's end it pauses on the last frame (time is capped just before the end, so the frame stays decoded) and the export stops seeking. A seek, a loop wrap, or a settings change while paused restarts the particles and runs the current frame's emitter for up to 3 s (`warmUp`), so a still frame looks settled.
- **PNG export**: the preview's current particles drawn at the output size over the full-size picture (the video frame at the same time, or the image).
- **MP4 of an image**: the export engine warms up first, so frame 0 already has particles in flight (a video starts from its own first frame instead); then it samples the image and steps 1/30 s per frame. No seeking, so it is fast (a 4 s 1600×1200 test: ~7 s).
- **MP4 export**: a separate 4K engine and hidden 4K `<video>` seek to each frame (t + ¼ frame), sample, step exactly 1/30 s and render — the file is independent of playback speed and the same every time (fixed seed). Both videos have a keyframe every 10 frames, so a seek is ~15 ms (1080) / ~60 ms (4K) instead of ~130 ms. A full export of the vine takes about 2–3 minutes (~34 MB; ~125 s in headless Edge). Uploaded videos usually have long keyframe intervals, so seeks are slower (a 6 s 1080p test clip: ~26 s, ~140 ms per frame); export time grows with the video's length and resolution.
- **Performance**: simulation ~0.7 ms per step at ~23 k particles; the preview canvas is capped at 1080×1920's pixel count (`PREVIEW_MAX_PIXELS`) because the splat runs on the CPU.
- **Responsive**: canvas at the source's aspect, fitted with `useFitSize`; on phones it fills the screen (a landscape source is cropped at the sides there) and the panel is the bottom sheet, with 소스 and 프리셋 as its first tabs. Artwork colours are data and don't follow the UI theme.
- **Start**: opens at 14 s (vine fully grown), so the first look and the thumbnail are full.

## API
None. The videos are static files in `public/prototypes/luma-emitter/`: `vine.mp4` (preview, H.264 1080×1920, ~4 MB) and `vine-4k.mp4` (export, H.264 High@5.1 2160×3840, ~11 MB), both 30 fps, GOP 10, no audio.

## Key Dependencies
- Canvas 2D (`drawImage`, `getImageData`, `ImageData`), `HTMLVideoElement`, `HTMLImageElement` (`decode`), WebCodecs `VideoFrame` (optional, export)
- `@/lib/mp4` (`recordMp4`), `@/lib/download`
- `@/components/playground/controls`, `@/components/playground/tool` (`ToolShell`, `ToolControls`, `MotionExportButtons`, `useToolClock`, `useFitSize`)

## Component Tree
```
Page (page.tsx)
└── LumaEmitterApp
    └── ToolShell
        ├── EmitterCanvas (stage: canvas + hidden <video>, or an off-DOM <img>)
        ├── ToolTimeline
        ├── ToolPanel → ToolControls (소스 → SourceUpload + 출력 길이, 프리셋 → PresetButtons, 방출, 입자, 방향, 난류, 색)
        └── footer → MotionExportButtons (PNG 저장, MP4 저장)
```

## Error Handling
- Video not loaded yet: the loop waits (`readyState`), nothing is drawn from it.
- Autoplay refused: the clock pauses instead of drifting from the video.
- Upload the browser can't open, or with no size/length: a toast ("이 브라우저에서 재생할 수 없는 영상입니다." / "영상 크기나 길이를 읽을 수 없습니다." / "이 브라우저에서 열 수 없는 이미지입니다." / "이미지 크기를 읽을 수 없습니다."), and the current source stays.
- Preset file that isn't JSON, belongs to another prototype, or has no known parameter: a toast ("JSON 파일이 아닙니다." / "다른 프로토타입(…)의 프리셋입니다." / "프리셋에 파라미터가 없습니다." / "이 프로토타입의 파라미터가 하나도 없습니다."), and nothing changes.
- `VideoFrame` missing or failing: the export reads the frame through a canvas instead.
- PNG/MP4 export: a video/image load error or missing H.264 encoder shows a toast; the temporary video is released either way.
- Colour inputs that aren't `#rrggbb` fall back to black; stored control values are sanitized by `useControls`.

## File Structure
```
app/prototypes/luma-emitter/
├── page.tsx               metadata + <LumaEmitterApp />
├── luma-emitter-app.tsx   shell, controls, source + 출력 길이, preview engine, export buttons
├── source-upload.tsx      영상·이미지 업로드 button, probe, back to the bundled vine, 출력 길이
├── preset-buttons.tsx     프리셋 저장 / 불러오기 buttons (download, hidden file input, toasts)
├── preset-file.ts         preset JSON format: build, file name, parse + validate
├── emitter-canvas.tsx     preview loop, video ↔ timeline sync (or still image), canvas sizing
├── source-element.ts      isReady / frameKey for a <video> or <img>
├── use-emitter-export.ts  full-size PNG and frame-exact MP4 export
├── frame.ts               reference frame, output size, preview emitter size
├── engine.ts              sample (canvas) / sampleFrame (luma plane) / step / warmUp / render
├── luma.ts                full-resolution luminance map (RGB or Y plane) and emission CDF
├── particles.ts           particle pool: emit, advance, life fade
├── field.ts               curl-noise turbulence grid
├── renderer.ts            background, video, particle splat, screen blend
├── noise.ts               seeded PRNG, 3D simplex noise
├── data.ts                control schema, bundled source, 출력 길이 range, preview pixel cap, fps, start time, seed
├── types.ts               Params, FrameSize, EmitterSource, SourceElement
├── metadata.json
└── HOW_IT_WORKS.md
public/prototypes/luma-emitter/vine.mp4, vine-4k.mp4
```
