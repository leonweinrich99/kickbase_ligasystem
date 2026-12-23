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
      holoChance: 0.015,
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
      holoChance: 0.035,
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
      holoChance: 0.07,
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
      holoChance: 0.05,
    },
  },
];

// Offizielle Bundesliga-Vereinsfarben & eigene Full-Bleed-Artworks für alle 18 Wappen-Karten
export const CLUB_THEMES = {
  Bayern: { primary: '#dc052d', secondary: '#0066b2', bg: '#1b050b', bgImage: '/tcg/crest-bg/bayern.webp' },
  Dortmund: { primary: '#fde047', secondary: '#141418', bg: '#151304', bgImage: '/tcg/crest-bg/dortmund.webp' },
  Leipzig: { primary: '#dd0741', secondary: '#0c2359', bg: '#090f24', bgImage: '/tcg/crest-bg/leipzig.webp' },
  Leverkusen: { primary: '#e32221', secondary: '#1f232c', bg: '#170608', bgImage: '/tcg/crest-bg/leverkusen.webp' },
  Frankfurt: { primary: '#e1000f', secondary: '#f8fafc', bg: '#140607', bgImage: '/tcg/crest-bg/frankfurt.webp' },
  Stuttgart: { primary: '#e32219', secondary: '#f8fafc', bg: '#1b0809', bgImage: '/tcg/crest-bg/stuttgart.webp' },
  Freiburg: { primary: '#d91c24', secondary: '#f8fafc', bg: '#150608', bgImage: '/tcg/crest-bg/freiburg.webp' },
  Wolfsburg: { primary: '#65b32e', secondary: '#f8fafc', bg: '#071608', bgImage: '/tcg/crest-bg/bremen.webp' },
  "M'gladbach": { primary: '#16a34a', secondary: '#f8fafc', bg: '#06130b', bgImage: '/tcg/crest-bg/gladbach.webp' },
  Mainz: { primary: '#c3141e', secondary: '#f8fafc', bg: '#1a0609', bgImage: '/tcg/crest-bg/mainz.webp' },
  Hoffenheim: { primary: '#1c63b7', secondary: '#38bdf8', bg: '#061226', bgImage: '/tcg/crest-bg/hoffenheim.webp' },
  Bremen: { primary: '#1d9053', secondary: '#f8fafc', bg: '#05160d', bgImage: '/tcg/crest-bg/bremen.webp' },
  Augsburg: { primary: '#ba3733', secondary: '#16a34a', bg: '#160809', bgImage: '/tcg/crest-bg/augsburg.webp' },
  'Union Berlin': { primary: '#d4011d', secondary: '#facc15', bg: '#190507', bgImage: '/tcg/crest-bg/union.webp' },
  'St. Pauli': { primary: '#7c4f31', secondary: '#ef4444', bg: '#150d08', bgImage: '/tcg/crest-bg/union.webp' },
  Hamburg: { primary: '#005ca9', secondary: '#f8fafc', bg: '#051024', bgImage: '/tcg/crest-bg/hamburg.webp' },
  'Köln': { primary: '#ed1c24', secondary: '#f8fafc', bg: '#1b0608', bgImage: '/tcg/crest-bg/koeln.webp' },
  Paderborn: { primary: '#005ca9', secondary: '#38bdf8', bg: '#050f22', bgImage: '/tcg/crest-bg/paderborn.webp' },
  Schalke: { primary: '#004d9d', secondary: '#f8fafc', bg: '#051126', bgImage: '/tcg/crest-bg/schalke.webp' },
  Elversberg: { primary: '#e2e8f0', secondary: '#38bdf8', bg: '#0a0d14', bgImage: '/tcg/crest-bg/elversberg.webp' },
  Heidenheim: { primary: '#e2001a', secondary: '#1d4ed8', bg: '#160814', bgImage: '/tcg/crest-bg/leipzig.webp' },
  Bochum: { primary: '#005ca9', secondary: '#93c5fd', bg: '#061124', bgImage: '/tcg/crest-bg/schalke.webp' },
  Kiel: { primary: '#005ca9', secondary: '#ef4444', bg: '#071122', bgImage: '/tcg/crest-bg/hamburg.webp' },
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
