import { useEffect, useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { WRAPPED_CONFIG } from './wrapped/wrappedConfig';
import { formatMoneyShort } from './wrapped/wrappedData';

const ALBUM_STORAGE_PREFIX = 'kb_card_album_v1:';
const ARCHIVED_ALBUM_CARDS_URL = '/archive/season-1-26-27/album-cards.json';

let archivedAlbumCache = null;
let archivedAlbumPending = null;

export function loadArchivedAlbumCards() {
  if (archivedAlbumCache) return Promise.resolve(archivedAlbumCache);
  if (!archivedAlbumPending) {
    archivedAlbumPending = fetch(ARCHIVED_ALBUM_CARDS_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        archivedAlbumCache = json?.byKickbaseId && typeof json.byKickbaseId === 'object'
          ? json.byKickbaseId
          : {};
        return archivedAlbumCache;
      })
      .catch(() => {
        archivedAlbumCache = {};
        return archivedAlbumCache;
      });
  }
  return archivedAlbumPending;
}

export function normalizeAlbumCardLabels(card) {
  if (!card) return card;
  const isLegacyPoty =
    card.edition === 'Hinrunde 26/27' ||
    card.campaignId === 'hinrunde-26-27' ||
    card.variant === 'poty';
  if (isLegacyPoty && card.edition === 'Hinrunde 26/27') {
    return {
      ...card,
      edition: 'Season 1 Wrapped',
      editionLabel: 'SEASON 1 WRAPPED · POTY',
    };
  }
  if (card.editionLabel === 'SEASON 1 · HINRUNDE 26/27') {
    return {
      ...card,
      editionLabel: 'SEASON 1 · 26/27',
    };
  }
  return card;
}

export function mergeWithArchivedCards(userCards, archivedCards) {
  const byId = new Map();
  (Array.isArray(userCards) ? userCards : []).forEach((c) => {
    if (c && c.id && c.rating) byId.set(c.id, normalizeAlbumCardLabels(c));
  });
  (Array.isArray(archivedCards) ? archivedCards : []).forEach((c) => {
    if (c && c.id && c.rating && !byId.has(c.id)) byId.set(c.id, normalizeAlbumCardLabels(c));
  });
  return [...byId.values()].sort(
    (a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime()
  );
}

export function useUserAlbumCards(profile, uid, kickbaseId) {
  const [archivedById, setArchivedById] = useState(archivedAlbumCache);

  useEffect(() => {
    if (!kickbaseId) return undefined;
    let cancelled = false;
    loadArchivedAlbumCards().then((map) => {
      if (!cancelled) setArchivedById(map);
    });
    return () => {
      cancelled = true;
    };
  }, [kickbaseId]);

  return useMemo(() => {
    const base = resolveUserAlbumCards(profile, uid);
    const archived = kickbaseId && archivedById ? (archivedById[String(kickbaseId)] || []) : [];
    return mergeWithArchivedCards(base, archived);
  }, [profile, uid, kickbaseId, archivedById]);
}

export function formatShortPokalLabel(pokal) {
  if (!pokal?.participated) return '—';
  if (pokal.isChampion) return 'SIEGER';
  const r = pokal.furthestRound || '—';
  if (r === 'Sechzehntelfinale') return 'Runde 32';
  return r;
}

export function buildPotyCardId(managerId, campaignId = WRAPPED_CONFIG.campaignId) {
  return `poty-${campaignId}-${String(managerId || 'unknown')}`;
}

export function buildStandardCardId(managerId, seasonKey = '26-27') {
  return `standard-${seasonKey}-${String(managerId || 'unknown')}`;
}

export function buildSavedStandardCard({ kickbaseId, rating, backStats }) {
  if (!rating) return null;
  const tierLabelMap = { gold: 'Gold', silver: 'Silber', bronze: 'Bronze' };
  const tierLabel = tierLabelMap[rating.cardTier] || 'Standard';

  return {
    id: buildStandardCardId(kickbaseId),
    campaignId: 'saison-26-27-standard',
    edition: `Saison 26/27 · ${tierLabel}`,
    editionLabel: 'SAISON 26/27',
    variant: 'default',
    savedAt: new Date().toISOString(),
    rating: {
      name: rating.name,
      score: rating.score,
      level: rating.level,
      cardTier: rating.cardTier || 'gold',
      league: rating.league || '',
      kad: rating.kad,
      pkt: rating.pkt,
      kon: rating.kon,
      pro: rating.pro,
      eff: rating.eff,
      dis: rating.dis,
    },
    backStats: {
      name: rating.name,
      leagueName: rating.league || '',
      rank: backStats?.rank ?? null,
      points: backStats?.points ?? 0,
      pokalLabel: backStats?.pokalLabel || '—',
      squadValue: backStats?.squadValue ?? null,
      tradingProfitRaw: backStats?.tradingProfit ?? null,
      wert: backStats?.squadValue != null ? formatMoneyShort(backStats.squadValue).replace(' €', '') : '—',
      tradingProfit:
        backStats?.tradingProfit != null
          ? formatMoneyShort(backStats.tradingProfit, { signed: true }).replace(' €', '')
          : '—',
      personaTitle: rating.level || null,
    },
  };
}

export function buildSavedPotyCard(wrapped) {
  if (!wrapped?.rating) return null;

  const tradingStr =
    wrapped.transfers?.weightedProfit != null
      ? formatMoneyShort(wrapped.transfers.weightedProfit, { signed: true }).replace(' €', '')
      : `${wrapped.transfers?.totalCount ?? 0} Deals`;
  const wertStr = wrapped.estimatedBudgetNum
    ? formatMoneyShort(wrapped.estimatedBudgetNum).replace(' €', '')
    : '—';

  return {
    id: buildPotyCardId(wrapped.id),
    campaignId: WRAPPED_CONFIG.campaignId,
    edition: 'Season 1 Wrapped',
    editionLabel: 'SEASON 1 WRAPPED · POTY',
    variant: 'poty',
    savedAt: new Date().toISOString(),
    rating: {
      name: wrapped.rating.name || wrapped.name,
      score: wrapped.rating.score,
      level: wrapped.rating.level,
      cardTier: wrapped.rating.cardTier || 'gold',
      league: wrapped.leagueName || wrapped.rating.league || '',
      kad: wrapped.rating.kad,
      pkt: wrapped.rating.pkt,
      kon: wrapped.rating.kon,
      pro: wrapped.rating.pro,
      eff: wrapped.rating.eff,
      dis: wrapped.rating.dis,
    },
    backStats: {
      name: wrapped.name,
      leagueName: wrapped.leagueName || '',
      rank: wrapped.rank ?? null,
      points: wrapped.points ?? 0,
      pokalLabel: formatShortPokalLabel(wrapped.pokal),
      wert: wertStr,
      tradingProfit: tradingStr,
      personaTitle: wrapped.persona?.title || null,
    },
  };
}

export function readLocalAlbumCards(uid) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${ALBUM_STORAGE_PREFIX}${uid || 'anon'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c) => c && c.id && c.rating) : [];
  } catch {
    return [];
  }
}

export function writeLocalAlbumCards(uid, cards) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${ALBUM_STORAGE_PREFIX}${uid || 'anon'}`, JSON.stringify(cards));
  } catch {
    // ignore storage errors
  }
}

export function resolveUserAlbumCards(profile, uid) {
  const remote = Array.isArray(profile?.savedCards)
    ? profile.savedCards.filter((c) => c && c.id && c.rating)
    : [];
  const local = readLocalAlbumCards(uid);
  if (remote.length === 0) return local;
  if (local.length === 0) return remote;

  const byId = new Map();
  remote.forEach((c) => byId.set(c.id, c));
  local.forEach((c) => {
    if (!byId.has(c.id)) byId.set(c.id, c);
  });
  return [...byId.values()].sort(
    (a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime()
  );
}

export async function saveCardToAlbum({ uid, profile, card, isFirebaseConfigured }) {
  if (!card?.id) return { ok: false, cards: [] };
  const current = resolveUserAlbumCards(profile, uid);
  const next = [card, ...current.filter((c) => c.id !== card.id)];
  writeLocalAlbumCards(uid, next);

  if (isFirebaseConfigured && db && uid) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        savedCards: next,
      });
    } catch (err) {
      console.error('Konnte Karte nicht in Firestore speichern:', err);
      return { ok: true, syncedRemote: false, cards: next };
    }
  }
  return { ok: true, syncedRemote: true, cards: next };
}
