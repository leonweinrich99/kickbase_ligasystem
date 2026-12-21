import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import Dashboard, { parsePoints } from './Dashboard';
import UserDetail from './UserDetail';
import CompareView from './CompareView';
import OptimalTeam from './OptimalTeam';
import { markInitialDataReady } from './appLoadState';
import { fetchJsonCached } from './appPrefetch';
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

const applyLiveRankingOverlay = (baseData, liveRanking, liveBaselineMap) => {
  if (!baseData || !liveRanking?.byUserId) return baseData;
  const liveMd = liveRanking.matchday != null ? Number(liveRanking.matchday) : null;
  if (liveMd != null && Number(baseData.matchday) > liveMd) return baseData;

  const dataMd = Number(baseData.matchday);
  const sameMatchdayAsData = liveMd == null || dataMd === liveMd;

  return {
    ...baseData,
    matchday: liveMd ?? baseData.matchday,
    leagues: (baseData.leagues || []).map((league) => {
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
};

const insertRelegationView = (numericDays) => {
  const idx14 = numericDays.indexOf(14);
  if (idx14 >= 0) {
    return [...numericDays.slice(0, idx14 + 1), 'relegation', ...numericDays.slice(idx14 + 1)];
  }
  return [...numericDays, 'relegation'];
};

// SeasonView kapselt eine komplette "Saison-Ansicht" (Dashboard + User-Detail + Vergleich)
// und kann sowohl auf die LIVE-Daten (dataBase="") als auch auf ARCHIVIERTE Daten
// (dataBase="/archive/...") zeigen. routeBase sorgt dafür, dass interne Links
// (z.B. /user/:id) im richtigen Teilbaum bleiben ("" für live, "/archiv" fürs Archiv).
const SeasonView = ({
  dataBase = '',
  routeBase = '',
  mode = 'live',
  showRelegation = false,
  seasonTitle = null,
  seasonEyebrow = null,
}) => {
  const [data, setData] = useState(null);
  const [latestSeasonData, setLatestSeasonData] = useState(null);
  const [latestMatchday, setLatestMatchday] = useState(null);
  const [prevRanks, setPrevRanks] = useState({});
  const [liveRanking, setLiveRanking] = useState(() => (mode === 'live' ? readCachedLiveRankings() : null));
  const [liveBaselineMap, setLiveBaselineMap] = useState(null);
  const userChangedViewRef = useRef(false);
  const skipNextSaisonFetchRef = useRef(false);

  const [currentViewIndex, setCurrentViewIndex] = useState(0);
  const [availableViews, setAvailableViews] = useState(['saison']);

  useEffect(() => {
    if (data) markInitialDataReady();
  }, [data]);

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
      fetchJsonCached(`${dataBase}/history/index.json`).catch(() => ({ matchdays: [] })),
      fetchJsonCached(`${dataBase}/data.json`)
    ])
      .then(([index, latestData]) => {
        const mDay = Number(latestData.matchday);
        setData(latestData);
        setLatestSeasonData(latestData);
        setLatestMatchday(mDay);

        const historyDays = (index.matchdays || []).map(Number);
        const numericDays = [...new Set([...historyDays.filter(m => m !== mDay), mDay])].sort((a, b) => a - b);
        const uniqueViews = showRelegation
          ? [...insertRelegationView(numericDays), 'saison']
          : [...numericDays, 'saison'];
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
        if (uniqueViews[initialIdx] === 'saison') {
          skipNextSaisonFetchRef.current = true;
        }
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
      const numericDays = [...prev.filter((v) => typeof v === 'number'), liveMd].sort((a, b) => a - b);
      const next = showRelegation
        ? [...insertRelegationView(numericDays), 'saison']
        : [...numericDays, 'saison'];
      if (!userChangedViewRef.current) {
        const idx = isMatchdayWindowBerlin() ? next.indexOf(liveMd) : next.indexOf('saison');
        if (idx >= 0) setCurrentViewIndex(idx);
      }
      return next;
    });
  }, [mode, liveRanking?.matchday, latestMatchday]);

  useEffect(() => {
    if (latestMatchday == null || availableViews.length === 0) return;

    const view = availableViews[currentViewIndex];

    // "Gesamt" ('saison'), "Relegation" ('relegation') und "Die wahre Tabelle"
    // (view === undefined, liegt am Ende von extendedViews) benoetigen immer
    // die aktuellen Gesamtdaten aus data.json.
    if (view === 'saison' || view === 'relegation' || view === undefined) {
      if (view === 'saison' && skipNextSaisonFetchRef.current) {
        skipNextSaisonFetchRef.current = false;
        return;
      }
      fetch(`${dataBase}/data.json?t=${Date.now()}`)
        .then(res => res.json())
        .then(d => {
          setData(d);
          setLatestSeasonData(d);
        });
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
  const extendedViews = (mode === 'live' || mode === 'archive-season')
    ? [...availableViews, 'wahre-tabelle']
    : availableViews;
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
    const isAggregateView = activeView === 'saison' || activeView === 'wahre-tabelle' || activeView === 'relegation';
    const isCurrentLiveMatchday = liveMd != null && activeView === liveMd;
    if (!isAggregateView && !isCurrentLiveMatchday) return data;
    return applyLiveRankingOverlay(data, liveRanking, liveBaselineMap);
  }, [data, mode, liveRanking, liveBaselineMap, activeView]);

  // Fuer den Relegations-Tab immer den aktuellen Gesamtstand (+ Live-Punkte)
  // verwenden, unabhaengig davon ob im Spieltag-Wechsler ein aelterer Spieltag gewaehlt war.
  const relegationData = useMemo(() => {
    const base = latestSeasonData || data;
    if (!base || mode !== 'live') return base;
    return applyLiveRankingOverlay(base, liveRanking, liveBaselineMap);
  }, [latestSeasonData, data, mode, liveRanking, liveBaselineMap]);

  // Nur die Dashboard-Startseite braucht die hier geladenen Saison-Daten
  // (data/availableViews) - UserDetail und CompareView holen ihre Daten
  // komplett selbststaendig und unabhaengig. Sie hinter demselben Splash zu
  // blockieren waere unnoetig und wuerde die Ladeanimation ein zweites Mal
  // zeigen, obwohl diese Unterseiten laengst eigene, leichtgewichtige
  // Ladezustaende haben.
  const dashboardElement = effectiveData
    ? (
      <Dashboard
        data={effectiveData}
        relegationData={relegationData}
        currentView={activeView}
        onNext={() => navigate(1)}
        onPrev={() => navigate(-1)}
        prevRanks={prevRanks}
        mode={mode}
        dataBase={dataBase}
        routeBase={routeBase}
        seasonTitle={seasonTitle}
        seasonEyebrow={seasonEyebrow}
      />
    )
    : <div className="min-h-screen bg-[#000000]"></div>;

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

      {(mode === 'archive' || mode === 'archive-season') && (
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
