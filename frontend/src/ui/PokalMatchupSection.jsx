import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw, Trophy } from './icons';
import ManagerAvatar from './ManagerAvatar';
import LiveLineupPitch from './LiveLineupGrid';
import { buildLineupWithDummies, resolveLivePlayerPoints } from '../liveLineupUtils';
import { loadPlayerCatalogBundle } from '../playerDetailData';
import { isPokalRoundLiveWindow } from '../matchdaySchedule';
import { readCachedSnapshot, saveCachedSnapshot } from '../livePointsStore';

const ROUND_MAP = [
  { name: 'Sechzehntelfinale', keys: ['roundOf32Left', 'roundOf32Right'] },
  { name: 'Achtelfinale', keys: ['roundOf16Left', 'roundOf16Right'] },
  { name: 'Viertelfinale', keys: ['quarterFinalsLeft', 'quarterFinalsRight'] },
  { name: 'Halbfinale', keys: ['semiFinalsLeft', 'semiFinalsRight'] },
  { name: 'Finale', keys: ['final'] },
];

function findPokalMatch(pokalData, matchId, name1, name2) {
  if (!pokalData) return null;
  const schedule = pokalData.meta?.roundSchedule || {};

  if (matchId) {
    for (const round of ROUND_MAP) {
      for (const key of round.keys) {
        const found = (pokalData[key] || []).find((m) => m.id === matchId);
        if (found) {
          return {
            match: found,
            roundName: round.name,
            schedule: schedule[round.name] || null,
          };
        }
      }
    }
  }

  // Fallback: falls nur beide Namen bekannt sind, neueste Begegnung im Pokal finden
  if (name1 && name2) {
    for (let i = ROUND_MAP.length - 1; i >= 0; i--) {
      const round = ROUND_MAP[i];
      for (const key of round.keys) {
        const found = (pokalData[key] || []).find(
          (m) =>
            (m.p1 === name1 && m.p2 === name2) ||
            (m.p1 === name2 && m.p2 === name1)
        );
        if (found) {
          return {
            match: found,
            roundName: round.name,
            schedule: schedule[round.name] || null,
          };
        }
      }
    }
  }

  return null;
}

const PokalMatchupSection = ({ pokalMatchId, user1, user2, dataBase = '' }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pokalData, setPokalData] = useState(null);
  const [lineupsFile, setLineupsFile] = useState(null);
  const [catalogBundle, setCatalogBundle] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);

  // 'u1' = user1 (links, #ff5c3e), 'u2' = user2 (rechts, #3b82f6)
  // Per URL-Parameter `side` synchronisiert, damit Zurueck-Navigation aus
  // /live-player oder /player/:id exakt auf dem zuvor betrachteten Kader bleibt.
  const activeSide = searchParams.get('side') === 'u2' ? 'u2' : 'u1';
  const setActiveSide = useCallback((nextSide) => {
    const normalized = nextSide === 'u2' ? 'u2' : 'u1';
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('side', normalized);
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  // On-demand Live-/Fallback-Ergebnisse pro userId, damit Hin- und Herschalten sofort geht
  const [liveByUserId, setLiveByUserId] = useState({});
  const [liveRefreshing, setLiveRefreshing] = useState(false);
  const inFlightIdsRef = useRef(new Set());

  const currentKey = pokalMatchId || '__default__';
  const initialLoading = loadedKey !== currentKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`${dataBase}/pokal-data.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${dataBase}/history/pokal-lineups.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      loadPlayerCatalogBundle().catch(() => null),
    ]).then(([pokalJson, lineupsJson, bundle]) => {
      if (cancelled) return;
      setPokalData(pokalJson);
      setLineupsFile(lineupsJson);
      setCatalogBundle(bundle);
      setLoadedKey(currentKey);
    });
    return () => {
      cancelled = true;
    };
  }, [currentKey, dataBase]);

  const matchInfo = useMemo(
    () => findPokalMatch(pokalData, pokalMatchId, user1?.name, user2?.name),
    [pokalData, pokalMatchId, user1?.name, user2?.name]
  );

  const match = matchInfo?.match || null;
  const roundName = matchInfo?.roundName || null;
  const schedule = matchInfo?.schedule || null;
  const matchday = schedule?.matchday ?? null;

  // Reihenfolge aus pokal-data.json auf (user1, user2) abbilden, falls user1 im Bracket p2 ist
  const isReversed = Boolean(match && user1?.name && match.p2 === user1.name && match.p1 === user2?.name);
  const score1 = match ? (isReversed ? match.score2 : match.score1) : null;
  const score2 = match ? (isReversed ? match.score1 : match.score2) : null;
  const winner1 = match ? (isReversed ? match.winner === 2 : match.winner === 1) : false;
  const winner2 = match ? (isReversed ? match.winner === 1 : match.winner === 2) : false;

  const isLiveWindow = Boolean(
    match && !match.winner && !match.walkover && isPokalRoundLiveWindow(schedule)
  );
  const isProvisional = Boolean(match?.provisional || isLiveWindow);

  const user1Id = user1?.id ? String(user1.id) : null;
  const user2Id = user2?.id ? String(user2.id) : null;
  const activeUser = activeSide === 'u1' ? user1 : user2;
  const activeUserId = activeUser?.id ? String(activeUser.id) : null;

  const staticDayEntry = matchday != null ? lineupsFile?.matchdays?.[String(matchday)] : null;
  const staticManagerEntry = activeUserId ? staticDayEntry?.managers?.[activeUserId] || null : null;

  const extractLiveScore = (liveData) => {
    if (!liveData || liveData.unavailable) return null;
    if (typeof liveData.officialPoints === 'number') return liveData.officialPoints;
    if (Array.isArray(liveData.players) && liveData.players.length > 0) {
      return liveData.players.reduce((s, p) => s + (p?.points || 0), 0);
    }
    return null;
  };

  const cachedDayScores = useMemo(
    () => (matchday != null ? readCachedSnapshot('pokal_live_scores')?.[matchday] || null : null),
    [matchday]
  );

  const liveScore1 = user1Id ? extractLiveScore(liveByUserId[user1Id]) : null;
  const liveScore2 = user2Id ? extractLiveScore(liveByUserId[user2Id]) : null;
  const staticLineupScore1 = user1Id && typeof staticDayEntry?.managers?.[user1Id]?.pointsMatchday === 'number'
    ? staticDayEntry.managers[user1Id].pointsMatchday
    : null;
  const staticLineupScore2 = user2Id && typeof staticDayEntry?.managers?.[user2Id]?.pointsMatchday === 'number'
    ? staticDayEntry.managers[user2Id].pointsMatchday
    : null;
  const cachedScore1 = user1Id && typeof cachedDayScores?.[user1Id]?.livePoints === 'number'
    ? cachedDayScores[user1Id].livePoints
    : null;
  const cachedScore2 = user2Id && typeof cachedDayScores?.[user2Id]?.livePoints === 'number'
    ? cachedDayScores[user2Id].livePoints
    : null;

  const displayScore1 = isProvisional
    ? (liveScore1 ?? cachedScore1 ?? staticLineupScore1 ?? score1)
    : score1;
  const displayScore2 = isProvisional
    ? (liveScore2 ?? cachedScore2 ?? staticLineupScore2 ?? score2)
    : score2;
  const activeScore = activeSide === 'u1' ? displayScore1 : displayScore2;

  const hasResult = Boolean(
    match &&
      (match.winner != null ||
        isProvisional ||
        (displayScore1 || 0) !== 0 ||
        (displayScore2 || 0) !== 0)
  );

  const isUpcoming = Boolean(match && !hasResult);
  const needsLiveFetchFor = useCallback(
    (uid) =>
      Boolean(
        !initialLoading &&
          match &&
          matchday != null &&
          uid &&
          !isUpcoming &&
          (isProvisional || !staticDayEntry?.managers?.[uid])
      ),
    [initialLoading, match, matchday, isUpcoming, isProvisional, staticDayEntry]
  );

  const needsLiveFetch = needsLiveFetchFor(activeUserId);

  // Live-/API-Abruf fuer beide Pokal-Teilnehmer bei laufenden Runden oder
  // falls fuer einen Manager noch kein Eintrag in pokal-lineups.json existiert.
  const fetchLiveForUsers = useCallback(
    (targetIds, { force = false } = {}) => {
      if (matchday == null) return Promise.resolve();
      const toFetch = targetIds.filter((uid) => {
        if (!uid) return false;
        const reqKey = `${matchday}:${uid}`;
        if (inFlightIdsRef.current.has(reqKey)) return false;
        if (!force && liveByUserId[uid]) return false;
        return force || needsLiveFetchFor(uid);
      });
      if (toFetch.length === 0) return Promise.resolve();

      return Promise.all(
        toFetch.map(async (uid) => {
          const reqKey = `${matchday}:${uid}`;
          inFlightIdsRef.current.add(reqKey);
          try {
            let json = null;
            const res = await fetch(
              `/api/live-lineup?leagueKey=POKAL&userId=${encodeURIComponent(uid)}&dayNumber=${encodeURIComponent(String(matchday))}`
            );
            if (res.ok) {
              json = await res.json();
            }

            // Fallback: Falls POKAL-Login auf Vercel nicht verfuegbar ist (z.B. 502),
            // aber die Pokal-Aufstellung in pokal-lineups.json bereits vorliegt,
            // laden wir die Live-Punkte & Events aller aufgestellten Spieler ueber
            // den wettbewerbsweiten playercenter-Pfad (onlyPlayerIds).
            const staticEntry = staticDayEntry?.managers?.[uid];
            if ((!json || !Array.isArray(json.players) || json.players.length === 0) && staticEntry?.players?.length > 0) {
              const staticIds = staticEntry.players
                .map((p) => p?.playerId)
                .filter((id) => id != null && /^\d+$/.test(String(id)))
                .map(String);
              if (staticIds.length > 0) {
                const fallbackRes = await fetch(
                  `/api/live-lineup?leagueKey=L1&userId=1&dayNumber=${encodeURIComponent(String(matchday))}&onlyPlayerIds=${encodeURIComponent(staticIds.join(','))}`
                );
                if (fallbackRes.ok) {
                  const fallbackJson = await fallbackRes.json();
                  if (Array.isArray(fallbackJson?.players) && fallbackJson.players.length > 0) {
                    const emptySlots = staticEntry.emptySlots ?? 0;
                    const liveSum = fallbackJson.players.reduce((s, p) => s + (typeof p?.points === 'number' ? p.points : 0), 0);
                    json = {
                      ...fallbackJson,
                      emptySlots,
                      officialPoints: liveSum - emptySlots * 100,
                    };
                  }
                }
              }
            }

            setLiveByUserId((prev) => ({
              ...prev,
              [uid]: json || { players: [], unavailable: true },
            }));
            if (json && !json.unavailable) {
              const pts =
                typeof json.officialPoints === 'number'
                  ? json.officialPoints
                  : Array.isArray(json.players) && json.players.length > 0
                    ? json.players.reduce((s, p) => s + (p?.points || 0), 0) - (json.emptySlots ?? 0) * 100
                    : null;
              if (pts != null) {
                const prevSnap = readCachedSnapshot('pokal_live_scores') || {};
                saveCachedSnapshot('pokal_live_scores', {
                  ...prevSnap,
                  [matchday]: {
                    ...(prevSnap[matchday] || {}),
                    [uid]: { livePoints: pts, hasLineup: true },
                  },
                });
              }
            }
          } catch {
            setLiveByUserId((prev) => ({
              ...prev,
              [uid]: { players: [], unavailable: true },
            }));
          } finally {
            inFlightIdsRef.current.delete(reqKey);
          }
        })
      );
    },
    [matchday, liveByUserId, needsLiveFetchFor, staticDayEntry]
  );

  const handleRefreshLive = useCallback(() => {
    const ids = [user1Id, user2Id].filter(Boolean);
    if (ids.length === 0) return;
    setLiveRefreshing(true);
    fetchLiveForUsers(ids, { force: true }).finally(() => setLiveRefreshing(false));
  }, [user1Id, user2Id, fetchLiveForUsers]);

  useEffect(() => {
    const ids = [user1Id, user2Id].filter(Boolean);
    if (ids.length === 0) return;
    fetchLiveForUsers(ids, { force: false });
  }, [user1Id, user2Id, fetchLiveForUsers]);

  // Bevorzuge Live-API bei provisorischer/laufender Runde, sonst das gespeicherte pokal-lineups.json
  const activeSource = useMemo(() => {
    if (!activeUserId) return null;
    const liveData = liveByUserId[activeUserId];
    if (isProvisional && liveData && Array.isArray(liveData.players) && liveData.players.length > 0) {
      return {
        source: 'live',
        players: liveData.players,
        officialPoints: liveData.officialPoints ?? null,
        emptySlots: liveData.emptySlots ?? 0,
      };
    }
    if (staticManagerEntry) {
      return {
        source: 'static',
        players: staticManagerEntry.players || [],
        officialPoints: staticManagerEntry.pointsMatchday ?? null,
        emptySlots: staticManagerEntry.emptySlots ?? 0,
      };
    }
    if (liveData && !liveData.unavailable) {
      return {
        source: 'live',
        players: liveData.players || [],
        officialPoints: liveData.officialPoints ?? null,
        emptySlots: liveData.emptySlots ?? 0,
      };
    }
    return null;
  }, [activeUserId, isProvisional, liveByUserId, staticManagerEntry]);

  const enrichedLineup = useMemo(() => {
    if (!activeSource || !Array.isArray(activeSource.players) || activeSource.players.length === 0) {
      return null;
    }
    const catalogMap = catalogBundle?.catalogMap;
    const teamLogosById = catalogBundle?.teamLogosById;
    const mapped = activeSource.players
      .filter((p) => p && !p.error && p.playerId != null)
      .map((p) => {
        const pid = String(p.playerId);
        const full = catalogMap?.get(pid);
        const fullName = full ? `${full.fn || ''} ${full.ln || ''}`.trim() : p.name;
        const tid = p.teamId != null ? String(p.teamId) : full?.tid != null ? String(full.tid) : null;
        const oppTid = p.opponentTeamId != null ? String(p.opponentTeamId) : null;
        return {
          id: pid,
          position: full?.pos || 3,
          name: fullName || p.name || 'Spieler',
          lastName: full?.ln || p.name || 'Spieler',
          points: resolveLivePlayerPoints(p),
          imagePath: full?.pim || p.imagePath || null,
          events: Array.isArray(p.events) ? p.events : [],
          teamLogo: tid ? teamLogosById?.get(tid) || null : null,
          opponentLogo: oppTid ? teamLogosById?.get(oppTid) || null : null,
          goalsFor: p.goalsFor,
          goalsAgainst: p.goalsAgainst,
          matchStatus: p.matchStatus,
          matchMinute: p.matchMinute,
        };
      });
    if (mapped.length === 0) return null;
    return buildLineupWithDummies(mapped);
  }, [activeSource, catalogBundle]);

  const displayTotalPoints = useMemo(() => {
    if (typeof activeSource?.officialPoints === 'number') return activeSource.officialPoints;
    if (hasResult && typeof activeScore === 'number') return activeScore;
    if (activeSource?.players?.length) {
      return activeSource.players.reduce((s, p) => s + (p?.points || 0), 0);
    }
    return null;
  }, [activeSource, activeScore, hasResult]);

  const isLoadingActiveLineup = Boolean(initialLoading || (needsLiveFetch && activeUserId && !liveByUserId[activeUserId]));

  // Falls kein Pokal-Match gefunden wurde, normalen VS-Header als Fallback zeigen
  if (!initialLoading && !match) {
    return (
      <div className="flex items-center justify-between mb-8 sm:mb-10 gap-2 sm:gap-6">
        <div className="flex flex-col items-center gap-2 w-[42%] sm:w-2/5 min-w-0">
          <ManagerAvatar name={user1.name} ringColor="#ff5c3e" size={112} />
          <div className="min-w-0 text-center">
            <h1 className="text-sm sm:text-2xl font-semibold tracking-tight text-white truncate">{user1.name}</h1>
            <div className="text-[10px] sm:text-sm font-medium text-[#ff5c3e] mt-0.5">Platz #{user1.rank}</div>
          </div>
        </div>
        <div className="text-lg sm:text-3xl font-black text-[#2e2e2e] italic shrink-0">VS</div>
        <div className="flex flex-col items-center gap-2 w-[42%] sm:w-2/5 min-w-0">
          <ManagerAvatar name={user2.name} ringColor="#3b82f6" size={112} />
          <div className="min-w-0 text-center">
            <h1 className="text-sm sm:text-2xl font-semibold tracking-tight text-white truncate">{user2.name}</h1>
            <div className="text-[10px] sm:text-sm font-medium text-[#3b82f6] mt-0.5">Platz #{user2.rank}</div>
          </div>
        </div>
      </div>
    );
  }

  const handlePlayerClick = (player) => {
    if (!player) return;
    navigate('/live-player', { state: { player: { ...player, matchday }, matchday } });
  };

  const statusLabel = match?.walkover
    ? 'Kampflos'
    : isProvisional
      ? 'Vorläufig'
      : match?.winner
        ? 'Endstand'
        : 'Anstehend';

  const statusTextClass = isProvisional
    ? 'text-amber-300'
    : match?.winner
      ? 'text-emerald-400'
      : 'text-[#c4b5fd]';

  const emptySlotsCount = activeSource?.emptySlots || 0;
  const playerPointsSum = (activeSource?.players || []).reduce((s, p) => s + (p?.points || 0), 0);
  const hasPenaltyDiff =
    emptySlotsCount > 0 &&
    typeof displayTotalPoints === 'number' &&
    displayTotalPoints !== playerPointsSum;

  return (
    <section className="mb-10">
      {/* Kompakte Pokal-Rundenzeile (kartenlos) */}
      <div className="flex items-center justify-center gap-2 mb-5 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#8b92a5]">
        <Trophy size={12} className="text-[#8b5cf6] shrink-0" />
        <span className="text-[#c4b5fd]">{roundName || 'Pokal'}</span>
        {schedule && (
          <>
            <span className="opacity-40">·</span>
            <span>ST {schedule.matchday}</span>
          </>
        )}
        {match && (
          <>
            <span className="opacity-40">·</span>
            <span className={statusTextClass}>{statusLabel}</span>
            {isProvisional && (
              <button
                type="button"
                onClick={handleRefreshLive}
                disabled={liveRefreshing}
                title="Live-Punkte aktualisieren"
                className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 text-[9px] font-bold text-amber-200 hover:bg-amber-500/25 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw size={10} className={liveRefreshing ? 'animate-spin' : ''} />
                <span>Live</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Einheitlicher VS-Header: Avatare & Namen sind direkt klickbare Umschalter, Ergebnis mittig */}
      <div className="flex items-center justify-between mb-6 gap-2 sm:gap-6">
        <button
          type="button"
          onClick={() => setActiveSide('u1')}
          className={`flex flex-col items-center gap-2 w-[38%] sm:w-2/5 min-w-0 transition-opacity cursor-pointer ${
            activeSide === 'u1' ? 'opacity-100' : 'opacity-55 hover:opacity-85'
          }`}
        >
          <ManagerAvatar name={user1.name} ringColor="#ff5c3e" size={104} ringWidth={activeSide === 'u1' ? 2 : 1.2} />
          <div className="min-w-0 w-full text-center">
            <h1 className="text-sm sm:text-2xl font-semibold tracking-tight text-white truncate">{user1.name}</h1>
            <div className="text-[10px] sm:text-sm font-medium text-[#ff5c3e] mt-0.5">Platz #{user1.rank}</div>
          </div>
        </button>

        <div className="flex flex-col items-center shrink-0 px-1">
          {hasResult ? (
            <div className="text-base sm:text-3xl font-black tabular-nums whitespace-nowrap tracking-tight">
              <span className={winner1 ? 'text-emerald-400' : 'text-gray-300'}>{displayScore1 ?? 0}</span>
              <span className="text-gray-600 mx-1 sm:mx-2">:</span>
              <span className={winner2 ? 'text-emerald-400' : 'text-gray-300'}>{displayScore2 ?? 0}</span>
            </div>
          ) : (
            <div className="text-lg sm:text-3xl font-black text-[#2e2e2e] italic">VS</div>
          )}
          {schedule?.date && (
            <span className="text-[9px] sm:text-[11px] font-medium text-[#626978] mt-1 tabular-nums">
              {schedule.date}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setActiveSide('u2')}
          className={`flex flex-col items-center gap-2 w-[38%] sm:w-2/5 min-w-0 transition-opacity cursor-pointer ${
            activeSide === 'u2' ? 'opacity-100' : 'opacity-55 hover:opacity-85'
          }`}
        >
          <ManagerAvatar name={user2.name} ringColor="#3b82f6" size={104} ringWidth={activeSide === 'u2' ? 2 : 1.2} />
          <div className="min-w-0 w-full text-center">
            <h1 className="text-sm sm:text-2xl font-semibold tracking-tight text-white truncate">{user2.name}</h1>
            <div className="text-[10px] sm:text-sm font-medium text-[#3b82f6] mt-0.5">Platz #{user2.rank}</div>
          </div>
        </button>
      </div>

      {/* Schlanker 2-Wege-Umschalter direkt ueber dem Spielfeld (wie ModeSwitch im Live-Tab) */}
      <div className="oct-md flex gap-1.5 bg-[#171717] border border-[#2e2e2e] rounded-xl p-1 mb-3">
        <button
          type="button"
          onClick={() => setActiveSide('u1')}
          className={`oct-sm oct-bd-none px-3 py-2 rounded-lg text-xs tracking-wide transition-all flex-1 truncate cursor-pointer ${
            activeSide === 'u1'
              ? 'bg-[#ff5c3e] text-white font-semibold shadow-sm'
              : 'text-[#8b92a5] font-medium hover:text-white'
          }`}
        >
          Kader {user1.name}
        </button>
        <button
          type="button"
          onClick={() => setActiveSide('u2')}
          className={`oct-sm oct-bd-none px-3 py-2 rounded-lg text-xs tracking-wide transition-all flex-1 truncate cursor-pointer ${
            activeSide === 'u2'
              ? 'bg-[#3b82f6] text-white font-semibold shadow-sm'
              : 'text-[#8b92a5] font-medium hover:text-white'
          }`}
        >
          Kader {user2.name}
        </button>
      </div>

      {/* Pokal-Startelf des gewaehlten Spielers */}
      {isUpcoming ? (
        <div className="card-surface oct-md rounded-2xl px-4 py-7 text-center border border-white/10">
          <div className="text-xs font-bold uppercase tracking-widest text-[#c4b5fd] mb-1">
            Pokal-Kader noch offen
          </div>
          <p className="text-xs text-[#8b92a5]">
            Die Aufstellungen von <span className="text-white font-semibold">{user1.name}</span> und{' '}
            <span className="text-white font-semibold">{user2.name}</span> erscheinen hier automatisch ab Anpfiff
            {schedule ? ` (BL-Spieltag ${schedule.matchday} · ${schedule.date})` : ''}.
          </p>
        </div>
      ) : isLoadingActiveLineup ? (
        <div className="card-surface oct-md rounded-2xl h-[360px] animate-pulse border border-white/10 flex items-center justify-center">
          <span className="text-xs font-semibold text-[#8b92a5]">
            Lade Pokal-Kader von {activeUser?.name}…
          </span>
        </div>
      ) : enrichedLineup ? (
        <div>
          <LiveLineupPitch
            key={`${match?.id || 'pokal'}-${activeUserId}`}
            lineup={enrichedLineup}
            totalPoints={displayTotalPoints}
            onPlayerClick={handlePlayerClick}
          />
          {hasPenaltyDiff && (
            <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200/90 text-center">
              Spielerpunkte: <span className="font-bold tabular-nums">{playerPointsSum}</span> ·{' '}
              {emptySlotsCount} {emptySlotsCount === 1 ? 'leere Position' : 'leere Positionen'} (−{emptySlotsCount * 100} Pkt.) → Offiziell:{' '}
              <span className="font-bold tabular-nums">{displayTotalPoints}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="card-surface oct-md rounded-2xl px-4 py-7 text-center border border-white/10">
          <div className="text-xs font-bold uppercase tracking-widest text-[#8b92a5] mb-1">
            Kein Pokal-Kader aufgestellt
          </div>
          <p className="text-xs text-[#626978]">
            Für <span className="text-gray-300 font-semibold">{activeUser?.name}</span> liegt für diese Pokalrunde
            {schedule ? ` (BL-Spieltag ${schedule.matchday})` : ''} keine Startelf in der Pokal-Liga vor
            {match?.walkover ? ' (Nichtantritt / kampflos)' : ''}.
          </p>
        </div>
      )}
    </section>
  );
};

export default PokalMatchupSection;
