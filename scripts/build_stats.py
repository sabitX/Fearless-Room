"""
build_stats.py - turn the GRID League of Legends feeds into one small JSON file.

What it does, step by step:
  1. Reads lol/series.csv from the GRID starter repo to get the list of series.
  2. Opens each series feed (a .jsonl.zst file) and streams it line by line.
  3. Keeps the LAST "full state" snapshot of the feed. GRID says the last full
     state holds the final result of every game in the series.
  4. From that snapshot it takes, for every game: the two teams, the patch,
     the game number in the series, every pick and ban in order, and the winner.
  5. Writes everything to one JSON file that the web app loads.

The output is made from licensed GRID data, so it is listed in .gitignore and
must never be committed.

Usage:
  python scripts/build_stats.py --data ../stl-hackathon-2026-grid-starter
  (or set the STL_DATA_DIR environment variable instead of --data)
"""

import argparse
import csv
import itertools
import json
import math
import os
import pathlib
import sys

# Python 3.14+ can read .zst files with the standard library.
# Older Python versions need "pip install zstandard". We try both.
try:
    from compression import zstd as zstd_reader  # Python 3.14+
except ImportError:
    try:
        import zstandard as zstd_reader  # pip install zstandard
    except ImportError:
        sys.exit("Please run: pip install zstandard   (or use Python 3.14+)")


def read_feed(path):
    """Yield every JSON line (an 'envelope') from a .jsonl.zst file, one at a time.

    Streaming means we never load the whole (very large) file into memory.
    """
    with zstd_reader.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)


def final_states(path):
    """Return the last full series state of every feed session in a file.

    A file normally has one session. A few files have two (see the starter
    README, "Data caveats"), and a new session starts with a
    'grid-started-feed' event, so we start a new slot when we see one.
    """
    sessions = []
    current = None
    for envelope in read_feed(path):
        for event in envelope["events"]:
            if event["type"] == "grid-started-feed":
                current = None
                sessions.append(None)
            if event.get("includesFullState") and event.get("seriesState"):
                current = event["seriesState"]
                if not sessions:
                    sessions.append(None)
                sessions[-1] = current
    return [s for s in sessions if s]


def game_to_record(game, series_row, series_format):
    """Convert one game from the GRID state into our small, simple record."""
    teams = game.get("teams") or []
    blue = next((t for t in teams if t.get("side") == "blue"), None)
    red = next((t for t in teams if t.get("side") == "red"), None)
    winner = next((t for t in teams if t.get("won")), None)

    # Skip games that are not finished or have no draft (nothing to learn from).
    if not game.get("finished") or not blue or not red or not winner:
        return None
    draft = game.get("draftActions") or []
    if not draft:
        return None

    # Map team id -> team name, so each draft action can show a readable name.
    names = {t["id"]: t["name"] for t in teams}

    actions = []
    for action in sorted(draft, key=lambda a: a["sequenceNumber"]):
        champion = (action.get("draftable") or {}).get("name")
        if not champion:
            continue
        actions.append({
            "seq": action["sequenceNumber"],     # 1..20, the order in the draft
            "type": action["type"],              # "ban" or "pick"
            "team": names.get(action["drafter"]["id"], action["drafter"]["id"]),
            "champion": champion,
        })

    # Each team's players in the order GRID lists them, with the champion each played.
    # We use this later (champion_roles) to work out each champion's usual role.
    def lineup(team):
        return [[p.get("name") or "", (p.get("character") or {}).get("name") or ""]
                for p in team.get("players") or []]

    return {
        "seriesId": series_row["series_id"],
        "event": series_row["event"],
        "date": series_row["scheduled_start"][:10],
        "format": series_format,                  # e.g. "best-of-3"
        "gameNumber": game.get("sequenceNumber"),  # 1 = Game 1 of the series
        "patch": (game.get("titleVersion") or {}).get("name"),
        "blue": blue["name"],
        "red": red["name"],
        "winner": winner["name"],
        "blueLineup": lineup(blue),
        "redLineup": lineup(red),
        "actions": actions,
    }


ROLE_NAMES = ["Top", "Jungle", "Mid", "Bot", "Support"]
USUAL_ROLES_FILE = pathlib.Path(__file__).resolve().parent.parent / "web" / "src" / "lib" / "usualRoles.json"

# The points a player or champion has for each role. See champion_roles.
START_POINTS = 3      # everyone, for every role, so nothing is impossible
SLOT_POINTS = 1       # a player, for each game in this list position (GRID's order is often mixed)
USUAL_POINTS = 60     # a champion, for the role it is usually played in
GAME_POINTS = 10      # for each game in which we gave them the role
ROUNDS = 6            # the roles stop changing before this

# Every way to give five players the five roles.
ROLE_ORDERS = list(itertools.permutations(range(5)))


def fit(points):
    """How well each role fits, as whole numbers, so Python and the browser get the same answer."""
    total = sum(points)
    return [math.floor(math.log(p / total) * 1_000_000 + 0.5) for p in points]


def champion_roles(games):
    """Work out each champion's usual role. GRID has no role field, and its player order is often mixed, so:

    1. In every line-up the five players get five different roles: the split that fits best with
       the roles of these players and these champions in all the other games.
    2. We start from the usual role of each champion (usualRoles.json) and repeat step 1 a few times,
       because each round knows the players better.
    3. A champion's role = the role it got most often. Its usual role counts as 6 extra games,
       so one strange game does not change it.

    web/src/lib/roles.ts does exactly the same in the browser.
    """
    usual = {champion: ROLE_NAMES.index(role)
             for role, names in json.loads(USUAL_ROLES_FILE.read_text(encoding="utf-8")).items()
             for champion in names}
    lineups = [g[side] for g in games for side in ("blueLineup", "redLineup")
               if len(g[side]) == 5 and all(player and champion for player, champion in g[side])]

    player_start, champion_start = {}, {}
    for lineup in lineups:
        for slot, (player, champion) in enumerate(lineup):
            player_start.setdefault(player, [START_POINTS] * 5)[slot] += SLOT_POINTS
            if champion not in champion_start:
                champion_start[champion] = [START_POINTS] * 5
                if champion in usual:
                    champion_start[champion][usual[champion]] += USUAL_POINTS

    players, champions = player_start, champion_start
    for _ in range(ROUNDS):
        player_fit = {name: fit(points) for name, points in players.items()}
        champion_fit = {name: fit(points) for name, points in champions.items()}
        players = {name: list(points) for name, points in player_start.items()}
        champions = {name: list(points) for name, points in champion_start.items()}
        for lineup in lineups:
            table = [[player_fit[p][role] + champion_fit[c][role] for role in range(5)] for p, c in lineup]
            order = max(ROLE_ORDERS, key=lambda roles: sum(table[i][role] for i, role in enumerate(roles)))
            for (player, champion), role in zip(lineup, order):
                players[player][role] += GAME_POINTS
                champions[champion][role] += GAME_POINTS
    return {c: ROLE_NAMES[points.index(max(points))] for c, points in sorted(champions.items())}


def main():
    parser = argparse.ArgumentParser(description="Build stats.json from GRID League data.")
    parser.add_argument("--data", default=os.environ.get("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter"),
                        help="Folder of the GRID starter repo (the one that contains lol/).")
    parser.add_argument("--out", default="web/public/data/stats.json",
                        help="Where to write the JSON file.")
    args = parser.parse_args()

    data_dir = pathlib.Path(args.data)
    series_csv = data_dir / "lol" / "series.csv"
    if not series_csv.exists():
        sys.exit(f"Cannot find {series_csv}. Point --data at the GRID starter repo.")

    with open(series_csv, newline="", encoding="utf-8") as f:
        series_rows = list(csv.DictReader(f))

    games = []
    skipped = 0
    for i, row in enumerate(series_rows, start=1):
        feed_path = data_dir / row["file"]
        if not feed_path.exists():
            skipped += 1
            continue
        print(f"[{i}/{len(series_rows)}] {row['teams']}", file=sys.stderr)

        for state in final_states(feed_path):
            # GRID marks some series invalid (broken feeds). We leave them out.
            if state.get("valid") is False:
                continue
            for game in state.get("games") or []:
                record = game_to_record(game, row, state.get("format"))
                if record:
                    games.append(record)

    # Sort oldest first so "recent games" are easy to take from the end.
    games.sort(key=lambda g: (g["date"], g["seriesId"], g["gameNumber"] or 0))

    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        # separators=(",", ":") removes spaces to keep the file small.
        json.dump({"roles": champion_roles(games), "games": games}, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Wrote {len(games)} games to {out_path} ({skipped} series files missing).", file=sys.stderr)


if __name__ == "__main__":
    main()
