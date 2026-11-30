// Live Bundesliga-Partien, Ergebnisse & Spielereignisse ueber die freie
// OpenLigaDB-API (https://api.openligadb.de), bei laufenden Partien automatisch
// abgeglichen mit Kickbases Live-Spielstaenden (/v4/competitions/1/matchdays),
// damit Ergebnisse und Spielminuten waehrend Live-Spielen immer aktuell sind.
import {
  API_BASE,
  COMPETITION_ID,
  getJson,
  isRateLimited,
  loginAny,
} from './_kickbaseClient.js';

const OPENLIGA_BASE = 'https://api.openligadb.de';

const KB_MATCHDAYS_TTL_MS = 25 * 1000;
const KB_TEAMS_TTL_MS = 60 * 60 * 1000;
let kbMatchdaysCache = { data: null, expiresAt: 0 };
let kbTeamsCache = { byId: null, expiresAt: 0 };

const CLUB_ALIAS_GROUPS = [
  ['gladbach', 'moenchengladbach', 'm gladbach', 'bmg'],
  ['hamburg', 'hamburger', 'hsv'],
  ['schalke', 's04'],
  ['bayern', 'fcb', 'muenchen'],
  ['dortmund', 'bvb'],
  ['leverkusen', 'bayer 04', 'b04'],
  ['frankfurt', 'eintracht', 'sge'],
  ['leipzig', 'rb leipzig', 'rbl'],
  ['union berlin', 'union'],
  ['koeln', 'fc koeln'],
  ['mainz', 'fsv mainz'],
  ['stuttgart', 'vfb'],
  ['bremen', 'werder'],
  ['freiburg', 'sc freiburg'],
  ['augsburg', 'fca'],
  ['hoffenheim', 'tsg'],
  ['paderborn', 'sc paderborn'],
  ['elversberg', 'sv 07 elversberg'],
  ['wolfsburg', 'vfl wolfsburg'],
  ['heidenheim', 'fch'],
  ['bochum', 'vfl bochum'],
  ['pauli', 'st pauli'],
  ['kiel', 'holstein'],
  ['hertha', 'hertha bsc'],
];

function normalizeClubName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getClubCanonicalKey(name) {
  const norm = normalizeClubName(name);
  if (!norm) return null;
  for (let i = 0; i < CLUB_ALIAS_GROUPS.length; i += 1) {
    if (CLUB_ALIAS_GROUPS[i].some((alias) => norm === alias || norm.includes(alias))) {
      return `g${i}`;
    }
  }
  return norm;
}

async function fetchKickbaseLiveMatchdayOverlay(targetMatchday) {
  if (!targetMatchday || isRateLimited()) return null;
  try {
    const token = await loginAny();
    if (!token || isRateLimited()) return null;

    const now = Date.now();
    let teamsById = kbTeamsCache.expiresAt > now ? kbTeamsCache.byId : null;
    if (!teamsById) {
      const teamsRes = await getJson(`${API_BASE}/base/predictions/teams/${COMPETITION_ID}`, token);
      if (Array.isArray(teamsRes?.tms) && teamsRes.tms.length > 0) {
        teamsById = new Map(teamsRes.tms.map((t) => [String(t.tid), t.tn]));
        kbTeamsCache = { byId: teamsById, expiresAt: now + KB_TEAMS_TTL_MS };
      }
    }

    let matchdaysData = kbMatchdaysCache.expiresAt > now ? kbMatchdaysCache.data : null;
    if (!matchdaysData) {
      matchdaysData = await getJson(`${API_BASE}/competitions/${COMPETITION_ID}/matchdays`, token);
      if (matchdaysData) {
        kbMatchdaysCache = { data: matchdaysData, expiresAt: now + KB_MATCHDAYS_TTL_MS };
      }
    }

    const mdObj = (matchdaysData?.it || []).find((md) => Number(md.day) === Number(targetMatchday));
    if (!mdObj || !Array.isArray(mdObj.it)) return null;

    const byPairKey = new Map();
    for (const km of mdObj.it) {
      const t1Name = km.t1n || teamsById?.get(String(km.t1)) || km.t1s || '';
      const t2Name = km.t2n || teamsById?.get(String(km.t2)) || km.t2s || '';
      const k1 = getClubCanonicalKey(t1Name);
      const k2 = getClubCanonicalKey(t2Name);
      if (k1 && k2) {
        byPairKey.set(`${k1}|${k2}`, km);
      }
    }
    return byPairKey;
  } catch {
    return null;
  }
}

function getDefaultBundesligaSeason(now = new Date()) {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

function formatEventMinute(minute, isOvertime) {
  if (typeof minute !== 'number' || Number.isNaN(minute)) return '';
  if (isOvertime && minute > 45 && minute < 60) {
    return `45+${minute - 45}'`;
  }
  if (minute > 90) {
    return `90+${minute - 90}'`;
  }
  return `${minute}'`;
}

function computeEstimatedLiveClock(elapsedMin, hasHalfTime, maxGoalMinute) {
  if (typeof elapsedMin !== 'number' || elapsedMin < 0) return null;
  if (hasHalfTime && elapsedMin >= 45 && elapsedMin <= 63 && maxGoalMinute <= 45) {
    return 'HZ';
  }
  if (elapsedMin <= 45) {
    return `${Math.max(1, elapsedMin)}'`;
  }
  if (elapsedMin <= 50 && !hasHalfTime) {
    return `45+${elapsedMin - 45}'`;
  }
  if (elapsedMin < 60 && maxGoalMinute <= 45) {
    return 'HZ';
  }
  const secondHalfMin = Math.max(46, elapsedMin - 15);
  if (maxGoalMinute > secondHalfMin) {
    return formatEventMinute(maxGoalMinute, maxGoalMinute > 90);
  }
  if (secondHalfMin > 90) {
    return `90+${Math.min(15, secondHalfMin - 90)}'`;
  }
  return `${secondHalfMin}'`;
}

function normalizeMatch(m, nowMs) {
  const kickoffUtc = m.matchDateTimeUTC || null;
  const kickoffMs = kickoffUtc ? Date.parse(kickoffUtc) : NaN;
  const isFinished = Boolean(m.matchIsFinished);
  const isStarted = Number.isFinite(kickoffMs) && nowMs >= kickoffMs;
  const elapsedMin = isStarted ? Math.floor((nowMs - kickoffMs) / 60000) : null;
  const isLive = isStarted && !isFinished && elapsedMin !== null && elapsedMin < 210;
  const isImminent = !isStarted && Number.isFinite(kickoffMs) && kickoffMs - nowMs > 0 && kickoffMs - nowMs <= 30 * 60 * 1000;

  const results = Array.isArray(m.matchResults) ? m.matchResults : [];
  const halfTimeRes = results.find((r) => r.resultTypeID === 1 || r.resultTypeKind === 'HalfTime') || null;
  const after90Res = results.find((r) => r.resultTypeID === 2 || r.resultTypeKind === 'After90Minutes') || null;
  const highestNonHalfTimeRes =
    after90Res ||
    [...results]
      .filter((r) => r.resultTypeID !== 1 && r.resultTypeKind !== 'HalfTime')
      .sort((a, b) => (b.resultOrderID ?? 0) - (a.resultOrderID ?? 0))[0] ||
    null;

  const rawGoals = Array.isArray(m.goals) ? [...m.goals] : [];
  rawGoals.sort((a, b) => {
    const totalA = (a.scoreTeam1 ?? 0) + (a.scoreTeam2 ?? 0);
    const totalB = (b.scoreTeam1 ?? 0) + (b.scoreTeam2 ?? 0);
    if (totalA !== totalB) return totalA - totalB;
    const minA = a.matchMinute ?? 0;
    const minB = b.matchMinute ?? 0;
    if (minA !== minB) return minA - minB;
    return (a.goalID ?? 0) - (b.goalID ?? 0);
  });

  let prevHome = 0;
  let prevAway = 0;
  let maxGoalMinute = 0;
  const events = rawGoals.map((g, idx) => {
    const scoreHome = typeof g.scoreTeam1 === 'number' ? g.scoreTeam1 : prevHome;
    const scoreAway = typeof g.scoreTeam2 === 'number' ? g.scoreTeam2 : prevAway;

    let side = 'home';
    if (g.scoringTeamId != null && m.team1?.teamId != null && g.scoringTeamId === m.team1.teamId) {
      side = 'home';
    } else if (g.scoringTeamId != null && m.team2?.teamId != null && g.scoringTeamId === m.team2.teamId) {
      side = 'away';
    } else if (scoreAway > prevAway && scoreHome === prevHome) {
      side = 'away';
    }

    prevHome = scoreHome;
    prevAway = scoreAway;

    const minute = typeof g.matchMinute === 'number' ? g.matchMinute : null;
    if (minute != null && minute > maxGoalMinute) {
      maxGoalMinute = minute;
    }

    const isPenalty = Boolean(g.isPenalty);
    const isOwnGoal = Boolean(g.isOwnGoal);
    const isOvertime = Boolean(g.isOvertime);

    return {
      id: g.goalID ?? `${m.matchID}-${idx}`,
      type: isOwnGoal ? 'own_goal' : isPenalty ? 'penalty' : 'goal',
      label: isOwnGoal ? 'Eigentor' : isPenalty ? 'Elfmeter' : 'Tor',
      minute,
      minuteLabel: formatEventMinute(minute, isOvertime),
      scorer: (g.goalGetterName || '').trim() || 'Torschütze unbekannt',
      side,
      scoreHome,
      scoreAway,
      isPenalty,
      isOwnGoal,
      isOvertime,
      comment: (g.comment || '').trim() || null,
    };
  });

  const halfTimeScore =
    halfTimeRes && typeof halfTimeRes.pointsTeam1 === 'number' && typeof halfTimeRes.pointsTeam2 === 'number'
      ? { home: halfTimeRes.pointsTeam1, away: halfTimeRes.pointsTeam2 }
      : null;

  const after90Score =
    highestNonHalfTimeRes &&
    typeof highestNonHalfTimeRes.pointsTeam1 === 'number' &&
    typeof highestNonHalfTimeRes.pointsTeam2 === 'number'
      ? { home: highestNonHalfTimeRes.pointsTeam1, away: highestNonHalfTimeRes.pointsTeam2 }
      : null;

  const goalScore =
    events.length > 0
      ? { home: events[events.length - 1].scoreHome, away: events[events.length - 1].scoreAway }
      : null;

  // Waehrend einer laufenden Partie darf das Halbzeitergebnis (resultTypeID=1)
  // NIE den neueren Live-Spielstand aus `goals` ueberschreiben.
  let score = null;
  if (isFinished) {
    score = after90Score || goalScore || halfTimeScore || { home: 0, away: 0 };
  } else if (isLive) {
    if (after90Score && goalScore) {
      const a90Total = after90Score.home + after90Score.away;
      const gTotal = goalScore.home + goalScore.away;
      score = a90Total > gTotal ? after90Score : goalScore;
    } else {
      score = goalScore || after90Score || halfTimeScore || { home: 0, away: 0 };
    }
  } else {
    score = after90Score || goalScore || halfTimeScore || null;
  }

  return {
    matchId: m.matchID,
    matchday: m.group?.groupOrderID ?? null,
    matchdayName: m.group?.groupName ?? null,
    kickoffUtc,
    kickoffLocal: m.matchDateTime || null,
    isFinished,
    isLive,
    isImminent,
    status: isFinished ? 'finished' : isLive ? 'live' : 'upcoming',
    liveClock: isLive ? computeEstimatedLiveClock(elapsedMin, Boolean(halfTimeScore), maxGoalMinute) : null,
    home: {
      openLigaId: m.team1?.teamId ?? null,
      name: m.team1?.teamName || '',
      shortName: m.team1?.shortName || m.team1?.teamName || '',
      logo: m.team1?.teamIconUrl || null,
    },
    away: {
      openLigaId: m.team2?.teamId ?? null,
      name: m.team2?.teamName || '',
      shortName: m.team2?.shortName || m.team2?.teamName || '',
      logo: m.team2?.teamIconUrl || null,
    },
    score,
    halfTimeScore,
    events,
    location: m.location?.locationStadium
      ? {
          stadium: m.location.locationStadium,
          city: m.location.locationCity || null,
        }
      : null,
    viewers: typeof m.numberOfViewers === 'number' ? m.numberOfViewers : null,
    lastUpdate: m.lastUpdateDateTime || null,
  };
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  const { matchday, season, mode, nocache } = req.query || {};

  if (mode === 'table') {
    const seasonNum = parseInt(season, 10) || getDefaultBundesligaSeason();
    const rawTable = await fetchJson(`${OPENLIGA_BASE}/getbltable/bl1/${seasonNum}`);
    if (!Array.isArray(rawTable)) {
      return res.status(502).json({ error: 'Bundesliga-Tabelle konnte nicht geladen werden' });
    }
    const table = rawTable.map((row, idx) => ({
      rank: idx + 1,
      openLigaId: row.teamInfoId ?? null,
      name: row.teamName || '',
      shortName: row.shortName || row.teamName || '',
      logo: row.teamIconUrl || null,
      matches: row.matches ?? 0,
      won: row.won ?? 0,
      draw: row.draw ?? 0,
      lost: row.lost ?? 0,
      goals: row.goals ?? 0,
      opponentGoals: row.opponentGoals ?? 0,
      goalDiff: row.goalDiff ?? ((row.goals ?? 0) - (row.opponentGoals ?? 0)),
      points: row.points ?? 0,
    }));
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json({
      source: 'openligadb',
      season: seasonNum,
      fetchedAt: new Date().toISOString(),
      table,
    });
  }

  // Leichtgewichtiger Check fuer das Live-Polling: liefert nur den letzten
  // Aenderungszeitstempel des Spieltags (OpenLigaDB-Empfehlung fuer Polling).
  if (mode === 'lastchange') {
    const dayNum = parseInt(matchday, 10);
    const seasonNum = parseInt(season, 10) || getDefaultBundesligaSeason();
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 34) {
      return res.status(400).json({ error: 'Gueltiger Spieltag (1-34) erforderlich' });
    }
    const lastChange = await fetchJson(`${OPENLIGA_BASE}/getlastchangedate/bl1/${seasonNum}/${dayNum}`);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    return res.status(200).json({
      season: seasonNum,
      matchday: dayNum,
      lastChange: typeof lastChange === 'string' ? lastChange : null,
      fetchedAt: new Date().toISOString(),
    });
  }

  const parsedDay = matchday != null && matchday !== '' ? parseInt(matchday, 10) : null;
  if (parsedDay !== null && (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 34)) {
    return res.status(400).json({ error: 'Ungueltiger Spieltag (erwartet 1-34)' });
  }

  const parsedSeason = season != null && season !== '' ? parseInt(season, 10) : null;
  const resolvedSeason =
    parsedSeason && Number.isInteger(parsedSeason) && parsedSeason >= 2005 && parsedSeason <= 2100
      ? parsedSeason
      : getDefaultBundesligaSeason();

  const matchesUrl = parsedDay
    ? `${OPENLIGA_BASE}/getmatchdata/bl1/${resolvedSeason}/${parsedDay}`
    : `${OPENLIGA_BASE}/getmatchdata/bl1`;

  const [rawMatches, currentGroup] = await Promise.all([
    fetchJson(matchesUrl),
    parsedDay ? fetchJson(`${OPENLIGA_BASE}/getcurrentgroup/bl1`) : Promise.resolve(null),
  ]);

  if (!Array.isArray(rawMatches)) {
    return res.status(502).json({ error: 'OpenLigaDB konnte nicht erreicht werden' });
  }

  const nowMs = Date.now();
  const matches = rawMatches
    .map((m) => normalizeMatch(m, nowMs))
    .sort((a, b) => {
      const ta = a.kickoffUtc ? Date.parse(a.kickoffUtc) : 0;
      const tb = b.kickoffUtc ? Date.parse(b.kickoffUtc) : 0;
      if (ta !== tb) return ta - tb;
      return (a.matchId ?? 0) - (b.matchId ?? 0);
    });

  const first = rawMatches[0] || null;
  const resolvedMatchday = parsedDay ?? first?.group?.groupOrderID ?? null;
  const currentMatchday = currentGroup?.groupOrderID ?? (parsedDay ? null : resolvedMatchday);
  const seasonValue = first?.leagueSeason ?? resolvedSeason;

  // Bei laufenden, unmittelbar bevorstehenden oder kuerzlich angepfiffenen Partien
  // zusaetzlich Kickbase Live-Spielstaende (/competitions/1/matchdays, 25s gecacht)
  // drueberlegen, falls OpenLigaDB waehrend des Spiels nachhaengt.
  const shouldCrossCheckKickbase =
    resolvedMatchday != null &&
    matches.some((m) => {
      if (m.isLive || m.isImminent) return true;
      const koMs = m.kickoffUtc ? Date.parse(m.kickoffUtc) : NaN;
      return Number.isFinite(koMs) && nowMs >= koMs - 15 * 60 * 1000 && nowMs <= koMs + 210 * 60 * 1000;
    });

  if (shouldCrossCheckKickbase) {
    const kbOverlay = await fetchKickbaseLiveMatchdayOverlay(resolvedMatchday);
    if (kbOverlay && kbOverlay.size > 0) {
      for (const m of matches) {
        const hk = getClubCanonicalKey(m.home.shortName || m.home.name) || getClubCanonicalKey(m.home.name);
        const ak = getClubCanonicalKey(m.away.shortName || m.away.name) || getClubCanonicalKey(m.away.name);
        const km = (hk && ak && kbOverlay.get(`${hk}|${ak}`)) || null;
        if (!km) continue;

        const kbLive = km.il === true || km.st === 1;
        const kbFinished = km.st === 2;
        const hasKbGoals = typeof km.t1g === 'number' && typeof km.t2g === 'number';

        if (kbLive) {
          m.isLive = true;
          m.isFinished = false;
          m.status = 'live';
          if (hasKbGoals) {
            m.score = { home: km.t1g, away: km.t2g };
          } else if (!m.score) {
            m.score = { home: 0, away: 0 };
          }
          if (typeof km.mt === 'number' && km.mt > 0) {
            m.liveClock = formatEventMinute(km.mt, false);
          }
        } else if (kbFinished && hasKbGoals) {
          m.isLive = false;
          m.isFinished = true;
          m.status = 'finished';
          m.liveClock = null;
          m.score = { home: km.t1g, away: km.t2g };
        }
      }
    }
  }

  const hasLiveMatch = matches.some((m) => m.isLive);
  const hasImminentMatch = matches.some((m) => m.isImminent);

  let latestUpdate = null;
  for (const m of matches) {
    if (m.lastUpdate && (!latestUpdate || m.lastUpdate > latestUpdate)) {
      latestUpdate = m.lastUpdate;
    }
  }

  if (nocache === '1' || hasLiveMatch || hasImminentMatch) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  } else {
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  }

  return res.status(200).json({
    source: 'openligadb',
    leagueShortcut: 'bl1',
    leagueName: first?.leagueName || `1. Fußball-Bundesliga ${seasonValue}/${seasonValue + 1}`,
    season: seasonValue,
    matchday: resolvedMatchday,
    matchdayName: first?.group?.groupName || (resolvedMatchday ? `${resolvedMatchday}. Spieltag` : null),
    currentMatchday,
    hasLiveMatch,
    hasImminentMatch,
    lastChange: latestUpdate,
    fetchedAt: new Date().toISOString(),
    matches,
  });
}
