from kickbase_api.player import get_all_players_raw, get_player_info, get_player_market_value, get_player_performance
from datetime import datetime, date
import concurrent.futures
import json
import os
import random
import time
import pandas as pd

# Optimierte Version von features/predictions/data_handler.py:
# 1) Keine redundanten get_player_info()-Einzelcalls mehr (~500 Calls pro Lauf
#    gespart), weil teamprofile bereits i, tid, tn, fn, ln, pos, mv, pim liefert.
# 2) Inkrementeller Cache-Modus: An Nicht-Vollrefresh-Tagen (Di/Mi/Do/Sa/So)
#    werden bestehende Marktwert-Historien (player-history.json) + Performance-
#    Cache (backend/data/perf_cache.json) wiederverwendet und nur mit dem
#    heutigen Live-Marktwert aus teamprofile fortgeschrieben -> statt ~1.520
#    API-Calls nur noch ~20-60 Calls (>95% weniger Traffic, ~10x schneller).
# 3) Montags (nach dem Spieltag) und Freitags (vor dem Spieltag) – sowie per
#    ADVISOR_FULL_REFRESH=1 oder fuer neue Spieler – laeuft ein vollstaendiger
#    Abgleich gegen Kickbase mit sanftem Pacing (max_workers=3 + Jitter).

MV_FALLBACK_FIELDS = ["mv", "marketValue", "curVal"]
FULL_REFRESH_WEEKDAYS = {0, 4}  # Montag (0) & Freitag (4)
CACHE_MAX_STALE_DAYS = 3


def _load_perf_cache(path):
    if not path or not os.path.exists(path):
        return {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}
    except Exception as e:
        print(f"Warning: perf_cache konnte nicht geladen werden: {e}")
        return {}


def _save_perf_cache(path, cache_obj):
    if not path:
        return
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(cache_obj, f, ensure_ascii=False, separators=(",", ":"))
    except Exception as e:
        print(f"Warning: perf_cache konnte nicht gespeichert werden: {e}")


def _load_first_names_fallback():
    """Laedt Vornamen (fn) aus frontend/public/history/all_players.json, da der
    teamprofile-Endpoint oft nur Nachnamen (ln/n) liefert."""
    try:
        repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        all_players_path = os.path.join(repo_root, "frontend", "public", "history", "all_players.json")
        if not os.path.exists(all_players_path):
            return {}
        with open(all_players_path, "r", encoding="utf-8") as f:
            raw = json.load(f)
        if not isinstance(raw, list):
            return {}
        return {str(p["i"]): str(p["fn"]) for p in raw if isinstance(p, dict) and p.get("i") is not None and p.get("fn")}
    except Exception:
        return {}


def _build_player_info_from_roster(roster_entry, player_id, first_names_map=None):
    if not isinstance(roster_entry, dict):
        return None
    team_id = roster_entry.get("tid")
    last_name = roster_entry.get("ln") or roster_entry.get("n")
    pos = roster_entry.get("pos")
    if team_id is None or not last_name or pos is None:
        return None
    pid = roster_entry.get("i", player_id)
    first_name = roster_entry.get("fn") or (first_names_map or {}).get(str(pid), "") or ""
    return {
        "player_id": pid,
        "team_id": team_id,
        "team_name": roster_entry.get("tn") or "",
        "first_name": first_name,
        "last_name": last_name,
        "position": pos,
        "image_path": roster_entry.get("profileBig") or roster_entry.get("profile") or roster_entry.get("pim") or "",
    }


def _extract_roster_mv(roster_entry):
    if not isinstance(roster_entry, dict):
        return None
    for f in MV_FALLBACK_FIELDS:
        val = roster_entry.get(f)
        if isinstance(val, (int, float)) and val > 0:
            return val
    return None


def _build_incremental_mv_df(existing_rows, roster_mv, today_iso, last_mv_values):
    """Rekonstruiert mv_df aus player-history.json + heutigem Live-MV aus teamprofile."""
    if not existing_rows or len(existing_rows) < 10 or roster_mv is None:
        return None

    by_date = {}
    for row in existing_rows:
        if not isinstance(row, list) or len(row) < 2 or not row[0] or row[1] is None:
            continue
        by_date[str(row[0])] = float(row[1])

    if not by_date:
        return None

    latest_str = max(by_date.keys())
    try:
        latest_date = date.fromisoformat(latest_str)
        today_date = date.fromisoformat(today_iso)
    except ValueError:
        return None

    if (today_date - latest_date).days > CACHE_MAX_STALE_DAYS:
        return None

    by_date[today_iso] = float(roster_mv)
    sorted_dates = sorted(by_date.keys())[-last_mv_values:]
    return pd.DataFrame([{"date": d, "mv": by_date[d]} for d in sorted_dates])


def _unpack_perf_rows(compact_rows):
    """Entpackt kompakte Performance-Tupel [md, p, mp, ppm, t1, t2, t1g, t2g, won]."""
    if not isinstance(compact_rows, list) or not compact_rows:
        return []
    result = []
    for r in compact_rows:
        if not isinstance(r, list) or len(r) < 9:
            continue
        result.append({
            "md": r[0],
            "date": r[0],
            "p": r[1],
            "mp": r[2],
            "ppm": r[3],
            "t1": r[4],
            "t2": r[5],
            "t1g": r[6],
            "t2g": r[7],
            "won": r[8],
            "k": None,
        })
    return result


def _pack_perf_rows(perf_rows):
    packed = []
    for r in perf_rows or []:
        packed.append([
            r.get("md"),
            r.get("p"),
            r.get("mp"),
            r.get("ppm"),
            r.get("t1"),
            r.get("t2"),
            r.get("t1g"),
            r.get("t2g"),
            r.get("won"),
        ])
    return packed


def fetch_player_data(
    token,
    competition_ids,
    last_mv_values,
    last_pfm_values,
    max_workers=3,
    existing_history=None,
    perf_cache_path=None,
    force_full_refresh=None,
):
    """Fetch market-value + performance history for all players (with incremental cache)."""

    today_date = datetime.now().date()
    today_iso = today_date.isoformat()

    if force_full_refresh is None:
        env_full = str(os.environ.get("ADVISOR_FULL_REFRESH", "")).strip().lower() in ("1", "true", "yes")
        force_full_refresh = env_full or (today_date.weekday() in FULL_REFRESH_WEEKDAYS)

    existing_history = existing_history if isinstance(existing_history, dict) else {}
    perf_cache = _load_perf_cache(perf_cache_path)
    updated_perf_cache = dict(perf_cache)

    mode_label = "FULL-REFRESH" if force_full_refresh else "INKREMENTELL (Cache + Live-MV)"
    print(f"Advisor-Abrufmodus: {mode_label} (bestehende Historie: {len(existing_history)} Spieler, Perf-Cache: {len(perf_cache)} Spieler)")

    all_competitions_dfs = []
    stats = {"info_calls": 0, "mv_calls": 0, "perf_calls": 0, "cache_hits": 0}
    first_names_map = _load_first_names_fallback()

    for competition_id in competition_ids:
        raw_players = get_all_players_raw(token, competition_id)
        players = [p["i"] for p in raw_players if "i" in p]
        roster_by_id = {p["i"]: p for p in raw_players if "i" in p}
        print(f"Competition {competition_id}: {len(players)} Spieler in der Kader-Liste gefunden.")

        def process_player(player_id):
            pid_str = str(player_id)
            roster_entry = roster_by_id.get(player_id, {})
            try:
                # 1) Basisdaten direkt aus teamprofile (spart ~500 Einzelcalls!)
                player_info = _build_player_info_from_roster(roster_entry, player_id, first_names_map)
                if player_info is None:
                    time.sleep(random.uniform(0.05, 0.12))
                    player_info = get_player_info(token, competition_id, player_id)
                    stats["info_calls"] += 1

                player_team_id = player_info["team_id"]
                player_df = pd.DataFrame([player_info])
                roster_mv = _extract_roster_mv(roster_entry)

                # 2) Marktwert-Historie: inkrementell aus player-history.json + Live-MV,
                #    sonst (Full-Refresh oder neuer/veralteter Spieler) von Kickbase.
                mv_df = None
                used_mv_cache = False
                if not force_full_refresh:
                    mv_df = _build_incremental_mv_df(
                        existing_history.get(pid_str),
                        roster_mv,
                        today_iso,
                        last_mv_values,
                    )
                    if mv_df is not None and not mv_df.empty:
                        used_mv_cache = True

                if mv_df is None:
                    time.sleep(random.uniform(0.06, 0.14))
                    mv_df = pd.DataFrame(get_player_market_value(token, competition_id, player_id, last_mv_values))
                    stats["mv_calls"] += 1
                    if mv_df.empty:
                        if roster_mv:
                            mv_df = pd.DataFrame([{"mv": roster_mv, "date": today_iso}])
                            print(f"Info: Spieler {player_id} hat noch keine Marktwert-Historie, nutze aktuellen Wert {roster_mv} aus der Kader-Liste als Startpunkt.")
                        else:
                            print(f"Info: Spieler {player_id} hat weder Marktwert-Historie noch ein bekanntes Fallback-Feld ({MV_FALLBACK_FIELDS}) - wird uebersprungen.")

                if not mv_df.empty:
                    mv_df["date"] = pd.to_datetime(mv_df["date"])
                    mv_df = mv_df.sort_values("date")

                # 3) Performance-Historie: an Nicht-Vollrefresh-Tagen aus perf_cache
                #    wiederverwenden (aendert sich zwischen Spieltagen nicht).
                cached_perf = None if force_full_refresh else perf_cache.get(pid_str)
                if cached_perf:
                    perf_rows = _unpack_perf_rows(cached_perf)
                else:
                    time.sleep(random.uniform(0.06, 0.14))
                    perf_rows = get_player_performance(token, competition_id, player_id, last_pfm_values, player_team_id)
                    stats["perf_calls"] += 1
                    if perf_rows:
                        updated_perf_cache[pid_str] = _pack_perf_rows(perf_rows)

                if used_mv_cache and cached_perf:
                    stats["cache_hits"] += 1

                p_df = pd.DataFrame(perf_rows)
                if not p_df.empty:
                    p_df["date"] = pd.to_datetime(p_df["date"])
                    p_df = p_df.sort_values("date")
                else:
                    p_df = pd.DataFrame({"date": pd.to_datetime([])})
                p_df["date"] = p_df["date"].astype("datetime64[us]")

                merged_df = (
                    pd.merge_asof(mv_df, p_df, on="date", direction="backward")
                    if not mv_df.empty else pd.DataFrame()
                )

                if not p_df.empty and not mv_df.empty:
                    max_mv_date = mv_df["date"].max()
                    additional_p_df = p_df[p_df["date"] > max_mv_date]
                    merged_df = pd.concat([merged_df, additional_p_df], ignore_index=True)

                if not merged_df.empty:
                    merged_df = player_df.merge(merged_df, how="cross")
                    merged_df["competition_id"] = competition_id

                return merged_df
            except Exception as e:
                print(f"Warning: Skipping player {player_id}: {e}")
                return pd.DataFrame()

        with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as executor:
            comp_dfs = list(executor.map(process_player, players))

        valid_dfs = [df.dropna(how="all", axis=1) for df in comp_dfs if df is not None and not df.empty]
        if valid_dfs:
            comp_final_df = pd.concat(valid_dfs, ignore_index=True)
            all_competitions_dfs.append(comp_final_df)

    if updated_perf_cache and perf_cache_path:
        _save_perf_cache(perf_cache_path, updated_perf_cache)

    print(
        f"Kickbase-Abrufstatistik: cache_hits={stats['cache_hits']}, "
        f"info_calls={stats['info_calls']}, mv_calls={stats['mv_calls']}, perf_calls={stats['perf_calls']}"
    )

    if not all_competitions_dfs:
        return pd.DataFrame()

    final_df = pd.concat(all_competitions_dfs, ignore_index=True)

    for required_str_col in ("first_name", "last_name", "team_name", "image_path"):
        if required_str_col not in final_df.columns:
            final_df[required_str_col] = ""
        else:
            final_df[required_str_col] = final_df[required_str_col].fillna("")

    if "k" in final_df.columns:
        final_df["k"] = final_df["k"].apply(
            lambda x: ",".join(map(str, x)) if isinstance(x, list) else (None if x is None else str(x))
        )

    return final_df
