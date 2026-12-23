import {
  ENTRY_FEE_CONFIG,
  normalizeEntryFeeKey,
  partitionEntryFeeUsers,
  resolveEntryFeeDisplayName,
  resolveEntryFeeKickbaseName,
} from './entryFeeConfig';
import { extractManagersFromData, resolveKickbaseMatchForUser } from './accountAutoLinker';

export const SEASON_2_POKAL_SCHEDULE = {
  Sechzehntelfinale: { matchday: 18, date: '23.01.2027', highlight: 'Stuttgart – Bayern' },
  Achtelfinale: { matchday: 21, date: '13.02.2027', highlight: 'Dortmund – Stuttgart' },
  Viertelfinale: { matchday: 25, date: '06.03.2027', highlight: 'Dortmund – Bayern' },
  Halbfinale: { matchday: 29, date: '10.04.2027', highlight: 'Dortmund – Schalke' },
  Finale: { matchday: 33, date: '15.05.2027', highlight: 'Leverkusen – Bayern' },
};

export const DEFENDING_POKAL_CHAMPION = 'Ansgar Trinkmann';

/**
 * Erstellt ein vollständiges Pokal-Vorab-Bracket aus einer nach Setzliste
 * sortierten Namensliste (1. Liga 1 -> letzter Liga 3 -> Neuanmeldungen).
 * Der amtierende Pokalsieger erhält garantiert ein Freilos.
 */
export function buildSeason2PokalBracket(
  rankedNames,
  {
    defendingChampion = DEFENDING_POKAL_CHAMPION,
    seedSource = 'Rückgemeldete / PayPal-Pool + Neuanmeldungen (Vorab-Ansicht)',
    previewNote = 'Vorab-Ansicht – noch nicht final ausgelost.',
  } = {}
) {
  const ROUND1_SLOTS = 16;
  const EMPTY_MATCH = () => ({ score1: 0, score2: 0, winner: null });
  const uniqueNames = [...new Set((rankedNames || []).map((n) => String(n || '').trim()).filter(Boolean))].slice(0, 32);
  const n = uniqueNames.length;
  if (n < 2) return null;

  const byes = Math.max(0, 32 - n);
  const byePlayers = [];
  if (byes > 0 && defendingChampion && uniqueNames.includes(defendingChampion)) {
    byePlayers.push(defendingChampion);
  }
  for (const name of uniqueNames) {
    if (byePlayers.length >= byes) break;
    if (!byePlayers.includes(name)) byePlayers.push(name);
  }

  const byeSet = new Set(byePlayers);
  const remaining = uniqueNames.filter((name) => !byeSet.has(name));

  // Cross-Pairing: höchster verbleibender Seed vs. niedrigster Seed
  const pairs = [];
  for (let i = 0; i < Math.floor(remaining.length / 2); i++) {
    pairs.push([remaining[i], remaining[remaining.length - 1 - i]]);
  }

  // Freilose gleichmäßig über die 16 R32-Slots verteilen
  const slots = new Array(ROUND1_SLOTS).fill(null);
  const byeSlotIndices = new Set(
    Array.from({ length: byePlayers.length }, (_, i) =>
      Math.floor((i * ROUND1_SLOTS) / Math.max(byePlayers.length, 1))
    )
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
      seasonLabel: 'Season 2 · Rückrunde 26/27',
      isPreview: true,
      previewNote,
      participants: n,
      byes: byePlayers.length,
      defendingChampion,
      byePlayers,
      seedSource,
      roundSchedule: SEASON_2_POKAL_SCHEDULE,
    },
  };
}

/**
 * Filtert die Saison-2-Setzliste auf Basis der Live-Firestore-Nutzerdaten:
 * - Bisherige Manager, die im PayPal-Pool eingezahlt / sich rückgemeldet haben
 *   (entryFee.status === 'confirmed' | 'claimed' | 'opted_out' = aktiv rückgemeldet ohne Einsatz)
 * - Plus alle Neuanmeldungen (pending mit Bewerbung oder neu freigegeben ohne Season-1-Platz).
 */
// Neu zur Season 2 in Liga 3 beigetretene Kickbase-Manager (immer als Neuanmeldung im Pokal!)
const NEW_SEASON_2_KICKBASE_IDS = new Set([
  '816538',  // mikiyas
  '3533606', // thep
  '3671755', // LIONEL CASHI
  '2938464', // Die krustigste aller Kroketten
  '1351171', // Niko018
]);

export function buildLiveFilteredPokalPreview(firestoreUsers, season2Data) {
  const { active } = partitionEntryFeeUsers(firestoreUsers, ENTRY_FEE_CONFIG.seasonKey);
  const season2Users = (season2Data?.leagues || []).flatMap((l) =>
    (l.users || []).map((u) => ({ ...u, leagueName: l.name, leagueColor: l.color }))
  );

  const managersList = extractManagersFromData(season2Data);
  const byId = new Map();
  const byNormName = new Map();
  season2Users.forEach((u) => {
    byId.set(String(u.id), u);
    byNormName.set(normalizeEntryFeeKey(u.name), u);
  });

  const confirmedExistingIds = new Set();
  const newApplicantNames = [];
  const openExistingNames = [];
  const matchedExistingIds = new Set();

  // Alle neu in Season 2 der Liga 3 beigetretenen Manager direkt als bestätigt aufnehmen
  for (const u of season2Users) {
    if (NEW_SEASON_2_KICKBASE_IDS.has(String(u.id))) {
      confirmedExistingIds.add(String(u.id));
    }
  }

  for (const u of active) {
    const kbId = String(u.kickbaseId || '').trim();
    const kbName = resolveEntryFeeKickbaseName(u);
    const displayName = resolveEntryFeeDisplayName(u);
    const autoMatch = resolveKickbaseMatchForUser(u, managersList);
    const existing =
      (kbId && byId.get(kbId)) ||
      (autoMatch?.id && byId.get(String(autoMatch.id))) ||
      (kbName && byNormName.get(normalizeEntryFeeKey(kbName))) ||
      (displayName && byNormName.get(normalizeEntryFeeKey(displayName))) ||
      null;

    const feeStatus = u._feeStatus;
    const hasConfirmedReturn =
      feeStatus === 'confirmed' || feeStatus === 'claimed' || feeStatus === 'opted_out';
    const isNewSignup = Boolean(u.application) || (existing && NEW_SEASON_2_KICKBASE_IDS.has(String(existing.id)));

    if (existing) {
      matchedExistingIds.add(String(existing.id));
      if (hasConfirmedReturn || isNewSignup) {
        confirmedExistingIds.add(String(existing.id));
      } else {
        openExistingNames.push(existing.name);
      }
    } else if (u.status === 'pending' && u.application) {
      const label = kbName || u.application?.kickbaseName || u.application?.name || displayName;
      if (label) newApplicantNames.push(label);
    } else if (u.status === 'approved' && hasConfirmedReturn) {
      const label = kbName || displayName;
      if (label) newApplicantNames.push(label);
    }
  }

  for (const u of season2Users) {
    if (!matchedExistingIds.has(String(u.id)) && !confirmedExistingIds.has(String(u.id))) {
      openExistingNames.push(u.name);
    }
  }

  // Rückgemeldete bestehende Manager in exakter Saison-2-Setzreihenfolge (L1 -> L2 -> L3)
  const returningOrdered = season2Users
    .filter((u) => confirmedExistingIds.has(String(u.id)))
    .map((u) => u.name);

  const uniqueNewApplicants = [...new Set(newApplicantNames)].filter(
    (name) => !returningOrdered.some((r) => normalizeEntryFeeKey(r) === normalizeEntryFeeKey(name))
  );

  const combined = [...returningOrdered, ...uniqueNewApplicants];
  const bracket = buildSeason2PokalBracket(combined, {
    seedSource: `Live-Rückmeldungen (${returningOrdered.length} Rückkehrer + ${uniqueNewApplicants.length} Neuanmeldungen)`,
    previewNote: `Vorab-Ansicht (Live-Filter) – ${returningOrdered.length} rückgemeldete/bezahlte Manager + ${uniqueNewApplicants.length} Neuanmeldung(en). Noch nicht final ausgelost.`,
  });

  return {
    bracket,
    returningCount: returningOrdered.length,
    newApplicants: uniqueNewApplicants,
    openExistingNames,
    totalCount: combined.length,
  };
}
