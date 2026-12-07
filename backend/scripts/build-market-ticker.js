/**
 * Generiert den dynamischen Live-Markt-Ticker für den Newsfeed
 * (`frontend/public/history/market-ticker.json`) aus den laufend
 * aktualisierten Daten (`manager-ratings.json`, `transfers.json`, `data.json`).
 *
 * Wird im Workflow `.github/workflows/update-data.yml` direkt nach
 * `calculate-ratings.js` ausgeführt. Da die Datei unter `frontend/public/history/`
 * liegt, wird sie automatisch mitcommittet, ohne `feed-articles.json` anzufassen
 * (und löst somit keine unerwünschten Artikel-Push-Benachrichtigungen aus).
 */

const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.resolve(__dirname, '../../frontend/public');
const HISTORY_DIR = path.join(PUBLIC_DIR, 'history');
const RATINGS_PATH = path.join(HISTORY_DIR, 'manager-ratings.json');
const TRANSFERS_PATH = path.join(HISTORY_DIR, 'transfers.json');
const DATA_PATH = path.join(PUBLIC_DIR, 'data.json');
const OUTPUT_PATH = path.join(HISTORY_DIR, 'market-ticker.json');

const readJsonSafe = (filePath, fallback) => {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.warn(`[build-market-ticker] Konnte ${path.basename(filePath)} nicht lesen:`, err.message);
    return fallback;
  }
};

const parsePoints = (val) => {
  if (typeof val === 'number') return val;
  const n = parseInt(String(val ?? '0').replace(/\./g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const formatMio = (val, decimals = 2, signed = true) => {
  const n = Number(val) || 0;
  const sign = signed && n > 0 ? '+' : '';
  return `${sign}${(n / 1_000_000).toFixed(decimals).replace('.', ',')}M €`;
};

const formatSignedCompact = (val) => {
  const n = Number(val) || 0;
  const sign = n > 0 ? '+' : '';
  if (Math.abs(n) >= 1_000_000) {
    return `${sign}${(n / 1_000_000).toFixed(2).replace('.', ',')}M €`;
  }
  return `${sign}${Math.round(n / 1_000)}k €`;
};

const shortPlayerName = (fullName) => {
  if (!fullName) return '–';
  const parts = String(fullName).trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
};

const shortLeague = (leagueName) => {
  const s = String(leagueName || '').toUpperCase();
  if (s.includes('1')) return 'L1';
  if (s.includes('2')) return 'L2';
  if (s.includes('3')) return 'L3';
  return s || '';
};

/**
 * Rekonstruiert abgeschlossene Kauf->Verkauf-Trades (FIFO pro Manager + Spieler)
 * direkt aus `transfers.json`, um Kennzahlen wie Top-ROI, schnellster Flip
 * und größten realisierten Einzelgewinn/-verlust aktuell zu berechnen.
 */
function buildCompletedTrades(transfers) {
  if (!Array.isArray(transfers) || transfers.length === 0) return [];

  const sorted = [...transfers]
    .filter((t) => t && t.date && t.playerId && typeof t.price === 'number')
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  // Map: `${league}|${managerName}|${playerId}` -> FIFO queue of buys
  const openBuys = new Map();
  const completed = [];

  for (const tx of sorted) {
    const league = tx._league || '';
    const pid = String(tx.playerId);
    const ts = new Date(tx.date).getTime();
    if (!Number.isFinite(ts)) continue;

    // 1. Verkäufer schließt offene Position
    if (tx.sellerName) {
      const key = `${league}|${tx.sellerName}|${pid}`;
      const queue = openBuys.get(key);
      if (queue && queue.length > 0) {
        const buy = queue.shift();
        const profit = tx.price - buy.price;
        const holdDays = Math.max(0.25, (ts - buy.ts) / (1000 * 60 * 60 * 24));
        const roiPct = buy.price > 0 ? (profit / buy.price) * 100 : 0;
        completed.push({
          manager: tx.sellerName,
          league: shortLeague(league),
          playerName: tx.playerName || buy.playerName,
          buyPrice: buy.price,
          sellPrice: tx.price,
          profit,
          holdDays,
          profitPerDay: profit / holdDays,
          roiPct,
        });
      }
    }

    // 2. Käufer eröffnet Position
    if (tx.buyerName) {
      const key = `${league}|${tx.buyerName}|${pid}`;
      if (!openBuys.has(key)) openBuys.set(key, []);
      openBuys.get(key).push({
        price: tx.price,
        ts,
        playerName: tx.playerName,
      });
    }
  }

  return completed;
}

function generateTicker() {
  const ratingsObj = readJsonSafe(RATINGS_PATH, {});
  const transfers = readJsonSafe(TRANSFERS_PATH, []);
  const leagueData = readJsonSafe(DATA_PATH, null);

  const managers = Object.values(ratingsObj).filter(
    (m) => m && m.name && m.league && typeof m.realizedProfit === 'number'
  );

  if (managers.length === 0) {
    console.warn('[build-market-ticker] Keine Manager-Daten in manager-ratings.json gefunden – übersprungen.');
    return;
  }

  const items = [];

  // 1. Makro: Realisierte Profite je Liga
  const leagueOrder = [
    { key: 'L1', label: 'LIGA 1 REALISIERT' },
    { key: 'L2', label: 'LIGA 2 REALISIERT' },
    { key: 'L3', label: 'LIGA 3 REALISIERT' },
  ];
  for (const { key, label } of leagueOrder) {
    const sum = managers
      .filter((m) => m.league === key)
      .reduce((acc, m) => acc + (m.realizedProfit || 0), 0);
    items.push({
      tag: 'MAKRO',
      label,
      value: formatMio(sum, 1, true),
      positive: sum >= 0,
    });
  }

  // 2. Gesamt-Transfervolumen
  if (Array.isArray(transfers) && transfers.length > 0) {
    items.push({
      tag: 'DEALS',
      label: 'GESAMT-VOLUMEN',
      value: `${transfers.length.toLocaleString('de-DE')} Transfers`,
      positive: true,
    });
  }

  // 3. Aktueller Spieltag & Gesamt-Spitzenreiter aus data.json
  if (leagueData && Array.isArray(leagueData.leagues)) {
    const allUsers = leagueData.leagues.flatMap((l) =>
      (l.users || []).map((u) => ({
        name: u.name,
        league: shortLeague(l.name),
        md: parsePoints(u.pointsMatchday),
        total: parsePoints(u.points),
      }))
    );
    if (allUsers.length > 0) {
      const topMd = [...allUsers].sort((a, b) => b.md - a.md)[0];
      const topTotal = [...allUsers].sort((a, b) => b.total - a.total)[0];
      const mdLabel = leagueData.matchday ? `ST ${leagueData.matchday}` : 'AKTUELL';
      if (topMd && topMd.md > 0) {
        items.push({
          tag: mdLabel,
          label: `TAGESSIEGER · ${topMd.name} (${topMd.league})`,
          value: `${topMd.md.toLocaleString('de-DE')} Pkt`,
          positive: true,
        });
      }
      if (topTotal && topTotal.total > 0) {
        items.push({
          tag: 'SPITZE',
          label: `GESAMT #1 · ${topTotal.name} (${topTotal.league})`,
          value: `${topTotal.total.toLocaleString('de-DE')} Pkt`,
          positive: true,
        });
      }
    }
  }

  // 4. Einzel-Trade-Highlights (realisiert & offen)
  const completedTrades = buildCompletedTrades(transfers);

  // Top Realisiert: bestTrade (realized) aus manager-ratings.json bevorzugen, sonst FIFO-Match
  const bestRealizedFromRatings = managers
    .filter((m) => m.bestTrade && m.bestTrade.type === 'realized' && typeof m.bestTrade.profit === 'number')
    .sort((a, b) => b.bestTrade.profit - a.bestTrade.profit)[0];
  const bestRealizedFromFifo = [...completedTrades].sort((a, b) => b.profit - a.profit)[0];

  if (bestRealizedFromRatings && (!bestRealizedFromFifo || bestRealizedFromRatings.bestTrade.profit >= bestRealizedFromFifo.profit)) {
    items.push({
      tag: 'COUP',
      label: `TOP REALISIERT · ${shortPlayerName(bestRealizedFromRatings.bestTrade.name)} (${bestRealizedFromRatings.name})`,
      value: formatMio(bestRealizedFromRatings.bestTrade.profit, 2, true),
      positive: true,
    });
  } else if (bestRealizedFromFifo && bestRealizedFromFifo.profit > 0) {
    items.push({
      tag: 'COUP',
      label: `TOP REALISIERT · ${shortPlayerName(bestRealizedFromFifo.playerName)} (${bestRealizedFromFifo.manager})`,
      value: formatMio(bestRealizedFromFifo.profit, 2, true),
      positive: true,
    });
  }

  // Top Kader-Coup (offene Position)
  const bestOpen = managers
    .filter((m) => m.bestTrade && m.bestTrade.type === 'open' && typeof m.bestTrade.profit === 'number')
    .sort((a, b) => b.bestTrade.profit - a.bestTrade.profit)[0];
  if (bestOpen && bestOpen.bestTrade.profit > 0) {
    items.push({
      tag: 'KADER',
      label: `TOP KADER-COUP · ${shortPlayerName(bestOpen.bestTrade.name)} (${bestOpen.name})`,
      value: formatMio(bestOpen.bestTrade.profit, 2, true),
      positive: true,
    });
  }

  // Top Penny-Stock ROI (Einkauf >= 500k €, Gewinn >= 1M €)
  const bestRoi = completedTrades
    .filter((t) => t.buyPrice >= 500_000 && t.profit >= 1_000_000)
    .sort((a, b) => b.roiPct - a.roiPct)[0];
  if (bestRoi) {
    items.push({
      tag: 'ROI',
      label: `TOP PENNY-STOCK · ${shortPlayerName(bestRoi.playerName)} (${bestRoi.manager})`,
      value: `+${Math.round(bestRoi.roiPct).toLocaleString('de-DE')} %`,
      positive: true,
    });
  }

  // Schnellster Flip (Haltedauer >= 1 Tag, Gewinn >= 1M €)
  const fastestFlip = completedTrades
    .filter((t) => t.holdDays >= 1 && t.profit >= 1_000_000)
    .sort((a, b) => b.profitPerDay - a.profitPerDay)[0];
  if (fastestFlip) {
    items.push({
      tag: 'FLIP',
      label: `SCHNELLSTER FLIP · ${shortPlayerName(fastestFlip.playerName)} (${fastestFlip.manager})`,
      value: `${formatSignedCompact(fastestFlip.profitPerDay)}/Tag`,
      positive: true,
    });
  }

  // Beste Win-Rate (mind. 10 abgeschlossene Trades)
  const bestWinRate = managers
    .filter((m) => (m.completedTrades || 0) >= 10 && typeof m.calculation?.eff?.winRate === 'number')
    .sort((a, b) => b.calculation.eff.winRate - a.calculation.eff.winRate)[0];
  if (bestWinRate) {
    const wrPct = Math.round(bestWinRate.calculation.eff.winRate * 100);
    const avgP = bestWinRate.calculation.eff.profitPerTrade || 0;
    items.push({
      tag: 'EFFIZIENZ',
      label: `BESTE WIN-RATE · ${bestWinRate.name}`,
      value: `${wrPct} % (Ø ${formatSignedCompact(avgP)})`,
      positive: true,
    });
  }

  // Niedrigstes Overpay (mind. 10 Käufe)
  const lowestOverpay = managers
    .filter((m) => (m.calculation?.ovp?.purchaseCount || 0) >= 10 && typeof m.avgOverpayRatio === 'number')
    .sort((a, b) => a.avgOverpayRatio - b.avgOverpayRatio)[0];
  if (lowestOverpay) {
    const ovpPct = (lowestOverpay.avgOverpayRatio * 100).toFixed(1).replace('.', ',');
    items.push({
      tag: 'VALUE',
      label: `NIEDRIGSTES OVERPAY · ${lowestOverpay.name}`,
      value: `+${ovpPct} %`,
      positive: true,
    });
  }

  // Größter realisierter Verlust
  const worstRealizedFromRatings = managers
    .filter((m) => m.worstTrade && m.worstTrade.type === 'realized' && typeof m.worstTrade.profit === 'number')
    .sort((a, b) => a.worstTrade.profit - b.worstTrade.profit)[0];
  const worstRealizedFromFifo = [...completedTrades].sort((a, b) => a.profit - b.profit)[0];

  if (worstRealizedFromRatings && (!worstRealizedFromFifo || worstRealizedFromRatings.worstTrade.profit <= worstRealizedFromFifo.profit)) {
    items.push({
      tag: 'RISK',
      label: `GRÖSSTER VERLUST · ${shortPlayerName(worstRealizedFromRatings.worstTrade.name)} (${worstRealizedFromRatings.name})`,
      value: formatMio(worstRealizedFromRatings.worstTrade.profit, 2, true),
      positive: false,
    });
  } else if (worstRealizedFromFifo && worstRealizedFromFifo.profit < 0) {
    items.push({
      tag: 'RISK',
      label: `GRÖSSTER VERLUST · ${shortPlayerName(worstRealizedFromFifo.playerName)} (${worstRealizedFromFifo.manager})`,
      value: formatMio(worstRealizedFromFifo.profit, 2, true),
      positive: false,
    });
  }

  // 5. Komplette 26er-Trader-Rangliste (nach realisiertem Profit)
  const sortedTraders = [...managers].sort((a, b) => (b.realizedProfit || 0) - (a.realizedProfit || 0));
  sortedTraders.forEach((m, idx) => {
    const realized = m.realizedProfit || 0;
    const unrealized = m.unrealizedProfit || 0;
    const winRate = typeof m.calculation?.eff?.winRate === 'number'
      ? Math.round(m.calculation.eff.winRate * 100)
      : null;

    let suffix = '';
    if (realized < 0 && unrealized >= 8_000_000) {
      suffix = ` · ${formatMio(unrealized, 1, true)} offen`;
    } else if (winRate !== null) {
      suffix = ` · ${winRate}% Win`;
    }

    items.push({
      tag: `TRADER #${idx + 1}`,
      label: `${m.name} (${m.league})`,
      value: `${formatMio(realized, 2, true)}${suffix}`,
      positive: realized >= 0,
    });
  });

  const payload = {
    updatedAt: new Date().toISOString(),
    matchday: leagueData?.matchday ?? null,
    items,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[build-market-ticker] ${items.length} Ticker-Einträge nach ${path.relative(process.cwd(), OUTPUT_PATH)} geschrieben.`);
}

generateTicker();
