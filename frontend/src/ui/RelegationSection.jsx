import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from './icons';
import ManagerAvatar from './ManagerAvatar';
import ManagerRatingHex from './ManagerRatingHex';
import { fetchJsonCached } from '../appPrefetch';
import { isPokalRoundLiveWindow } from '../matchdaySchedule';
import { readCachedSnapshot, saveCachedSnapshot } from '../livePointsStore';

const RELEGATION_MATCHDAY = 14;
const RELEGATION_DATE_FALLBACK = '19.12.2026';
const UPPER_GAP_THRESHOLD = 1050;
const CHASER_GAP_THRESHOLD = 650;

const parsePoints = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  return parseInt(String(val).replace(/\./g, ''), 10) || 0;
};

const formatPoints = (val) => {
  if (val == null || !Number.isFinite(val)) return '–';
  return Math.round(val).toLocaleString('de-DE');
};

const isPlaceholderName = (name) => !name || name.startsWith('Sieger') || name === 'Freilos';

const normalizeLeagueOrder = (leagues = []) => {
  const sorted = leagues.map((league) => ({
    ...league,
    sortedUsers: [...(league.users || [])].sort(
      (a, b) => parsePoints(b.points) - parsePoints(a.points)
    ),
  }));
  const findByNum = (num, fallbackIdx) =>
    sorted.find((l) => String(l.name || '').replace(/\s+/g, '').toUpperCase().includes(`LIGA${num}`)) ||
    sorted[fallbackIdx] ||
    null;
  return {
    l1: findByNum(1, 0),
    l2: findByNum(2, 1),
    l3: findByNum(3, 2),
  };
};

const getArenaScore = ({ manager, liveScores, staticManagers, pokalFinal }) => {
  if (!manager) return null;
  const uid = String(manager.id);

  if (liveScores?.[uid] && typeof liveScores[uid].livePoints === 'number') {
    return liveScores[uid].livePoints;
  }

  const staticEntry = staticManagers?.[uid];
  if (staticEntry && typeof staticEntry.pointsMatchday === 'number') {
    return staticEntry.pointsMatchday;
  }

  if (pokalFinal) {
    const hasFinalScore =
      pokalFinal.winner != null ||
      pokalFinal.provisional ||
      (pokalFinal.score1 || 0) !== 0 ||
      (pokalFinal.score2 || 0) !== 0;
    if (hasFinalScore) {
      if (pokalFinal.p1 === manager.name && typeof pokalFinal.score1 === 'number') {
        return pokalFinal.score1;
      }
      if (pokalFinal.p2 === manager.name && typeof pokalFinal.score2 === 'number') {
        return pokalFinal.score2;
      }
    }
  }

  return null;
};

// Normale Liga-Karte (identisches Design zu UserRow in Dashboard.jsx)
const RelegationRow = ({ entry, displayRank, isWinner, routeBase = '', rating = null }) => {
  const { manager, leagueColor, badgeLabel, score } = entry;
  const pointsDisplay = score != null ? formatPoints(score) : '–';

  return (
    <Link to={`${routeBase}/user/${manager.id}`} className="block transition-transform active:scale-95">
      <div
        className="flex items-center p-3 mb-2.5 card-surface oct-md rounded-[14px] shadow-sm relative overflow-hidden group hover:border-[#ff5c3e]/50 hover:bg-[#202020] transition-all cursor-pointer"
        style={
          isWinner
            ? { borderColor: '#22c55e66', '--oct-bd': '#22c55e66' }
            : undefined
        }
      >
        {isWinner && (
          <div
            className="absolute left-0 top-0 bottom-0 w-[3.5px] pointer-events-none"
            style={{
              backgroundColor: '#22c55e',
              clipPath: 'polygon(0 7px, 100% 3.5px, 100% calc(100% - 3.5px), 0 calc(100% - 7px))',
            }}
          />
        )}

        <div className="w-8 flex justify-center items-center text-xs font-semibold text-[#8b92a5] shrink-0">
          {isWinner ? <Trophy size={18} color="#eab308" strokeWidth={2.5} /> : displayRank}
        </div>

        <div className="relative ml-2 shrink-0 flex items-center justify-center">
          <ManagerAvatar name={manager.name} size={46} />
          {rating && (
            <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 z-10 flex items-center justify-center leading-none pointer-events-none">
              <ManagerRatingHex rating={rating} size={28} backdrop />
            </div>
          )}
        </div>

        <div className={`${rating ? 'ml-4' : 'ml-3'} flex-1 flex flex-col justify-center min-w-0`}>
          <div className="text-[15px] font-semibold tracking-wide text-gray-100 truncate">
            {manager.name}
          </div>
          <span
            className="oct-sm oct-bd-none mt-1 inline-flex items-center self-start text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded"
            style={{ backgroundColor: `${leagueColor}26`, color: leagueColor }}
          >
            {badgeLabel}
          </span>
        </div>

        <div className="text-right mr-2 shrink-0">
          <div className="text-[17px] font-bold tabular-nums" style={{ color: leagueColor }}>
            {pointsDisplay}
          </div>
          <div className="text-[10px] font-semibold text-[#626978] tracking-widest mt-0.5 uppercase">
            Punkte
          </div>
        </div>
      </div>
    </Link>
  );
};

const RelegationColumn = ({ title, accentColor, entries, phase, routeBase = '', managerRatings = null }) => {
  const hasAnyScore = phase !== 'upcoming' && entries.some((e) => typeof e.score === 'number');
  const sortedEntries = useMemo(() => {
    if (!hasAnyScore) return entries;
    return [...entries].sort((a, b) => {
      const aPts = typeof a.score === 'number' ? a.score : -Infinity;
      const bPts = typeof b.score === 'number' ? b.score : -Infinity;
      if (bPts !== aPts) return bPts - aPts;
      return parsePoints(b.manager.points) - parsePoints(a.manager.points);
    });
  }, [entries, hasAnyScore]);

  const topScore =
    phase === 'final' && sortedEntries.length >= 2 && typeof sortedEntries[0]?.score === 'number'
      ? sortedEntries[0].score
      : null;
  const hasUniqueWinner =
    topScore != null &&
    (typeof sortedEntries[1]?.score !== 'number' || sortedEntries[0].score > sortedEntries[1].score);

  return (
    <div className="flex-1 w-full lg:w-1/2 min-w-0 px-0 sm:px-2.5">
      <div className="flex items-center mb-4 mt-4 lg:mt-0">
        <div className="w-1 h-5 mr-3 rounded-full" style={{ backgroundColor: accentColor }} />
        <h2 className="text-sm sm:text-base font-bold tracking-wider uppercase text-gray-200">
          {title}
        </h2>
      </div>
      <div className="flex flex-col">
        {sortedEntries.map((entry, idx) => (
          <RelegationRow
            key={entry.manager.id}
            entry={entry}
            displayRank={idx + 1}
            isWinner={hasUniqueWinner && idx === 0}
            routeBase={routeBase}
            rating={managerRatings?.[entry.manager.id] || null}
          />
        ))}
      </div>
    </div>
  );
};

const RelegationSection = ({ data, dataBase = '', routeBase = '', managerRatings = null }) => {
  const isArchive = Boolean(dataBase);
  const [pokalData, setPokalData] = useState(null);
  const [pokalLineups, setPokalLineups] = useState(null);
  const [liveScores, setLiveScores] = useState(
    () => (isArchive ? {} : (readCachedSnapshot('pokal_live_scores')?.[RELEGATION_MATCHDAY] || {}))
  );
  const liveFetchedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchJsonCached(`${dataBase}/pokal-data.json`).catch(() => null),
      fetch(`${dataBase}/history/pokal-lineups.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([pokalJson, lineupsJson]) => {
      if (cancelled) return;
      setPokalData(pokalJson);
      setPokalLineups(lineupsJson);
    });
    return () => {
      cancelled = true;
    };
  }, [dataBase]);

  const { l1, l2, l3 } = useMemo(() => normalizeLeagueOrder(data?.leagues || []), [data]);

  const managerByName = useMemo(() => {
    const map = {};
    const pairs = [
      [l1, 'Liga 1', l1?.color || '#3b82f6'],
      [l2, 'Liga 2', l2?.color || '#f97316'],
      [l3, 'Liga 3', l3?.color || '#22c55e'],
    ];
    for (const [league, label, color] of pairs) {
      if (!league) continue;
      league.sortedUsers.forEach((u, idx) => {
        map[u.name] = { manager: u, leagueLabel: label, leagueColor: color, rank: idx + 1 };
      });
    }
    return map;
  }, [l1, l2, l3]);

  const pokalFinal = pokalData?.final?.[0] || null;
  const finaleSchedule = useMemo(
    () =>
      pokalData?.meta?.roundSchedule?.Finale || {
        matchday: RELEGATION_MATCHDAY,
        date: RELEGATION_DATE_FALLBACK,
      },
    [pokalData]
  );
  const md14Static = pokalLineups?.matchdays?.[String(RELEGATION_MATCHDAY)] || null;
  const currentMatchday = Number(data?.matchday || 0);

  const phase = useMemo(() => {
    const isFinalLineups = Boolean(md14Static?.final);
    const pokalFinalDecided = Boolean(pokalFinal?.winner != null);
    const inLiveWindow = isPokalRoundLiveWindow(finaleSchedule, currentMatchday);

    if (isFinalLineups || (currentMatchday >= RELEGATION_MATCHDAY && pokalFinalDecided && !inLiveWindow)) {
      return 'final';
    }
    if (
      inLiveWindow ||
      Boolean(pokalFinal?.provisional) ||
      (md14Static && Object.keys(md14Static.managers || {}).length > 0) ||
      currentMatchday >= RELEGATION_MATCHDAY
    ) {
      return 'live';
    }
    return 'upcoming';
  }, [md14Static, pokalFinal, finaleSchedule, currentMatchday]);

  const { liga1Entries, liga2Entries, allIds } = useMemo(() => {
    const staticManagers = md14Static?.managers || null;
    const pokalFinalistNames = new Set(
      [pokalFinal?.p1, pokalFinal?.p2].filter((n) => n && !isPlaceholderName(n))
    );
    const pokalWinnerName =
      pokalFinal?.winner === 1
        ? pokalFinal.p1
        : pokalFinal?.winner === 2
          ? pokalFinal.p2
          : null;

    const addUnique = (list, seen, manager, leagueLabel, leagueColor, rank, extraTag = null) => {
      if (!manager || seen.has(manager.id)) return;
      seen.add(manager.id);
      const isPokalWinner = pokalWinnerName && manager.name === pokalWinnerName;
      const isPokalFinalist = !pokalWinnerName && pokalFinalistNames.has(manager.name);
      const pokalSuffix = isPokalWinner
        ? ' · Pokalsieger'
        : extraTag
          ? ` · ${extraTag}`
          : isPokalFinalist
            ? ' · Pokalfinale'
            : '';
      const score = phase === 'upcoming'
        ? null
        : getArenaScore({ manager, liveScores, staticManagers, pokalFinal });

      list.push({
        manager,
        leagueColor,
        badgeLabel: `${leagueLabel} · #${rank}${pokalSuffix}`,
        score,
      });
    };

    const l1List = [];
    const l1Seen = new Set();
    const l2List = [];
    const l2Seen = new Set();

    const l1Rank7 = l1?.sortedUsers?.[6] || null;
    const l2Rank3 = l2?.sortedUsers?.[2] || null;
    const l2Rank7 = l2?.sortedUsers?.[6] || null;
    const l3Rank3 = l3?.sortedUsers?.[2] || null;

    if (phase === 'final') {
      // Finale Teilnehmer nach ST 14: exakt Platz 7 vs Platz 3 + ggf. Pokalsieger
      if (l1Rank7) addUnique(l1List, l1Seen, l1Rank7, 'Liga 1', l1?.color || '#3b82f6', 7);
      if (l2Rank3) addUnique(l1List, l1Seen, l2Rank3, 'Liga 2', l2?.color || '#f97316', 3);

      if (l2Rank7) addUnique(l2List, l2Seen, l2Rank7, 'Liga 2', l2?.color || '#f97316', 7);
      if (l3Rank3) addUnique(l2List, l2Seen, l3Rank3, 'Liga 3', l3?.color || '#22c55e', 3);

      if (pokalWinnerName && managerByName[pokalWinnerName]) {
        const w = managerByName[pokalWinnerName];
        if ((w.leagueLabel === 'Liga 3' && w.rank <= 2) || (w.leagueLabel === 'Liga 2' && w.rank > 2)) {
          addUnique(l1List, l1Seen, w.manager, w.leagueLabel, w.leagueColor, w.rank, 'Pokalsieger');
        } else if (w.leagueLabel === 'Liga 3' && w.rank > 2) {
          addUnique(l2List, l2Seen, w.manager, w.leagueLabel, w.leagueColor, w.rank, 'Pokalsieger');
        }
      }
    } else {
      // Vor/waehrend ST 14: alle relevanten Kandidaten mit Relegations- oder Pokalchance
      // --- Relegation Liga 1 ---
      if (l1 && l1Rank7) {
        const l1RefPts = parsePoints(l1Rank7.points);
        addUnique(l1List, l1Seen, l1Rank7, 'Liga 1', l1.color || '#3b82f6', 7);
        const l1Rank8 = l1.sortedUsers?.[7];
        if (l1Rank8 && Math.abs(parsePoints(l1Rank8.points) - l1RefPts) <= UPPER_GAP_THRESHOLD) {
          addUnique(l1List, l1Seen, l1Rank8, 'Liga 1', l1.color || '#3b82f6', 8);
        }
        const l1Rank6 = l1.sortedUsers?.[5];
        if (l1Rank6 && parsePoints(l1Rank6.points) - l1RefPts <= UPPER_GAP_THRESHOLD) {
          addUnique(l1List, l1Seen, l1Rank6, 'Liga 1', l1.color || '#3b82f6', 6);
        }
      }

      if (l2 && l2Rank3) {
        const l2RefPts = parsePoints(l2Rank3.points);
        addUnique(l1List, l1Seen, l2Rank3, 'Liga 2', l2.color || '#f97316', 3);
        l2.sortedUsers.slice(3, 6).forEach((u, offset) => {
          if (Math.abs(parsePoints(u.points) - l2RefPts) <= CHASER_GAP_THRESHOLD) {
            addUnique(l1List, l1Seen, u, 'Liga 2', l2.color || '#f97316', 4 + offset);
          }
        });
      }

      // Pokalfinalisten mit Liga-1-Relegationschance (z.B. casper via Doppel-Aufstieg)
      for (const name of pokalFinalistNames) {
        const info = managerByName[name];
        if (!info) continue;
        if (info.leagueLabel === 'Liga 3' && info.rank <= 2) {
          addUnique(l1List, l1Seen, info.manager, info.leagueLabel, info.leagueColor, info.rank, 'Pokalfinale');
        } else if (info.leagueLabel === 'Liga 2' && info.rank > 2) {
          addUnique(l1List, l1Seen, info.manager, info.leagueLabel, info.leagueColor, info.rank, 'Pokalfinale');
        }
      }

      // --- Relegation Liga 2 ---
      if (l2 && l2Rank7) {
        const l2Ref7Pts = parsePoints(l2Rank7.points);
        addUnique(l2List, l2Seen, l2Rank7, 'Liga 2', l2.color || '#f97316', 7);
        const l2Rank8 = l2.sortedUsers?.[7];
        if (l2Rank8 && Math.abs(parsePoints(l2Rank8.points) - l2Ref7Pts) <= UPPER_GAP_THRESHOLD) {
          addUnique(l2List, l2Seen, l2Rank8, 'Liga 2', l2.color || '#f97316', 8);
        }
      }

      if (l3 && l3Rank3) {
        const l3RefPts = parsePoints(l3Rank3.points);
        addUnique(l2List, l2Seen, l3Rank3, 'Liga 3', l3.color || '#22c55e', 3);
        const l3Rank2 = l3.sortedUsers?.[1];
        if (l3Rank2 && parsePoints(l3Rank2.points) - l3RefPts <= UPPER_GAP_THRESHOLD) {
          addUnique(l2List, l2Seen, l3Rank2, 'Liga 3', l3.color || '#22c55e', 2);
        }
        l3.sortedUsers.slice(3, 6).forEach((u, offset) => {
          if (Math.abs(parsePoints(u.points) - l3RefPts) <= CHASER_GAP_THRESHOLD) {
            addUnique(l2List, l2Seen, u, 'Liga 3', l3.color || '#22c55e', 4 + offset);
          }
        });
      }

      for (const name of pokalFinalistNames) {
        const info = managerByName[name];
        if (!info) continue;
        if (info.leagueLabel === 'Liga 3' && info.rank > 2) {
          addUnique(l2List, l2Seen, info.manager, info.leagueLabel, info.leagueColor, info.rank, 'Pokalfinale');
        }
      }
    }

    const ids = [...new Set([...l1Seen, ...l2Seen].map(String))];
    return { liga1Entries: l1List, liga2Entries: l2List, allIds: ids };
  }, [l1, l2, l3, managerByName, md14Static, pokalFinal, liveScores, phase]);

  useEffect(() => {
    if (phase !== 'live' || allIds.length === 0 || liveFetchedRef.current) return undefined;
    liveFetchedRef.current = true;
    let cancelled = false;
    fetch(
      `/api/live-pokal?dayNumber=${RELEGATION_MATCHDAY}&userIds=${encodeURIComponent(allIds.join(','))}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        if (json?.scores && typeof json.scores === 'object' && Object.keys(json.scores).length > 0) {
          setLiveScores(json.scores);
          const prevCache = readCachedSnapshot('pokal_live_scores') || {};
          saveCachedSnapshot('pokal_live_scores', { ...prevCache, [RELEGATION_MATCHDAY]: json.scores });
        }
      })
      .catch(() => {
        // Stiller Fallback auf statische pokal-lineups.json
      });
    return () => {
      cancelled = true;
    };
  }, [phase, allIds]);

  return (
    <div className="flex flex-col lg:flex-row gap-4 max-w-5xl mx-auto">
      <RelegationColumn
        title="Relegation Liga 1"
        accentColor={l1?.color || '#3b82f6'}
        entries={liga1Entries}
        phase={phase}
        routeBase={routeBase}
        managerRatings={managerRatings}
      />
      <RelegationColumn
        title="Relegation Liga 2"
        accentColor={l2?.color || '#f97316'}
        entries={liga2Entries}
        phase={phase}
        routeBase={routeBase}
        managerRatings={managerRatings}
      />
    </div>
  );
};

export default RelegationSection;
