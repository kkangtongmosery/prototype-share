<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Prototype Playground — Rules for Agents

This repo is one Next.js app holding many small, self-contained prototypes. The owner may be new to code: they describe what they want in plain words, often in Korean, and expect a working, consistent prototype they can see in the browser, without hand-holding or jargon. **Always reply in Korean (한국어)**: every message, progress note, question and final report, even when the request, a skill, a tool result or a file is in English. Code, file names and commands stay as they are. **Read this whole file before working. The rules are non-negotiable.**

## Stack at a glance

- Next.js 16 (App Router, Turbopack, **Cache Components on**), React 19, TypeScript, Tailwind CSS v4.
- shadcn/ui (Radix base, "nova" preset): **every component is already installed** in `components/ui/`. Never run `shadcn add`; never wait on setup.
- `next-themes`: dark by default, system preference available, toggle in the tool shell's toolbar.
- **Tool shell** (`components/playground/tool/`): every prototype's UI, adapted from [Toolcraft](https://github.com/pixel-point/toolcraft) (MIT, Pixel Point) via the creative-reference-engine skill's shell. Control schema + state in `components/playground/controls/`; `AnimateHeight`, `AnimatedList` and the gallery theme toggle in `components/playground/`.
- Site name and production URL live in `lib/site-config.ts`.
- Code lives in the owner's private GitHub repo (`origin`), set up during setup. Hosting: Vercel, production only (no preview deployments, no pull requests). "배포해줘" / "올려줘" = `npm run ship`. See **Deploying**.

```
app/
├── prototypes/
│   ├── layout.tsx          passthrough (the tool shell's toolbar has back + theme)
│   ├── [slug]/page.tsx     unknown slugs → 404
│   └── <slug>/             ONE FOLDER PER PROTOTYPE
├── p/[slug]/page.tsx       public route, only for "public": true
├── api/auth/route.ts       password login
├── api/<slug>/...          API routes for a prototype (namespaced by slug)
├── login/                  password page
├── page.tsx                gallery
└── layout.tsx              root layout + providers
components/ui/              shadcn/ui (vendored, read before use)
components/playground/      shared playground components
lib/prototypes.ts           prototype queries (reads the generated registry)
lib/generated/              AUTO-GENERATED registry, git-ignored
lib/storage.ts              safe namespaced localStorage
proxy.ts                    password gate (Next 16 name for middleware)
public/thumbnails/          <slug>-light.jpg, <slug>-dark.jpg
public/og/                  <slug>.png, <slug>.mp4 (public prototypes only)
scripts/                    registry generator, scaffolder, thumbnails, verify, ship, deploy setup
```

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (regenerates the registry first) |
| `npm run new -- <slug> "Title" "Description" [--motion]` | Scaffold a new prototype folder. `--motion`: a working loop with timeline, PNG and MP4 export |
| `npm run verify -- <slug>` | Lint, type-check and a real-browser check (desktop dark, 375px light, console errors, Randomize, Reset, reload), plus both thumbnails. About 30 s |
| `npm run ship -- <slug>` | "배포해줘" / "올려줘": commit, push to GitHub `main`, put it on the live site, print the link. Without a slug: ships work that is already committed |
| `npm run deploy:setup` | Once, before the first deploy (after `npx vercel login`): link Vercel, connect GitHub, production only, no bot comments, 1-day retention |
| `npm run thumbnails -- <slug> [<slug>...]` | Build, then capture light/dark thumbnails (+ OG for public ones) |
| `npm run thumbnails -- --missing` / `--all` | Only prototypes without thumbnails / every prototype |
| `npm run thumbnails -- <slug> --no-build` | Reuse the current `.next` build |
| `npm run check` | Lint + type-check + production build. For shared code, dependencies or config; a single prototype uses `verify` |
| `npm run registry` | Regenerate `lib/generated/*` (runs automatically before dev/build/lint/typecheck) |

The thumbnail script needs Playwright's Chromium (`npx playwright install chromium`) and uses `ffmpeg` for the OG mp4 if available.

---

## Creating a prototype

Never build a "new prototype" button, form, or API inside the app. Prototypes are created only by agents, like this:

1. **Dev server**: make sure `npm run dev` is running (start it in the background if not) and tell the owner to open http://localhost:3000.
2. **Scaffold**: `npm run new -- <slug> "Title" "One sentence description"`, with `--motion` for anything that moves. Slugs are kebab-case and become the URL `/prototypes/<slug>`. This creates `page.tsx`, `<slug>-app.tsx`, `types.ts`, `data.ts`, `metadata.json`, `HOW_IT_WORKS.md`, `HOW_IT_WORKS.ko.md`.
3. **Build it** following every rule below. Run `npm run dev` and open `/prototypes/<slug>`.
4. **Fill in `metadata.json`** (tags!), **`HOW_IT_WORKS.md`** (every section) and its Korean version **`HOW_IT_WORKS.ko.md`**.
5. **Verify**: stop the dev server first (Next allows one per folder), run `npm run verify -- <slug>` (add `--export` when it has PNG/MP4 buttons, `--still` when its default state rests), then start `npm run dev` again. **Open and look at** `.verify/<slug>-*.png` and both thumbnails. (First time: `npx playwright install chromium`.)
6. **Save**: commit locally (`git add -A -- app/prototypes/<slug> public/thumbnails && git commit -m "Add <Title> prototype"`). Don't push: pushing is part of deploying.
7. **Show it**: give the local link `http://localhost:3000/prototypes/<slug>`. Put it online only when the owner says "배포해줘" / "올려줘" (see Deploying).

Editing an existing prototype is the same loop minus scaffolding: bump `updatedAt`, update `HOW_IT_WORKS.md` and `HOW_IT_WORKS.ko.md`, recapture thumbnails if anything visual changed.

---

## Rules for every prototype

### Metadata
Every prototype has `app/prototypes/<slug>/metadata.json`:

```json
{
  "title": "My Prototype",
  "description": "What it does",
  "tags": ["tag1"],
  "createdAt": "YYYY-MM-DD",
  "updatedAt": "ISO timestamp",
  "hidden": false,
  "public": false
}
```

- **Bump `updatedAt` on every edit** (`date -u +%Y-%m-%dT%H:%M:%S.000Z`). The gallery sorts by it.
- **Tags**: use the group names in `components/gallery/tag-groups.ts` (English, lowercase); every prototype needs at least one. Other tags are searchable but get no filter button. The gallery shows about 12 filters; don't add a group for a single prototype.
- All seven fields are required; the registry generator fails the build on missing or mistyped fields.
- `hidden: true` removes it from the gallery unless "Hidden" is toggled on. It stays reachable by URL.
- `public` stays `false` unless the owner explicitly asks to make **that specific** prototype public. See Privacy.

### Documentation
Every prototype has a `HOW_IT_WORKS.md`, kept current on every change, with these sections:
- **What It Does**: 1–2 sentences
- **Architecture**: ASCII data-flow diagram
- **Frontend** / **API**: bullets on state, shortcuts, responsive behavior, request/response shapes
- **AI Usage** (only if a model is called): model ID, why that model, how it's called, key parameters, system prompt summary, user prompt shape
- **Key Dependencies**, **Component Tree**, **Error Handling**, **File Structure**

`app/prototypes/luma-emitter/HOW_IT_WORKS.md` is the reference example.

Every prototype also has **`HOW_IT_WORKS.ko.md`**, a Korean translation of the same document for the owner (same sections with Korean headings: 하는 일, 구조, 화면(Frontend), API, AI 사용, 주요 의존성, 컴포넌트 트리, 오류 처리, 파일 구조; code, file names and identifiers stay as they are). **Whenever `HOW_IT_WORKS.md` changes, update `HOW_IT_WORKS.ko.md` in the same edit** so the two never drift apart.

### Self-contained and decomposed
- A prototype lives entirely in its own folder and never imports from another prototype. Shared code goes in `components/playground/`, `lib/` or `hooks/` only when at least two prototypes need it.
- API routes live under `app/api/<slug>/`.
- **Never write one giant file.** Keep `page.tsx` thin (~60 lines max; ideally it just renders `<SlugApp />` and exports `metadata`). Split out:
  - `types.ts`: shared types
  - `data.ts`: mock data, constants, control schema, config
  - pure logic files (`simulation.ts`, `search.ts`, `utils.ts`): no React, no DOM, testable alone
  - one file per meaningful UI component, kebab-case and descriptive (`orb-canvas.tsx`, not `Canvas2.tsx`)
- `page.tsx` must render without props: the public route renders the same default export as `<Component />` with no `params`/`searchParams`. Read URL state with `useSearchParams` in a client component if needed (wrap it in `<Suspense>`).

### Design system
- **Prototype UI uses the tool shell, not shadcn.** Panels, controls, buttons and inputs inside a prototype come from `@/components/playground/tool` (`ToolShell`, `ToolControls`, `ToolSection`, `ToolField`, `ToolButton`, `ToolIconButton`, `ToolInput`, `ToolTextarea`, `ToolNumberField`, `ToolSlider`, `ToolChoice`, `ToolColor`, `ToolSwitch`). Its look (hairline sliders with 9px square thumbs, 28px controls, uppercase section titles, translucent surfaces, Inter) is the house style; don't restyle it per prototype and don't mix in `components/ui/` buttons/inputs. Something the shell lacks → add it to `components/playground/tool/` in the same style.
- The gallery and login page use the same tool primitives. `components/ui/` (shadcn) is only for menus, dialogs and toasts outside the tool set.
- Always use design tokens: `bg-background`, `text-foreground`, `bg-card`, `text-card-foreground`, `bg-muted`, `text-muted-foreground`, `bg-primary`, `text-primary-foreground`, `border-border`, `ring-ring`, `text-destructive`, `bg-accent`, `chart-1`…`chart-5`.
- **Never hardcode colors**: no `bg-black`, `text-white`, `bg-zinc-900`, hex/rgb/oklch in classes, or inline color styles. Exception: generated *data* colors drawn on a canvas/SVG (e.g. a hue spectrum) may be computed, and should be tuned per theme.
- **Read the component source in `components/ui/` before using a prop.** This is the Radix "nova" variant; it differs from the docs you remember. Known specifics:
  - `cn` is imported from `@/lib/utils` (which re-exports the `cn` package).
  - `Button` sizes are `default` (h-8), `xs`, `sm`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg`. They are smaller than 44px, so add mobile sizing yourself (see Mobile first).
  - `Toggle`/`ToggleGroup` use Radix (`pressed`/`onPressedChange`, `type="single"`).
  - `Sheet` takes `side`; it needs a `SheetTitle` (use `className="sr-only"` if hidden).

### Clean and minimal by default
- The subject sits alone on the tool shell's stage. No sidebars, split panels, or tab-heavy layouts unless asked: the floating control panel is the one sanctioned side element.
- Build only what was asked. No extra dashboards, charts, stats, settings or "about" views.
- Fewer elements is better; every element must justify its existence. Plain `Badge variant="outline"` over colorful ones. No decorative icons; icons only where they *are* the control.
- Minimal interface copy. Cut captions that restate labels, helper text nobody needed, and marketing tone. No "Welcome to…" headers.

### Tool shell and control panel
Every prototype renders inside `ToolShell`: a full-window dot-grid stage (drag/scroll to pan, ⌘+scroll or toolbar to zoom), a floating 300px control panel (top right; on phones a bottom sheet, see below), a timeline on top for animations, and a toolbar at the bottom (back to gallery, undo/redo, zoom, theme, centre). Tunable parameters (speed, color, size, count…) always go in the panel, never scattered inputs. You get the panel, persistence, Randomize, Reset and undo/redo for free:

```tsx
// data.ts
import { defineControls } from "@/components/playground/controls"
export const CONTROLS = defineControls({
  speed: { type: "number", label: "Speed", min: 0.1, max: 3, step: 0.1, default: 1 },
  trails: { type: "boolean", label: "Trails", default: true },
  palette: { type: "select", label: "Palette", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }], default: "a" },
  tint: { type: "color", label: "Tint", default: "#7c3aed" },          // data color, not UI color
  count: { type: "number", label: "Count", min: 1, max: 5000, default: 100, randomize: false },
})

// <slug>-app.tsx  ("use client")
const controls = useControls(SLUG, CONTROLS)          // typed values, persisted, undoable
const clock = useToolClock({ start: 0 })              // only for animations
return (
  <ToolShell
    title="My Prototype" slug={SLUG} clock={clock} history={controls}
    onRandomize={controls.randomize} onReset={controls.reset}
    panel={<ToolControls controls={controls} />}
    footer={<ToolButton variant="primary" onClick={savePng}><ImageDown /> PNG 저장</ToolButton>}
  >
    <ThingCanvas params={controls.values} clock={clock} />
  </ToolShell>
)
```

- **Phones** (below `md`): a top bar (← 목록, undo/redo, Randomize, fill/fit), the subject covers the screen (`useFitSize` does this, so always size with it; don't clamp a canvas with `max-w`/`max-h`), and one 설정 button opens the sheet: playback row, one tab per `ToolSection`, and a 저장 tab with the `footer`, Reset and theme. Keep section titles short: they are tab labels.
- The panel header has **Randomize** (dice) and **Reset**; pass `onRandomize`/`onReset` that also cover state outside the schema. Mark controls that shouldn't be randomized with `randomize: false`.
- Each `group: "Shape"` becomes a collapsible section with its own reset; `ToolControls closed={["Shape"]}` starts one collapsed. Open/closed choices are remembered per prototype.
- Numbers render as label + typeable value + slider (double-click resets); ≤4 short options as segmented buttons, otherwise a dropdown; consecutive colours pair up in two columns.
- State outside the schema (a colour list, an uploaded image, text) still belongs in the panel:
  - `before` / `after`: extra sections above/below the schema's. Wrap content in `<ToolSection id="…" title="…">`.
  - `slots={{ Shape: <Thing /> }}`: content at the top of a group's section.
  - `controls.replace(partialValues)`: set many values at once (e.g. applying a preset). Undo covers schema values only.
- Exports (PNG, MP4…) go in `footer`; the main one is `variant="primary"`. `saveCanvasPng` from `@/lib/download`.
- **Animations**: create one `useToolClock({ start, duration })` and have the render loop call `clock.advance(dt)` for the time, `clock.setDuration(loopSeconds)` for loops, and redraw when `clock.playing || clock.consumeSeek() || dirty`. The timeline then plays, pauses, steps and scrubs it (Space, ←/→). If time isn't a pure function of `t` (speeds integrated over time) or the piece is pointer-driven, pass `scrub={false}`. It starts paused under reduced motion.
- **Loops whose frames are a pure function of `t`** use the shared parts: `MotionCanvas` (preview), `useMotionExport` + `MotionExportButtons` (PNG and frame-exact MP4; `recordMp4` in `lib/mp4.ts`). Don't copy an `mp4.ts` into a prototype. `--motion` scaffolds all of it.
- **Sizing**: the subject fills the stage area left free by the chrome. Give the canvas wrapper `size-full` and size the canvas with `useFitSize(wrapRef, aspect)`. No borders or rounded corners on the canvas.
- Prototypes that take pointer input on their canvas pass `canvasInput` so dragging there doesn't pan the stage.
- `app/prototypes/luma-emitter/` is the reference for all of this. Don't build your own shell.
- In animation loops, read params through a ref so slider changes apply without restarting the loop (see `app/prototypes/luma-emitter/emitter-canvas.tsx`).

### Mobile first
- Everything must work at **375px** wide. Check it.
- **Tap targets ≥ 44×44px** on mobile. Tool shell components already grow to 44px below `md`. Elsewhere shadcn defaults are 32px, so size up: `className="size-11 sm:size-9"` for icon buttons, `h-11 sm:h-8` for buttons/inputs.
- Icon-only buttons on mobile, labels from `sm:` up: `<Icon /><span className="hidden sm:inline">Label</span>` plus `aria-label`.
- No hover-only interactions. Anything revealed on hover must also be reachable by tap (and visible state uses `active:`/`data-[state]` too).
- Code blocks wrap (global CSS already sets `pre, code { white-space: pre-wrap }`); never cause horizontal page scroll.
- Modals/lightboxes need visible prev/next buttons or swipe on mobile, not only keyboard shortcuts.
- Use `dvh` not `vh` for full-height layouts; respect `env(safe-area-inset-bottom)` for bottom-fixed UI.

### Light and dark mode
- Design dark-first; light mode must also work, purely through tokens.
- Never put a `dark` class on a page or element. The theme is global (`next-themes`, class strategy).
- Use `useTheme().resolvedTheme` only when **behavior** must change by theme (canvas/WebGL colors). For canvas, read token values with `getComputedStyle(document.documentElement).getPropertyValue("--foreground")` and redraw when `resolvedTheme` changes.
- For images that differ by theme, render both and switch with `dark:hidden` / `hidden dark:block`, not JS.

### Motion
- Rows or sections the user adds or removes **animate their height** open and closed. Nothing pops in and makes the page jump.
  - Lists: `<AnimatedList items getKey render />` from `components/playground/animated-list.tsx` animates rows in and out (removed rows stay mounted while they collapse). Items need **stable ids**; put row spacing inside `render` (`pb-2`), not as a flex `gap`.
  - A single section: `<AnimateHeight open={…}>` from `components/playground/animate-height.tsx`.
- Smooth deceleration, no bouncy overshoot: use `ease-smooth` (cubic-bezier(0.22,1,0.36,1)) or `ease-out`, 150–300ms. No spring overshoot.
- Respect `prefers-reduced-motion`: global CSS shortens CSS animations; for JS/canvas animation use `usePrefersReducedMotion()` from `hooks/` (e.g. start paused).
- **Verify animations actually run**: in the browser check `getComputedStyle(el).transitionDuration` / `animationName` while it plays. `animate-in`/`fade-in` classes come from `tw-animate-css` (imported in `globals.css`); utility classes silently do nothing when their CSS isn't imported.

### AI-backed prototypes
- Call models **server-side** in `app/api/<slug>/route.ts`; never expose keys to the client or prefix them `NEXT_PUBLIC_`. Read keys from `process.env` (owner sets them in Vercel).
- Use the Anthropic SDK (`@anthropic-ai/sdk`) and default to the latest capable Claude model unless there's a reason; document the choice under **AI Usage**.
- If a model generates UI or layout, put explicit layout constraints in the system prompt (max columns, no wide tables, mobile width). Defensive CSS is a backup, not the fix.
- Parse JSON from model output defensively: extract the first `{…}` block, `JSON.parse` in try/catch, validate the shape.
- Always wrap API routes in try/catch and return proper status codes (400 bad input, 401/403, 429, 500, 502 upstream failure) with `{ error }` JSON. Show errors in the UI.
- API routes are behind the password gate. A **public** prototype's routes under `/api/<slug>/` are automatically opened by `proxy.ts`; consider abuse (rate limits, input caps) before asking the owner to make one public.

### Storage
- Use `lib/storage.ts` (`readStorage`/`writeStorage`), which wraps every `localStorage` call in try/catch and namespaces keys as `playground:<namespace>:<key>`. Use the prototype slug as the namespace.
- Load on mount (`useEffect`), never during render or server render. Sanitize what you load; stored data may be stale or malformed.

### Thumbnails
- New prototype or any visual change → run `npm run thumbnails -- <slug>` and commit the images **in the same commit**.
- Global style change (tokens, fonts, shell, layout) → `npm run thumbnails -- --all`.
- **Open and look at the captured images before committing.** A stale or broken thumbnail (blank canvas, error page, login page, loading spinner) is worse than none. If the prototype needs time to settle or interaction to look like anything, adjust it so the default state looks good.
- Thumbnails are 960×600 JPEG, captured at desktop width with the tool shell's chrome (panel, timeline, toolbar) hidden. Missing thumbnails show "No preview yet"; they never break the build.

---

## Privacy

- The whole site is behind a password in production (`proxy.ts` + `/login` + `/api/auth`). The password is the `SITE_PASSWORD` env var. Locally (`npm run dev`) there's no gate.
- Every prototype is **private by default**.
- Only make a prototype public when the owner explicitly asks for that specific prototype. Then:
  1. Set `"public": true` and bump `updatedAt`.
  2. Run `npm run thumbnails -- <slug>`. For public prototypes it also captures `public/og/<slug>.png` (1200×630) and `public/og/<slug>.mp4` (5s loop). **Always** commit both, and look at them: they are what people see when the link is shared.
  3. The shareable link is `/p/<slug>` (no back-to-gallery button, no login, proper `og:image` and `og:video`).
- `/p/<unknown-or-private>` returns a real 404 (enforced in `proxy.ts`), never a login redirect, so private names don't leak. Don't weaken this.
- Making a prototype private again: set `"public": false` and delete its `public/og/<slug>.*` files.

---

## Workflow

- Work locally. Keep `npm run dev` running so the owner sees every change at http://localhost:3000 right away.
- Before finishing a prototype, `npm run verify -- <slug>` must pass. Changes to shared code, dependencies or config also need `npm run check`: nothing else builds before the live site.
- After each finished change: commit on `main`, so nothing is lost and mistakes can be undone ("되돌려줘" → `git revert` the last commit(s), never a force-push or reset; if it was already online, ship again). No branches or pull requests.
- Push only through `npm run ship`: with Vercel connected to GitHub, every push to `main` is a deploy.
- No `origin` yet (GitHub skipped during setup)? Commit locally and offer "GitHub 연결해줘" once; the steps are in README.md → setup steps 6–10. On macOS check `xcode-select -p` before calling `git` (without developer tools any `git` command pops up an install dialog). Never force anything that loses the owner's work.
- End every task with the link to what changed: local `http://localhost:3000/prototypes/<slug>`, plus `<PRODUCTION_URL>/prototypes/<slug>` once it has been deployed.
- **When something goes wrong and gets fixed, add the lesson to "Lessons learned" below**, so it never happens again. This file should grow.

## Deploying (when the owner says "배포해줘" / "올려줘" / "deploy")

Production only, on the free Hobby plan: no pull requests, no preview deployments, no Vercel bot comments (GitHub emails each one), deployments kept 1 day (otherwise the free storage fills up). `npm run deploy:setup` sets all of that through the Vercel CLI; never send the owner to the Vercel dashboard for it. Run every command non-interactively and explain each browser step in plain words.

**First time only**
1. **Password**: the site is private behind `SITE_PASSWORD`. Ask the owner for a password (the one visitors will type). Never write it into any file or commit.
2. **Log in**: run `npx vercel login` in the background. It prints a link (and maybe a code); show it, ask the owner to open it and sign up / log in (email or "Continue with GitHub"), then wait for it to finish. `npx vercel whoami` confirms it.
3. **Set up**: `npm run deploy:setup`. It links this folder to a Vercel project and connects the GitHub repo (pushes to `main` then deploy). If connecting GitHub fails (the Vercel GitHub app isn't installed), that's fine: `ship` uploads from this folder instead. Say once that "Continue with GitHub" on vercel.com → Settings → Git can connect it later.
4. **Set the password**: `printf '%s' "<password>" | npx vercel env add SITE_PASSWORD production`. To change it later: `npx vercel env rm SITE_PASSWORD production --yes` first, then ship again.

**Every deploy**
5. `npm run ship -- <slug>` (or `npm run ship` for already committed work). It commits, rebases onto `origin/main`, pushes, waits for Vercel (or uploads the committed files when GitHub isn't connected) and prints the live link. The first time it also writes `PRODUCTION_URL` into `lib/site-config.ts` and commits it.
6. Tell the owner the link (`<PRODUCTION_URL>/prototypes/<slug>`) and that it asks for the password they chose. Share the short production domain, never a long per-deployment URL: Vercel's Deployment Protection puts its own login on those.

A failed Vercel build keeps the previous version live: fix it and ship again.

### Verify before you finish
`npm run verify` covers: opens at 1280px (dark) and 375px (light), no console errors, no horizontal scroll, animation and pause, Randomize, reload persistence, Reset, thumbnails. You still do what it can't:
- Look at the screenshots and thumbnails. Is it the right picture?
- Move each new control to both ends.
- Custom UI outside the tool shell: check it at 375px and in both themes.

---

## Lessons learned

Add an entry whenever something broke and was fixed. Newest first.

- **On the Windows PC, `python` is the Microsoft Store stub.** A `python - <<EOF` edit script printed only "Python" and changed nothing, so a commit went out without its HOW_IT_WORKS/metadata update. Use `node` (or the Edit/Write tools) for scripted edits, and grep for the new text before committing.

- **A video that an export seeks frame by frame needs short GOPs.** Luma Emitter's MP4 export seeks its source video once per frame; with ffmpeg's default keyframe interval (250) every seek decoded from far back (~130 ms), so `verify --export` timed out with no file. Encode such assets with `-g 10 -keyint_min 10 -sc_threshold 0` (~15 ms per seek).

- **Another chat's `npm run dev` already holds this folder.** A second dev server exits ("Another next dev server is already running"), and so would `verify`'s own. Don't kill the other chat's server: run `npm run verify -- <slug> --url=http://localhost:3000` to test against the running one.
- **Windows: scripts couldn't start `npx`/`npm`, the test browser, or stop their servers.** `spawn("npx")` fails without a shell on Windows (`cmdFor` in `scripts/workflow.ts` runs npm's JS entry through node); Playwright's Chromium failed with "side-by-side configuration is incorrect" (`launchBrowser` in `scripts/browser.ts` falls back to Microsoft Edge); and `process.kill(-pid)` doesn't exist on Windows, so `verify` hung forever after finishing (`stopServer` uses `taskkill /T`). Use those helpers for any new script that spawns.
- **Vercel's `<project>-<team>.vercel.app` alias shows Vercel's own login,** not our password page. `productionUrl` prefers the project's own domains (`/v9/projects/<id>/domains`).
- **A poster whose aspect is wider than a phone gets its sides cropped** by the tool shell's phone fill mode. Tall pieces (9:16) fill a phone cleanly; check the 375px screenshot for cut-off words.

- **Previews and bot comments overwhelmed a free Vercel account.** With a preview per push and 30-day retention, 230 deployments (7.8 GB) piled up in 3 days, and `vercel[bot]` comments on every pull request arrived as email. This starter deploys production only, without pull requests or comments, and keeps deployments 1 day (`npm run deploy:setup`). Don't open pull requests or re-enable previews.
- **A shader hash on regular grid positions can return exactly 0,** so `step(hash, 0.)` hides a few particles even when the effect is off. Clamp it (`max(h, .002)`) and look at the frame where the amount is 0. Flakes that all change size together show the grid; give each its own threshold.
- **Stop the existing dev server before running `verify`.** Next.js locks the development directory to one server even when the verification server uses another port.
- **Never measure text on the canvas you are drawing on.** In Thermal Type a width helper resized the shared scratch canvas mid-draw, which cleared it: Hangul and uploaded fonts never melted, with no error. Test fallback characters, not only the default text.
- **Thumbnails are taken about 5 s after the page opens.** A looping piece with an entrance and an exit can be caught closing; choose `START_TIME` and the loop length so that `START_TIME + 5` is inside the part worth seeing.
- **Compare the subject, not the screen, to test motion.** An element screenshot includes whatever overlaps it, so the timeline's running clock made a frozen canvas pass "animation runs". `verify` hides the chrome while comparing. Break the thing on purpose once to see a new check fail.
- **Canvas video needs a final captured frame.** MediaRecorder can end the file at the timestamp of the last drawn frame, shortening low-FPS recordings. Draw the loop-start frame at the end and verify decoded duration as well as file creation.
- **MediaPipe logs an INFO line through `console.error`** when a model is created. Load models only when needed (not in the default state), or `verify` fails on console errors.
- **Thumbnails of WebGPU prototypes need full Chromium.** Playwright's default headless shell has no GPU adapter, so the capture showed the "unsupported" message. `capture-thumbnails.ts` launches `channel: "chromium"` with `--enable-unsafe-webgpu`. WebGPU types come from `@webgpu/types` via a `/// <reference>` in the renderer file.
- **Don't name a helper `layout.ts` inside a prototype folder.** `layout`, `page`, `loading`, `error`, `template`, `default` and `route` are Next file conventions; a pure-logic `layout.ts` is treated as a route layout and fails the type check. Use a specific name such as `word-layout.ts`.
- **Control schema values are readonly.** For a randomized partial update built incrementally, use a mutable mapped type before passing the result to `controls.replace`.
- **Paused type animations need a visible reset frame.** When reduced motion pauses a timeline, resetting words or image mode must draw a visible held frame rather than the blank lead-in; check the reduced-motion page after asynchronous source updates.
- **Webpack fallback builds omit Tailwind styling.** This project configures Tailwind through the Turbopack loader in `next.config.ts`; `next build --webpack` can compile but its CSS is incomplete. Do not capture thumbnails from that build. If local Turbopack cannot bind its helper port, verify layout and capture thumbnails from `next dev`, then confirm the Vercel Turbopack deployment.
- **Vercel blocks deploys whose commit author isn't a GitHub account.** The first deploy failed with "couldn't find a Git account for the commit author" because commits were authored with the Mac's default local address. Setup sets the GitHub noreply address (README step 9); in a new environment check `git config user.email` and set it the same way. A blocked deploy shows as `BLOCKED` in Vercel, not as a failed build.

- **Porting a skill-made tool must keep its UI.** Tools from the creative-reference-engine skill ship with a Toolcraft-style shell; porting them into a generic shadcn panel loses that design. The playground now *is* that shell (`ToolShell`): port only the engine/renderer and map its params to `defineControls`, keeping groups, order and export buttons. Map skill features: `params[].group` → `group`, timeline/`duration` → `useToolClock` + `setDuration`, `canvasInput` → `canvasInput`, export buttons → `footer`.
- **Changing `app/prototypes/layout.tsx` may need a dev-server restart.** After the header was removed, Turbopack kept serving the old layout until `npm run dev` was restarted.

- **Deleting a prototype while `npm run dev` runs leaves stale route types.** `npm run typecheck` then fails with "Cannot find module '…/app/prototypes/<deleted>/page.js'" from `.next/dev/types/validator.ts`. It's a local artifact, not a repo problem: `rm -rf .next/dev/types` and re-run. Also check the exit code of `npm run check` itself; piping it through `grep`/`tail` hides a failure.

- **Reuse row ids when replacing list data.** Loading saved colours gave every row a new id, so `AnimatedList` collapsed the old rows and expanded new ones on every page load. When data is reloaded, randomized or replaced (presets), keep existing ids by position so rows update in place; only genuinely added/removed rows should animate.
- **The browser pane throttles `requestAnimationFrame`** (~1 frame/s when not focused). Animations that wait a frame (like `AnimatedList` opening a new row) look stuck when you measure right away; wait a couple of seconds before concluding something is broken.
- **Preview links asking for a Vercel login is Vercel's Deployment Protection, not our password gate.** Previews have "Vercel Authentication" on by default, so only logged-in team members can open them. The site already has its own `SITE_PASSWORD` gate; share the production domain instead, or turn it off in Vercel → <project> → Settings → Deployment Protection. Nothing in the repo controls this.
- **Don't persist state from an effect that also runs on mount.** A "save whenever values change" effect raced the "load on mount" effect and wrote defaults over the stored values (Strict Mode made it reliable). Write storage in the change handlers instead (see `use-controls.ts`).
- **setState updaters must be pure.** Strict Mode calls them twice; `Math.random()` inside one made Randomize show one result and store another. Compute the next value first, then `setState(next)`.

- **Next 16 renamed `middleware.ts` to `proxy.ts`** (export `proxy`). Don't create `middleware.ts`.
- **Cache Components is on.** Dynamic routes with `generateStaticParams` must return at least one param (use a `__none__` placeholder that 404s). `dynamicParams` and `runtime` segment exports fail the build. Server components can't read uncached async data outside `<Suspense>`; keep prototype pages client-side (`"use client"` app component) unless you need otherwise, and read `node_modules/next/dist/docs/01-app/02-guides/migrating-to-cache-components.md` before writing server data fetching.
- **`notFound()` after awaiting params streams a 200** under Partial Prerendering. Status-code-sensitive 404s (like `/p/<slug>`) are enforced in `proxy.ts` instead.
- **`PageProps<"/route">` / `LayoutProps` types come from `next typegen`.** `npm run typecheck` runs it; plain `tsc` before a build fails with "does not satisfy the constraint".
- **The prototype registry is generated** (`lib/generated/`, git-ignored, rebuilt before dev/build/lint/typecheck). A new folder doesn't show up in a running dev server until you rerun `npm run registry` (or restart dev). Never commit generated files: parallel PRs would conflict.
- **Next resolves OG image URLs against `metadataBase` but not OG video URLs**; pass videos through `absoluteUrl()` from `lib/site.ts`.
- **shadcn nova components are 32px tall**: always add mobile tap-target sizing.
- **Canvas trails** made by painting the background at low alpha leave a faint ghost in light mode (8-bit rounding). Acceptable for sketches; for clean trails, periodically clear fully or use an offscreen buffer.
