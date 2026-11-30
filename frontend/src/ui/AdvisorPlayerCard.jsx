import React from 'react';
import PlayerRowCard from './PlayerRowCard';
import { getMarketExpiryDisplay } from '../advisorSquadEval';

const formatCompactMoney = (val) => {
  if (val === null || val === undefined) return '–';
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace('.', ',')} Mio €`;
  return `${Math.round(val / 1000)}k €`;
};

// Trading-Advisor-Adapter auf Basis der einheitlichen PlayerRowCard:
// genutzt in Advisor.jsx (Markt, Kader, Datenbank) sowie im
// Newsfeed fuer den "Hot Shots"-Sneak-Peek (HotShotsSection.jsx).
const AdvisorPlayerCard = ({
  entry,
  teamLogo,
  ownerName,
  onClick,
  showGenericBadges = false,
  nowMs,
}) => {
  const rising = (entry.predictedChange || 0) >= 0;
  const isBuyContext = Boolean(entry.onMarket || showGenericBadges);
  const isSellContext = Boolean(entry.inSquad);
  const squadEval = entry.squadEval;
  const squadAction = entry.squadAction;
  const showSellBadge = isSellContext && entry.sellRecommended;
  const showStartelfBadge = !isSellContext && squadEval?.tier === 'startelf';
  const showKaderBadge = !isSellContext && (squadEval?.tier === 'kader' || (!squadEval && isBuyContext && entry.playRecommended));
  const showTradeBadge = !isSellContext && (squadEval?.tier === 'trading' || (!squadEval && isBuyContext && entry.tradeRecommended));
  const isFit = entry.status === null || entry.status === undefined || entry.status === 0;

  const accentBorder = isSellContext && squadAction
    ? squadAction.type === 'sell_now'
      ? 'rgba(239,68,68,0.45)'
      : squadAction.type === 'swap_slot' || squadAction.type === 'sell_before_md'
        ? 'rgba(245,158,11,0.42)'
        : squadAction.type === 'hold_until_peak'
          ? 'rgba(34,211,238,0.38)'
          : squadAction.type === 'hold_injury'
            ? 'rgba(249,115,22,0.4)'
            : undefined
    : showSellBadge
      ? 'rgba(239,68,68,0.4)'
      : showStartelfBadge
        ? 'rgba(34,197,94,0.55)'
        : showKaderBadge
          ? 'rgba(16,185,129,0.4)'
          : showTradeBadge
            ? 'rgba(34,211,238,0.38)'
            : undefined;

  let metaStatus = null;
  if (isSellContext && squadAction?.label) {
    metaStatus = { label: squadAction.label, tone: squadAction.tone || 'muted' };
  } else if (showSellBadge) {
    metaStatus = { label: 'Verkaufen', tone: 'red' };
  } else if (isSellContext && entry.inBestEleven) {
    metaStatus = { label: 'Startelf', tone: 'emerald' };
  } else if (showStartelfBadge) {
    metaStatus = {
      label: `Startelf${squadEval?.xpDelta > 0 ? ` +${squadEval.xpDelta}` : ''}`,
      tone: 'green',
    };
  } else if (showKaderBadge) {
    metaStatus = {
      label: squadEval?.badgeLabel ? squadEval.badgeLabel.replace(/^[✓⚡]\s*/, '') : 'Kader',
      tone: 'emerald',
    };
  } else if (showTradeBadge) {
    metaStatus = {
      label: squadEval?.badgeLabel ? squadEval.badgeLabel.replace(/^📈\s*/, '') : 'Trading',
      tone: 'cyan',
    };
  } else if (entry.statusLabel && !isFit) {
    metaStatus = { label: entry.statusLabel, tone: 'orange' };
  }

  const metaSecondary = typeof entry.xpSeason === 'number' ? `${entry.xpSeason} xP` : null;

  const marketExpiry = entry.onMarket ? getMarketExpiryDisplay(entry, nowMs) : null;
  let subMetric = null;
  if (marketExpiry) {
    subMetric = marketExpiry.isUrgent ? (
      <span className="text-red-400 tabular-nums">
        Ablauf: {marketExpiry.label}
      </span>
    ) : (
      <span className="tabular-nums">
        Ablauf: <span className="text-white">{marketExpiry.label}</span>
      </span>
    );
  } else if (ownerName) {
    subMetric = (
      <>
        Besitzer:{' '}
        <span className="text-white truncate max-w-[80px] inline-block align-bottom">{ownerName}</span>
      </>
    );
  }

  return (
    <PlayerRowCard
      className="mb-2"
      player={{
        name: entry.name,
        firstName: entry.firstName,
        position: entry.position,
        imageUrl: entry.imageUrl,
        imagePath: entry.imagePath,
        teamLogo,
        startProb: entry.startElfProbability ?? entry.prob,
      }}
      accentBorder={accentBorder}
      metaStatus={metaStatus}
      metaSecondary={metaSecondary}
      primaryMetric={formatCompactMoney(entry.marketValue)}
      secondaryMetric={{
        text: `${rising ? '▲' : '▼'} ${formatCompactMoney(entry.predictedChange)}`,
        tone: rising ? 'green' : 'red',
      }}
      subMetric={subMetric}
      onClick={onClick}
    />
  );
};

export default AdvisorPlayerCard;
