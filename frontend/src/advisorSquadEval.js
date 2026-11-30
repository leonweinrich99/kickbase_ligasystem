// Hilfsfunktionen fuer den Trading Advisor:
// 1) Anreicherung fehlender/unvollstaendiger Spielerdaten aus all_players.json
//    inkl. neuem Spieler-xP (xpSeason & xpNext aus playerXpModel.js).
// 2) Saubere Bilanz-Budget-Schaetzung auf Basis von Startkapital + Gesamtgewinn
//    + Punktepraemien - aktuellem Teamwert (inkl. Trennung zwischen Spieltags-
//    Ziel >= 0 EUR und 33%-Dispo-Spielraum unter der Woche).
// 3) xP-basierte Kader-, Startelf- & Kauf-/Verkaufsempfehlungen.

import { normalizeStartProbCode } from './startProbMeta.js';

const POS_CODE_TO_LABEL = { 1: 'TW', 2: 'ABW', 3: 'MF', 4: 'ST' };
const STATUS_LABELS = {
  0: 'Fit',
  1: 'Verletzt',
  2: 'Angeschlagen',
  4: 'Aufbautraining',
  8: 'Rote Karte',
  16: 'Gelb-Rote Karte',
  32: 'Gelbsperre',
};

const MIN_POSITION_SLOTS = { TW: 1, ABW: 3, MF: 3, ST: 2 };
const MAX_POSITION_SLOTS = { TW: 1, ABW: 5, MF: 5, ST: 3 };
const BUY_MIN_PREDICTED_CHANGE = 5000;
const START_CAPITAL_EUR = 150_000_000; // 150M Startbudget der Liga
const DISPO_RATIO = 0.33;              // Kickbase erlaubt ~33% Minus unter der Woche

const IMAGE_BASE = 'https://kickbase.b-cdn.net/';

const statusLabelFromCode = (code) => {
  if (code == null) return null;
  return STATUS_LABELS[code] || (code ? `Status ${code}` : 'Fit');
};

export const getEffectiveAvgPoints = (player) => {
  if (!player) return 0;
  if (typeof player.avgPoints === 'number' && !Number.isNaN(player.avgPoints)) return player.avgPoints;
  if (typeof player.ap === 'number' && !Number.isNaN(player.ap)) return player.ap;
  if (typeof player.seasonPoints === 'number' && typeof player.appearances === 'number' && player.appearances > 0) {
    return Math.round((player.seasonPoints / player.appearances) * 10) / 10;
  }
  if (typeof player.lastPoints === 'number' && !Number.isNaN(player.lastPoints)) return player.lastPoints;
  return 0;
};

// Primaere Qualitaets-Metrik im Advisor: neuer Spieler-xP (matchup-neutral fuer
// faire langfristige Kader-Entscheidungen), mit defensivem Fallback auf avgPoints.
export const getEffectiveXp = (player) => {
  if (!player) return 0;
  if (typeof player.xpSeason === 'number' && !Number.isNaN(player.xpSeason)) return player.xpSeason;
  const isUnavailable = (typeof player.status === 'number' && player.status !== 0) || Boolean(player.isInjured);
  if (isUnavailable) return 0;
  const probCode = normalizeStartProbCode(player.startElfProbability ?? player.prob);
  const probMult = probCode === 1 ? 1.0 : probCode === 2 ? 0.85 : probCode === 3 ? 0.5 : probCode === 4 ? 0.2 : probCode === 5 ? 0.05 : 0.7;
  return Math.round(getEffectiveAvgPoints(player) * probMult);
};

const formatPlayerShort = (p) => {
  if (!p) return 'deinem Stammspieler';
  return p.name || p.firstName || 'deinem Stammspieler';
};

const formatCompactEur = (val) => {
  if (val == null || Number.isNaN(Number(val))) return '0 €';
  const num = Number(val);
  if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace('.', ',')} Mio €`;
  return `${Math.round(num / 1000)}k €`;
};

const formatSignedCompactEur = (val) => {
  if (val == null || Number.isNaN(Number(val))) return '0 €';
  const num = Number(val);
  return `${num > 0 ? '+' : ''}${formatCompactEur(num)}`;
};

// Rechnet erwarteten Marktwert-Profit ueber das realistische Haltefenster
// (1T, 3T, 7T & Tage bis zum naechsten Spieltag) aus den ML-Prognosen.
export const estimateTradingProfitWindow = (player, daysToNextMatchday = null) => {
  const d1 = typeof player?.predictedChange === 'number' ? player.predictedChange : 0;
  const d3 = typeof player?.predictedChange3d === 'number' ? player.predictedChange3d : d1 * 2.2;
  const d7 = typeof player?.predictedChange7d === 'number' ? player.predictedChange7d : d3 * 1.4;

  const holdDays =
    typeof daysToNextMatchday === 'number' && daysToNextMatchday >= 1
      ? Math.max(1, Math.min(7, Math.round(daysToNextMatchday)))
      : 5;

  const atDay = (day) => {
    if (day <= 1) return d1;
    if (day <= 3) return d1 + ((d3 - d1) * (day - 1)) / 2;
    return d3 + ((d7 - d3) * (day - 3)) / 4;
  };

  let peakProfit = 0;
  let peakDay = 1;
  for (let day = 1; day <= holdDays; day += 1) {
    const val = Math.round(atDay(day));
    if (val > peakProfit) {
      peakProfit = val;
      peakDay = day;
    }
  }

  const profitAtMatchday = Math.round(atDay(holdDays));
  const dailyAfterDay1 = (d3 - d1) / 2;
  const dailyAfterDay3 = (d7 - d3) / 4;
  const isSlowingSoon = d1 > 0 && dailyAfterDay1 <= 0;
  const isPeakingMidweek = d3 > d1 && dailyAfterDay3 <= 0;

  let peakLabel = 'in 1–2 Tagen';
  if (peakDay >= holdDays && typeof daysToNextMatchday === 'number' && daysToNextMatchday <= 6) {
    peakLabel = `bis Spieltag (${holdDays}T)`;
  } else if (peakDay >= 4) {
    peakLabel = `in ~${peakDay} Tagen`;
  } else if (peakDay >= 2) {
    peakLabel = `in ~${peakDay} Tagen`;
  }

  return {
    d1: Math.round(d1),
    d3: Math.round(d3),
    d7: Math.round(d7),
    holdDays,
    peakProfit,
    peakDay,
    peakLabel,
    profitAtMatchday,
    isSlowingSoon,
    isPeakingMidweek,
  };
};

// Macht aus einem runden Ziel-Gebot ein typisches "krummes" Kickbase-Gebot
// (z.B. 5.200.000 -> 5.211.337), um Manager auszustechen, die glatte Summen bieten.
const makeOddKickbaseBid = (rawAmount, minFloor = 0) => {
  const base = Math.max(minFloor, Math.round(rawAmount));
  if (base <= 0) return 0;
  // Bereits nicht-rund auf 10.000er Ebene? Nur feine krumme Endung anhaengen.
  const rounded10k = Math.round(base / 10_000) * 10_000;
  const isNearRound100k = Math.abs(base - Math.round(base / 100_000) * 100_000) < 15_000;
  const nudge = base >= 10_000_000
    ? (isNearRound100k ? 37_777 : 13_337)
    : base >= 3_000_000
      ? (isNearRound100k ? 17_777 : 7_331)
      : (isNearRound100k ? 7_111 : 2_331);
  return Math.max(minFloor + 1_111, rounded10k + nudge);
};

const normalizeLeagueKeyForTransfers = (leagueKeyOrName) => {
  const s = String(leagueKeyOrName || '').toUpperCase().replace(/\s+/g, '');
  if (s === 'L1' || s === 'LIGA1' || s.includes('1.LIGA')) return 'LIGA1';
  if (s === 'L2' || s === 'LIGA2' || s.includes('2.LIGA')) return 'LIGA2';
  if (s === 'L3' || s === 'LIGA3' || s.includes('3.LIGA')) return 'LIGA3';
  return s;
};

const percentile = (sortedArr, p) => {
  if (!sortedArr.length) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.floor(sortedArr.length * p)));
  return sortedArr[idx];
};

// Analysiert die echte Transferhistorie (transfers.json) der jeweiligen Liga:
// Wie viel Overpay (%) zahlen die Mitspieler in welcher Preisklasse und welche
// Manager bieten besonders aggressiv?
export const buildLeagueBiddingProfile = (transfersList, leagueKeyOrName) => {
  const targetLeague = normalizeLeagueKeyForTransfers(leagueKeyOrName);
  const nowMs = Date.now();
  const recentWindowMs = 45 * 24 * 60 * 60 * 1000;

  const brackets = {
    low: [],   // < 5 Mio
    mid: [],   // 5 – 15 Mio
    high: [],  // >= 15 Mio
    all: [],
  };
  const managerBuckets = new Map();

  for (const t of transfersList || []) {
    if (!t || !t.buyerName || t.sellerName) continue; // Nur Markt-Kaeufe (Kickbase -> Manager)
    if (targetLeague && normalizeLeagueKeyForTransfers(t._league) !== targetLeague) continue;
    const price = Number(t.price);
    const mv = Number(t.marketValueAtTimeOfTransfer);
    if (!Number.isFinite(price) || !Number.isFinite(mv) || mv < 500_000 || price <= 0) continue;

    const overpayPct = ((price - mv) / mv) * 100;
    // Extreme Datenfehler/Ausreisser kappen (-5% bis +60% sind realistische Markt-Kaeufe)
    if (overpayPct < -2 || overpayPct > 60) continue;

    const ts = t.date ? Date.parse(t.date) : NaN;
    const isRecent = Number.isFinite(ts) && nowMs - ts <= recentWindowMs;
    const weight = isRecent ? 2 : 1;

    const bKey = mv < 5_000_000 ? 'low' : mv < 15_000_000 ? 'mid' : 'high';
    for (let w = 0; w < weight; w += 1) {
      brackets[bKey].push(overpayPct);
      brackets.all.push(overpayPct);
    }

    const mgrKey = String(t.buyerName).trim();
    if (!managerBuckets.has(mgrKey)) {
      managerBuckets.set(mgrKey, { name: mgrKey, pcts: [], abs: [], count: 0 });
    }
    const mb = managerBuckets.get(mgrKey);
    mb.count += 1;
    for (let w = 0; w < weight; w += 1) {
      mb.pcts.push(overpayPct);
      mb.abs.push(Math.max(0, price - mv));
    }
  }

  const summarize = (arr, fallbackMed, fallbackP75) => {
    if (!arr.length) {
      return { medianPct: fallbackMed, p75Pct: fallbackP75, sampleCount: 0 };
    }
    const sorted = [...arr].sort((a, b) => a - b);
    return {
      medianPct: Math.round(percentile(sorted, 0.5) * 10) / 10,
      p75Pct: Math.round(percentile(sorted, 0.75) * 10) / 10,
      sampleCount: arr.length,
    };
  };

  const allStats = summarize(brackets.all, 8.5, 16.0);
  const byBracket = {
    low: summarize(brackets.low, allStats.medianPct, allStats.p75Pct),
    mid: summarize(brackets.mid, allStats.medianPct, allStats.p75Pct),
    high: summarize(brackets.high, Math.max(5.0, allStats.medianPct * 0.85), Math.max(10.0, allStats.p75Pct * 0.85)),
    all: allStats,
  };

  const byManagerName = {};
  for (const [name, mb] of managerBuckets.entries()) {
    const sortedPct = [...mb.pcts].sort((a, b) => a - b);
    const med = Math.round(percentile(sortedPct, 0.5) * 10) / 10;
    const p75 = Math.round(percentile(sortedPct, 0.75) * 10) / 10;
    byManagerName[name.toLowerCase()] = {
      name,
      buysCount: mb.count,
      medianOverpayPct: med,
      p75OverpayPct: p75,
      aggression: med >= 12 ? 'Aggressiv' : med >= 7 ? 'Aktiv' : 'Sparsam',
    };
  }

  return {
    league: targetLeague,
    byBracket,
    byManagerName,
    totalMarketBuys: brackets.all.length,
  };
};

// Berechnet eine fundierte Overpay- & Kaufpreis-Empfehlung unter Beruecksichtigung von:
// 1) Erwartetem Trading-Profit (1T/3T/7T bis Peak bzw. Spieltag),
// 2) Rolle fuer deinen Kader (Startelf-Upgrade vs. Kader-Ergaenzung vs. reiner Trading-Flip),
// 3) Realem Bietverhalten & aktuellem Budget/Dispo deiner Liga-Konkurrenz.
export const computeSmartBidStrategy = (player, options = {}) => {
  if (!player) return null;
  const mv = Number(player.marketValue || player.mv || 0);
  if (mv <= 0) return null;

  const {
    squadEval = player.squadEval || null,
    leagueBiddingProfile = null,
    rivalBudgets = [],
    myManagerId = null,
    myManagerName = null,
    daysToNextMatchday = null,
  } = options;

  const profit = estimateTradingProfitWindow(player, daysToNextMatchday);
  const xp = getEffectiveXp(player);
  const isStartelf = squadEval?.tier === 'startelf';
  const isKader = squadEval?.tier === 'kader';
  const isTradeOnly = squadEval?.tier === 'trading' || (!isStartelf && !isKader && profit.peakProfit >= 40_000);
  const isStarterOrKader = isStartelf || isKader;

  const bracketKey = mv < 5_000_000 ? 'low' : mv < 15_000_000 ? 'mid' : 'high';
  const bracketLabel = bracketKey === 'low' ? '< 5 Mio €' : bracketKey === 'mid' ? '5–15 Mio €' : '> 15 Mio €';
  const bracketStats = leagueBiddingProfile?.byBracket?.[bracketKey] || {
    medianPct: bracketKey === 'high' ? 8.0 : 9.5,
    p75Pct: bracketKey === 'high' ? 14.5 : 17.0,
    sampleCount: 0,
  };

  // Konkurrenz pruefen: Welche anderen Manager der Liga koennen sich den Spieler
  // (inkl. 33%-Dispo unter der Woche) aktuell ueberhaupt leisten?
  const myNameLower = myManagerName ? String(myManagerName).toLowerCase() : null;
  const solventRivals = (rivalBudgets || [])
    .filter((b) => {
      if (!b) return false;
      if (myManagerId && b.managerId && String(b.managerId) === String(myManagerId)) return false;
      if (myNameLower && b.manager && String(b.manager).toLowerCase() === myNameLower) return false;
      const power = typeof b.midweekBuyingPower === 'number' ? b.midweekBuyingPower : (b.budget ?? 0);
      return power >= mv * 1.03;
    })
    .map((b) => {
      const mgrStats = leagueBiddingProfile?.byManagerName?.[String(b.manager || '').toLowerCase()] || null;
      const power = typeof b.midweekBuyingPower === 'number' ? b.midweekBuyingPower : (b.budget ?? 0);
      const personalPct = mgrStats ? mgrStats.medianOverpayPct : bracketStats.medianPct;
      return {
        name: b.manager,
        buyingPower: power,
        budget: b.budget ?? 0,
        medianPct: personalPct,
        p75Pct: mgrStats ? mgrStats.p75OverpayPct : bracketStats.p75Pct,
        aggression: mgrStats?.aggression || 'Aktiv',
      };
    })
    .sort((a, b) => (b.medianPct * 10 + (b.buyingPower > mv * 1.3 ? 15 : 0)) - (a.medianPct * 10 + (a.buyingPower > mv * 1.3 ? 15 : 0)));

  const rivalCount = solventRivals.length;
  const topRivals = solventRivals.slice(0, 3);
  const topRivalPct = topRivals.length > 0
    ? Math.max(...topRivals.map((r) => r.medianPct))
    : bracketStats.medianPct;

  // Wettbewerbsfaktor je nach Anzahl zahlungsfaehiger Rivalen
  const competitionFactor =
    rivalCount === 0 ? 0.15 :
    rivalCount === 1 ? 0.55 :
    rivalCount <= 3 ? 0.85 :
    1.05;

  const maxProfitableOverpay = Math.max(0, Math.round(profit.peakProfit * 0.65));
  const maxProfitableBid = mv + maxProfitableOverpay;

  let mode = 'avoid';
  let recommendedBid = mv;
  let safeWinBid = mv;
  let verdictLabel = 'Kein Overpay empfohlen';
  let verdictTone = 'muted';
  let summaryText = '';

  if (isStarterOrKader) {
    mode = 'upgrade';
    // Basis-Overpay aus Liga-Bietverhalten + xP-Qualitaet + Konkurrenzdruck
    const xpBoost = isStartelf ? (xp >= 120 ? 1.2 : xp >= 90 ? 1.08 : 0.98) : 0.78;
    const targetPct = Math.min(
      28,
      Math.max(1.5, bracketStats.medianPct * competitionFactor * xpBoost)
    );
    const safePct = Math.min(
      34,
      Math.max(targetPct + 2.5, Math.max(bracketStats.p75Pct, topRivalPct + 1.5) * Math.min(1.1, competitionFactor + 0.1))
    );

    // Falls der Spieler zusaetzlich stark steigt, federt der erwartete Profit einen Teil ab
    const profitCushion = Math.max(0, Math.round(profit.peakProfit * 0.45));
    const rawRec = mv + Math.max(Math.round((mv * targetPct) / 100), profitCushion);
    const rawSafe = mv + Math.round((mv * safePct) / 100);

    recommendedBid = makeOddKickbaseBid(rawRec, mv);
    safeWinBid = makeOddKickbaseBid(Math.max(rawSafe, recommendedBid + Math.round(mv * 0.02)), recommendedBid);

    const recOverpay = recommendedBid - mv;
    const netCost = recOverpay - Math.max(0, profit.peakProfit);

    if (rivalCount === 0) {
      verdictLabel = 'Kaum Konkurrenz · Günstig sichern';
      verdictTone = 'green';
      summaryText = `Aktuell kann kaum ein Mitspieler realistisch mitbieten – kleines krummes Gebot knapp über Marktwert reicht meist aus.`;
    } else if (netCost <= 0 && profit.peakProfit > 0) {
      verdictLabel = 'Top-Deal · Steigt Overpay rein';
      verdictTone = 'green';
      summaryText = `Startelf-Qualität (${xp} xP) UND der erwartete Marktwertanstieg (${formatSignedCompactEur(profit.peakProfit)} ${profit.peakLabel}) deckt den Overpay komplett ab!`;
    } else if (isStartelf) {
      verdictLabel = rivalCount >= 4 ? 'Heißes Bieterduell erwartet' : 'Gezieltes Upgrade-Gebot';
      verdictTone = 'emerald';
      summaryText = `In dieser Preisklasse (${bracketLabel}) zahlt deine Liga Ø +${bracketStats.medianPct}% Overpay. ${rivalCount} Mitspieler können mitbieten${profit.peakProfit > 50_000 ? ` · ca. ${formatSignedCompactEur(profit.peakProfit)} MW-Anstieg federn deinen Overpay ab.` : '.'}`;
    } else {
      verdictLabel = 'Moderates Kader-Gebot';
      verdictTone = 'emerald';
      summaryText = `Solide Ergänzung (${xp} xP) – nicht blind überzahlen, knapp über dem Liga-Schnitt (+${Math.round(targetPct * 10) / 10}%) bleiben.`;
    }
  } else if (isTradeOnly) {
    mode = 'trading';
    // Typisches Konkurrenz-Gebot fuer Trading-Spieler (orientiert an Liga-Median,
    // aber gedeckelt an dem, was rational noch Profit bringt)
    const rawRivalOverpay = Math.round((mv * bracketStats.medianPct * competitionFactor) / 100);
    const realisticRivalOverpay = Math.min(rawRivalOverpay, Math.round(profit.peakProfit * 0.85));

    if (profit.peakProfit < 120_000) {
      recommendedBid = makeOddKickbaseBid(mv, mv);
      safeWinBid = mv + Math.max(5_000, Math.round(profit.peakProfit * 0.5));
      verdictLabel = 'Nur zum Marktwert bieten';
      verdictTone = 'amber';
      summaryText = `Erwarteter Profit (${formatSignedCompactEur(profit.peakProfit)} ${profit.peakLabel}) ist zu klein für Overpay – nur knapp über Marktwert mitnehmen.`;
    } else if (rawRivalOverpay > profit.peakProfit * 0.8 && rivalCount >= 2) {
      // Liga ueberbietet in dieser Preisklasse meist mehr als der Trading-Gewinn hergibt
      recommendedBid = makeOddKickbaseBid(mv + Math.round(profit.peakProfit * 0.55), mv);
      safeWinBid = maxProfitableBid;
      verdictLabel = 'Overpay-Grenze strikt halten';
      verdictTone = 'amber';
      summaryText = `Erwarteter Profit: ${formatSignedCompactEur(profit.peakProfit)} (${profit.peakLabel}). Deine Liga überbietet in ${bracketLabel} sonst Ø +${bracketStats.medianPct}% – biete max. ${formatCompactEur(maxProfitableBid)}, sonst lohnt der Flip nicht!`;
    } else {
      const targetOverpay = Math.min(
        maxProfitableOverpay,
        Math.max(
          Math.round(profit.peakProfit * 0.30),
          Math.min(realisticRivalOverpay, Math.round(profit.peakProfit * 0.60))
        )
      );
      recommendedBid = makeOddKickbaseBid(mv + targetOverpay, mv);
      safeWinBid = makeOddKickbaseBid(mv + maxProfitableOverpay, recommendedBid);
      const netProfit = profit.peakProfit - (recommendedBid - mv);
      verdictLabel = 'Lohnender Trading-Overpay';
      verdictTone = 'cyan';
      summaryText = `Bis Peak (${profit.peakLabel}) ca. ${formatSignedCompactEur(profit.peakProfit)} möglich → nach Overpay bleiben voraussichtlich ${formatSignedCompactEur(netProfit)} Netto-Gewinn.`;
    }
  } else {
    mode = 'avoid';
    recommendedBid = mv;
    safeWinBid = mv;
    verdictLabel = 'Kein Overpay sinnvoll';
    verdictTone = 'muted';
    summaryText = profit.d1 < 0
      ? `Marktwert fällt voraussichtlich (${formatSignedCompactEur(profit.d1)}/Tag) – aktuell kein Kauf-/Overpay-Kandidat.`
      : `Kein Startelf-Upgrade und kaum Trading-Aufwärtspotenzial – maximal zum Marktwert interessant.`;
  }

  const recommendedOverpay = Math.max(0, recommendedBid - mv);
  const recommendedOverpayPct = Math.round((recommendedOverpay / mv) * 1000) / 10;
  const safeOverpay = Math.max(0, safeWinBid - mv);
  const safeOverpayPct = Math.round((safeOverpay / mv) * 1000) / 10;
  const netExpectedProfit = Math.round(profit.peakProfit - recommendedOverpay);

  return {
    mode,
    marketValue: mv,
    recommendedBid,
    recommendedOverpay,
    recommendedOverpayPct,
    safeWinBid,
    safeOverpay,
    safeOverpayPct,
    maxProfitableBid,
    maxProfitableOverpay,
    expectedProfit: profit.peakProfit,
    peakLabel: profit.peakLabel,
    peakDay: profit.peakDay,
    netExpectedProfit,
    worthOverpaying: recommendedOverpay > 15_000,
    verdictLabel,
    verdictTone,
    summaryText,
    bracketLabel,
    leagueMedianPct: bracketStats.medianPct,
    leagueP75Pct: bracketStats.p75Pct,
    leagueSampleCount: bracketStats.sampleCount,
    rivalCount,
    topRivals,
  };
};

// Berechnet saubere, konsistente Manager-Budgets per Bilanzgleichung:
//   Gesamtvermoegen = Startkapital (200M) + Login/Erfolgsboni + Gesamtgewinn + Punkte*1000
//   Spieltags-Budget (Ziel >= 0) = Gesamtvermoegen - aktueller Teamwert
//   Max. erlaubtes Minus unter der Woche (33%-Dispo) = 0,33 * Gesamtvermoegen
//   Gebots-Spielraum unter der Woche = Spieltags-Budget + Max. Minus
export const computeCleanLeagueBudgets = (league, ratingsMap) => {
  if (!league) return { budgetsList: [], budgetsById: {} };

  const ratingsByName = new Map();
  const ratingsById = new Map();
  if (ratingsMap && typeof ratingsMap === 'object') {
    Object.entries(ratingsMap).forEach(([uid, r]) => {
      if (!r || !r.league) return;
      ratingsById.set(String(uid), r);
      if (r.name) ratingsByName.set(r.name.toLowerCase(), { uid: String(uid), r });
    });
  }

  const managerIdByName = new Map();
  (league.managers || []).forEach((m) => {
    if (m?.name && m?.id != null) managerIdByName.set(m.name.toLowerCase(), String(m.id));
  });

  const rawBudgets = Array.isArray(league.budgets) ? league.budgets : [];
  const budgetsById = {};
  const budgetsList = rawBudgets.map((b) => {
    const nameKey = (b.manager || '').toLowerCase();
    const mid = managerIdByName.get(nameKey) || ratingsByName.get(nameKey)?.uid || null;
    const rating = (mid && ratingsById.get(mid)) || ratingsByName.get(nameKey)?.r || null;
    const tv = typeof b.teamValue === 'number' ? b.teamValue : 0;

    // Nur fuer echte Manager in manager-ratings.json ueber die Bilanzgleichung verfeinern;
    // fehlende/ausgeschiedene Manager behalten defensiv den Advisor-Rohwert.
    if (!rating) {
      const fallbackWealth = Math.max(0, tv + (b.budget || 0));
      const dispoBuffer = typeof b.dispoBuffer === 'number' ? b.dispoBuffer : Math.round(fallbackWealth * DISPO_RATIO);
      const entry = {
        ...b,
        managerId: mid,
        wealth: fallbackWealth,
        totalProfit: null,
        dispoBuffer,
        midweekBuyingPower: (b.budget || 0) + dispoBuffer,
        budgetBasis: 'activityFeed',
      };
      if (mid) budgetsById[mid] = entry;
      return entry;
    }

    const totalProfit = typeof rating.totalProfit === 'number' ? rating.totalProfit : 0;
    const points = rating.calculation?.pkt?.points || 0;
    const pointsBonus = points * 1000;
    // Geschaetzte Login- & Erfolgsboni (kalibriert an echten Kontostaenden, 3,5M..12,5M)
    const loginAndAchievementBonus = 3_500_000 + Math.min(9_000_000, Math.round(points * 800));
    const wealth = Math.max(0, START_CAPITAL_EUR + loginAndAchievementBonus + totalProfit + pointsBonus);
    const estBudget = Math.round(wealth - tv);
    // Kickbase Dispo-Limit unter der Woche (~33% vom Kaderwert / Finanzkraft)
    const dispoBuffer = Math.round(Math.max(tv, wealth) * DISPO_RATIO);
    const midweekBuyingPower = estBudget + dispoBuffer;

    const entry = {
      ...b,
      managerId: mid,
      teamValue: tv,
      budget: estBudget,
      rawActivityBudget: b.budget,
      wealth: Math.round(wealth),
      totalProfit: Math.round(totalProfit),
      pointsBonus,
      dispoBuffer,
      midweekBuyingPower,
      budgetBasis: 'balanceSheet',
    };
    if (mid) budgetsById[mid] = entry;
    return entry;
  });

  // Nach Spieltags-Budget absteigend sortieren
  budgetsList.sort((a, b) => (b.budget ?? 0) - (a.budget ?? 0));

  // Auch eventuelle managerBudgets-Eintraege abdecken, die nicht in league.budgets standen
  Object.entries(league.managerBudgets || {}).forEach(([mid, mb]) => {
    if (!budgetsById[mid]) {
      const tv = mb.teamValue || 0;
      const wealth = Math.max(0, tv + (mb.budget || 0));
      const dispoBuffer = mb.dispoBuffer ?? Math.round(wealth * DISPO_RATIO);
      budgetsById[mid] = {
        ...mb,
        managerId: mid,
        wealth,
        dispoBuffer,
        midweekBuyingPower: (mb.budget || 0) + dispoBuffer,
        budgetBasis: 'activityFeed',
      };
    }
  });

  return { budgetsList, budgetsById };
};

// Fuellt fehlende Stammdaten aus all_players.json auf UND haengt Spieler-xP an.
export const enrichPlayerWithCatalog = (entry, catalogMap, xpMap) => {
  if (!entry) return entry;
  const pid = String(entry.playerId);
  const raw = catalogMap && catalogMap.size > 0 ? catalogMap.get(pid) : null;
  const xpInfo = xpMap && xpMap.size > 0 ? xpMap.get(pid) : null;

  const posLabel = raw ? (POS_CODE_TO_LABEL[raw.pos] || raw.pos || null) : null;
  const rawImgUrl = raw?.pim ? `${IMAGE_BASE}${raw.pim}` : null;

  const base = raw ? {
    ...entry,
    firstName: entry.firstName || raw.fn || null,
    name: entry.name || raw.ln || raw.fn || null,
    position: entry.position || posLabel,
    team: entry.team || raw.tn || null,
    marketValue: entry.marketValue > 0 ? entry.marketValue : (raw.mv || 0),
    avgPoints: typeof entry.avgPoints === 'number' ? entry.avgPoints : (typeof raw.ap === 'number' ? raw.ap : undefined),
    seasonPoints: typeof entry.seasonPoints === 'number' && entry.seasonPoints !== 0
      ? entry.seasonPoints
      : (typeof raw.tp === 'number' ? raw.tp : entry.seasonPoints),
    status: entry.status ?? raw.st ?? 0,
    statusLabel: entry.statusLabel || statusLabelFromCode(raw.st),
    prob: typeof raw.prob === 'number' ? raw.prob : (entry.prob ?? null),
    startElfProbability: entry.startElfProbability ?? (typeof raw.prob === 'number' ? raw.prob : null),
    imagePath: entry.imagePath || raw.pim || null,
    imageUrl: entry.imageUrl || rawImgUrl,
  } : { ...entry };

  if (xpInfo) {
    // Falls extern als verletzt gemeldet (API-Football), auf 0 fuer kommenden ST drosseln
    const extInjured = Boolean(base.isInjured);
    return {
      ...base,
      xpSeason: extInjured ? 0 : xpInfo.xpSeason,
      xpNext: extInjured ? 0 : xpInfo.xpNext,
      xpAvgStartPts: xpInfo.avgStartPts,
      xpStartProb: extInjured ? 0 : xpInfo.pStart,
      xpMatchupFactor: xpInfo.matchupFactor,
      nextOpponent: xpInfo.nextOpponent,
      isHome: xpInfo.isHome,
      nextMatchday: xpInfo.nextMatchday,
    };
  }

  return base;
};

// Ergaenzt die Advisor-Spielerdatenbank um alle Bundesliga-Spieler aus
// all_players.json, die im letzten Advisor-Lauf fehlten.
export const buildCompletePlayerCatalog = (advisorPlayers, allPlayersRaw, catalogMap, xpMap) => {
  const enrichedExisting = (advisorPlayers || []).map((p) => enrichPlayerWithCatalog(p, catalogMap, xpMap));
  if (!Array.isArray(allPlayersRaw) || allPlayersRaw.length === 0) return enrichedExisting;

  const existingIds = new Set(enrichedExisting.map((p) => String(p.playerId)));
  const missingEntries = [];

  for (const raw of allPlayersRaw) {
    const pid = String(raw.i);
    if (!raw.i || existingIds.has(pid)) continue;
    const posLabel = POS_CODE_TO_LABEL[raw.pos] || null;
    const avgPts = typeof raw.ap === 'number' ? raw.ap : undefined;
    const baseEntry = {
      playerId: pid,
      firstName: raw.fn || null,
      name: raw.ln || raw.fn || `Spieler ${pid}`,
      position: posLabel,
      team: raw.tn || null,
      marketValue: raw.mv || 0,
      changeYesterday: null,
      changeLast3Days: null,
      trendLast7DaysPercent: null,
      lastPoints: null,
      avgPoints: avgPts,
      seasonPoints: typeof raw.tp === 'number' ? raw.tp : null,
      predictedChange: 0,
      predictedChange3d: undefined,
      predictedChange7d: undefined,
      status: raw.st ?? 0,
      statusLabel: statusLabelFromCode(raw.st),
      prob: typeof raw.prob === 'number' ? raw.prob : null,
      startElfProbability: typeof raw.prob === 'number' ? raw.prob : null,
      imagePath: raw.pim || null,
      imageUrl: raw.pim ? `${IMAGE_BASE}${raw.pim}` : null,
      history: [],
      tradeRecommended: false,
      playRecommended: false,
      buyRecommended: false,
      buyReasons: [],
      sellRecommended: false,
      sellReasons: [],
      fromCatalogFallback: true,
    };
    missingEntries.push(enrichPlayerWithCatalog(baseEntry, catalogMap, xpMap));
  }

  return [...enrichedExisting, ...missingEntries];
};

// Rekonstruiert aus dem eigenen Kader die aktuell xP-staerkste gueltige
// Startelf (1 TW, min. 3 ABW, min. 3 MF, min. 2 ST + 2 beste Feldspieler).
// Verletzte oder Bankdruecker mit 0 xP blockieren dadurch keine Stammplaetze mehr!
export const analyzeOwnSquad = (ownSquad) => {
  if (!Array.isArray(ownSquad) || ownSquad.length === 0) return null;

  const byPos = { TW: [], ABW: [], MF: [], ST: [] };
  const squadIds = new Set();

  for (const p of ownSquad) {
    if (!p) continue;
    squadIds.add(String(p.playerId));
    if (byPos[p.position]) {
      const xp = getEffectiveXp(p);
      const nextXp = typeof p.xpNext === 'number' ? p.xpNext : xp;
      byPos[p.position].push({ ...p, _xp: xp, _nextXp: nextXp });
    }
  }

  for (const pos of Object.keys(byPos)) {
    byPos[pos].sort((a, b) => b._xp - a._xp || (b.marketValue || 0) - (a.marketValue || 0));
  }

  const startersByPos = { TW: [], ABW: [], MF: [], ST: [] };
  const starterIds = new Set();

  for (const pos of ['TW', 'ABW', 'MF', 'ST']) {
    const minNeed = MIN_POSITION_SLOTS[pos];
    for (const p of byPos[pos].slice(0, minNeed)) {
      startersByPos[pos].push(p);
      starterIds.add(String(p.playerId));
    }
  }

  const remainingField = [...byPos.ABW, ...byPos.MF, ...byPos.ST]
    .filter((p) => !starterIds.has(String(p.playerId)))
    .sort((a, b) => b._xp - a._xp || (b.marketValue || 0) - (a.marketValue || 0));

  let starterCount = Object.values(startersByPos).reduce((sum, list) => sum + list.length, 0);
  for (const p of remainingField) {
    if (starterCount >= 11) break;
    if (startersByPos[p.position].length < MAX_POSITION_SLOTS[p.position]) {
      startersByPos[p.position].push(p);
      starterIds.add(String(p.playerId));
      starterCount += 1;
    }
  }

  const allStarters = [...startersByPos.TW, ...startersByPos.ABW, ...startersByPos.MF, ...startersByPos.ST];
  const missingSlots = Math.max(0, 11 - allStarters.length);
  const bestLineupXp = Math.round(allStarters.reduce((s, p) => s + p._xp, 0) - missingSlots * 100);
  const bestLineupNextXp = Math.round(allStarters.reduce((s, p) => s + p._nextXp, 0) - missingSlots * 100);

  const posStats = {};
  for (const pos of ['TW', 'ABW', 'MF', 'ST']) {
    const all = byPos[pos];
    const starters = startersByPos[pos];
    const weakestStarter = starters.length ? starters[starters.length - 1] : null;
    const weakestOverall = all.length ? all[all.length - 1] : null;
    const avgAll = all.length ? all.reduce((s, p) => s + p._xp, 0) / all.length : 0;
    const avgStarters = starters.length ? starters.reduce((s, p) => s + p._xp, 0) / starters.length : 0;
    posStats[pos] = {
      count: all.length,
      starterCount: starters.length,
      missingMandatory: all.length < MIN_POSITION_SLOTS[pos],
      weakestStarter,
      weakestStarterXp: weakestStarter ? weakestStarter._xp : 0,
      weakestOverall,
      weakestOverallXp: weakestOverall ? weakestOverall._xp : 0,
      avgAll: Math.round(avgAll),
      avgStarters: Math.round(avgStarters),
    };
  }

  const replaceableFieldStarters = [...startersByPos.ABW, ...startersByPos.MF, ...startersByPos.ST]
    .filter((p) => posStats[p.position].starterCount > MIN_POSITION_SLOTS[p.position])
    .sort((a, b) => a._xp - b._xp);
  const weakestFieldStarter = replaceableFieldStarters[0] || null;

  // Schwaechste Position der eigenen Startelf bestimmen
  const weakestPos = ['TW', 'ABW', 'MF', 'ST']
    .map((pos) => ({ pos, val: posStats[pos].missingMandatory ? -100 : posStats[pos].weakestStarterXp }))
    .sort((a, b) => a.val - b.val)[0]?.pos || null;

  return {
    squadIds,
    starterIds,
    startersByPos,
    posStats,
    weakestFieldStarter,
    weakestPos,
    starterCount: allStarters.length,
    bestLineupXp,
    bestLineupNextXp,
  };
};

// Bewertet einen eigenen Kader-Spieler strategisch (Stammkraft vs. Trading-Hold
// vs. Kaderplatz-Tausch vs. Kurz-Pause vs. Jetzt verkaufen):
// Ein reiner Trading-Spieler, der noch steigt, bekommt NICHT mehr blind das
// "Verkaufen"-Badge, sondern eine konkrete Timing-Prognose (bis zum Minus-Kipppunkt,
// kurz vor dem Spieltag oder als Kaderplatz-Tausch fuer einen staerkeren Steiger).
export const evaluateOwnSquadMember = (entry, squadAnalysis, options = {}) => {
  if (!entry) return entry;
  const {
    daysToNextMatchday = null,
    rawBudget = 0,
    squadSize = 0,
    bestMarketRiser = null,
  } = options;

  const pid = String(entry.playerId);
  const inBestEleven = Boolean(squadAnalysis?.starterIds?.has(pid));
  const xp = getEffectiveXp(entry);
  const avgPts = getEffectiveAvgPoints(entry);
  const mv = entry.marketValue || 0;
  const status = entry.status ?? 0;
  const isFit = (status == null || status === 0) && !entry.isInjured;
  const isShortTermOut = !entry.isInjured && (status === 2 || status === 4 || status === 32); // Angeschlagen, Aufbautraining, Gelbsperre (1 Spiel)
  const probCode = normalizeStartProbCode(entry.startElfProbability ?? entry.prob);
  const predicted = entry.predictedChange || 0;
  const profit = estimateTradingProfitWindow(entry, daysToNextMatchday);

  const squadRole = inBestEleven ? 'startelf' : 'bank';
  const isTradingProfile = !inBestEleven && (probCode === 4 || probCode === 5 || xp < 50 || !isFit);
  const isHighValueStar = avgPts >= 90 || mv >= 22_000_000;

  // Pruefen, ob auf dem Live-Markt ein deutlich staerker steigender Trading-Spieler wartet
  const betterRiserAvailable =
    bestMarketRiser &&
    String(bestMarketRiser.playerId) !== pid &&
    (bestMarketRiser.predictedChange || 0) >= Math.max(120_000, Math.max(0, predicted) * 2.2);

  let smartSell = false;
  let actionType = 'bench_hold';
  let badgeLabel = inBestEleven ? 'Startelf' : 'Bank';
  let badgeTone = inBestEleven ? 'emerald' : 'muted';
  let timingHint = null;
  let squadNote = null;
  let swapTarget = null;

  if (!isFit) {
    // 1) Kurz-Pause (Gelbsperre / angeschlagen / Aufbautraining) bei Top-Spieler -> im Zweifel halten!
    if (isShortTermOut && isHighValueStar && predicted > -350_000) {
      smartSell = false;
      actionType = 'hold_injury';
      badgeLabel = 'Kurz-Pause · Halten';
      badgeTone = 'orange';
      timingHint = status === 32
        ? 'Nur 1 Spiel gesperrt – danach wieder Stammkraft.'
        : 'Kurzzeitig angeschlagen/Aufbautraining – Stammkraft halten.';
      squadNote = `${entry.statusLabel || 'Kurzzeitig raus'}, aber Leistungsträger (${Math.round(avgPts)} Ø Pkt · ${formatCompactEur(mv)}) – nicht voreilig verkaufen.`;
    } else if (predicted >= 15_000) {
      // Verletzter/gesperrter Spieler steigt trotzdem (z.B. Comeback-Hype / Trading-Hold)
      smartSell = false;
      actionType = 'hold_until_peak';
      badgeLabel = 'Halten · Steigt';
      badgeTone = 'cyan';
      timingHint = `Steigt trotz ${entry.statusLabel || 'Ausfall'} (${formatSignedCompactEur(predicted)}/Tag) – verkaufen, sobald der Trend ins Minus kippt.`;
      squadNote = `Aktuell ${entry.statusLabel || 'nicht fit'}, nimmt aber noch ca. ${formatSignedCompactEur(profit.peakProfit)} (${profit.peakLabel}) mit – erst beim ersten Minus-Tag verkaufen.`;
    } else {
      smartSell = true;
      actionType = 'sell_now';
      badgeLabel = 'Jetzt verkaufen';
      badgeTone = 'red';
      timingHint = 'Sofort verkaufen, bevor der Marktwert weiter verliert.';
      squadNote = `Aktuell nicht einsatzbereit (${entry.statusLabel || 'verletzt/gesperrt'}) und Marktwert ${predicted < 0 ? `fällt (${formatSignedCompactEur(predicted)}/Tag)` : 'stagnierend'} – jetzt abgeben.`;
    }
  } else if (inBestEleven && xp >= 70 && (probCode === 1 || probCode === 2)) {
    // 2) Gesetzter Leistungstraeger deiner Startelf -> niemals voreilig verkaufen
    smartSell = false;
    actionType = 'hold_starter';
    badgeLabel = 'Stammkraft';
    badgeTone = 'emerald';
    timingHint = 'Sicherer Teil deiner besten 11.';
    squadNote = `Stammspieler in deiner stärksten Elf (${xp} xP${entry.nextOpponent ? `, nächster ST: ${entry.xpNext ?? xp} xP ${entry.isHome ? 'vs.' : '@'} ${entry.nextOpponent}` : ''}).`;
  } else if (isTradingProfile && predicted >= 15_000) {
    // 3) Reiner Trading-Spieler, der NOCH STEIGT -> KEIN "Verkaufen"-Tag, sondern smarte Exit-Prognose!
    if (betterRiserAvailable && predicted < 55_000 && (squadSize >= 14 || rawBudget < (bestMarketRiser.marketValue || 0))) {
      smartSell = true;
      actionType = 'swap_slot';
      badgeLabel = 'Kaderplatz tauschen';
      badgeTone = 'amber';
      swapTarget = {
        playerId: bestMarketRiser.playerId,
        name: bestMarketRiser.firstName ? `${bestMarketRiser.firstName} ${bestMarketRiser.name}` : bestMarketRiser.name,
        predictedChange: bestMarketRiser.predictedChange,
        marketValue: bestMarketRiser.marketValue,
      };
      timingHint = `Kaderplatz freimachen für stärkeren Steiger (z. B. ${swapTarget.name}, ${formatSignedCompactEur(swapTarget.predictedChange)}/Tag).`;
      squadNote = `Steigt nur noch moderat (${formatSignedCompactEur(predicted)}/Tag) – verkaufen lohnt sich, um Budget/Kaderplatz für ${swapTarget.name} (${formatSignedCompactEur(swapTarget.predictedChange)}/Tag) freizumachen.`;
    } else {
      smartSell = false;
      actionType = 'hold_until_peak';
      badgeLabel = 'Halten · Profit';
      badgeTone = 'cyan';
      if (profit.isSlowingSoon) {
        timingHint = `Peak in ~1–2 Tagen (ca. ${formatSignedCompactEur(profit.peakProfit)}) – verkaufen, sobald er ins Minus dreht.`;
        squadNote = `Trading-Spieler: Nimmt noch ca. ${formatSignedCompactEur(profit.peakProfit)} mit, verliert danach an Schwung – verkaufen, sobald der Trend kippt.`;
      } else if (rawBudget < 0 && typeof daysToNextMatchday === 'number' && daysToNextMatchday <= 4) {
        timingHint = `Bis kurz vor Spieltag halten (in ${daysToNextMatchday}T), dann für Kontoausgleich verkaufen.`;
        squadNote = `Trading-Profit läuft (${formatSignedCompactEur(predicted)}/Tag, bis ST ca. ${formatSignedCompactEur(profit.peakProfit)}) – spätestens vor Spieltag verkaufen, um Gewinn mitzunehmen & dein Minus auszugleichen.`;
      } else if (typeof daysToNextMatchday === 'number' && daysToNextMatchday <= 5) {
        timingHint = `Bis Spieltag (${daysToNextMatchday}T) ca. ${formatSignedCompactEur(profit.peakProfit)} möglich – kurz vor Spieltag oder bei Minus verkaufen.`;
        squadNote = `Trading-Profit läuft (${formatSignedCompactEur(predicted)}/Tag) – halten und kurz vor dem nächsten Spieltag (in ${daysToNextMatchday}T) oder beim ersten Minus-Tag verkaufen.`;
      } else {
        timingHint = `Steigt weiter (3T: ${formatSignedCompactEur(profit.d3)}) – erst verkaufen, wenn er ins Minus geht.`;
        squadNote = `Trading-Profit läuft (${formatSignedCompactEur(predicted)}/Tag, 3T: ${formatSignedCompactEur(profit.d3)}) – weiter mitnehmen und erst beim Kippen ins Minus verkaufen.`;
      }
    }
  } else if (!inBestEleven && predicted < -3000) {
    // 4) Bank-/Trading-Spieler kippt ins Minus -> JETZT Profit sichern!
    smartSell = true;
    actionType = 'sell_now';
    badgeLabel = 'Jetzt verkaufen';
    badgeTone = 'red';
    timingHint = `Trend kippt ins Minus (${formatSignedCompactEur(predicted)}/Tag) – jetzt Profit sichern.`;
    squadNote = `Aktuell Bank (${xp} xP) und Prognose dreht ins Minus (${formatSignedCompactEur(predicted)}/Tag${profit.d3 < 0 ? `, 3T: ${formatSignedCompactEur(profit.d3)}` : ''}) – jetzt verkaufen, um Gewinn mitzunehmen.`;
  } else if (!inBestEleven && rawBudget < 0 && predicted < 35_000) {
    // 5) Bank-Spieler mit wenig Wachstum bei negativem Konto -> vor Spieltag abgeben
    smartSell = true;
    actionType = 'sell_before_md';
    badgeLabel = 'Vor Spieltag abgeben';
    badgeTone = 'amber';
    timingHint = 'Optimaler Kandidat zum Kontoausgleich vor dem Spieltag.';
    squadNote = `Bankspieler (${xp} xP) mit geringem Wachstum – vor dem Spieltag abgeben, um dein Konto (${formatCompactEur(rawBudget)}) ohne xP-Verlust auszugleichen.`;
  } else if (!inBestEleven && betterRiserAvailable && predicted < 30_000 && squadSize >= 14) {
    // 6) Stagnierender Bank-Slot blockiert besseren Trading-Steiger
    smartSell = true;
    actionType = 'swap_slot';
    badgeLabel = 'Kaderplatz tauschen';
    badgeTone = 'amber';
    swapTarget = {
      playerId: bestMarketRiser.playerId,
      name: bestMarketRiser.firstName ? `${bestMarketRiser.firstName} ${bestMarketRiser.name}` : bestMarketRiser.name,
      predictedChange: bestMarketRiser.predictedChange,
      marketValue: bestMarketRiser.marketValue,
    };
    timingHint = `Stagniert – Platz frei für ${swapTarget.name} (${formatSignedCompactEur(swapTarget.predictedChange)}/Tag).`;
    squadNote = `Stagnierender Bankplatz (${xp} xP) – verkaufen, um einen Kaderplatz für stärker steigende Marktspieler wie ${swapTarget.name} freizumachen.`;
  } else if (!inBestEleven) {
    smartSell = false;
    actionType = 'bench_hold';
    badgeLabel = 'Bank';
    badgeTone = 'muted';
    timingHint = 'Solide Kader-Tiefe – beobachten und bei Minus-Trend abgeben.';
    squadNote = `Aktuell Bank / Rotation (${xp} xP) hinter deiner stärksten 11.`;
  } else {
    smartSell = false;
    actionType = 'hold_starter';
    badgeLabel = 'Startelf';
    badgeTone = 'emerald';
    timingHint = 'Aktuell in deiner Startelf, auf dieser Position mittelfristig ausbaufähig.';
    squadNote = `In deiner Startelf (${xp} xP), aber auf dieser Position perspektivisch ausbaufähig.`;
  }

  return {
    ...entry,
    inBestEleven,
    squadRole,
    sellRecommended: smartSell,
    squadAction: {
      type: actionType,
      label: badgeLabel,
      tone: badgeTone,
      timingHint,
      swapTarget,
      expectedExtraProfit: profit.peakProfit,
      peakLabel: profit.peakLabel,
    },
    squadEval: {
      tier: null,
      badgeLabel,
      badgeTone,
      reasonText: squadNote,
      timingHint,
      isBuyRecommended: false,
      isPlayFit: inBestEleven,
      isTradeOnly: actionType === 'hold_until_peak',
      xpDelta: 0,
    },
  };
};

// Schlaegt bei negativem Spieltags-Budget die schmerzaermsten Verkaeufe vor
// (geringster xP-Verlust pro Million EUR, bevorzugt Bankspieler, wahrt Pflichtpositionen).
export const suggestSalesToClearDeficit = (ownSquad, deficitAmount, squadAnalysis) => {
  if (!Array.isArray(ownSquad) || deficitAmount <= 0) return [];
  const counts = { TW: 0, ABW: 0, MF: 0, ST: 0 };
  ownSquad.forEach((p) => { if (counts[p?.position] != null) counts[p.position] += 1; });

  const candidates = ownSquad
    .filter((p) => (p?.marketValue || 0) > 0)
    .map((p) => {
      const xp = getEffectiveXp(p);
      const mvMio = Math.max(0.5, (p.marketValue || 0) / 1_000_000);
      const inBest = Boolean(squadAnalysis?.starterIds?.has(String(p.playerId)));
      const actionType = p.squadAction?.type;
      // Verkaufs-Prioritaet: sell_now / sell_before_md / swap_slot zuerst, steigende Trading-Holds danach (erst kurz vor ST), Stammelf zuletzt
      const actionPenalty =
        actionType === 'sell_now' ? 0 :
        actionType === 'sell_before_md' || actionType === 'swap_slot' ? 20 :
        actionType === 'hold_until_peak' ? 60 :
        120;
      const painScore = (inBest ? 1000 : 0) + actionPenalty + (xp / mvMio);
      return { player: p, xp, painScore };
    })
    .sort((a, b) => a.painScore - b.painScore);

  const chosen = [];
  let raised = 0;
  for (const c of candidates) {
    if (raised >= deficitAmount) break;
    const pos = c.player.position;
    // Pflichtpositionen nach Moeglichkeit nicht unter Minimum reissen
    if (pos && counts[pos] <= (MIN_POSITION_SLOTS[pos] || 0) && ownSquad.length - chosen.length <= 11) {
      continue;
    }
    chosen.push(c.player);
    raised += c.player.marketValue || 0;
    if (pos && counts[pos] != null) counts[pos] -= 1;
  }

  return chosen;
};

// Bewertet einen Markt-/Datenbank-Spieler anhand von xP v2, Marktwert-Profit & Comeback-Potenzial direkt gegen den eigenen Kader.
export const evaluatePlayerForSquad = (entry, squadAnalysis, options = {}) => {
  const { daysToNextMatchday = null } = options;
  const status = entry.status ?? 0;
  const isFit = (status == null || status === 0) && !entry.isInjured;
  const isRecoveringStar =
    !entry.isInjured &&
    (status === 4 || status === 32) &&
    (getEffectiveAvgPoints(entry) >= 75 || (entry.marketValue || 0) >= 15_000_000);
  const probCode = normalizeStartProbCode(entry.startElfProbability ?? entry.prob);
  const isUnlikelyStarter = probCode === 4 || probCode === 5;
  const predicted = entry.predictedChange || 0;
  const hasRisingValue = predicted >= BUY_MIN_PREDICTED_CHANGE;
  const profit = estimateTradingProfitWindow(entry, daysToNextMatchday);
  const xp = getEffectiveXp(entry);
  const nextHint = entry.nextOpponent && typeof entry.xpNext === 'number'
    ? ` (nächster ST: ${entry.xpNext} xP ${entry.isHome ? 'vs.' : '@'} ${entry.nextOpponent})`
    : '';
  const risingBonusHint = predicted >= 80_000
    ? ` Plus starker Marktwert-Trend (${formatSignedCompactEur(profit.peakProfit)} ${profit.peakLabel}) – Punkte & Gewinn zugleich!`
    : '';

  if (!squadAnalysis) {
    if (isFit && !isUnlikelyStarter && xp >= 75) {
      return {
        tier: 'kader',
        badgeLabel: '✓ Kader-Potenzial',
        reasonText: `Starker Stammspieler-Kandidat mit ${xp} xP${nextHint}.${risingBonusHint}`,
        isBuyRecommended: true,
        isPlayFit: true,
        isTradeOnly: false,
        xpDelta: 0,
      };
    }
    if (entry.tradeRecommended || hasRisingValue) {
      const isTopTrade = profit.peakProfit >= 250_000;
      return {
        tier: 'trading',
        badgeLabel: isTopTrade ? '📈 Top-Trade' : '📈 Trading-Flip',
        reasonText: `Trading-Potenzial: ca. ${formatSignedCompactEur(profit.peakProfit)} ${profit.peakLabel} (${formatSignedCompactEur(predicted)}/Tag).`,
        isBuyRecommended: true,
        isPlayFit: false,
        isTradeOnly: true,
        xpDelta: 0,
      };
    }
    return { tier: null, badgeLabel: null, reasonText: null, isBuyRecommended: false, isPlayFit: false, isTradeOnly: false, xpDelta: 0 };
  }

  if (squadAnalysis.squadIds.has(String(entry.playerId))) {
    return { tier: null, badgeLabel: null, reasonText: null, isBuyRecommended: false, isPlayFit: false, isTradeOnly: false, xpDelta: 0 };
  }

  const pos = entry.position;
  const posInfo = pos ? squadAnalysis.posStats[pos] : null;

  if (isFit && !isUnlikelyStarter && posInfo && xp > 0) {
    // 1. Offene Pflichtposition im eigenen Kader
    if (posInfo.missingMandatory && xp >= 40) {
      return {
        tier: 'startelf',
        badgeLabel: '★ Startelf-Upgrade',
        reasonText: `Direkte Verstärkung für deine Startelf: Auf ${pos} fehlt noch ein Pflichtplatz und er bringt ${xp} xP${nextHint}.${risingBonusHint}`,
        isBuyRecommended: true,
        isPlayFit: true,
        isTradeOnly: false,
        xpDelta: xp,
      };
    }

    // 2. Direktes Startelf-Upgrade gegenueber dem schwaechsten Stammspieler auf dieser Position
    const starterThreshold = posInfo.weakestStarterXp;
    const deltaPos = Math.round(xp - starterThreshold);
    if (xp >= 60 && deltaPos >= 10) {
      const refName = formatPlayerShort(posInfo.weakestStarter);
      return {
        tier: 'startelf',
        badgeLabel: '★ Startelf-Upgrade',
        reasonText: `Starkes Startelf-Upgrade auf ${pos} (+${deltaPos} xP): Mit ${xp} xP${nextHint} liegt er klar vor deinem schwächsten ${pos}-Starter (${refName}, ${Math.round(starterThreshold)} xP).${risingBonusHint}`,
        isBuyRecommended: true,
        isPlayFit: true,
        isTradeOnly: false,
        xpDelta: deltaPos,
      };
    }

    // 3. Flex-Upgrade in die beste 11 per Formationswechsel
    const flexWeakest = squadAnalysis.weakestFieldStarter;
    if (
      pos !== 'TW' &&
      flexWeakest &&
      posInfo.starterCount < MAX_POSITION_SLOTS[pos] &&
      xp >= 70 &&
      xp >= flexWeakest._xp + 12
    ) {
      const deltaFlex = Math.round(xp - flexWeakest._xp);
      return {
        tier: 'startelf',
        badgeLabel: '★ Startelf-Upgrade',
        reasonText: `Startelf-Upgrade (+${deltaFlex} xP per Systemwechsel): Mit ${xp} xP${nextHint} klar vor deinem schwächsten Feld-Starter (${formatPlayerShort(flexWeakest)}, ${Math.round(flexWeakest._xp)} xP).${risingBonusHint}`,
        isBuyRecommended: true,
        isPlayFit: true,
        isTradeOnly: false,
        xpDelta: deltaFlex,
      };
    }

    // 4. Solide Kader-Ergaenzung / Rotation (nahe an deiner Startelf)
    if (xp >= 60 && xp >= starterThreshold - 12) {
      return {
        tier: 'kader',
        badgeLabel: '✓ Kader-Ergänzung',
        reasonText: `Solide Kader-Ergänzung auf ${pos}: Mit ${xp} xP${nextHint} liegt er nah an deinem schwächsten ${pos}-Starter (${formatPlayerShort(posInfo.weakestStarter)}, ${Math.round(starterThreshold)} xP).${risingBonusHint}`,
        isBuyRecommended: true,
        isPlayFit: true,
        isTradeOnly: false,
        xpDelta: deltaPos,
      };
    }
  }

  // 4b. Comeback-Chance (Aufbautraining / 1-Spiel-Gelbsperre bei Top-Spieler mit steigendem Marktwert)
  if (isRecoveringStar && predicted >= 25_000) {
    return {
      tier: 'kader',
      badgeLabel: '⚡ Comeback-Chance',
      reasonText: `Antizyklische Chance (${entry.statusLabel}, ${Math.round(getEffectiveAvgPoints(entry))} Ø Pkt): Steigt bereits wieder (${formatSignedCompactEur(profit.peakProfit)} ${profit.peakLabel}) – frühzeitig günstig sichern.`,
      isBuyRecommended: true,
      isPlayFit: true,
      isTradeOnly: false,
      xpDelta: 0,
    };
  }

  // 5. Kein Startelf-/Kader-Upgrade, aber steigender Marktwert -> Trading-Flip
  if (hasRisingValue) {
    const isTopTrade = profit.peakProfit >= 250_000;
    const tradeBadge = isTopTrade ? '📈 Top-Trade' : '📈 Trading-Flip';
    const profitText = `Erwarteter Profit: ca. ${formatSignedCompactEur(profit.peakProfit)} (${profit.peakLabel}, ${formatSignedCompactEur(predicted)}/Tag).`;
    if (!isFit) {
      return {
        tier: 'trading',
        badgeLabel: tradeBadge,
        reasonText: `Aktuell ${entry.statusLabel || 'nicht fit'} (0 xP), aber fürs reine Trading interessant. ${profitText}`,
        isBuyRecommended: true,
        isPlayFit: false,
        isTradeOnly: true,
        xpDelta: 0,
      };
    }
    if (isUnlikelyStarter) {
      return {
        tier: 'trading',
        badgeLabel: tradeBadge,
        reasonText: `Kaum Startelf-Aussicht (${xp} xP), aber gutes Momentum als Trading-Flip. ${profitText}`,
        isBuyRecommended: true,
        isPlayFit: false,
        isTradeOnly: true,
        xpDelta: 0,
      };
    }
    const compareHint = posInfo && posInfo.weakestStarter
      ? ` (${xp} xP vs. ${Math.round(posInfo.weakestStarterXp)} xP bei ${formatPlayerShort(posInfo.weakestStarter)} auf ${pos})`
      : '';
    return {
      tier: 'trading',
      badgeLabel: tradeBadge,
      reasonText: `Für deine Startelf kein xP-Upgrade${compareHint}, aber als Profit-Trade interessant. ${profitText}`,
      isBuyRecommended: true,
      isPlayFit: false,
      isTradeOnly: true,
      xpDelta: 0,
    };
  }

  return {
    tier: null,
    badgeLabel: null,
    reasonText: posInfo && isFit && xp > 0
      ? `Aktuell keine Verstärkung für deine ${pos}-Position (${xp} xP vs. Ø ${posInfo.avgStarters} xP in deiner Startelf).`
      : null,
    isBuyRecommended: false,
    isPlayFit: false,
    isTradeOnly: false,
    xpDelta: 0,
  };
};

// Formatiert die verbleibende Transfermarkt-Ablaufzeit in Stunden & Minuten
// (z.B. "14h 25m", "1h 05m", "42m", "< 1m") und markiert Werte unter 1 Stunde
// als dringend (`isUrgent: true` -> rote Darstellung).
export const getMarketExpiryDisplay = (entry, nowMs = Date.now()) => {
  if (!entry) return null;

  let totalMinutes = null;
  let subMinuteRemaining = false;

  if (typeof entry.expiresAtMs === 'number' && Number.isFinite(entry.expiresAtMs)) {
    const remainingMs = Math.max(0, entry.expiresAtMs - nowMs);
    if (remainingMs > 0 && remainingMs < 60_000) {
      totalMinutes = 0;
      subMinuteRemaining = true;
    } else {
      totalMinutes = Math.floor(remainingMs / 60_000);
    }
  } else if (typeof entry.hoursToExpiry === 'number' && Number.isFinite(entry.hoursToExpiry)) {
    const clampedHours = Math.max(0, entry.hoursToExpiry);
    totalMinutes = Math.round(clampedHours * 60);
    if (clampedHours > 0 && totalMinutes === 0) {
      subMinuteRemaining = true;
    }
  }

  if (totalMinutes === null) return null;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const isUrgent = totalMinutes < 60;
  const label = subMinuteRemaining
    ? '< 1m'
    : hours > 0
      ? `${hours}h ${String(minutes).padStart(2, '0')}m`
      : `${minutes}m`;

  return { label, isUrgent, totalMinutes };
};
