import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { collection, onSnapshot } from 'firebase/firestore';
import { Check, Minus, Plus, RefreshCw, RotateCcw, Trophy, Sparkles } from './ui/icons';
import logo from './assets/pokal_logo.png';
import { markInitialDataReady } from './appLoadState';
import { fetchJsonCached } from './appPrefetch';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import { buildLiveFilteredPokalPreview } from './pokalPreview';
import ManagerAvatar from './ui/ManagerAvatar';
import TabPageHeader from './ui/TabPageHeader';
import { isMatchdayWindowBerlin, isPokalRoundLiveWindow } from './matchdaySchedule';
import { readCachedSnapshot, saveCachedSnapshot } from './livePointsStore';
import { isOctagonUI } from './ui/shapeTheme';

// "Sieger SF13" & Co. sind Platzhalter für noch nicht ausgespielte Partien,
// "Freilos" für einen direkten Aufstieg ohne Gegner - beides ist (noch) kein
// echter Manager und kann daher nicht mit jemandem verglichen werden.
const isPlaceholderName = (name) => !name || name.startsWith('Sieger') || name === 'Freilos';

// Horizontale Kachel - Foto-Avatar (ohne Fade, mit duennem farbigem
// Liga-Ring), Name direkt daneben (nicht mehr ueberlagernd) - Ergebnis
// mittig. Gespiegelt: bei Spieler 2 (rechts) sitzt der Avatar aussen an der
// rechten Kartenkante, der Name links daneben - beide Avatare "schauen" so
// zur Kartenmitte.
const MatchBox = ({ match, isFinal, tourTarget, leagueColors = {}, nameToId = {}, onOpenCompare, pokalMembers = null }) => {
  const isWinner1 = match.winner === 1;
  const isWinner2 = match.winner === 2;
  const color1 = leagueColors[match.p1];
  const color2 = leagueColors[match.p2];

  const id1 = !isPlaceholderName(match.p1) ? nameToId[match.p1] : null;
  const id2 = !isPlaceholderName(match.p2) ? nameToId[match.p2] : null;
  const isClickable = Boolean(id1 && id2 && id1 !== id2 && onOpenCompare);

  // Grüner Haken: ist diese Person schon Mitglied der echten Kickbase-Pokal-Liga?
  // (pokalMembers === null, solange die Liste noch lädt -> dann lieber nichts
  // anzeigen als fälschlich "fehlt" zu suggerieren)
  const isMember1 = pokalMembers && !isPlaceholderName(match.p1) && pokalMembers.has(match.p1);
  const isMember2 = pokalMembers && !isPlaceholderName(match.p2) && pokalMembers.has(match.p2);

  // Auch negative Spieltagspunkte (z.B. -626) sind ein echtes Ergebnis.
  const hasResult = Boolean(match.winner) || Boolean(match.provisional) || (match.score1 || 0) !== 0 || (match.score2 || 0) !== 0;
  const score1Display = hasResult ? (match.score1 ?? 0) : '–';
  const score2Display = hasResult ? (match.score2 ?? 0) : '–';

  return (
    <div
      data-tour={tourTarget ? 'pokal-first-match' : undefined}
      onClick={isClickable ? () => onOpenCompare(id1, id2, match.id) : undefined}
      role={isClickable ? 'button' : undefined}
      className={`flex items-center gap-1.5 sm:gap-2 card-surface oct-md rounded-xl shadow-lg w-full xl:w-64 flex-shrink-0 p-2 sm:p-2.5 transition-transform hover:scale-105 hover:border-[#8b5cf6]/50 ${isFinal ? 'oct-bd-purple ring-2 ring-[#8b5cf6] shadow-[0_0_20px_rgba(139,92,246,0.3)] xl:scale-110 z-10' : ''} ${isClickable ? 'cursor-pointer active:scale-95' : ''}`}
    >
      {/* Spieler 1 (links): Avatar, Name direkt rechts daneben */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
        <ManagerAvatar name={isPlaceholderName(match.p1) ? null : match.p1} size={40} ringColor={color1} ringWidth={1.3} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className={`text-[10px] sm:text-xs font-bold truncate ${isWinner1 ? 'text-white' : 'text-gray-300'}`}>{match.p1 || '-'}</span>
            {isMember1 && <Check size={10} strokeWidth={3.5} className="text-green-500 shrink-0" />}
          </div>
          {match.championBye && (
            <div className="inline-flex items-center gap-0.5 text-[8px] font-black uppercase tracking-wider text-amber-300 leading-none mt-0.5">
              <Trophy size={9} />
              <span>Pokalsieger</span>
            </div>
          )}
        </div>
      </div>

      {/* Ergebnis mittig - min-w reserviert genug Platz fuer den Arena-Modus,
          dessen Punktestand auch mal vierstellig sein kann (z.B. 1354:1876) */}
      <div className="flex flex-col items-center shrink-0 px-0.5 min-w-[44px] sm:min-w-[56px]">
        <div className="text-[11px] sm:text-sm font-black whitespace-nowrap tabular-nums">
          <span className={isWinner1 ? 'text-green-400' : 'text-gray-500'}>{score1Display}</span>
          <span className="text-gray-600 mx-0.5">:</span>
          <span className={isWinner2 ? 'text-green-400' : 'text-gray-500'}>{score2Display}</span>
        </div>
        {match.provisional && hasResult && (
          <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wide text-amber-400/80 leading-none">vorläufig</span>
        )}
      </div>

      {/* Spieler 2 (rechts): Name links daneben, Avatar aussen an der
          rechten Kartenkante */}
      <div className="flex flex-row-reverse items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
        <ManagerAvatar name={isPlaceholderName(match.p2) ? null : match.p2} size={40} ringColor={color2} ringWidth={1.3} />
        <div className="min-w-0 flex-1 text-right">
          <div className="flex items-center justify-end gap-1">
            {isMember2 && <Check size={10} strokeWidth={3.5} className="text-green-500 shrink-0" />}
            <span className={`text-[10px] sm:text-xs font-bold truncate ${isWinner2 ? 'text-white' : 'text-gray-300'}`}>{match.p2 || '-'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const MobileRoundView = ({ matches, isFirstRound, isFinal, leagueColors, nameToId, onOpenCompare, pokalMembers }) => {
  // Group matches into pairs
  const pairs = [];
  for (let i = 0; i < matches.length; i += 2) {
    pairs.push([matches[i], matches[i + 1]]);
  }

  return (
    <div className="flex flex-col gap-8 mt-6 max-w-[320px] mx-auto relative w-full">
      {pairs.map((pair, idx) => (
        <div key={idx} className="relative flex flex-col gap-3">
          {pair[0] && (
            <div className="relative">
              {!isFirstRound && (
                <div className="absolute right-[100%] w-[100vw] top-1/2 border-t-2 border-[#404040] pointer-events-none"></div>
              )}
              <MatchBox match={pair[0]} isFinal={isFinal} tourTarget={idx === 0} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={onOpenCompare} pokalMembers={pokalMembers} />
            </div>
          )}
          {pair[1] && (
            <div className="relative">
              {!isFirstRound && (
                <div className="absolute right-[100%] w-[100vw] top-1/2 border-t-2 border-[#404040] pointer-events-none"></div>
              )}
              <MatchBox match={pair[1]} isFinal={isFinal} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={onOpenCompare} pokalMembers={pokalMembers} />
            </div>
          )}
          
          {/* Bracket Connecting Line (mit 45°-Chamfer im Oktagon-Modus) */}
          {pair[1] && (
            <>
              {isOctagonUI ? (
                <svg
                  viewBox="0 0 18 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute left-[100%] w-[18px] top-[25%] bottom-[25%] h-[50%] pointer-events-none overflow-visible"
                >
                  <polyline
                    points="0,1 10,1 17,12 17,88 10,99 0,99"
                    fill="none"
                    stroke="#404040"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="miter"
                  />
                </svg>
              ) : (
                <div className="absolute left-[100%] w-4 top-[25%] bottom-[25%] border-r-2 border-t-2 border-b-2 border-[#404040] rounded-r-xl pointer-events-none"></div>
              )}
              <div className="absolute left-[calc(100%+17px)] w-[100vw] top-1/2 border-t-2 border-[#404040] pointer-events-none"></div>
            </>
          )}
        </div>
      ))}
    </div>
  );
};


const RoundColumn = ({ matches, title, schedule, isCurrent = false, markFirst = false, leagueColors, nameToId, onOpenCompare, pokalMembers }) => {
  return (
    <div className={`flex flex-col justify-around gap-2 sm:gap-4 flex-1 ${isCurrent ? 'oct-box oct-bd-purple rounded-2xl bg-[#8b5cf6]/[0.05] ring-1 ring-[#8b5cf6]/35 px-2.5 py-3' : 'py-3'}`}>
      <div className={`text-[10px] sm:text-xs font-black uppercase text-center tracking-widest mb-2 ${isCurrent ? 'text-white opacity-100' : 'text-[#8b92a5] opacity-70'}`}>
        <div className="flex items-center justify-center gap-1.5">
          {isCurrent && <span className="w-1.5 h-1.5 rounded-full hex-beacon bg-[#8b5cf6] shadow-[0_0_8px_#8b5cf6]" />}
          <span>{title}</span>
        </div>
        {schedule && <div className="normal-case tracking-normal text-[9px] text-[#8b5cf6] mt-1 opacity-100">BL-Spieltag {schedule.matchday} · {schedule.date}</div>}
      </div>
      <div className="flex flex-col justify-around flex-1 gap-2 sm:gap-4">
        {matches.map((match, index) => (
          <MatchBox key={match.id} match={match} tourTarget={markFirst && index === 0} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={onOpenCompare} pokalMembers={pokalMembers} />
        ))}
      </div>
    </div>
  );
};

const rounds = ['Sechzehntelfinale', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale'];

const ROUND_MATCHES_KEYS = {
  Sechzehntelfinale: ['roundOf32Left', 'roundOf32Right'],
  Achtelfinale: ['roundOf16Left', 'roundOf16Right'],
  Viertelfinale: ['quarterFinalsLeft', 'quarterFinalsRight'],
  Halbfinale: ['semiFinalsLeft', 'semiFinalsRight'],
  Finale: ['final'],
};

const getRoundMatches = (data, roundName) =>
  (ROUND_MATCHES_KEYS[roundName] || []).flatMap((k) => data?.[k] || []);

const isRoundStarted = (matches) =>
  (matches || []).some((m) => m.provisional || m.winner != null || m.score1 || m.score2);

const isRoundCompleted = (matches) =>
  (matches || []).length > 0 && (matches || []).every((m) => m.winner != null && !m.provisional);

const hasRealPairings = (matches) =>
  (matches || []).some((m) => !isPlaceholderName(m.p1) || !isPlaceholderName(m.p2));

// Bestimmt automatisch die aktuell relevante Pokalrunde:
// 1. Laeuft eine Runde (provisional) oder ist sie gestartet, aber noch nicht komplett
//    final entschieden -> diese Runde anzeigen.
// 2. Ist die zuletzt gespielte Runde komplett final (nach Montag 18:00), schieben wir
//    automatisch auf die naechste Runde weiter (z.B. Viertelfinale -> Halbfinale),
//    sobald deren Paarungen feststehen - ausser wir sind noch am laufenden Spieltags-
//    Wochenende exakt dieser Runde.
const getCurrentRound = (data, currentMatchday = null) => {
  if (!data) return rounds[0];
  const schedule = data?.meta?.roundSchedule || {};

  // 1. Laufende/provisorische Runde hat immer Vorrang
  for (let i = rounds.length - 1; i >= 0; i--) {
    const matches = getRoundMatches(data, rounds[i]);
    if (matches.some((m) => m.provisional)) return rounds[i];
  }

  // 2. Zuletzt gestartete Runde suchen
  let lastStartedIdx = -1;
  for (let i = rounds.length - 1; i >= 0; i--) {
    const matches = getRoundMatches(data, rounds[i]);
    if (isRoundStarted(matches)) {
      lastStartedIdx = i;
      break;
    }
  }

  if (lastStartedIdx === -1) return rounds[0];

  const lastRoundName = rounds[lastStartedIdx];
  const lastMatches = getRoundMatches(data, lastRoundName);
  const lastDone = isRoundCompleted(lastMatches);
  const lastMd = schedule[lastRoundName]?.matchday ?? null;
  const stillOnSameWeekend = currentMatchday != null && lastMd === currentMatchday && isMatchdayWindowBerlin();

  if (lastDone && !stillOnSameWeekend && lastStartedIdx < rounds.length - 1) {
    const nextRoundName = rounds[lastStartedIdx + 1];
    if (hasRealPairings(getRoundMatches(data, nextRoundName))) {
      return nextRoundName;
    }
  }

  return lastRoundName;
};

const variants = {
  enter: (direction) => ({
    x: direction > 0 ? 50 : -50,
    opacity: 0
  }),
  center: {
    zIndex: 1,
    x: 0,
    opacity: 1
  },
  exit: (direction) => ({
    zIndex: 0,
    x: direction < 0 ? 50 : -50,
    opacity: 0
  })
};

const Pokal = ({
  dataBase = '',
  routeBase = '',
  archiveMode = false,
  seasonEyebrow = null,
}) => {
  const { isAdmin, isFirebaseConfigured } = useAuth();
  const [data, setData] = useState(null);
  const [seasonLeagueData, setSeasonLeagueData] = useState(null);
  const [currentMatchday, setCurrentMatchday] = useState(null);
  const [leagueColors, setLeagueColors] = useState({});
  const [nameToId, setNameToId] = useState({});
  const [pokalMembers, setPokalMembers] = useState(null);
  const [liveScoresByDay, setLiveScoresByDay] = useState(
    () => (archiveMode ? {} : (readCachedSnapshot('pokal_live_scores') || {}))
  );
  const [liveLoading, setLiveLoading] = useState(false);
  const [firestoreUsers, setFirestoreUsers] = useState(null);
  const [useLiveAdminFilter, setUseLiveAdminFilter] = useState(true);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const liveFetchedRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (data) markInitialDataReady();
  }, [data]);
  const [activeRound, setActiveRound] = useState('Sechzehntelfinale');
  const [direction, setDirection] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const tabsRef = useRef(null);
  const desktopScrollRef = useRef(null);
  const initialRoundScrolledRef = useRef(false);

  // Touch Swipe Handlers
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const minSwipeDistance = 50;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e) => setTouchEnd(e.targetTouches[0].clientX);

  const onTouchEndHandler = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isLeftSwipe || isRightSwipe) {
      const currentIndex = rounds.indexOf(activeRound);
      if (isLeftSwipe && currentIndex < rounds.length - 1) {
        handleRoundChange(rounds[currentIndex + 1]);
      }
      if (isRightSwipe && currentIndex > 0) {
        handleRoundChange(rounds[currentIndex - 1]);
      }
    }
  };

  const isPreview = !archiveMode && Boolean(data?.meta?.isPreview);

  // Admin-Live-Sync für die Pokal-Vorab-Ansicht: liest die aktuellen
  // Rückmeldungen / PayPal-Pool-Zahlungen + Neuanmeldungen direkt aus Firestore.
  useEffect(() => {
    if (!isPreview || !isAdmin || !isFirebaseConfigured || !db) return undefined;
    const unsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setFirestoreUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {
        setFirestoreUsers(null);
      }
    );
    return () => unsub();
  }, [isPreview, isAdmin, isFirebaseConfigured]);

  const adminLivePreview = useMemo(() => {
    if (!isPreview || !isAdmin || !firestoreUsers || !seasonLeagueData) return null;
    return buildLiveFilteredPokalPreview(firestoreUsers, seasonLeagueData);
  }, [isPreview, isAdmin, firestoreUsers, seasonLeagueData]);

  const baseBracketData = useMemo(() => {
    if (isPreview && isAdmin && useLiveAdminFilter && adminLivePreview?.bracket) {
      return adminLivePreview.bracket;
    }
    return data;
  }, [isPreview, isAdmin, useLiveAdminFilter, adminLivePreview, data]);

  const roundSchedule = baseBracketData?.meta?.roundSchedule || {};

  // Ermittelt, ob gerade eine unentschiedene Pokalrunde im Live-Fenster laeuft
  // (oder bereits vorlaeufige Punkte hat) und holt dafuer aktuelle Punkte.
  const liveRoundInfo = useMemo(() => {
    if (!baseBracketData || archiveMode || baseBracketData?.meta?.isPreview) return null;
    for (const roundName of rounds) {
      const schedule = baseBracketData?.meta?.roundSchedule?.[roundName];
      if (!schedule?.matchday) continue;
      const matches = getRoundMatches(baseBracketData, roundName);
      const unresolved = matches.filter(
        (m) => !m.winner && !m.isBye && !isPlaceholderName(m.p1) && !isPlaceholderName(m.p2)
      );
      if (unresolved.length === 0) continue;
      const hasProvisional = unresolved.some((m) => m.provisional);
      if (hasProvisional || isPokalRoundLiveWindow(schedule, currentMatchday)) {
        return { roundName, matchday: Number(schedule.matchday), matches: unresolved };
      }
    }
    return null;
  }, [baseBracketData, archiveMode, currentMatchday]);

  const fetchLivePokalScores = useCallback(async () => {
    if (!liveRoundInfo || Object.keys(nameToId).length === 0) return;
    const ids = new Set();
    liveRoundInfo.matches.forEach((m) => {
      if (nameToId[m.p1]) ids.add(String(nameToId[m.p1]));
      if (nameToId[m.p2]) ids.add(String(nameToId[m.p2]));
    });
    if (ids.size === 0) return;

    setLiveLoading(true);
    try {
      const res = await fetch(
        `/api/live-pokal?dayNumber=${encodeURIComponent(String(liveRoundInfo.matchday))}&userIds=${encodeURIComponent([...ids].join(','))}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.scores && typeof json.scores === 'object' && Object.keys(json.scores).length > 0) {
          setLiveScoresByDay((prev) => {
            const next = { ...prev, [liveRoundInfo.matchday]: json.scores };
            saveCachedSnapshot('pokal_live_scores', next);
            return next;
          });
          return;
        }
      }

      // Fallback: Falls POKAL-Login auf Vercel nicht konfiguriert ist (502),
      // laden wir die Aufstellungen aus pokal-lineups.json und holen die
      // aktuellen Spielerpunkte ueber den wettbewerbsweiten playercenter-Pfad.
      const lineupsRes = await fetch(`/history/pokal-lineups.json?t=${Date.now()}`);
      if (!lineupsRes.ok) return;
      const lineupsJson = await lineupsRes.json();
      const managersMap = lineupsJson?.matchdays?.[String(liveRoundInfo.matchday)]?.managers || {};

      const allPlayerIds = new Set();
      for (const uid of ids) {
        const entry = managersMap[uid];
        (entry?.players || []).forEach((p) => {
          if (p?.playerId != null && /^\d+$/.test(String(p.playerId))) {
            allPlayerIds.add(String(p.playerId));
          }
        });
      }
      if (allPlayerIds.size === 0) return;

      const pidList = [...allPlayerIds];
      const pointsByPid = new Map();
      for (let i = 0; i < pidList.length; i += 15) {
        const chunk = pidList.slice(i, i + 15);
        const pRes = await fetch(
          `/api/live-lineup?leagueKey=L1&userId=1&dayNumber=${encodeURIComponent(String(liveRoundInfo.matchday))}&onlyPlayerIds=${encodeURIComponent(chunk.join(','))}`
        );
        if (!pRes.ok) continue;
        const pJson = await pRes.json();
        (pJson?.players || []).forEach((p) => {
          if (p && !p.error && p.playerId != null && typeof p.points === 'number') {
            pointsByPid.set(String(p.playerId), p.points);
          }
        });
      }

      const fallbackScores = {};
      for (const uid of ids) {
        const entry = managersMap[uid];
        if (!entry || !Array.isArray(entry.players) || entry.players.length === 0) continue;
        const sum = entry.players.reduce((acc, p) => {
          const liveP = pointsByPid.get(String(p.playerId));
          return acc + (typeof liveP === 'number' ? liveP : (typeof p.points === 'number' ? p.points : 0));
        }, 0);
        const emptySlots = entry.emptySlots ?? 0;
        fallbackScores[uid] = {
          livePoints: sum - emptySlots * 100,
          hasLineup: true,
        };
      }

      if (Object.keys(fallbackScores).length > 0) {
        setLiveScoresByDay((prev) => {
          const next = { ...prev, [liveRoundInfo.matchday]: fallbackScores };
          saveCachedSnapshot('pokal_live_scores', next);
          return next;
        });
      }
    } catch {
      // Stiller Fallback auf statische pokal-data.json
    } finally {
      setLiveLoading(false);
    }
  }, [liveRoundInfo, nameToId]);

  useEffect(() => {
    if (!liveRoundInfo || Object.keys(nameToId).length === 0 || liveFetchedRef.current) return;
    liveFetchedRef.current = true;
    fetchLivePokalScores();
  }, [liveRoundInfo, nameToId, fetchLivePokalScores]);

  const displayData = useMemo(() => {
    if (!baseBracketData) return null;
    if (!liveRoundInfo || !liveScoresByDay[liveRoundInfo.matchday]) return baseBracketData;
    const scores = liveScoresByDay[liveRoundInfo.matchday];
    const targetKeys = ROUND_MATCHES_KEYS[liveRoundInfo.roundName] || [];
    if (targetKeys.length === 0) return baseBracketData;

    const next = { ...baseBracketData };
    for (const key of targetKeys) {
      next[key] = (baseBracketData[key] || []).map((m) => {
        if (m.winner || m.isBye || isPlaceholderName(m.p1) || isPlaceholderName(m.p2)) return m;
        const id1 = nameToId[m.p1] != null ? String(nameToId[m.p1]) : null;
        const id2 = nameToId[m.p2] != null ? String(nameToId[m.p2]) : null;
        const s1 = id1 ? scores[id1] : null;
        const s2 = id2 ? scores[id2] : null;
        const hasLive =
          s1?.livePoints != null ||
          s2?.livePoints != null ||
          Boolean(s1?.hasLineup) ||
          Boolean(s2?.hasLineup);
        if (!hasLive) return m;
        return {
          ...m,
          score1: s1?.livePoints ?? m.score1 ?? 0,
          score2: s2?.livePoints ?? m.score2 ?? 0,
          provisional: true,
        };
      });
    }
    return next;
  }, [baseBracketData, liveRoundInfo, liveScoresByDay, nameToId]);

  const currentRound = getCurrentRound(displayData || baseBracketData, currentMatchday);

  // Schiebt den horizontalen Runden-Umschalter oben zuverlässig auf die aktive
  // Runde (exaktes scrollTo statt scrollIntoView, damit auch nach dem Splash-Screen
  // und ohne Seiten-Scroll sauber mittig zentriert wird).
  const scrollRoundIntoView = (round, behavior = 'smooth') => {
    const container = tabsRef.current;
    if (!container) return;
    const button = container.querySelector(`[data-round="${round}"]`);
    if (!button) return;
    const targetLeft = Math.max(0, button.offsetLeft - (container.clientWidth - button.clientWidth) / 2);
    container.scrollTo({ left: targetLeft, behavior });
  };

  const handleRoundChange = (round) => {
    if (round === activeRound) return;
    const currentIndex = rounds.indexOf(activeRound);
    const newIndex = rounds.indexOf(round);
    setDirection(newIndex > currentIndex ? 1 : -1);
    setActiveRound(round);
  };

  // Nach dem Mounten (sobald data geladen) und bei jedem
  // Rundenwechsel die Auswahlleiste oben automatisch auf activeRound durchschieben.
  useEffect(() => {
    if (!data) return;
    const behavior = initialRoundScrolledRef.current ? 'smooth' : 'auto';
    const raf = requestAnimationFrame(() => {
      scrollRoundIntoView(activeRound, behavior);
      initialRoundScrolledRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [activeRound, data]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchJsonCached(`${dataBase}/pokal-data.json`),
      fetchJsonCached(`${dataBase}/data.json`).catch(() => null),
    ])
      .then(([pokalJson, liveJson]) => {
        if (cancelled) return;
        setSeasonLeagueData(liveJson);
        const mDay = liveJson?.matchday ? Number(liveJson.matchday) : null;
        if (mDay) setCurrentMatchday(mDay);
        if (liveJson?.leagues) {
          const idMap = {};
          const colorMap = {};
          liveJson.leagues.forEach((l) => {
            l.users.forEach((u) => {
              idMap[u.name] = u.id;
              colorMap[u.name] = l.color;
            });
          });
          setNameToId(idMap);
          setLeagueColors(colorMap);
        }
        setData(pokalJson);
        setActiveRound(archiveMode ? 'Finale' : getCurrentRound(pokalJson, mDay));
      })
      .catch((err) => console.error("Error loading pokal data:", err));

    // Für den grünen Haken: wer ist schon TATSÄCHLICH Mitglied der echten
    // Kickbase-Pokal-Liga? (siehe backend/scripts/fetch-pokal-arena.js)
    fetch(`${dataBase}/history/pokal-league-members.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setPokalMembers(new Set(json.members || []));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [dataBase, archiveMode]);

  const handleOpenCompare = (id1, id2, matchId) => {
    if (isPreview) return;
    const query = matchId ? `?pokalMatch=${encodeURIComponent(matchId)}` : '';
    navigate(`${routeBase}/compare/${id1}/${id2}${query}`);
  };

  // Der Desktop-Baum ist breiter als der Bildschirm - standardmäßig aufs Finale
  // zentrieren, aber (anders als vorher mit CSS justify-center) über echtes
  // scrollLeft, damit man trotzdem ganz nach links/rechts scrollen kann.
  useEffect(() => {
    if (!data) return;
    const el = desktopScrollRef.current;
    if (!el) return;
    const center = () => {
      el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
    };
    // Nach dem Layout (inkl. Zoom-Änderungen) zentrieren
    const raf = requestAnimationFrame(center);
    return () => cancelAnimationFrame(raf);
  }, [data, zoomLevel]);

  if (!displayData) {
    return <div className="min-h-screen bg-[#000000]"></div>;
  }

  return (
    <div className="min-h-screen bg-[#000000] p-4 sm:p-10 font-sans select-none">
    <div className="max-w-[1600px] mx-auto">
      {/* Einheitlicher, overflow-sicherer Header */}
      <TabPageHeader
        className="mb-4 sm:mb-6"
        logo={<img src={logo} alt="Kickbase Liga Logo" className="w-full h-full object-contain" />}
        eyebrow={seasonEyebrow || (isPreview ? 'SAISON 2 · RÜCKRUNDE 26/27' : 'SAISON 26/27')}
        eyebrowBadge={archiveMode ? (
          <div className="oct-pill text-[8px] sm:text-[9px] font-semibold tracking-widest text-[#8b92a5] bg-[#1f1f1f] border border-[#2e2e2e] rounded-full px-2 py-0.5 uppercase">
            Archiv
          </div>
        ) : isPreview ? (
          <div className="oct-pill text-[8px] sm:text-[9px] font-black tracking-widest text-amber-300 bg-amber-500/15 border border-amber-400/35 rounded-full px-2 py-0.5 uppercase">
            Vorab-Ansicht
          </div>
        ) : null}
        accentColor="#8b5cf6"
        title="Pokal"
        right={(
          <div className="flex items-center gap-2">
            {liveRoundInfo && (
              <button
                type="button"
                onClick={fetchLivePokalScores}
                disabled={liveLoading}
                title="Live-Punkte aktualisieren"
                className="oct-pill oct-bd-purple shrink-0 flex items-center gap-1.5 bg-[#171717] border border-[#8b5cf6]/40 hover:border-[#8b5cf6] transition-colors rounded-full px-2.5 py-1.5 shadow-lg active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw size={12} className={`text-[#c4b5fd] ${liveLoading ? 'animate-spin' : ''}`} />
                <span className="text-[10px] font-bold text-gray-200 whitespace-nowrap">Live</span>
              </button>
            )}
            <Link
              to="/pokal-rules"
              className="sm:hidden oct-pill oct-bd-purple shrink-0 flex items-center gap-1.5 bg-[#171717] border border-[#8b5cf6]/40 hover:border-[#8b5cf6] transition-colors rounded-full pl-2.5 pr-3 py-1.5 shadow-lg active:scale-95 group"
            >
              <span className="oct-sm oct-bd-none text-[7px] font-black uppercase text-white bg-[#8b5cf6] rounded-full px-1.5 py-0.5 tracking-widest leading-none">Neu</span>
              <span className="text-[10px] font-bold text-gray-300 group-hover:text-white transition-colors whitespace-nowrap">Pokalmodus</span>
            </Link>
          </div>
        )}
      >
        {/* Runden-Umschalter (mobil): aeussere fixe Oktagon-Huelle (verhindert mitscrollenden
            ::before-Rahmen-Bug!) + innerer Scroll-Streifen mit einheitlicher h-11 Hoehe */}
        <div className="flex xl:hidden w-full items-center">
          <div className="oct-md flex-1 min-w-0 bg-[#171717] border border-[#2e2e2e] rounded-xl shadow-lg overflow-hidden h-11">
            <div
              ref={tabsRef}
              data-layout-guard="tab-strip"
              className="flex overflow-x-auto gap-1 no-scrollbar items-center p-1 h-full w-full"
            >
              {rounds.map(round => {
                const isCurrent = round === currentRound;
                const isActive = activeRound === round;
                return (
                  <button
                    key={round}
                    type="button"
                    data-round={round}
                    onClick={() => handleRoundChange(round)}
                    className={`oct-sm px-3.5 h-full rounded-lg whitespace-nowrap text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all flex-shrink-0 inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                      isActive
                        ? 'oct-bd-none bg-white text-black border-white shadow-sm'
                        : isCurrent
                          ? 'oct-bd-purple text-white bg-[#8b5cf6]/15 border-[#8b5cf6]/40'
                          : 'oct-bd-none text-[#8b92a5] border-transparent hover:text-white'
                    }`}
                  >
                    {isCurrent && (
                      <span className={`w-1.5 h-1.5 rounded-full hex-beacon shrink-0 ${isActive ? 'bg-[#8b5cf6]' : 'bg-purple-400'}`} />
                    )}
                    <span>{round}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </TabPageHeader>

      {/* Vorab-Ansicht Hinweisbanner für Saison 2 (noch nicht final ausgelost) */}
      {isPreview && (
        <div
          className="card-surface oct-box rounded-2xl p-4 sm:p-5 mb-5 border border-amber-400/30"
          style={{
            background:
              'linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(18,18,24,0.94) 55%, rgba(139,92,246,0.14) 100%)',
            '--oct-bd': 'rgba(245, 158, 11, 0.38)',
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">
                <Sparkles size={11} />
                <span>Vorab-Ansicht · Noch nicht final ausgelost</span>
              </div>
              <p className="text-xs sm:text-[13px] text-gray-200 leading-relaxed">
                Start ab <span className="font-bold text-white">BL-Spieltag 18 (23.01.2027)</span> · Runden: ST 18, 21, 25, 29 &amp; 33.
                Setzung <span className="font-bold text-white">1. Liga 1 vs. Letzter Liga 3</span> – Titelverteidiger{' '}
                <span className="font-bold text-amber-300">{displayData.meta?.defendingChampion || 'Ansgar Trinkmann'}</span> erhält ein Pokalsieger-Freilos.
              </p>
              <div className="text-[11px] text-[#9aa1b3]">
                {displayData.meta?.participants} Teilnehmer · {displayData.meta?.byes} Freilose · {displayData.meta?.seedSource}
              </div>
            </div>
            <Link
              to="/archiv/season-1/pokal"
              className="oct-pill shrink-0 self-start sm:self-center px-3.5 py-2 bg-[#8b5cf6]/20 hover:bg-[#8b5cf6]/30 border border-[#8b5cf6]/45 text-[10px] font-black uppercase tracking-wider text-purple-200 transition-colors"
            >
              Season-1-Pokal im Archiv →
            </Link>
          </div>

          {isAdmin && adminLivePreview && (
            <div className="mt-3.5 pt-3.5 border-t border-white/10 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-gray-200">
                  <span className="font-black uppercase tracking-wider text-purple-300 mr-1.5">Admin Live-Sync:</span>
                  <span className="font-bold text-emerald-400">{adminLivePreview.returningCount}</span> rückgemeldet / PayPal-Pool
                  {' · '}
                  <span className="font-bold text-sky-400">{adminLivePreview.newApplicants.length}</span> Neuanmeldung(en)
                  {adminLivePreview.openExistingNames.length > 0 && (
                    <span className="text-[#8b92a5]">
                      {' · '}noch offen: {adminLivePreview.openExistingNames.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setUseLiveAdminFilter((v) => !v)}
                    className={`oct-sm px-3 py-1.5 text-[10px] font-black uppercase tracking-wider border transition-colors cursor-pointer ${
                      useLiveAdminFilter
                        ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                        : 'bg-white/5 border-white/15 text-gray-300 hover:text-white'
                    }`}
                  >
                    {useLiveAdminFilter
                      ? `Aktiv: Nur Rückgemeldete + Neu (${adminLivePreview.totalCount})`
                      : `Auf Rückgemeldete + Neu filtern (${adminLivePreview.totalCount})`}
                  </button>
                  {adminLivePreview.bracket && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(JSON.stringify(adminLivePreview.bracket, null, 2))
                          .then(() => {
                            setCopiedPreview(true);
                            window.setTimeout(() => setCopiedPreview(false), 2000);
                          })
                          .catch(() => {});
                      }}
                      className="oct-sm px-3 py-1.5 text-[10px] font-black uppercase tracking-wider bg-white/5 hover:bg-white/10 border border-white/15 text-gray-200 transition-colors cursor-pointer"
                    >
                      {copiedPreview ? 'JSON kopiert ✓' : 'JSON kopieren'}
                    </button>
                  )}
                </div>
              </div>
              {adminLivePreview.newApplicants.length > 0 && (
                <div className="text-[11px] text-sky-300/90">
                  Neuanmeldungen im Baum: <span className="font-semibold text-white">{adminLivePreview.newApplicants.join(', ')}</span>
                </div>
              )}
              {adminLivePreview.openExistingNames.length > 0 && (
                <div className="text-[10px] text-[#8b92a5]">
                  Noch nicht im PayPal-Pool/rückgemeldet: {adminLivePreview.openExistingNames.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Kompakte Spieltags- & Termin-Info zur aktiven Runde (mobil) */}
      {roundSchedule[activeRound] && (
        <div className="flex xl:hidden items-center justify-center gap-2 text-[11px] font-semibold text-[#c4b5fd] mb-3 tabular-nums">
          <span>BL-Spieltag {roundSchedule[activeRound].matchday}</span>
          <span className="text-[#626978]">·</span>
          <span className="text-[#8b92a5]">{roundSchedule[activeRound].date}</span>
          {roundSchedule[activeRound].highlight && (
            <>
              <span className="text-[#626978]">·</span>
              <span className="text-[#8b92a5] truncate">{roundSchedule[activeRound].highlight}</span>
            </>
          )}
        </div>
      )}

      {/* Mobile Bracket View (Inhalt der Runde) */}
      <div data-tour="pokal-bracket" className="block xl:hidden -mx-4 pb-10 overflow-hidden">
        <div 
          className="mt-2 relative min-h-[400px] px-4"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEndHandler}
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeRound}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ 
                x: { type: "tween", duration: 0.15, ease: "easeOut" }, 
                opacity: { duration: 0.12 }
              }}
              className="w-full"
            >
              {activeRound === 'Sechzehntelfinale' && <MobileRoundView matches={[...displayData.roundOf32Left, ...displayData.roundOf32Right]} isFirstRound={true} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />}
              {activeRound === 'Achtelfinale' && <MobileRoundView matches={[...displayData.roundOf16Left, ...displayData.roundOf16Right]} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />}
              {activeRound === 'Viertelfinale' && <MobileRoundView matches={[...displayData.quarterFinalsLeft, ...displayData.quarterFinalsRight]} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />}
              {activeRound === 'Halbfinale' && <MobileRoundView matches={[...displayData.semiFinalsLeft, ...displayData.semiFinalsRight]} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />}
              {activeRound === 'Finale' && <MobileRoundView matches={displayData.final} isFinal={true} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Desktop Bracket View - Tree structure */}
      <div data-tour="pokal-bracket" className="hidden xl:block relative pb-10">
        
        {/* Zoom Controls im normalen Fluss oberhalb des Baums (ueberlagert niemals Runden-Titel) */}
        <div className="flex justify-end mb-3">
          <div className="oct-md flex items-center gap-1.5 bg-[#171717] border border-[#2e2e2e] p-1.5 rounded-xl shadow-lg">
            <button onClick={() => setZoomLevel(prev => Math.max(0.4, prev - 0.15))} className="oct-sm oct-bd-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#2e2e2e] text-[#8b92a5] hover:text-white transition-colors">
              <Minus size={18} strokeWidth={2.5} />
            </button>
            <span className="text-[11px] font-black w-12 text-center text-gray-300 tracking-wider">{Math.round(zoomLevel * 100)}%</span>
            <button onClick={() => setZoomLevel(prev => Math.min(1.5, prev + 0.15))} className="oct-sm oct-bd-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#2e2e2e] text-[#8b92a5] hover:text-white transition-colors">
              <Plus size={18} strokeWidth={2.5} />
            </button>
            <div className="w-[1px] h-5 bg-[#2e2e2e] mx-1"></div>
            <button onClick={() => setZoomLevel(1)} className="oct-sm oct-bd-none w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#2e2e2e] text-[#8b92a5] hover:text-white transition-colors" title="Reset Zoom">
              <RotateCcw size={15} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div ref={desktopScrollRef} className="overflow-x-auto custom-scrollbar">
          <div 
            className="min-w-max flex justify-center items-stretch gap-6 px-8 py-8 mx-auto"
            style={{ zoom: zoomLevel }}
          >
          
          {/* Left Bracket */}
          <div className="flex gap-4 sm:gap-8 flex-1">
            <RoundColumn matches={displayData.roundOf32Left} title="Sechzehntelfinale" schedule={roundSchedule.Sechzehntelfinale} isCurrent={currentRound === 'Sechzehntelfinale'} markFirst leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.roundOf16Left} title="Achtelfinale" schedule={roundSchedule.Achtelfinale} isCurrent={currentRound === 'Achtelfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.quarterFinalsLeft} title="Viertelfinale" schedule={roundSchedule.Viertelfinale} isCurrent={currentRound === 'Viertelfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.semiFinalsLeft} title="Halbfinale" schedule={roundSchedule.Halbfinale} isCurrent={currentRound === 'Halbfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
          </div>

          {/* Center (Final) */}
          <div className="flex flex-col justify-center items-center mx-4 sm:mx-8 relative">
            <div className="text-[14px] sm:text-[18px] font-black uppercase text-[#8b5cf6] tracking-widest mb-8 text-center drop-shadow-[0_0_10px_rgba(139,92,246,0.5)]">
              Finale
            </div>
            {displayData.final.map(match => (
              <MatchBox key={match.id} match={match} isFinal={true} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            ))}
            {/* Trophy Icon underneath final */}
            <div className="mt-12 opacity-80">
                <Trophy size={48} color="#8b5cf6" strokeWidth={1.5} />
            </div>
          </div>

          {/* Right Bracket */}
          <div className="flex gap-4 sm:gap-8 flex-1 flex-row-reverse">
            <RoundColumn matches={displayData.roundOf32Right} title="Sechzehntelfinale" schedule={roundSchedule.Sechzehntelfinale} isCurrent={currentRound === 'Sechzehntelfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.roundOf16Right} title="Achtelfinale" schedule={roundSchedule.Achtelfinale} isCurrent={currentRound === 'Achtelfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.quarterFinalsRight} title="Viertelfinale" schedule={roundSchedule.Viertelfinale} isCurrent={currentRound === 'Viertelfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
            <RoundColumn matches={displayData.semiFinalsRight} title="Halbfinale" schedule={roundSchedule.Halbfinale} isCurrent={currentRound === 'Halbfinale'} leagueColors={leagueColors} nameToId={nameToId} onOpenCompare={handleOpenCompare} pokalMembers={pokalMembers} />
          </div>

        </div>
        </div>
      </div>
    </div>
    </div>
  );
};

export default Pokal;
