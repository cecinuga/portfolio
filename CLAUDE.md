# CLAUDE.md

System prompt / operating guide for this project. Read this before making changes.

## Purpose

This is the personal portfolio of Matteo Marchetti — a software engineer focused
on machine learning, deep learning and neural networks. It presents a profile,
work experience, projects, experiments and a blog through a single-page
application that visitors can see in three design systems: **CyberPunk** (the
default), **Ukiyo-e** and **Retro**. A switcher in the header changes between them.

Three design principles drive the whole codebase:

1. **Frontend only.** There is no backend and no authentication. All dynamic
   content is fetched at runtime directly from public sources (GitHub raw READMEs,
   a static Resume file).
2. **Config-driven.** Nearly all displayed content — site copy, menu, socials,
   about text, experiments, blog entries, which GitHub repos to feature — lives in
   a single JSON config so the site can be re-skinned without touching components.
3. **One site, three designs.** Pages, routes, data and tracking exist once. A
   design is a small kit of components plus one stylesheet, and a visitor only
   downloads the one on screen.

## Tech stack

- **Language:** TypeScript (~5.8), strict.
- **UI:** React 19 (`react`, `react-dom`).
- **Routing:** `react-router-dom` v7 (`BrowserRouter`, client-side routes).
- **Build tool:** Vite 6 with `@vitejs/plugin-react`. Build = `tsc -b && vite build`.
- **Styling:** Plain CSS, one bundle per design (`src/designs/<id>/styles/`) on top of
  `src/styles/shared.css`. `<html>` carries `data-design` and `data-theme` (dark/light).
- **3D:** plain WebGL2 through the thin layer in `src/gl/`. There is no 3D engine.
- **WebAssembly:** the network that trains on the Retro machine is Rust (`wasm/network`).
  The compiled modules are committed, so building the site only needs Node.
- **Hosting/deploy:** Firebase Hosting. `npm run deploy` runs the build then
  `firebase deploy`. SPA rewrites all routes to `/index.html` (see `firebase.json`).
- **No state library, no CSS framework, no test runner** are currently configured for
  the site. The Rust crate has tests (`cargo test`).

### Commands

```bash
npm run dev        # Vite dev server
npm run build      # type-check (tsc -b) + production build into dist/
npm run build:wasm # test and compile wasm/network (Rust, wasm32-unknown-unknown)
npm run preview    # serve the production build locally
npm run deploy     # build + firebase deploy
```

## Software architecture

### Config layer (`src/config/`)

- `site.config.json` — the single source of truth for all site content.
- `index.ts` — typed accessor. Imports the JSON, declares the `SiteConfig`
  interface (and sub-interfaces: `SocialLink`, `PageLink`, `ExperimentEntry`,
  `BlogEntry`, …) and exports a typed `config` object. **Add new content types by
  extending these interfaces and the JSON together.**

### Routing / shell (`src/App.tsx`, `src/main.tsx`)

`main.tsx` loads the saved design, applies it and only then renders. `App` wraps
everything in `AppearanceProvider` → `BrowserRouter`, renders the design's `Stage`,
a persistent `Header` / `Footer`, and maps routes to page components:
`/` `/experiments` `/experiments/:slug` `/projects` `/experience` `/blog`.

### Designs (`src/designs/`)

- `types.ts` — `DesignKit`, what a design supplies: `Hero`, `PageHeader`,
  `TimelineItem`, `ExperimentCards`, `ThemeToggle`, its fonts, optionally a `Stage`
  behind the whole app, and `prepare(view)`, which fetches the scenery of a page.
- `cyberpunk/`, `ukiyo-e/`, `retro/` — the kits. Each is a chunk of its own. Everything
  a kit does not supply is shared markup, drawn differently by the design's CSS, so the
  three stylesheets use the same class names and **only one is active at a time**.
- `loader.ts` — downloads a design (script, stylesheet, fonts) once and puts it on the
  document.
- `AppearanceContext.tsx` — active design and theme, `setDesign`, `toggleTheme`. A switch
  waits until the new design is complete, then swaps it in one frame inside a view
  transition. `data-switched` on `<html>` turns off entrance animations after a switch.
- `boot.ts` — inlined into `index.html` by `vite.config.ts`. Picks the saved design before
  anything is drawn and preloads its files. It can't import anything.
- `preferences.ts` — `localStorage` keys `portfolio-design` and `portfolio-theme-choice`.
  Without an explicit theme choice each design opens in its own default theme.

Scenery worth knowing: `cyberpunk/city/` (a loss surface as a city, with an optimizer
walking down it), `ukiyo-e/print/` (layers of SVG moved by CSS), `retro/machine/` (a
computer that trains a real network). `room.txt` there is the light the machine
reflects, baked by `tools/bake-room.html`.

**To add a design:** a folder with a `kit` and `styles/index.css`, an entry in
`designs.options` of the config, one in `SOURCES` of `loader.ts` and in `DesignId`, and
an emblem in `DesignEmblem.tsx`.

### Pages (`src/pages/`)

One component per route (`Home`, `Experiments`, `Experiment`, `Projects`,
`WorkExperience`, `Blog`). Pages compose presentational components, take the parts that
differ from `useKit()`, and read from `config` and/or the data hooks.

### Components (`src/components/`)

Presentational, reusable building blocks shared by the designs: `Header`,
`DesignSwitcher`, `NavMenu`, `Panel`, `Timeline`, `ReadmePreview`, `MarkdownView`,
`ExperimentDetails`, `StatusTag`, … Keep them dumb — data fetching lives in hooks,
content lives in config.

### Data hooks (`src/hooks/`)

- `useAsync.ts` — generic primitive: runs an async loader once per `key`, keeps the
  result for the next mount and tracks `{ data, loading, error }`. All runtime fetching
  goes through it.
- `useRepoReadmes.ts` / `useExperimentReadme.ts` — READMEs of repositories and experiments.
- `useResume.ts` — loads and parses the Resume from `config.resume.path`.

### Utilities (`src/utils/`)

- `github.ts` — fetches repo READMEs at runtime from
  `raw.githubusercontent.com` (tries `HEAD`/`main`/`master`, several README
  filenames), strips markdown to plain text, extracts the first
  image. Chosen over the GitHub API to avoid rate limits and auth.
- `resumeParser.ts` — fetches and parses the plain-text Resume.
- `markdown.ts`, `math.ts`, `analytics.ts` — each loads its library (marked, KaTeX,
  Firebase) in a chunk of its own, when a page first needs it.
- `once.ts` — `once(load)`: something loaded a single time; `useOnce` reads it.

### 3D (`src/gl/`)

`context.ts` opens WebGL2 on a canvas, compiles programs and frees everything in
`dispose()`; `useGpu.ts` rebuilds a scene after the browser took the GPU away. Both
scenes sleep while off screen, and give their context back when the design changes.

### Resume delivery (`vite.config.ts`)

The Resume lives at the **repository root** as `Resume.txt` (a project
requirement). A custom Vite plugin (`serveRootResume`) serves it at `/Resume.txt`
in dev and copies it into `dist/` at build time so the deployed site can fetch it
at runtime. `Resume.txt` and the config content are placeholders meant to be
replaced with real data.

## Conventions & guidance

- **Change content in `site.config.json`, not in components.** If content isn't
  yet configurable, prefer adding a config field over hardcoding.
- Keep components presentational; put fetching in a hook built on `useAsync`.
- Everything runs client-side — never assume a backend, secrets, or auth.
- A change to shared markup shows in three designs times two themes: look at all six.
- Keep the first load small: no library in the main chunk that a first visit does not
  use, and nothing of a design outside its folder.
- After changes, verify with `npm run build` (it type-checks) before deploying.
