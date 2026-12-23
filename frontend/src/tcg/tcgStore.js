import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DUPLICATE_REFUND,
  getBerlinDateKey,
  getDailyLoginReward,
  getYesterdayBerlinDateKey,
  PACK_DEFS,
  TCG_CONFIG,
} from './tcgConfig';

// ============================================================================
// Persistenz, Pack-RNG, Tageslimit (5/Tag), Tägliche Login-Streak-Belohnung,
// Einheften, Duplikat-Tausch & Sammler-Rangliste.
// ============================================================================

const LOCAL_STORAGE_PREFIX = 'kb_tcg_state_v1:';
const LEADERBOARD_CACHE_TTL_MS = 60 * 1000;
export const TCG_STATE_UPDATED_EVENT = 'kb-tcg-state-updated';

let leaderboardCache = { ts: 0, entries: [] };

const EMPTY_STATE = {
  version: 1,
  testResetVersion: TCG_CONFIG.testResetVersion,
  owned: {}, // { [cardId]: { pasted: boolean, holo: boolean, count: number, firstAt: string } }
  spentPoints: 0,
  refundedPoints: 0,
  bonusPoints: 0,
  claimedPages: [],
  daily: { dateKey: '', count: 0 },
  dailyShop: { dateKey: '', boughtIds: [] },
  loginStreak: { lastClaimDate: '', streak: 0, totalPoints: 0 },
  packsOpened: 0,
  updatedAt: null,
};

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_STATE };
  if (raw.testResetVersion !== TCG_CONFIG.testResetVersion) {
    return { ...EMPTY_STATE };
  }
  const owned = {};
  if (raw.owned && typeof raw.owned === 'object') {
    for (const [id, entry] of Object.entries(raw.owned)) {
      if (!entry || typeof entry !== 'object') continue;
      const count = Math.max(1, Number(entry.count) || 1);
      owned[id] = {
        pasted: true,
        holo: Boolean(entry.holo),
        count,
        firstAt: entry.firstAt || null,
      };
    }
  }
  return {
    version: 1,
    testResetVersion: TCG_CONFIG.testResetVersion,
    owned,
    spentPoints: Math.max(0, Number(raw.spentPoints) || 0),
    refundedPoints: Math.max(0, Number(raw.refundedPoints) || 0),
    bonusPoints: Math.max(0, Number(raw.bonusPoints) || 0),
    claimedPages: Array.isArray(raw.claimedPages) ? [...new Set(raw.claimedPages.map(String))] : [],
    daily: {
      dateKey: typeof raw.daily?.dateKey === 'string' ? raw.daily.dateKey : '',
      count: Math.max(0, Number(raw.daily?.count) || 0),
    },
    dailyShop: {
      dateKey: typeof raw.dailyShop?.dateKey === 'string' ? raw.dailyShop.dateKey : '',
      boughtIds: Array.isArray(raw.dailyShop?.boughtIds)
        ? [...new Set(raw.dailyShop.boughtIds.map(String))]
        : [],
    },
    loginStreak: {
      lastClaimDate:
        typeof raw.loginStreak?.lastClaimDate === 'string' ? raw.loginStreak.lastClaimDate : '',
      streak: Math.max(0, Number(raw.loginStreak?.streak) || 0),
      totalPoints: Math.max(0, Number(raw.loginStreak?.totalPoints) || 0),
    },
    packsOpened: Math.max(0, Number(raw.packsOpened) || 0),
    updatedAt: raw.updatedAt || null,
  };
}

function readLocalState(uid) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${uid || 'anon'}`);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLocalState(uid, state) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${uid || 'anon'}`, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function pickNewerState(remoteRaw, localRaw) {
  const remote = remoteRaw ? sanitizeState(remoteRaw) : null;
  const local = localRaw ? sanitizeState(localRaw) : null;
  if (!remote && !local) return { ...EMPTY_STATE };
  if (!remote) return local;
  if (!local) return remote;
  const rTs = new Date(remote.updatedAt || 0).getTime();
  const lTs = new Date(local.updatedAt || 0).getTime();
  if (lTs > rTs) return local;
  if (rTs > lTs) return remote;
  return Object.keys(remote.owned).length >= Object.keys(local.owned).length ? remote : local;
}

export function getMergedTcgState(profile, uid) {
  return pickNewerState(profile?.tcgState, readLocalState(uid));
}

export function computeDailyLoginStatus(loginStreak, now = new Date()) {
  const todayKey = getBerlinDateKey(now);
  const yesterdayKey = getYesterdayBerlinDateKey(now);
  const lastClaim = loginStreak?.lastClaimDate || '';
  const prevStreak = Math.max(0, Number(loginStreak?.streak) || 0);

  if (lastClaim === todayKey) {
    const currentStreak = Math.max(1, prevStreak);
    return {
      claimedToday: true,
      currentStreak,
      nextStreak: currentStreak + 1,
      todayReward: getDailyLoginReward(currentStreak),
      tomorrowReward: getDailyLoginReward(currentStreak + 1),
      todayKey,
    };
  }

  const nextStreak = lastClaim === yesterdayKey ? prevStreak + 1 : 1;
  return {
    claimedToday: false,
    currentStreak: lastClaim === yesterdayKey ? prevStreak : 0,
    nextStreak,
    todayReward: getDailyLoginReward(nextStreak),
    tomorrowReward: getDailyLoginReward(nextStreak + 1),
    todayKey,
  };
}

export async function claimDailyLoginForUser({ uid, profile, isFirebaseConfigured }) {
  const cur = getMergedTcgState(profile, uid);
  const info = computeDailyLoginStatus(cur.loginStreak);
  if (info.claimedToday) {
    return { ok: false, alreadyClaimed: true, reward: 0, streak: info.currentStreak };
  }

  const nextState = {
    ...cur,
    loginStreak: {
      lastClaimDate: info.todayKey,
      streak: info.nextStreak,
      totalPoints: (cur.loginStreak?.totalPoints || 0) + info.todayReward,
    },
    updatedAt: new Date().toISOString(),
  };

  writeLocalState(uid, nextState);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TCG_STATE_UPDATED_EVENT, { detail: { uid } }));
  }

  if (isFirebaseConfigured && db && uid) {
    try {
      await updateDoc(doc(db, 'users', uid), { tcgState: nextState });
    } catch (err) {
      console.error('Tages-Login-Bonus konnte nicht gespeichert werden:', err);
    }
  }

  return {
    ok: true,
    alreadyClaimed: false,
    reward: info.todayReward,
    streak: info.nextStreak,
    tomorrowReward: info.tomorrowReward,
  };
}

const pickRandom = (arr, excludeIds = null) => {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const filtered = excludeIds ? arr.filter((c) => !excludeIds.has(c.id)) : arr;
  const source = filtered.length > 0 ? filtered : arr;
  return source[Math.floor(Math.random() * source.length)];
};

const pickWeighted = (weightedPools) => {
  const total = weightedPools.reduce((sum, p) => sum + p.weight, 0);
  let r = Math.random() * total;
  for (const p of weightedPools) {
    r -= p.weight;
    if (r <= 0) return p.pool;
  }
  return weightedPools[weightedPools.length - 1].pool;
};

export function getCardRefundValue(card, isHolo = false) {
  if (!card) return DUPLICATE_REFUND.standard;
  const base = DUPLICATE_REFUND[card.type] ?? DUPLICATE_REFUND.standard;
  const holoExtra = isHolo && (card.type === 'standard' || card.type === 'star') ? DUPLICATE_REFUND.holoBonus : 0;
  return base + holoExtra;
}

// ============================================================================
// Deterministische Daily Specials für die Börse (wechseln täglich um 00:00 Uhr)
// ============================================================================
function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySpecialOffers(catalog, dateKey = getBerlinDateKey()) {
  if (!catalog?.pools) return [];
  const { pools } = catalog;
  const rng = createSeededRng(`kb-daily-market-v1:${dateKey}`);
  const used = new Set();

  const pickFrom = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const avail = arr.filter((c) => !used.has(c.id));
    const src = avail.length > 0 ? avail : arr;
    const picked = src[Math.floor(rng() * src.length)];
    if (picked) used.add(picked.id);
    return picked;
  };

  const offers = [];

  // Slot 1: Tages-Spieler (Standard, seltene 5 %-Chance auf Prism Holo!)
  const stdCard = pickFrom(pools.standard);
  if (stdCard) {
    const isHolo = rng() < 0.05;
    offers.push({
      id: `daily:${dateKey}:0:${stdCard.id}`,
      slotLabel: isHolo ? 'Tages-Holo' : 'Tages-Spieler',
      card: stdCard,
      isHolo,
      price: isHolo ? 320 : 90,
    });
  }

  // Slot 2: Tages-Star-Chrome (seltene 4 %-Chance auf Prism Holo!)
  const starCard = pickFrom(pools.star);
  if (starCard) {
    const isHolo = rng() < 0.04;
    offers.push({
      id: `daily:${dateKey}:1:${starCard.id}`,
      slotLabel: isHolo ? 'Holo-Star' : 'Star Chrome',
      card: starCard,
      isHolo,
      price: isHolo ? 560 : 280,
    });
  }

  // Slot 3: Tages-Vereinswappen
  const crestCard = pickFrom(pools.crest);
  if (crestCard) {
    offers.push({
      id: `daily:${dateKey}:2:${crestCard.id}`,
      slotLabel: 'Vereinswappen',
      card: crestCard,
      isHolo: false,
      price: 280,
    });
  }

  // Slot 4: Daily Highlight (rotiert: selten Mythic 6 %, Manager 44 %, Star Chrome 35 %, seltenes Holo 15 %)
  const hiRoll = rng();
  if (hiRoll < 0.06 && pools.trophy?.length) {
    const trophyCard = pickFrom(pools.trophy);
    if (trophyCard) {
      offers.push({
        id: `daily:${dateKey}:3:${trophyCard.id}`,
        slotLabel: 'Mythic-Deal',
        card: trophyCard,
        isHolo: false,
        price: 1150,
      });
    }
  } else if (hiRoll < 0.5 && pools.manager?.length) {
    const mgrCard = pickFrom(pools.manager);
    if (mgrCard) {
      offers.push({
        id: `daily:${dateKey}:3:${mgrCard.id}`,
        slotLabel: 'Manager-Deal',
        card: mgrCard,
        isHolo: false,
        price: 620,
      });
    }
  } else if (hiRoll < 0.85 && pools.star?.length) {
    const extraStar = pickFrom(pools.star);
    if (extraStar) {
      offers.push({
        id: `daily:${dateKey}:3:${extraStar.id}`,
        slotLabel: 'Star-Deal',
        card: extraStar,
        isHolo: false,
        price: 290,
      });
    }
  } else {
    const holoPick = (rng() < 0.35 ? pickFrom(pools.star) : null) || pickFrom(pools.standard);
    if (holoPick) {
      offers.push({
        id: `daily:${dateKey}:3:${holoPick.id}`,
        slotLabel: 'Holo-Highlight',
        card: holoPick,
        isHolo: true,
        price: holoPick.type === 'star' ? 580 : 340,
      });
    }
  }

  return offers;
}

// ============================================================================
// Pack-RNG-Engine für alle 4 Pack-Typen
// ============================================================================
export function rollPackCards(packId, catalog, currentOwned = {}) {
  const pack = PACK_DEFS.find((p) => p.id === packId) || PACK_DEFS[0];
  const { pools, cards } = catalog;
  const pickedIds = new Set();
  const results = [];

  const canBeHolo = (card) => card && (card.type === 'standard' || card.type === 'star');

  const addRoll = (card, forceHolo = false) => {
    if (!card) return;
    pickedIds.add(card.id);
    const isHolo = canBeHolo(card) && (forceHolo || Math.random() < (pack.odds?.holoChance || 0.08));
    results.push({ card, isHolo });
  };

  if (pack.id === 'missing') {
    // 100 % Duplikat-frei: bevorzugt noch fehlende Karten mit natürlicher Seltenheits-Mischung
    const missingCards = cards.filter((c) => !currentOwned[c.id]);
    if (missingCards.length === 0) {
      // Sammelheft komplett voll -> Rare-Karten mit erhöhter Holo-Jagd (18 %)
      const highPool = [...pools.star, ...pools.crest, ...pools.manager, ...pools.trophy];
      for (let i = 0; i < pack.cardCount; i++) {
        addRoll(pickRandom(highPool, pickedIds), Math.random() < 0.18);
      }
      return results;
    }

    const missingByType = {
      standard: missingCards.filter((c) => c.type === 'standard'),
      star: missingCards.filter((c) => c.type === 'star'),
      crest: missingCards.filter((c) => c.type === 'crest'),
      manager: missingCards.filter((c) => c.type === 'manager'),
      trophy: missingCards.filter((c) => c.type === 'trophy'),
    };

    for (let i = 0; i < pack.cardCount; i++) {
      const weights = [
        { pool: missingByType.standard, weight: missingByType.standard.length ? 62 : 0 },
        { pool: missingByType.star, weight: missingByType.star.length ? 19 : 0 },
        { pool: missingByType.crest, weight: missingByType.crest.length ? 9 : 0 },
        { pool: missingByType.manager, weight: missingByType.manager.length ? 7.5 : 0 },
        { pool: missingByType.trophy, weight: missingByType.trophy.length ? 2.5 : 0 },
      ].filter((w) => w.weight > 0);
      const chosenPool = weights.length ? pickWeighted(weights) : missingCards;
      const chosen = pickRandom(chosenPool, pickedIds) || pickRandom(missingCards, pickedIds) || pickRandom(cards, pickedIds);
      addRoll(chosen);
    }
    return results;
  }

  if (pack.id === 'collector') {
    // Slot 1-2: Überwiegend Standard mit Star-Chance
    addRoll(pickRandom(Math.random() < 0.22 ? pools.star : pools.standard, pickedIds));
    addRoll(pickRandom(Math.random() < 0.30 ? pools.star : pools.standard, pickedIds));
    // Slot 3: Garantiert Star oder Vereinswappen
    addRoll(pickRandom(Math.random() < 0.32 ? pools.crest : pools.star, pickedIds));
    // Slot 4: Rare-Slot
    addRoll(
      pickRandom(
        pickWeighted([
          { pool: pools.star, weight: 62 },
          { pool: pools.crest, weight: 24 },
          { pool: pools.manager, weight: 11 },
          { pool: pools.trophy, weight: 3 },
        ]),
        pickedIds
      )
    );
    // Slot 5 (Hit-Slot): Garantiert Manager oder seltene Trophäe/Ehre (16 %)
    const hitPool = Math.random() < 0.16 ? pools.trophy : pools.manager;
    addRoll(pickRandom(hitPool, pickedIds));
    return results;
  }

  if (pack.id === 'star') {
    // Slot 1-3: Bundesliga-Spieler (10 % Star-Chance)
    for (let i = 0; i < 3; i++) {
      addRoll(pickRandom(Math.random() < 0.10 ? pools.star : pools.standard, pickedIds));
    }
    // Slot 4: Garantiert Star-Spieler oder Vereinswappen
    addRoll(pickRandom(Math.random() < 0.26 ? pools.crest : pools.star, pickedIds));
    // Slot 5 (Glanz-Slot): seltene Manager & Trophäen
    const shinePool = pickWeighted([
      { pool: pools.standard, weight: 24 },
      { pool: pools.star, weight: 42 },
      { pool: pools.crest, weight: 18 },
      { pool: pools.manager, weight: 12 },
      { pool: pools.trophy, weight: 4 },
    ]);
    addRoll(pickRandom(shinePool, pickedIds));
    return results;
  }

  // Basis-Pack (200 Pkt): 4× Bundesliga-Spieler (6 % Star) + 1× Glanz-Slot
  for (let i = 0; i < 4; i++) {
    addRoll(pickRandom(Math.random() < 0.06 ? pools.star : pools.standard, pickedIds));
  }
  const bonusPool = pickWeighted([
    { pool: pools.standard, weight: 56 },
    { pool: pools.star, weight: 25 },
    { pool: pools.crest, weight: 10 },
    { pool: pools.manager, weight: 7 },
    { pool: pools.trophy, weight: 2 },
  ]);
  addRoll(pickRandom(bonusPool, pickedIds));
  return results;
}

// ============================================================================
// Zentrale React-Hook für das persönliche Sammelheft & Punkte-Konto
// ============================================================================
export function useTcgState({
  user,
  profile,
  kickbaseId,
  kickbaseName,
  catalog,
  isFirebaseConfigured,
}) {
  const uid = user?.uid || null;
  const [state, setState] = useState(() => pickNewerState(profile?.tcgState, readLocalState(uid)));

  useEffect(() => {
    setState(pickNewerState(profile?.tcgState, readLocalState(uid)));
  }, [uid, profile?.tcgState]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onExternalUpdate = () => {
      setState(pickNewerState(profile?.tcgState, readLocalState(uid)));
    };
    window.addEventListener(TCG_STATE_UPDATED_EVENT, onExternalUpdate);
    return () => window.removeEventListener(TCG_STATE_UPDATED_EVENT, onExternalUpdate);
  }, [uid, profile?.tcgState]);

  const pointsBreakdown = useMemo(() => {
    if (!catalog) {
      return {
        rawSeason1Points: null,
        startingPoints: TCG_CONFIG.minStartingPoints,
        usedMinFloor: true,
        season2Points: 0,
        totalEarned: TCG_CONFIG.minStartingPoints,
      };
    }
    return catalog.resolveEarnedPoints({ kickbaseId, kickbaseName });
  }, [catalog, kickbaseId, kickbaseName]);

  const loginBonusPoints = state.loginStreak?.totalPoints || 0;
  const balance = Math.max(
    0,
    pointsBreakdown.totalEarned +
      state.refundedPoints +
      state.bonusPoints +
      loginBonusPoints -
      state.spentPoints
  );

  const todayKey = getBerlinDateKey();
  const openedToday = state.daily.dateKey === todayKey ? state.daily.count : 0;
  const remainingToday = Math.max(0, TCG_CONFIG.maxPacksPerDay - openedToday);
  const dailyShopBoughtIds = useMemo(
    () => (state.dailyShop?.dateKey === todayKey ? state.dailyShop.boughtIds || [] : []),
    [state.dailyShop, todayKey]
  );
  const loginReward = useMemo(
    () => computeDailyLoginStatus(state.loginStreak),
    [state.loginStreak]
  );

  // Abgeleitete Sammler-Statistiken
  const stats = useMemo(() => {
    const ownedEntries = Object.entries(state.owned);
    const ownedCount = ownedEntries.length;
    let pastedCount = 0;
    let pendingPasteCount = 0;
    let holoCount = 0;
    let duplicateCount = 0;
    let duplicateValue = 0;

    for (const [id, entry] of ownedEntries) {
      if (entry.pasted) pastedCount += 1;
      else pendingPasteCount += 1;
      if (entry.holo) holoCount += 1;
      const extras = Math.max(0, (entry.count || 1) - 1);
      if (extras > 0) {
        duplicateCount += extras;
        const card = catalog?.cardsById?.[id];
        duplicateValue += extras * getCardRefundValue(card, false);
      }
    }

    const totalCount = catalog?.totalCount || 0;
    const progressPct = totalCount > 0 ? Math.round((ownedCount / totalCount) * 100) : 0;

    return {
      ownedCount,
      pastedCount,
      pendingPasteCount,
      holoCount,
      duplicateCount,
      duplicateValue,
      totalCount,
      progressPct,
    };
  }, [state.owned, catalog]);

  const persistState = useCallback(
    async (nextState) => {
      const stamped = { ...nextState, updatedAt: new Date().toISOString() };
      setState(stamped);
      writeLocalState(uid, stamped);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(TCG_STATE_UPDATED_EVENT, { detail: { uid } }));
      }

      if (!isFirebaseConfigured || !db || !uid) return;

      try {
        await updateDoc(doc(db, 'users', uid), {
          tcgState: stamped,
        });
      } catch (err) {
        console.error('TCG-Status konnte nicht in Firestore gespeichert werden:', err);
      }

      // Öffentlichen Fortschritt für die Sammler-Rangliste synchronisieren (best-effort)
      try {
        const ownedVals = Object.values(stamped.owned || {});
        const ownedCount = ownedVals.length;
        const holoCount = ownedVals.filter((e) => e.holo).length;
        const mgrCard = kickbaseId ? catalog?.cardsById?.[`mgr-${kickbaseId}`] : null;
        await setDoc(
          doc(db, 'tcg_leaderboard', uid),
          {
            uid,
            kickbaseId: kickbaseId ? String(kickbaseId) : null,
            name: kickbaseName || profile?.displayName || 'Manager',
            leagueName: mgrCard?.leagueName || profile?.league || '',
            leagueColor: mgrCard?.leagueColor || '#ff5c3e',
            ownedCount,
            holoCount,
            totalCount: catalog?.totalCount || 0,
            packsOpened: stamped.packsOpened || 0,
            updatedAt: stamped.updatedAt,
          },
          { merge: true }
        );
        leaderboardCache.ts = 0;
      } catch {
        // Falls firestore.rules für tcg_leaderboard noch nicht live sind, still ignorieren.
      }
    },
    [uid, isFirebaseConfigured, kickbaseId, kickbaseName, profile?.displayName, profile?.league, catalog]
  );

  // 1. Pack kaufen & öffnen
  const buyAndOpenPack = useCallback(
    (packId) => {
      if (!catalog) return { ok: false, error: 'Katalog lädt noch…' };
      const pack = PACK_DEFS.find((p) => p.id === packId);
      if (!pack) return { ok: false, error: 'Unbekanntes Päckchen.' };

      const curDateKey = getBerlinDateKey();
      const curOpenedToday = state.daily.dateKey === curDateKey ? state.daily.count : 0;
      if (curOpenedToday >= TCG_CONFIG.maxPacksPerDay) {
        return {
          ok: false,
          error: `Tageslimit erreicht (${TCG_CONFIG.maxPacksPerDay}/${TCG_CONFIG.maxPacksPerDay} Packs). Morgen um 00:00 Uhr geht es weiter!`,
        };
      }
      if (balance < pack.price) {
        return {
          ok: false,
          error: `Dir fehlen noch ${(pack.price - balance).toLocaleString('de-DE')} Punkte für dieses Päckchen.`,
        };
      }

      const rolled = rollPackCards(pack.id, catalog, state.owned);
      const nextOwned = { ...state.owned };
      const nowIso = new Date().toISOString();

      const revealedCards = rolled.map(({ card, isHolo }) => {
        const prev = nextOwned[card.id];
        const isNew = !prev;
        const isHoloUpgrade = Boolean(prev && isHolo && !prev.holo);
        const isDuplicate = Boolean(prev);

        if (isNew) {
          nextOwned[card.id] = {
            pasted: true,
            holo: isHolo,
            count: 1,
            firstAt: nowIso,
          };
        } else {
          nextOwned[card.id] = {
            ...prev,
            holo: Boolean(prev.holo || isHolo),
            count: (prev.count || 1) + 1,
          };
        }

        return {
          card,
          isHolo,
          isNew,
          isHoloUpgrade,
          isDuplicate,
          refundValue: getCardRefundValue(card, isHolo),
        };
      });

      const nextState = {
        ...state,
        owned: nextOwned,
        spentPoints: state.spentPoints + pack.price,
        daily: { dateKey: curDateKey, count: curOpenedToday + 1 },
        packsOpened: state.packsOpened + 1,
      };

      persistState(nextState);
      return { ok: true, pack, cards: revealedCards };
    },
    [catalog, state, balance, persistState]
  );

  // 2. Einzelne Karte einheften
  const pasteCard = useCallback(
    (cardId) => {
      const entry = state.owned[cardId];
      if (!entry || entry.pasted) return;
      persistState({
        ...state,
        owned: {
          ...state.owned,
          [cardId]: { ...entry, pasted: true },
        },
      });
    },
    [state, persistState]
  );

  // 3. Alle Karten eines Kapitels oder alle neuen Karten einheften
  const pasteCards = useCallback(
    (cardIds = null) => {
      const targetSet = cardIds ? new Set(cardIds) : null;
      let changed = false;
      const nextOwned = { ...state.owned };
      for (const [id, entry] of Object.entries(nextOwned)) {
        if (entry.pasted) continue;
        if (targetSet && !targetSet.has(id)) continue;
        nextOwned[id] = { ...entry, pasted: true };
        changed = true;
      }
      if (!changed) return 0;
      persistState({ ...state, owned: nextOwned });
      return 1;
    },
    [state, persistState]
  );

  // 4. Duplikat(e) gegen Punkte eintauschen
  const recycleDuplicate = useCallback(
    (cardId, qty = 1) => {
      const entry = state.owned[cardId];
      const available = Math.max(0, (entry?.count || 1) - 1);
      const take = Math.min(available, Math.max(1, qty));
      if (take <= 0) return 0;

      const card = catalog?.cardsById?.[cardId];
      const gain = take * getCardRefundValue(card, false);
      persistState({
        ...state,
        owned: {
          ...state.owned,
          [cardId]: { ...entry, count: entry.count - take },
        },
        refundedPoints: state.refundedPoints + gain,
      });
      return gain;
    },
    [state, catalog, persistState]
  );

  const recycleAllDuplicates = useCallback(() => {
    let totalGain = 0;
    const nextOwned = { ...state.owned };
    for (const [id, entry] of Object.entries(nextOwned)) {
      const extras = Math.max(0, (entry.count || 1) - 1);
      if (extras <= 0) continue;
      const card = catalog?.cardsById?.[id];
      totalGain += extras * getCardRefundValue(card, false);
      nextOwned[id] = { ...entry, count: 1 };
    }
    if (totalGain <= 0) return 0;
    persistState({
      ...state,
      owned: nextOwned,
      refundedPoints: state.refundedPoints + totalGain,
    });
    return totalGain;
  }, [state, catalog, persistState]);

  // 5. Seiten-Abschluss-Bonus (+200 Pkt) abholen
  const claimPageBonus = useCallback(
    (chapterId) => {
      if (!catalog || state.claimedPages.includes(chapterId)) return 0;
      const chapter = catalog.chapters.find((c) => c.id === chapterId);
      if (!chapter || chapter.cardIds.length === 0) return 0;
      const allPasted = chapter.cardIds.every((id) => state.owned[id]?.pasted);
      if (!allPasted) return 0;

      const bonus = TCG_CONFIG.pageBonusPoints;
      persistState({
        ...state,
        claimedPages: [...state.claimedPages, chapterId],
        bonusPoints: state.bonusPoints + bonus,
      });
      return bonus;
    },
    [catalog, state, persistState]
  );

  // 6. Tägliche Anmelde-Belohnung abholen (steigt täglich bis max. 200 Pkt)
  const claimDailyLogin = useCallback(() => {
    if (!TCG_CONFIG.dailyLoginBonusEnabled) return { ok: false, reward: 0, streak: 0 };
    const info = computeDailyLoginStatus(state.loginStreak);
    if (info.claimedToday) return { ok: false, reward: 0, streak: info.currentStreak };
    const nextState = {
      ...state,
      loginStreak: {
        lastClaimDate: info.todayKey,
        streak: info.nextStreak,
        totalPoints: (state.loginStreak?.totalPoints || 0) + info.todayReward,
      },
    };
    persistState(nextState);
    return { ok: true, reward: info.todayReward, streak: info.nextStreak };
  }, [state, persistState]);

  // 7. Admin-Testphasen-Reset: Punkte, Tageslimit (0/5), Karten & Streak sauber zurücksetzen
  const resetTestState = useCallback(
    (keepCards = false) => {
      if (keepCards) {
        persistState({
          ...state,
          spentPoints: 0,
          refundedPoints: 0,
          bonusPoints: 0,
          daily: { dateKey: '', count: 0 },
          dailyShop: { dateKey: '', boughtIds: [] },
          loginStreak: { lastClaimDate: '', streak: 0, totalPoints: 0 },
        });
      } else {
        persistState({
          ...EMPTY_STATE,
          testResetVersion: TCG_CONFIG.testResetVersion,
        });
      }
    },
    [state, persistState]
  );

  // 8. Hilfsfunktionen für die Tauschbörse (Karten reservieren / gutschreiben / Punkte anpassen)
  const adjustForMarket = useCallback(
    ({ removeCardId = null, addCard = null, spendPoints = 0, gainPoints = 0 }) => {
      const nextOwned = { ...state.owned };
      if (removeCardId) {
        const cur = nextOwned[removeCardId];
        if (!cur) return false;
        if ((cur.count || 1) <= 1) {
          delete nextOwned[removeCardId];
        } else {
          nextOwned[removeCardId] = { ...cur, count: cur.count - 1 };
        }
      }
      if (addCard?.cardId) {
        const prev = nextOwned[addCard.cardId];
        if (prev) {
          nextOwned[addCard.cardId] = {
            ...prev,
            holo: Boolean(prev.holo || addCard.isHolo),
            count: (prev.count || 1) + 1,
          };
        } else {
          nextOwned[addCard.cardId] = {
            pasted: true,
            holo: Boolean(addCard.isHolo),
            count: 1,
            firstAt: new Date().toISOString(),
          };
        }
      }
      persistState({
        ...state,
        owned: nextOwned,
        spentPoints: Math.max(0, state.spentPoints + (Number(spendPoints) || 0)),
        refundedPoints: Math.max(0, state.refundedPoints + (Number(gainPoints) || 0)),
      });
      return true;
    },
    [state, persistState]
  );

  // 9. Daily Special auf der Börse kaufen (1× pro Karte & Tag, ab 00:00 neu gemischt)
  const buyDailySpecial = useCallback(
    (offer) => {
      if (!offer?.card) return { ok: false, error: 'Angebot ungültig.' };
      const curDateKey = getBerlinDateKey();
      const prevBought =
        state.dailyShop?.dateKey === curDateKey ? state.dailyShop.boughtIds || [] : [];
      if (prevBought.includes(offer.id)) {
        return { ok: false, error: 'Heute bereits gekauft!' };
      }
      if (balance < offer.price) {
        return {
          ok: false,
          error: `Dir fehlen noch ${(offer.price - balance).toLocaleString('de-DE')} Pkt.`,
        };
      }

      const nextOwned = { ...state.owned };
      const prev = nextOwned[offer.card.id];
      if (prev) {
        nextOwned[offer.card.id] = {
          ...prev,
          holo: Boolean(prev.holo || offer.isHolo),
          count: (prev.count || 1) + 1,
        };
      } else {
        nextOwned[offer.card.id] = {
          pasted: true,
          holo: Boolean(offer.isHolo),
          count: 1,
          firstAt: new Date().toISOString(),
        };
      }

      persistState({
        ...state,
        owned: nextOwned,
        spentPoints: state.spentPoints + offer.price,
        dailyShop: {
          dateKey: curDateKey,
          boughtIds: [...prevBought, offer.id],
        },
      });
      return { ok: true };
    },
    [state, balance, persistState]
  );

  return {
    state,
    balance,
    pointsBreakdown,
    loginBonusPoints,
    loginReward,
    openedToday,
    remainingToday,
    dailyShopBoughtIds,
    stats,
    buyAndOpenPack,
    buyDailySpecial,
    pasteCard,
    pasteCards,
    recycleDuplicate,
    recycleAllDuplicates,
    claimPageBonus,
    claimDailyLogin,
    resetTestState,
    adjustForMarket,
  };
}

// ============================================================================
// Sammler-Rangliste (liest tcg_leaderboard, Fallback für Admins auf users)
// ============================================================================
export function useTcgLeaderboard({
  isAdmin,
  isApproved,
  isFirebaseConfigured,
  ownEntry,
  enabled = true,
}) {
  const [entries, setEntries] = useState(() => leaderboardCache.entries || []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const load = async () => {
      if (!isFirebaseConfigured || !db || (!isApproved && !isAdmin)) {
        setEntries(ownEntry ? [ownEntry] : []);
        return;
      }

      if (Date.now() - leaderboardCache.ts < LEADERBOARD_CACHE_TTL_MS && leaderboardCache.entries.length > 0) {
        setEntries(leaderboardCache.entries);
        return;
      }

      setLoading(true);
      let list = [];
      try {
        const snap = await getDocs(collection(db, 'tcg_leaderboard'));
        snap.forEach((d) => {
          const v = d.data();
          if (v && typeof v.ownedCount === 'number') {
            list.push({ id: d.id, ...v });
          }
        });
      } catch {
        // Fallback für Admins: direkt aus users lesen
        if (isAdmin) {
          try {
            const snap = await getDocs(collection(db, 'users'));
            snap.forEach((d) => {
              const u = d.data();
              const ownedObj = u?.tcgState?.owned;
              if (!ownedObj || typeof ownedObj !== 'object') return;
              const vals = Object.values(ownedObj);
              if (vals.length === 0) return;
              list.push({
                id: d.id,
                uid: d.id,
                kickbaseId: u.kickbaseId ? String(u.kickbaseId) : null,
                name: u.kickbaseName || u.displayName || 'Manager',
                leagueName: u.league || '',
                leagueColor: '#ff5c3e',
                ownedCount: vals.length,
                holoCount: vals.filter((e) => e.holo).length,
                packsOpened: u.tcgState?.packsOpened || 0,
              });
            });
          } catch {
            // ignore
          }
        }
      }

      if (!cancelled) {
        leaderboardCache = { ts: Date.now(), entries: list };
        setEntries(list);
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [enabled, isAdmin, isApproved, isFirebaseConfigured, ownEntry?.ownedCount, ownEntry?.holoCount]);

  const merged = useMemo(() => {
    const byKey = new Map();
    entries.forEach((e) => {
      const k = e.uid || e.id || e.kickbaseId || e.name;
      byKey.set(String(k), e);
    });
    if (ownEntry && (ownEntry.ownedCount > 0 || byKey.size === 0)) {
      const k = ownEntry.uid || ownEntry.kickbaseId || ownEntry.name;
      byKey.set(String(k), ownEntry);
    }
    return [...byKey.values()].sort((a, b) => {
      if ((b.ownedCount || 0) !== (a.ownedCount || 0)) return (b.ownedCount || 0) - (a.ownedCount || 0);
      return (b.holoCount || 0) - (a.holoCount || 0);
    });
  }, [entries, ownEntry]);

  return { entries: merged, loading };
}
