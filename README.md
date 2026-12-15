# LumiDex

A picture encyclopedia for **Lumi Master** — browse all 364 Lumi with their
skills, evolutions, teams, type chart, and where to find them. Built from the
game's own extracted data and art (vibstream tables, version 2.0.0).

Built with [Vite](https://vite.dev/) + [React](https://react.dev/) (plain
JavaScript, no TypeScript). The site is a fully static single-page app, so it
can be hosted anywhere that serves static files — including GitHub Pages, with
no server or build step at runtime.

## Run locally

```bash
npm install
npm run dev      # dev server, usually http://localhost:5173
npm run build    # production build into dist/
npm run preview  # serve the production build locally
```

Requirements: Node.js 20+ and npm.

## Project layout

```
lumidex/
├── public/assets/        # real game art (copied, not generated)
│   ├── avatar/           # 364 Lumi portraits
│   ├── ca/               # 364 full-body card artworks
│   ├── element/          # 17 element icons
│   ├── element_bg/       # 17 element background circles
│   ├── skill_icon/       # 305 skill icons
│   └── trainer_skill/    # 5 trainer skill icons
├── src/
│   ├── data/lumi.json    # all Lumi data (364 entries, English only)
│   ├── App.jsx           # the whole app: list, detail, type chart
│   ├── index.css         # Cozy Fantasy Encyclopedia styling + Dusk theme
│   └── main.jsx          # React entry point
├── .github/workflows/deploy.yml   # GitHub Pages deploy workflow
└── vite.config.js        # base: './' — works on user and project pages
```

## Data

`src/data/lumi.json` is the extracted 2.0.0 dataset: 364 Lumi, 17 elements,
the type chart (1.6× / 1.0× / 0.625×, no immunity), 591 official recommended
teams, and per-Lumi acquisition data (spin/gacha, Pokedex completion, wild
catch, evolution, season-limited). Nothing in the app is invented — if a
source is not in the data, the page says so honestly.

## Deploy to GitHub Pages

### Option A — GitHub Actions (recommended)

1. Create a GitHub repo and push this project to it (`main` branch).
2. In the repo, go to **Settings → Pages → Build and deployment → Source**
   and select **GitHub Actions**.
3. Push (or re-run the workflow). The included
   `.github/workflows/deploy.yml` runs `npm ci` + `npm run build` and
   publishes `dist/` to Pages.
4. Your site is live at `https://<username>.github.io/<repo>/`.

### Option B — Deploy from a branch

1. Run `npm run build` locally.
2. Push the contents of `dist/` to a branch (e.g. `gh-pages`) or to the
   `docs/` folder of `main`.
3. In **Settings → Pages**, set the source to that branch/folder.

Because `vite.config.js` sets `base: './'`, the built site uses relative
asset paths and works both as a user site (`username.github.io`) and as a
project page (`username.github.io/repo/`).

## Notes

- `node_modules/` and `dist/` are git-ignored; run `npm install` after
  cloning.
- The footer reads "Built from data mined from the Lumi Master app." — the
  data and art come from the game itself.
