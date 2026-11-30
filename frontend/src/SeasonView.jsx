import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Dashboard, { parsePoints } from './Dashboard';
import UserDetail from './UserDetail';
import CompareView from './CompareView';
import OptimalTeam from './OptimalTeam';
import LoadingScreen from './LoadingScreen';
import useMinimumDelay from './useMinimumDelay';
import { shouldShowSplash, markSplashShown } from './appLoadState';
import { isMatchdayWindowBerlin } from './matchdaySchedule';
import { readCachedSnapshot, saveCachedSnapshot } from './livePointsStore';

const LIVE_LEAGUE_KEYS = ['L1', 'L2', 'L3'];
const LIVE_RANKING_POLL_MS = 60 * 1000;

const readCachedLiveRankings = () => {
  const byUserId = {};
  let matchday = null;
  for (const key of LIVE_LEAGUE_KEYS) {
    const snap = readCachedSnapshot(`ranking:${key}`);
    if (!snap?.ranking?.length) continue;
    if (typeof snap.matchday === 'number' && (matchday == null || snap.matchday > matchday)) {
      matchday = snap.matchday;
    }
    for (const r of snap.ranking) {
      if (r?.userId != null && typeof r.livePoints === 'number') {
        byUserId[String(r.userId)] = r.livePoints;
      }
    }
  }
  return Object.keys(byUserId).length > 0 ? { matchday, byUserId } : null;
};

// SeasonView kapselt eine komplette "Saison-Ansicht" (Dashboard + User-Detail + Vergleich)
// und kann sowohl auf die LIVE-Daten (dataBase="") als auch auf ARCHIVIERTE Daten
// (dataBase="/archive/...") zeigen. routeBase sorgt dafür, dass interne Links
// (z.B. /user/:id) im richtigen Teilbaum bleiben ("" für live, "/archiv" fürs Archiv).
const SeasonView = ({ dataBase = '', routeBase = '', mode = 'live' }) => {
  const [data, setData] = useState(null);
  const [latestMatchday, setLatestMatchday] = useState(null);
  const [prevRanks, setPrevRanks] = useState({});
  const [liveRanking, setLiveRanking] = useState(() => (mode === 'live' ? readCachedLiveRankings() : null));
  const [liveBaselineMap, setLiveBaselineMap] = useState(null);
  const userChangedViewRef = useRef(false);

  const [currentViewIndex, setCurrentViewIndex] = useState(0);
  const [availableViews, setAvailableViews] = useState(['saison']);

  const minDelayElapsed = useMinimumDelay(1800);

  // Der animierte Splash-Screen soll nur beim allerersten Öffnen der App
  // erscheinen - bei jedem weiteren Wechsel (z.B. Archiv <-> Liga) reicht
  // eine stille, dunkle Fläche.
  const [showSplash] = useState(() => {
    const should = shouldShowSplash();
    if (should) markSplashShown();
    return should;
  });

  // Live-Ranking aller 3 Ligen ueber dieselbe API (/api/live-ranking) laden
  // wie im Live-Tab, damit die Punkte in der Liga-Ansicht immer exakt mit den
  // Live-Punkten uebereinstimmen.
  const fetchLiveRankings = useCallback(async () => {
    if (mode !== 'live') return;
    try {
      const results = await Promise.all(
        LIVE_LEAGUE_KEYS.map(async (key) => {
          try {
            const res = await fetch(`/api/live-ranking?leagueKey=${encodeURIComponent(key)}`);
            if (!res.ok) return null;
            const ct = res.headers.get('content-type') || '';
            if (!ct.includes('application/json')) return null;
            const json = await res.json();
            if (!Array.isArray(json?.ranking)) return null;
            saveCachedSnapshot(`ranking:${key}`, {
              ranking: json.ranking,
              matchday: json.matchday ?? null,
            });
            return json;
          } catch {
            return null;
          }
        })
      );

      const byUserId = {};
      let maxDay = null;
      for (const r of results) {
        if (!r?.ranking) continue;
        if (typeof r.matchday === 'number' && (maxDay == null || r.matchday > maxDay)) {
          maxDay = r.matchday;
        }
        for (const item of r.ranking) {
          if (item?.userId != null && typeof item.livePoints === 'number') {
            byUserId[String(item.userId)] = item.livePoints;
          }
        }
      }
      if (Object.keys(byUserId).length > 0) {
        setLiveRanking({ matchday: maxDay, byUserId });
      }
    } catch {
      // Stiller Fallback auf statische data.json
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'live') return undefined;
    const initTimer = window.setTimeout(() => {
      fetchLiveRankings();
    }, 0);

    const shouldPoll = () => {
      if (document.visibilityState !== 'visible') return false;
      const cachedBl = readCachedSnapshot('openliga:bl1:current');
      return isMatchdayWindowBerlin() || Boolean(cachedBl?.hasLiveMatch || cachedBl?.hasImminentMatch);
    };

    const intervalId = window.setInterval(() => {
      if (shouldPoll()) fetchLiveRankings();
    }, LIVE_RANKING_POLL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchLiveRankings();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [mode, fetchLiveRankings]);

  // Eingefrorene Gesamtpunkte des vorherigen Spieltags (liveMatchday - 1) laden,
  // damit Gesamtpunkte = Basis(ST N-1) + Live-Punkte(ST N) exakt berechnet werden.
  useEffect(() => {
    if (mode !== 'live' || !liveRanking?.matchday) return undefined;
    const prevMd = liveRanking.matchday - 1;
    if (prevMd <= 0) return undefined;
    let cancelled = false;
    fetch(`${dataBase}/history/spieltag-${prevMd}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((prevData) => {
        if (cancelled || !prevData?.leagues) return;
        const map = {};
        prevData.leagues.forEach((l) => {
          (l.users || []).forEach((u) => {
            map[String(u.id)] = parsePoints(u.points);
          });
        });
        setLiveBaselineMap(map);
      })
      .catch(() => {
        if (!cancelled) setLiveBaselineMap(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, dataBase, liveRanking?.matchday]);

  useEffect(() => {
    Promise.all([
      fetch(`${dataBase}/history/index.json`).then(res => res.json()).catch(() => ({ matchdays: [] })),
      fetch(`${dataBase}/data.json`).then(res => res.json())
    ])
      .then(([index, latestData]) => {
        const mDay = Number(latestData.matchday);
        setData(latestData);
        setLatestMatchday(mDay);

        const historyDays = (index.matchdays || []).map(Number);
        const views = [
          ...historyDays.filter(m => m !== mDay).sort((a, b) => a - b),
          mDay,
          'saison'
        ];
        const uniqueViews = [...new Set(views)];
        setAvailableViews(uniqueViews);
        // Zeitgesteuerte Default-Ansicht im Liga-Tab (Europe/Berlin):
        // - Dienstag 00:00 bis Freitag 17:59 -> Gesamtpunkte ('saison')
        // - Freitag 18:00 bis Montag 23:59   -> aktueller Spieltag (mDay)
        const saisonIdx = uniqueViews.indexOf('saison');
        const matchdayIdx = uniqueViews.indexOf(mDay);
        const showMatchdayDefault = mode === 'live' && isMatchdayWindowBerlin();
        const initialIdx = showMatchdayDefault
          ? (matchdayIdx >= 0 ? matchdayIdx : Math.max(0, uniqueViews.length - 2))
          : (saisonIdx >= 0 ? saisonIdx : uniqueViews.length - 1);
        setCurrentViewIndex(initialIdx);

        const mDays = [...uniqueViews.filter(v => typeof v === 'number')].sort((a, b) => b - a);
        const prevMDay = mDays.length > 1 ? mDays[1] : (mDays.length === 1 && mDays[0] !== mDay ? mDays[0] : null);

        if (prevMDay) {
          fetch(`${dataBase}/history/spieltag-${prevMDay}.json`)
            .then(res => res.json())
            .then(prevData => {
              const rankMap = {};
              prevData.leagues.forEach(l => {
                l.users.forEach(u => {
                  rankMap[u.id] = u.rank;
                });
              });
              setPrevRanks(rankMap);
            })
            .catch(err => console.error("Error loading prev ranks:", err));
        }
      })
      .catch(err => console.error("Initial load error:", err));
  }, [dataBase, mode]);

  // Wenn das Live-Ranking bereits einen neueren Spieltag meldet als data.json
  // (z.B. Freitagabend vor dem naechsten Cron-Lauf), diesen Spieltag direkt im
  // Umschalter ergaenzen und waehrend Spieltagszeiten vorauswaehlen.
  useEffect(() => {
    if (mode !== 'live' || !liveRanking?.matchday || latestMatchday == null) return;
    const liveMd = Number(liveRanking.matchday);
    if (!Number.isFinite(liveMd) || liveMd <= latestMatchday) return;

    setAvailableViews((prev) => {
      if (prev.includes(liveMd)) return prev;
      const numericDays = prev.filter((v) => typeof v === 'number');
      const next = [...numericDays, liveMd].sort((a, b) => a - b);
      next.push('saison');
      if (!userChangedViewRef.current) {
        const idx = isMatchdayWindowBerlin() ? next.indexOf(liveMd) : next.indexOf('saison');
        if (idx >= 0) setCurrentViewIndex(idx);
      }
      return next;
    });
  }, [mode, liveRanking?.matchday, latestMatchday]);

  useEffect(() => {
    if (availableViews.length === 0) return;

    const view = availableViews[currentViewIndex];

    // Sowohl "Gesamt" ('saison') als auch "Die wahre Tabelle" (view === undefined,
    // liegt am Ende von extendedViews) benoetigen immer die aktuellen Gesamtdaten
    // aus data.json - auch wenn man rueckwaerts von Spieltag 1 auf die Wahre Tabelle springt.
    if (view === 'saison' || view === undefined) {
      fetch(`${dataBase}/data.json?t=${Date.now()}`)
        .then(res => res.json())
        .then(d => setData(d));
    } else if (typeof view === 'number') {
      const path = `${dataBase}/history/spieltag-${view}.json?t=${Date.now()}`;

      fetch(path)
        .then(res => {
          if (!res.ok) throw new Error(`History file not found: ${view}`);
          return res.json();
        })
        .then(d => setData(d))
        .catch(err => {
          console.error("Matchday fetch error:", err);
          fetch(`${dataBase}/data.json?t=${Date.now()}`)
            .then(res => res.json())
            .then(d => setData(d));
        });
    }
  }, [currentViewIndex, availableViews, latestMatchday, dataBase]);

  // "Die wahre Tabelle" ist im neuen, unabhängigen Ligasystem ein zusätzlicher
  // Klick-Stopp direkt im bestehenden Spieltag-Umschalter (nach "Gesamt"),
  // kein eigenes UI-Element. Sie zeigt immer die aktuell geladenen
  // Gesamt-Daten als eine gemeinsame Tabelle über alle Ligen.
  const extendedViews = mode === 'live' ? [...availableViews, 'wahre-tabelle'] : availableViews;
  const activeView = extendedViews[currentViewIndex];

  const navigate = (dir) => {
    userChangedViewRef.current = true;
    setCurrentViewIndex(prev => {
      let next = prev + dir;
      if (next < 0) next = extendedViews.length - 1;
      if (next >= extendedViews.length) next = 0;
      return next;
    });
  };

  // Live-Punkte aus /api/live-ranking nahtlos mit der Liga-Ansicht koppeln
  // (fuer den aktuellen Live-Spieltag, "Gesamt" und "Wahre Tabelle").
  // Aeltere historische Spieltage bleiben unveraendert.
  const effectiveData = useMemo(() => {
    if (!data || mode !== 'live' || !liveRanking?.byUserId) return data;
    const liveMd = liveRanking.matchday != null ? Number(liveRanking.matchday) : null;
    const isAggregateView = activeView === 'saison' || activeView === 'wahre-tabelle';
    const isCurrentLiveMatchday = liveMd != null && activeView === liveMd;
    if (!isAggregateView && !isCurrentLiveMatchday) return data;
    if (liveMd != null && Number(data.matchday) > liveMd) return data;

    const dataMd = Number(data.matchday);
    const sameMatchdayAsData = liveMd == null || dataMd === liveMd;

    return {
      ...data,
      matchday: liveMd ?? data.matchday,
      leagues: (data.leagues || []).map((league) => {
        const updatedUsers = (league.users || []).map((u) => {
          const livePts = liveRanking.byUserId[String(u.id)];
          if (typeof livePts !== 'number') return u;

          let baseline;
          if (liveMd === 1) {
            baseline = 0;
          } else if (liveBaselineMap && typeof liveBaselineMap[String(u.id)] === 'number') {
            baseline = liveBaselineMap[String(u.id)];
          } else if (sameMatchdayAsData) {
            baseline = parsePoints(u.points) - parsePoints(u.pointsMatchday);
          } else {
            baseline = parsePoints(u.points);
          }

          const liveTotal = baseline + livePts;
          return {
            ...u,
            _liveTotal: liveTotal,
            points: liveTotal.toLocaleString('de-DE'),
            pointsMatchday: livePts.toLocaleString('de-DE'),
          };
        });

        // Rang, Pokale & Auf-/Abstiegszonen analog zu backend/kickbase.js nach Gesamtpunkten aktualisieren
        // (Platz 1-2 gruen, Platz 3 & 7 gelb, Platz 8+ rot — gilt auch fuer 8er-Liga 2 mit 1 Direktabsteiger).
        const sortedForMeta = [...updatedUsers].sort(
          (a, b) => (b._liveTotal ?? parsePoints(b.points)) - (a._liveTotal ?? parsePoints(a.points))
        );
        const metaById = new Map();
        sortedForMeta.forEach((u, idx) => {
          const rank = idx + 1;
          let status = '';
          if (rank <= 2) status = 'green';
          else if (rank === 3) status = 'yellow';
          else if (rank >= 8) status = 'red';
          else if (rank === 7) status = 'yellow';
          metaById.set(u.id, {
            rank,
            isTrophy: rank <= 3,
            trophyColor: rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '',
            status,
          });
        });

        return {
          ...league,
          users: updatedUsers.map((u) => {
            const meta = metaById.get(u.id);
            const clean = { ...u };
            delete clean._liveTotal;
            return meta ? { ...clean, ...meta } : clean;
          }),
        };
      }),
    };
  }, [data, mode, liveRanking, liveBaselineMap, activeView]);

  // Nur die Dashboard-Startseite braucht die hier geladenen Saison-Daten
  // (data/availableViews) - UserDetail und CompareView holen ihre Daten
  // komplett selbststaendig und unabhaengig. Sie hinter demselben Splash zu
  // blockieren waere unnoetig und wuerde die Ladeanimation ein zweites Mal
  // zeigen, obwohl diese Unterseiten laengst eigene, leichtgewichtige
  // Ladezustaende haben.
  const dashboardReady = effectiveData && !(showSplash && !minDelayElapsed);
  const dashboardElement = dashboardReady
    ? (
      <Dashboard
        data={effectiveData}
        currentView={activeView}
        onNext={() => navigate(1)}
        onPrev={() => navigate(-1)}
        prevRanks={prevRanks}
        mode={mode}
        routeBase={routeBase}
      />
    )
    : (showSplash ? <LoadingScreen /> : <div className="min-h-screen bg-[#000000]"></div>);

  return (
    <div className="min-h-screen bg-[#000000] font-sans select-none flex flex-col">
      <div className="flex-1">
        <Routes>
          <Route index element={<div className="p-4 sm:p-10">{dashboardElement}</div>} />
          <Route path="user/:id" element={<UserDetail dataBase={dataBase} routeBase={routeBase} mode={mode} />} />
          <Route path="compare/:id1/:id2" element={<div className="p-4 sm:p-10"><CompareView dataBase={dataBase} routeBase={routeBase} /></div>} />
          <Route path="optimale-elf" element={<OptimalTeam dataBase={dataBase} routeBase={routeBase} />} />
          <Route path="optimale-elf/:matchday" element={<OptimalTeam dataBase={dataBase} routeBase={routeBase} />} />
        </Routes>
      </div>

      {mode === 'archive' && (
        <div className="pt-10 pb-6 flex justify-center">
          <Link to="/" className="text-[10px] uppercase tracking-widest font-bold text-[#555] hover:text-[#ff5c3e] transition-colors">
            Zurück zum Ligasystem
          </Link>
        </div>
      )}
    </div>
  );
};

export default SeasonView;
