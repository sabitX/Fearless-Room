"""
make_demo_data.py - write web/public/data/demo-stats.json with MADE-UP games.

Why: the real stats.json comes from licensed GRID data and must never be
committed. This demo file has invented teams and random drafts, so anyone who
clones the repo can open the app without the GRID data. It contains no GRID data.

Usage:  python scripts/make_demo_data.py
"""

import json
import pathlib
import random

random.seed(42)  # same "random" data every run

TEAMS = ["Skyline Wolves", "Harbor Owls", "Neon Foxes", "Iron Lanterns"]
CHAMPIONS = [
    "Ahri", "Azir", "Corki", "Orianna", "Syndra", "Taliyah", "Viktor", "Yone",
    "Jarvan IV", "Lee Sin", "Maokai", "Sejuani", "Vi", "Wukong", "Xin Zhao", "Skarner",
    "Aatrox", "Gnar", "Jax", "K'Sante", "Renekton", "Rumble", "Gragas", "Ambessa",
    "Ezreal", "Kai'Sa", "Kalista", "Varus", "Xayah", "Jinx", "Corki", "Zeri",
    "Alistar", "Braum", "Nautilus", "Rakan", "Rell", "Renata Glasc", "Leona", "Poppy",
    "Akali", "Galio", "Hwei", "LeBlanc", "Sylas", "Tristana", "Zoe", "Cassiopeia",
    "Graves", "Nidalee", "Pantheon", "Trundle", "Zyra", "Elise", "Kindred", "Viego",
    "Camille", "Fiora", "Gwen", "Irelia", "Ornn", "Sion", "Gangplank", "Kennen",
    "Aphelios", "Ashe", "Caitlyn", "Draven", "Lucian", "Miss Fortune", "Senna", "Smolder",
    "Bard", "Karma", "Lulu", "Milio", "Neeko", "Thresh", "Taric", "Yuumi",
]
CHAMPIONS = sorted(set(CHAMPIONS))

# Pro draft order: who acts at each of the 20 steps ("B" = blue, "R" = red).
ORDER = [("ban", "B"), ("ban", "R")] * 3 + [
    ("pick", "B"), ("pick", "R"), ("pick", "R"), ("pick", "B"), ("pick", "B"), ("pick", "R"),
    ("ban", "R"), ("ban", "B"), ("ban", "R"), ("ban", "B"),
    ("pick", "R"), ("pick", "B"), ("pick", "B"), ("pick", "R"),
]

# Each team "likes" some champions more, so the tendencies look realistic.
FAVOURITES = {t: random.sample(CHAMPIONS, 10) for t in TEAMS}


def choose(team, unavailable):
    """Pick a champion for a team: often a favourite, never one already unavailable."""
    options = [c for c in FAVOURITES[team] if c not in unavailable]
    if options and random.random() < 0.7:
        return random.choice(options)
    return random.choice([c for c in CHAMPIONS if c not in unavailable])


games = []
series_id = 1000
for month in range(1, 7):
    for a in TEAMS:
        for b in TEAMS:
            if a >= b:
                continue
            series_id += 1
            used_in_series = set()  # Fearless: picks stay locked for the whole series
            wins = {a: 0, b: 0}
            game_number = 0
            while max(wins.values()) < 2:  # best-of-3
                game_number += 1
                blue, red = (a, b) if game_number % 2 else (b, a)
                unavailable = set(used_in_series)
                actions = []
                for seq, (kind, side) in enumerate(ORDER, start=1):
                    team = blue if side == "B" else red
                    champ = choose(team, unavailable)
                    unavailable.add(champ)
                    if kind == "pick":
                        used_in_series.add(champ)
                    actions.append({"seq": seq, "type": kind, "team": team, "champion": champ})
                winner = random.choice([blue, red])
                wins[winner] += 1
                games.append({
                    "seriesId": str(series_id), "event": "Demo League", "date": f"2026-{month:02d}-15",
                    "format": "best-of-3", "gameNumber": game_number, "patch": f"26.{month}",
                    "blue": blue, "red": red, "winner": winner, "actions": actions,
                })

out = pathlib.Path(__file__).resolve().parent.parent / "web" / "public" / "data" / "demo-stats.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"games": games}, indent=1), encoding="utf-8")
print(f"Wrote {len(games)} demo games to {out}")
