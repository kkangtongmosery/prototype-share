# Orbit Flare — How It Works

## What It Does
A 9:16 video loop rebuilt from a still: a bright flare, thin solid circles around it, and three kinds of light orbiting it: big beads (A), meteors with tails (B) and fine dust (C). Each kind has its own speed (by default A 4.5, B 3.6, C 2.2 °/s), speed and size variation and twinkle. Direction, brightness, amount, vignette, flare position and length can all be tuned, an optional intro builds the picture up from black, and frames export as PNG or MP4.

## Architecture
```
reference.ts (values measured from the still: ring radii, 80 bead positions,
              dust/meteor density by radius, vignette radii)
        │
        ▼
field.ts  getField(seed) ── cached per seed ──▶ dust (C) · halo dust (C) · meteors (B) · beads (A) · ring grains
        │                                       each: radius, start angle, brightness, size, speed offset
        ▼
renderer.ts drawFrame(canvas, params, t)
   angle(t) = start + direction × speed°/s × (1 + variation × offset) × t
   size     = mean × (size / mean)^sizeVariation
   intro.ts: birth times, fade in, ring sweep, tail growth (only when the intro is on)
   ├─ raster.ts: dust, halo dust round the flare, ring grains, cross-ray grains, meteor tails + small heads
   │            → Float32 light buffer
   ├─ canvas "lighter": rings, meteor head glows, bead glows, pure-white core, ray lines
   └─ vignette: radial gradient in the background colour, centred on the flare
        │
        ▼
MotionCanvas (preview, useToolClock timeline)   useMotionExport (PNG and frame-exact MP4, both 4K 2160×3840, 30 fps)
```

## Frontend
- **Shell**: `ToolShell` with the timeline on top; the length control sets the timeline and the MP4 length (default 60 s).
- **Controls** (`data.ts`), one panel section (and phone tab) per group:
  - **전체**: direction (반시계 default / 시계), overall brightness and amount, seed, length.
  - **섬광**: position X/Y in % of the frame (everything orbits the flare, so moving it moves the whole system), size, brightness, cross rays. The core is pure white (#fff) with almost no edge: an exponential glow (peak 1.8 clipped to 1, falloff 14 reference px), pure white for ~25 px across at 1080 wide, then easing down. There is no gradient halo: the glow round the flare is **halo dust**, ~34k extra C grains (amount 1) placed so their light follows the old fitted halo profile (`haloLevel` in reference.ts, ×1.8 for overlap and twinkle). All C dust (field and halo) is reshaped by `dustShape` in reference.ts: ×2.2 in a bright band at 333–358 reference px from the flare and ×0.25 in the dark band at 237–293 px inside it (soft edges). They orbit, twinkle and scale like C (C speed, variation, size, amount, brightness), their radius grows with the flare size and their light with the flare brightness. The cross is drawn like the rings: grains along a faint line.
  - **A 큰 빛 / B 별똥별 / C 입자**: speed in °/s (defaults A 4.5, B 3.6, C 2.2), speed variation (each particle ± 2.5 × that share of the speed, `SPEED_SPREAD` in renderer.ts; defaults A 0.25, B 0.35, C 0.46; above 0.4 the slowest grains turn backwards), size variation (0 = all the type's mean size, 1 = generated spread, up to 3 = exaggerated; for B it is the head), twinkle speed, brightness, amount; A glow spread, B tail length, C dot size and twinkle strength.
  - **Twinkle**: A beads swell and shrink (±22 % size, ±15 % light) each at its own rate; B heads swell slightly (±15 %) and now and then blink out (two sines at unrelated rates peaking together), tails stay; C grains dim by up to the strength. Phases and rates come from a fixed hash of the index, so frames stay a function of t.
  - **도입부**: on by default, fill time 15 s. From black: flare slowly ignites (0–3.6 s); only once it is fully lit does any C dust appear: its halo dust gathers over the next 3 s, inner grains first, and the field dust starts filling in, rings seep in round from 0.4 s (each 4 s, 0.35 s apart, inner first, no head: a feathered front 45 % of the circle long fades the line in, not squeezed by the fill time; with **원 그리기** off each ring fades in whole over the same time instead), meteors from 0.7 s and field dust from 3.6 s on a cubic curve (a few hundred per second at first) so all have appeared by the fill time (default 15 s); the beads (A) come last, fading in one by one from just before the fill time over 30 % of it (9.4–12.4 s at 10 s). Everything fades in over 0.6 s; meteor tails grow over 3 s and may finish after the fill time. Shorter fill times squeeze only the early beats.
  - **원**: brightness, amount and opacity of the solid circles and their grains (grains turn with A). Amount 1 shows the 14 measured rings; below 1 they are thinned in a fixed shuffled order, above 1 up to 14 extra rings (generated in the gaps, ≥ 7 px apart) are added.
  - **비네팅**: strength, size (radius multiplier) and softness, centred on the flare.
  - **색**: light and background colours.
- **Amounts**: each set is generated for 4× (global × per type, both capped at 2) and drawn in a fixed random order, so changing the amount adds or removes particles without reshuffling. At A amount 1 exactly the 80 measured beads are shown; above 1, extra beads go on the bead rings.
- **Determinism**: a frame depends only on (params, t); particles come from a seeded PRNG, so previews, scrubbing and exports match.
- **Performance**: about 140k dust dots and 5k meteors are generated per seed; those beyond the vignette are skipped. Fine light is splatted into a buffer in JS (≈45 ms per 1080×1920 frame, ≈70 ms per 4K export frame, so a 30 s MP4 takes 1–2 minutes), only the few hundred glows use canvas calls.
- **Start time**: the preview (and thumbnails) start at 20 s, after the default intro; scrub to 0 to watch the intro. MP4 export always records from 0.
- **Responsive**: the canvas fills the stage with `useFitSize` (9:16 fills a phone cleanly). Starts paused under reduced motion.

## API
None.

## Key Dependencies
- Canvas 2D (no library)
- `@/components/playground/controls` (`defineControls`, `useControls`)
- `@/components/playground/tool` (`ToolShell`, `ToolControls`, `MotionCanvas`, `useMotionExport`, `MotionExportButtons`, `useToolClock`)

## Component Tree
```
Page (page.tsx)
└── OrbitFlareApp
    └── ToolShell
        ├── MotionCanvas (draw = drawFrame(params, t))
        ├── ToolControls (전체 · 섬광 · A · B · C · 원 · 비네팅 · 색)
        └── footer: MotionExportButtons (PNG / MP4)
```

## Error Handling
- Stored control values are sanitized by `useControls` on load.
- Colours that fail to parse fall back to white (ink) or black (background).
- A missing 2D context skips the frame instead of throwing.

## File Structure
```
app/prototypes/orbit-flare/
├── page.tsx              thin route, metadata
├── orbit-flare-app.tsx   shell, controls, clock, export
├── data.ts               control schema, export size/fps
├── types.ts              Params type
├── reference.ts          values measured from the reference still
├── field.ts              seeded particle sets (pure data)
├── intro.ts              intro timing (birth, fade in, ring sweep + feather, tail growth)
├── raster.ts             light buffer: point/box/disc splats, flush to pixels
├── renderer.ts           drawFrame(canvas, params, t)
├── metadata.json
└── HOW_IT_WORKS.md
```
