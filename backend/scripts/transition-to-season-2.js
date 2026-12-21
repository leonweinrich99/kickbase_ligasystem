#!/usr/bin/env node
/**
 * Vollständige Saison-Umstellung: Season 1 (Hinrunde 26/27, ST 1–14) -> Season 2 (Rückrunde 26/27, ST 15–34)
 *
 * 1. Finalisiert Season 1 Pokal (Ansgar Trinkmann Sieger 1.722 : 1.679) & pokal-lineups.json.
 * 2. Archiviert ALLE Season-1-Daten sauber unter frontend/public/archive/season-1-26-27/.
 * 3. Erzeugt frontend/public/archive/season-1-26-27/album-cards.json mit der finalen
 *    Season-1-Karte für JEDEN Manager (automatisches Sammelalbum-Backup vor Rating-Reset).
 * 4. Erzeugt die neue Season-2-Starttabelle (ST 15, alle 0 Pkt) mit den finalen Auf- & Absteigern
 *    inkl. Relegation (Ansgar ↑ L1, Mo6 ↓ L2, Puliester ↑ L2, AchtSieben ↓ L3) und ohne
 *    sichere Aussteiger (Flocke, Fynn, CarlCarlsenCarlsen).
 * 5. Setzt aktive Manager-Ratings ({}) & aktive Spieltags-Historie (index.json = [15]) zurück
 *    und entfernt ST 1–14 aus frontend/public/history/ (damit ST 15 sauber bei Basis 0 startet!).
 * 6. Erzeugt die Season-2-Pokal-Vorab-Ansicht (pokal-data.json, meta.isPreview = true) ab ST 18
 *    mit Pokalsieger-Freilos für Ansgar Trinkmann.
 *
 * News (feed-articles.json, weekly-summary.json) & manager-images.json bleiben unangetastet!
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '../..');
const PUBLIC_DIR = path.join(REPO, 'frontend/public');
const HISTORY_DIR = path.join(PUBLIC_DIR, 'history');
const ARCHIVE_DIR = path.join(PUBLIC_DIR, 'archive/season-1-26-27');
const ARCHIVE_HISTORY_DIR = path.join(ARCHIVE_DIR, 'history');

// Sichere Aussteiger laut entryFeeConfig.js
const EXCLUDED_IDS = new Set([
  '3694149', // Flocke
  '4097257', // Fynn
  '2479430', // CarlCarlsenCarlsen
]);

// Bereits der Kickbase-Liga 3 beigetretene Neuanmeldungen für Saison 2
const NEW_LIGA_3_SIGNUPS = [
  { id: '816538', name: 'mikiyas' },
  { id: '3533606', name: 'thep' },
];

const LEAGUE_DEFS = [
  { name: 'LIGA 1', color: '#3b82f6' },
  { name: 'LIGA 2', color: '#f97316' },
  { name: 'LIGA 3', color: '#22c55e' },
];

const SEASON_2_POKAL_SCHEDULE = {
  Sechzehntelfinale: { matchday: 18, date: '23.01.2027', highlight: 'Stuttgart – Bayern' },
  Achtelfinale: { matchday: 21, date: '13.02.2027', highlight: 'Dortmund – Stuttgart' },
  Viertelfinale: { matchday: 25, date: '06.03.2027', highlight: 'Dortmund – Bayern' },
  Halbfinale: { matchday: 29, date: '10.04.2027', highlight: 'Dortmund – Schalke' },
  Finale: { matchday: 33, date: '15.05.2027', highlight: 'Leverkusen – Bayern' },
};

const parseGermanInt = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const n = parseInt(String(val).replace(/\./g, '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const formatMoneyShort = (val, { signed = false } = {}) => {
  const n = Number(val) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : signed && n > 0 ? '+' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio. €`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000).toLocaleString('de-DE')}k €`;
  }
  return `${sign}${Math.round(abs).toLocaleString('de-DE')} €`;
};

function resolvePokalLabel(pokal, managerName) {
  if (!pokal || !managerName) return '—';
  const target = String(managerName).trim().toLowerCase();
  const stages = [
    { label: 'Finale', lists: ['final'] },
    { label: 'Halbfinale', lists: ['semiFinalsLeft', 'semiFinalsRight'] },
    { label: 'Viertelfinale', lists: ['quarterFinalsLeft', 'quarterFinalsRight'] },
    { label: 'Achtelfinale', lists: ['roundOf16Left', 'roundOf16Right'] },
    { label: 'Runde 32', lists: ['roundOf32Left', 'roundOf32Right'] },
  ];
  for (const s of stages) {
    const matches = s.lists.flatMap((k) => (Array.isArray(pokal[k]) ? pokal[k] : []));
    const match = matches.find(
      (m) => String(m.p1 || '').trim().toLowerCase() === target || String(m.p2 || '').trim().toLowerCase() === target
    );
    if (!match) continue;
    if (s.label === 'Finale') {
      const isP1 = String(match.p1 || '').trim().toLowerCase() === target;
      const won = isP1 ? match.winner === 1 : match.winner === 2;
      if (won) return 'SIEGER';
    }
    return s.label;
  }
  return '—';
}

function buildLeagueUsers(members) {
  const n = members.length;
  return members.map((m, index) => {
    const rank = index + 1;
    const isTrophy = rank <= 3;
    const trophyColor = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
    let status = '';
    if (rank <= 2) status = 'green';
    else if (rank === 3) status = 'yellow';
    else if (n >= 6 && rank >= n - 1) status = 'red';
    else if (n >= 6 && rank === n - 2) status = 'yellow';

    return {
      id: String(m.id),
      rank,
      name: m.name,
      points: '0',
      pointsMatchday: '0',
      estimatedBudget: '0 €',
      isTrophy,
      trophyColor,
      status,
    };
  });
}

function buildSeason2PokalPreview(rankedNames, defendingChampion) {
  const ROUND1_SLOTS = 16;
  const EMPTY_MATCH = () => ({ score1: 0, score2: 0, winner: null });
  const n = rankedNames.length;
  const byes = Math.max(0, 32 - n);

  // Pokalsieger bekommt garantiert ein Freilos; restliche Freilose gehen an Top-Seeds
  const byePlayers = [];
  if (byes > 0 && defendingChampion && rankedNames.includes(defendingChampion)) {
    byePlayers.push(defendingChampion);
  }
  for (const name of rankedNames) {
    if (byePlayers.length >= byes) break;
    if (!byePlayers.includes(name)) byePlayers.push(name);
  }
  const byeSet = new Set(byePlayers);
  const remaining = rankedNames.filter((name) => !byeSet.has(name));

  // Cross-Pairing: höchster verbleibender Seed (1. Liga 1 / Top) vs. niedrigster Seed (Letzter Liga 3 / Neu)
  const pairs = [];
  for (let i = 0; i < Math.floor(remaining.length / 2); i++) {
    pairs.push([remaining[i], remaining[remaining.length - 1 - i]]);
  }

  // Freilose gleichmäßig auf alle 16 Slots verteilen
  const slots = new Array(ROUND1_SLOTS).fill(null);
  const byeSlotIndices = new Set(
    Array.from({ length: byePlayers.length }, (_, i) => Math.floor((i * ROUND1_SLOTS) / Math.max(byePlayers.length, 1)))
  );

  let byeIdx = 0;
  let pairIdx = 0;
  for (let slot = 0; slot < ROUND1_SLOTS; slot++) {
    if (byeSlotIndices.has(slot) && byeIdx < byePlayers.length) {
      slots[slot] = { type: 'bye', player: byePlayers[byeIdx++] };
    } else if (pairIdx < pairs.length) {
      slots[slot] = { type: 'match', players: pairs[pairIdx++] };
    }
  }
  for (let slot = 0; slot < ROUND1_SLOTS && byeIdx < byePlayers.length; slot++) {
    if (!slots[slot]) slots[slot] = { type: 'bye', player: byePlayers[byeIdx++] };
  }

  const roundOf32 = slots.map((slot, idx) => {
    const id = `m${idx + 1}`;
    if (!slot) return { id, p1: null, p2: null, ...EMPTY_MATCH() };
    if (slot.type === 'bye') {
      return {
        id,
        p1: slot.player,
        p2: 'Freilos',
        score1: null,
        score2: null,
        winner: 1,
        isBye: true,
        championBye: slot.player === defendingChampion,
      };
    }
    return { id, p1: slot.players[0], p2: slot.players[1], ...EMPTY_MATCH() };
  });

  const roundOf16 = [];
  for (let k = 0; k < ROUND1_SLOTS / 2; k++) {
    const left = roundOf32[k * 2];
    const right = roundOf32[k * 2 + 1];
    const label = (m) => (m.isBye ? m.p1 : `Sieger SF${m.id.replace('m', '')}`);
    roundOf16.push({
      id: `m${17 + k}`,
      p1: label(left),
      p2: label(right),
      ...EMPTY_MATCH(),
    });
  }

  const quarterFinals = Array.from({ length: 4 }, (_, k) => ({
    id: `m${25 + k}`,
    p1: `Sieger AF${k * 2 + 1}`,
    p2: `Sieger AF${k * 2 + 2}`,
    ...EMPTY_MATCH(),
  }));

  const semiFinals = Array.from({ length: 2 }, (_, k) => ({
    id: `m${29 + k}`,
    p1: `Sieger VF${k * 2 + 1}`,
    p2: `Sieger VF${k * 2 + 2}`,
    ...EMPTY_MATCH(),
  }));

  const final = [{
    id: 'm31',
    p1: 'Sieger HF1',
    p2: 'Sieger HF2',
    ...EMPTY_MATCH(),
  }];

  return {
    roundOf32Left: roundOf32.slice(0, 8),
    roundOf32Right: roundOf32.slice(8, 16),
    roundOf16Left: roundOf16.slice(0, 4),
    roundOf16Right: roundOf16.slice(4, 8),
    quarterFinalsLeft: quarterFinals.slice(0, 2),
    quarterFinalsRight: quarterFinals.slice(2, 4),
    semiFinalsLeft: [semiFinals[0]],
    semiFinalsRight: [semiFinals[1]],
    final,
    meta: {
      generatedAt: new Date().toISOString(),
      seasonId: 'season-2-26-27',
      seasonLabel: 'Saison 2 · Rückrunde 26/27',
      isPreview: true,
      previewNote: 'Vorab-Ansicht – noch nicht final ausgelost (Stand: Rückkehrer aus Season 1; Rückmeldungen, PayPal-Pool & Neuanmeldungen werden vor finaler Auslosung ergänzt).',
      participants: n,
      byes: byePlayers.length,
      defendingChampion,
      byePlayers,
      seedSource: 'Saison-2-Ligenzuordnung (L1 #1 → L3 Letzter · Pokalsieger mit Freilos)',
      roundSchedule: SEASON_2_POKAL_SCHEDULE,
    },
  };
}

function copyIfExists(src, dst) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  return true;
}

function run() {
  // Sicherheitscheck: falls Season 1 schon archiviert ist, aus Archiv lesen (idempotent!)
  const alreadyArchived = fs.existsSync(path.join(ARCHIVE_DIR, 'data.json'));
  const sourceBase = alreadyArchived ? ARCHIVE_DIR : PUBLIC_DIR;
  const sourceHistory = alreadyArchived ? ARCHIVE_HISTORY_DIR : HISTORY_DIR;

  const s1Data = JSON.parse(fs.readFileSync(path.join(sourceBase, 'data.json'), 'utf8'));
  const s1Pokal = JSON.parse(fs.readFileSync(path.join(sourceBase, 'pokal-data.json'), 'utf8'));
  const s1Ratings = JSON.parse(fs.readFileSync(path.join(sourceHistory, 'manager-ratings.json'), 'utf8'));
  const s1PokalLineups = JSON.parse(fs.readFileSync(path.join(sourceHistory, 'pokal-lineups.json'), 'utf8'));

  if (Number(s1Data.matchday) !== 14) {
    throw new Error(`Erwartete Season-1-Daten mit matchday=14, gefunden: ${s1Data.matchday}`);
  }

  // 1. Season-1-Pokal sauber finalisieren (Ansgar Trinkmann 1.722 : 1.679 casper)
  if (Array.isArray(s1Pokal.final) && s1Pokal.final[0]) {
    const fin = s1Pokal.final[0];
    if (fin.score2 > fin.score1) {
      fin.winner = 2;
      fin.provisional = false;
    } else if (fin.score1 > fin.score2) {
      fin.winner = 1;
      fin.provisional = false;
    }
  }
  if (s1PokalLineups?.matchdays?.['14']) {
    s1PokalLineups.matchdays['14'].final = true;
  }

  // 2. Komplettes Season-1-Archiv anlegen
  fs.mkdirSync(ARCHIVE_HISTORY_DIR, { recursive: true });
  fs.writeFileSync(path.join(ARCHIVE_DIR, 'data.json'), JSON.stringify(s1Data, null, 2) + '\n');
  fs.writeFileSync(path.join(ARCHIVE_DIR, 'pokal-data.json'), JSON.stringify(s1Pokal, null, 2) + '\n');
  fs.writeFileSync(path.join(ARCHIVE_HISTORY_DIR, 'pokal-lineups.json'), JSON.stringify(s1PokalLineups, null, 2) + '\n');
  fs.writeFileSync(path.join(ARCHIVE_HISTORY_DIR, 'manager-ratings.json'), JSON.stringify(s1Ratings, null, 2) + '\n');

  if (!alreadyArchived) {
    const staticHistoryFiles = [
      'index.json',
      'manager-images.json',
      'pokal-league-members.json',
      'transfers.json',
      'players-lite.json',
      'market-ticker.json',
      'player-matchdays.json',
    ];
    for (const f of staticHistoryFiles) {
      copyIfExists(path.join(HISTORY_DIR, f), path.join(ARCHIVE_HISTORY_DIR, f));
    }
    for (let md = 1; md <= 14; md++) {
      copyIfExists(path.join(HISTORY_DIR, `spieltag-${md}.json`), path.join(ARCHIVE_HISTORY_DIR, `spieltag-${md}.json`));
      copyIfExists(path.join(HISTORY_DIR, `startelf-md${md}.json`), path.join(ARCHIVE_HISTORY_DIR, `startelf-md${md}.json`));
      copyIfExists(path.join(HISTORY_DIR, `optimal-md-${md}-final.json`), path.join(ARCHIVE_HISTORY_DIR, `optimal-md-${md}-final.json`));
    }
    console.log('✓ Alle Season-1-Dateien (ST 1–14, Startelf, Optimal-11, Ratings, Transfers, Pokal) archiviert.');
  }

  // 3. Automatisches Sammelalbum-Backup für ALLE Season-1-Manager generieren
  const userMetaById = {};
  for (const l of s1Data.leagues || []) {
    for (const u of l.users || []) {
      userMetaById[String(u.id)] = { ...u, leagueName: l.name };
    }
  }

  const albumCardsByKickbaseId = {};
  const tierLabelMap = { gold: 'Gold', silver: 'Silber', bronze: 'Bronze' };
  const archivedAt = '2026-12-21T18:00:00.000Z';

  for (const [uid, r] of Object.entries(s1Ratings)) {
    if (!r || typeof r.score !== 'number') continue;
    const uMeta = userMetaById[String(uid)] || null;
    const tierLabel = tierLabelMap[r.cardTier] || 'Standard';
    const squadValue = uMeta?.estimatedBudget
      ? parseGermanInt(uMeta.estimatedBudget)
      : (r.calculation?.pkt?.managerSquadValue ?? null);
    const tradingProfit = r.calculation?.pro?.weightedTotalProfit ?? null;
    const pokalLabel = resolvePokalLabel(s1Pokal, r.name);

    albumCardsByKickbaseId[String(uid)] = [
      {
        id: `standard-26-27-${uid}`,
        campaignId: 'saison-26-27-standard',
        seasonId: 'season-1-26-27',
        edition: `Season 1 · ${tierLabel}`,
        editionLabel: 'SEASON 1 · HINRUNDE 26/27',
        variant: 'default',
        autoArchived: true,
        savedAt: archivedAt,
        rating: {
          name: r.name,
          score: r.score,
          level: r.level,
          cardTier: r.cardTier || 'gold',
          league: uMeta?.leagueName || r.league || '',
          kad: r.kad,
          pkt: r.pkt,
          kon: r.kon,
          pro: r.pro,
          eff: r.eff,
          dis: r.dis,
        },
        backStats: {
          name: r.name,
          leagueName: uMeta?.leagueName || r.league || '',
          rank: uMeta?.rank ?? r.calculation?.pkt?.leagueRank ?? null,
          points: uMeta ? parseGermanInt(uMeta.points) : (r.calculation?.pkt?.points ?? 0),
          pokalLabel,
          squadValue,
          tradingProfitRaw: tradingProfit,
          wert: squadValue != null ? formatMoneyShort(squadValue).replace(' €', '') : '—',
          tradingProfit: tradingProfit != null ? formatMoneyShort(tradingProfit, { signed: true }).replace(' €', '') : '—',
          personaTitle: r.level || null,
        },
      },
    ];
  }

  fs.writeFileSync(
    path.join(ARCHIVE_DIR, 'album-cards.json'),
    JSON.stringify({ seasonId: 'season-1-26-27', archivedAt, byKickbaseId: albumCardsByKickbaseId }, null, 2) + '\n'
  );
  console.log(`✓ Sammelalbum-Archivkarten für ${Object.keys(albumCardsByKickbaseId).length} Manager erzeugt.`);

  // 4. Neue Season-2-Ligen (inkl. Auf-/Abstieg & Relegations-Sieger, ohne Aussteiger)
  const l1Old = (s1Data.leagues.find((l) => l.name === 'LIGA 1')?.users || []).slice().sort((a, b) => a.rank - b.rank);
  const l2Old = (s1Data.leagues.find((l) => l.name === 'LIGA 2')?.users || []).slice().sort((a, b) => a.rank - b.rank);
  const l3Old = (s1Data.leagues.find((l) => l.name === 'LIGA 3')?.users || []).slice().sort((a, b) => a.rank - b.rank);

  const byName = (arr, name) => arr.find((u) => u.name === name);
  const keepActive = (list) => list.filter((u) => u && !EXCLUDED_IDS.has(String(u.id)));

  // Auf-/Abstieg & Relegation (Ansgar Trinkmann schlägt Mo6 -> L1; Puliester schlägt AchtSieben -> L2)
  const s2Liga1 = keepActive([
    ...l1Old.slice(0, 6),            // Esel, DeinHomieEnobi, Justin, Vinnie JR, Blake, Leon Weinrich
    ...l2Old.slice(0, 2),            // Stomping Tantrum (↑), leongarcon (↑)
    byName(l2Old, 'Ansgar Trinkmann'), // Relegationssieger (↑)
  ]);
  const s2Liga2 = keepActive([
    byName(l1Old, 'Mo6'),            // Relegationsverlierer (↓)
    ...l1Old.slice(7),               // Wat Mamba (↓), Curl3z (↓)
    ...l2Old.slice(3, 6),            // J0tt, franzi__j, JulianD47
    ...l3Old.slice(0, 2),            // Geißbock (↑), casper (↑)
    byName(l3Old, 'Puliester'),      // Relegationssieger (↑)
  ]);
  const s2Liga3 = keepActive([
    byName(l2Old, 'AchtSieben'),     // Relegationsverlierer (↓)
    byName(l2Old, 'CarlCarlsenCarlsen'), // wird durch EXCLUDED_IDS entfernt
    ...l3Old.slice(3),               // Sebastian, KönigMichi, kushler, Marci (+ Flocke entfernt)
    ...NEW_LIGA_3_SIGNUPS,
  ]);

  const s2Leagues = [
    { name: LEAGUE_DEFS[0].name, color: LEAGUE_DEFS[0].color, users: buildLeagueUsers(s2Liga1) },
    { name: LEAGUE_DEFS[1].name, color: LEAGUE_DEFS[1].color, users: buildLeagueUsers(s2Liga2) },
    { name: LEAGUE_DEFS[2].name, color: LEAGUE_DEFS[2].color, users: buildLeagueUsers(s2Liga3) },
  ];
  const totalS2Participants = s2Leagues.reduce((sum, l) => sum + l.users.length, 0);

  const s2Payload = {
    name: 'LIGASYSTEM',
    season: 'Saison 2 · Rückrunde 26/27',
    matchday: 15,
    participants: totalS2Participants,
    timestamp: new Date().toISOString(),
    leagues: s2Leagues,
  };

  fs.writeFileSync(path.join(PUBLIC_DIR, 'data.json'), JSON.stringify(s2Payload, null, 2) + '\n');
  fs.writeFileSync(path.join(HISTORY_DIR, 'spieltag-15.json'), JSON.stringify(s2Payload, null, 2) + '\n');
  fs.writeFileSync(path.join(HISTORY_DIR, 'index.json'), JSON.stringify({ matchdays: [15] }, null, 2) + '\n');
  console.log(`✓ Season-2-Starttabelle geschrieben (MD 15, ${totalS2Participants} Manager: L1=${s2Liga1.length}, L2=${s2Liga2.length}, L3=${s2Liga3.length}).`);

  // 5. Aktive Manager-Ratings & aktive History für Season 2 sauber zurücksetzen
  fs.writeFileSync(path.join(HISTORY_DIR, 'manager-ratings.json'), '{}\n');
  fs.writeFileSync(
    path.join(HISTORY_DIR, 'pokal-lineups.json'),
    JSON.stringify({ updatedAt: new Date().toISOString(), matchdays: {} }, null, 2) + '\n'
  );

  // Alte Season-1-Spieltagsdateien aus aktivem history/ entfernen (sind vollständig im Archiv!),
  // damit fetch-data.js an Spieltag 15 NICHT spieltag-14.json als Baseline abzieht!
  for (let md = 1; md <= 14; md++) {
    for (const fname of [`spieltag-${md}.json`, `startelf-md${md}.json`, `optimal-md-${md}-final.json`]) {
      const fpath = path.join(HISTORY_DIR, fname);
      if (fs.existsSync(fpath)) fs.unlinkSync(fpath);
    }
  }
  console.log('✓ Aktive Manager-Ratings auf {} zurückgesetzt & aktive Spieltags-Historie auf ST 15 umgestellt.');

  // 6. Season-2-Pokal-Vorab-Ansicht erzeugen (ab ST 18, Pokalsieger Ansgar Trinkmann mit Freilos)
  const rankedNames = [
    ...s2Liga1.map((u) => u.name),
    ...s2Liga2.map((u) => u.name),
    ...s2Liga3.map((u) => u.name),
  ];
  const s2PokalPreview = buildSeason2PokalPreview(rankedNames, 'Ansgar Trinkmann');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'pokal-data.json'), JSON.stringify(s2PokalPreview, null, 2) + '\n');
  console.log(`✓ Season-2-Pokal Vorab-Ansicht geschrieben (${s2PokalPreview.meta.participants} Teilnehmer, ${s2PokalPreview.meta.byes} Freilose inkl. Pokalsieger Ansgar Trinkmann).`);
  console.log('  Freilose:', s2PokalPreview.meta.byePlayers.join(', '));
  console.log('  R32 Paarungen:');
  [...s2PokalPreview.roundOf32Left, ...s2PokalPreview.roundOf32Right].forEach((m) => {
    console.log(`    ${m.id}: ${m.p1} vs. ${m.p2}${m.championBye ? ' [POKALSIEGER-FREILOS]' : m.isBye ? ' [FREILOS]' : ''}`);
  });
}

run();
