# Portfolio

Portfolio of Matteo Marchetti in three design systems, CyberPunk, Ukiyo-e and Retro, that visitors switch from the header. React 19 + TypeScript + Vite, with plain WebGL2 for the 3D and a bit of Rust compiled to WebAssembly. Frontend only, deployable on Firebase Hosting.

## Quick start

```bash
npm install
npm run dev        # dev server
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
npm run build:wasm # only after changing wasm/network: needs Rust with the wasm32-unknown-unknown target
```

## Configuration

Everything is driven by the global config file **`src/config/site.config.json`**:

- `designs` — the design systems in the header menu: name, note, default theme, and which one a first visit gets
- `site` — title, tagline, short facts of the home page, words around the Retro machine
- `pages` — header menu entries (label + route)
- `socials` — social links, flaticon icon URLs and attributions
- `github.repositories` — list of `owner/repo` shown on **My Projects** (READMEs are fetched at runtime from GitHub; first `readmePreviewLines` lines are shown with a "... continue" link)
- `about`, `experiments`, `blog` — page content
- `resume.path` — where the Resume is fetched from at runtime

## Resume

**Work Experience** parses **`Resume.txt` at the repository root** at runtime (`src/utils/resumeParser.ts`). Replace the sample file with your own, keeping the standard layout:

```
Name
Headline
contact | contact | contact

EXPERIENCE
Title | Company | Jan 2024 - Present
- bullet
```

A Vite plugin serves it in dev and copies it into `dist/` at build time.

## Design systems and themes

Each design lives in `src/designs/<id>/`: a few components, one stylesheet and its fonts. A visit downloads only the design on screen; reaching for the menu fetches the others, so that the switch itself has nothing to wait for. Every design has a dark and a light theme. Both choices are kept in `localStorage`.

## Deploy on Firebase

```bash
npm install -g firebase-tools
firebase login
# set your project id in .firebaserc, then:
npm run deploy
```

`firebase.json` serves `dist/` with an SPA rewrite to `index.html`.
