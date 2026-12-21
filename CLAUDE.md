# CLAUDE.md

System prompt / operating guide for this project. Read this before making changes.

## Purpose

This is the personal portfolio of Matteo Marchetti — a software engineer focused
on machine learning, deep learning and neural networks. It presents a profile,
work experience, projects, experiments and a blog through a single-page
application dressed in the **Gradient City** design system: a cyberpunk 3D city
whose tower heights are a loss surface, with optimizers descending through it.

Two design principles drive the whole codebase:

1. **Frontend only.** There is no backend and no authentication. All dynamic
   content is fetched at runtime directly from public sources (GitHub raw READMEs,
   a static Resume file).
2. **Config-driven.** Nearly all displayed content — site copy, menu, socials,
   about text, experiments, blog entries, which GitHub repos to feature — lives in
   a single JSON config so the site can be re-skinned without touching components.

## Tech stack

- **Language:** TypeScript (~5.8), strict.
- **UI:** React 19 (`react`, `react-dom`).
- **Routing:** `react-router-dom` v7 (`BrowserRouter`, client-side routes).
- **Build tool:** Vite 6 with `@vitejs/plugin-react`. Build = `tsc -b && vite build`.
- **3D:** `three`, used only by `src/city/` and loaded as its own lazy chunk.
- **Styling:** Plain CSS in `src/styles/` (`tokens.css`, `global.css`,
  `components.css`); theming via a `data-theme` attribute on `<html>` (dark/light).
- **Fonts:** Tektur, Saira and Sometype Mono, from Google Fonts (`index.html`).
- **Hosting/deploy:** Firebase Hosting. `npm run deploy` runs the build then
  `firebase deploy`. SPA rewrites all routes to `/index.html` (see `firebase.json`).
- **No state library, no CSS framework, no test runner** are currently configured.

### Commands

```bash
npm run dev        # Vite dev server
npm run build      # type-check (tsc -b) + production build into dist/
npm run preview    # serve the production build locally
npm run deploy     # build + firebase deploy
```

## Design system: Gradient City

Rules to keep when touching the UI:

- **The spectacle stays in the stage.** One city per page, at the top. Only the
  kicker, the title and one short line sit on it; everything below is flat and
  made for reading.
- **Use tokens, never raw colours.** All of them are in `src/styles/tokens.css`,
  once per theme. The 3D scene reads the `city-*` and `sky-*` ones from there, so
  changing a token repaints the city too.
- **`signal` (yellow) is a fill, with `on-signal` text on it**, never text on a
  light ground. It is rationed: active tab, kicker, resume button, the "right
  now" label, highlighted experiments. `ice` is for links and information,
  `flare` for errors.
- **Type:** Tektur for names and titles, Saira for anything read as prose,
  Sometype Mono for machine data only (ids, repository paths, status, code).
  Nothing under 13px.
- **Shape:** no rounded corners, no shadows. Objects take the `cut` class, which
  draws the fill (`--face`), outline (`--line`) and cut corner (`--cut`). It clips,
  so a focus ring on such an object has to sit inside its edge.
- **Motion** happens once or slowly, and never under `prefers-reduced-motion`.

## Software architecture

### Config layer (`src/config/`)

- `site.config.json` — the single source of truth for all site content.
- `index.ts` — typed accessor. Imports the JSON, declares the `SiteConfig`
  interface (and sub-interfaces: `SocialLink`, `PageLink`, `ExperimentEntry`,
  `BlogEntry`, …) and exports a typed `config` object. **Add new content types by
  extending these interfaces and the JSON together.**

### Routing / shell (`src/App.tsx`, `src/main.tsx`)

`App` wraps everything in `ThemeProvider` → `BrowserRouter`, renders the city
stage once behind a persistent `Header` / `Footer`, and maps routes to page
components: `/` `/experiments` `/experiments/:slug` `/projects` `/experience`
`/blog`. The first path segment also picks the camera position.

### City (`src/city/`)

- `lossSurface.ts` — the maths: the loss function, its gradient and SGD with
  momentum. No rendering.
- `cityScene.ts` — the three.js scene built from it. Framework-free; the only
  file that imports `three`.
- `CityStage.tsx` — the React wrapper: imports the scene lazily, holds one camera
  pose per page (`CITY_POSES`) and pauses it off screen. It stays mounted across
  routes, so changing page flies the camera. A new page needs a pose here. With
  reduced motion it is a still picture; without WebGL it is a plain sky.

### Pages (`src/pages/`)

One component per route (`Home`, `Experiments`, `Experiment`, `Projects`,
`WorkExperience`, `Blog`). Pages compose presentational components and read from
`config` and/or the data hooks.

### Components (`src/components/`)

Presentational, reusable building blocks: `Header`, `Footer`, `NavMenu`,
`PageHeader`, `Panel`, `Timeline`, `ReadmePreview`, `SocialBar`, `SocialIcon`,
`StateLine`, `StatusTag`, `ThemeToggle`. Keep them dumb — data fetching lives in
hooks, content lives in config.

### Data hooks (`src/hooks/`)

- `useAsync.ts` — generic primitive: runs an async loader once per `key` and
  tracks `{ data, loading, error }`. All runtime fetching goes through it.
- `useRepoReadmes.ts` — loads README previews for the repos listed in
  `config.github.repositories`.
- `useResume.ts` — loads and parses the Resume from `config.resume.path`.

### Utilities (`src/utils/`)

- `github.ts` — fetches repo READMEs at runtime from
  `raw.githubusercontent.com` (tries `HEAD`/`main`/`master`, several README
  filenames), lifts the title out and cuts the rest to a preview. Chosen over the
  GitHub API to avoid rate limits and auth.
- `markdown.ts` — renders README markdown, KaTeX included, to sanitized HTML.
- `resumeParser.ts` — fetches and parses the plain-text Resume.

### Theme (`src/theme/ThemeContext.tsx`)

Context provider holding `theme` (`'dark' | 'light'`) + `toggleTheme`. Persists to
`localStorage` (`portfolio-theme`, default dark) and reflects the current theme via
`document.documentElement.dataset.theme`, which CSS keys off.

### Resume delivery (`vite.config.ts`)

The Resume lives at the **repository root** as `Resume.txt` (a project
requirement). A custom Vite plugin (`serveRootResume`) serves it at `/Resume.txt`
in dev and copies it into `dist/` at build time so the deployed site can fetch it
at runtime. `Resume.txt` and the config content are placeholders meant to be
replaced with real data.

### Highlighted experiments

An entry in `experiments` with the optional flag `"highlighted": true` moves to
the top of the list as a full-width yellow plate. Use it on one or two: at three,
none stands out.

```json
{ "id": "EXP-001", "title": "Full Factorial Experiment", "highlighted": true }
```

(plus the usual `status`, `description` and `link`).

## Conventions & guidance

- **Change content in `site.config.json`, not in components.** If content isn't
  yet configurable, prefer adding a config field over hardcoding.
- Keep components presentational; put fetching in a hook built on `useAsync`.
- Everything runs client-side — never assume a backend, secrets, or auth.
- UI copy is first person, plain and short, in sentence case ("Small research
  studies from my lab time."). No fake terminal output or invented technical detail.
- After changes, verify with `npm run build` (it type-checks) before deploying.
