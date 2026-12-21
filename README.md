# Portfolio

Portfolio of Matteo Marchetti, styled after the desktop computers of the seventies. A 3D one on the home page trains a small neural network live. React 19 + TypeScript + Vite + three.js, frontend only, deployable on Firebase Hosting.

## Quick start

```bash
npm install
npm run dev        # dev server
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
```

## Configuration

Everything is driven by the global config file **`src/config/site.config.json`**:

- `site` — title, tagline, hero kicker, "Right now" facts, and the caption and button of the 3D computer
- `pages` — header menu entries (label + route)
- `socials` — social links, flaticon icon URLs and attributions
- `github.repositories` — list of `owner/repo` shown on **My Projects** (READMEs are fetched at runtime from GitHub; first `readmePreviewLines` lines are shown with a "... continue" link)
- `about`, `experiments`, `blog` — page content
- `resume.path` — where the Resume is fetched from at runtime

To highlight an experiment, add `"highlighted": true` to its entry. It moves to the top of the Experiments page on a larger card:

```json
{
  "id": "EXP-001",
  "title": "Full Factorial Experiment",
  "status": "ARCHIVED",
  "description": "The training scaling law of recurrent networks",
  "highlighted": true,
  "link": { "github": "https://github.com/..." }
}
```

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

Light and dark themes, toggled from the header, persisted in `localStorage`.

## Deploy on Firebase

```bash
npm install -g firebase-tools
firebase login
# set your project id in .firebaserc, then:
npm run deploy
```

`firebase.json` serves `dist/` with an SPA rewrite to `index.html`.
