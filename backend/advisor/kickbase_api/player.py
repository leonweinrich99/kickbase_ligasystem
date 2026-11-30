from kickbase_api.config import BASE_URL, get_json_with_token
from kickbase_api.others import get_all_teams
from datetime import datetime, timedelta

# All functions related to player data


def get_player_market_value(token, competition_id, player_id, last_mv_values):
    """Get the market value history of a player."""

    timeframe = 365  # amount of last values to retrieve, min 92, max 365
    url = f"{BASE_URL}/competitions/{competition_id}/players/{player_id}/marketvalue/{timeframe}"
    data = get_json_with_token(url, token)

    items = data.get("it") or []
    market_values = [
        (item["dt"], item["mv"])
        for item in items[-last_mv_values:]
        if "dt" in item and "mv" in item
    ]

    epoch = datetime(1970, 1, 1)
    return [
        {"mv": value, "date": (epoch + timedelta(days=days)).date().isoformat()}
        for days, value in market_values
    ]


def get_player_info(token, competition_id, player_id):
    """Get basic information about a player."""

    url = f"{BASE_URL}/competitions/{competition_id}/players/{player_id}"
    data = get_json_with_token(url, token)

    return {
        "player_id": data.get("i"),
        "team_id": data.get("tid"),
        "team_name": data.get("tn"),
        "first_name": data.get("fn"),
        "last_name": data.get("ln"),
        "position": data.get("pos"),
        "image_path": data.get("profileBig") or data.get("profile") or data.get("pim"),
    }


def get_all_players(token, competition_id):
    """Get all players in a competition by iterating through all teams."""

    return [p["i"] for p in get_all_players_raw(token, competition_id)]


def get_all_players_raw(token, competition_id):
    """Wie get_all_players, aber mit den vollen Roh-Datensaetzen pro Spieler
    statt nur der ID (inkl. _team_id & _team_name aus der Team-Liste).
    Dadurch koennen wir in data_handler.py auf ~500 redundante
    get_player_info-Einzelcalls verzichten UND haben fuer brandneue Spieler
    sofort den aktuellen Marktwert als Fallback."""

    all_players = []
    teams = get_all_teams(token, competition_id)

    for team in teams:
        team_id = team.get("tid")
        team_name = team.get("tn")
        if not team_id:
            continue
        try:
            url = f"{BASE_URL}/competitions/{competition_id}/teams/{team_id}/teamprofile"
            data = get_json_with_token(url, token)
            for p in (data.get("it") or []):
                if isinstance(p, dict):
                    enriched = dict(p)
                    enriched.setdefault("tid", team_id)
                    if team_name and not enriched.get("tn"):
                        enriched["tn"] = team_name
                    all_players.append(enriched)
        except Exception as e:
            print(f"Warning: Team {team_id} in Competition {competition_id} konnte nicht geladen werden: {e}")

    return all_players


def get_player_performance(token, competition_id, player_id, last_pfm_values, player_team):
    """Get the performance history of a player, including different metrics."""

    url = f"{BASE_URL}/competitions/{competition_id}/players/{player_id}/performance"
    data = get_json_with_token(url, token)

    all_ph = [
        m
        for item in (data.get("it") or [])
        for m in (item.get("ph") or [])
        if m.get("md")
    ]
    if not all_ph:
        return []

    current_date = datetime.now().date()
    future_dates = [
        datetime.fromisoformat(m["md"].replace("Z", "+00:00")).date()
        for m in all_ph
        if datetime.fromisoformat(m["md"].replace("Z", "+00:00")).date() > current_date
    ]
    next_md = min(future_dates) if future_dates else current_date

    all_ph = [
        m for m in all_ph
        if datetime.fromisoformat(m["md"].replace("Z", "+00:00")).date() <= next_md
    ]

    performance_values = all_ph[-last_pfm_values:]

    result = []
    for m in performance_values:
        mp_str = m.get("mp", "0'")
        try:
            minutes_played = int(mp_str.replace("'", "")) if mp_str else 0
        except ValueError:
            minutes_played = 0

        points = m.get("p", None)
        ppm = points / minutes_played if points is not None and minutes_played > 0 else None

        t1, t2 = m.get("t1"), m.get("t2")
        t1g, t2g = m.get("t1g"), m.get("t2g")
        won = None
        if t1g is not None and t2g is not None:
            if player_team == t1:
                won = 1 if t1g > t2g else (0 if t1g < t2g else None)
            elif player_team == t2:
                won = 1 if t2g > t1g else (0 if t2g < t1g else None)

        result.append({
            "md": datetime.fromisoformat(m["md"].replace("Z", "+00:00")).date().isoformat(),
            "date": datetime.fromisoformat(m["md"].replace("Z", "+00:00")).date().isoformat(),
            "p": points,
            "mp": minutes_played,
            "ppm": ppm,
            "t1": t1,
            "t2": t2,
            "t1g": t1g,
            "t2g": t2g,
            "won": won,
            "k": m.get("k"),
        })

    return result
