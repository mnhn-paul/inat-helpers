# AGENTS.md — inat-helpers

Context file for AI coding agents working in this repo. Read this first; it is
the map. Detailed docs live in the per-project `README.md` files — do not
duplicate them here.

## What this repo is

Personal collection of iNaturalist helper tools (Python scripts + standalone
HTML dashboards), published as a GitHub Pages site. Owner: Paul. No CI, no
test suite, no package build — scripts are run directly.

## Layout

| Path | What it is |
|---|---|
| `birdnet2inat/` | `uploadGo-ina-v5-pyinat.py` — tkinter GUI that uploads BirdNET audio detections (`.m4a`/`.flac` filenames encode species/confidence/timestamp) as iNaturalist observations via `pyinaturalist`. Optional deps degrade gracefully (ttkbootstrap, tkinterdnd2, matplotlib, ffmpeg). |
| `iNat2localDwC/` | Personal iNaturalist backup app. `app/inat2dwc.py` (CLI+GUI sync engine, SQLite mirror → Darwin Core Archive export), `app/inat2dwc_gui.py`, `app/media_sync.py` (bulk photo/sound download with sha256 bookkeeping), `app/zenodo_upload.py` (publish DwC-A as new Zenodo version). Full docs in `iNat2localDwC/README.md`. |
| `Tools/` | 6 standalone static HTML tools (user tools, Luxembourg stats, record tools, CNC, places, AR viewer), merged into tabbed single files. Shared look & feel via `assets/theme.css` + `assets/tools.css`; all iNaturalist querying goes through `assets/inat.js` (API v2, rate-limit aware). No build step; edit in place. |
| `index.html`, `pages/`, `assets/` | GitHub Pages site shell linking the tools. |

## Conventions

- **Python ≥ 3.9**, stdlib + `pyinaturalist` (+ optional GUI deps). No venv
  committed; deps listed per project (`iNat2localDwC/app/requirements.txt`).
- **Never commit secrets.** iNaturalist JWT tokens expire after 24 h and must
  only come from CLI args, `--token-file`, the `INAT_API_TOKEN` env var, or the
  local `data/inat2dwc_settings.json` (never committed — see `.gitignore`).
- Runtime output of `iNat2localDwC` (`data/`: sqlite db, DwC-A exports, media,
  settings) is local-only and gitignored.
- HTML tools are hand-written vanilla JS, no framework, no build.
- Match existing style per file; keep diffs minimal.

## Working with agents

- Prefer editing the smallest file that solves the task; the repo has no shared
  abstractions between projects.
- For `iNat2localDwC`, the README's "How the incremental sync works" and
  "Field mapping" sections are the source of truth — consult them before
  changing sync/export logic.
- iNaturalist API etiquette: ≤ 60 req/min, ≤ 10 000 req/day; `pyinaturalist`
  enforces this. Any new API-calling code must respect it.
- When in doubt about a subproject, read its README first, then the code.
