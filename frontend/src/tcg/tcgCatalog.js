import { useEffect, useState } from 'react';
import { getClubColor, POS_SHORT, TCG_CONFIG } from './tcgConfig';

// ============================================================================
// Baut den kompletten ~525-Karten-Katalog direkt aus den App-JSON-Daten:
//  - 8 Trophäen & Season-1-Sonderkarten
//  - ~25 Manager-Karten (Liga 1, 2 & 3 inkl. echter Portraits & Ratings)
//  - 18 Bundesliga-Vereinswappen (SVGs aus players-lite.json)
//  - Alle 474 Bundesliga-Spieler (Standard + automatisch klassifizierte Stars)
// ============================================================================

const KICKBASE_CDN = 'https://kickbase.b-cdn.net/';

const parsePointsInt = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val) : 0;
  if (!val) return 0;
  const n = parseInt(String(val).replace(/\./g, '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const safeFetchJson = async (url, fallback = null) => {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
};

const TROPHY_CARDS_BASE = [
  {
    id: 'trophy-liga1',
    type: 'trophy',
    artKey: 'liga1',
    name: 'Meisterpokal Liga 1',
    subtitle: 'Königsklasse · Gold-Pyramide',
    kicker: 'TROPHÄE · LIGA 1',
    accent: '#eab308',
    secondaryAccent: '#4ba6ff',
    statLeftLabel: 'EDITION',
    statLeftValue: 'LIGA 1',
    statRightLabel: 'RANG',
    statRightValue: 'MYTHIC',
  },
  {
    id: 'trophy-liga2',
    type: 'trophy',
    artKey: 'liga2',
    name: 'Meisterpokal Liga 2',
    subtitle: 'Aufstiegs-Pyramide · Platin',
    kicker: 'TROPHÄE · LIGA 2',
    accent: '#ff5c3e',
    secondaryAccent: '#cbd5e1',
    statLeftLabel: 'EDITION',
    statLeftValue: 'LIGA 2',
    statRightLabel: 'RANG',
    statRightValue: 'MYTHIC',
  },
  {
    id: 'trophy-liga3',
    type: 'trophy',
    artKey: 'liga3',
    name: 'Meisterpokal Liga 3',
    subtitle: 'Herausforderer · Smaragd',
    kicker: 'TROPHÄE · LIGA 3',
    accent: '#22c55e',
    secondaryAccent: '#d99b52',
    statLeftLabel: 'EDITION',
    statLeftValue: 'LIGA 3',
    statRightLabel: 'RANG',
    statRightValue: 'MYTHIC',
  },
  {
    id: 'trophy-pokal',
    type: 'trophy',
    artKey: 'pokal',
    name: 'Ligasystem-Pokal',
    subtitle: 'Arena-K.-o.-Krone · Amethyst',
    kicker: 'TROPHÄE · POKAL',
    accent: '#a855f7',
    secondaryAccent: '#eab308',
    statLeftLabel: 'MODUS',
    statLeftValue: '250 MIO',
    statRightLabel: 'RANG',
    statRightValue: 'MYTHIC',
  },
  {
    id: 'special-s1-meister',
    type: 'trophy',
    isHonor: true,
    artKey: 's1-champion',
    honorBgImage: '/tcg/honor-bg/s1-champion.webp',
    trophyCutout: '/tcg/cutout-liga1.png',
    winnerName: 'Esel',
    honorStat: '14.859 PKT',
    name: 'Season 1 Meister',
    subtitle: 'Esel · Liga 1 Champion',
    kicker: 'SEASON 1 · EHRE',
    accent: '#eab308',
    secondaryAccent: '#4ba6ff',
    statLeftLabel: 'SAISON',
    statLeftValue: 'S1 26/27',
    statRightLabel: 'PUNKTE',
    statRightValue: '14.859',
  },
  {
    id: 'special-s1-pokal',
    type: 'trophy',
    isHonor: true,
    artKey: 's1-pokal',
    honorBgImage: '/tcg/honor-bg/s1-pokal.webp',
    trophyCutout: '/tcg/cutout-pokal.png',
    winnerName: 'Ansgar Trinkmann',
    honorStat: '1.722 : 1.679',
    name: 'Season 1 Pokalsieger',
    subtitle: 'Ansgar Trinkmann · Finale',
    kicker: 'SEASON 1 · POKAL',
    accent: '#c084fc',
    secondaryAccent: '#f4c542',
    statLeftLabel: 'FINALE',
    statLeftValue: '1.722 : 1.679',
    statRightLabel: 'TITEL',
    statRightValue: 'SIEGER',
  },
  {
    id: 'special-s1-highscore',
    type: 'trophy',
    isHonor: true,
    artKey: 's1-record',
    honorBgImage: '/tcg/honor-bg/s1-record.webp',
    trophyCutout: '/tcg/cutout-liga2.png',
    winnerName: 'Stomping Tantrum',
    honorStat: '15.209 PKT',
    name: 'Season 1 Punktekönig',
    subtitle: 'Stomping Tantrum · Liga 2 Rekord',
    kicker: 'SEASON 1 · REKORD',
    accent: '#ff5c3e',
    secondaryAccent: '#fde047',
    statLeftLabel: 'GESAMT',
    statLeftValue: '15.209',
    statRightLabel: 'LIGA',
    statRightValue: 'LIGA 2',
  },
  {
    id: 'special-s1-trader',
    type: 'trophy',
    isHonor: true,
    artKey: 's1-trader',
    honorBgImage: '/tcg/honor-bg/s1-trader.webp',
    trophyCutout: null,
    winnerName: 'casper',
    honorStat: '+85,6 MIO €',
    name: 'Transfermarkt-Legende',
    subtitle: 'casper · +85,6 Mio. € Profit',
    kicker: 'SEASON 1 · TRADING',
    accent: '#10b981',
    secondaryAccent: '#fde047',
    statLeftLabel: 'PROFIT',
    statLeftValue: '+85,6 MIO',
    statRightLabel: 'PRO-WERT',
    statRightValue: '95',
  },
];

let cachedCatalogPromise = null;

export function loadTcgCatalog() {
  if (cachedCatalogPromise) return cachedCatalogPromise;

  cachedCatalogPromise = (async () => {
    const [playersLite, liveData, s1Data, liveRatings, s1Ratings, managerImagesJson] = await Promise.all([
      safeFetchJson('/history/players-lite.json', null),
      safeFetchJson('/data.json', null),
      safeFetchJson('/archive/season-1-26-27/data.json', null),
      safeFetchJson('/history/manager-ratings.json', {}),
      safeFetchJson('/archive/season-1-26-27/history/manager-ratings.json', {}),
      safeFetchJson('/history/manager-images.json', { images: {} }),
    ]);

    const managerImages = managerImagesJson?.images || {};
    const rawPlayers = Object.values(playersLite?.players || playersLite || {}).filter((p) => p && p.i);

    // 1. Punkte-Konten pro Manager (Season 1 mit Mindest-Floor 10.000 + Season 2)
    const s1PointsById = {};
    const s1PointsByName = {};
    for (const league of s1Data?.leagues || []) {
      for (const u of league.users || []) {
        const pts = parsePointsInt(u.points);
        s1PointsById[String(u.id)] = pts;
        if (u.name) s1PointsByName[String(u.name).trim().toLowerCase()] = pts;
      }
    }

    const s2PointsById = {};
    const s2PointsByName = {};
    for (const league of liveData?.leagues || []) {
      for (const u of league.users || []) {
        const pts = parsePointsInt(u.points);
        s2PointsById[String(u.id)] = pts;
        if (u.name) s2PointsByName[String(u.name).trim().toLowerCase()] = pts;
      }
    }

    // 2. Manager-Karten aus aktuellem Ligasystem (ergänzt um Season 1 falls jemand fehlt)
    const managerCards = [];
    const seenManagerIds = new Set();
    const sources = [liveData, s1Data].filter(Boolean);
    for (const src of sources) {
      for (const league of src.leagues || []) {
        const leagueColor = league.color || '#ff5c3e';
        for (const u of league.users || []) {
          const id = String(u.id);
          if (seenManagerIds.has(id)) continue;
          seenManagerIds.add(id);
          const ratingObj = liveRatings?.[id] || s1Ratings?.[id] || null;
          const fallbackTier =
            league.name === 'LIGA 1' ? 'gold' : league.name === 'LIGA 2' ? 'silver' : 'bronze';
          const normalizedRating = ratingObj
            ? {
                name: ratingObj.name || u.name,
                score: ratingObj.score ?? 75,
                level: ratingObj.level || 'Stamm',
                cardTier: ratingObj.cardTier || fallbackTier,
                league: ratingObj.league || league.name,
                kad: ratingObj.kad ?? 75,
                pkt: ratingObj.pkt ?? 75,
                kon: ratingObj.kon ?? 75,
                pro: ratingObj.pro ?? 75,
                eff: ratingObj.eff ?? 75,
                dis: ratingObj.dis ?? 75,
              }
            : {
                name: u.name,
                score: 75,
                level: 'Rookie',
                cardTier: fallbackTier,
                league: league.name,
                kad: 75,
                pkt: 75,
                kon: 75,
                pro: 75,
                eff: 75,
                dis: 75,
              };
          managerCards.push({
            id: `mgr-${id}`,
            type: 'manager',
            managerId: id,
            name: u.name,
            leagueName: league.name,
            leagueColor,
            accent: leagueColor,
            rank: u.rank,
            points: parsePointsInt(u.points),
            ratingScore: normalizedRating.score,
            ratingLevel: normalizedRating.level,
            rating: normalizedRating,
            imageUrl: managerImages[u.name] || null,
          });
        }
      }
    }

    const leagueOrder = { 'LIGA 1': 1, 'LIGA 2': 2, 'LIGA 3': 3 };
    managerCards.sort((a, b) => {
      const la = leagueOrder[a.leagueName] || 9;
      const lb = leagueOrder[b.leagueName] || 9;
      if (la !== lb) return la - lb;
      return (a.rank || 99) - (b.rank || 99);
    });

    // 3. Bundesliga-Vereine & alle 474 Spieler-Karten
    const clubsMap = new Map();
    for (const p of rawPlayers) {
      const tid = String(p.tid || '0');
      const teamName = p.tn || `Club ${tid}`;
      if (!clubsMap.has(tid)) {
        clubsMap.set(tid, {
          tid,
          name: teamName,
          logoUrl: p.tim ? `${KICKBASE_CDN}${p.tim}` : null,
          color: getClubColor(teamName),
          players: [],
        });
      }
      clubsMap.get(tid).players.push(p);
    }

    const sortedClubs = [...clubsMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));

    const crestCards = sortedClubs.map((club) => ({
      id: `crest-${club.tid}`,
      type: 'crest',
      tid: club.tid,
      name: club.name,
      subtitle: `${club.players.length} Profis im Kader`,
      logoUrl: club.logoUrl,
      accent: club.color,
    }));

    const playerCards = [];
    const clubChapters = [];

    for (const club of sortedClubs) {
      // Sortierung im Vereinsheft: TW -> ABW -> MF -> ST, innerhalb nach Ø-Punkten / Marktwert
      const sortedPlayers = [...club.players].sort((a, b) => {
        const pa = Number(a.pos) || 9;
        const pb = Number(b.pos) || 9;
        if (pa !== pb) return pa - pb;
        const apDiff = (Number(b.ap) || 0) - (Number(a.ap) || 0);
        if (apDiff !== 0) return apDiff;
        return (Number(b.mv) || 0) - (Number(a.mv) || 0);
      });

      const clubCardIds = [];
      for (const p of sortedPlayers) {
        const avgPts = Number(p.ap) || 0;
        const totalPts = Number(p.tp) || 0;
        const marketValue = Number(p.mv) || 0;
        // Top-Leistungsträger (~Top 20 % der Bundesliga) werden automatisch Star-Chrome-Karten
        const isStar = avgPts >= 92 || marketValue >= 24_000_000 || totalPts >= 1150;
        const card = {
          id: `player-${p.i}`,
          type: isStar ? 'star' : 'standard',
          playerId: String(p.i),
          firstName: p.fn || '',
          lastName: p.ln || p.n || '',
          name: p.fn && p.ln ? `${p.fn} ${p.ln}` : (p.n || p.ln || 'Spieler'),
          shortName: p.ln || p.n || 'Spieler',
          tid: club.tid,
          teamName: club.name,
          teamLogoUrl: club.logoUrl,
          accent: club.color,
          pos: Number(p.pos) || 3,
          posLabel: POS_SHORT[p.pos] || 'MF',
          imageUrl: p.pim ? `${KICKBASE_CDN}${p.pim}` : null,
          avgPoints: avgPts,
          totalPoints: totalPts,
          marketValue,
          goals: Number(p.g) || 0,
          assists: Number(p.a) || 0,
        };
        playerCards.push(card);
        clubCardIds.push(card.id);
      }

      clubChapters.push({
        id: `club-${club.tid}`,
        kind: 'club',
        title: club.name,
        subtitle: `Bundesliga · ${clubCardIds.length} Spieler`,
        accent: club.color,
        logoUrl: club.logoUrl,
        cardIds: clubCardIds,
      });
    }

    // 4. Karten durchnummerieren (#001 .. #525) in Sammelheft-Reihenfolge
    const trophyCardsResolved = TROPHY_CARDS_BASE.map((t) => ({
      ...t,
      winnerImageUrl: t.winnerName ? (managerImages[t.winnerName] || null) : null,
    }));
    const orderedCards = [
      ...trophyCardsResolved,
      ...managerCards,
      ...crestCards,
      ...playerCards,
    ].map((card, idx) => ({
      ...card,
      number: idx + 1,
      code: `#${String(idx + 1).padStart(3, '0')}`,
    }));

    const cardsById = {};
    const pools = {
      standard: [],
      star: [],
      crest: [],
      manager: [],
      trophy: [],
    };
    for (const c of orderedCards) {
      cardsById[c.id] = c;
      if (pools[c.type]) pools[c.type].push(c);
    }

    const chapters = [
      {
        id: 'trophies',
        kind: 'trophies',
        title: 'Trophäen & Ehre',
        subtitle: 'Meisterschalen, Pokal & Season 1',
        accent: '#f4c542',
        cardIds: TROPHY_CARDS_BASE.map((c) => c.id),
      },
      {
        id: 'managers',
        kind: 'managers',
        title: 'Die Manager',
        subtitle: `Liga 1, 2 & 3 · ${managerCards.length} Karten`,
        accent: '#ff5c3e',
        cardIds: managerCards.map((c) => c.id),
      },
      {
        id: 'crests',
        kind: 'crests',
        title: 'Vereinswappen',
        subtitle: `Alle ${crestCards.length} Bundesliga-Clubs`,
        accent: '#38bdf8',
        cardIds: crestCards.map((c) => c.id),
      },
      ...clubChapters,
    ];

    const resolveEarnedPoints = ({ kickbaseId, kickbaseName }) => {
      const idKey = kickbaseId ? String(kickbaseId) : null;
      const nameKey = kickbaseName ? String(kickbaseName).trim().toLowerCase() : null;

      const rawS1 =
        (idKey && s1PointsById[idKey] != null ? s1PointsById[idKey] : null) ??
        (nameKey && s1PointsByName[nameKey] != null ? s1PointsByName[nameKey] : null);
      const s1Effective = Math.max(TCG_CONFIG.minStartingPoints, rawS1 || 0);

      const s2Points =
        (idKey && s2PointsById[idKey] != null ? s2PointsById[idKey] : null) ??
        (nameKey && s2PointsByName[nameKey] != null ? s2PointsByName[nameKey] : 0) ??
        0;

      return {
        rawSeason1Points: rawS1,
        startingPoints: s1Effective,
        usedMinFloor: !rawS1 || rawS1 < TCG_CONFIG.minStartingPoints,
        season2Points: s2Points,
        totalEarned: s1Effective + s2Points,
      };
    };

    return {
      cards: orderedCards,
      cardsById,
      pools,
      chapters,
      totalCount: orderedCards.length,
      resolveEarnedPoints,
    };
  })();

  return cachedCatalogPromise;
}

export function useTcgCatalog() {
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadTcgCatalog()
      .then((res) => {
        if (!cancelled) {
          setCatalog(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { catalog, loading };
}
