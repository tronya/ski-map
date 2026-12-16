# Ski Map

3D map of Ukrainian ski resorts (Bukovel, Drahobrat, GORO, Plai, Pylypets): runs, lifts, weather
and the way to a run from where you stand. Live at https://tronya.github.io/ski-map/

This repo is served by GitHub Pages under `/ski-map/` (the repo's name), next to the main site
[tronya.github.io](https://github.com/tronya/tronya.github.io). Until 2026-12-16 the map lived in
that repo's `ski-map/` folder; its history came along.

## Run locally

    cp .env.example .env    # fill in MAPBOX_TOKEN
    python3 serve.py        # open http://localhost:5181/ski-map/

`serve.py` serves the repo under `/ski-map/` like Pages does and builds `/ski-map/config.js` from `.env`.

## Settings (env variables)

No tokens live in the code. Pages read `config.js`, generated from env variables and never committed.

| Name | Used for | Locally (`.env`) | GitHub (Settings → Secrets and variables → Actions) |
|---|---|---|---|
| `MAPBOX_TOKEN` | the map | yes | **Secret** |
| `GA_MEASUREMENT_ID` | Google Analytics 4 (`G-...`) | optional (hits go to DebugView) | **Variable** |
| `PORT` | `serve.py` | optional (5181) | no |

To add a setting: put its name in `PUBLIC` in `scripts/site_config.py` (only if the browser needs it),
in `.env.example` and in the workflow's `env:`; read it as `config.NAME`.

## Data and generated pages

- Resort data comes from OpenStreetMap: see `scripts/osm_pistes.py` (writes `resorts/<id>.geojson`).
- Each resort has its own address (`/ski-map/plai/` ...): after `index.html` or `resorts.js` changes,
  run `python3 scripts/ski_map_pages.py` and commit the pages.
- After a change to cached files, bump `CACHE` in `sw.js`.
- `/ski-map/dashboard/` is a developer dashboard (noindex).
- The plain-text resort pages for search (`/bukovel/`, `/drahobrat/`, `/goro/`) live in the main
  site repo and are built from this repo's data (`scripts/resort_pages.py` there).

Deploys: `.github/workflows/pages.yml` (Settings → Pages → Source: GitHub Actions).
