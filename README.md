# Fearless Room

<p align="center"><img src="web/public/logo.jpg" alt="Fearless Room logo" width="480"></p>

**Draft prep for Fearless best-of series in League of Legends.**
Entry for Category 2 (League of Legends coaching) of the Cloud9 x JetBrains *Sky's the Limit* hackathon.

In Fearless draft, a champion picked in one game of a series cannot be picked again by either team for the rest of that series. So the opponent's comfort picks disappear game by game, and a ban spent on a champion that is already gone is wasted. Fearless Room helps a coach plan for that.

**Live demo:** https://sabitx.github.io/Fearless-Room/

> [!IMPORTANT]
> **The live demo uses made-up teams and matches.** The GRID data is licensed for this hackathon and cannot be published. To see real pro games, [run the app](#run-it) on your computer with the official GRID data.

## Features

| # | Feature | What it shows |
|---|---|---|
| | **Home** | Shows the Fearless problem on a live champion board. **See an example series** opens a past best-of-5 at Game 4 with 30 champions already locked, using only the games played before it; **What really happened** then shows the real Game 4 next to our five ban ideas. If you have a series in progress, you can continue it from here. |
| 1 | **Opponent tendencies** | Top picks and bans in each draft phase (Ban 1, Pick 1, Ban 2, Pick 2), each with evidence like "7 of 10 games". Filter by patch, blue or red side, and game in series; compare the draft in Games 1, 2 and 3 to 5. |
| 2 | **Draft room** (series planner) | A live draft screen for Game 1 to Game 5, with either side drafting first. Blue side, the champion pool and red side sit side by side, with the action bar always in view. Type a name (or a short one like `tf`) and press Enter to choose it. Draft all 20 steps with a 30-second timer, hold-to-confirm (a quick click never locks a champion) and undo. **No ban** skips the step when a team misses a ban. Below the draft are the ban plan, with the numbers behind its order, and two groups of panels: Draft intelligence and Planning. When a game ends, its 10 picks fade into Fearless locks and the next game starts. Includes a role filter, a scout card with real GRID numbers, a drag-to-reorder ban plan, a bar showing how much of the opponent's pool is still open, and both teams' champion pools by role, so you can see who is running out of options. **Use now or save** says, role by role, which comfort pick to play in this game and which to keep for a later one, and the action bar warns when a pick leaves a role short. |
| | **Next ban or pick** | In the draft room: the three champions the opponent is most likely to ban or pick next, with how often they did it when they had the chance. |
| | **Practice draft** | The computer drafts for the opponent, with choices based on their past drafts. Practise one game or a whole Fearless series. |
| | **Win chance** | In the draft banner: a rough chance to win the game, from each team's past results and the side, with blue and coral for the two sides. It never shows more than 70%, because the test showed that bigger numbers are too sure. Click it to see what moves it. Tested on real games (below). |
| 3 | **Ban suggestions** | Top 5 bans for each game, with the reason (how often they pick it when they can, how often they win with it, and what else they have in that role). Champions already locked by Fearless are never suggested. **How these scores are worked out** shows the parts of each score, and a champion that was available in fewer than 5 games is marked **Limited evidence**. A ban idea that is one of our own two most played open champions in that role is marked **We play it too**: picking it first may beat banning it, because a pick locks it for them for the rest of the series. |
| 4 | **Mirror** | Shows how often an opponent could have predicted our picks from earlier games, with the picks they could predict, under-the-radar champions, and bans they might use against us. |
| 5 | **Pre-match brief** | One printable A4 page: record, tendencies, ban plan per game, the champions Fearless has already locked, our own comfort picks still open in each role, and a box for coach notes. |
| | **Data warnings** | Says **Not recent** when a team's last game is more than 60 days older than the newest game in the data, with both patches (for example 16.10 against 16.17), and **Old** after 180 days; those teams are grouped apart in the menus. **Line-up change** says when the five players of a team's last game played less than half of the chosen games together, and names the new players. Also says when there are few games to go on. |
| | **Saved series** | The series is kept in your own browser, so a refresh does not lose it. Your last 5 series stay under **Recent series** on the home page, so you can prepare for several opponents and switch between them; **Forget** removes one. |
| | **Share a series** | **Save file** puts the series on your computer. **Open file** opens it again, also on another coach's computer with the same match data. Nothing is uploaded. |
| | **Match data** | In the top bar: shows the data in use (games, series, leagues, dates). **Load from the official GRID repository** downloads the hackathon's League of Legends data (745 series, about 356 MB) from [the official repository](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) straight into the browser, as the data licence asks ("load the Data from this repository rather than bundle it"), in 2 to 3 minutes. **Or load from a link** takes a public GitHub repository or folder with `series.csv` and the feeds (for example an updated copy of the starter), or a direct https link to a `series.csv` or `stats.json`; **Load** stays off until the link has a valid form, and nothing changes unless a real series list or stats file is found there. Or drop the GRID `lol` folder on its box, or click **Choose folder**, and it reads the GRID starter files (`series.csv` and the `.jsonl.zst` feeds) **in the browser**, in about a minute for all 745 series, and every page then uses those games. Nothing is uploaded. New series work the same way: add their files and load the folder again. A ready-made `stats.json` can be loaded too, and **Remove loaded data** goes back. On the demo, **Load real data** on the home page and in the draft room opens it. |
| | **New here?** | The question mark at the bottom of the menu starts a one-minute guided tour: it opens each page, lights up its main part and explains it in a sentence or two. First-time visitors are offered it once. |

## How it works

```
GRID League feeds (.jsonl.zst)  ──►  scripts/build_stats.py  ──►  web/public/data/stats.json  ──►  React app
                                └──►  "Match data" in the browser (same steps)  ──►  ┘
```

1. **`scripts/build_stats.py`** streams each GRID series file, keeps the last full state snapshot (GRID's final box score) and writes one small JSON file with, for each game: teams, patch, game number in the series, every pick and ban in order, and the winner.
2. **Or in the browser:** "Match data" in the top bar does the same steps in TypeScript (`web/src/lib/gridImport.ts`). The `.zst` files are unpacked with [fzstd](https://github.com/101arrowz/fzstd), a small MIT-licensed decoder, by a few background workers. The result is kept in the browser's IndexedDB; nothing is sent anywhere. On the 745 starter series it gives **exactly the same file** as the Python script, every game and every role: `npm run check:grid` (in `web`) runs the browser code on the real files and compares.
3. **The web app** (`web/`, React + TypeScript + Vite) uses, in this order: data loaded in the browser, then `stats.json`, then the demo file. All the maths is in `web/src/lib/`, written as small pure functions, and it is worked out again from the games each time, so newer games need no code change.

### Champion roles (how we work them out)

GRID has no role field. It lists each team's players in an order that is often Top, Jungle, Mid, Bot, Support, but not always: only about 54% of champion appearances sit in their usual place. So one rule does most of the work: **every team has exactly one player in each role.**

1. Each player starts with a small hint from their place in the list, and each champion with its usual role (`web/src/lib/usualRoles.json`, counted as 6 games).
2. For every line-up we try all 120 ways to give five players the five roles, and keep the one that fits the players and champions best.
3. We count those results and repeat, 6 times in all. By then the roles no longer change.

A **champion's** role is the one it got most often (for example Leona = Support, K'Sante = Top, Lee Sin = Jungle), so a flex pick gets the role it is played in most. We compared the players' roles with a list of 55 well-known pros: all 55 were right. Our first method, which only counted list places, had 38 of them right. Champions with no role from the data use their usual role, so every champion can still be drafted.

The steps are the same in `scripts/build_stats.py` and `web/src/lib/roles.ts`, with whole numbers only, so both give the same answer.

### Project layout

```
scripts/
  build_stats.py       GRID data -> stats.json
  make_demo_data.py    made-up demo data (no GRID data), so the app runs without the dataset
web/src/
  types.ts             shape of stats.json
  lib/draft.ts         the 20-step pro draft order (blue or red first) and its four phases
  lib/stats.ts         tendencies, champion pool, Fearless locks, ban scoring
  lib/predict.ts       guesses the next ban or pick, and drafts for the opponent in practice
  lib/savePlan.ts      which comfort picks to use now or save for a later game
  lib/mirror.ts        which of our own picks an opponent could have predicted
  lib/champions.ts     the full champion list and the name search
  lib/usualRoles.json  the usual role of each champion (also read by build_stats.py)
  lib/roles.ts         works out each champion's role from the line-ups
  lib/session.ts       keeps the series in the browser (localStorage), and the series file
  lib/example.ts       finds the past series shown as the example
  lib/loadData.ts      picks the data: loaded in the browser, else stats.json, else the demo file
  lib/gridImport.ts    the build_stats.py steps in TypeScript (series.csv, final states, games, roles)
  lib/gridFeed.ts      unpacks one .jsonl.zst feed piece by piece (fzstd)
  lib/gridLoad.ts      shares the feeds among background workers (gridWorker.ts)
  lib/dataStore.ts     keeps loaded data in the browser (IndexedDB)
  lib/matchData.ts     the facts about the data in use, and reading a dropped folder
  lib/dataLink.ts      checks a pasted link before anything is downloaded
  lib/hooks.ts         usePrefersReducedMotion, useCountdown, useHashTab
  lib/tiles.ts         the champion tile states (open, locked, banned, picked) and short panel summaries
  components/          one file per feature, plus the draft room's parts
                       (Home, SideColumn, ChampionGrid, ChampionTile, DraftTimer, ScoutCard, LockBar, HoldButton, BanPlan, FearlessRing, PoolPanel, SavePanel, GuessPanel),
                       RealGame (the real Game 4 of the example series),
                       Glyphs (small drawings: lock, ban, pause...),
                       Fold (a panel that opens and closes), ScoreTable (the parts of each ban score),
                       MatchData (the data in use, and loading GRID data), Footer, and InfoPage (help, terms of use, privacy)
  App.tsx              shared settings and the tabs
web/scripts/
  backtest.ts          checks the ban score against real past drafts
  backtest-draft.ts    checks the next-step guesses and "Use now or save"
  backtest-win.ts      tunes and tests live win chance on earlier games
  check-grid-import.ts proves the browser import gives the same file as build_stats.py
```

### The ban score

`score = 100 × P × (0.5 + W) × (1 + D) / 3`.

- `P` is the champion's recency-weighted pick rate when available: weighted picks divided by weighted available games plus a prior of 2. A pick counts as available; games where the champion was banned, picked by the other team, or locked by an earlier Fearless game do not.
- Recent games count more, with the weight halving every 10 games.
- `W = (wins + 2) / (picks + 4)` is the unweighted win estimate, smoothed with two prior wins and four prior games.
- `D` is the champion's share of `P` among the team's still-open picks in the same role. It is 0 when the champion's role is unknown.

Only champions picked by the team in the sample and still available to ban are ranked. The reason shown alongside each score reports its pick count when available, wins, and remaining same-role options.

### Use now or save

A comfort pick is a champion we picked 2 or more times in the sample. For each role we compare our comfort picks that Fearless has not locked with the number of games that may still be played (this one included).

- More comfort picks than games: play the best one (most picks plus wins).
- Not more comfort picks than games: keep the best one and play the next one, unless the opponent picked the best one in 2 or more games, because they may take it first.
- Last game, or one more loss ends the series: save nothing.

A champion banned in this game still counts as left, because a ban lasts one game only. With real best-of-5 series, this finds a champion to save in about 1 of 5 roles in Games 1 to 3. This is a simple rule for the coach to weigh, not a prediction.

We checked what real teams do in best-of-5 games where saving could make sense. They do not clearly follow this rule:

| What the rule says | Roles | Team picked its best comfort pick |
|---|---|---|
| Play the best one | 2,308 | 28.5% |
| Save the best one | 679 | 25.9% |

So teams play the pick a little less often when the rule says to save it, but they still choose it more often than the one we suggest instead (16.1%). When they did hold it back and another game followed, it was neither banned nor taken by the opponent in the next game 73.2% of the time (451 cases). This does not show whether saving wins more games.

### Win chance

The draft-room estimate combines Elo-like team ratings, the historical blue-side edge, and each team's recent results with champions picked so far. We chose the weights by completed-draft Brier score on the oldest 70% of games; the selected weights are `wRating=1.5`, `wSide=0.75`, `wChampion=0`. Because the training data selected a zero champion weight, picks currently do not change the estimate; bans never do.

Held-out result on the newest 30% (391 real pro games, using only earlier games for each prediction):

| Method | Games | Accuracy | Brier | 60%+ favourites won |
|---|---:|---:|---:|---:|
| Always 50% | 391 | 50.0% | 0.2500 | 0/0 |
| Ratings + side (unit weights) | 391 | 64.5% | 0.2273 | 159/231 |
| Full model before draft | 391 | 64.2% | 0.2330 | 184/280 |
| Full model after draft | 391 | 64.2% | 0.2330 | 184/280 |

Accuracy gives half credit when the estimate is exactly 50%; a favourite is counted at 60% or higher. The tuned model beat always-50 on this test, but it was worse than the simple unit-weight ratings-and-side comparison. Its 60%+ post-draft favourite won 184 of 280 games (65.7%).

The biggest numbers were too sure: teams given more than 70% (often 80% or 90%) won 126 of 179 games, which is 70%. So the app never shows more than 70% for a team. This limit was chosen after looking at these same games, so it has not been tested on others.

### Next ban or pick

For each champion we count **chances**: games where it was still open at this part of the draft and, for a pick, the team still needed its role. The guess adds up:

- how often the team took it when they had the chance (recent games count more)
- 1.5 times how often all teams did, in the newest 200 games in the data
- for bans, how often the other team picks it

A champion for a role that is already filled counts for only 5%. In a **practice draft** the computer chooses among its five best guesses, the likely ones more often, and never picks two champions for the same role.

### Does it work?

We tested the score on real pro drafts. For each draft, we ranked champions using **only earlier games** (the team's last 20, with at least 10 needed) and counted how many of the top 5 the team really picked. Champions banned in that game or locked by Fearless were left out for both methods.

Result on the newest 30% of matches by date (729 team drafts). The score was not tuned on any of the data.

| Method | Real picks found in the top 5 | Drafts with at least 1 hit |
|---|---|---|
| Simple score (picks + wins) | 1.07 | 70.5% |
| **Our score** | **1.35** | **83.0%** |

Limits: this measures how well we predict **picks**, not whether a ban wins the game. Champion roles were worked out from all games, but the result is almost the same without role data (1.34), so the role part explains *why* to ban more than it improves the prediction.

**Next ban or pick.** We chose the formula on the oldest 70% of matches, then tested it on the newest 30%: 3,625 bans and 3,625 picks, using only earlier games, and champion roles worked out from the oldest 70%.

| Guess | First guess right | Real choice in the top 3 |
|---|---|---|
| Next pick, with the ban score (what the app used before) | 9.3% | 21.7% |
| **Next pick, new guess** | **15.1%** | **34.5%** |
| **Next ban, new guess** | **16.0%** | **38.2%** |

So about two times out of three, the real choice is not in the top 3. On the older matches the new guess found 43.8% of picks in its top 3, so it did worse on newer matches.

To repeat the tests, build `stats.json` (below), then run `npm run backtest`, `npm run backtest:draft` and `npm run backtest:win` in the `web` folder.

## Built with JetBrains tools

- **WebStorm** is the project's editor. Its shared project files are in `.idea/`.
- **Junie**, the JetBrains coding agent, wrote the Fearless-aware ban score and its tests (`rankBans` in `web/src/lib/stats.ts`), the backtest (`web/scripts/backtest.ts`), the ban plan that survives switching tabs, the team selection fixes, the change that keeps the brief on one page, "Share a series" (save and open a series file), the comparison of Games 1, 2 and 3 to 5 in Opponent tendencies (`draftByStage`), the first version of the Mirror page with its tests (`web/src/lib/mirror.ts`), and Win chance with its tests and real-game test (`web/src/lib/winChance.ts`, `web/scripts/backtest-win.ts`). Its project rules are in `.junie/guidelines.md`.
- **Junie also ran 15 checks before submission:** the test numbers, the ban score formula, keyboard use, phone sizes, loading from a link, series files, the printed brief, long texts, colour contrast, unused code, data loading, the Privacy page, GRID data safety, page speed and this README. It fixed problems it found and added tests for the draft room, the link form, series files, the brief and data loading.

The first version and most of the later screens were built with Claude Code, which also reviewed Junie's changes.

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

Open http://localhost:5173. To print the brief, open **Pre-match brief** and click **Print / Save as PDF**.

**No GRID data?** The app falls back to `web/public/data/demo-stats.json` (four made-up teams, random drafts) and says so in the footer. Rebuild it with `python scripts/make_demo_data.py`.

**Without Python:** open the app (also the [public demo](https://sabitx.github.io/Fearless-Room/)), click **Match data** in the top bar (on the demo also **Load real data** on the home page), then **Load from the official GRID repository**, or drop the `lol` folder of the GRID starter on the box. It is read in your browser and kept there until you click **Remove loaded data**. The footer then says which data is in use: "Based on 1,697 professional League of Legends games from January 2025 to October 2026 (LCK, LEC, LTA and LCS), collected by GRID (grid.gg)".

## Data and licence

- The GRID data is licensed for this hackathon only. **It is never committed here or hosted**, and neither is anything made from it ("Match data" reads it only in the visitor's own browser): `.gitignore` excludes `*.zst`, `*.jsonl`, the starter repo folder and `web/public/data/stats.json`.
- Check before every push (should print nothing):
  ```bash
  git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|(^|/)stats\.json$'
  ```
- The app shows champion **names only**, in text tiles: no Riot images or art. The Fearless Room logo was made for this project and uses no Riot art (`web/public/logo.jpg`; the icons are cut from it).
- Fonts (Chakra Petch and Barlow) are open-licence fonts bundled through `@fontsource`, so the app needs no internet at a venue.
- Accessibility: every control is a real button or input. To lock a ban or pick, hold the button (mouse, touch, or Enter/Space) for 0.7 seconds; a ring shows the progress and letting go early cancels. A screen reader's plain click opens a small Confirm / Cancel box instead, so it can still lock in two steps. The ban plan can be reordered with the arrow keys. With "reduce motion" switched on, the timer starts paused and the animations are off.
- Code: [MIT](LICENSE). Match data provided by GRID. Fearless Room isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Roadmap (next steps)

- [x] Patch filter on the tendencies tab
- [x] Blue side / red side split
- [x] Unit tests for `web/src/lib/stats.ts` (Vitest, `npm test`)
- [x] Save the series in `localStorage` so it survives a page refresh
- [x] Track **our own** pool shrinking, not only the opponent's
- [ ] Optional auto-pick from the ban plan when the timer hits 0:00 (today the timer only warns)
- [x] Weight recent games more in the ban score
