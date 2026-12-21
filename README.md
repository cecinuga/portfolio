# Matteo Marchetti — Portfolio

Personal portfolio with a 3D city behind it. The city is a loss surface: tower heights are the values of a function being minimised, and every light dropped on it runs real gradient descent (SGD with momentum) down to a minimum. React 19 + TypeScript + Vite + three.js, frontend only, deployable on Firebase Hosting.

## Quick start

```bash
npm install
npm run dev        # dev server
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
```

## Configuration

Everything is driven by the global config file **`src/config/site.config.json`**:

- `site` — title, tagline, kicker and the "right now" facts
- `pages` — header menu entries (label + route)
- `socials` — social links
- `github.repositories` — list of `owner/repo` shown on **My Projects** (READMEs are fetched at runtime from GitHub; first `readmePreviewLines` lines are shown with a "... continue" link)
- `about`, `experiments`, `blog` — page content; `about.skills` are also the rooftop signs of the city
- `resume.path` — where the Resume is fetched from at runtime

### Highlight an experiment

Add `"highlighted": true` to its entry in `experiments`. It moves to the top of the page as a full-width plate; leave the flag out for a normal card. One or two is right.

```json
{
  "id": "EXP-001",
  "title": "Full Factorial Experiment",
  "status": "ARCHIVED",
  "description": "The training scaling law of recurrent networks",
  "link": { "github": "https://github.com/cecinuga/thorcino/tree/main/examples/recurrent/scaling_law" },
  "highlighted": true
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

## Design

The design system is called Gradient City. Colours, spacing and fonts are tokens in `src/styles/tokens.css`; the 3D scene is in `src/city/` and reads its colours from the same file. `three` is loaded after the page is readable, holds still for visitors who prefer reduced motion, and falls back to a plain sky without WebGL.

Fonts are Tektur (titles), Saira (text) and Sometype Mono (ids, code), from Google Fonts.

Night (dark, the default) and day (light) themes are toggled from the header and persisted in `localStorage`.

## Deploy on Firebase

```bash
npm install -g firebase-tools
firebase login
# set your project id in .firebaserc, then:
npm run deploy
```

`firebase.json` serves `dist/` with an SPA rewrite to `index.html`.
