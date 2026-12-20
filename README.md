# Fearless Room

**Draft prep for Fearless best-of series in League of Legends.**
Entry for Category 2 (League of Legends coaching) of the Cloud9 x JetBrains *Sky's the Limit* hackathon.

In Fearless draft, a champion picked in one game of a series cannot be picked again by either team for the rest of that series. So the opponent's comfort picks disappear game by game, and a ban spent on a champion that is already gone is wasted. Fearless Room helps a coach plan for that.

## Features

| # | Feature | What it shows |
|---|---|---|
| 1 | **Opponent tendencies** | Top picks and bans in each draft phase (Ban 1, Pick 1, Ban 2, Pick 2), each with evidence like "7 of 10 games". |
| 2 | **Fearless draft room** (series planner) | A live draft screen for Game 1 to Game 5. Draft all 20 steps with a 30-second timer, hold-to-lock and undo. When a game ends, its 10 picks fade into Fearless locks and the next game starts. Includes a role filter, a scout card with real GRID numbers, a drag-to-reorder ban plan, and a ring showing how much of the opponent's pool is still open. |
| 3 | **Ban suggestions** | Top 5 bans for each game, with the reason (how often they pick it and how often they win with it). Champions already locked by Fearless are never suggested. |
| 4 | **Pre-match brief** | One printable A4 page: record, tendencies, ban plan per game and a notes box. |

## How it works

```
GRID League feeds (.jsonl.zst)  ──►  scripts/build_stats.py  ──►  web/public/data/stats.json  ──►  React app
```

1. **`scripts/build_stats.py`** streams each GRID series file, keeps the last full state snapshot (GRID's final box score) and writes one small JSON file with, for each game: teams, patch, game number in the series, every pick and ban in order, and the winner.
2. **The web app** (`web/`, React + TypeScript + Vite) loads that file. All the maths is in `web/src/lib/stats.ts`, written as small pure functions.

### Champion roles (how we work them out)

GRID has no role field. It does list each team's players in a fixed order, usually Top, Jungle, Mid, Bot, Support, but not in every game (only about 54% of champion appearances sit in their usual slot). So `build_stats.py` does it in two steps:

1. A **player's** role is the list position they appear in most often across all their games.
2. A **champion's** role is the most common role of the players who picked it.

This gives sensible roles for all 154 champions (for example Leona = Support, K'Sante = Top, Lee Sin = Jungle). Flex picks get the role they are played in most.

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
  lib/hooks.ts         usePrefersReducedMotion, useCountdown
  components/          one file per feature, plus the draft room's parts
                       (SideColumn, ChampionGrid, ScoutCard, HoldButton, BanPlan, FearlessRing)
  App.tsx              shared settings and the tabs
```

### The ban score, in one line

`score = 100 × P × (0.5 + W) × (1 + D) / 3`.

- `P` is the champion's recency-weighted pick rate when available: weighted picks divided by weighted available games plus a prior of 2. A pick counts as available; games where the champion was banned, picked by the other team, or locked by an earlier Fearless game do not.
- Recent games count more, with the weight halving every 10 games.
- `W = (wins + 2) / (picks + 4)` is the unweighted win estimate, smoothed with two prior wins and four prior games.
- `D` is the champion's share of `P` among the team's still-open picks in the same role. It is 0 when the champion's role is unknown.

Only champions picked by the team in the sample and still available to ban are ranked. The reason shown alongside each score reports its pick count when available, wins, and remaining same-role options.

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
  git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|(^|/)stats\.json$'
  ```
- The app shows champion **names and initials only**: no Riot images or art. The logo is our own drawing (`web/public/favicon.svg`).
- Fonts (Chakra Petch, Inter, JetBrains Mono) are open-licence fonts bundled through `@fontsource`, so the app needs no internet at a venue.
- Accessibility: every control is a real button or input, Enter/Space locks a pick, and with "reduce motion" switched on the timer starts paused and the animations are off.
- Code: [MIT](LICENSE). Match data provided by GRID. League of Legends is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games.

## Roadmap (next steps)

- [ ] Patch filter on the tendencies tab
- [ ] Blue side / red side split
- [ ] Unit tests for `web/src/lib/stats.ts` (Vitest)
- [ ] Save the series in `localStorage` so it survives a page refresh
- [ ] Track **our own** pool shrinking, not only the opponent's
- [ ] Optional auto-pick from the ban plan when the timer hits 0:00 (today the timer only warns)
- [x] Weight recent games more in the ban score
