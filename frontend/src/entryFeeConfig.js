// Zentrale Konfiguration für den freiwilligen PayPal-Startgeld-Spendenpool.
// Der kanonische Link verzichtet bewusst auf E-Mail-Tracking-Parameter.
export const ENTRY_FEE_CONFIG = {
  seasonKey: '2026-27',
  seasonLabel: 'Saison 26/27',
  amountEur: 5,
  paypalPoolUrl: 'https://www.paypal.com/pool/9v5DZl4boT',
};

// Manager, die für die kommende Runde sicher ausgestiegen sind und daher
// standardmäßig nicht mehr in der aktiven Startgeld-Liste gezählt werden.
// Admins können einzelne Einträge im Tab "Ausgeblendet" jederzeit wieder aufnehmen.
const DEFAULT_EXCLUDED_KICKBASE_IDS = new Set([
  '3694149', // Flocke
  '4097257', // Fynn
  '2479430', // CarlCarlsenCarlsen
]);

const DEFAULT_EXCLUDED_EXACT_NAMES = new Set([
  'flocke',
  'fynn',
  'carlcarlsen',
  'carlcarlsencarlsen',
  'tjalf',
]);

export function normalizeEntryFeeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

// Bekannte Realname-/Alias-Zuordnungen für Startgeld & Pokal-Abgleich
const ENTRY_FEE_ALIAS_MAP = [
  {
    kickbaseName: 'AchtSieben',
    match: (s) =>
      /\bflorian\b/.test(s) ||
      s.includes('nichols') ||
      s.includes('nicols') ||
      s.includes('nikols') ||
      s.includes('achtsieben') ||
      s.includes('acht sieben'),
  },
  { kickbaseName: 'Marci', match: (s) => s === 'marcel' || s.startsWith('marcel ') || /\bmarcel\b/.test(s) },
  { kickbaseName: 'thep', match: (s) => s === 'thep' || s.includes('thep') },
  { kickbaseName: 'mikiyas', match: (s) => s === 'mikiyas' || s.startsWith('mikiyas ') || /\bmikiyas\b/.test(s) },
  {
    kickbaseName: 'LIONEL CASHI',
    match: (s) => /\blion\b/.test(s) || /\blionel\b/.test(s) || s.includes('cashi'),
  },
  {
    kickbaseName: 'Niko018',
    match: (s) => s.includes('niko018') || /\bniko\b/.test(s) || /\bnico\b/.test(s),
  },
  {
    kickbaseName: 'Die krustigste aller Kroketten',
    match: (s) => s.includes('krokette') || s.includes('krustig'),
  },
];

// Liefert den bevorzugten Kickbase-Namen eines Nutzer-Dokuments (inkl. Bewerbung & bekannter Aliase).
export function resolveEntryFeeKickbaseName(userDoc) {
  const explicit = String(userDoc?.kickbaseName || userDoc?.application?.kickbaseName || '').trim();
  if (explicit) return explicit;
  const probe = normalizeEntryFeeKey(
    `${userDoc?.displayName || ''} ${userDoc?.application?.name || ''} ${String(userDoc?.email || '').split('@')[0]}`
  );
  for (const rule of ENTRY_FEE_ALIAS_MAP) {
    if (rule.match(probe)) return rule.kickbaseName;
  }
  return '';
}

// Liefert den primären Anzeigenamen für die Startgeld-Liste & PayPal-Hinweise.
export function resolveEntryFeeDisplayName(userDoc) {
  return (
    resolveEntryFeeKickbaseName(userDoc) ||
    String(userDoc?.displayName || userDoc?.application?.name || userDoc?.email || '').trim()
  );
}

// Liest den aktuellen Startgeld-Status eines Nutzer-Dokuments für die aktive Saison.
// Mögliche Werte: 'open' | 'claimed' | 'confirmed' | 'opted_out'
export function getEntryFeeStatus(userDoc, seasonKey = ENTRY_FEE_CONFIG.seasonKey) {
  const fee = userDoc?.entryFee;
  if (!fee || fee.season !== seasonKey) return 'open';
  if (fee.status === 'confirmed' || fee.status === 'claimed' || fee.status === 'opted_out') {
    return fee.status;
  }
  return 'open';
}

export function isDefaultExcludedEntryFeeUser(userDoc) {
  if (!userDoc) return false;
  const kbId = String(userDoc.kickbaseId || '').trim();
  if (kbId && DEFAULT_EXCLUDED_KICKBASE_IDS.has(kbId)) return true;

  const kbNames = [userDoc.kickbaseName, userDoc.application?.kickbaseName]
    .map(normalizeEntryFeeKey)
    .filter(Boolean);
  const personNames = [userDoc.displayName, userDoc.application?.name]
    .map(normalizeEntryFeeKey)
    .filter(Boolean);
  const emailLocal = normalizeEntryFeeKey(String(userDoc.email || '').split('@')[0]);

  for (const name of [...kbNames, ...personNames]) {
    if (DEFAULT_EXCLUDED_EXACT_NAMES.has(name)) return true;
    if (name.includes('carlcarlsen') || name.includes('tjalf')) return true;
    if (name.startsWith('flocke ')) return true;
  }
  if (emailLocal && (emailLocal.includes('carlcarlsen') || emailLocal.includes('tjalf'))) {
    return true;
  }
  return false;
}

// Prüft, ob ein Nutzer für die aktive Saison vom Startgeld ausgeschlossen ist
// (entweder manuell per Admin-Toggle oder per Default-Ausstiegsliste).
export function isEntryFeeExcluded(userDoc, seasonKey = ENTRY_FEE_CONFIG.seasonKey) {
  const fee = userDoc?.entryFee;
  if (fee && fee.season === seasonKey) {
    if (fee.excluded === true || fee.status === 'excluded') return true;
    if (fee.excluded === false) return false;
  }
  return isDefaultExcludedEntryFeeUser(userDoc);
}

// Berücksichtigt alle freigegebenen Manager sowie offene Bewerber mit Bewerbungsformular.
export function isEntryFeeEligibleUser(userDoc) {
  if (!userDoc) return false;
  if (userDoc.status === 'approved') return true;
  if (userDoc.status === 'pending' && Boolean(userDoc.application)) return true;
  return false;
}

const FEE_STATUS_PRIORITY = {
  confirmed: 3,
  claimed: 2,
  opted_out: 1,
  open: 0,
};

function compareActiveAccountPriority(a, b, seasonKey) {
  const feeDiff =
    (FEE_STATUS_PRIORITY[getEntryFeeStatus(b, seasonKey)] ?? 0) -
    (FEE_STATUS_PRIORITY[getEntryFeeStatus(a, seasonKey)] ?? 0);
  if (feeDiff !== 0) return feeDiff;

  const approvedDiff = (b.status === 'approved' ? 1 : 0) - (a.status === 'approved' ? 1 : 0);
  if (approvedDiff !== 0) return approvedDiff;

  const activeDiff = toMillis(b.lastActiveAt) - toMillis(a.lastActiveAt);
  if (activeDiff !== 0) return activeDiff;

  const linkedDiff = (b.kickbaseId ? 1 : 0) - (a.kickbaseId ? 1 : 0);
  if (linkedDiff !== 0) return linkedDiff;

  const pushDiff =
    (Array.isArray(b.fcmTokens) && b.fcmTokens.length > 0 ? 1 : 0) -
    (Array.isArray(a.fcmTokens) && a.fcmTokens.length > 0 ? 1 : 0);
  if (pushDiff !== 0) return pushDiff;

  const createdDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
  if (createdDiff !== 0) return createdDiff;

  return String(a.id || '').localeCompare(String(b.id || ''));
}

// Teilt alle relevanten Nutzer in aktive (bereinigt & dedupliziert) und ausgeblendete
// Einträge (ausgestiegen oder inaktiver Doppel-Account) auf.
export function partitionEntryFeeUsers(users, seasonKey = ENTRY_FEE_CONFIG.seasonKey) {
  const eligible = (Array.isArray(users) ? users : []).filter(isEntryFeeEligibleUser);
  const candidates = [];
  const excluded = [];

  for (const u of eligible) {
    if (u.mergedInto) {
      excluded.push({
        ...u,
        _feeStatus: getEntryFeeStatus(u, seasonKey),
        _excludeReason: 'duplicate',
      });
    } else if (isEntryFeeExcluded(u, seasonKey)) {
      excluded.push({
        ...u,
        _feeStatus: getEntryFeeStatus(u, seasonKey),
        _excludeReason: 'opted_out_league',
      });
    } else {
      candidates.push(u);
    }
  }

  // Union-Find zur Gruppierung doppelter Accounts (z. B. gleicher Kickbase-Name,
  // gleiche Kickbase-ID oder gleiche E-Mail).
  const parent = candidates.map((_, idx) => idx);
  const find = (x) => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cur = x;
    while (parent[cur] !== root) {
      const next = parent[cur];
      parent[cur] = root;
      cur = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const keyOwner = new Map();
  const kbNameOwner = new Map();

  candidates.forEach((u, idx) => {
    const kbId = String(u.kickbaseId || '').trim();
    const kbName = normalizeEntryFeeKey(resolveEntryFeeKickbaseName(u));
    const email = normalizeEntryFeeKey(u.email);

    const keys = [];
    if (kbId) keys.push(`kbId:${kbId}`);
    if (kbName.length >= 3) {
      keys.push(`kbName:${kbName}`);
      if (!kbNameOwner.has(kbName)) kbNameOwner.set(kbName, idx);
    }
    if (email) keys.push(`email:${email}`);

    // Bekannte Doppel-Accounts zusammenführen (z. B. die beiden Zettl-Accounts)
    const fullIdentity = normalizeEntryFeeKey(
      `${u.displayName || ''} ${u.application?.name || ''} ${kbName} ${email}`
    );
    if (fullIdentity.includes('zettl')) {
      keys.push('personGroup:zettl');
    }

    for (const k of keys) {
      if (keyOwner.has(k)) union(keyOwner.get(k), idx);
      else keyOwner.set(k, idx);
    }
  });

  // Falls ein Doppel-Account keinen Kickbase-Namen gesetzt hat, aber den
  // Kickbase-Namen des aktiven Accounts als displayName trägt, ebenfalls zusammenführen.
  candidates.forEach((u, idx) => {
    const kbName = normalizeEntryFeeKey(resolveEntryFeeKickbaseName(u));
    if (kbName.length >= 3) return;
    const dispKey = normalizeEntryFeeKey(u.displayName || u.application?.name);
    if (dispKey.length >= 3 && kbNameOwner.has(dispKey)) {
      union(kbNameOwner.get(dispKey), idx);
    }
  });

  const groups = new Map();
  candidates.forEach((u, idx) => {
    const root = find(idx);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(u);
  });

  const active = [];
  for (const group of groups.values()) {
    group.sort((a, b) => compareActiveAccountPriority(a, b, seasonKey));
    const [primary, ...duplicates] = group;
    active.push({
      ...primary,
      _feeStatus: getEntryFeeStatus(primary, seasonKey),
    });
    for (const dup of duplicates) {
      const fee = dup.entryFee;
      if (fee && fee.season === seasonKey && fee.excluded === false) {
        active.push({
          ...dup,
          _feeStatus: getEntryFeeStatus(dup, seasonKey),
        });
      } else {
        excluded.push({
          ...dup,
          _feeStatus: getEntryFeeStatus(dup, seasonKey),
          _excludeReason: 'duplicate',
        });
      }
    }
  }

  return { active, excluded };
}
