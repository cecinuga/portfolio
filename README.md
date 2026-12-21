# Matteo Marchetti — Portfolio

Portfolio of Matteo Marchetti, drawn as a set of ukiyo-e woodblock prints: every page opens with its own landscape, and the content follows on plain paper. React 19 + TypeScript + Vite, frontend only, deployable on Firebase Hosting.

## Quick start

```bash
npm install
npm run dev        # dev server
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
```

## Configuration

Everything is driven by the global config file **`src/config/site.config.json`**:

- `site` — title, tagline, hero boot-log lines
- `pages` — header menu entries (label + route)
- `socials` — social links, flaticon icon URLs and attributions
- `github.repositories` — list of `owner/repo` shown on **My Projects** (READMEs are fetched at runtime from GitHub; first `readmePreviewLines` lines are shown with a "... continue" link)
- `about`, `experiments`, `blog` — page content
- `resume.path` — where the Resume is fetched from at runtime

### Highlighting experiments

Add `"highlighted": true` to any entry in `experiments`:

```json
{
  "id": "EXP-001",
  "title": "Full Factorial Experiment",
  "status": "ARCHIVED",
  "description": "The training scaling law of recurrent networks",
  "highlighted": true,
  "link": { "github": "https://github.com/…" }
}
```

Highlighted experiments come first on the Experiments page, each on a large card of its own; the others keep their order. Leave the flag out (or set it to `false`) for a regular card. One or two highlights work best.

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

## Themes

Light (day print) and dark (night print) themes, toggled from the header, persisted in `localStorage`. The colours of both are CSS variables at the top of `src/styles/global.css`.

## Prints

The landscapes are layered SVG cut-outs that tilt slightly with the pointer and the scroll, and hold still for visitors who prefer reduced motion. To give a new page its own print:

1. Add a scene to `src/components/print/scenes.ts`: a name in `SceneName`, and its planes from back to front in `SCENES`. The drawings to pick from are the keys of `ART` in `src/components/print/art.ts`.
2. Pass it to the page heading: `<PageHeader kicker="…" title="…" print="yourScene" />`.

## Deploy on Firebase

```bash
npm install -g firebase-tools
firebase login
# set your project id in .firebaserc, then:
npm run deploy
```

`firebase.json` serves `dist/` with an SPA rewrite to `index.html`.
