// ============================================================================
// Kickbase Ligasystem Trading Card Game (TCG) – Zentrale Konfiguration
// ============================================================================

export const TCG_CONFIG = {
  // Admin-Preview-Schalter: auf `true` stellen, um das Sammelkartenspiel
  // inkl. Store, Heft, Börse & Rangliste für alle freigegebenen Manager
  // freizuschalten (genau wie WRAPPED_CONFIG.isPublic).
  isPublic: false,
  // App-Öffnen-Login-Bonus erst nach deinem OK freischalten!
  dailyLoginBonusEnabled: false,
  // Testphasen-Reset-Version: beim Hochzählen starten Test-Konten wieder frisch
  // mit vollem Punkte-Guthaben und 0/5 Tages-Packs.
  testResetVersion: 2,
  seasonId: 'season-26-27',
  seasonLabel: 'SAISON 26/27',
  maxPacksPerDay: 5,
  minStartingPoints: 10000,
  pageBonusPoints: 200,
};

export function canSeeTcg({ isAdmin, isApproved, isFirebaseConfigured }) {
  if (isAdmin) return true;
  if (!TCG_CONFIG.isPublic) return false;
  if (!isFirebaseConfigured) return true;
  return Boolean(isApproved);
}

// Duplikat-Rückerstattung pro Kartentyp (+ Holo-Bonus)
export const DUPLICATE_REFUND = {
  standard: 40,
  star: 100,
  crest: 100,
  manager: 250,
  trophy: 400,
  holoBonus: 60,
};

// Fair-Play-Preisrahmen für Verkäufe auf der Tauschbörse
export const MARKET_PRICE_BOUNDS = {
  standard: { min: 40, suggested: 90, max: 400 },
  star: { min: 100, suggested: 240, max: 900 },
  crest: { min: 100, suggested: 260, max: 900 },
  manager: { min: 250, suggested: 550, max: 2000 },
  trophy: { min: 400, suggested: 950, max: 3500 },
  holoExtra: { min: 60, suggested: 180, max: 600 },
};

export function getMarketPriceRange(card, isHolo = false) {
  const base = MARKET_PRICE_BOUNDS[card?.type] || MARKET_PRICE_BOUNDS.standard;
  const extra = isHolo && (card?.type === 'standard' || card?.type === 'star')
    ? MARKET_PRICE_BOUNDS.holoExtra
    : { min: 0, suggested: 0, max: 0 };
  return {
    min: base.min + extra.min,
    suggested: base.suggested + extra.suggested,
    max: base.max + extra.max,
  };
}

export const CARD_RARITY_META = {
  standard: {
    label: 'Standard',
    short: 'STD',
    color: '#525866',
    badgeBg: 'rgba(7, 8, 13, 0.08)',
    border: 'rgba(7, 8, 13, 0.16)',
    order: 1,
  },
  star: {
    label: 'Star Chrome',
    short: 'STAR',
    color: '#93c5fd',
    badgeBg: 'rgba(147, 197, 253, 0.16)',
    border: 'rgba(191, 219, 254, 0.45)',
    order: 2,
  },
  crest: {
    label: 'Vereinswappen',
    short: 'WAPPEN',
    color: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.48)',
    order: 3,
  },
  manager: {
    label: 'Manager Prism',
    short: 'MGR',
    color: '#ff5c3e',
    badgeBg: 'rgba(255, 92, 62, 0.18)',
    border: 'rgba(255, 92, 62, 0.52)',
    order: 4,
  },
  trophy: {
    label: 'Trophäe · Mythic',
    short: 'MYTHIC',
    color: '#f4c542',
    badgeBg: 'rgba(244, 197, 66, 0.18)',
    border: 'rgba(244, 197, 66, 0.62)',
    order: 5,
  },
};

// Die 4 Store-Päckchen – kalibriert auf ~900–1.000 Kickbase-Punkte / Spieltag
export const PACK_DEFS = [
  {
    id: 'basis',
    name: 'Basis-Pack',
    subtitle: '5 Karten · Perfekt für jeden Tag',
    price: 200,
    cardCount: 5,
    badge: 'Beliebt',
    accent: '#ff5c3e',
    foilGradient:
      'linear-gradient(105deg, #101218 0%, #232736 16%, #454d66 26%, #e2e8f0 31%, #2c3144 40%, #151822 56%, #2b3042 70%, #ff8269 78%, #282c3d 88%, #0d0f14 100%)',
    crimpColor: '#ff5c3e',
    guarantees: '4× Bundesliga-Spieler + 1× Glanz-Slot (Chance auf Star, Wappen, Manager & Trophäe)',
    odds: {
      holoChance: 0.07,
    },
  },
  {
    id: 'star',
    name: 'Star-Pack',
    subtitle: '5 Karten · Brushed Silver Edition',
    price: 500,
    cardCount: 5,
    badge: 'Garantiert Rare+',
    accent: '#60a5fa',
    foilGradient:
      'linear-gradient(105deg, #0b1222 0%, #1d3566 15%, #60a5fa 25%, #e0f2fe 30%, #244078 40%, #111d38 56%, #274480 68%, #93c5fd 77%, #1d3464 88%, #090e1c 100%)',
    crimpColor: '#60a5fa',
    guarantees: 'Mind. 1× Star-Spieler oder Vereinswappen + höhere Holo- & Manager-Chance',
    odds: {
      holoChance: 0.15,
    },
  },
  {
    id: 'collector',
    name: 'Collector-Pack',
    subtitle: '5 Karten · 24k Gold Edition',
    price: 1200,
    cardCount: 5,
    badge: 'Manager / Trophäe',
    accent: '#f4c542',
    foilGradient:
      'linear-gradient(105deg, #161006 0%, #523a0d 15%, #d4a017 25%, #fff3b0 30%, #6b4c10 40%, #1d1508 56%, #755312 69%, #f4c542 78%, #47320a 88%, #120d05 100%)',
    crimpColor: '#f4c542',
    guarantees: 'Garantiert 1× Manager-Karte oder Trophäe/Special + mind. 1× Star oder Wappen',
    odds: {
      holoChance: 0.26,
    },
  },
  {
    id: 'missing',
    name: 'Lückenfüller',
    subtitle: '3 Karten · 100 % Duplikat-frei',
    price: 1500,
    cardCount: 3,
    badge: 'Garantiert Neu',
    accent: '#a855f7',
    foilGradient:
      'linear-gradient(105deg, #13081f 0%, #3b1764 15%, #9333ea 25%, #f3e8ff 30%, #4c1d95 40%, #1b0c2e 56%, #581c87 69%, #c084fc 78%, #36135a 88%, #0e0618 100%)',
    crimpColor: '#a855f7',
    guarantees: 'Enthält ausschließlich 3 Karten, die dir im Heft noch fehlen!',
    odds: {
      holoChance: 0.2,
    },
  },
];

// Offizielle Bundesliga-Vereinsfarben & individuelle Wappen-Karten-DNA (alle 18 Clubs!)
export const CLUB_THEMES = {
  Bayern: { primary: '#dc052d', secondary: '#0066b2', tertiary: '#f8fafc', bg: '#1b050b', pattern: 'bayern' },
  Dortmund: { primary: '#fde047', secondary: '#141418', tertiary: '#facc15', bg: '#151304', pattern: 'dortmund' },
  Leipzig: { primary: '#dd0741', secondary: '#0c2359', tertiary: '#facc15', bg: '#090f24', pattern: 'leipzig' },
  Leverkusen: { primary: '#e32221', secondary: '#1f232c', tertiary: '#e2e8f0', bg: '#170608', pattern: 'leverkusen' },
  Frankfurt: { primary: '#e1000f', secondary: '#f8fafc', tertiary: '#18181b', bg: '#140607', pattern: 'frankfurt' },
  Stuttgart: { primary: '#e32219', secondary: '#f8fafc', tertiary: '#f4c542', bg: '#1b0809', pattern: 'stuttgart' },
  Freiburg: { primary: '#d91c24', secondary: '#f8fafc', tertiary: '#18181b', bg: '#150608', pattern: 'freiburg' },
  Wolfsburg: { primary: '#65b32e', secondary: '#f8fafc', tertiary: '#14532d', bg: '#071608', pattern: 'wolfsburg' },
  "M'gladbach": { primary: '#16a34a', secondary: '#f8fafc', tertiary: '#111827', bg: '#06130b', pattern: 'gladbach' },
  Mainz: { primary: '#c3141e', secondary: '#f8fafc', tertiary: '#facc15', bg: '#1a0609', pattern: 'mainz' },
  Hoffenheim: { primary: '#1c63b7', secondary: '#38bdf8', tertiary: '#f8fafc', bg: '#061226', pattern: 'hoffenheim' },
  Bremen: { primary: '#1d9053', secondary: '#f8fafc', tertiary: '#34d399', bg: '#05160d', pattern: 'bremen' },
  Augsburg: { primary: '#ba3733', secondary: '#16a34a', tertiary: '#f8fafc', bg: '#160809', pattern: 'augsburg' },
  'Union Berlin': { primary: '#d4011d', secondary: '#facc15', tertiary: '#f8fafc', bg: '#190507', pattern: 'union' },
  'St. Pauli': { primary: '#7c4f31', secondary: '#ef4444', tertiary: '#f5f0e6', bg: '#150d08', pattern: 'pauli' },
  Hamburg: { primary: '#005ca9', secondary: '#f8fafc', tertiary: '#111318', bg: '#051024', pattern: 'hamburg' },
  'Köln': { primary: '#ed1c24', secondary: '#f8fafc', tertiary: '#fca5a5', bg: '#1b0608', pattern: 'koeln' },
  Paderborn: { primary: '#005ca9', secondary: '#38bdf8', tertiary: '#0f172a', bg: '#050f22', pattern: 'paderborn' },
  Schalke: { primary: '#004d9d', secondary: '#f8fafc', tertiary: '#60a5fa', bg: '#051126', pattern: 'schalke' },
  Elversberg: { primary: '#e2e8f0', secondary: '#38bdf8', tertiary: '#0f172a', bg: '#0a0d14', pattern: 'elversberg' },
  Heidenheim: { primary: '#e2001a', secondary: '#1d4ed8', tertiary: '#f8fafc', bg: '#160814', pattern: 'leipzig' },
  Bochum: { primary: '#005ca9', secondary: '#93c5fd', tertiary: '#f8fafc', bg: '#061124', pattern: 'schalke' },
  Kiel: { primary: '#005ca9', secondary: '#ef4444', tertiary: '#f8fafc', bg: '#071122', pattern: 'augsburg' },
};

export const CLUB_COLORS = Object.fromEntries(
  Object.entries(CLUB_THEMES).map(([k, v]) => [k, v.primary])
);

export function getClubTheme(teamName) {
  return CLUB_THEMES[teamName] || { primary: '#ff5c3e', secondary: '#f8fafc', bg: '#140b0a', pattern: 'rays' };
}

export const POS_SHORT = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };

export const POS_COLORS = {
  1: '#d97706',
  2: '#2563eb',
  3: '#16a34a',
  4: '#dc2626',
};

// Tägliche Anmelde-Belohnung: steigert sich jeden Tag in Folge bis max. 200 Punkte!
export const DAILY_LOGIN_REWARDS = [50, 75, 100, 125, 150, 175, 200];

export function getDailyLoginReward(streakDay) {
  const idx = Math.min(Math.max(1, Number(streakDay) || 1), DAILY_LOGIN_REWARDS.length) - 1;
  return DAILY_LOGIN_REWARDS[idx];
}

export function getBerlinDateKey(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback
  }
  return date.toISOString().slice(0, 10);
}

export function getYesterdayBerlinDateKey(date = new Date()) {
  const todayKey = getBerlinDateKey(date);
  const [y, m, d] = todayKey.split('-').map(Number);
  if (!y || !m || !d) return '';
  const prev = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0));
  return prev.toISOString().slice(0, 10);
}

export function getClubColor(teamName) {
  return CLUB_COLORS[teamName] || '#ff5c3e';
}
