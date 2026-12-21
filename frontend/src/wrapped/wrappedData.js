// ============================================================================
// Hinrunde Wrapped – Daten-Aggregator & Manager-Persona-Engine
//
// Liest ausschliesslich die ohnehin vorhandenen oeffentlichen JSON-Daten
// (/data.json, /history/index.json, /history/spieltag-*.json,
// /history/startelf-md*.json, /history/manager-ratings.json,
// /history/transfers.json, /history/players-lite.json, /pokal-data.json).
//
// Skaliert automatisch mit jedem neuen Spieltag bis zum Hinrunden-Finale (ST 14).
// ============================================================================

const HINRUNDE_TARGET_MATCHDAYS = 14;
const WRAPPED_DATA_BASE = '/archive/season-1-26-27';

const LEAGUE_META = {
  'LIGA 1': { short: 'L1', color: '#4ba6ff', gradient: 'from-[#4ba6ff] to-[#2563eb]' },
  'LIGA 2': { short: 'L2', color: '#ff5c3e', gradient: 'from-[#ff5c3e] to-[#f97316]' },
  'LIGA 3': { short: 'L3', color: '#22c55e', gradient: 'from-[#22c55e] to-[#10b981]' },
};

const POS_LABELS = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };
const POS_FULL = { 1: 'TORWART', 2: 'ABWEHR', 3: 'MITTELFELD', 4: 'STURM' };

const ATTR_META = {
  kad: { key: 'kad', label: 'KAD', full: 'Kaderstärke', desc: 'Erwartete Startelf-Qualität (xP)' },
  pkt: { key: 'pkt', label: 'PKT', full: 'Punkte', desc: 'Tatsächliche Punktausbeute' },
  pro: { key: 'pro', label: 'PRO', full: 'Trading-Profit', desc: 'Gewichteter Transfergewinn' },
  dis: { key: 'dis', label: 'DIS', full: 'Disziplin', desc: 'Aufstellungs-Sicherheit & Budget' },
  kon: { key: 'kon', label: 'KON', full: 'Konstanz', desc: 'Verlässlichkeit ohne Ausreißer nach unten' },
  eff: { key: 'eff', label: 'EFF', full: 'Effizienz', desc: 'Trefferquote & Gewinn pro Trade' },
};

let cachedBundlePromise = null;

export const parseGermanInt = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val).replace(/\./g, '').replace(/[^\d-]/g, '');
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
};

export const formatPoints = (val) => {
  const n = Math.round(Number(val) || 0);
  return n.toLocaleString('de-DE');
};

export const formatMoneyShort = (val, { signed = false } = {}) => {
  const n = Number(val) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : signed && n > 0 ? '+' : '';
  if (abs >= 1_000_000) {
    const mio = abs / 1_000_000;
    return `${sign}${mio.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio. €`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000).toLocaleString('de-DE')}k €`;
  }
  return `${sign}${Math.round(abs).toLocaleString('de-DE')} €`;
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

export function loadWrappedBundle({ forceRefresh = false } = {}) {
  if (cachedBundlePromise && !forceRefresh) return cachedBundlePromise;

  cachedBundlePromise = (async () => {
    const [data, historyIndex, ratings, transfers, playersLite, pokal] = await Promise.all([
      safeFetchJson(`${WRAPPED_DATA_BASE}/data.json`, null),
      safeFetchJson(`${WRAPPED_DATA_BASE}/history/index.json`, { matchdays: [] }),
      safeFetchJson(`${WRAPPED_DATA_BASE}/history/manager-ratings.json`, {}),
      safeFetchJson(`${WRAPPED_DATA_BASE}/history/transfers.json`, []),
      safeFetchJson(`${WRAPPED_DATA_BASE}/history/players-lite.json`, { players: {} }),
      safeFetchJson(`${WRAPPED_DATA_BASE}/pokal-data.json`, null),
    ]);

    const rawDays = Array.isArray(historyIndex?.matchdays) ? historyIndex.matchdays : [];
    const matchdays = [...rawDays]
      .map(Number)
      .filter((d) => Number.isFinite(d) && d >= 1 && d <= HINRUNDE_TARGET_MATCHDAYS)
      .sort((a, b) => a - b);

    const [spieltageList, startelfList] = await Promise.all([
      Promise.all(matchdays.map((md) => safeFetchJson(`${WRAPPED_DATA_BASE}/history/spieltag-${md}.json`, null))),
      Promise.all(matchdays.map((md) => safeFetchJson(`${WRAPPED_DATA_BASE}/history/startelf-md${md}.json`, null))),
    ]);

    const spieltageByMd = {};
    const startelfByMd = {};
    matchdays.forEach((md, idx) => {
      if (spieltageList[idx]) spieltageByMd[md] = spieltageList[idx];
      if (startelfList[idx]) startelfByMd[md] = startelfList[idx];
    });

    const playersById = {};
    const rawPlayers = playersLite?.players || playersLite || {};
    if (Array.isArray(rawPlayers)) {
      rawPlayers.forEach((p) => {
        if (p?.i) playersById[String(p.i)] = p;
      });
    } else if (rawPlayers && typeof rawPlayers === 'object') {
      Object.entries(rawPlayers).forEach(([k, p]) => {
        if (p && typeof p === 'object') playersById[String(p.i || k)] = p;
      });
    }

    return {
      data,
      matchdays,
      spieltageByMd,
      startelfByMd,
      ratings: ratings || {},
      transfers: Array.isArray(transfers) ? transfers : [],
      playersById,
      pokal,
    };
  })();

  return cachedBundlePromise;
}

const getBerlinHour = (isoStr) => {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('de-DE', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const h = Number(parts.find((p) => p.type === 'hour')?.value);
    return Number.isFinite(h) ? h % 24 : d.getHours();
  } catch {
    return d.getHours();
  }
};

const getBerlinDayKey = (isoStr) => {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('de-DE', {
      timeZone: 'Europe/Berlin',
      day: '2-digit',
      month: '2-digit',
    }).format(d);
  } catch {
    return isoStr.slice(0, 10);
  }
};

const describeTradingHour = (hour) => {
  if (hour === null || hour === undefined) return { title: 'Markt-Beobachter', window: '—' };
  const hStr = `${String(hour).padStart(2, '0')}:00 Uhr`;
  if (hour === 22 || hour === 23) return { title: 'Marktwert-Update-Jäger', window: hStr };
  if (hour >= 0 && hour <= 5) return { title: 'Nachteule am Transfermarkt', window: hStr };
  if (hour >= 6 && hour <= 9) return { title: 'Frühschicht-Scout', window: hStr };
  if (hour >= 10 && hour <= 13) return { title: 'Bürozeit-Dealer', window: hStr };
  if (hour >= 14 && hour <= 17) return { title: 'Nachmittags-Broker', window: hStr };
  return { title: 'Prime-Time-Trader', window: hStr };
};

const parsePokalForManager = (pokal, managerName) => {
  if (!pokal || !managerName) {
    return {
      participated: false,
      rounds: [],
      furthestRound: null,
      isStillAlive: false,
      winsCount: 0,
      closestWin: null,
      highestScore: null,
      eliminatedBy: null,
    };
  }

  const norm = (s) => String(s || '').trim().toLowerCase();
  const target = norm(managerName);

  const stageSpecs = [
    { key: 'r32', label: 'Sechzehntelfinale', short: 'R32', matchday: pokal?.meta?.roundSchedule?.Sechzehntelfinale?.matchday || 5, lists: ['roundOf32Left', 'roundOf32Right'] },
    { key: 'r16', label: 'Achtelfinale', short: 'AF', matchday: pokal?.meta?.roundSchedule?.Achtelfinale?.matchday || 8, lists: ['roundOf16Left', 'roundOf16Right'] },
    { key: 'qf', label: 'Viertelfinale', short: 'VF', matchday: pokal?.meta?.roundSchedule?.Viertelfinale?.matchday || 10, lists: ['quarterFinalsLeft', 'quarterFinalsRight'] },
    { key: 'sf', label: 'Halbfinale', short: 'HF', matchday: pokal?.meta?.roundSchedule?.Halbfinale?.matchday || 12, lists: ['semiFinalsLeft', 'semiFinalsRight'] },
    { key: 'f', label: 'Finale', short: 'FIN', matchday: pokal?.meta?.roundSchedule?.Finale?.matchday || 14, lists: ['final'] },
  ];

  const rounds = [];
  for (const stage of stageSpecs) {
    const matches = stage.lists.flatMap((l) => (Array.isArray(pokal[l]) ? pokal[l] : []));
    const match = matches.find((m) => norm(m.p1) === target || norm(m.p2) === target);
    if (!match) continue;

    const isP1 = norm(match.p1) === target;
    const opponent = isP1 ? match.p2 : match.p1;
    const myScore = isP1 ? match.score1 : match.score2;
    const oppScore = isP1 ? match.score2 : match.score1;
    const pending = match.winner === null || match.winner === undefined;
    const won = pending ? null : (isP1 ? match.winner === 1 : match.winner === 2);

    rounds.push({
      key: stage.key,
      label: stage.label,
      short: stage.short,
      matchday: stage.matchday,
      opponent,
      myScore,
      oppScore,
      won,
      pending,
      isBye: Boolean(match.isBye),
      walkover: Boolean(match.walkover),
      margin: !pending && !match.isBye && myScore != null && oppScore != null ? myScore - oppScore : null,
    });
  }

  const playedRounds = rounds.filter((r) => !r.pending && !r.isBye);
  const wins = rounds.filter((r) => r.won === true && !r.isBye);
  const lastRound = rounds[rounds.length - 1] || null;
  const isStillAlive = Boolean(lastRound && (lastRound.pending || (lastRound.key === 'f' && lastRound.won === true)));
  const isChampion = Boolean(lastRound && lastRound.key === 'f' && lastRound.won === true);

  let closestWin = null;
  wins.forEach((r) => {
    if (r.walkover || r.margin == null || r.margin <= 0) return;
    if (!closestWin || r.margin < closestWin.margin) closestWin = r;
  });

  let highestScore = null;
  playedRounds.forEach((r) => {
    if (r.myScore == null) return;
    if (!highestScore || r.myScore > highestScore.myScore) highestScore = r;
  });

  const lostRound = rounds.find((r) => r.won === false) || null;

  return {
    participated: rounds.length > 0,
    rounds,
    furthestRound: lastRound?.label || null,
    isStillAlive,
    isChampion,
    winsCount: wins.length,
    totalAdvanced: rounds.filter((r) => r.won === true).length,
    closestWin,
    highestScore,
    eliminatedBy: lostRound ? { opponent: lostRound.opponent, round: lostRound.label, myScore: lostRound.myScore, oppScore: lostRound.oppScore } : null,
  };
};

const determinePersona = ({ rating, rank, leagueName, xpDelta, transfersCount, matchdayStd, avgPoints, pokal }) => {
  const kad = rating?.kad ?? 50;
  const pkt = rating?.pkt ?? 50;
  const pro = rating?.pro ?? 50;
  const dis = rating?.dis ?? 50;
  const kon = rating?.kon ?? 50;
  const eff = rating?.eff ?? 50;
  const ovp = rating?.ovp ?? 50;
  const akt = rating?.akt ?? 50;

  const proRank = rating?.calculation?.pro?.leagueRank ?? 9;
  const ovpRank = rating?.calculation?.ovp?.leagueRank ?? 9;
  const konRank = rating?.calculation?.kon?.leagueRank ?? 9;
  const kadRank = rating?.calculation?.kad?.leagueRank ?? 9;

  // Prioritized archetype matching with rich, punchy German copy
  if (rank === 1 && pkt >= 85) {
    return {
      id: 'dominator',
      title: 'Der Spitzenreiter',
      badge: 'TABELLENFÜHRER',
      tagline: `Auf Platz 1 in ${leagueName} – an dir führt kein Weg vorbei.`,
      description: `Mit ${formatPoints(avgPoints)} Punkten im Schnitt hast du die Hinrunde dominiert und den Takt für die gesamte Liga vorgegeben.`,
      accent: '#f4c542',
      traits: ['Konstanter Druck', 'Tabellen-Boss', 'Titelkurs'],
    };
  }

  if (xpDelta >= 900 && pkt >= 72) {
    return {
      id: 'clinical_finisher',
      title: 'Der Überperformer',
      badge: 'CLUTCH-FAKTOR',
      tagline: 'Andere reden über Expected Points – du holst einfach die echten.',
      description: `Sagenhafte +${formatPoints(xpDelta)} Punkte über Erwartung! Deine Startelf liefert genau dann ab, wenn es drauf ankommt.`,
      accent: '#34d399',
      traits: ['Goldenes Händchen', 'Big-Game-Nerven', 'Maximale Ausbeute'],
    };
  }

  if (proRank === 1 || (pro >= 88 && eff >= 84)) {
    return {
      id: 'wolf',
      title: 'Der Wolf von Kickbase',
      badge: 'TRADING-SHARK',
      tagline: 'Während andere noch überlegen, hast du schon den Gewinn eingetütet.',
      description: `Platz ${proRank} beim Trading-Profit und ${eff} Punkte in Effizienz: Du liest Marktwerte wie eine Börsen-App und machst aus jeder Bewegung Cash.`,
      accent: '#22d3ee',
      traits: ['Marktwert-Instinkt', 'Profit-Maschine', 'Smart Exits'],
    };
  }

  if (xpDelta <= -450 && kad >= 72) {
    return {
      id: 'unlucky_architect',
      title: 'Der Pech-Stratege',
      badge: 'xP-PECHVOGEL',
      tagline: 'Dein Kader war stärker als die Tabelle je zeigen konnte.',
      description: `Starke ${kad} Kader-Punkte auf dem Papier, aber ${formatPoints(Math.abs(xpDelta))} Punkte unter Erwartung. Wenn die Varianz dreht, bist du brandgefährlich.`,
      accent: '#818cf8',
      traits: ['Starker Prozess', 'xP-Monster', 'Rückrunden-Geheimtipp'],
    };
  }

  if (pokal?.isStillAlive && pokal?.winsCount >= 2) {
    return {
      id: 'cup_fighter',
      title: 'Der Pokal-Schreck',
      badge: 'K.-O.-SPEZIALIST',
      tagline: 'K.-o.-Abende sind deine Bühne – Nerven wie Drahtseile.',
      description: `Im Pokal bis ins ${pokal.furthestRound} durchmarschiert! Wenn ein einziger Spieltag über Alles entscheidet, läufst du zur Höchstform auf.`,
      accent: '#a855f7',
      traits: ['Arena-Mentalität', 'K.-o.-Killer', 'Turnier-Vibes'],
    };
  }

  if (kon >= 86 || (konRank <= 2 && dis >= 80)) {
    return {
      id: 'clockwork',
      title: 'Das Schweizer Uhrwerk',
      badge: 'MR. KONSTANZ',
      tagline: 'Kein Drama, keine Abstürze – einfach Woche für Woche abliefern.',
      description: `Konstanz-Score ${kon} und Disziplin ${dis}: Auf dein Team ist Verlass. Während andere Achterbahn fahren, sammelst du eiskalt Punkte.`,
      accent: '#4ba6ff',
      traits: ['Fels in der Brandung', 'Hoher Floor', 'Null Panik'],
    };
  }

  if (ovp >= 90 || ovpRank === 1) {
    return {
      id: 'bargain_hunter',
      title: 'Der Schnäppchen-Jäger',
      badge: 'OVERPAY-MINIMALIST',
      tagline: 'Kein Cent zu viel – deine Gebote sind chirurgisch präzise.',
      description: `Mit einem Overpay-Score von ${ovp} (Platz ${ovpRank} in der Liga) zahlst du nie drauf und schlägst exakt zum richtigen Preis zu.`,
      accent: '#10b981',
      traits: ['Kühler Kopf', 'Präzisions-Gebote', 'Budget-Disziplin'],
    };
  }

  if (kad >= 82 || kadRank <= 2) {
    return {
      id: 'architect',
      title: 'Der Kader-Architekt',
      badge: 'STARTELF-BAUMEISTER',
      tagline: 'Elf Starter, klare Struktur – gebaut für die lange Distanz.',
      description: `Mit Kader-Rating ${kad} (Platz ${kadRank} in ${leagueName}) steht dein Grundgerüst bombenfest. Qualität setzt sich über die Saison durch.`,
      accent: '#38bdf8',
      traits: ['Top-Startelf', 'Kader-Tiefe', 'Langfrist-Plan'],
    };
  }

  if (akt >= 85 || transfersCount >= 180) {
    return {
      id: 'hyper_trader',
      title: 'Der Transfer-Wirbelwind',
      badge: 'DAUER-ONLINE',
      tagline: 'Dein Transfermarkt schläft nie – kein Spieler ist sicher.',
      description: `${transfersCount} Transaktionen in einer Hinrunde! Du hältst die Liga auf Trab, rotierst schneller als jeder Bundesliga-Trainer und bist immer wach.`,
      accent: '#ff5c3e',
      traits: ['Maximale Aktivität', 'Immer am Markt', 'Tempo-Manager'],
    };
  }

  if (xpDelta >= 450 && pkt >= 65) {
    return {
      id: 'clinical_finisher',
      title: 'Der Überperformer',
      badge: 'CLUTCH-FAKTOR',
      tagline: 'Andere reden über Expected Points – du holst einfach die echten.',
      description: `Starke +${formatPoints(xpDelta)} Punkte über Erwartung! Deine Startelf liefert genau dann ab, wenn es drauf ankommt.`,
      accent: '#34d399',
      traits: ['Goldenes Händchen', 'Big-Game-Nerven', 'Maximale Ausbeute'],
    };
  }

  if (matchdayStd >= 230) {
    return {
      id: 'rollercoaster',
      title: 'Der Achterbahn-Kapitän',
      badge: 'ALLES ODER NICHTS',
      tagline: 'Langweilige Spieltage? Kennst du nicht.',
      description: 'Zwischen Weltklasse-Ausreißern und wilden Rückschlägen sorgst du für das größte Entertainment der Liga – bei dir ist jeder Spieltag ein Thriller.',
      accent: '#f59e0b',
      traits: ['Hohe Decke', 'Showtime-Faktor', 'Unberechenbar'],
    };
  }

  return {
    id: 'allrounder',
    title: 'Der Liga-Allrounder',
    badge: 'SOLIDER STRATEGE',
    tagline: 'Keine Baustelle, überall im Spiel – bereit für den Rückrunden-Angriff.',
    description: `Mit einem Gesamt-Rating von ${rating?.score ?? '—'} hältst du in ${leagueName} alle Fäden zusammen und hast eine starke Basis für die zweite Saisonhälfte.`,
    accent: '#ff5c3e',
    traits: ['Ausgeglichen', 'Lernkurve', 'Rückrunden-Potenzial'],
  };
};

export function buildManagerWrapped(bundle, managerId) {
  if (!bundle?.data?.leagues) return null;
  const targetId = String(managerId);

  // Flatten all managers across all leagues to compute overall ranking
  const allManagers = [];
  let foundUser = null;
  let foundLeague = null;

  for (const league of bundle.data.leagues) {
    for (const u of league.users || []) {
      const pts = parseGermanInt(u.points);
      allManagers.push({
        id: String(u.id),
        name: u.name,
        leagueName: league.name,
        points: pts,
        rank: u.rank,
      });
      if (String(u.id) === targetId) {
        foundUser = u;
        foundLeague = league;
      }
    }
  }

  if (!foundUser || !foundLeague) return null;

  allManagers.sort((a, b) => b.points - a.points);
  const overallIndex = allManagers.findIndex((m) => m.id === targetId);
  const overallRank = overallIndex >= 0 ? overallIndex + 1 : allManagers.length;
  const overallTotal = allManagers.length;
  const topPercent = Math.max(1, Math.round((overallRank / Math.max(1, overallTotal)) * 100));

  const leagueMeta = LEAGUE_META[foundLeague.name] || {
    short: 'L',
    color: foundLeague.color || '#4ba6ff',
    gradient: 'from-[#4ba6ff] to-[#2563eb]',
  };

  const rating = bundle.ratings?.[targetId] || null;
  const kadBreakdownByMd = {};
  (rating?.calculation?.kad?.matchdayBreakdown || []).forEach((row) => {
    kadBreakdownByMd[Number(row.day)] = row;
  });

  // 1. Per-Matchday progression + Player stats across starting XIs
  const matchdayRows = [];
  const playerMap = new Map();
  const clubMap = new Map();
  let singleGameHero = null;
  let mvpMoments250 = 0;

  for (const md of bundle.matchdays) {
    const stData = bundle.spieltageByMd[md];
    const stLeague = stData?.leagues?.find((l) => l.name === foundLeague.name);
    const stUsers = stLeague?.users || [];
    const stMe = stUsers.find((u) => String(u.id) === targetId);

    const mdPointsList = stUsers.map((u) => parseGermanInt(u.pointsMatchday));
    const leagueAvg = mdPointsList.length > 0
      ? Math.round(mdPointsList.reduce((acc, v) => acc + v, 0) / mdPointsList.length)
      : 0;
    const maxMdPoints = mdPointsList.length > 0 ? Math.max(...mdPointsList) : 0;

    const lineupEntry = bundle.startelfByMd[md]?.managers?.[targetId];
    const lineup = Array.isArray(lineupEntry?.lineup) ? lineupEntry.lineup : [];

    let mdPts = stMe ? parseGermanInt(stMe.pointsMatchday) : (lineupEntry?.pointsMatchday ?? 0);
    const totalPts = stMe ? parseGermanInt(stMe.points) : 0;
    const mdRank = stMe?.rank ?? null;

    // Track per-player & per-club contributions
    let bestPlayerThisMd = null;
    for (const p of lineup) {
      if (!p?.id) continue;
      const pid = String(p.id);
      const pts = Number(p.points) || 0;
      const meta = bundle.playersById[pid];
      const fullName = p.name || (meta ? `${meta.fn || ''} ${meta.ln || meta.n || ''}`.trim() : 'Unbekannt');
      const lastName = p.lastName || meta?.ln || fullName;
      const imagePath = p.imagePath || meta?.pim || '';
      const teamImagePath = meta?.tim || '';
      const teamName = (p.teamName && p.teamName !== 'Unknown') ? p.teamName : (meta?.tn || '');
      const position = p.position || meta?.pos || 0;

      if (!bestPlayerThisMd || pts > bestPlayerThisMd.points) {
        bestPlayerThisMd = { id: pid, name: fullName, lastName, points: pts, imagePath, teamName, position };
      }

      if (pts >= 250) mvpMoments250 += 1;

      if (!singleGameHero || pts > singleGameHero.points) {
        singleGameHero = {
          id: pid,
          name: fullName,
          lastName,
          points: pts,
          day: md,
          imagePath,
          teamName,
          position,
        };
      }

      const prev = playerMap.get(pid) || {
        id: pid,
        name: fullName,
        lastName,
        teamName,
        teamImagePath,
        position,
        positionLabel: POS_LABELS[position] || '—',
        positionFull: POS_FULL[position] || 'SPIELER',
        imagePath,
        totalPoints: 0,
        starts: 0,
        bestPoints: -9999,
        bestDay: md,
      };
      prev.totalPoints += pts;
      prev.starts += 1;
      if (pts > prev.bestPoints) {
        prev.bestPoints = pts;
        prev.bestDay = md;
      }
      if (!prev.imagePath && imagePath) prev.imagePath = imagePath;
      if (!prev.teamImagePath && teamImagePath) prev.teamImagePath = teamImagePath;
      if (!prev.teamName && teamName) prev.teamName = teamName;
      playerMap.set(pid, prev);

      if (teamName) {
        const cPrev = clubMap.get(teamName) || { teamName, starts: 0, totalPoints: 0 };
        cPrev.starts += 1;
        cPrev.totalPoints += pts;
        clubMap.set(teamName, cPrev);
      }
    }

    const kadDay = kadBreakdownByMd[md];
    const expectedPoints = kadDay?.expectedPoints ?? null;
    if (!stMe && kadDay?.actualPoints != null) {
      mdPts = kadDay.actualPoints;
    }

    matchdayRows.push({
      day: md,
      points: mdPts,
      totalPoints: totalPts,
      rank: mdRank,
      leagueAvg,
      deltaVsAvg: mdPts - leagueAvg,
      isWin: stMe != null && mdPts === maxMdPoints && maxMdPoints > 0,
      is1000Plus: mdPts >= 1000,
      expectedPoints,
      xpDelta: expectedPoints != null ? mdPts - expectedPoints : null,
      lineupSize: kadDay?.lineupSize ?? lineup.length,
      missingSlots: kadDay?.missingSlots ?? 0,
      isNegativeBudgetDay: Boolean(kadDay?.isNegativeBudgetDay),
      bestPlayer: bestPlayerThisMd,
    });
  }

  const playedDays = matchdayRows.length;
  const totalPoints = parseGermanInt(foundUser.points);
  const avgPoints = playedDays > 0 ? Math.round(totalPoints / playedDays) : 0;

  let bestMatchday = null;
  let worstMatchday = null;
  let matchdayWins = 0;
  let matchdays1000Plus = 0;
  let peakRank = 99;
  let startRank = matchdayRows[0]?.rank ?? foundUser.rank;
  let biggestClimb = { gain: 0, fromRank: null, toRank: null, day: null };

  matchdayRows.forEach((row, idx) => {
    if (!bestMatchday || row.points > bestMatchday.points) bestMatchday = row;
    if (!worstMatchday || row.points < worstMatchday.points) worstMatchday = row;
    if (row.isWin) matchdayWins += 1;
    if (row.is1000Plus) matchdays1000Plus += 1;
    if (row.rank != null && row.rank < peakRank) peakRank = row.rank;
    if (idx > 0 && row.rank != null && matchdayRows[idx - 1].rank != null) {
      const gain = matchdayRows[idx - 1].rank - row.rank;
      if (gain > biggestClimb.gain) {
        biggestClimb = { gain, fromRank: matchdayRows[idx - 1].rank, toRank: row.rank, day: row.day };
      }
    }
  });
  if (peakRank === 99) peakRank = foundUser.rank;

  // Compute points std deviation
  const meanPts = playedDays > 0
    ? matchdayRows.reduce((s, r) => s + r.points, 0) / playedDays
    : 0;
  const matchdayStd = playedDays > 1
    ? Math.round(Math.sqrt(matchdayRows.reduce((s, r) => s + (r.points - meanPts) ** 2, 0) / playedDays))
    : 0;

  // 2. Top Players & Club DNA
  const allPlayersUsed = [...playerMap.values()].map((p) => ({
    ...p,
    avgPoints: p.starts > 0 ? Math.round(p.totalPoints / p.starts) : 0,
  }));

  const topPlayers = [...allPlayersUsed]
    .sort((a, b) => b.totalPoints - a.totalPoints || b.starts - a.starts)
    .slice(0, 5);

  const ironman = [...allPlayersUsed]
    .sort((a, b) => b.starts - a.starts || b.totalPoints - a.totalPoints)[0] || null;

  const totalStarts = allPlayersUsed.reduce((s, p) => s + p.starts, 0);
  const favoriteClubRaw = [...clubMap.values()].sort((a, b) => b.starts - a.starts || b.totalPoints - a.totalPoints)[0] || null;
  const favoriteClub = favoriteClubRaw
    ? { ...favoriteClubRaw, sharePct: totalStarts > 0 ? Math.round((favoriteClubRaw.starts / totalStarts) * 100) : 0 }
    : null;

  // 3. Transfers Analysis
  const normName = String(foundUser.name || '').trim().toLowerCase();
  const myBuys = [];
  const mySells = [];
  const hourHistogram = new Array(24).fill(0);
  const dayCounter = new Map();
  const partnerCounter = new Map();

  for (const t of bundle.transfers) {
    const isBuyer = t.buyerName && String(t.buyerName).trim().toLowerCase() === normName;
    const isSeller = t.sellerName && String(t.sellerName).trim().toLowerCase() === normName;
    if (!isBuyer && !isSeller) continue;

    if (isBuyer) myBuys.push(t);
    if (isSeller) mySells.push(t);

    const h = getBerlinHour(t.date);
    if (h != null) hourHistogram[h] += 1;

    const dk = getBerlinDayKey(t.date);
    if (dk) dayCounter.set(dk, (dayCounter.get(dk) || 0) + 1);

    // P2P deal partner tracking
    if (t.buyerName && t.sellerName) {
      const partner = isBuyer ? t.sellerName : t.buyerName;
      if (partner && String(partner).trim().toLowerCase() !== normName) {
        const cur = partnerCounter.get(partner) || { name: partner, count: 0, volume: 0 };
        cur.count += 1;
        cur.volume += Number(t.price) || 0;
        partnerCounter.set(partner, cur);
      }
    }
  }

  const enrichTransfer = (t) => {
    if (!t) return null;
    const meta = bundle.playersById[String(t.playerId)];
    return {
      playerId: String(t.playerId || ''),
      playerName: t.playerName || (meta ? `${meta.fn || ''} ${meta.ln || meta.n || ''}`.trim() : 'Unbekannt'),
      price: Number(t.price) || 0,
      date: t.date,
      dateLabel: getBerlinDayKey(t.date) || '',
      imagePath: meta?.pim || '',
      teamImagePath: meta?.tim || '',
      teamName: meta?.tn || '',
      positionLabel: POS_LABELS[meta?.pos] || '',
      partner: t.sellerName && String(t.sellerName).trim().toLowerCase() !== normName
        ? t.sellerName
        : t.buyerName && String(t.buyerName).trim().toLowerCase() !== normName
          ? t.buyerName
          : null,
    };
  };

  const biggestBuy = enrichTransfer([...myBuys].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0))[0]);
  const biggestSale = enrichTransfer([...mySells].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0))[0]);

  // Top-Profit-Trades (chronologisches FIFO wie in calculate-ratings.js:
  // realisierte Verkäufe + offene Kader-Positionen gegen aktuellen Marktwert)
  const chronoEvents = [];
  myBuys.forEach((t) => chronoEvents.push({ kind: 'buy', ts: new Date(t.date || 0).getTime(), t }));
  mySells.forEach((t) => chronoEvents.push({ kind: 'sell', ts: new Date(t.date || 0).getTime(), t }));
  chronoEvents.sort((a, b) => a.ts - b.ts || (a.kind === 'buy' ? -1 : 1));

  const tradeInventory = new Map();
  const profitTradesRaw = [];

  for (const ev of chronoEvents) {
    const pid = String(ev.t.playerId || '');
    if (!pid) continue;
    const price = Number(ev.t.price) || 0;
    if (ev.kind === 'buy') {
      if (!tradeInventory.has(pid)) tradeInventory.set(pid, []);
      tradeInventory.get(pid).push(ev.t);
    } else {
      const queue = tradeInventory.get(pid);
      if (queue && queue.length > 0) {
        const buyTx = queue.shift();
        const buyPrice = Number(buyTx.price) || 0;
        const profit = price - buyPrice;
        if (profit > 0) {
          profitTradesRaw.push({
            playerId: pid,
            rawName: ev.t.playerName || buyTx.playerName,
            buyPrice,
            sellPrice: price,
            profit,
            type: 'realized',
            dateLabel: getBerlinDayKey(ev.t.date) || '',
          });
        }
      }
    }
  }

  for (const [pid, queue] of tradeInventory.entries()) {
    const meta = bundle.playersById[pid];
    const currentMv = Number(meta?.mv) || 0;
    if (currentMv <= 0) continue;
    for (const buyTx of queue) {
      const buyPrice = Number(buyTx.price) || 0;
      const profit = currentMv - buyPrice;
      if (profit > 0) {
        profitTradesRaw.push({
          playerId: pid,
          rawName: buyTx.playerName,
          buyPrice,
          sellPrice: currentMv,
          profit,
          type: 'open',
          dateLabel: getBerlinDayKey(buyTx.date) || '',
        });
      }
    }
  }

  const topProfitTrades = profitTradesRaw
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 3)
    .map((item) => {
      const meta = bundle.playersById[item.playerId];
      const fullName = meta
        ? `${meta.fn || ''} ${meta.ln || meta.n || ''}`.trim()
        : (item.rawName || 'Unbekannt');
      return {
        playerId: item.playerId,
        playerName: fullName || item.rawName || 'Unbekannt',
        lastName: meta?.ln || fullName || item.rawName || 'Unbekannt',
        teamName: meta?.tn || '',
        imagePath: meta?.pim || '',
        buyPrice: item.buyPrice,
        sellPrice: item.sellPrice,
        profit: item.profit,
        type: item.type,
        dateLabel: item.dateLabel,
      };
    });

  let peakHourIdx = null;
  let peakHourCount = 0;
  hourHistogram.forEach((cnt, hr) => {
    if (cnt > peakHourCount) {
      peakHourCount = cnt;
      peakHourIdx = hr;
    }
  });

  let busiestDay = null;
  for (const [dayLabel, count] of dayCounter.entries()) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { dayLabel, count };
  }

  const favoriteTradePartner = [...partnerCounter.values()]
    .sort((a, b) => b.count - a.count || b.volume - a.volume)[0] || null;

  const totalSpent = myBuys.reduce((s, t) => s + (Number(t.price) || 0), 0);
  const totalReceived = mySells.reduce((s, t) => s + (Number(t.price) || 0), 0);
  const totalMoved = totalSpent + totalReceived;

  const aktCalc = rating?.calculation?.akt;
  const proCalc = rating?.calculation?.pro;
  const effCalc = rating?.calculation?.eff;
  const ovpCalc = rating?.calculation?.ovp;
  const timCalc = rating?.calculation?.tim;

  const transfersSummary = {
    buysCount: aktCalc?.buys ?? myBuys.length,
    sellsCount: aktCalc?.sells ?? mySells.length,
    totalCount: aktCalc?.totalTransactions ?? (myBuys.length + mySells.length),
    totalSpent,
    totalReceived,
    totalMoved,
    weightedProfit: proCalc?.weightedTotalProfit ?? null,
    profitLeagueRank: proCalc?.leagueRank ?? null,
    completedTrades: proCalc?.completedTrades ?? effCalc?.completedTrades ?? 0,
    profitableTrades: proCalc?.profitableTrades ?? effCalc?.profitableTrades ?? 0,
    winRatePct: effCalc?.winRate != null ? Math.round(effCalc.winRate * 100) : null,
    avgOverpayPct: ovpCalc?.averageOverpayRatio != null ? Number((ovpCalc.averageOverpayRatio * 100).toFixed(1)) : null,
    overpayLeagueRank: ovpCalc?.leagueRank ?? null,
    goodExitRatePct: timCalc?.goodExitRate != null ? Math.round(timCalc.goodExitRate * 100) : null,
    biggestBuy,
    biggestSale,
    topProfitTrades,
    favoriteTradePartner,
    peakHour: peakHourIdx != null ? { hour: peakHourIdx, count: peakHourCount, ...describeTradingHour(peakHourIdx) } : null,
    busiestDay,
  };

  // 4. xP vs Actual (Luck vs Skill)
  const xpRows = matchdayRows.filter((r) => r.expectedPoints != null);
  const totalExpected = xpRows.reduce((s, r) => s + r.expectedPoints, 0);
  const totalActualXp = xpRows.reduce((s, r) => s + r.points, 0);
  const xpDelta = Math.round(totalActualXp - totalExpected);

  let biggestOverperfDay = null;
  let biggestUnderperfDay = null;
  xpRows.forEach((r) => {
    if (!biggestOverperfDay || r.xpDelta > biggestOverperfDay.xpDelta) biggestOverperfDay = r;
    if (!biggestUnderperfDay || r.xpDelta < biggestUnderperfDay.xpDelta) biggestUnderperfDay = r;
  });

  let xpVerdict = 'balanced';
  let xpVerdictTitle = 'Punktlandung nach Lehrbuch';
  let xpVerdictSub = 'Du holst fast exakt das raus, was dein Kader auf dem Papier hergibt.';
  if (xpDelta >= 350) {
    xpVerdict = 'lucky';
    xpVerdictTitle = 'Massiver Überperformer';
    xpVerdictSub = 'Deine Spieler haben Spieltag für Spieltag über ihrem Erwartungswert abgeliefert.';
  } else if (xpDelta >= 120) {
    xpVerdict = 'lucky';
    xpVerdictTitle = 'Leichter Rückenwind';
    xpVerdictSub = 'Knappe Momente kippten diese Hinrunde eher zu deinen Gunsten.';
  } else if (xpDelta <= -350) {
    xpVerdict = 'unlucky';
    xpVerdictTitle = 'Vom Pech verfolgt';
    xpVerdictSub = 'Deine Startelf hatte viel mehr Potenzial – die Varianz war brutal gegen dich.';
  } else if (xpDelta <= -120) {
    xpVerdict = 'unlucky';
    xpVerdictTitle = 'Leichter Gegenwind';
    xpVerdictSub = 'Ein paar unglückliche Spieltage kosteten dich wertvolle Punkte.';
  }

  const xpSummary = {
    available: xpRows.length > 0,
    totalExpected: Math.round(totalExpected),
    totalActual: Math.round(totalActualXp),
    avgExpected: xpRows.length > 0 ? Math.round(totalExpected / xpRows.length) : 0,
    avgActual: xpRows.length > 0 ? Math.round(totalActualXp / xpRows.length) : 0,
    delta: xpDelta,
    verdict: xpVerdict,
    verdictTitle: xpVerdictTitle,
    verdictSub: xpVerdictSub,
    biggestOverperfDay,
    biggestUnderperfDay,
    missingSlotsTotal: rating?.calculation?.kad?.totalMissingSlots ?? 0,
    negativeBudgetDays: rating?.calculation?.kad?.negativeBudgetDays ?? 0,
  };

  // 5. Pokal Journey
  const pokalSummary = parsePokalForManager(bundle.pokal, foundUser.name);

  // 6. Rating pillars & Persona
  const pillars = ['kad', 'pkt', 'pro', 'dis', 'kon', 'eff'].map((key) => ({
    ...ATTR_META[key],
    value: rating?.[key] ?? 0,
    leagueRank: rating?.calculation?.[key]?.leagueRank ?? null,
    leagueSize: rating?.calculation?.[key]?.leagueSize ?? foundLeague.users.length,
  }));
  const topPillars = [...pillars].sort((a, b) => b.value - a.value).slice(0, 2);

  const persona = determinePersona({
    rating,
    rank: foundUser.rank,
    leagueName: foundLeague.name,
    xpDelta,
    transfersCount: transfersSummary.totalCount,
    matchdayStd,
    avgPoints,
    pokal: pokalSummary,
  });

  const latestMatchday = bundle.matchdays[bundle.matchdays.length - 1] || bundle.data.matchday || 0;

  return {
    id: targetId,
    name: foundUser.name,
    leagueName: foundLeague.name,
    leagueShort: leagueMeta.short,
    leagueColor: leagueMeta.color,
    leagueGradient: leagueMeta.gradient,
    rank: foundUser.rank,
    leagueSize: foundLeague.users.length,
    overallRank,
    overallTotal,
    topPercent,
    points: totalPoints,
    avgPoints,
    estimatedBudget: foundUser.estimatedBudget || '',
    estimatedBudgetNum: parseGermanInt(foundUser.estimatedBudget),
    matchdaysCount: playedDays,
    latestMatchday,
    targetMatchdays: HINRUNDE_TARGET_MATCHDAYS,
    isHinrundeComplete: latestMatchday >= HINRUNDE_TARGET_MATCHDAYS,

    matchdays: matchdayRows,
    bestMatchday,
    worstMatchday,
    matchdayWins,
    matchdays1000Plus,
    peakRank,
    startRank,
    biggestClimb: biggestClimb.gain > 0 ? biggestClimb : null,
    matchdayStd,

    players: {
      topPlayers,
      ironman,
      singleGameHero,
      mvpMoments250,
      uniquePlayersUsed: allPlayersUsed.length,
      favoriteClub,
    },

    transfers: transfersSummary,
    xp: xpSummary,
    pokal: pokalSummary,

    rating,
    pillars,
    topPillars,
    persona,
  };
}

export function buildAllManagersPreviewList(bundle) {
  if (!bundle?.data?.leagues) return [];
  const items = [];

  for (const league of bundle.data.leagues) {
    for (const u of league.users || []) {
      const w = buildManagerWrapped(bundle, u.id);
      if (!w) continue;
      items.push({
        id: w.id,
        name: w.name,
        leagueName: w.leagueName,
        leagueShort: w.leagueShort,
        leagueColor: w.leagueColor,
        rank: w.rank,
        overallRank: w.overallRank,
        points: w.points,
        ratingScore: w.rating?.score ?? null,
        ratingTier: w.rating?.cardTier ?? null,
        personaTitle: w.persona.title,
        personaBadge: w.persona.badge,
        personaAccent: w.persona.accent,
        xpDelta: w.xp.delta,
        profit: w.transfers.weightedProfit ?? 0,
        transfersCount: w.transfers.totalCount,
        pokalAlive: w.pokal.isStillAlive,
      });
    }
  }
  return items;
}

export function getWrappedSlideConfigs(wrapped) {
  const league = wrapped.leagueColor || '#4ba6ff';
  const personaColor = wrapped.persona?.accent || '#ff5c3e';

  return [
    { id: 'intro', label: 'Tunnel', durationMs: 5800, chromeTheme: 'dark', canvasBg: '#05060a', accent: league, backdrop: 'tunnel_intro' },
    { id: 'points', label: 'Scoreboard', durationMs: 6500, chromeTheme: 'light', canvasBg: league, accent: '#05060a' },
    { id: 'journey', label: 'Formkurve', durationMs: 8500, chromeTheme: 'dark', canvasBg: '#07080d', accent: league },

    // Kapitel 2: Einheitliche Off-White + Ligafarbe Welt (Slide 4, 5, 6)
    { id: 'interlude_squad', label: 'Deine Elf', isInterlude: true, durationMs: 3200, chromeTheme: 'light', canvasBg: '#f2efe9', accent: league },
    { id: 'mvp', label: 'Walkout', durationMs: 9200, chromeTheme: 'dark', canvasBg: '#05060a', accent: league, backdrop: 'tunnel_walkout' },
    { id: 'top5', label: 'Aufstellung', durationMs: 7500, chromeTheme: 'light', canvasBg: '#f2efe9', accent: league, backdrop: 'pitch_light' },

    // Kapitel 3: Transfers (Coral -> Quittung -> Full-bleed Signing)
    { id: 'interlude_market', label: 'Deadline Day', isInterlude: true, durationMs: 3200, chromeTheme: 'light', canvasBg: '#ff5c3e', accent: '#08090d' },
    { id: 'transfers_volume', label: 'Kassenbon', durationMs: 7500, chromeTheme: 'dark', canvasBg: '#090a0f', accent: '#22d3ee' },
    { id: 'transfers_king', label: 'Rekord-Transfer', durationMs: 7500, chromeTheme: 'dark', canvasBg: '#0b0914', accent: '#a855f7', backdrop: 'signing_full' },

    // Kapitel 4: VAR & xP
    { id: 'interlude_xp', label: 'VAR-Check', isInterlude: true, durationMs: 3400, chromeTheme: 'dark', canvasBg: '#05060b', accent: '#818cf8' },
    { id: 'xp', label: 'xP-Urteil', durationMs: 8000, chromeTheme: 'dark', canvasBg: '#060d1f', accent: wrapped.xp?.verdict === 'lucky' ? '#22c55e' : '#ff5c3e' },

    // Pokal-Pyramide
    { id: 'pokal', label: 'Pokal', durationMs: 7800, chromeTheme: 'dark', canvasBg: '#0c0518', accent: '#c084fc', backdrop: 'pokal_arena' },

    // Kapitel 5: Scouting -> DNA -> Finale 3D Pack & Double-Sided Card
    { id: 'interlude_dna', label: 'Scouting', isInterlude: true, durationMs: 3200, chromeTheme: 'light', canvasBg: '#f2efe9', accent: '#08090d' },
    { id: 'persona', label: 'Manager-DNA', durationMs: 8000, chromeTheme: 'dark', canvasBg: '#07080d', accent: personaColor },
    { id: 'card', label: 'Manager-Karte', durationMs: null, chromeTheme: 'dark', canvasBg: '#050508', accent: '#f4c542' },
  ];
}
