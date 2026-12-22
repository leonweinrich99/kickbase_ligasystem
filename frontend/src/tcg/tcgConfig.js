// ============================================================================
// Kickbase Ligasystem Trading Card Game (TCG) – Zentrale Konfiguration
// ============================================================================

export const TCG_CONFIG = {
  // Admin-Preview-Schalter: auf `true` stellen, um das Sammelkartenspiel
  // inkl. Store, Sammelheft & Rangliste für alle freigegebenen Manager
  // freizuschalten (genau wie WRAPPED_CONFIG.isPublic).
  isPublic: false,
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
    guarantees: 'Enthält ausschließlich 3 Karten, die dir im Sammelheft noch fehlen!',
    odds: {
      holoChance: 0.2,
    },
  },
];

// Offizielle Bundesliga-Vereinsfarben (per Team-Namen aus players-lite.json)
export const CLUB_COLORS = {
  Bayern: '#dc052d',
  Dortmund: '#eab308',
  Leipzig: '#dd0741',
  Leverkusen: '#e32221',
  Frankfurt: '#e1000f',
  Stuttgart: '#e32219',
  Freiburg: '#d91c24',
  Wolfsburg: '#65b32e',
  "M'gladbach": '#16a34a',
  Mainz: '#c3141e',
  Hoffenheim: '#1c63b7',
  Bremen: '#1d9053',
  Augsburg: '#ba3733',
  'Union Berlin': '#d4011d',
  'St. Pauli': '#6d4c3d',
  Hamburg: '#0a5ca8',
  'Köln': '#ed1c24',
  Paderborn: '#005ca9',
  Heidenheim: '#e2001a',
  Bochum: '#005ca9',
  Kiel: '#005ca9',
};

export const POS_SHORT = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };

export const POS_COLORS = {
  1: '#d97706',
  2: '#2563eb',
  3: '#16a34a',
  4: '#dc2626',
};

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

export function getClubColor(teamName) {
  return CLUB_COLORS[teamName] || '#ff5c3e';
}
