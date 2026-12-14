const fs = require('fs');
const path = require('path');

/**
 * Generiert die personalisierte Weekly-Summary-Ausgabe (Artikel-Format) und
 * pflegt das Ausgaben-Archiv in:
 *   frontend/public/weekly-summary.json
 *
 * Datenquellen:
 *   - Lokale Kickbase-/Advisor-Daten:
 *       data.json, history/spieltag-{N}.json, history/startelf-md{N}.json,
 *       history/transfers.json, history/all_players.json, advisor-data.json,
 *       bundesliga-spielplan.json
 *   - Live-Bundesliga-Tabelle & 5-Spiele-Form (OpenLigaDB):
 *       https://api.openligadb.de/getbltable/bl1/{season}
 *       https://api.openligadb.de/getmatchdata/bl1/{season}
 *
 * Optionaler KI-Feinschliff:
 *   Ist GEMINI_API_KEY gesetzt, erzeugt ein einziger kompakter Gemini-Aufruf
 *   personalisierte 1-2-Satz-Takes je Manager sowie eine kurze Form-Einordnung
 *   strikt auf Basis der berechneten Fakten. Ohne Key oder bei API-Fehler
 *   greift nahtlos der deterministische Text-Generator.
 */

const PUBLIC_DIR = path.join(__dirname, '../../frontend/public');
const HISTORY_DIR = path.join(PUBLIC_DIR, 'history');
const OUTPUT_PATH = path.join(PUBLIC_DIR, 'weekly-summary.json');
const TECHNICAL_ACCOUNTS_PATH = path.join(__dirname, '../technical-accounts.json');

const TRANSFER_WINDOW_DAYS = 7;
const LOOKAHEAD_MATCHDAYS = 3;
const MAX_STORED_EDITIONS = 16;
const FINAL_MATCHDAY = 14; // Hinrunden-Finale vor der Winterpause
const MONTE_CARLO_RUNS = 5000;
const OPENLIGA_BASE = 'https://api.openligadb.de';

// Point-in-Time xP v2 Konstanten (identisch zu backend/scripts/calculate-ratings.js)
const PROB_WEIGHT_BY_CODE = {
  1: 1.0,  // Sicher
  2: 0.85, // Erwartet
  3: 0.5,  // Unsicher
  4: 0.15, // Unwahrscheinlich
  5: 0.0,  // Ausgeschlossen
};
const PRIOR_START_PROB = 0.55;
const PRIOR_START_PTS = 82;
const PRIOR_JOKER_PTS = 26;
const XP_SHRINKAGE_WEIGHT = 4.0;
const XP_RECENCY_DECAY = 0.95;

const POS_CODE_TO_LABEL = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };
const STATUS_LABELS = {
  0: 'Fit',
  1: 'Verletzt',
  2: 'Angeschlagen',
  4: 'Aufbautraining',
  8: 'Rote Karte',
  16: 'Gelb-Rote Karte',
  32: 'Gelbsperre',
};

const SELL_REASON_LABELS = {
  injured_or_suspended: 'Verletzt / gesperrt',
  confirmed_injured_external: 'Verletzt gemeldet',
  low_starting_probability: 'Kaum Startelf-Chance',
  falling_value: 'Fallender Marktwert',
  benched_last_matchday: 'Zuletzt ohne Einsatz',
};

// Vereinheitlichung aller Teamnamen (Spielplan + OpenLigaDB -> Kickbase-Name)
const TEAM_ALIAS_TO_KICKBASE = {
  'bayern münchen': 'Bayern',
  'fc bayern münchen': 'Bayern',
  bayern: 'Bayern',
  'borussia dortmund': 'Dortmund',
  dortmund: 'Dortmund',
  'bayer 04 leverkusen': 'Leverkusen',
  'bayer leverkusen': 'Leverkusen',
  leverkusen: 'Leverkusen',
  'rb leipzig': 'Leipzig',
  leipzig: 'Leipzig',
  'vfb stuttgart': 'Stuttgart',
  stuttgart: 'Stuttgart',
  'eintracht frankfurt': 'Frankfurt',
  frankfurt: 'Frankfurt',
  'sc freiburg': 'Freiburg',
  freiburg: 'Freiburg',
  'sv werder bremen': 'Bremen',
  'werder bremen': 'Bremen',
  bremen: 'Bremen',
  'tsg hoffenheim': 'Hoffenheim',
  'tsg 1899 hoffenheim': 'Hoffenheim',
  hoffenheim: 'Hoffenheim',
  'fc augsburg': 'Augsburg',
  augsburg: 'Augsburg',
  '1. fsv mainz 05': 'Mainz',
  'fsv mainz 05': 'Mainz',
  mainz: 'Mainz',
  '1. fc union berlin': 'Union Berlin',
  'union berlin': 'Union Berlin',
  'borussia mönchengladbach': "M'gladbach",
  gladbach: "M'gladbach",
  "m'gladbach": "M'gladbach",
  '1. fc köln': 'Köln',
  köln: 'Köln',
  'hamburger sv': 'Hamburg',
  hsv: 'Hamburg',
  hamburg: 'Hamburg',
  'fc schalke 04': 'Schalke',
  'schalke 04': 'Schalke',
  s04: 'Schalke',
  schalke: 'Schalke',
  'sc paderborn 07': 'Paderborn',
  paderborn: 'Paderborn',
  'sv 07 elversberg': 'Elversberg',
  'sv elversberg': 'Elversberg',
  elversberg: 'Elversberg',
};

const KICKBASE_TO_SHORT_TEAM = {
  Bayern: 'FCB',
  Leverkusen: 'B04',
  Dortmund: 'BVB',
  Leipzig: 'RBL',
  Stuttgart: 'VFB',
  Frankfurt: 'SGE',
  Freiburg: 'SCF',
  Hoffenheim: 'TSG',
  Bremen: 'SVW',
  Augsburg: 'FCA',
  Mainz: 'M05',
  'Union Berlin': 'FCU',
  "M'gladbach": 'BMG',
  Köln: 'KOE',
  Hamburg: 'HSV',
  Schalke: 'S04',
  Paderborn: 'SCP',
  Elversberg: 'ELV',
};

function readJsonSafe(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`Konnte ${path.basename(filePath)} nicht lesen:`, err.message);
    return fallback;
  }
}

function parseGermanInt(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val) : 0;
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/\./g, '').replace(/[^0-9-]/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
}

function normalizeLeagueKey(name) {
  const s = String(name || '').toUpperCase().replace(/\s+/g, '');
  if (s.includes('LIGA1') || s.includes('1.LIGA') || s === 'L1') return 'LIGA1';
  if (s.includes('LIGA2') || s.includes('2.LIGA') || s === 'L2') return 'LIGA2';
  if (s.includes('LIGA3') || s.includes('3.LIGA') || s === 'L3') return 'LIGA3';
  return s || 'UNKNOWN';
}

function leagueDisplayName(key) {
  if (key === 'LIGA1') return 'Liga 1';
  if (key === 'LIGA2') return 'Liga 2';
  if (key === 'LIGA3') return 'Liga 3';
  return key;
}

function normalizeTeamName(name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase();
  return TEAM_ALIAS_TO_KICKBASE[key] || String(name).trim();
}

function formatEuroSigned(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '–';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} Mrd €`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2).replace('.', ',')} Mio €`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k €`;
  return `${sign}${Math.round(abs)} €`;
}

function formatPoints(val) {
  return Number(val || 0).toLocaleString('de-DE');
}

function getIsoWeekNumber(dateObj) {
  const d = new Date(Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

/**
 * Rechnet eine lokale deutsche Uhrzeit (Europe/Berlin, inkl. MESZ/MEZ)
 * exakt in ein UTC-Date-Objekt um (ohne externe Pakete).
 */
function berlinWallTimeToUtcDate(year, month, day, hour, minute) {
  const approxUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const toBerlinAsUtcMs = (ms) => {
    const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
    return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  };
  let offsetMs = toBerlinAsUtcMs(approxUtc) - approxUtc;
  let utcMs = approxUtc - offsetMs;
  offsetMs = toBerlinAsUtcMs(utcMs) - utcMs;
  utcMs = approxUtc - offsetMs;
  return new Date(utcMs);
}

function getBerlinDateParts(dateObj) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  });
  const parts = Object.fromEntries(fmt.formatToParts(dateObj).map((p) => [p.type, p.value]));
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    dow: dowMap[parts.weekday] ?? 5,
  };
}

/**
 * Ermittelt das Transfer-Zeitfenster exakt von Freitag 20:30 bis Freitag 20:30
 * (Europe/Berlin) bezogen auf den Anstoß des betrachteten Spieltags:
 *   - windowEnd   = Spieltags-Freitag 20:30 Berlin (Deadline fuer den Spieltag)
 *   - windowStart = Vorwochen-Freitag 20:30 Berlin (7 Tage davor)
 */
function resolveFridayTransferWindow(allPlayersRaw, spielplan, matchday, fallbackRefDate) {
  // 1. Echten Anstoß des Spieltags aus all_players.json suchen (wie reconstructStartingEleven.js)
  let minKoMs = Infinity;
  for (const p of allPlayersRaw || []) {
    const it = p?.performance?.it;
    if (!Array.isArray(it) || it.length === 0) continue;
    const ph = it[it.length - 1]?.ph;
    if (!Array.isArray(ph)) continue;
    const entry = ph.find((e) => e.day === matchday);
    if (entry?.md) {
      const ts = Date.parse(entry.md);
      if (Number.isFinite(ts) && ts < minKoMs) minKoMs = ts;
    }
  }

  let refDate = null;
  if (minKoMs !== Infinity) {
    refDate = new Date(minKoMs);
  } else {
    const mdPlan = (spielplan?.matchdays || []).find((m) => m.number === matchday);
    if (mdPlan?.startDate) {
      refDate = new Date(`${mdPlan.startDate}T12:00:00Z`);
    } else {
      refDate = fallbackRefDate;
    }
  }

  const berlin = getBerlinDateParts(refDate);
  // Tage zurueck bis zum Freitag dieses Spieltags-Wochenendes (Fr=0, Sa=1, So=2, Mo=3, ...)
  const daysBackToFriday = (berlin.dow + 2) % 7;
  const endFriUtcCal = new Date(Date.UTC(berlin.year, berlin.month - 1, berlin.day - daysBackToFriday));
  const startFriUtcCal = new Date(Date.UTC(
    endFriUtcCal.getUTCFullYear(),
    endFriUtcCal.getUTCMonth(),
    endFriUtcCal.getUTCDate() - TRANSFER_WINDOW_DAYS,
  ));

  const windowEnd = berlinWallTimeToUtcDate(
    endFriUtcCal.getUTCFullYear(),
    endFriUtcCal.getUTCMonth() + 1,
    endFriUtcCal.getUTCDate(),
    20,
    30,
  );
  const windowStart = berlinWallTimeToUtcDate(
    startFriUtcCal.getUTCFullYear(),
    startFriUtcCal.getUTCMonth() + 1,
    startFriUtcCal.getUTCDate(),
    20,
    30,
  );

  const fmtShort = (d) =>
    `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.`;
  const label = `Fr ${fmtShort(startFriUtcCal)} 20:30 – Fr ${fmtShort(endFriUtcCal)} 20:30`;

  return {
    start: windowStart,
    end: windowEnd,
    startIso: windowStart.toISOString(),
    endIso: windowEnd.toISOString(),
    label,
  };
}

function getBundesligaSeasonYear(spielplan, refDate) {
  const m = String(spielplan?.season || '').match(/^(\d{4})/);
  if (m) return Number(m[1]);
  return refDate.getUTCMonth() >= 6 ? refDate.getUTCFullYear() : refDate.getUTCFullYear() - 1;
}

function loadTechnicalAccounts() {
  const raw = readJsonSafe(TECHNICAL_ACCOUNTS_PATH, null);
  const names = new Set();
  if (Array.isArray(raw)) {
    raw.forEach((x) => {
      if (typeof x === 'string') names.add(x.toLowerCase());
      else if (x?.name) names.add(String(x.name).toLowerCase());
    });
  } else if (raw && typeof raw === 'object') {
    (raw.names || raw.excludedNames || []).forEach((n) => names.add(String(n).toLowerCase()));
  }
  return { names };
}

function createSeededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function loadHistoricalSpieltage(maxMatchday) {
  const map = new Map();
  for (let d = 1; d <= maxMatchday; d += 1) {
    const snap = readJsonSafe(path.join(HISTORY_DIR, `spieltag-${d}.json`), null);
    if (snap && Array.isArray(snap.leagues)) {
      map.set(d, snap);
    }
  }
  return map;
}

/**
 * Berechnet fuer alle Manager einer Liga die Tabellensituation nach `matchday`,
 * die Abstands-Veraenderung zur Spitze und zu den direkten Konkurrenten sowie
 * eine deterministische Monte-Carlo-Prognose (5.000 Durchlaeufe) bis zum
 * Finaltag (14. Spieltag / Winterpause).
 */
function buildStandingsAndForecastForLeague(leagueUsers, leagueKey, matchday, historicalSpieltage, managerRatings) {
  const n = leagueUsers.length;
  const remainingMatchdays = Math.max(0, FINAL_MATCHDAY - matchday);
  if (n === 0) return {};

  // Historische Einzelspieltags-Punkte & Vorwochen-Gesamtpunkte je Manager sammeln
  const prevSnap = historicalSpieltage.get(matchday - 1) || null;
  const prevTotalsById = new Map();
  if (prevSnap) {
    for (const lg of prevSnap.leagues || []) {
      for (const u of lg.users || []) {
        prevTotalsById.set(String(u.id), parseGermanInt(u.points));
      }
    }
  }

  const mdScoresById = new Map();
  for (let d = 1; d <= matchday; d += 1) {
    const snap = historicalSpieltage.get(d);
    if (!snap) continue;
    for (const lg of snap.leagues || []) {
      for (const u of lg.users || []) {
        const uid = String(u.id);
        if (!mdScoresById.has(uid)) mdScoresById.set(uid, []);
        mdScoresById.get(uid).push(parseGermanInt(u.pointsMatchday));
      }
    }
  }

  // Liga-Durchschnittsstreuung als Shrinkage-Anker fuer stabile Simulationen
  const allValidScores = [];
  for (const u of leagueUsers) {
    const rawScores = mdScoresById.get(u.id) || [u.matchdayPoints];
    const nonZero = rawScores.filter((v) => v !== 0);
    const valid = nonZero.length >= Math.ceil(rawScores.length * 0.5) ? nonZero : rawScores;
    allValidScores.push(...valid);
  }
  const leagueScoreMean = allValidScores.length > 0
    ? allValidScores.reduce((s, v) => s + v, 0) / allValidScores.length
    : 950;
  const leagueScoreVar = allValidScores.length > 1
    ? allValidScores.reduce((s, v) => s + (v - leagueScoreMean) ** 2, 0) / (allValidScores.length - 1)
    : 220 ** 2;
  const leagueSigma = Math.max(170, Math.min(280, Math.sqrt(leagueScoreVar)));

  const profiles = leagueUsers.map((u) => {
    const totalPoints = u.totalPoints;
    const prevTotalPoints = prevTotalsById.has(u.id)
      ? prevTotalsById.get(u.id)
      : (totalPoints - u.matchdayPoints);

    const rawScores = mdScoresById.get(u.id) || [u.matchdayPoints];
    const nonZero = rawScores.filter((v) => v !== 0);
    const scores = nonZero.length >= Math.ceil(rawScores.length * 0.5) && nonZero.length > 0
      ? nonZero
      : rawScores;

    const actualAvg = scores.length > 0
      ? scores.reduce((s, v) => s + v, 0) / scores.length
      : leagueScoreMean;
    const recentSlice = scores.slice(-4);
    const recentAvg = recentSlice.length > 0
      ? recentSlice.reduce((s, v) => s + v, 0) / recentSlice.length
      : actualAvg;

    // Punktgenaue Kaderstaerke (xP) aus manager-ratings.json (nur Spieltage <= matchday)
    const breakdown = managerRatings?.[u.id]?.calculation?.kad?.matchdayBreakdown;
    let xpAvg = null;
    if (Array.isArray(breakdown)) {
      const relevant = breakdown.filter((b) => typeof b.day === 'number' && b.day <= matchday && !b.isNegativeBudgetDay && typeof b.expectedPoints === 'number' && b.expectedPoints > 0);
      if (relevant.length > 0) {
        const recentXp = relevant.slice(-5);
        xpAvg = recentXp.reduce((s, b) => s + b.expectedPoints, 0) / recentXp.length;
      }
    }
    if (xpAvg == null && typeof managerRatings?.[u.id]?.calculation?.kad?.expectedLineupPoints === 'number') {
      xpAvg = managerRatings[u.id].calculation.kad.expectedLineupPoints;
    }

    const projectedPerMd = xpAvg != null && xpAvg > 0
      ? (0.45 * xpAvg + 0.35 * recentAvg + 0.20 * actualAvg)
      : (0.55 * recentAvg + 0.45 * actualAvg);

    let empVar = leagueSigma ** 2;
    if (scores.length >= 2) {
      const m = actualAvg;
      empVar = scores.reduce((s, v) => s + (v - m) ** 2, 0) / (scores.length - 1);
    }
    const shrunkVar = (scores.length * empVar + 3 * (leagueSigma ** 2)) / (scores.length + 3);
    const sigma = Math.max(150, Math.min(310, Math.sqrt(shrunkVar)));

    return {
      ...u,
      totalPoints,
      prevTotalPoints,
      actualAvg: Math.round(actualAvg),
      recentAvg: Math.round(recentAvg),
      projectedPerMd: Math.round(projectedPerMd),
      sigma,
      expectedFinalPoints: Math.round(totalPoints + remainingMatchdays * projectedPerMd),
    };
  });

  const currentSorted = [...profiles].sort((a, b) => b.totalPoints - a.totalPoints || b.matchdayPoints - a.matchdayPoints);
  const prevSorted = [...profiles].sort((a, b) => b.prevTotalPoints - a.prevTotalPoints);

  const curRankById = new Map(currentSorted.map((p, idx) => [p.id, idx + 1]));
  const prevRankById = new Map(prevSorted.map((p, idx) => [p.id, idx + 1]));

  // Monte-Carlo-Simulation fuer verbleibende Spieltage bis Finaltag (ST 14)
  const rankCountsById = new Map(profiles.map((p) => [p.id, new Array(n).fill(0)]));
  if (remainingMatchdays === 0) {
    currentSorted.forEach((p, idx) => {
      rankCountsById.get(p.id)[idx] = MONTE_CARLO_RUNS;
    });
  } else {
    const seed = (matchday * 1009) + (leagueKey.charCodeAt(leagueKey.length - 1) * 97) + 17;
    const rng = createSeededRng(seed);
    const simTotals = new Array(n);

    for (let run = 0; run < MONTE_CARLO_RUNS; run += 1) {
      for (let i = 0; i < n; i += 1) {
        const p = currentSorted[i];
        let sum = p.totalPoints;
        for (let step = 0; step < remainingMatchdays; step += 1) {
          sum += Math.max(0, p.projectedPerMd + sampleStandardNormal(rng) * p.sigma);
        }
        simTotals[i] = { id: p.id, total: sum };
      }
      simTotals.sort((a, b) => b.total - a.total);
      for (let r = 0; r < n; r += 1) {
        rankCountsById.get(simTotals[r].id)[r] += 1;
      }
    }
  }

  const toPct = (count) => {
    if (count <= 0) return 0;
    if (count >= MONTE_CARLO_RUNS) return 100;
    return Math.max(1, Math.min(99, Math.round((count / MONTE_CARLO_RUNS) * 100)));
  };

  const leader = currentSorted[0];
  const second = currentSorted[1] || null;
  const prevLeader = prevSorted[0];
  const prevSecond = prevSorted[1] || null;

  // Eindeutige Prognose-Rangliste (1..n) nach durchschnittlichem Simulations-Rang
  // bestimmen, damit jeder Endplatz genau einmal vergeben wird (z.B. nicht zweimal Platz 2
  // ohne Platz 1 bei einem engen Dreikampf an der Spitze).
  const avgFinalRankById = new Map();
  for (const p of currentSorted) {
    const counts = rankCountsById.get(p.id);
    let weightedSum = 0;
    for (let r = 0; r < n; r += 1) {
      weightedSum += (r + 1) * (counts[r] || 0);
    }
    avgFinalRankById.set(p.id, weightedSum / MONTE_CARLO_RUNS);
  }
  const projectedOrder = [...currentSorted].sort((a, b) => {
    const diff = (avgFinalRankById.get(a.id) || n) - (avgFinalRankById.get(b.id) || n);
    if (Math.abs(diff) > 1e-6) return diff;
    return b.expectedFinalPoints - a.expectedFinalPoints;
  });
  const projectedRankById = new Map(projectedOrder.map((p, i) => [p.id, i + 1]));

  const result = {};

  for (let idx = 0; idx < n; idx += 1) {
    const p = currentSorted[idx];
    const rank = idx + 1;
    const prevRank = prevRankById.get(p.id) || rank;
    const rankDelta = prevRank - rank; // > 0 = Plätze gutgemacht

    // Abstand zur Spitze (bzw. Vorsprung auf Platz 2, wenn man selbst Erster ist)
    const isLeader = rank === 1;
    let gapToLeader = 0;
    let gapToLeaderDelta = 0;
    let leaderName = leader.name;
    let leadOverSecond = null;
    let leadOverSecondDelta = null;
    let secondName = second?.name || null;

    if (isLeader && second) {
      leadOverSecond = p.totalPoints - second.totalPoints;
      const prevReference = prevLeader.id === p.id && prevSecond ? prevSecond.prevTotalPoints : prevLeader.prevTotalPoints;
      const prevLead = p.prevTotalPoints - prevReference;
      leadOverSecondDelta = leadOverSecond - prevLead;
    } else if (!isLeader) {
      gapToLeader = leader.totalPoints - p.totalPoints;
      const prevGap = prevLeader.prevTotalPoints - p.prevTotalPoints;
      gapToLeaderDelta = prevGap - gapToLeader; // > 0 = aufgeholt
    }

    // Direkte Konkurrenten (Tabellennachbar darueber & darunter)
    const aboveRaw = idx > 0 ? currentSorted[idx - 1] : null;
    const belowRaw = idx < n - 1 ? currentSorted[idx + 1] : null;

    const above = aboveRaw
      ? {
          id: aboveRaw.id,
          name: aboveRaw.name,
          rank: idx,
          gap: aboveRaw.totalPoints - p.totalPoints,
          gapDelta: (aboveRaw.prevTotalPoints - p.prevTotalPoints) - (aboveRaw.totalPoints - p.totalPoints),
        }
      : null;

    const below = belowRaw
      ? {
          id: belowRaw.id,
          name: belowRaw.name,
          rank: idx + 2,
          gap: p.totalPoints - belowRaw.totalPoints,
          gapDelta: (p.totalPoints - belowRaw.totalPoints) - (p.prevTotalPoints - belowRaw.prevTotalPoints),
        }
      : null;

    // Simulations-Auswertung
    const counts = rankCountsById.get(p.id);
    let weightedRankSum = 0;
    let cumulative = 0;
    let p10Rank = 1;
    let p90Rank = n;
    let foundP10 = false;
    let foundP90 = false;

    for (let r = 0; r < n; r += 1) {
      weightedRankSum += (r + 1) * counts[r];
      cumulative += counts[r];
      if (!foundP10 && cumulative >= MONTE_CARLO_RUNS * 0.1) {
        p10Rank = r + 1;
        foundP10 = true;
      }
      if (!foundP90 && cumulative >= MONTE_CARLO_RUNS * 0.9) {
        p90Rank = r + 1;
        foundP90 = true;
      }
    }

    const avgFinalRank = weightedRankSum / MONTE_CARLO_RUNS;
    const projectedRank = projectedRankById.get(p.id) || Math.max(1, Math.min(n, Math.round(avgFinalRank)));

    const titlePct = toPct(counts[0] || 0);
    const top2Pct = toPct((counts[0] || 0) + (counts[1] || 0));
    const rank3Pct = toPct(counts[2] || 0);
    const top3Pct = toPct((counts[0] || 0) + (counts[1] || 0) + (counts[2] || 0));

    // Einheitliche Zonen ueber alle Ligen (in Liga 2 wegen 1 Aussteiger ebenfalls
    // Platz 4-6 = Mittelfeld, Platz 7 = Abstiegs-Relegation, Platz 8 = Direktabstieg):
    const midfieldEnd = Math.min(6, n);
    let midfieldCount = 0;
    for (let r = 3; r < midfieldEnd; r += 1) {
      midfieldCount += counts[r] || 0;
    }
    const midfieldPct = n >= 4 ? toPct(midfieldCount) : 0;
    const midfieldLabel = midfieldEnd > 4 ? `Mittelfeld (Platz 4–${midfieldEnd})` : 'Mittelfeld (Platz 4)';

    const relPlayoffIdx = 6; // Platz 7
    const relPlayoffPct = n >= 7 ? toPct(counts[relPlayoffIdx] || 0) : 0;
    let relDirectCount = 0;
    for (let r = 7; r < n; r += 1) {
      relDirectCount += counts[r] || 0;
    }
    const relDirectPct = n >= 8 ? toPct(relDirectCount) : 0;
    const dangerPct = n >= 7 ? toPct((counts[relPlayoffIdx] || 0) + relDirectCount) : 0;
    const directRelRange = n > 8 ? `Platz 8–${n}` : 'Platz 8';

    let chances;
    if (leagueKey === 'LIGA1') {
      chances = [
        { key: 'title', label: 'Meisterschaft (Platz 1)', pct: titlePct, tone: 'emerald' },
        { key: 'podium', label: 'Podest (Top 3)', pct: top3Pct, tone: 'cyan' },
        { key: 'midfield', label: midfieldLabel, pct: midfieldPct, tone: 'slate' },
        { key: 'relegationPlayoff', label: 'Relegation (Platz 7)', pct: relPlayoffPct, tone: 'amber' },
        { key: 'relegationDirect', label: `Abstieg (${directRelRange})`, pct: relDirectPct, tone: 'red' },
      ];
    } else if (leagueKey === 'LIGA2') {
      chances = [
        { key: 'promotionDirect', label: 'Direktaufstieg (Top 2)', pct: top2Pct, tone: 'emerald' },
        { key: 'promotionPlayoff', label: 'Aufstiegs-Relegation (Platz 3)', pct: rank3Pct, tone: 'cyan' },
        { key: 'midfield', label: midfieldLabel, pct: midfieldPct, tone: 'slate' },
        { key: 'relegationPlayoff', label: 'Abstiegs-Relegation (Platz 7)', pct: relPlayoffPct, tone: 'amber' },
        { key: 'relegationDirect', label: `Direktabstieg (${directRelRange})`, pct: relDirectPct, tone: 'red' },
      ];
    } else {
      chances = [
        { key: 'title', label: 'Meisterschaft (Platz 1)', pct: titlePct, tone: 'emerald' },
        { key: 'promotionDirect', label: 'Direktaufstieg (Top 2)', pct: top2Pct, tone: 'cyan' },
        { key: 'promotionPlayoff', label: 'Aufstiegs-Relegation (Platz 3)', pct: rank3Pct, tone: 'amber' },
        { key: 'midfield', label: midfieldLabel, pct: midfieldPct, tone: 'slate' },
      ];
    }

    // Persoenlicher 2-Satz-Einordnungstext fuer Tabellensituation & Finale (ST 14)
    const parts = [];
    if (rankDelta > 0) {
      parts.push(`Du kletterst um ${rankDelta} ${rankDelta === 1 ? 'Platz' : 'Plätze'} auf Rang ${rank} (${formatPoints(p.totalPoints)} Pkt)`);
    } else if (rankDelta < 0) {
      const drop = Math.abs(rankDelta);
      parts.push(`Du rutschst um ${drop} ${drop === 1 ? 'Platz' : 'Plätze'} auf Rang ${rank} (${formatPoints(p.totalPoints)} Pkt)`);
    } else {
      parts.push(`Du behauptest Platz ${rank} (${formatPoints(p.totalPoints)} Pkt)`);
    }

    if (isLeader && second) {
      const leadMove =
        leadOverSecondDelta > 0
          ? `+${formatPoints(leadOverSecondDelta)} Pkt ${rankDelta > 0 ? 'gutgemacht' : 'ausgebaut'}`
          : leadOverSecondDelta < 0
            ? `${formatPoints(Math.abs(leadOverSecondDelta))} Pkt eingebüßt`
            : 'unverändert';
      parts[0] += ` und führst mit ${formatPoints(leadOverSecond)} Punkten vor ${second.name} (${leadMove}).`;
    } else {
      const leaderMove =
        gapToLeaderDelta > 0
          ? `${formatPoints(gapToLeaderDelta)} Pkt aufgeholt`
          : gapToLeaderDelta < 0
            ? `${formatPoints(Math.abs(gapToLeaderDelta))} Pkt verloren`
            : 'unverändert';
      let rivalText = '';
      if (above && above.id !== leader.id) {
        const abMove =
          above.gapDelta > 0
            ? ` (${formatPoints(above.gapDelta)} Pkt aufgeholt)`
            : above.gapDelta < 0
              ? ` (${formatPoints(Math.abs(above.gapDelta))} Pkt verloren)`
              : '';
        rivalText = ` Auf ${above.name} (Platz ${above.rank}) fehlen noch ${formatPoints(above.gap)} Punkte${abMove}.`;
      }
      parts[0] += ` – der Rückstand auf Spitzenreiter ${leader.name} beträgt ${formatPoints(gapToLeader)} Punkte (${leaderMove}).${rivalText}`;
    }

    if (remainingMatchdays > 0) {
      const finishLabel = `In den letzten ${remainingMatchdays} ${remainingMatchdays === 1 ? 'Spieltag' : 'Spieltagen'} bis zum Winterpausen-Finale (ST ${FINAL_MATCHDAY})`;
      if (leagueKey === 'LIGA1') {
        if (titlePct >= 25) {
          parts.push(`${finishLabel} peilst du hochgerechnet Platz ${projectedRank} an (${titlePct} % Meisterchance, ${top3Pct} % Podest).`);
        } else if (dangerPct >= 25) {
          parts.push(`${finishLabel} landest du laut Prognose auf Platz ${projectedRank} – Abstiegs-/Relegationsrisiko liegt aktuell bei ${dangerPct} %.`);
        } else {
          parts.push(`${finishLabel} projiziert das Modell Platz ${projectedRank} (${top3Pct} % Podestchance, ${dangerPct} % Abstiegs-/Relegationsrisiko).`);
        }
      } else if (leagueKey === 'LIGA2') {
        if (top2Pct >= 25 || rank3Pct >= 20) {
          parts.push(`${finishLabel} liegt deine Prognose bei Platz ${projectedRank} (${top2Pct} % Direktaufstieg, ${top3Pct} % mindestens Relegation).`);
        } else if (dangerPct >= 25) {
          parts.push(`${finishLabel} siehst du laut Prognose Platz ${projectedRank} – das Risiko für Relegation oder Abstieg liegt bei ${dangerPct} %.`);
        } else {
          parts.push(`${finishLabel} projiziert das Modell Platz ${projectedRank} (${top3Pct} % Aufstiegs-/Relegationschance, ${dangerPct} % Abstiegsrisiko).`);
        }
      } else {
        parts.push(`${finishLabel} steuerst du laut Prognose auf Platz ${projectedRank} zu (${top2Pct} % Direktaufstieg, ${top3Pct} % mindestens Relegation).`);
      }
    } else {
      parts.push(`Der ${FINAL_MATCHDAY}. Spieltag war das Hinrunden-Finale – deine Endplatzierung steht mit Platz ${rank} fest.`);
    }

    result[p.id] = {
      rank,
      prevRank,
      rankDelta,
      totalPoints: p.totalPoints,
      remainingMatchdays,
      finalMatchday: FINAL_MATCHDAY,
      isLeader,
      leaderName,
      gapToLeader,
      gapToLeaderDelta,
      secondName,
      leadOverSecond,
      leadOverSecondDelta,
      above,
      below,
      projectedPerMd: p.projectedPerMd,
      expectedFinalPoints: p.expectedFinalPoints,
      projectedRank,
      rankRange: [p10Rank, p90Rank],
      chances,
      note: parts.join(' '),
    };
  }

  return result;
}

function buildCatalogMap(allPlayersRaw) {
  const map = new Map();
  const teamLogos = {};
  if (!Array.isArray(allPlayersRaw)) return { map, teamLogos };
  for (const p of allPlayersRaw) {
    if (p?.i != null) map.set(String(p.i), p);
    if (p?.tn && p?.tim && !teamLogos[p.tn]) {
      teamLogos[p.tn] = `https://kickbase.b-cdn.net/${p.tim}`;
    }
  }
  return { map, teamLogos };
}

function parsePlayedMinutes(mp) {
  return parseInt(String(mp || '0'), 10) || 0;
}

function lookupMvOnOrBefore(entries, isoDate) {
  if (!Array.isArray(entries) || entries.length === 0 || !isoDate) return null;
  let lo = 0;
  let hi = entries.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const d = Array.isArray(entries[mid]) ? entries[mid][0] : entries[mid]?.date;
    if (d && d <= isoDate) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best < 0) return null;
  const hit = entries[best];
  const val = Array.isArray(hit) ? hit[1] : hit?.mv;
  return typeof val === 'number' && val > 0 ? val : null;
}

function getPreMatchdayMarketValue(mvHistory, playerId, kickoffDate) {
  if (!mvHistory || !kickoffDate) return null;
  const ms = kickoffDate instanceof Date ? kickoffDate.getTime() : Date.parse(kickoffDate);
  if (!Number.isFinite(ms)) return null;
  const dayBeforeIso = new Date(ms - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const entries = mvHistory[String(playerId)];
  return lookupMvOnOrBefore(entries, dayBeforeIso);
}

/**
 * Erstellt fuer genau einen Spieltag `day` den Point-in-Time-xP-Evaluator
 * (identisch zu calculate-ratings.js: nutzt strikt nur Spiele < day + Vorsaison,
 * Pre-Matchday-Marktwert und ggf. kickoff-squads/md{day}.json).
 */
function buildPreMatchdayXpEvaluator(allPlayersRaw, catalogMap, mvHistory, preKickoffMap, day, kickoffDate) {
  const parsedPlayers = (allPlayersRaw || []).map((p) => {
    const pid = String(p?.i ?? p?.id ?? '');
    const seasons = Array.isArray(p?.performance?.it) ? p.performance.it : [];
    const curSeason = seasons.length > 0 ? seasons[seasons.length - 1] : null;
    const prevSeason = seasons.length >= 2 ? seasons[seasons.length - 2] : null;
    const prevEntries = (Array.isArray(prevSeason?.ph) ? prevSeason.ph : [])
      .filter((e) => e.st === 5 || (e.st === 3 && parsePlayedMinutes(e.mp) > 0) || e.st === 4);
    const curPh = Array.isArray(curSeason?.ph) ? curSeason.ph : [];
    return { pid, prevEntries, curPh };
  });

  // 1. Liga-Kontext aus allen Spielen vor `day` + Vorsaison
  const teamFor = new Map();
  const teamOpp = new Map();
  const prevTeamFor = new Map();
  const prevTeamOpp = new Map();
  const mdKickoffs = new Map();
  let curHomeSum = 0; let curHomeN = 0; let curAwaySum = 0; let curAwayN = 0;
  let prevHomeSum = 0; let prevHomeN = 0; let prevAwaySum = 0; let prevAwayN = 0;
  let curAllSum = 0; let curAllN = 0; let prevAllSum = 0; let prevAllN = 0;
  const mvSamples = [];

  for (const { curPh } of parsedPlayers) {
    for (const e of curPh) {
      if (typeof e.day === 'number' && e.md) {
        const ts = Date.parse(e.md);
        if (Number.isFinite(ts)) {
          const prev = mdKickoffs.get(e.day);
          if (prev == null || ts < prev) mdKickoffs.set(e.day, ts);
        }
      }
    }
  }

  for (const { pid, prevEntries, curPh } of parsedPlayers) {
    for (const e of prevEntries) {
      if (e.st !== 5 || typeof e.p !== 'number') continue;
      prevAllSum += e.p;
      prevAllN += 1;
      const pt = String(e.pt || '');
      const t1 = String(e.t1 || '');
      const t2 = String(e.t2 || '');
      if (pt && t1 && t2) {
        const isHome = pt === t1;
        const opp = isHome ? t2 : t1;
        if (isHome) { prevHomeSum += e.p; prevHomeN += 1; } else { prevAwaySum += e.p; prevAwayN += 1; }
        const tf = prevTeamFor.get(pt) || { sum: 0, n: 0 }; tf.sum += e.p; tf.n += 1; prevTeamFor.set(pt, tf);
        const to = prevTeamOpp.get(opp) || { sum: 0, n: 0 }; to.sum += e.p; to.n += 1; prevTeamOpp.set(opp, to);
      }
    }
    for (const e of curPh) {
      if (typeof e.day !== 'number' || e.day >= day || e.st !== 5 || typeof e.p !== 'number') continue;
      curAllSum += e.p;
      curAllN += 1;
      const pt = String(e.pt || '');
      const t1 = String(e.t1 || '');
      const t2 = String(e.t2 || '');
      if (pt && t1 && t2) {
        const isHome = pt === t1;
        const opp = isHome ? t2 : t1;
        if (isHome) { curHomeSum += e.p; curHomeN += 1; } else { curAwaySum += e.p; curAwayN += 1; }
        const tf = teamFor.get(pt) || { sum: 0, n: 0 }; tf.sum += e.p; tf.n += 1; teamFor.set(pt, tf);
        const to = teamOpp.get(opp) || { sum: 0, n: 0 }; to.sum += e.p; to.n += 1; teamOpp.set(opp, to);
      }
      const eKo = mdKickoffs.get(e.day);
      const mv = eKo ? getPreMatchdayMarketValue(mvHistory, pid, new Date(eKo)) : null;
      if (mv && mv >= 500_000) {
        mvSamples.push({ x: Math.log10(mv / 1_000_000), y: e.p });
      }
    }
  }

  const leagueMean = curAllN >= 100
    ? curAllSum / curAllN
    : (prevAllN > 0 ? prevAllSum / prevAllN : PRIOR_START_PTS);

  const homeAvg = (curHomeSum + 0.25 * prevHomeSum) / Math.max(1, curHomeN + 0.25 * prevHomeN);
  const awayAvg = (curAwaySum + 0.25 * prevAwaySum) / Math.max(1, curAwayN + 0.25 * prevAwayN);
  const haMean = (homeAvg + awayAvg) / 2 || leagueMean;
  const homeMult = haMean > 0 ? homeAvg / haMean : 1.0;
  const awayMult = haMean > 0 ? awayAvg / haMean : 1.0;

  if (mvSamples.length < 80) {
    const md1Ko = mdKickoffs.get(1) ? new Date(mdKickoffs.get(1)) : kickoffDate;
    for (const { pid, prevEntries } of parsedPlayers) {
      const mv = getPreMatchdayMarketValue(mvHistory, pid, md1Ko);
      if (!mv || mv < 500_000) continue;
      const starts = prevEntries.filter((e) => e.st === 5 && typeof e.p === 'number');
      if (starts.length >= 5) {
        const avg = starts.reduce((s, e) => s + e.p, 0) / starts.length;
        mvSamples.push({ x: Math.log10(mv / 1_000_000), y: avg });
      }
    }
  }

  let mvA = 65;
  let mvB = 52;
  if (mvSamples.length >= 20) {
    const mx = mvSamples.reduce((s, o) => s + o.x, 0) / mvSamples.length;
    const my = mvSamples.reduce((s, o) => s + o.y, 0) / mvSamples.length;
    let num = 0; let den = 0;
    for (const o of mvSamples) {
      num += (o.x - mx) * (o.y - my);
      den += (o.x - mx) ** 2;
    }
    if (den > 0) {
      mvB = num / den;
      mvA = my - mvB * mx;
    }
  }

  const getTeamForAvg = (tid) => {
    const key = String(tid || '');
    const c = teamFor.get(key) || { sum: 0, n: 0 };
    const pr = prevTeamFor.get(key) || { sum: 0, n: 0 };
    const prW = Math.min(25, pr.n * 0.12);
    const prMean = pr.n > 0 ? pr.sum / pr.n : leagueMean;
    return (c.sum + prW * prMean + 15 * leagueMean) / (c.n + prW + 15);
  };

  const getOppAllowedRatio = (oppTid) => {
    const key = String(oppTid || '');
    const c = teamOpp.get(key) || { sum: 0, n: 0 };
    const pr = prevTeamOpp.get(key) || { sum: 0, n: 0 };
    const prW = Math.min(25, pr.n * 0.12);
    const prMean = pr.n > 0 ? pr.sum / pr.n : leagueMean;
    const allowed = (c.sum + prW * prMean + 25 * leagueMean) / (c.n + prW + 25);
    return leagueMean > 0 ? (allowed / leagueMean) : 1.0;
  };

  const predictFromMV = (mv) => {
    if (!mv || mv < 500_000) return leagueMean;
    return Math.max(45, Math.min(185, mvA + mvB * Math.log10(mv / 1_000_000)));
  };

  // 2. Einzelspieler-Erwartungswert vor Spieltag `day`
  return function estimatePlayerXp(playerId) {
    const pid = String(playerId);
    const player = catalogMap.get(pid);
    const preSnap = preKickoffMap ? preKickoffMap[pid] : null;
    const preMV = getPreMatchdayMarketValue(mvHistory, pid, kickoffDate);

    if (!player) {
      if (preMV && preMV >= 2_000_000) {
        const mvPts = predictFromMV(preMV);
        const pStart = 0.35;
        const expectedPoints = pStart * mvPts + (1 - pStart) * 0.25 * PRIOR_JOKER_PTS;
        return { pStart, expectedPoints };
      }
      return { pStart: 0, expectedPoints: 0 };
    }

    const seasons = Array.isArray(player?.performance?.it) ? player.performance.it : [];
    const curSeason = seasons.length > 0 ? seasons[seasons.length - 1] : null;
    const prevSeason = seasons.length >= 2 ? seasons[seasons.length - 2] : null;
    const prevSeasonEntries = (Array.isArray(prevSeason?.ph) ? prevSeason.ph : [])
      .filter((e) => e.st === 5 || (e.st === 3 && parsePlayedMinutes(e.mp) > 0) || e.st === 4);

    const curPh = Array.isArray(curSeason?.ph) ? curSeason.ph : [];
    const curBefore = curPh
      .filter((e) => typeof e.day === 'number' && e.day < day && (e.st === 5 || e.st === 3 || e.st === 4 || e.st === 1))
      .sort((a, b) => a.day - b.day);
    const matchEntry = curPh.find((e) => e.day === day) || null;

    let pStart;
    if (preSnap) {
      if (typeof preSnap.st === 'number' && preSnap.st !== 0) {
        pStart = 0;
      } else if (preSnap.prob != null && Object.prototype.hasOwnProperty.call(PROB_WEIGHT_BY_CODE, Math.round(preSnap.prob))) {
        pStart = PROB_WEIGHT_BY_CODE[Math.round(preSnap.prob)];
      } else {
        pStart = PRIOR_START_PROB;
      }
    } else {
      const last3 = curBefore.slice(-3);
      const last2 = curBefore.slice(-2);
      const last1 = curBefore.slice(-1)[0];
      if (last3.length === 3 && last3.every((e) => e.st === 5)) {
        pStart = 1.0;
      } else if (last2.length === 2 && last2.every((e) => e.st === 5)) {
        pStart = 0.95;
      } else if (last1 && last1.st === 5) {
        const recent5 = curBefore.slice(-5);
        const fit5 = recent5.filter((e) => e.st !== 1);
        const rate = fit5.length > 0 ? fit5.filter((e) => e.st === 5).length / fit5.length : 0.8;
        pStart = Math.max(0.8, Math.min(0.95, 0.5 + 0.5 * rate));
      } else if (curBefore.length > 0) {
        const recent5 = curBefore.slice(-5);
        let weightedStarts = 0;
        let weightTotal = 0;
        recent5.forEach((e, idx) => {
          const w = idx >= recent5.length - 2 ? 1.6 : 1.0;
          if (e.st === 5) weightedStarts += w;
          weightTotal += w;
        });
        pStart = weightTotal > 0 ? Math.max(0, Math.min(1, weightedStarts / weightTotal)) : PRIOR_START_PROB;
      } else if (prevSeasonEntries.length > 0) {
        pStart = prevSeasonEntries.filter((e) => e.st === 5).length / prevSeasonEntries.length;
      } else if (preMV) {
        if (preMV >= 20_000_000) pStart = 0.92;
        else if (preMV >= 10_000_000) pStart = 0.82;
        else if (preMV >= 5_000_000) pStart = 0.68;
        else if (preMV < 1_500_000) pStart = 0.30;
        else pStart = PRIOR_START_PROB;
      } else {
        pStart = PRIOR_START_PROB;
      }
    }

    const curStartPts = curBefore.filter((e) => e.st === 5 && typeof e.p === 'number').map((e) => e.p);
    const prevStartPts = prevSeasonEntries.filter((e) => e.st === 5 && typeof e.p === 'number').map((e) => e.p);
    const ownTid = matchEntry?.pt ? String(matchEntry.pt) : String(player.tid || '');

    let priorAnchor = leagueMean;
    if (preMV && ownTid) {
      priorAnchor = 0.7 * predictFromMV(preMV) + 0.3 * getTeamForAvg(ownTid);
    } else if (preMV) {
      priorAnchor = predictFromMV(preMV);
    } else if (ownTid) {
      priorAnchor = getTeamForAvg(ownTid);
    }

    let startPtsSum = XP_SHRINKAGE_WEIGHT * priorAnchor;
    let startPtsWeight = XP_SHRINKAGE_WEIGHT;
    if (prevStartPts.length > 0) {
      const prevAvg = prevStartPts.reduce((a, b) => a + b, 0) / prevStartPts.length;
      const wPrev = curStartPts.length >= 5 ? 0.5 : Math.min(2, prevStartPts.length * 0.2);
      startPtsSum += wPrev * prevAvg;
      startPtsWeight += wPrev;
    }
    curStartPts.forEach((pts, idx) => {
      const recW = Math.pow(XP_RECENCY_DECAY, curStartPts.length - 1 - idx);
      startPtsSum += recW * pts;
      startPtsWeight += recW;
    });
    let avgStartPts = Math.max(0, startPtsSum / startPtsWeight);

    if (matchEntry && matchEntry.pt && matchEntry.t1 && matchEntry.t2) {
      const pt = String(matchEntry.pt);
      const t1 = String(matchEntry.t1);
      const t2 = String(matchEntry.t2);
      const isHome = pt === t1;
      const oppTid = isHome ? t2 : t1;
      avgStartPts *= (isHome ? homeMult : awayMult) * getOppAllowedRatio(oppTid);
    }

    const allBefore = [...prevSeasonEntries.slice(-8), ...curBefore];
    const subEntries = allBefore.filter((e) => e.st === 3 && parsePlayedMinutes(e.mp) > 0 && typeof e.p === 'number');
    const unusedEntries = allBefore.filter((e) => e.st === 4 || (e.st === 3 && parsePlayedMinutes(e.mp) === 0));
    const nonStartGames = subEntries.length + unusedEntries.length;
    const pJoker = nonStartGames >= 2 ? (subEntries.length + 0.5) / (nonStartGames + 1.5) : 0.3;

    let jokerPtsSum = PRIOR_JOKER_PTS;
    let jokerPtsWeight = 1.0;
    subEntries.forEach((e) => {
      jokerPtsSum += Math.max(-10, Math.min(120, e.p));
      jokerPtsWeight += 1;
    });
    const avgSubPts = Math.max(0, jokerPtsSum / jokerPtsWeight);

    const expectedPoints = Math.max(0, pStart * avgStartPts + (1 - pStart) * pJoker * avgSubPts);
    return { pStart, expectedPoints };
  };
}

function enrichPlayer(entry, catalogMap) {
  if (!entry) return entry;
  const raw = catalogMap.get(String(entry.playerId));
  const status = entry.status ?? raw?.st ?? 0;
  const prob = typeof raw?.prob === 'number' ? raw.prob : (entry.startElfProbability ?? entry.prob ?? null);
  const pos = entry.position || (raw?.pos ? POS_CODE_TO_LABEL[raw.pos] : null);
  const imagePath = entry.imagePath || raw?.pim || null;
  const firstName = entry.firstName || raw?.fn || '';
  const name = entry.name || raw?.ln || raw?.fn || `Spieler ${entry.playerId}`;
  return {
    playerId: String(entry.playerId),
    name,
    fullName: [firstName, name].filter(Boolean).join(' ').trim() || name,
    position: pos,
    team: normalizeTeamName(entry.team || raw?.tn || null),
    marketValue: entry.marketValue > 0 ? Math.round(entry.marketValue) : Math.round(raw?.mv || 0),
    predictedChange: Math.round(entry.predictedChange || 0),
    predictedChange7d: entry.predictedChange7d != null ? Math.round(entry.predictedChange7d) : null,
    avgPoints: typeof entry.avgPoints === 'number' ? Math.round(entry.avgPoints * 10) / 10 : (typeof raw?.ap === 'number' ? raw.ap : null),
    status,
    statusLabel: STATUS_LABELS[status] || (status ? `Status ${status}` : 'Fit'),
    startElfProbability: prob,
    buyRecommended: Boolean(entry.buyRecommended),
    playRecommended: Boolean(entry.playRecommended),
    tradeRecommended: Boolean(entry.tradeRecommended),
    sellRecommended: Boolean(entry.sellRecommended),
    sellReasonLabels: (entry.sellReasons || []).map((r) => SELL_REASON_LABELS[r] || r),
    imageUrl: entry.imageUrl || (imagePath ? `https://kickbase.b-cdn.net/${imagePath}` : null),
  };
}

/**
 * Holt die echte aktuelle Bundesliga-Tabelle und die Ergebnisse der letzten
 * 5 Spiele je Team von OpenLigaDB. Bei Netzwerkfehler (z.B. Offline-Test)
 * liefert die Funktion null und wir fallen defensiv auf den Spielplan zurueck.
 */
async function fetchOpenLigaFormAndTable(seasonYear) {
  try {
    const [tableRes, matchesRes] = await Promise.all([
      fetch(`${OPENLIGA_BASE}/getbltable/bl1/${seasonYear}`),
      fetch(`${OPENLIGA_BASE}/getmatchdata/bl1/${seasonYear}`),
    ]);
    if (!tableRes.ok || !matchesRes.ok) {
      throw new Error(`HTTP ${tableRes.status}/${matchesRes.status}`);
    }
    const [tableRaw, matchesRaw] = await Promise.all([tableRes.json(), matchesRes.json()]);
    if (!Array.isArray(tableRaw) || tableRaw.length === 0) {
      throw new Error('Leere Bundesliga-Tabelle von OpenLigaDB');
    }

    // Letzte 5 beendete Spiele pro Team aus matchesRaw extrahieren
    const finished = (Array.isArray(matchesRaw) ? matchesRaw : [])
      .filter((m) => m?.matchIsFinished && Array.isArray(m.matchResults) && m.matchResults.length > 0)
      .sort((a, b) => {
        const gA = a?.group?.groupOrderID ?? 0;
        const gB = b?.group?.groupOrderID ?? 0;
        if (gA !== gB) return gA - gB;
        return Date.parse(a.matchDateTimeUTC || 0) - Date.parse(b.matchDateTimeUTC || 0);
      });

    const teamMatchesMap = new Map();
    for (const m of finished) {
      const home = normalizeTeamName(m.team1?.teamName || m.team1?.shortName);
      const away = normalizeTeamName(m.team2?.teamName || m.team2?.shortName);
      const finalRes =
        m.matchResults.find((r) => r.resultTypeID === 2) ||
        [...m.matchResults].sort((a, b) => (b.resultOrderID ?? 0) - (a.resultOrderID ?? 0))[0];
      if (!home || !away || !finalRes) continue;

      const gH = Number(finalRes.pointsTeam1 ?? 0);
      const gA = Number(finalRes.pointsTeam2 ?? 0);
      if (!teamMatchesMap.has(home)) teamMatchesMap.set(home, []);
      if (!teamMatchesMap.has(away)) teamMatchesMap.set(away, []);

      teamMatchesMap.get(home).push({
        res: gH > gA ? 'S' : gH === gA ? 'U' : 'N',
        pts: gH > gA ? 3 : gH === gA ? 1 : 0,
        gf: gH,
        ga: gA,
      });
      teamMatchesMap.get(away).push({
        res: gA > gH ? 'S' : gA === gH ? 'U' : 'N',
        pts: gA > gH ? 3 : gA === gH ? 1 : 0,
        gf: gA,
        ga: gH,
      });
    }

    const tableByTeam = {};
    const tableList = tableRaw.map((row, idx) => {
      const team = normalizeTeamName(row.teamName || row.shortName);
      const recent5 = (teamMatchesMap.get(team) || []).slice(-5);
      const form = recent5.map((x) => x.res);
      const formPoints = recent5.reduce((s, x) => s + x.pts, 0);
      const formWins = recent5.filter((x) => x.res === 'S').length;
      const formLosses = recent5.filter((x) => x.res === 'N').length;
      const formGf = recent5.reduce((s, x) => s + x.gf, 0);
      const formGa = recent5.reduce((s, x) => s + x.ga, 0);

      const entry = {
        team,
        short: KICKBASE_TO_SHORT_TEAM[team] || team.slice(0, 3).toUpperCase(),
        rank: idx + 1,
        points: Number(row.points ?? 0),
        matches: Number(row.matches ?? 0),
        won: Number(row.won ?? 0),
        draw: Number(row.draw ?? 0),
        lost: Number(row.lost ?? 0),
        goalsFor: Number(row.goals ?? 0),
        goalsAgainst: Number(row.opponentGoals ?? 0),
        goalDiff: Number(row.goalDiff ?? (Number(row.goals ?? 0) - Number(row.opponentGoals ?? 0))),
        form, // z.B. ['S','S','U','S','N'] (aeltestes -> neuestes)
        formString: form.join('-'),
        formPoints, // 0..15
        formWins,
        formLosses,
        formGf,
        formGa,
      };
      tableByTeam[team] = entry;
      return entry;
    });

    console.log(`OpenLigaDB Bundesliga-Tabelle & 5-Spiele-Form geladen (${tableList.length} Teams, Saison ${seasonYear}).`);
    return { source: 'openligadb', tableByTeam, tableList };
  } catch (err) {
    console.warn('OpenLigaDB nicht erreichbar, nutze Spielplan-Fallback:', err.message);
    return null;
  }
}

/**
 * Bewertet die kommenden 3 Spieltage jedes Teams anhand echter Tabellensituation
 * (Tabellenplatz, Punkte, Tordifferenz) UND 5-Spiele-Form (Punkte aus letzten 5).
 */
function buildFormAndScheduleRadar(spielplan, blData, advisorPlayers, catalogMap, currentMatchday) {
  const upcoming = (spielplan?.matchdays || [])
    .filter((md) => md.number > currentMatchday)
    .slice(0, LOOKAHEAD_MATCHDAYS);

  const tableByTeam = blData?.tableByTeam || {};
  const hasRealTable = Object.keys(tableByTeam).length >= 16;

  // Staerke-Score 0..100 pro Team aus echtem Tabellenplatz (55%) + 5-Spiele-Form (45%)
  const teamStrengthScore = (team) => {
    const t = tableByTeam[team];
    if (!t) return 50;
    const rankScore = ((19 - t.rank) / 18) * 100; // Platz 1 -> 100, Platz 18 -> 5.5
    const formScore = (t.formPoints / 15) * 100;  // 15/15 -> 100, 0/15 -> 0
    return Math.round(rankScore * 0.55 + formScore * 0.45);
  };

  // Enriched Spieler pro Team fuer konkrete Empfehlungen
  const playersByTeam = new Map();
  for (const rawEntry of advisorPlayers || []) {
    const p = enrichPlayer(rawEntry, catalogMap);
    if (!p?.team) continue;
    if (!playersByTeam.has(p.team)) playersByTeam.set(p.team, []);
    playersByTeam.get(p.team).push(p);
  }

  const fixturesByTeam = new Map();
  for (const md of upcoming) {
    for (const m of md.matches || []) {
      const home = normalizeTeamName(m.home);
      const away = normalizeTeamName(m.away);
      if (!fixturesByTeam.has(home)) fixturesByTeam.set(home, []);
      if (!fixturesByTeam.has(away)) fixturesByTeam.set(away, []);

      const buildFix = (opponent, isHome) => {
        const oppTable = tableByTeam[opponent] || null;
        const oppStrength = teamStrengthScore(opponent);
        // Heimvorteil verschiebt empfundene Gegnerstaerke leicht nach unten
        const effectiveOppStrength = Math.max(0, Math.min(100, oppStrength + (isHome ? -8 : 8)));
        const tier =
          effectiveOppStrength <= 38
            ? 'easy'
            : effectiveOppStrength >= 66
              ? 'hard'
              : 'medium';
        return {
          matchday: md.number,
          dateRange: md.dateRange,
          opponent,
          opponentShort: KICKBASE_TO_SHORT_TEAM[opponent] || opponent.slice(0, 3).toUpperCase(),
          isHome,
          opponentRank: oppTable?.rank ?? null,
          opponentPoints: oppTable?.points ?? null,
          opponentForm: oppTable?.formString || null,
          opponentFormPoints: oppTable?.formPoints ?? null,
          effectiveOppStrength,
          tier,
        };
      };

      fixturesByTeam.get(home).push(buildFix(away, true));
      fixturesByTeam.get(away).push(buildFix(home, false));
    }
  }

  const byTeam = {};
  const list = [];

  for (const [team, fixtures] of fixturesByTeam.entries()) {
    const tInfo = tableByTeam[team] || null;
    const ownStrength = teamStrengthScore(team);
    const avgOppStrength =
      fixtures.length > 0
        ? Math.round(fixtures.reduce((s, f) => s + f.effectiveOppStrength, 0) / fixtures.length)
        : 50;
    const avgOppRank =
      fixtures.length > 0 && fixtures.every((f) => f.opponentRank != null)
        ? Math.round((fixtures.reduce((s, f) => s + f.opponentRank, 0) / fixtures.length) * 10) / 10
        : null;

    // Attraktivitaet fuer Kickbase: eigene Form/Tabellenstaerke MINUS Gegnerstaerke
    const attractiveness = ownStrength - avgOppStrength;

    // Klare, nachvollziehbare Begruendung auf Basis von Tabelle + 5-Spiele-Form
    const easiestOpp = [...fixtures].sort((a, b) => a.effectiveOppStrength - b.effectiveOppStrength)[0] || null;
    const hardestOpp = [...fixtures].sort((a, b) => b.effectiveOppStrength - a.effectiveOppStrength)[0] || null;

    let reason = '';
    if (tInfo) {
      const formDesc = `${tInfo.formPoints}/15 Pkt aus den letzten 5 (${tInfo.formString})`;
      if (easiestOpp && easiestOpp.opponentRank != null) {
        reason = `Platz ${tInfo.rank} (${tInfo.points} Pkt, Form: ${formDesc}) – trifft u. a. auf ${easiestOpp.opponent} (Platz ${easiestOpp.opponentRank}, Form ${easiestOpp.opponentForm || '–'}).`;
      } else {
        reason = `Platz ${tInfo.rank} (${tInfo.points} Pkt, Form: ${formDesc}).`;
      }
    }

    let toughReason = '';
    if (tInfo && hardestOpp && hardestOpp.opponentRank != null) {
      const hardOpps = fixtures.filter((f) => f.opponentRank != null && f.opponentRank <= 6);
      const oppListText = (hardOpps.length > 0 ? hardOpps : [hardestOpp])
        .map((f) => `${f.opponent} (#${f.opponentRank})`)
        .join(' & ');
      toughReason = `Platz ${tInfo.rank} (${tInfo.formPoints}/15 Pkt zuletzt) – mit ${oppListText} wartet ein anspruchsvolles Programm.`;
    }

    const keyPlayers = (playersByTeam.get(team) || [])
      .filter((p) => p.status === 0 && (p.startElfProbability == null || p.startElfProbability <= 2))
      .sort((a, b) => ((b.avgPoints || 0) * 1.3 + Math.max(0, (b.predictedChange7d || 0) / 30000)) - ((a.avgPoints || 0) * 1.3 + Math.max(0, (a.predictedChange7d || 0) / 30000)))
      .slice(0, 3)
      .map((p) => ({
        playerId: p.playerId,
        name: p.name,
        fullName: p.fullName,
        position: p.position,
        avgPoints: p.avgPoints,
        predictedChange: p.predictedChange,
      }));

    const item = {
      team,
      short: KICKBASE_TO_SHORT_TEAM[team] || team.slice(0, 3).toUpperCase(),
      rank: tInfo?.rank ?? null,
      points: tInfo?.points ?? null,
      goalDiff: tInfo?.goalDiff ?? null,
      form: tInfo?.form || [],
      formString: tInfo?.formString || null,
      formPoints: tInfo?.formPoints ?? null,
      avgOppRank,
      avgOppStrength,
      attractiveness,
      reason,
      toughReason,
      fixtures,
      keyPlayers,
    };

    byTeam[team] = item;
    list.push(item);
  }

  // Top 3 Teams mit der besten Kombination aus eigener Form/Tabelle + schwaecheren Gegnern
  const hotTeams = [...list]
    .sort((a, b) => b.attractiveness - a.attractiveness)
    .slice(0, 3);

  // 2-3 Teams mit besonders unangenehmem Programm (starke Gegner + eigene Schwaeche)
  const toughTeams = [...list]
    .sort((a, b) => a.attractiveness - b.attractiveness)
    .slice(0, 3);

  return {
    hasRealTable,
    upcomingMatchdays: upcoming.map((m) => ({
      number: m.number,
      dateRange: m.dateRange,
    })),
    hotTeams,
    toughTeams,
    byTeam,
  };
}

/**
 * Baut pro Manager strikt persoenliche Daten fuer Spieltag (nur Startelf! inkl.
 * Point-in-Time xP fuer Geholt vs. Erwartet, Over- & Underperformer),
 * Transfers (exakt Freitag 20:30 -> Freitag 20:30) sowie Kader- & Markt-Check.
 */
function buildPersonalizedManagers(dataJson, startelfJson, transfersRaw, advisorData, catalogMap, formRadar, techAccounts, transferWindow, estimatePlayerXp, targetMatchday = null, historicalSpieltage = new Map(), managerRatings = {}) {
  const matchday = targetMatchday || dataJson.matchday || 0;
  const windowStartMs = transferWindow.start.getTime();
  const windowEndMs = transferWindow.end.getTime();

  const resolveLineupPlayerMeta = (p) => {
    const raw = catalogMap.get(String(p.id));
    const fullFromCatalog = raw ? [raw.fn, raw.ln].filter(Boolean).join(' ').trim() : '';
    const cleanedName = String(p.name || p.lastName || '').replace(/\s+/g, ' ').trim();
    const name = fullFromCatalog || cleanedName || `Spieler ${p.id}`;
    const rawTeam = p.teamName && p.teamName !== 'Unknown' ? p.teamName : raw?.tn || null;
    return {
      id: String(p.id),
      name,
      team: normalizeTeamName(rawTeam),
    };
  };

  // 1. Manager-Grundliste + Spieltags-Auswertung (nur aktueller Spieltag, nur Startelf!)
  const managersList = [];
  const mdByManagerId = {};
  const standingsByManagerId = {};

  for (const lg of dataJson.leagues || []) {
    const leagueKey = normalizeLeagueKey(lg.name);
    const users = (lg.users || []).map((u) => {
      const startelfPts = startelfJson?.managers?.[String(u.id)]?.pointsMatchday;
      const mdPts =
        targetMatchday && targetMatchday !== dataJson.matchday && typeof startelfPts === 'number'
          ? startelfPts
          : parseGermanInt(u.pointsMatchday);
      return {
        id: String(u.id),
        name: u.name,
        leagueKey,
        leagueName: leagueDisplayName(leagueKey),
        leagueColor: lg.color,
        seasonRank: u.rank,
        totalPoints: parseGermanInt(u.points),
        matchdayPoints: mdPts,
      };
    });

    Object.assign(
      standingsByManagerId,
      buildStandingsAndForecastForLeague(users, leagueKey, matchday, historicalSpieltage, managerRatings),
    );

    const sortedByMd = [...users].sort((a, b) => b.matchdayPoints - a.matchdayPoints);
    const leagueAvg = users.length > 0
      ? Math.round(users.reduce((s, u) => s + u.matchdayPoints, 0) / users.length)
      : 0;

    for (const u of users) {
      managersList.push({
        id: u.id,
        name: u.name,
        leagueKey: u.leagueKey,
        leagueName: u.leagueName,
        leagueColor: u.leagueColor,
        rank: u.seasonRank,
      });

      const mdRank = sortedByMd.findIndex((x) => x.id === u.id) + 1;
      const startelfEntry = startelfJson?.managers?.[u.id] || null;
      const rawLineup = Array.isArray(startelfEntry?.lineup) ? startelfEntry.lineup : [];

      // Pruefen, ob es sich um eine echte, verifizierte Startelf handelt (u.lp oder exakte Punktsumme).
      // Falls eine aeltere Datei noch ungepruefte Schaetzungen enthaelt, keine 0-Punkte-Bankspieler
      // faelschlich als Startelf-Flops ausweisen.
      const lineupSum = rawLineup.reduce((s, p) => s + (p.points || 0), 0);
      const missingSlots = Math.max(0, 11 - rawLineup.length);
      const emptyPenalty = missingSlots * 100;
      const lineupVerified =
        startelfEntry?.source === 'official_lp' ||
        startelfEntry?.source === 'subset_sum' ||
        (rawLineup.length > 0 && (lineupSum === u.matchdayPoints || lineupSum - emptyPenalty === u.matchdayPoints));

      // Bankspieler erhalten in Kickbase keine Punkte -> nur Startelf-Spieler betrachten
      const lineup = lineupVerified
        ? rawLineup
        : rawLineup.filter((p) => (p.points || 0) !== 0);

      // Regel-Pruefung identisch zu calculate-ratings.js (Im-Minus-Spieltag / leere Positionen)
      const isNegativeBudgetDay =
        rawLineup.length > 0 &&
        u.matchdayPoints === 0 &&
        Math.abs(lineupSum - emptyPenalty) >= 50;
      const confirmedEmptySlots =
        !isNegativeBudgetDay &&
        rawLineup.length > 0 &&
        missingSlots > 0 &&
        u.matchdayPoints <= lineupSum - emptyPenalty + 25
          ? missingSlots
          : 0;

      // Pro Startelf-Spieler erwartete Punkte (xP vor Anstoss) & Differenz berechnen
      let expectedPointsSum = 0;
      const enrichedLineup = lineup.map((p) => {
        const meta = resolveLineupPlayerMeta(p);
        const pts = p.points || 0;
        const xpRaw = typeof estimatePlayerXp === 'function' ? estimatePlayerXp(p.id)?.expectedPoints : null;
        const xpRounded = typeof xpRaw === 'number' && Number.isFinite(xpRaw) ? Math.round(xpRaw) : null;
        if (typeof xpRaw === 'number' && Number.isFinite(xpRaw)) {
          expectedPointsSum += xpRaw;
        }
        return {
          ...meta,
          points: pts,
          expectedPoints: xpRounded,
          xpDelta: xpRounded != null ? pts - xpRounded : null,
        };
      });

      const hasExpected = enrichedLineup.length > 0 && typeof estimatePlayerXp === 'function';
      let expectedPoints = null;
      if (hasExpected) {
        if (isNegativeBudgetDay) {
          expectedPoints = 0;
        } else {
          expectedPoints = Math.round(expectedPointsSum - confirmedEmptySlots * 100);
        }
      }
      const xpDiff = expectedPoints != null ? u.matchdayPoints - expectedPoints : null;

      const sortedLineup = [...enrichedLineup].sort((a, b) => (b.points || 0) - (a.points || 0));

      const topPlayers = sortedLineup.slice(0, 3);
      const flopPlayers = sortedLineup
        .filter((p) => (lineupVerified ? (p.points || 0) <= 10 : (p.points || 0) < 0))
        .slice(-2)
        .reverse();

      const withXpDelta = enrichedLineup.filter((p) => typeof p.xpDelta === 'number');
      const strongOver = [...withXpDelta]
        .filter((p) => p.xpDelta >= 15)
        .sort((a, b) => b.xpDelta - a.xpDelta);
      const overperformers = (strongOver.length > 0
        ? strongOver
        : [...withXpDelta].filter((p) => p.xpDelta > 0).sort((a, b) => b.xpDelta - a.xpDelta)
      ).slice(0, 3);

      const strongUnder = [...withXpDelta]
        .filter((p) => p.xpDelta <= -15)
        .sort((a, b) => a.xpDelta - b.xpDelta);
      const underperformers = (strongUnder.length > 0
        ? strongUnder
        : [...withXpDelta].filter((p) => p.xpDelta < 0).sort((a, b) => a.xpDelta - b.xpDelta)
      ).slice(0, 3);

      const diffToAvg = u.matchdayPoints - leagueAvg;
      const top1 = topPlayers[0];
      const over1 = overperformers[0];
      const under1 = underperformers[0];

      let note = `Mit ${formatPoints(u.matchdayPoints)} Punkten landest du an Spieltag ${matchday} auf Platz ${mdRank} (${diffToAvg >= 0 ? '+' : ''}${formatPoints(diffToAvg)} vs. Ligaschnitt)`;
      if (expectedPoints != null && xpDiff != null) {
        if (xpDiff >= 20) {
          note += ` und übertriffst deine erwarteten ${formatPoints(expectedPoints)} xP um +${formatPoints(xpDiff)} Punkte.`;
        } else if (xpDiff <= -20) {
          note += ` und bleibst ${formatPoints(Math.abs(xpDiff))} Punkte unter deinen erwarteten ${formatPoints(expectedPoints)} xP.`;
        } else {
          note += ` – nahezu exakt auf Kurs deiner erwarteten ${formatPoints(expectedPoints)} xP.`;
        }
      } else {
        note += '.';
      }

      if (top1 && over1 && under1 && over1.id === top1.id) {
        note += ` Bester Scorer deiner Startelf war ${top1.name} (${top1.points} Pkt, +${over1.xpDelta} über xP), während ${under1.name} (${under1.points} Pkt bei ${under1.expectedPoints} xP) unter den Erwartungen blieb.`;
      } else {
        if (top1) {
          note += ` Bester Scorer deiner Startelf war ${top1.name} (${top1.points} Pkt).`;
        }
        if (over1 && under1) {
          note += ` Deutlich über Erwartung punktete ${over1.name} (${over1.points} Pkt bei ${over1.expectedPoints} xP), während ${under1.name} (${under1.points} Pkt bei ${under1.expectedPoints} xP) unter den Erwartungen blieb.`;
        } else if (over1 && (!top1 || over1.id !== top1.id)) {
          note += ` Deutlich über Erwartung punktete vor allem ${over1.name} (${over1.points} Pkt bei ${over1.expectedPoints} xP).`;
        } else if (under1) {
          note += ` Unter den Erwartungen blieb vor allem ${under1.name} (${under1.points} Pkt bei ${under1.expectedPoints} xP).`;
        }
      }

      mdByManagerId[u.id] = {
        points: u.matchdayPoints,
        expectedPoints,
        xpDiff,
        leagueAvg,
        diffToAvg,
        matchdayRank: mdRank,
        leagueSize: users.length,
        lineupVerified,
        topPlayers,
        overperformers,
        underperformers,
        flopPlayers,
        note,
      };
    }
  }

  // 2. Persoenliche Transfer-Bilanz (nur letzte 7 Tage, mit historischem Last-Buy fuer echte Flips)
  const managerByLowerName = new Map(managersList.map((m) => [m.name.toLowerCase(), m]));
  const sortedTransfers = [...(transfersRaw || [])]
    .filter((t) => t?.date)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const lastBuyMap = new Map();
  const eventsByManagerId = new Map(managersList.map((m) => [m.id, []]));

  for (const t of sortedTransfers) {
    const ts = Date.parse(t.date);
    if (!Number.isFinite(ts) || ts > windowEndMs) continue;

    const leagueKey = normalizeLeagueKey(t._league);
    const price = Number(t.price) || 0;
    const mv = Number(t.marketValueAtTimeOfTransfer) || 0;
    const inWindow = ts >= windowStartMs;

    if (t.buyerName && !techAccounts.names.has(String(t.buyerName).toLowerCase())) {
      const buyerLower = String(t.buyerName).toLowerCase();
      const buyKey = `${leagueKey}|${buyerLower}|${t.playerId}`;
      lastBuyMap.set(buyKey, { price, ts });

      if (inWindow) {
        const mgr = managerByLowerName.get(buyerLower);
        if (mgr) {
          const overpayPct = mv > 0 ? Math.round(((price - mv) / mv) * 1000) / 10 : null;
          eventsByManagerId.get(mgr.id).push({
            id: `${t.id}-buy`,
            type: 'buy',
            date: t.date,
            playerId: String(t.playerId),
            playerName: t.playerName,
            price,
            overpayPct,
            realizedProfit: null,
            heldDays: null,
          });
        }
      }
    }

    if (t.sellerName && !techAccounts.names.has(String(t.sellerName).toLowerCase())) {
      const sellerLower = String(t.sellerName).toLowerCase();
      const buyKey = `${leagueKey}|${sellerLower}|${t.playerId}`;
      const prevBuy = lastBuyMap.get(buyKey) || null;
      let realizedProfit = null;
      let heldDays = null;
      if (prevBuy) {
        realizedProfit = price - prevBuy.price;
        heldDays = Math.max(0, Math.round((ts - prevBuy.ts) / (1000 * 60 * 60 * 24)));
        lastBuyMap.delete(buyKey);
      }

      if (inWindow) {
        const mgr = managerByLowerName.get(sellerLower);
        if (mgr) {
          eventsByManagerId.get(mgr.id).push({
            id: `${t.id}-sell`,
            type: 'sell',
            date: t.date,
            playerId: String(t.playerId),
            playerName: t.playerName,
            price,
            overpayPct: null,
            realizedProfit,
            heldDays,
          });
        }
      }
    }
  }

  // 3. Persoenlicher Ausblick + Kader-Check + Budget-Markt-Picks (angereichert mit Tabelle & Form!)
  const teamRadar = formRadar.byTeam || {};
  const attachFormMatchup = (p) => {
    const tr = p?.team ? teamRadar[p.team] : null;
    const nextFix = tr?.fixtures?.[0] || null;
    return {
      ...p,
      teamRank: tr?.rank ?? null,
      teamForm: tr?.formString || null,
      nextOpponent: nextFix
        ? {
            short: nextFix.opponentShort,
            name: nextFix.opponent,
            isHome: nextFix.isHome,
            rank: nextFix.opponentRank,
            form: nextFix.opponentForm,
            tier: nextFix.tier,
          }
        : null,
      upcomingFixtures: (tr?.fixtures || []).map((f) => ({
        short: f.opponentShort,
        isHome: f.isHome,
        rank: f.opponentRank,
        tier: f.tier,
      })),
    };
  };

  const marketByLeague = {};
  for (const key of ['LIGA1', 'LIGA2', 'LIGA3']) {
    const lgData = advisorData?.leagues?.[key];
    const market = (lgData?.marketRecommendations || [])
      .map((p) => attachFormMatchup(enrichPlayer(p, catalogMap)))
      .filter((p) => p.status === 0 && (p.buyRecommended || p.predictedChange >= 25_000))
      .sort((a, b) => {
        const trA = teamRadar[a.team]?.attractiveness ?? 0;
        const trB = teamRadar[b.team]?.attractiveness ?? 0;
        const sA = (a.playRecommended ? 35 : 0) + (a.tradeRecommended ? 20 : 0) + (a.predictedChange / 12_000) + ((a.avgPoints || 0) * 0.35) + trA * 0.25;
        const sB = (b.playRecommended ? 35 : 0) + (b.tradeRecommended ? 20 : 0) + (b.predictedChange / 12_000) + ((b.avgPoints || 0) * 0.35) + trB * 0.25;
        return sB - sA;
      });
    marketByLeague[key] = market;
  }

  const byManagerId = {};
  for (const m of managersList) {
    const events = (eventsByManagerId.get(m.id) || []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const buys = events.filter((e) => e.type === 'buy');
    const sells = events.filter((e) => e.type === 'sell');
    const spent = buys.reduce((s, e) => s + e.price, 0);
    const received = sells.reduce((s, e) => s + e.price, 0);
    const netBalance = received - spent;
    const realized = sells.filter((e) => e.realizedProfit != null);
    const realizedProfit = realized.reduce((s, e) => s + e.realizedProfit, 0);
    const overpays = buys.filter((e) => e.overpayPct != null && e.overpayPct >= -20 && e.overpayPct <= 300).map((e) => e.overpayPct);
    const avgOverpayPct = overpays.length > 0
      ? Math.round((overpays.reduce((s, v) => s + v, 0) / overpays.length) * 10) / 10
      : null;
    const bestFlip = [...realized].sort((a, b) => b.realizedProfit - a.realizedProfit)[0] || null;

    const lgData = advisorData?.leagues?.[m.leagueKey] || {};
    const squadRaw = lgData.managerSquads?.[m.id] || [];
    const squad = squadRaw.map((p) => attachFormMatchup(enrichPlayer(p, catalogMap)));
    const budgetInfo = lgData.managerBudgets?.[m.id] || null;
    const availableBudget = budgetInfo?.availableBudget ?? budgetInfo?.budget ?? null;

    // Kader-Warnungen (kompakt: max 4)
    const squadAlerts = squad
      .filter((p) => p.sellRecommended || p.status !== 0)
      .sort((a, b) => ((b.status !== 0 ? 100 : 0) + (b.sellRecommended ? 40 : 0)) - ((a.status !== 0 ? 100 : 0) + (a.sellRecommended ? 40 : 0)))
      .slice(0, 4);

    // Eigene fitte Stammspieler mit interessantem Matchup am naechsten Spieltag (leichter Gegner / starke eigene Form)
    const squadSpotlight = squad
      .filter((p) => p.status === 0 && (p.startElfProbability == null || p.startElfProbability <= 2) && p.nextOpponent)
      .sort((a, b) => {
        const scoreA = (a.nextOpponent?.tier === 'easy' ? 30 : a.nextOpponent?.tier === 'hard' ? -15 : 0) + (teamRadar[a.team]?.attractiveness ?? 0) * 0.4 + (a.avgPoints || 0) * 0.25;
        const scoreB = (b.nextOpponent?.tier === 'easy' ? 30 : b.nextOpponent?.tier === 'hard' ? -15 : 0) + (teamRadar[b.team]?.attractiveness ?? 0) * 0.4 + (b.avgPoints || 0) * 0.25;
        return scoreB - scoreA;
      })
      .slice(0, 3);

    // Bezahlbare Markt-Empfehlungen (kompakt: max 3)
    const marketPicks = (marketByLeague[m.leagueKey] || [])
      .filter((p) => availableBudget == null || p.marketValue <= availableBudget)
      .slice(0, 3);

    // Deterministischer persoenlicher Ausblick-Satz
    const outlookParts = [];
    const injuredCount = squad.filter((p) => p.status !== 0).length;
    if (injuredCount > 0) {
      const names = squad.filter((p) => p.status !== 0).slice(0, 2).map((p) => p.name).join(' & ');
      outlookParts.push(`Handlungsbedarf im Kader: ${names} (${injuredCount} angeschlagen/gesperrt).`);
    } else if (squadAlerts.length > 0) {
      outlookParts.push(`${squadAlerts[0].name} zeigt ein Verkaufssignal (${squadAlerts[0].sellReasonLabels[0] || 'Marktwert'}).`);
    } else {
      outlookParts.push('Dein Kader wirkt fit und ohne akute Baustellen.');
    }
    if (squadSpotlight[0]?.nextOpponent?.rank != null) {
      const sp = squadSpotlight[0];
      outlookParts.push(
        `Für Spieltag ${formRadar.upcomingMatchdays?.[0]?.number || matchday + 1} besonders spannend: ${sp.name} (${sp.team}, Platz ${sp.teamRank ?? '–'}) ${sp.nextOpponent.isHome ? 'zu Hause gegen' : 'bei'} ${sp.nextOpponent.name} (Platz ${sp.nextOpponent.rank}).`
      );
    }

    byManagerId[m.id] = {
      managerId: m.id,
      managerName: m.name,
      leagueKey: m.leagueKey,
      leagueName: m.leagueName,
      leagueColor: m.leagueColor,
      matchday: mdByManagerId[m.id],
      standings: standingsByManagerId[m.id] || null,
      transfers: {
        windowDays: TRANSFER_WINDOW_DAYS,
        windowStart: transferWindow.startIso,
        windowEnd: transferWindow.endIso,
        windowLabel: transferWindow.label,
        totalCount: events.length,
        buyCount: buys.length,
        sellCount: sells.length,
        spent,
        received,
        netBalance,
        realizedProfit,
        realizedCount: realized.length,
        avgOverpayPct,
        bestFlip: bestFlip && bestFlip.realizedProfit > 0 ? {
          playerName: bestFlip.playerName,
          profit: bestFlip.realizedProfit,
          heldDays: bestFlip.heldDays,
        } : null,
        events: events.slice(0, 20),
      },
      outlook: {
        availableBudget,
        injuredCount,
        squadAlerts,
        squadSpotlight,
        marketPicks,
        note: outlookParts.join(' '),
      },
    };
  }

  return { managersList, byManagerId };
}

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
];

async function discoverGeminiFlashModels(apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return [];
    const json = await res.json();
    const models = (json?.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          /^models\/gemini-[^/]*flash/i.test(m.name || '') &&
          !/(tts|image|audio|live|computer-use|robotics|embedding|vision)/i.test(m.name || '')
      )
      .map((m) => String(m.name).replace(/^models\//, ''));

    const versionOf = (s) => {
      const m = s.match(/gemini-(\d+(?:\.\d+)?)/i);
      return m ? parseFloat(m[1]) : 0;
    };
    const rankScore = (s) => (/lite/i.test(s) ? -1 : 0) + (/(preview|exp)/i.test(s) ? -2 : 0);

    return [...new Set(models)].sort((a, b) => {
      const vDiff = versionOf(b) - versionOf(a);
      if (vDiff !== 0) return vDiff;
      return rankScore(b) - rankScore(a);
    });
  } catch {
    return [];
  }
}

async function callGeminiJsonModel(model, apiKey, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.45,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message ? ` (${String(errJson.error.message).slice(0, 180)})` : '';
    } catch {
      // Ignore non-JSON error bodies
    }
    const err = new Error(`HTTP ${res.status}${detail}`);
    err.status = res.status;
    throw err;
  }

  const payload = await res.json();
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  const answerPart = parts.find((p) => p?.text && !p.thought) || parts.find((p) => p?.text);
  const rawText = answerPart?.text;
  if (!rawText) throw new Error('Leere Gemini-Antwort');
  const cleaned = String(rawText)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned);
}

/**
 * Optionaler Gemini-API-Hook: Generiert in EINEM kompakten Batch-Call
 * knackige, persoenliche 1-2-Satz-Takes je Manager (Spieltag + Ausblick) und
 * eine kurze Form-Einordnung auf Basis der echten Bundesliga-Tabelle.
 */
async function maybeEnhanceWithGemini(byManagerId, formRadar, matchday) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || process.argv.includes('--no-ai')) {
    return { hasAiCommentary: false, formSummary: buildDeterministicFormSummary(formRadar) };
  }

  const configuredModel = (process.env.GEMINI_MODEL || '').trim();
  const initialCandidates = [...new Set([configuredModel, ...DEFAULT_GEMINI_MODELS].filter(Boolean))];
  const compactManagers = Object.values(byManagerId).map((m) => ({
    id: m.managerId,
    name: m.managerName,
    mdPoints: m.matchday.points,
    mdExpectedPoints: m.matchday.expectedPoints,
    mdXpDiff: m.matchday.xpDiff,
    mdDiffAvg: m.matchday.diffToAvg,
    mdRank: m.matchday.matchdayRank,
    top: m.matchday.topPlayers.slice(0, 2).map((p) => `${p.name} (${p.points} Pkt)`),
    overperformer: (m.matchday.overperformers || []).slice(0, 1).map((p) => `${p.name} (${p.points} Pkt bei ${p.expectedPoints} xP, +${p.xpDelta})`),
    underperformer: (m.matchday.underperformers || []).slice(0, 1).map((p) => `${p.name} (${p.points} Pkt bei ${p.expectedPoints} xP, ${p.xpDelta})`),
    standingsRank: m.standings?.rank,
    standingsRankDelta: m.standings?.rankDelta,
    gapToLeader: m.standings?.isLeader ? `Vorsprung +${m.standings.leadOverSecond} auf ${m.standings.secondName}` : `-${m.standings?.gapToLeader} auf ${m.standings?.leaderName} (Delta ${m.standings?.gapToLeaderDelta})`,
    projectedRank: m.standings?.projectedRank,
    remainingMatchdays: m.standings?.remainingMatchdays,
    chances: (m.standings?.chances || []).map((c) => `${c.label}: ${c.pct}%`),
    deals: `${m.transfers.buyCount}K/${m.transfers.sellCount}V`,
    realizedProfit: m.transfers.realizedCount > 0 ? formatEuroSigned(m.transfers.realizedProfit) : null,
    injured: m.outlook.injuredCount,
    alerts: m.outlook.squadAlerts.slice(0, 2).map((a) => `${a.name} (${a.sellReasonLabels[0] || a.statusLabel})`),
    topPick: m.outlook.marketPicks[0] ? `${m.outlook.marketPicks[0].name} (${m.outlook.marketPicks[0].team})` : null,
  }));

  const facts = {
    matchday,
    finalMatchday: FINAL_MATCHDAY,
    managers: compactManagers,
  };

  const prompt = [
    'Du schreibst sehr kompakte, persönliche deutsche Weekly-Notizen für Kickbase-Manager (Du-Anrede).',
    'Erfinde KEINE Fakten oder Zahlen. Nutze ausschließlich die übergebenen Daten.',
    'WICHTIG: Nenne bei der Platzierung NUR "Platz X" – NICHT "von 9", NICHT "von 8" und NICHT den Liganamen (Liga 1/2/3).',
    'Für jeden Manager:',
    '- matchdayNote: 2 knackige Sätze NUR zu seinem eigenen Spieltag: geholte Punkte vs. erwartete Punkte (xP), bester Scorer sowie wer übertroffen hat bzw. unter Erwartung blieb.',
    '- standingsNote: 1-2 knackige Sätze zur Tabellensituation (Abstand zur Spitze/Konkurrenz) und den Chancen bis zum Winterpausen-Finale am 14. Spieltag.',
    'Antworte ausschließlich als valides JSON:',
    '{"managers":{"<id>":{"matchdayNote":"...","standingsNote":"..."}}}',
    '',
    'FAKTEN:',
    JSON.stringify(facts),
  ].join('\n');

  try {
    const tried = new Set();
    const queue = [...initialCandidates];
    let discovered = false;
    let parsed = null;
    let usedModel = null;
    let lastErr = null;

    while (queue.length > 0) {
      const model = queue.shift();
      if (!model || tried.has(model)) continue;
      tried.add(model);

      try {
        parsed = await callGeminiJsonModel(model, apiKey, prompt);
        usedModel = model;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`Gemini-Modell "${model}" fehlgeschlagen: ${err.message}`);
        // Bei 401/403 (ungueltiger Key / fehlende Berechtigung) bringen weitere Modelle nichts
        if (err.status === 401 || err.status === 403) break;
        if (queue.length === 0 && !discovered) {
          discovered = true;
          const liveModels = await discoverGeminiFlashModels(apiKey);
          for (const m of liveModels) {
            if (!tried.has(m)) queue.push(m);
          }
          if (queue.length > 0) {
            console.log(`Dynamisch verfuegbare Gemini-Flash-Modelle gefunden: ${queue.slice(0, 5).join(', ')}`);
          }
        }
      }
    }

    if (!parsed || !usedModel) {
      throw lastErr || new Error('Kein verfuegbares Gemini-Modell gefunden');
    }

    if (parsed.managers && typeof parsed.managers === 'object') {
      for (const [id, notes] of Object.entries(parsed.managers)) {
        if (!byManagerId[id]) continue;
        if (notes?.matchdayNote) byManagerId[id].matchday.note = String(notes.matchdayNote);
        if (notes?.standingsNote && byManagerId[id].standings) byManagerId[id].standings.note = String(notes.standingsNote);
        if (notes?.outlookNote) byManagerId[id].outlook.note = String(notes.outlookNote);
      }
    }

    console.log(`Personalisierte Gemini-Notizen erfolgreich generiert (${usedModel}).`);
    return {
      hasAiCommentary: true,
      formSummary: parsed.formSummary ? String(parsed.formSummary) : buildDeterministicFormSummary(formRadar),
    };
  } catch (err) {
    console.warn('Gemini-Aufruf fehlgeschlagen, nutze deterministischen Fallback:', err.message);
    return { hasAiCommentary: false, formSummary: buildDeterministicFormSummary(formRadar) };
  }
}

function buildDeterministicFormSummary(formRadar) {
  const hot = formRadar.hotTeams || [];
  if (hot.length === 0) return 'Aktuelle Form- und Spielplan-Auswertung für die kommenden Spieltage.';
  const top = hot[0];
  const second = hot[1];
  const parts = [];
  if (top.rank != null) {
    parts.push(
      `Auf Basis von Tabelle und 5-Spiele-Form sticht vor allem ${top.team} (Platz ${top.rank}, ${top.formPoints}/15 Pkt zuletzt) mit einem machbaren Programm heraus.`
    );
  }
  if (second?.rank != null) {
    parts.push(
      `Auch ${second.team} (Platz ${second.rank}, Form ${second.formString}) bietet gute Chancen auf stabile Kickbase-Punkte.`
    );
  }
  return parts.join(' ');
}

async function main() {
  const dataJson = readJsonSafe(path.join(PUBLIC_DIR, 'data.json'));
  if (!dataJson) {
    console.error('frontend/public/data.json fehlt - Abbruch.');
    process.exit(1);
  }

  const mdArg = process.argv.find((a) => a.startsWith('--matchday='));
  const overrideMd = mdArg ? parseInt(mdArg.split('=')[1], 10) : null;
  const matchday = Number.isFinite(overrideMd) && overrideMd > 0 ? overrideMd : (dataJson.matchday || 0);

  const historicalSpieltage = loadHistoricalSpieltage(matchday);
  const effectiveDataJson =
    (overrideMd && historicalSpieltage.get(matchday))
      ? historicalSpieltage.get(matchday)
      : dataJson;

  const startelfJson = readJsonSafe(path.join(HISTORY_DIR, `startelf-md${matchday}.json`));
  const preKickoffJson = readJsonSafe(path.join(HISTORY_DIR, 'kickoff-squads', `md${matchday}.json`), null);
  const managerRatings = readJsonSafe(path.join(HISTORY_DIR, 'manager-ratings.json'), {});
  const mvHistory = readJsonSafe(path.join(PUBLIC_DIR, 'player-history.json'), {});
  const transfersRaw = readJsonSafe(path.join(HISTORY_DIR, 'transfers.json'), []);
  const allPlayersRaw = readJsonSafe(path.join(HISTORY_DIR, 'all_players.json'), []);
  const advisorData = readJsonSafe(path.join(PUBLIC_DIR, 'advisor-data.json'), {});
  const spielplan = readJsonSafe(path.join(PUBLIC_DIR, 'bundesliga-spielplan.json'), {});
  const techAccounts = loadTechnicalAccounts();

  const { map: catalogMap, teamLogos } = buildCatalogMap(allPlayersRaw);

  const dataTs = Date.parse(effectiveDataJson.timestamp || dataJson.timestamp || '') || Date.now();
  const fallbackRefDate = new Date(dataTs);
  const transferWindow = resolveFridayTransferWindow(allPlayersRaw, spielplan, matchday, fallbackRefDate);
  const seasonYear = getBundesligaSeasonYear(spielplan, transferWindow.end);

  const estimatePlayerXp = buildPreMatchdayXpEvaluator(
    allPlayersRaw,
    catalogMap,
    mvHistory,
    preKickoffJson?.playerPreKickoff || null,
    matchday,
    transferWindow.end,
  );

  const blData = await fetchOpenLigaFormAndTable(seasonYear);
  const formRadar = buildFormAndScheduleRadar(spielplan, blData, advisorData?.players || [], catalogMap, matchday);
  const { managersList, byManagerId } = buildPersonalizedManagers(
    effectiveDataJson,
    startelfJson,
    transfersRaw,
    advisorData,
    catalogMap,
    formRadar,
    techAccounts,
    transferWindow,
    estimatePlayerXp,
    matchday,
    historicalSpieltage,
    managerRatings,
  );

  const { hasAiCommentary, formSummary } = await maybeEnhanceWithGemini(byManagerId, formRadar, matchday);

  const existing = readJsonSafe(OUTPUT_PATH, null);
  const existingSameSlug = Array.isArray(existing?.editions)
    ? existing.editions.find((e) => e && e.slug === `weekly-st-${matchday}`)
    : null;
  const refDateForEdition =
    overrideMd && existingSameSlug?.date
      ? new Date(`${existingSameSlug.date}T12:00:00Z`)
      : fallbackRefDate;

  const isoWeek = getIsoWeekNumber(refDateForEdition);
  const nextMds = formRadar.upcomingMatchdays.map((m) => m.number);
  const slug = `weekly-st-${matchday}`;
  const isoDate = refDateForEdition.toISOString().slice(0, 10);

  const newEdition = {
    slug,
    category: 'weekly',
    date: isoDate,
    matchday,
    nextMatchday: nextMds[0] || matchday + 1,
    isoWeek,
    kicker: `DEIN WEEKLY · KW ${isoWeek}`,
    title: `Dein Weekly zu Spieltag ${matchday}`,
    subtitle: 'Spieltag im xP-Check, Tabellensituation bis zum Finale (ST 14), Transfers sowie Kader- und Markt-Check.',
    author: 'Ligasystem Weekly',
    edition: `KW ${isoWeek} · ST ${matchday}`,
    readTimeMin: 2,
    image: '/feed-images/weekly-cover.svg',
    generatedAt: new Date().toISOString(),
    advisorGeneratedAt: advisorData?.generatedAt || null,
    transferWindow: {
      start: transferWindow.startIso,
      end: transferWindow.endIso,
      label: transferWindow.label,
    },
    hasAiCommentary,
    formSummary,
    teamLogos,
    managers: managersList,
    formRadar: {
      hasRealTable: formRadar.hasRealTable,
      upcomingMatchdays: formRadar.upcomingMatchdays,
      hotTeams: formRadar.hotTeams,
      toughTeams: formRadar.toughTeams,
    },
    byManagerId,
  };

  // Bestehende aeltere Ausgaben im Archiv erhalten (gleichen Slug aktualisieren)
  const prevEditions = Array.isArray(existing?.editions)
    ? existing.editions.filter((e) => e && e.slug && e.slug !== slug)
    : [];

  const editions = [newEdition, ...prevEditions]
    .sort((a, b) => (b.matchday || 0) - (a.matchday || 0))
    .slice(0, MAX_STORED_EDITIONS);

  const output = {
    version: 2,
    updatedAt: new Date().toISOString(),
    editions,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output), 'utf8');
  console.log(`Weekly Summary (v2) gespeichert: ${OUTPUT_PATH}`);
  console.log(`  Ausgabe: ${newEdition.title} (${newEdition.slug}), Ausgaben im Archiv: ${editions.length}`);
  console.log(`  Transfer-Fenster: ${transferWindow.label} (${transferWindow.startIso} -> ${transferWindow.endIso})`);
  console.log(`  OpenLigaDB Tabelle & Form: ${formRadar.hasRealTable ? 'aktiv' : 'Fallback'}`);
  console.log(`  Top Form+Spielplan: ${formRadar.hotTeams.map((t) => `${t.team} (#${t.rank}, ${t.formString})`).join(', ')}`);
  console.log(`  Knackiges Programm: ${formRadar.toughTeams.map((t) => `${t.team} (#${t.rank}, ${t.formString})`).join(', ')}`);
}

main().catch((err) => {
  console.error('Fehler beim Generieren der Weekly Summary:', err);
  process.exit(1);
});
