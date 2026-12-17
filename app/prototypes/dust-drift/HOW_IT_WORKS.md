# Dust Drift — How It Works

## What It Does
About 340,000 fine dots — bright meandering ribbons, soft rippled haze and a faint background grain — drift very slowly along one diagonal current, swirled by the same curl-noise turbulence field as Luma Emitter. A whole run exports as one 2160×3840 (9:16, 4K) MP4; there is no fade to or from black. Reproduced from a still reference of dark, dusty water.

## Architecture
```
useControls("dust-drift", CONTROLS) ──┐ (flow, dots, turbulence, time, colour; persisted, undoable)
useToolClock({ start: 0 }) ───────────┤ (timeline: play/pause/scrub, loop = 길이)
                                      ▼
                               DustDriftApp
          ┌───────────────────────────┴───────────────────────────┐
   ToolControls (흐름 / 점 / 난류 / 시간 / 색)             MotionCanvas ── draw(canvas, t)
   MotionExportButtons (PNG, MP4) ── useMotionExport ──────────┐   │
                                                               ▼   ▼
                                                       renderer.ts drawFrame / shadeFrame
                                                         │  splat dots into a float buffer (twice in the loop seam) → tone map
                                                         ├── curl-field.ts getCurlField(seed, 난류 크기, t · 난류 속도)
                                                         │     coarse curl-noise grid → push each dot
                                                         ▼
                                                   field.ts getDust(seed, turbulence)  (cached)
                                                     │ ribbon + haze density grids on a torus
                                                     │ CDF sampling → dots in flow space (u, v)
                                                     ▼
                                                   noise.ts (seeded PRNG, x-tiling gradient noise, 3D simplex)
```

## Frontend
- **Frames are a pure function of (params, t)**, so the timeline scrubs freely and the PNG/MP4 export matches the preview exactly.
- **Flow space**: dots live in (u along the current, v across it). u repeats every 2560 reference px (the 1080×1920 reference frame's half-diagonal is ~1100 px, so the screen never sees the wrap) and the noise tiles along u, so dots wrap round with no seam. The angle only rotates flow space onto the screen, so changing it is instant. 방향 covers the full circle (−180° to 180°): flow space reaches the frame's half-diagonal in every direction, so any angle fills the screen. 속도 runs 0–150 reference px/s (default 6); travel wraps round the 2560-px flow length, so fast settings simply cycle the same dust past.
- **Motion** (all deliberately slow): `u = u0 + speed · (1 + shear · lane(v0)) · t`, where `lane` is a slow sine across the current so neighbouring bands slide past each other; a sideways sway of a few px with periods of a minute or more; per-dot twinkle with periods of 10–40 s.
- **Turbulence** (난류 group, same controls and ranges as Luma Emitter): `curl-field.ts` builds a divergence-free curl-noise field (two octaves of 3D simplex, the third axis is time) on a coarse grid over the 1080×1920 reference frame each frame, at noise size 난류 크기 (px) and evolution time `t · 난류 속도`. Dust Drift has no particle state, so instead of integrating the velocity it pushes each dot by `velocity × 난류 강도 × 1 s` from where the current put it. Nearby dots move together, so the ribbons and haze fold and swirl, and the swirls evolve with time. 난류 강도 0 turns it off (the original look). The frame stays a pure function of t.
- **No fade**: the whole loop is at full brightness; the old 암전에서 시작 / 암전으로 끝 controls were removed.
- **Seamless loop**: the dust keeps flowing, so on its own the last frame wouldn't match the first. Over the last `min(8 s, 길이/3)` (`SEAM_SECONDS` in `data.ts`) the frame dissolves into the loop's opening: the dots are splatted twice, at t (weight 1 − mix) and at t − 길이 (weight mix), with mix a smoothstep 0 → 1. Splatting is additive, so the total energy stays the same, and at t = 길이 only the t = 0 layer is left, which is exactly frame 0. The step from the last frame to the first is as small as any other frame step. Those seconds cost about 1.7× to draw.
- **Culling**: each dot's per-seed lane speed is cached (`getLanes`), and dots that can't reach the frame even after sway and the turbulence push (bounded by the field's largest grid velocity, `maxSpeed`) are skipped before those are computed.
- **Look**: ribbons are ridges of domain-warped noise stretched along the current, shown only in patches; haze is broad noise bands with a fine rippled grain; grain is uniform. Dots are bilinear-splatted (so sub-pixel motion stays smooth) into a float buffer, with ~2–7 % larger 3×3 dots, then tone-mapped `1 − exp(−a · 노출)` between 배경 and 점 colours. Below the 1080-px reference width a dot's energy scales with pixel area so small previews are not over-bright; above it (the 2160×3840 export) each dot becomes an area-weighted square of side `width / 1080`, so 4K has the same brightness and composition as the preview, only finer.
- **점 크기** (`dotSize`, 0.3–4) scales every dot in reference px. Each pixel is dimmed by size^-1.4, so the frame's total brightness grows only gently (size^0.6) and large dots don't wash the picture out.
- **크기 바리에이션** (`sizeVariation`, 0–1, default 0.5): each dot has a fixed, roughly normal size spread (`jitter`, drawn from its own random stream so positions don't change); small dots are `exp(0.8 · variation · jitter)` × size, and the few big dots are `1 + 3 · variation` × size (2.5 at the default). At 0 every dot is the same size.
- **Dot drawing**: under a pixel, a bilinear splat of the dot's area share of energy; 1–2 px, an area-weighted square; larger, an anti-aliased round disc of the same area.
- **줄기 난류 크기** (`turbulence`) scales the domain-warp field that bends the ribbons (0.03–30, typeable): 1 is the reference, larger gives broad sweeping bends, smaller gives tight, busy kinks. Its frequency along the current is rounded to whole periods so the field still tiles, and the warp strength follows √scale. Above ~4 the bends stop growing along the current (one period per 2560 px flow length) and keep growing across it; near 0.03 the warp is almost gone and the ribbons run nearly straight. It rebuilds the dots (~1 s); the last 6 seed/scale combinations are cached so dragging back is instant.
- **Density** uses a prefix of the same dots (all kinds interleaved), so the slider is instant; only 시드 and 줄기 난류 크기 regenerate the field (~1 s).
- **Start**: the page opens at t = 0.
- **Controls**: 흐름 (방향, 속도, 결마다 속도 차, 일렁임), 점 (밀도, 점 크기, 크기 바리에이션, 줄기 난류 크기, 줄기/안개 밝기, 바탕 입자, 반짝임, 노출, 시드), 난류 (난류 강도 0–100 px/s in 0.01 steps, default 0 = off, 난류 크기 30–1000 px, 난류 속도 0–3), 시간 (길이), 색 (점, 배경). Randomize leaves density, exposure, time and colours alone. 줄기 난류 크기 shapes the ribbons when the dust is built; the 난류 group moves the dust every frame.
- **Responsive**: 9:16 canvas fitted with `useFitSize`; on phones it fills the screen and the panel is the bottom sheet.
- **Theme**: the artwork's colours are data (black by default) and don't follow the UI theme.

## API
None.

## Key Dependencies
- Canvas 2D `ImageData` (no library)
- `@/components/playground/controls`, `@/components/playground/tool` (`ToolShell`, `ToolControls`, `MotionCanvas`, `useMotionExport`, `MotionExportButtons`, `useToolClock`)

## Component Tree
```
Page (page.tsx)
└── DustDriftApp
    └── ToolShell
        ├── MotionCanvas (stage)
        ├── ToolTimeline
        ├── ToolPanel → ToolControls
        └── footer → MotionExportButtons (PNG 저장, MP4 저장)
```

## Error Handling
- Missing 2D context: the frame is skipped.
- Colour inputs that aren't `#rrggbb` fall back to black.
- Stored control values are sanitized by `useControls`.

## File Structure
```
app/prototypes/dust-drift/
├── page.tsx            metadata + <DustDriftApp />
├── dust-drift-app.tsx  shell, controls, preview, export
├── data.ts             control schema, export size (2160×3840), fps, start time, seam length
├── types.ts            Params
├── renderer.ts         drawFrame, shadeFrame (seam dissolve, splat + turbulence push, tone map)
├── field.ts            density grids and dot generation (cached per seed)
├── curl-field.ts       curl-noise turbulence grid and bilinear lookup
├── noise.ts            seeded PRNG, tiling gradient noise, 3D simplex
├── metadata.json
└── HOW_IT_WORKS.md
```
