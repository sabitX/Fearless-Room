# Fearless Room

**Draft prep for Fearless best-of series in League of Legends.**
Entry for Category 2 (League of Legends coaching) of the Cloud9 x JetBrains *Sky's the Limit* hackathon.

In Fearless draft, a champion picked in one game of a series cannot be picked again by either team for the rest of that series. So the opponent's comfort picks disappear game by game, and a ban spent on a champion that is already gone is wasted. Fearless Room helps a coach plan for that.

## Features

| # | Feature | What it shows |
|---|---|---|
| 1 | **Opponent tendencies** | Top picks and bans in each draft phase (Ban 1, Pick 1, Ban 2, Pick 2), each with evidence like "7 of 10 games". |
| 2 | **Fearless series planner** | Game 1 to Game 5. Enter picks; champions used in earlier games are greyed out, and a bar shows how much of the opponent's champion pool is still open. |
| 3 | **Ban suggestions** | Top 5 bans for each game, with the reason (how often they pick it and how often they win with it). Champions already locked by Fearless are never suggested. |
| 4 | **Pre-match brief** | One printable A4 page: record, tendencies, ban plan per game and a notes box. |

## How it works

```
GRID League feeds (.jsonl.zst)  ──►  scripts/build_stats.py  ──►  web/public/data/stats.json  ──►  React app
```

1. **`scripts/build_stats.py`** streams each GRID series file, keeps the last full state snapshot (GRID's final box score) and writes one small JSON file with, for each game: teams, patch, game number in the series, every pick and ban in order, and the winner.
2. **The web app** (`web/`, React + TypeScript + Vite) loads that file. All the maths is in `web/src/lib/stats.ts`, written as small pure functions.

### Project layout

```
scripts/
  build_stats.py       GRID data -> stats.json
  make_demo_data.py    made-up demo data (no GRID data), so the app runs without the dataset
web/src/
  types.ts             shape of stats.json
  lib/draft.ts         the 20-step pro draft order and its four phases
  lib/stats.ts         tendencies, champion pool, Fearless locks, ban scoring
  lib/loadData.ts      loads stats.json, falls back to the demo file
  components/          one file per feature + ChampionChip
  App.tsx              shared settings and the tabs
```

### The ban score, in one line

`score = times they picked it + times they won with it`, counted only for champions still available in this game. A champion they pick often **and** win with scores highest. It is simple on purpose so a coach can check it by hand.

## Run it

You need **Python 3.10+** and **Node.js 20+**.

### 1. Get the League data (next to this repo, not inside it)

```bash
cd ..   # the folder that contains Fearless-Room
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter
git sparse-checkout set lol     # League only
cd ../Fearless-Room
```

### 2. Build the stats file

```bash
pip install -r scripts/requirements.txt     # not needed on Python 3.14+
python scripts/build_stats.py --data ../stl-hackathon-2026-grid-starter
```

This takes about 2 minutes and writes `web/public/data/stats.json` (about 1,700 games from LCK, LEC, LTA and LCS, 2025 to 2026).

### 3. Start the web app

```bash
cd web
npm install
npm run dev
```

Open http://localhost:5173. To print the brief, open tab 4 and click **Print / Save as PDF**.

**No GRID data?** The app falls back to `web/public/data/demo-stats.json` (four made-up teams, random drafts) and shows a "Demo data" banner. Rebuild it with `python scripts/make_demo_data.py`.

## Data and licence

- The GRID data is licensed for this hackathon only. **It is never committed here**, and neither is anything made from it: `.gitignore` excludes `*.zst`, `*.jsonl`, the starter repo folder and `web/public/data/stats.json`.
- Check before every push (should print nothing):
  ```bash
  git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|stats\.json$'
  ```
- The app shows champion **names only**: no Riot images or art. The logo is our own drawing (`web/public/favicon.svg`).
- Code: [MIT](LICENSE). Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games.

## Roadmap (next steps)

- [ ] Patch filter on the tendencies tab
- [ ] Blue side / red side split
- [ ] Unit tests for `web/src/lib/stats.ts` (Vitest)
- [ ] Save the series plan in `localStorage` so it survives a page refresh
- [ ] Track **our own** pool shrinking, not only the opponent's
- [ ] Weight recent games more in the ban score
