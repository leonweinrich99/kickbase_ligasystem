import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  RefreshCw,
  Sparkles,
  Trophy,
} from './icons';
import ManagerAvatar from './ManagerAvatar';
import { fetchJsonCached } from '../appPrefetch';
import { isPokalRoundLiveWindow } from '../matchdaySchedule';
import { readCachedSnapshot, saveCachedSnapshot } from '../livePointsStore';

const RELEGATION_MATCHDAY = 14;
const RELEGATION_DATE_FALLBACK = '19.12.2026';
const POKAL_INVITE_URL = 'https://kickbase.go.link/join?invite_code=832b3fcafdcd4ede945d7adffbb27ea8';
const CONTENDER_GAP_THRESHOLD = 650;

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

const getScoreForManager = ({ manager, liveScores, staticManagers, pokalFinal }) => {
  if (!manager) return null;
  const uid = String(manager.id);

  // 1. Live-Punkte aus /api/live-pokal (waehrend ST 14)
  if (liveScores?.[uid] && typeof liveScores[uid].livePoints === 'number') {
    return {
      points: liveScores[uid].livePoints,
      hasLineup: Boolean(liveScores[uid].hasLineup),
      source: 'live',
    };
  }

  // 2. Gespeicherte MD14-Pokal-Lineups (pokal-lineups.json)
  const staticEntry = staticManagers?.[uid];
  if (staticEntry && typeof staticEntry.pointsMatchday === 'number') {
    return {
      points: staticEntry.pointsMatchday,
      hasLineup: Array.isArray(staticEntry.players) && staticEntry.players.length > 0,
      source: 'static',
    };
  }

  // 3. Fallback ueber pokal-data.json Finale (fuer die beiden Pokalfinalisten)
  if (pokalFinal) {
    const hasFinalScore =
      pokalFinal.winner != null ||
      pokalFinal.provisional ||
      (pokalFinal.score1 || 0) !== 0 ||
      (pokalFinal.score2 || 0) !== 0;
    if (hasFinalScore) {
      if (pokalFinal.p1 === manager.name && typeof pokalFinal.score1 === 'number') {
        return { points: pokalFinal.score1, hasLineup: true, source: 'pokal' };
      }
      if (pokalFinal.p2 === manager.name && typeof pokalFinal.score2 === 'number') {
        return { points: pokalFinal.score2, hasLineup: true, source: 'pokal' };
      }
    }
  }

  return null;
};

const ManagerSlot = ({
  manager,
  leagueLabel,
  leagueColor,
  rankLabel,
  pokalMembers,
  routeBase = '',
  align = 'left',
  isWinner = false,
  badgeText = null,
}) => {
  if (!manager) {
    return (
      <div className={`flex items-center gap-2.5 flex-1 min-w-0 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}>
        <ManagerAvatar name={null} size={46} ringColor={leagueColor} ringWidth={1.5} />
        <div className="min-w-0 flex-1">
          <div className="text-xs sm:text-sm font-bold text-gray-500">Offen</div>
          <div className="text-[10px] text-[#8b92a5]">{leagueLabel} · {rankLabel}</div>
        </div>
      </div>
    );
  }

  const isMember = pokalMembers ? pokalMembers.has(manager.name) : null;

  return (
    <Link
      to={`${routeBase}/user/${manager.id}`}
      className={`group flex items-center gap-2.5 flex-1 min-w-0 transition-opacity hover:opacity-95 ${
        align === 'right' ? 'flex-row-reverse text-right' : ''
      }`}
    >
      <div className="relative shrink-0">
        <ManagerAvatar
          name={manager.name}
          size={46}
          ringColor={isWinner ? '#22c55e' : leagueColor}
          ringWidth={isWinner ? 2 : 1.6}
        />
        {isWinner && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow">
            <Check size={10} strokeWidth={3.5} />
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className={`flex items-center gap-1 min-w-0 ${align === 'right' ? 'justify-end' : ''}`}>
          <span className={`text-xs sm:text-sm font-bold truncate group-hover:text-white ${isWinner ? 'text-emerald-400' : 'text-gray-100'}`}>
            {manager.name}
          </span>
        </div>

        <div className={`flex flex-wrap items-center gap-1 mt-0.5 ${align === 'right' ? 'justify-end' : ''}`}>
          <span
            className="oct-sm oct-bd-none text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded leading-none"
            style={{ backgroundColor: `${leagueColor}24`, color: leagueColor }}
          >
            {leagueLabel} · {rankLabel}
          </span>
          <span className="text-[10px] text-[#8b92a5] tabular-nums">
            {manager.points} Pkt
          </span>
        </div>

        <div className={`flex items-center gap-1 mt-1 ${align === 'right' ? 'justify-end' : ''}`}>
          {badgeText ? (
            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400">
              {badgeText}
            </span>
          ) : isMember === true ? (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-emerald-400/90">
              <Check size={10} strokeWidth={3} />
              In Pokal-Liga
            </span>
          ) : isMember === false ? (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-400">
              <AlertTriangle size={10} strokeWidth={2.5} />
              Nicht in Pokal-Liga
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
};

const RelegationDuelCard = ({
  title,
  subtitle,
  accentLeft,
  accentRight,
  leftSlot,
  rightSlot,
  extraChallenger = null,
  leftScore,
  rightScore,
  extraScore = null,
  phase,
  contenders = [],
  lockedNotice = null,
  pokalMembers,
  routeBase = '',
}) => {
  const hasScores =
    phase !== 'upcoming' &&
    (leftScore?.points != null || rightScore?.points != null || extraScore?.points != null);

  const participantEntries = [
    { key: 'left', mgr: leftSlot.manager, pts: leftScore?.points ?? null, label: `${leftSlot.leagueLabel} halten` },
    { key: 'right', mgr: rightSlot.manager, pts: rightScore?.points ?? null, label: `Aufstieg in ${leftSlot.leagueLabel}` },
    ...(extraChallenger
      ? [{ key: 'extra', mgr: extraChallenger.manager, pts: extraScore?.points ?? null, label: `Aufstieg in ${leftSlot.leagueLabel}` }]
      : []),
  ];

  let winnerKey = null;
  if (phase === 'final' && hasScores) {
    const scored = participantEntries.filter((p) => typeof p.pts === 'number');
    if (scored.length >= 2) {
      scored.sort((a, b) => b.pts - a.pts);
      if (scored[0].pts > scored[1].pts) {
        winnerKey = scored[0].key;
      }
    }
  }

  const compareHref =
    leftSlot.manager?.id && rightSlot.manager?.id && leftSlot.manager.id !== rightSlot.manager.id
      ? `${routeBase}/compare/${leftSlot.manager.id}/${rightSlot.manager.id}`
      : null;

  return (
    <div className="card-surface oct-box rounded-2xl overflow-hidden flex flex-col">
      {/* Farbakzent-Balken oben (obere Liga -> untere Liga) */}
      <div
        className="h-[3px] w-full"
        style={{ background: `linear-gradient(90deg, ${accentLeft} 0%, ${accentRight} 100%)` }}
      />

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Kopfzeile */}
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#8b92a5]">
              {subtitle}
            </div>
            <h3 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
              {title}
            </h3>
          </div>
          <span
            className={`oct-pill shrink-0 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
              phase === 'final'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                : phase === 'live'
                  ? 'bg-[#ff5c3e]/15 text-[#ff5c3e] border-[#ff5c3e]/35'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
            }`}
          >
            {phase === 'final'
              ? 'Offiziell'
              : phase === 'live'
                ? 'Live · ST 14'
                : 'Aktuelle Paarung'}
          </span>
        </div>

        {/* Hauptduell */}
        <div className="oct-md bg-black/35 border border-white/[0.06] rounded-xl p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-2">
            <ManagerSlot
              {...leftSlot}
              pokalMembers={pokalMembers}
              routeBase={routeBase}
              align="left"
              isWinner={winnerKey === 'left'}
            />

            {/* Score / VS-Mitte */}
            <div className="flex sm:flex-col items-center justify-center gap-1.5 sm:gap-0.5 py-1 sm:py-0 sm:px-2 shrink-0 border-y sm:border-y-0 border-white/[0.06]">
              {hasScores ? (
                <>
                  <div className="text-base sm:text-lg font-black tabular-nums tracking-tight whitespace-nowrap">
                    <span className={winnerKey === 'left' ? 'text-emerald-400' : 'text-white'}>
                      {formatPoints(leftScore?.points)}
                    </span>
                    <span className="text-[#626978] mx-1.5">:</span>
                    <span className={winnerKey === 'right' ? 'text-emerald-400' : 'text-white'}>
                      {formatPoints(rightScore?.points)}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400/90">
                    {phase === 'final' ? 'Pokal-Arena Endstand' : 'Vorläufig · Arena'}
                  </span>
                </>
              ) : (
                <>
                  <div className="oct-pill px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[10px] font-black tracking-widest text-[#8b92a5]">
                    VS
                  </div>
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-[#626978]">
                    Pokal-Arena ST 14
                  </span>
                </>
              )}
            </div>

            <ManagerSlot
              {...rightSlot}
              pokalMembers={pokalMembers}
              routeBase={routeBase}
              align="right"
              isWinner={winnerKey === 'right'}
            />
          </div>

          {/* Zusatz-Zeile falls Pokalsieger als dritter Teilnehmer dazustoesst */}
          {extraChallenger && (
            <div className="mt-3 pt-3 border-t border-amber-500/20 flex items-center justify-between gap-2">
              <ManagerSlot
                {...extraChallenger}
                pokalMembers={pokalMembers}
                routeBase={routeBase}
                align="left"
                isWinner={winnerKey === 'extra'}
                badgeText={extraChallenger.badgeText}
              />
              <div className="text-right shrink-0">
                <div className={`text-sm sm:text-base font-black tabular-nums ${winnerKey === 'extra' ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {hasScores ? `${formatPoints(extraScore?.points)} Pkt` : '–'}
                </div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-amber-400/80">
                  Pokal-Wildcard
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Ergebnis-Banner im Final-Zustand */}
        {phase === 'final' && winnerKey && (
          <div className="mt-3 oct-sm bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-300">
              {participantEntries.find((p) => p.key === winnerKey)?.mgr?.name} gewinnt die Relegation
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 shrink-0">
              {participantEntries.find((p) => p.key === winnerKey)?.label}
            </span>
          </div>
        )}

        {/* Vor Spieltag 14 / Live: Verfolger & Hinweis */}
        {phase !== 'final' && (
          <div className="mt-3.5 pt-3 border-t border-white/[0.06] space-y-2">
            {lockedNotice && (
              <div className="text-[11px] text-emerald-400/90 font-semibold flex items-center gap-1.5">
                <Check size={12} strokeWidth={3} className="shrink-0" />
                <span>{lockedNotice}</span>
              </div>
            )}

            {contenders.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b92a5] mb-1.5">
                  Noch in Schlagdistanz (vor ST 14)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {contenders.map((c) => {
                    const isMember = pokalMembers ? pokalMembers.has(c.manager.name) : null;
                    return (
                      <Link
                        key={c.manager.id}
                        to={`${routeBase}/user/${c.manager.id}`}
                        className="oct-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] transition-colors"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: c.leagueColor }}
                        />
                        <span className="font-semibold text-gray-200">{c.manager.name}</span>
                        <span className="text-[10px] font-bold tabular-nums text-[#8b92a5]">
                          {c.gapLabel}
                        </span>
                        {isMember === false && (
                          <AlertTriangle size={10} className="text-amber-400 shrink-0" title="Noch nicht in der Pokal-Liga" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {compareHref && (
              <div className="pt-1 flex justify-end">
                <Link
                  to={compareHref}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8b92a5] hover:text-white transition-colors"
                >
                  <span>Direktvergleich öffnen</span>
                  <ArrowUpRight size={12} />
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const RelegationSection = ({ data, routeBase = '' }) => {
  const [pokalData, setPokalData] = useState(null);
  const [pokalLineups, setPokalLineups] = useState(null);
  const [pokalMembers, setPokalMembers] = useState(null);
  const [liveScores, setLiveScores] = useState(
    () => readCachedSnapshot('pokal_live_scores')?.[RELEGATION_MATCHDAY] || {}
  );
  const [refreshing, setRefreshing] = useState(false);
  const liveFetchedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchJsonCached('/pokal-data.json').catch(() => null),
      fetch(`/history/pokal-lineups.json?t=${Date.now()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetchJsonCached('/history/pokal-league-members.json').catch(() => null),
    ]).then(([pokalJson, lineupsJson, membersJson]) => {
      if (cancelled) return;
      setPokalData(pokalJson);
      setPokalLineups(lineupsJson);
      if (Array.isArray(membersJson?.members)) {
        setPokalMembers(new Set(membersJson.members));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  // Phasen-Erkennung: upcoming -> live -> final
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

  // Aktuelle Relegations-Teilnehmer aus den Live-/End-Tabellen
  const l1Rank7 = l1?.sortedUsers?.[6] || null;
  const l2Rank3 = l2?.sortedUsers?.[2] || null;
  const l2Rank7 = l2?.sortedUsers?.[6] || null;
  const l3Rank3 = l3?.sortedUsers?.[2] || null;

  // Pokalsieger-Sonderregel & Doppel-Aufstieg ermitteln
  const pokalWinnerName =
    pokalFinal?.winner === 1
      ? pokalFinal.p1
      : pokalFinal?.winner === 2
        ? pokalFinal.p2
        : null;
  const pokalWinnerInfo = pokalWinnerName ? managerByName[pokalWinnerName] || null : null;

  // Wenn der Pokalsieger aus Liga 3 direkt aufsteigt (Top 2) -> Doppel-Aufstiegs-Relegation um Liga 1!
  // Wenn der Pokalsieger aus Liga 2 nicht direkt aufsteigt (Platz 4-6) -> zusaetzliche Wildcard um Liga 1!
  let liga1PokalChallenger = null;
  let liga2PokalChallenger = null;
  if (pokalWinnerInfo) {
    const { manager, leagueLabel, leagueColor, rank } = pokalWinnerInfo;
    if (leagueLabel === 'Liga 3' && rank <= 2) {
      liga1PokalChallenger = {
        manager,
        leagueLabel,
        leagueColor,
        rankLabel: `#${rank}`,
        badgeText: 'Pokalsieger · Doppel-Aufstiegs-Chance',
      };
    } else if (leagueLabel === 'Liga 2' && rank > 3 && manager.id !== l2Rank3?.id) {
      liga1PokalChallenger = {
        manager,
        leagueLabel,
        leagueColor,
        rankLabel: `#${rank}`,
        badgeText: 'Pokalsieger · Wildcard Liga 1',
      };
    } else if (leagueLabel === 'Liga 3' && rank > 3 && manager.id !== l3Rank3?.id) {
      liga2PokalChallenger = {
        manager,
        leagueLabel,
        leagueColor,
        rankLabel: `#${rank}`,
        badgeText: 'Pokalsieger · Wildcard Liga 2',
      };
    }
  }

  // Dynamische Verfolger ("In Schlagdistanz") fuer Liga-1- und Liga-2-Relegation
  const liga1Contenders = useMemo(() => {
    const list = [];
    const l1TargetPts = l1Rank7 ? parsePoints(l1Rank7.points) : 0;
    const l2TargetPts = l2Rank3 ? parsePoints(l2Rank3.points) : 0;

    // Liga 1: Platz 8 (Jagd auf #7) & Platz 6 (falls unter Schwelle)
    const l1Rank8 = l1?.sortedUsers?.[7];
    if (l1Rank8 && l1Rank7) {
      const diff = parsePoints(l1Rank8.points) - l1TargetPts;
      if (Math.abs(diff) <= CONTENDER_GAP_THRESHOLD) {
        list.push({ manager: l1Rank8, leagueColor: l1.color || '#3b82f6', gapLabel: `${diff} auf L1 #7` });
      }
    }
    const l1Rank6 = l1?.sortedUsers?.[5];
    if (l1Rank6 && l1Rank7) {
      const diff = parsePoints(l1Rank6.points) - l1TargetPts;
      if (diff <= CONTENDER_GAP_THRESHOLD) {
        list.push({ manager: l1Rank6, leagueColor: l1.color || '#3b82f6', gapLabel: `+${diff} vor L1 #7` });
      }
    }

    // Liga 2: Platz 4..6 (Jagd auf #3)
    if (l2 && l2Rank3) {
      l2.sortedUsers.slice(3, 6).forEach((u) => {
        const diff = parsePoints(u.points) - l2TargetPts;
        if (Math.abs(diff) <= CONTENDER_GAP_THRESHOLD) {
          list.push({ manager: u, leagueColor: l2.color || '#f97316', gapLabel: `${diff} auf L2 #3` });
        }
      });
    }
    return list;
  }, [l1, l2, l1Rank7, l2Rank3]);

  const liga2Contenders = useMemo(() => {
    const list = [];
    const l3TargetPts = l3Rank3 ? parsePoints(l3Rank3.points) : 0;
    if (l3 && l3Rank3) {
      l3.sortedUsers.slice(3, 6).forEach((u) => {
        const diff = parsePoints(u.points) - l3TargetPts;
        if (Math.abs(diff) <= CONTENDER_GAP_THRESHOLD) {
          list.push({ manager: u, leagueColor: l3.color || '#22c55e', gapLabel: `${diff} auf L3 #3` });
        }
      });
    }
    return list;
  }, [l3, l3Rank3]);

  const isAchtSiebenLocked = useMemo(() => {
    if (!l2 || !l2Rank7) return null;
    const rank6 = l2.sortedUsers?.[5];
    const rank8 = l2.sortedUsers?.[7];
    const pts7 = parsePoints(l2Rank7.points);
    const gapUp = rank6 ? parsePoints(rank6.points) - pts7 : 9999;
    const gapDown = rank8 ? pts7 - parsePoints(rank8.points) : 9999;
    if (gapUp >= 1500 && gapDown >= 1500) {
      return `${l2Rank7.name} steht auf Liga 2 · #7 bereits sicher in der Relegation`;
    }
    return null;
  }, [l2, l2Rank7]);

  // Relevante Manager-IDs fuer Live-Pokal-Score-Abruf an ST 14
  const trackedManagerIds = useMemo(() => {
    const ids = new Set();
    [l1Rank7, l2Rank3, l2Rank7, l3Rank3, liga1PokalChallenger?.manager, liga2PokalChallenger?.manager].forEach((m) => {
      if (m?.id) ids.add(String(m.id));
    });
    if (pokalFinal?.p1 && managerByName[pokalFinal.p1]?.manager?.id) {
      ids.add(String(managerByName[pokalFinal.p1].manager.id));
    }
    if (pokalFinal?.p2 && managerByName[pokalFinal.p2]?.manager?.id) {
      ids.add(String(managerByName[pokalFinal.p2].manager.id));
    }
    [...liga1Contenders, ...liga2Contenders].forEach((c) => {
      if (c?.manager?.id) ids.add(String(c.manager.id));
    });
    return [...ids];
  }, [
    l1Rank7,
    l2Rank3,
    l2Rank7,
    l3Rank3,
    liga1PokalChallenger,
    liga2PokalChallenger,
    pokalFinal,
    managerByName,
    liga1Contenders,
    liga2Contenders,
  ]);

  const fetchLiveRelegationScores = useCallback(async () => {
    if (phase !== 'live' || trackedManagerIds.length === 0) return;
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/live-pokal?dayNumber=${RELEGATION_MATCHDAY}&userIds=${encodeURIComponent(trackedManagerIds.join(','))}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.scores && typeof json.scores === 'object' && Object.keys(json.scores).length > 0) {
          setLiveScores(json.scores);
          const prevCache = readCachedSnapshot('pokal_live_scores') || {};
          saveCachedSnapshot('pokal_live_scores', { ...prevCache, [RELEGATION_MATCHDAY]: json.scores });
        }
      }
    } catch {
      // Stiller Fallback auf statische pokal-lineups.json
    } finally {
      setRefreshing(false);
    }
  }, [phase, trackedManagerIds]);

  useEffect(() => {
    if (phase !== 'live' || trackedManagerIds.length === 0 || liveFetchedRef.current) return;
    liveFetchedRef.current = true;
    fetchLiveRelegationScores();
  }, [phase, trackedManagerIds, fetchLiveRelegationScores]);

  // Fehlende Pokal-Liga-Mitglieder unter den akuten Kandidaten erkennen
  const missingPokalMembers = useMemo(() => {
    if (!pokalMembers || phase === 'final') return [];
    const candidates = [
      l1Rank7,
      l2Rank3,
      l2Rank7,
      l3Rank3,
      ...liga1Contenders.map((c) => c.manager),
      ...liga2Contenders.map((c) => c.manager),
    ].filter(Boolean);
    const seen = new Set();
    return candidates
      .filter((m) => {
        if (seen.has(m.name)) return false;
        seen.add(m.name);
        return !pokalMembers.has(m.name);
      })
      .map((m) => m.name);
  }, [pokalMembers, phase, l1Rank7, l2Rank3, l2Rank7, l3Rank3, liga1Contenders, liga2Contenders]);

  const staticManagers = md14Static?.managers || null;
  const scoreL1R7 = getScoreForManager({ manager: l1Rank7, liveScores, staticManagers, pokalFinal });
  const scoreL2R3 = getScoreForManager({ manager: l2Rank3, liveScores, staticManagers, pokalFinal });
  const scoreL2R7 = getScoreForManager({ manager: l2Rank7, liveScores, staticManagers, pokalFinal });
  const scoreL3R3 = getScoreForManager({ manager: l3Rank3, liveScores, staticManagers, pokalFinal });
  const scoreExtraL1 = getScoreForManager({
    manager: liga1PokalChallenger?.manager,
    liveScores,
    staticManagers,
    pokalFinal,
  });
  const scoreExtraL2 = getScoreForManager({
    manager: liga2PokalChallenger?.manager,
    liveScores,
    staticManagers,
    pokalFinal,
  });

  const finalP1Info = pokalFinal?.p1 && !isPlaceholderName(pokalFinal.p1) ? managerByName[pokalFinal.p1] : null;
  const finalP2Info = pokalFinal?.p2 && !isPlaceholderName(pokalFinal.p2) ? managerByName[pokalFinal.p2] : null;
  const finalScore1 = getScoreForManager({ manager: finalP1Info?.manager, liveScores, staticManagers, pokalFinal });
  const finalScore2 = getScoreForManager({ manager: finalP2Info?.manager, liveScores, staticManagers, pokalFinal });

  return (
    <div className="space-y-4">
      {/* Kopf-Karte / Status & Modus */}
      <div className="card-surface oct-box rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="oct-sm oct-bd-none w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <ArrowLeftRight size={20} strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black uppercase tracking-wide text-white">
                  Relegation · Hinrunde
                </h2>
                <span
                  className={`oct-pill inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    phase === 'final'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                      : phase === 'live'
                        ? 'bg-[#ff5c3e]/15 text-[#ff5c3e] border-[#ff5c3e]/35'
                        : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                  }`}
                >
                  {phase !== 'final' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full hex-beacon ${
                        phase === 'live' ? 'bg-[#ff5c3e] animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                  )}
                  {phase === 'final'
                    ? 'Endstand · ST 14'
                    : phase === 'live'
                      ? 'Live · ST 14'
                      : `Vorschau · ST ${RELEGATION_MATCHDAY}`}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#8b92a5] leading-relaxed mt-1">
                {phase === 'final'
                  ? 'Die Hinrunden-Relegation wurde parallel zum 14. Spieltag in der Kickbase-Pokal-Liga (250 Mio. € Arena-Modus) entschieden.'
                  : 'Läuft parallel zum 14. Spieltag (19.12.2026) über unsere Kickbase-Pokal-Liga. Die finalen Paarungen stehen nach Abpfiff von ST 14 fest – aufgestellt werden muss aber schon vor Anpfiff!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {phase === 'live' && (
              <button
                type="button"
                onClick={fetchLiveRelegationScores}
                disabled={refreshing}
                className="oct-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#171717] border border-white/15 hover:border-[#ff5c3e] text-[11px] font-bold text-gray-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                <span>Aktualisieren</span>
              </button>
            )}
            <Link
              to="/feed/alles-was-ihr-zur-relegation-wissen-muesst"
              className="oct-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 hover:bg-sky-500/25 text-[11px] font-bold text-sky-300 transition-colors whitespace-nowrap"
            >
              <BookOpen size={12} />
              <span>Alle Regeln</span>
            </Link>
          </div>
        </div>

        {/* Kompakte Regel-Chips */}
        <div className="flex flex-wrap items-center gap-1.5 mt-3.5 pt-3 border-t border-white/[0.06]">
          <span className="oct-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-gray-300">
            <Calendar size={10} className="text-amber-400" />
            ST {RELEGATION_MATCHDAY} · {finaleSchedule.date || RELEGATION_DATE_FALLBACK}
          </span>
          <span className="oct-pill px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-gray-300">
            Kickbase Pokal-Liga (Arena)
          </span>
          <span className="oct-pill px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-gray-300">
            250 Mio. € Budget
          </span>
          <span className="oct-pill px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-gray-300">
            Max. 3 Spieler / Verein
          </span>
        </div>
      </div>

      {/* Warnbanner + Direkter Pokal-Liga-Beitrittslink vor Abschluss von ST 14 */}
      {phase !== 'final' && (
        <div className="oct-box rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle size={17} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-[13px] text-gray-200 leading-relaxed min-w-0">
              {missingPokalMembers.length > 0 ? (
                <>
                  <span className="font-bold text-amber-300">
                    Pokal-Liga-Check ({missingPokalMembers.join(' & ')}):
                  </span>{' '}
                  Aktuell noch nicht als Mitglied in der Pokal-Liga gelistet – bitte vor Spieltag 14 über den Einladungslink beitreten und eine 250-Mio.-Startelf speichern!
                </>
              ) : (
                <>
                  <span className="font-bold text-amber-300">Aufstellung nicht vergessen:</span>{' '}
                  Alle Manager mit Relegations- oder Pokalchance müssen vor Anpfiff von Spieltag 14 in der Pokal-Liga aufstellen.
                </>
              )}
            </div>
          </div>

          <a
            href={POKAL_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="oct-pill shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold transition-colors whitespace-nowrap"
          >
            <span>Pokal-Liga beitreten</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      )}

      {/* Die beiden Relegations-Duelle */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RelegationDuelCard
          title="Relegation um Liga 1"
          subtitle="LIGA 1 (#7) ↔ LIGA 2 (#3)"
          accentLeft={l1?.color || '#3b82f6'}
          accentRight={l2?.color || '#f97316'}
          leftSlot={{
            manager: l1Rank7,
            leagueLabel: 'Liga 1',
            leagueColor: l1?.color || '#3b82f6',
            rankLabel: '#7',
          }}
          rightSlot={{
            manager: l2Rank3,
            leagueLabel: 'Liga 2',
            leagueColor: l2?.color || '#f97316',
            rankLabel: '#3',
            badgeText:
              pokalWinnerName && l2Rank3?.name === pokalWinnerName
                ? 'Pokalsieger + L2 #3'
                : null,
          }}
          extraChallenger={liga1PokalChallenger}
          leftScore={scoreL1R7}
          rightScore={scoreL2R3}
          extraScore={scoreExtraL1}
          phase={phase}
          contenders={liga1Contenders}
          pokalMembers={pokalMembers}
          routeBase={routeBase}
        />

        <RelegationDuelCard
          title="Relegation um Liga 2"
          subtitle="LIGA 2 (#7) ↔ LIGA 3 (#3)"
          accentLeft={l2?.color || '#f97316'}
          accentRight={l3?.color || '#22c55e'}
          leftSlot={{
            manager: l2Rank7,
            leagueLabel: 'Liga 2',
            leagueColor: l2?.color || '#f97316',
            rankLabel: '#7',
          }}
          rightSlot={{
            manager: l3Rank3,
            leagueLabel: 'Liga 3',
            leagueColor: l3?.color || '#22c55e',
            rankLabel: '#3',
          }}
          extraChallenger={liga2PokalChallenger}
          leftScore={scoreL2R7}
          rightScore={scoreL3R3}
          extraScore={scoreExtraL2}
          phase={phase}
          contenders={liga2Contenders}
          lockedNotice={isAchtSiebenLocked}
          pokalMembers={pokalMembers}
          routeBase={routeBase}
        />
      </div>

      {/* Pokalsieger-Wildcard & Doppel-Aufstiegs-Sonderregel */}
      {pokalFinal && (
        <div className="card-surface oct-box rounded-2xl overflow-hidden">
          <div
            className="h-[3px] w-full"
            style={{ background: 'linear-gradient(90deg, #8b5cf6 0%, #f59e0b 100%)' }}
          />
          <div className="p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Trophy size={16} className="text-amber-400 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-purple-300">
                    Pokalsieger-Sonderregel · Doppel-Aufstieg möglich
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    Pokalfinale als Relegations-Wildcard (ST 14)
                  </h3>
                </div>
              </div>
              <Link
                to="/pokal"
                className="oct-pill self-start sm:self-auto inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/35 hover:bg-purple-500/25 text-[11px] font-bold text-purple-200 transition-colors"
              >
                <span>Zum Pokalbaum</span>
                <ArrowUpRight size={12} />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Pokalfinale Kompakt-Matchkarte */}
              <div className="oct-md bg-black/35 border border-white/[0.06] rounded-xl p-3 flex items-center justify-between gap-2">
                <ManagerSlot
                  manager={finalP1Info?.manager}
                  leagueLabel={finalP1Info?.leagueLabel || 'Pokal'}
                  leagueColor={finalP1Info?.leagueColor || '#22c55e'}
                  rankLabel={finalP1Info ? `#${finalP1Info.rank}` : 'Finalist'}
                  pokalMembers={pokalMembers}
                  routeBase={routeBase}
                  align="left"
                  isWinner={pokalFinal.winner === 1}
                />

                <div className="flex flex-col items-center shrink-0 px-1">
                  <div className="text-sm sm:text-base font-black tabular-nums whitespace-nowrap">
                    <span className={pokalFinal.winner === 1 ? 'text-emerald-400' : 'text-gray-200'}>
                      {finalScore1?.points != null ? formatPoints(finalScore1.points) : '–'}
                    </span>
                    <span className="text-[#626978] mx-1">:</span>
                    <span className={pokalFinal.winner === 2 ? 'text-emerald-400' : 'text-gray-200'}>
                      {finalScore2?.points != null ? formatPoints(finalScore2.points) : '–'}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-purple-300/90">
                    Pokalfinale
                  </span>
                </div>

                <ManagerSlot
                  manager={finalP2Info?.manager}
                  leagueLabel={finalP2Info?.leagueLabel || 'Pokal'}
                  leagueColor={finalP2Info?.leagueColor || '#f97316'}
                  rankLabel={finalP2Info ? `#${finalP2Info.rank}` : 'Finalist'}
                  pokalMembers={pokalMembers}
                  routeBase={routeBase}
                  align="right"
                  isWinner={pokalFinal.winner === 2}
                />
              </div>

              {/* Regel-Erklaerung konkret aufs Finale */}
              <div className="oct-md bg-purple-500/[0.06] border border-purple-400/20 rounded-xl p-3 flex flex-col justify-center gap-1.5 text-xs text-gray-200 leading-relaxed">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles size={12} />
                  <span>So wirkt der Pokalsieg</span>
                </div>
                <p>
                  Wer den Pokal gewinnt, bekommt eine Relegationschance für die nächsthöhere Liga. Steigt der Pokalsieger ohnehin direkt auf, darf er in der Relegation sogar <span className="font-bold text-white">noch eine Liga höher</span> mitspielen.
                </p>
                {finalP1Info && finalP2Info && (
                  <p className="text-[11px] text-[#a5acc0]">
                    <span className="font-semibold text-white">{finalP1Info.manager.name}</span> (Liga 3 #1, Direktaufstieg praktisch fix) spielt bei Pokalsieg um <span className="text-blue-400 font-semibold">Liga 1</span> · <span className="font-semibold text-white">{finalP2Info.manager.name}</span> sichert sich mit dem Titel ebenfalls das <span className="text-blue-400 font-semibold">Liga-1-Relegationsticket</span>.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RelegationSection;
