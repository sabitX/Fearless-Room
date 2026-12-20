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
import json
import os
import pathlib
import sys
from collections import Counter, defaultdict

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
    # GRID usually lists players Top, Jungle, Mid, Bot, Support. We use this
    # later (champion_roles) to work out each champion's usual role.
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


def most_common(counter):
    """The key with the highest count in a Counter (None if empty)."""
    return counter.most_common(1)[0][0] if counter else None


def champion_roles(games):
    """Work out each champion's usual role. GRID has no role field, so:

    1. A player's role = the list position (0-4) they appear in most often.
       GRID's player order is usually Top, Jungle, Mid, Bot, Support, but not
       in every game, so we take the most common position over ALL their games.
    2. A champion's role = the most common role of the players who picked it.
    """
    player_slots = defaultdict(Counter)
    for g in games:
        for side in ("blueLineup", "redLineup"):
            for index, (player, _champion) in enumerate(g[side][:5]):
                player_slots[player][index] += 1
    player_role = {p: most_common(c) for p, c in player_slots.items()}

    champ_roles = defaultdict(Counter)
    for g in games:
        for side in ("blueLineup", "redLineup"):
            for player, champion in g[side]:
                if champion and player_role.get(player) is not None:
                    champ_roles[champion][player_role[player]] += 1
    return {c: ROLE_NAMES[most_common(r)] for c, r in sorted(champ_roles.items())}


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
