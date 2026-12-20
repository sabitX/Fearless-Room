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
# A few champions per role, so the demo role filter works.
ROLES = {
    "Top": ["Aatrox", "Gnar", "Jax", "K'Sante", "Renekton", "Rumble", "Ambessa", "Camille", "Fiora", "Gwen",
            "Ornn", "Sion", "Gangplank", "Kennen"],
    "Jungle": ["Jarvan IV", "Lee Sin", "Maokai", "Sejuani", "Vi", "Wukong", "Xin Zhao", "Skarner", "Graves",
               "Nidalee", "Pantheon", "Trundle", "Elise", "Viego"],
    "Mid": ["Ahri", "Azir", "Corki", "Orianna", "Syndra", "Taliyah", "Viktor", "Yone", "Akali", "Galio",
            "Hwei", "LeBlanc", "Sylas", "Cassiopeia"],
    "Bot": ["Ezreal", "Kai'Sa", "Kalista", "Varus", "Xayah", "Jinx", "Zeri", "Aphelios", "Ashe", "Caitlyn",
            "Draven", "Lucian", "Miss Fortune", "Smolder"],
    "Support": ["Alistar", "Braum", "Nautilus", "Rakan", "Rell", "Renata Glasc", "Leona", "Poppy", "Bard",
                "Karma", "Lulu", "Milio", "Thresh", "Taric"],
}
ROLE_OF = {c: r for r, champs in ROLES.items() for c in champs}
ROLE_ORDER = ["Top", "Jungle", "Mid", "Bot", "Support"]
CHAMPIONS = sorted(ROLE_OF)

# Pro draft order: who acts at each of the 20 steps ("B" = blue, "R" = red).
ORDER = [("ban", "B"), ("ban", "R")] * 3 + [
    ("pick", "B"), ("pick", "R"), ("pick", "R"), ("pick", "B"), ("pick", "B"), ("pick", "R"),
    ("ban", "R"), ("ban", "B"), ("ban", "R"), ("ban", "B"),
    ("pick", "R"), ("pick", "B"), ("pick", "B"), ("pick", "R"),
]

# Each team "likes" some champions more, so the tendencies look realistic.
FAVOURITES = {t: random.sample(CHAMPIONS, 10) for t in TEAMS}


def choose(team, unavailable, role=None):
    """Pick a champion for a team: often a favourite, never one already unavailable.
    If role is given, only champions of that role (so each team gets one per role)."""
    allowed = [c for c in CHAMPIONS if c not in unavailable and (role is None or ROLE_OF[c] == role)]
    favourites = [c for c in FAVOURITES[team] if c in allowed]
    if favourites and random.random() < 0.7:
        return random.choice(favourites)
    return random.choice(allowed)


def lineup(team, actions):
    """[player, champion] in Top-Jungle-Mid-Bot-Support order, like the real file."""
    picks = [a["champion"] for a in actions if a["team"] == team and a["type"] == "pick"]
    picks.sort(key=lambda c: ROLE_ORDER.index(ROLE_OF[c]))
    return [[f"{team.split()[0]} {ROLE_ORDER[i]}", c] for i, c in enumerate(picks)]


games = []


def play_game(series_id, date, patch, best_of, game_number, blue, red, used_in_series, winner=None):
    """Draft one random game, save it, and return the winner. used_in_series is updated."""
    unavailable = set(used_in_series)
    actions = []
    roles_left = {blue: list(ROLE_ORDER), red: list(ROLE_ORDER)}
    for seq, (kind, side) in enumerate(ORDER, start=1):
        team = blue if side == "B" else red
        role = None
        if kind == "pick":  # fill a random role this team still needs
            role = roles_left[team].pop(random.randrange(len(roles_left[team])))
        champ = choose(team, unavailable, role)
        unavailable.add(champ)
        if kind == "pick":
            used_in_series.add(champ)
        actions.append({"seq": seq, "type": kind, "team": team, "champion": champ})
    winner = winner or random.choice([blue, red])
    games.append({
        "seriesId": str(series_id), "event": "Demo League", "date": date,
        "format": f"best-of-{best_of}", "gameNumber": game_number, "patch": patch,
        "blue": blue, "red": red, "winner": winner,
        "blueLineup": lineup(blue, actions), "redLineup": lineup(red, actions),
        "actions": actions,
    })
    return winner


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
                wins[play_game(series_id, f"2026-{month:02d}-15", f"26.{month}", 3, game_number, blue, red, used_in_series)] += 1

# One best-of-5 final that goes to Game 5, used as the example series on the home page.
final_locks = set()
for number, (blue, red, winner) in enumerate([
    ("Skyline Wolves", "Neon Foxes", "Neon Foxes"), ("Neon Foxes", "Skyline Wolves", "Skyline Wolves"),
    ("Skyline Wolves", "Neon Foxes", "Neon Foxes"), ("Neon Foxes", "Skyline Wolves", "Skyline Wolves"),
    ("Skyline Wolves", "Neon Foxes", "Neon Foxes"),
], start=1):
    play_game(series_id + 1, "2026-06-28", "26.6", 5, number, blue, red, final_locks, winner)

out = pathlib.Path(__file__).resolve().parent.parent / "web" / "public" / "data" / "demo-stats.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"roles": ROLE_OF, "games": games}, indent=1), encoding="utf-8")
print(f"Wrote {len(games)} demo games to {out}")
