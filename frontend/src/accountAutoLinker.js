import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import {
  ENTRY_FEE_CONFIG,
  getEntryFeeStatus,
  normalizeEntryFeeKey,
  resolveEntryFeeKickbaseName,
} from './entryFeeConfig';

// Explizite Zuordnungen (Realname / Spitzname -> Kickbase-Name), die sich
// nicht rein ueber eine exakte Namensgleichheit ableiten lassen.
const KNOWN_ALIAS_RULES = [
  {
    kickbaseName: 'AchtSieben',
    kickbaseId: '3779246',
    match: (ctx) =>
      ctx.firstNames.includes('florian') ||
      ctx.tokens.includes('florian') ||
      ctx.haystack.includes('nichols') ||
      ctx.haystack.includes('nicols') ||
      ctx.haystack.includes('nikols') ||
      ctx.compactHaystack.includes('achtsieben'),
  },
  {
    kickbaseName: 'Marci',
    kickbaseId: '3906287',
    match: (ctx) =>
      ctx.tokens.includes('marci') ||
      ctx.firstNames.includes('marcel') ||
      ctx.exactNames.includes('marcel'),
  },
  {
    kickbaseName: 'thep',
    kickbaseId: '3533606',
    match: (ctx) =>
      ctx.exactNames.includes('thep') ||
      ctx.tokens.includes('thep') ||
      ctx.emailLocal.includes('thep'),
  },
  {
    kickbaseName: 'mikiyas',
    kickbaseId: '816538',
    match: (ctx) =>
      ctx.exactNames.includes('mikiyas') ||
      ctx.tokens.includes('mikiyas') ||
      ctx.firstNames.includes('mikiyas') ||
      ctx.emailLocal.includes('mikiyas'),
  },
  {
    kickbaseName: 'LIONEL CASHI',
    kickbaseId: '3671755',
    match: (ctx) =>
      ctx.firstNames.includes('lion') ||
      ctx.firstNames.includes('lionel') ||
      ctx.tokens.includes('lion') ||
      ctx.tokens.includes('lionel') ||
      ctx.haystack.includes('cashi'),
  },
  {
    kickbaseName: 'Niko018',
    kickbaseId: '1351171',
    match: (ctx) =>
      ctx.firstNames.includes('niko') ||
      ctx.firstNames.includes('nico') ||
      ctx.tokens.includes('niko018') ||
      ctx.haystack.includes('niko018'),
  },
  {
    kickbaseName: 'Die krustigste aller Kroketten',
    kickbaseId: '2938464',
    match: (ctx) =>
      ctx.haystack.includes('krokette') ||
      ctx.haystack.includes('krustig'),
  },
];

// Bekannte Doppel-Account-Personengruppen, die automatisch zu einem Account
// zusammengeführt werden sollen.
const DUPLICATE_MERGE_GROUPS = [
  {
    key: 'zettl',
    label: 'Zettl',
    match: (ctx) =>
      ctx.tokens.includes('zettl') ||
      ctx.haystack.includes('zettl') ||
      ctx.emailLocal.includes('zettl'),
  },
];

function stripAccents(str) {
  return String(str || '')
    .replace(/ß/g, 'ss')
    .replace(/ẞ/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function compactKey(str) {
  return stripAccents(str).replace(/[^a-z0-9]/g, '');
}

export function buildUserIdentityContext(userDoc) {
  const rawNames = [
    userDoc?.kickbaseName,
    userDoc?.application?.kickbaseName,
    userDoc?.displayName,
    userDoc?.application?.name,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  const exactNames = rawNames.map((v) => normalizeEntryFeeKey(stripAccents(v)));
  const firstNames = exactNames.map((n) => n.split(' ')[0]).filter(Boolean);
  const emailLocal = stripAccents(String(userDoc?.email || '').split('@')[0]);
  const haystack = `${exactNames.join(' ')} ${emailLocal}`.trim();
  const compactHaystack = compactKey(haystack);
  const tokens = haystack
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  return { rawNames, exactNames, firstNames, emailLocal, haystack, compactHaystack, tokens };
}

/**
 * Liefert einen bekannten Alias-Kickbase-Namen (z. B. Florian Nicholsen -> AchtSieben,
 * Marcel -> Marci, thep -> thep, mikiyas -> mikiyas), falls eindeutig erkannt.
 */
export function resolveKnownAlias(userDoc) {
  if (!userDoc) return null;
  const ctx = buildUserIdentityContext(userDoc);
  for (const rule of KNOWN_ALIAS_RULES) {
    if (rule.match(ctx)) {
      return { name: rule.kickbaseName, id: rule.kickbaseId };
    }
  }
  return null;
}

/**
 * Prüft, ob ein Nutzer zu einer bekannten Doppel-Account-Gruppe gehört (z. B. "zettl").
 */
export function resolveDuplicateGroupKey(userDoc) {
  if (!userDoc) return null;
  const ctx = buildUserIdentityContext(userDoc);
  for (const g of DUPLICATE_MERGE_GROUPS) {
    if (g.match(ctx)) return g.key;
  }
  return null;
}

/**
 * Extrahiert alle Manager ({ id, name, league }) aus einer data.json-Struktur.
 */
export function extractManagersFromData(dataJson) {
  const list = [];
  (dataJson?.leagues || []).forEach((league) => {
    (league.users || []).forEach((u) => {
      if (u?.id != null && u?.name) {
        list.push({ id: String(u.id), name: String(u.name).trim(), league: league.name });
      }
    });
  });
  return list;
}

/**
 * Sucht für ein Firestore-Nutzerdokument den eindeutigen Kickbase-Manager in
 * `managers` (aus data.json):
 *  1. Explizite bekannte Aliase (Florian Nicholsen -> AchtSieben, Marcel -> Marci, thep, mikiyas)
 *  2. Exakter Abgleich über kickbaseName / application.kickbaseName (case- & akzent-insensitiv)
 *  3. Kompakt-Abgleich ohne Sonderzeichen/Leerzeichen (z. B. "Lion" -> "Lion")
 *  4. Eindeutiger Vor-/Anzeigenamen-Abgleich (nur wenn exakt 1 Manager passt!)
 */
export function resolveKickbaseMatchForUser(userDoc, managers) {
  if (!userDoc || !Array.isArray(managers) || managers.length === 0) return null;

  const byId = new Map(managers.map((m) => [String(m.id), m]));
  const byNorm = new Map();
  const byCompact = new Map();
  managers.forEach((m) => {
    const nk = normalizeEntryFeeKey(stripAccents(m.name));
    const ck = compactKey(m.name);
    if (nk) byNorm.set(nk, [...(byNorm.get(nk) || []), m]);
    if (ck) byCompact.set(ck, [...(byCompact.get(ck) || []), m]);
  });

  // 1. Bekannte Aliase (nur wenn noch keine andere kickbaseId gesetzt ist)
  const alias = resolveKnownAlias(userDoc);
  if (alias) {
    const existingById = byId.get(String(alias.id));
    if (existingById) return existingById;
    const normHits = byNorm.get(normalizeEntryFeeKey(stripAccents(alias.name))) || [];
    if (normHits.length === 1) return normHits[0];
    return { id: String(alias.id), name: alias.name, league: null };
  }

  // 2. Explizit hinterlegter Kickbase-Name (Profil oder Bewerbungsformular)
  const explicitCandidates = [
    userDoc.kickbaseName,
    userDoc.application?.kickbaseName,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  for (const cand of explicitCandidates) {
    const nk = normalizeEntryFeeKey(stripAccents(cand));
    const normHits = byNorm.get(nk) || [];
    if (normHits.length === 1) return normHits[0];

    const ck = compactKey(cand);
    if (ck.length >= 3) {
      const compactHits = byCompact.get(ck) || [];
      if (compactHits.length === 1) return compactHits[0];
    }
  }

  // 3. Eindeutiger Abgleich über Anzeigenamen / Vornamen (z. B. "Lion", "Mikiyas")
  const ctx = buildUserIdentityContext(userDoc);
  for (const name of [...ctx.exactNames, ...ctx.firstNames]) {
    if (!name || name.length < 3) continue;
    const normHits = byNorm.get(name) || [];
    if (normHits.length === 1) return normHits[0];
    const ck = compactKey(name);
    if (ck.length >= 4) {
      const compactHits = byCompact.get(ck) || [];
      if (compactHits.length === 1) return compactHits[0];
    }
  }

  return null;
}

const FEE_PRIORITY = { confirmed: 3, claimed: 2, opted_out: 1, open: 0 };

function toMillis(val) {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const p = Date.parse(val);
  return Number.isNaN(p) ? 0 : p;
}

function pickPrimaryAccount(accounts) {
  return [...accounts].sort((a, b) => {
    const feeDiff =
      (FEE_PRIORITY[getEntryFeeStatus(b)] ?? 0) - (FEE_PRIORITY[getEntryFeeStatus(a)] ?? 0);
    if (feeDiff !== 0) return feeDiff;
    const idDiff = (b.kickbaseId ? 1 : 0) - (a.kickbaseId ? 1 : 0);
    if (idDiff !== 0) return idDiff;
    const appDiff = (b.status === 'approved' ? 1 : 0) - (a.status === 'approved' ? 1 : 0);
    if (appDiff !== 0) return appDiff;
    const actDiff = toMillis(b.lastActiveAt) - toMillis(a.lastActiveAt);
    if (actDiff !== 0) return actDiff;
    const tokDiff =
      (Array.isArray(b.fcmTokens) ? b.fcmTokens.length : 0) -
      (Array.isArray(a.fcmTokens) ? a.fcmTokens.length : 0);
    if (tokDiff !== 0) return tokDiff;
    return toMillis(a.createdAt) - toMillis(b.createdAt);
  })[0];
}

/**
 * Plant alle noch offenen automatischen Account-Verknüpfungen (kickbaseId/kickbaseName)
 * sowie das Zusammenführen bekannter Doppel-Accounts (z. B. die beiden Zettl-Accounts).
 */
export function planAdminAccountSync(users, managers) {
  const linkUpdates = [];
  const mergePlans = [];
  const activeUsers = (Array.isArray(users) ? users : []).filter((u) => u && !u.mergedInto);

  // 1. Bekannte Doppel-Accounts zusammenführen (z. B. Zettl)
  const grouped = new Map();
  for (const u of activeUsers) {
    const gKey = resolveDuplicateGroupKey(u);
    if (!gKey) continue;
    if (!grouped.has(gKey)) grouped.set(gKey, []);
    grouped.get(gKey).push(u);
  }

  const mergedSecondaryIds = new Set();
  for (const [groupKey, groupUsers] of grouped.entries()) {
    if (groupUsers.length < 2) continue;
    const primary = pickPrimaryAccount(groupUsers);
    const secondaries = groupUsers.filter((u) => u.id !== primary.id);
    secondaries.forEach((s) => mergedSecondaryIds.add(s.id));

    const primaryPatch = {};
    const mergedTokens = new Set(Array.isArray(primary.fcmTokens) ? primary.fcmTokens : []);
    const mergedCardsById = new Map();
    (Array.isArray(primary.savedCards) ? primary.savedCards : []).forEach((c) => {
      if (c?.id) mergedCardsById.set(c.id, c);
    });

    let bestFee = primary.entryFee || null;
    let bestFeeRank = FEE_PRIORITY[getEntryFeeStatus(primary)] ?? 0;

    for (const sec of secondaries) {
      if (!primary.kickbaseId && !primaryPatch.kickbaseId && sec.kickbaseId) {
        primaryPatch.kickbaseId = String(sec.kickbaseId);
      }
      if (!primary.kickbaseName && !primaryPatch.kickbaseName && sec.kickbaseName) {
        primaryPatch.kickbaseName = sec.kickbaseName;
      }
      if (!primary.application && !primaryPatch.application && sec.application) {
        primaryPatch.application = sec.application;
      }
      if (primary.status !== 'approved' && sec.status === 'approved') {
        primaryPatch.status = 'approved';
      }
      const secRank = FEE_PRIORITY[getEntryFeeStatus(sec)] ?? 0;
      if (secRank > bestFeeRank && sec.entryFee) {
        bestFee = sec.entryFee;
        bestFeeRank = secRank;
      }
      (Array.isArray(sec.fcmTokens) ? sec.fcmTokens : []).forEach((t) => mergedTokens.add(t));
      (Array.isArray(sec.savedCards) ? sec.savedCards : []).forEach((c) => {
        if (c?.id && !mergedCardsById.has(c.id)) mergedCardsById.set(c.id, c);
      });
    }

    if (bestFee && bestFee !== primary.entryFee) {
      primaryPatch.entryFee = { ...bestFee, excluded: false };
    }
    if (mergedTokens.size > (Array.isArray(primary.fcmTokens) ? primary.fcmTokens.length : 0)) {
      primaryPatch.fcmTokens = [...mergedTokens];
    }
    if (mergedCardsById.size > (Array.isArray(primary.savedCards) ? primary.savedCards.length : 0)) {
      primaryPatch.savedCards = [...mergedCardsById.values()];
    }
    primaryPatch.mergedSecondaryUids = [
      ...new Set([...(primary.mergedSecondaryUids || []), ...secondaries.map((s) => s.id)]),
    ];

    mergePlans.push({
      groupKey,
      primary,
      secondaries,
      primaryPatch,
    });
  }

  // 2. Unverknüpfte Accounts mit Kickbase-IDs aus data.json verknüpfen
  const takenKickbaseIds = new Set(
    activeUsers
      .filter((u) => !mergedSecondaryIds.has(u.id) && u.kickbaseId)
      .map((u) => String(u.kickbaseId))
  );

  for (const u of activeUsers) {
    if (mergedSecondaryIds.has(u.id)) continue;
    if (u.status === 'rejected') continue;
    if (u.kickbaseId) continue;

    const match = resolveKickbaseMatchForUser(u, managers);
    if (!match || !match.id) continue;
    if (takenKickbaseIds.has(String(match.id))) continue;

    takenKickbaseIds.add(String(match.id));
    linkUpdates.push({
      user: u,
      kickbaseId: String(match.id),
      kickbaseName: match.name,
      previousName: resolveEntryFeeKickbaseName(u) || u.displayName || u.email || u.id,
    });
  }

  return { linkUpdates, mergePlans };
}

/**
 * Führt die geplanten Verknüpfungen & Account-Zusammenführungen atomar in Firestore aus.
 */
export async function applyAdminAccountSync({ linkUpdates, mergePlans }) {
  if (!db) return { linked: 0, merged: 0 };
  if (linkUpdates.length === 0 && mergePlans.length === 0) return { linked: 0, merged: 0 };

  const batch = writeBatch(db);

  for (const plan of mergePlans) {
    batch.update(doc(db, 'users', plan.primary.id), {
      ...plan.primaryPatch,
      updatedAt: serverTimestamp(),
    });
    for (const sec of plan.secondaries) {
      const existingFee = sec.entryFee?.season === ENTRY_FEE_CONFIG.seasonKey ? sec.entryFee : {};
      batch.update(doc(db, 'users', sec.id), {
        mergedInto: plan.primary.id,
        mergedAt: serverTimestamp(),
        entryFee: {
          ...existingFee,
          season: ENTRY_FEE_CONFIG.seasonKey,
          amountEur: existingFee.amountEur || ENTRY_FEE_CONFIG.amountEur,
          status: 'excluded',
          excluded: true,
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  for (const item of linkUpdates) {
    batch.update(doc(db, 'users', item.user.id), {
      kickbaseId: item.kickbaseId,
      kickbaseName: item.kickbaseName,
      autoLinkedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  return { linked: linkUpdates.length, merged: mergePlans.length };
}
