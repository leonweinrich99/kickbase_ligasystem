import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Check, Layers, Sparkles, X } from '../ui/icons';
import FifaManagerCard from '../ui/FifaManagerCard';
import ligaLogo from '../assets/logo.png';
import TrophyArtwork from './TrophyArtwork';
import { CARD_RARITY_META, POS_COLORS } from './tcgConfig';

// ============================================================================
// Kickbase Ligasystem Trading Card Component (v2)
//
// - Full-Bleed großes Spielerfoto + prominenter Ø-Punkteschnitt + großes Vereinswappen
// - Vereinswappen-Karten mit großem zentralem Hexagon-Foil-Wappen
// - Manager-Karten mit der echten FifaManagerCard (inkl. OVR, 6 Stats & Portrait)
// - Trophäen-Karten mit Logo-konformen 2-Ton-Meisterschalen & echtem pokal_logo.png
// - Eigene gestaltete Karten-Rückseite (TradingCardBack) + 180°-3D-Flip im Modal
// ============================================================================

const CARD_CHAMFER_SMALL =
  'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)';
const CARD_CHAMFER_LARGE =
  'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

const formatMarketMio = (mv) => {
  const n = Number(mv) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} Mio`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return '—';
};

const CardHexOverlay = ({ dark = false }) => {
  const uid = useId().replace(/[:]/g, '');
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: dark ? 0.08 : 0.06 }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id={`tcg-hex-${uid}`} width="28" height="24.2" patternUnits="userSpaceOnUse">
          <polygon
            points="14,1 26,7.8 26,21.2 14,28 2,21.2 2,7.8"
            fill="none"
            stroke={dark ? '#ffffff' : '#07080d'}
            strokeWidth="0.9"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#tcg-hex-${uid})`} />
    </svg>
  );
};

const HoloShimmerLayer = ({ strong = false }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    style={{
      background: strong
        ? 'linear-gradient(125deg, rgba(255,92,62,0.16) 0%, rgba(244,197,66,0.22) 24%, rgba(56,189,248,0.22) 48%, rgba(168,85,247,0.24) 72%, rgba(52,211,153,0.18) 100%)'
        : 'linear-gradient(125deg, rgba(56,189,248,0.12) 0%, rgba(168,85,247,0.16) 36%, rgba(244,197,66,0.18) 68%, rgba(255,92,62,0.12) 100%)',
      mixBlendMode: 'screen',
    }}
  >
    <div
      className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
      style={{
        background:
          'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.45) 48%, rgba(255,246,196,0.3) 56%, transparent 82%)',
      }}
    />
  </div>
);

// ============================================================================
// Offizielle Kickbase Ligasystem Karten-Rückseite (für 3D-Flip & Pack-Reveal!)
// ============================================================================
export function TradingCardBack({
  card = null,
  holo = false,
  mystery = false, // true = verdeckt beim Pack-Opening (kein Spoiler!)
  accentOverride = null,
  size = 'showcase', // 'slot' | 'medium' | 'showcase'
  className = '',
}) {
  const isCompact = size === 'slot';
  const isShowcase = size === 'showcase';
  const clip = isCompact ? CARD_CHAMFER_SMALL : CARD_CHAMFER_LARGE;
  const accent = accentOverride || card?.accent || '#ff5c3e';

  const borderBg = mystery
    ? `linear-gradient(135deg, rgba(255,255,255,0.75) 0%, ${accent} 34%, #1e2436 58%, ${accent} 100%)`
    : holo
      ? 'linear-gradient(135deg, #fde68a 0%, #38bdf8 34%, #c084fc 68%, #ff8269 100%)'
      : `linear-gradient(135deg, rgba(255,255,255,0.65) 0%, ${accent} 38%, rgba(255,255,255,0.18) 68%, ${accent} 100%)`;

  return (
    <div
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none ${className}`}
      style={{
        padding: isCompact ? '1.5px' : '2px',
        background: borderBg,
        clipPath: clip,
        filter: isShowcase
          ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
          : 'drop-shadow(0 8px 18px rgba(0,0,0,0.32))',
      }}
    >
      <div
        className="relative w-full h-full overflow-hidden flex flex-col justify-between"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${accent}24 0%, #0b0d16 58%, #05060b 100%)`,
          clipPath: clip,
        }}
      >
        <CardHexOverlay dark />

        {/* Feine geometrische Innenkontur mit 45°-Ecken */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5"
          style={{
            border: `1px solid ${accent}44`,
            clipPath: CARD_CHAMFER_SMALL,
          }}
        />

        {/* Diagonale Lichtkante */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(132deg, rgba(255,255,255,0.08) 0%, transparent 40%, rgba(255,255,255,0.04) 55%, transparent 78%)',
          }}
        />

        {(holo || mystery) && <HoloShimmerLayer strong={holo} />}

        {/* Kopfzeile */}
        <div className="relative z-10 flex items-center justify-between px-4 pt-4">
          <span className="text-[8.5px] font-black uppercase tracking-[0.22em] text-white/55">
            KICKBASE LIGASYSTEM
          </span>
          <span
            className="text-[9px] font-black tabular-nums tracking-wider"
            style={{ color: accent }}
          >
            {mystery ? '26/27' : card?.code || '26/27'}
          </span>
        </div>

        {/* Zentrales Emblem: echtes Ligasystem-Logo im doppelten Hexagon-Signet */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 text-center">
          <div className="relative flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32">
            <div
              className="absolute inset-2 rounded-full blur-2xl opacity-45 pointer-events-none"
              style={{ backgroundColor: accent }}
            />
            <svg viewBox="0 0 120 130" className="absolute inset-0 w-full h-full" aria-hidden="true">
              <polygon
                points="60,3 114,34 114,96 60,127 6,96 6,34"
                fill="rgba(7,8,13,0.72)"
                stroke={accent}
                strokeWidth="2"
                strokeOpacity="0.85"
              />
              <polygon
                points="60,11 106,38 106,92 60,119 14,92 14,38"
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1"
              />
            </svg>
            <img
              src={ligaLogo}
              alt="Kickbase Ligasystem"
              className="relative z-10 w-[56%] h-[56%] object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
            />
          </div>

          <div className="mt-3">
            <div className="text-[11px] font-black uppercase tracking-[0.26em] text-white leading-none">
              OFFICIAL CARD
            </div>
            <div className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.2em] text-white/50">
              {mystery ? 'TIPPEN ZUM AUFDECKEN' : 'SEASON 26/27 · EDITION'}
            </div>
          </div>

          {/* Detaillierte Karten-Stats auf der Rückseite (nur im aufgedeckten Modus) */}
          {!mystery && card && (
            <div
              className="mt-4 w-full px-3 py-2.5 text-left space-y-1.5 border"
              style={{
                backgroundColor: 'rgba(7,8,13,0.76)',
                borderColor: 'rgba(255,255,255,0.12)',
                clipPath: CARD_CHAMFER_SMALL,
              }}
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <span className="text-[10px] font-black uppercase text-white truncate">{card.name}</span>
                <span
                  className="text-[8px] font-black uppercase tracking-widest shrink-0"
                  style={{ color: accent }}
                >
                  {CARD_RARITY_META[card.type]?.short}
                </span>
              </div>

              {(card.type === 'standard' || card.type === 'star') && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-white/50">Ø Pkt</span>
                    <strong className="text-white">{card.avgPoints}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/50">Gesamt</span>
                    <strong className="text-white">{(card.totalPoints || 0).toLocaleString('de-DE')}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/50">Marktwert</span>
                    <strong style={{ color: accent }}>{formatMarketMio(card.marketValue)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-white/50">Tore / Vorl.</span>
                    <strong className="text-white">
                      {card.goals ?? 0} / {card.assists ?? 0}
                    </strong>
                  </div>
                </div>
              )}

              {card.type === 'manager' && (
                <div className="grid grid-cols-3 gap-1.5 text-[9.5px] tabular-nums text-center pt-0.5">
                  {[
                    ['KAD', card.rating?.kad],
                    ['PKT', card.rating?.pkt],
                    ['KON', card.rating?.kon],
                    ['PRO', card.rating?.pro],
                    ['EFF', card.rating?.eff],
                    ['DIS', card.rating?.dis],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="bg-white/[0.05] rounded-sm py-0.5 px-1">
                      <span className="text-white/45 mr-1">{lbl}</span>
                      <strong className="text-white">{val ?? '–'}</strong>
                    </div>
                  ))}
                </div>
              )}

              {card.type === 'crest' && (
                <div className="text-[10px] text-white/70 leading-snug">
                  Offizielles Bundesliga-Vereinswappen im Hexagon-Foil-Finish · {card.subtitle}
                </div>
              )}

              {card.type === 'trophy' && (
                <div className="text-[10px] text-white/75 leading-snug">
                  {card.kicker} · {card.subtitle}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fußzeile */}
        <div className="relative z-10 flex items-center justify-between px-4 pb-3.5 text-[8px] font-bold uppercase tracking-[0.2em] text-white/45">
          <span>COLLECTOR SERIES</span>
          <span>{holo ? 'PRISM HOLO' : 'AUTHENTIC'}</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Karten-Vorderseite (alle 6 Typen)
// ============================================================================
export default function TradingCard({
  card,
  holo = false,
  size = 'slot', // 'slot' | 'medium' | 'showcase'
  count = 1,
  badgeText = null,
  onClick,
  className = '',
}) {
  if (!card) return null;

  const isCompact = size === 'slot';
  const isShowcase = size === 'showcase';
  const clip = isCompact ? CARD_CHAMFER_SMALL : CARD_CHAMFER_LARGE;
  const accent = card.accent || '#ff5c3e';

  // ── SPEZIALFALL: MANAGER-KARTE = Echte FIFA-Manager-Karte!! ──────────────
  if (card.type === 'manager' && card.rating) {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
        className={`theme-dark-locked relative aspect-[5/7] w-full select-none transition-transform duration-200 ${
          onClick ? 'cursor-pointer active:scale-[0.97]' : ''
        } ${className}`}
        style={{
          padding: isCompact ? '1.5px' : '2px',
          background: `linear-gradient(135deg, #ffffff 0%, ${accent} 34%, #1e2436 62%, ${accent} 100%)`,
          clipPath: clip,
          filter: isShowcase
            ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
            : 'drop-shadow(0 8px 18px rgba(0,0,0,0.32))',
        }}
      >
        <div
          className="relative w-full h-full overflow-hidden flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 50% 44%, ${accent}38 0%, #090b14 68%, #05060b 100%)`,
            clipPath: clip,
          }}
        >
          <CardHexOverlay dark />

          {/* Echte FifaManagerCard füllt den Slot vollflächig! */}
          <div className="relative z-10 w-[96%] h-[96%] flex items-center justify-center">
            <FifaManagerCard rating={card.rating} fitContainer />
          </div>

          {/* Seriennummer oben links */}
          <span
            className={`absolute top-1.5 left-2 z-20 font-black tabular-nums leading-none px-1 py-0.5 rounded-sm ${
              isCompact ? 'text-[7px]' : isShowcase ? 'text-[10px]' : 'text-[8.5px]'
            }`}
            style={{ backgroundColor: 'rgba(7,8,13,0.72)', color: 'rgba(255,255,255,0.75)' }}
          >
            {card.code}
          </span>

          {/* Liga-Farb-Pill oben rechts */}
          <span
            className={`absolute top-1.5 right-2 z-20 font-black uppercase tracking-wider leading-none px-1.5 py-0.5 rounded-sm ${
              isCompact ? 'text-[6.5px]' : isShowcase ? 'text-[9.5px]' : 'text-[8px]'
            }`}
            style={{ backgroundColor: accent, color: '#07080d' }}
          >
            {card.leagueName?.replace('LIGA ', 'L') || 'MGR'}
          </span>

          {count > 1 && (
            <span
              className="absolute bottom-1.5 right-1.5 z-30 px-1.5 py-0.5 rounded-sm font-black tabular-nums leading-none shadow"
              style={{
                fontSize: isCompact ? 8 : 10,
                backgroundColor: '#07080d',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.22)',
              }}
            >
              ×{count}
            </span>
          )}

          {badgeText && (
            <span
              className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
              style={{
                backgroundColor: badgeText.includes('HOLO')
                  ? '#f4c542'
                  : badgeText === 'NEU'
                    ? '#22c55e'
                    : '#07080d',
                color: badgeText === 'DOPPELT' ? '#e5e7eb' : '#07080d',
              }}
            >
              {badgeText}
            </span>
          )}
        </div>
      </div>
    );
  }

  // ── STANDARD-, STAR-, WAPPEN- & TROPHÄEN-KARTEN ──────────────────────────
  const isLightEditorial = card.type === 'standard' && !holo;

  let outerBorderBg = 'linear-gradient(135deg, rgba(7,8,13,0.24), rgba(7,8,13,0.10))';
  let innerBg = 'linear-gradient(165deg, #f7f4ee 0%, #e9e3d7 100%)';

  if (card.type === 'standard' && holo) {
    outerBorderBg = 'linear-gradient(135deg, #fde68a 0%, #38bdf8 34%, #c084fc 68%, #ff8269 100%)';
    innerBg = 'linear-gradient(155deg, #f8f5ef 0%, #e9e4f5 52%, #e4eef7 100%)';
  } else if (card.type === 'star') {
    outerBorderBg = holo
      ? 'linear-gradient(135deg, #fef08a 0%, #60a5fa 32%, #e879f9 68%, #34d399 100%)'
      : 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 32%, #334155 56%, #e2e8f0 84%, #64748b 100%)';
    innerBg = 'linear-gradient(160deg, #161c2c 0%, #090c14 58%, #131928 100%)';
  } else if (card.type === 'crest') {
    outerBorderBg = `linear-gradient(135deg, #ffffff 0%, ${accent} 38%, rgba(255,255,255,0.25) 68%, ${accent} 100%)`;
    innerBg = `radial-gradient(circle at 50% 42%, ${accent}46 0%, #0b0e17 68%, #06070c 100%)`;
  } else if (card.type === 'trophy') {
    const sec = card.secondaryAccent || '#f4c542';
    outerBorderBg = `linear-gradient(135deg, #fff6c9 0%, ${accent} 32%, ${sec} 66%, #fff4bd 100%)`;
    innerBg = `radial-gradient(circle at 50% 40%, ${accent}30 0%, #0b0d15 64%, #05060b 100%)`;
  }

  const posColor = POS_COLORS[card.pos] || '#525866';
  const showHoloEffect = holo || card.type === 'trophy' || card.type === 'crest';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none transition-transform duration-200 ${
        onClick ? 'cursor-pointer active:scale-[0.97]' : ''
      } ${className}`}
      style={{
        padding: isCompact ? '1.5px' : '2px',
        background: outerBorderBg,
        clipPath: clip,
        filter: isShowcase
          ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
          : 'drop-shadow(0 8px 18px rgba(0,0,0,0.28))',
      }}
    >
      <div
        className="relative w-full h-full overflow-hidden flex flex-col justify-end"
        style={{ background: innerBg, clipPath: clip }}
      >
        <CardHexOverlay dark={!isLightEditorial} />

        {/* Feiner seitlicher Vereins-/Liga-Akzentbalken */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 bottom-0 z-20"
          style={{
            width: isCompact ? 3 : 4.5,
            background:
              card.type === 'trophy'
                ? `linear-gradient(180deg, ${accent}, ${card.secondaryAccent || '#f4c542'})`
                : accent,
          }}
        />

        {showHoloEffect && <HoloShimmerLayer strong={holo || card.type === 'trophy'} />}

        {/* ── GROSSFLÄCHIGES FULL-BLEED MOTIV ──────────────────────────────── */}
        {(card.type === 'standard' || card.type === 'star') && (
          <div className="absolute inset-x-0 top-0 bottom-[22%] z-10 overflow-hidden flex items-end justify-center">
            {card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={card.name}
                loading="lazy"
                className="w-full h-full object-cover object-top scale-[1.05] drop-shadow-[0_8px_16px_rgba(0,0,0,0.34)]"
              />
            ) : (
              <div className="my-auto text-xl font-black opacity-30">
                {(card.shortName || '?').slice(0, 2).toUpperCase()}
              </div>
            )}
            {/* Sanfter Übergang in die Namens-Leiste */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3"
              style={{
                background: isLightEditorial
                  ? 'linear-gradient(to top, rgba(255,253,249,0.92), transparent)'
                  : 'linear-gradient(to top, rgba(7,8,13,0.92), transparent)',
              }}
            />
          </div>
        )}

        {card.type === 'crest' && (
          <div className="absolute inset-x-0 top-[7%] bottom-[22%] z-10 flex items-center justify-center px-2">
            <div className="relative flex items-center justify-center w-[86%] aspect-[100/108] max-h-full">
              <svg viewBox="0 0 100 108" className="absolute inset-0 w-full h-full" aria-hidden="true">
                <polygon
                  points="50,2 96,28 96,80 50,106 4,80 4,28"
                  fill={`${accent}2a`}
                  stroke={accent}
                  strokeWidth="2.6"
                />
                <polygon
                  points="50,9 89,31 89,77 50,99 11,77 11,31"
                  fill="rgba(7,8,13,0.76)"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="1.1"
                />
              </svg>
              {card.logoUrl && (
                <img
                  src={card.logoUrl}
                  alt={card.name}
                  loading="lazy"
                  className="relative z-10 w-[68%] h-[68%] object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.68)]"
                />
              )}
            </div>
          </div>
        )}

        {card.type === 'trophy' && (
          <div className="absolute inset-x-0 top-[6%] bottom-[22%] z-10 flex items-center justify-center px-1.5">
            <TrophyArtwork artKey={card.artKey} className="w-[92%] h-[92%]" />
          </div>
        )}

        {/* ── SCHWEBENDE TOP-BADGES (Ø-Punkteschnitt links, großes Vereinswappen rechts!) ── */}
        <div
          className={`absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1 pointer-events-none ${
            isCompact ? 'px-1.5 pt-1.5 pl-2.5' : isShowcase ? 'px-3.5 pt-3 pl-5' : 'px-2.5 pt-2 pl-3.5'
          }`}
        >
          {/* Links: Ø-Punkteschnitt (bei Spielern) bzw. Seriennummer */}
          {(card.type === 'standard' || card.type === 'star') ? (
            <div className="flex flex-col items-start gap-0.5">
              <div
                className={`flex flex-col items-center justify-center rounded-sm leading-none shadow-md ${
                  isCompact ? 'px-1.5 py-1' : isShowcase ? 'px-2.5 py-1.5' : 'px-2 py-1'
                }`}
                style={{
                  backgroundColor: isLightEditorial ? 'rgba(7,8,13,0.88)' : 'rgba(255,255,255,0.94)',
                  color: isLightEditorial ? '#ffffff' : '#07080d',
                }}
              >
                <span
                  className={`font-black tabular-nums leading-none ${
                    isCompact ? 'text-[10.5px]' : isShowcase ? 'text-[17px]' : 'text-[13px]'
                  }`}
                >
                  {card.avgPoints}
                </span>
                <span
                  className={`font-black uppercase tracking-wider leading-none mt-0.5 opacity-70 ${
                    isCompact ? 'text-[5.5px]' : isShowcase ? 'text-[8px]' : 'text-[6.5px]'
                  }`}
                >
                  Ø PKT
                </span>
              </div>

              <span
                className={`font-black uppercase tracking-wider leading-none rounded-sm shadow-sm ${
                  isCompact ? 'text-[6.5px] px-1 py-0.5' : isShowcase ? 'text-[9.5px] px-1.5 py-0.5' : 'text-[7.5px] px-1.5 py-0.5'
                }`}
                style={{
                  backgroundColor: posColor,
                  color: '#ffffff',
                }}
              >
                {card.posLabel}
              </span>
            </div>
          ) : (
            <span
              className={`font-black tabular-nums tracking-wider leading-none px-1.5 py-0.5 rounded-sm ${
                isCompact ? 'text-[7px]' : isShowcase ? 'text-[10.5px]' : 'text-[8.5px]'
              }`}
              style={{ backgroundColor: 'rgba(7,8,13,0.72)', color: 'rgba(255,255,255,0.75)' }}
            >
              {card.code}
            </span>
          )}

          {/* Rechts: Großes Vereinswappen (Spieler) oder Seltenheits-Tag */}
          <div className="flex flex-col items-end gap-1">
            {(card.type === 'standard' || card.type === 'star') && card.teamLogoUrl && (
              <div
                className={`flex items-center justify-center rounded-sm shadow-md ${
                  isCompact ? 'w-7 h-7 p-1' : isShowcase ? 'w-12 h-12 p-1.5' : 'w-9 h-9 p-1'
                }`}
                style={{
                  backgroundColor: isLightEditorial ? 'rgba(255,253,249,0.88)' : 'rgba(7,8,13,0.76)',
                  border: isLightEditorial ? '1px solid rgba(7,8,13,0.12)' : '1px solid rgba(255,255,255,0.16)',
                }}
              >
                <img
                  src={card.teamLogoUrl}
                  alt={card.teamName}
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {holo && (card.type === 'standard' || card.type === 'star') && (
              <span
                className={`font-black uppercase tracking-wider leading-none rounded-sm shadow ${
                  isCompact ? 'text-[6px] px-1 py-0.5' : 'text-[8.5px] px-1.5 py-0.5'
                }`}
                style={{
                  background: 'linear-gradient(90deg, #f4c542, #38bdf8, #c084fc)',
                  color: '#07080d',
                }}
              >
                HOLO
              </span>
            )}

            {card.type !== 'standard' && card.type !== 'star' && (
              <span
                className={`font-black uppercase tracking-wider leading-none rounded-sm ${
                  isCompact ? 'text-[6.5px] px-1 py-0.5' : isShowcase ? 'text-[10px] px-2 py-0.5' : 'text-[8px] px-1.5 py-0.5'
                }`}
                style={{
                  backgroundColor: `${accent}2e`,
                  color: card.type === 'trophy' ? '#fef08a' : '#ffffff',
                  border: `1px solid ${accent}77`,
                }}
              >
                {CARD_RARITY_META[card.type]?.short || card.type}
              </span>
            )}
          </div>
        </div>

        {/* ── KOMPAKTE FUSSZEILE (Name, Verein/Edition & Stats) ─────────────── */}
        <div
          className={`relative z-20 border-t ${
            isCompact ? 'px-2 py-1.5 pl-2.5' : isShowcase ? 'px-4 py-3 pl-5' : 'px-3 py-2 pl-3.5'
          }`}
          style={{
            backgroundColor: isLightEditorial ? 'rgba(255,253,249,0.95)' : 'rgba(7,8,13,0.90)',
            borderColor: isLightEditorial ? 'rgba(7,8,13,0.12)' : 'rgba(255,255,255,0.12)',
          }}
        >
          <div className="flex items-baseline justify-between gap-1">
            <div
              className={`font-black uppercase tracking-tight truncate leading-tight ${
                isCompact ? 'text-[9.5px]' : isShowcase ? 'text-base' : 'text-xs'
              }`}
              style={{ color: isLightEditorial ? '#07080d' : '#ffffff' }}
            >
              {card.shortName || card.name}
            </div>
            {(card.type === 'standard' || card.type === 'star') && (
              <span
                className={`font-black tabular-nums shrink-0 ${
                  isCompact ? 'text-[7px]' : isShowcase ? 'text-[10px]' : 'text-[8.5px]'
                }`}
                style={{ color: isLightEditorial ? 'rgba(7,8,13,0.45)' : 'rgba(255,255,255,0.48)' }}
              >
                {card.code}
              </span>
            )}
          </div>

          <div
            className={`font-bold truncate leading-tight mt-0.5 ${
              isCompact ? 'text-[7px]' : isShowcase ? 'text-[11px]' : 'text-[9px]'
            }`}
            style={{
              color:
                card.type === 'trophy'
                  ? accent
                  : isLightEditorial
                    ? '#525866'
                    : 'rgba(255,255,255,0.65)',
            }}
          >
            {card.type === 'standard' || card.type === 'star'
              ? card.teamName
              : card.type === 'crest'
                ? 'Bundesliga · Foil-Wappen'
                : card.subtitle}
          </div>

          {!isCompact && (
            <div
              className={`flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t tabular-nums ${
                isShowcase ? 'text-[11px]' : 'text-[9px]'
              }`}
              style={{
                borderColor: isLightEditorial ? 'rgba(7,8,13,0.10)' : 'rgba(255,255,255,0.10)',
              }}
            >
              {(card.type === 'standard' || card.type === 'star') && (
                <>
                  <span style={{ color: isLightEditorial ? '#525866' : '#9aa1b3' }}>
                    Ø <strong style={{ color: isLightEditorial ? '#07080d' : '#ffffff' }}>{card.avgPoints}</strong> Pkt
                  </span>
                  <span style={{ color: isLightEditorial ? '#525866' : '#9aa1b3' }}>
                    MW <strong style={{ color: accent }}>{formatMarketMio(card.marketValue)}</strong>
                  </span>
                </>
              )}
              {card.type === 'crest' && (
                <>
                  <span style={{ color: '#9aa1b3' }}>VEREINSWAPPEN</span>
                  <span className="font-black" style={{ color: accent }}>FOIL</span>
                </>
              )}
              {card.type === 'trophy' && (
                <>
                  <span style={{ color: '#9aa1b3' }}>
                    {card.statLeftLabel} <strong className="text-white">{card.statLeftValue}</strong>
                  </span>
                  <span className="font-black" style={{ color: accent }}>
                    {card.statRightValue}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Duplikat-Zähler */}
        {count > 1 && (
          <span
            className="absolute bottom-1.5 right-1.5 z-30 px-1.5 py-0.5 rounded-sm font-black tabular-nums leading-none shadow"
            style={{
              fontSize: isCompact ? 8 : 10,
              backgroundColor: '#07080d',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.22)',
            }}
          >
            ×{count}
          </span>
        )}

        {/* Reveal-Badge ("NEU", "HOLO-UPGRADE!", "DOPPELT") */}
        {badgeText && (
          <span
            className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-sm text-[9px] font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
            style={{
              backgroundColor: badgeText.includes('HOLO')
                ? '#f4c542'
                : badgeText === 'NEU'
                  ? '#22c55e'
                  : '#07080d',
              color: badgeText === 'DOPPELT' ? '#e5e7eb' : '#07080d',
            }}
          >
            {badgeText}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Leerer Sammelheft-Slot (oder leuchtender "Einheften!"-Slot)
// ============================================================================
export function TradingCardEmptySlot({ card, readyToPaste = false, holo = false, onPaste }) {
  const accent = card.accent || '#ff5c3e';

  return (
    <button
      type="button"
      onClick={readyToPaste ? onPaste : undefined}
      disabled={!readyToPaste}
      className={`relative aspect-[5/7] w-full flex flex-col items-center justify-between p-2 text-center transition-all select-none ${
        readyToPaste
          ? 'cursor-pointer active:scale-95 hover:scale-[1.03]'
          : 'cursor-default opacity-60'
      }`}
      style={{
        clipPath: CARD_CHAMFER_SMALL,
        background: readyToPaste
          ? `linear-gradient(155deg, ${accent}26 0%, rgba(255,92,62,0.14) 100%)`
          : 'rgba(128, 134, 150, 0.08)',
        border: readyToPaste ? `1.5px solid ${accent}` : '1px dashed rgba(128, 134, 150, 0.32)',
      }}
    >
      <div className="w-full flex items-center justify-between">
        <span className="text-[7.5px] font-black tabular-nums text-[#8b92a5]">{card.code}</span>
        {readyToPaste && <span className="w-2 h-2 rounded-full bg-[#ff5c3e] animate-pulse" />}
      </div>

      <div className="flex flex-col items-center justify-center gap-1 px-0.5">
        {readyToPaste ? (
          <>
            <span
              className="w-7 h-7 hex-beacon flex items-center justify-center text-white shadow-md"
              style={{ backgroundColor: '#ff5c3e' }}
            >
              {holo ? <Sparkles size={13} /> : <Layers size={13} />}
            </span>
            <span className="text-[8px] font-black uppercase tracking-widest text-[#ff5c3e] mt-0.5">
              Einheften
            </span>
          </>
        ) : (
          <span className="text-[8px] font-black uppercase tracking-widest text-[#626978]">
            {CARD_RARITY_META[card.type]?.short || card.posLabel || 'SLOT'}
          </span>
        )}
      </div>

      <div className="w-full">
        <div className="text-[8.5px] font-extrabold text-gray-200 truncate leading-tight">
          {card.shortName || card.name}
        </div>
        <div className="text-[7px] font-semibold text-[#8b92a5] truncate">
          {card.teamName || card.leagueName || card.subtitle || ''}
        </div>
      </div>
    </button>
  );
}

// ============================================================================
// Interaktives 3D-Tilt & 180°-Flip-Inspektions-Modal für jede Sammelkarte
// ============================================================================
export function TradingCardInspectModal({
  card,
  entry,
  onClose,
  onRecycle,
  onPaste,
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [flipped, setFlipped] = useState(false);
  const [justRecycled, setJustRecycled] = useState(null);
  const stageRef = useRef(null);

  useEffect(() => {
    setFlipped(false);
    setJustRecycled(null);
  }, [card?.id]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!card) return null;
  const extras = Math.max(0, (entry?.count || 1) - 1);
  const isHolo = Boolean(entry?.holo);
  const needsPaste = Boolean(entry && !entry.pasted);

  const handleMove = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 20, ry: x * 22 });
  };

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-sm flex flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5c3e]">
              {card.code} · {CARD_RARITY_META[card.type]?.label}
              {isHolo ? ' · HOLO' : ''}
            </div>
            <div className="text-lg font-black text-white leading-tight truncate">{card.name}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="oct-sm w-9 h-9 bg-white/10 border border-white/15 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* 3D-Tilt & 180°-Flip-Bühne (Vorder- & Rückseite!) */}
        <div
          ref={stageRef}
          onPointerMove={handleMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          onClick={() => setFlipped((f) => !f)}
          className="w-[265px] sm:w-[295px] py-2 cursor-pointer"
          style={{ perspective: '1100px' }}
        >
          <div
            className="relative w-full aspect-[5/7]"
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
              transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Vorderseite */}
            <div
              className="absolute inset-0"
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
            >
              <TradingCard card={card} holo={isHolo} size="showcase" count={entry?.count || 1} />
            </div>

            {/* Rückseite */}
            <div
              className="absolute inset-0"
              style={{
                transform: 'rotateY(180deg)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            >
              <TradingCardBack card={card} holo={isHolo} size="showcase" />
            </div>
          </div>
        </div>

        {/* Aktions-Leiste */}
        <div className="w-full space-y-2">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="oct-md w-full py-2.5 bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeftRight size={13} />
            <span>{flipped ? 'Vorderseite zeigen' : 'Auf Rückseite umdrehen'}</span>
          </button>

          {needsPaste && onPaste && (
            <button
              type="button"
              onClick={() => onPaste(card.id)}
              className="oct-md w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check size={14} />
              <span>Jetzt ins Sammelheft einheften</span>
            </button>
          )}

          {extras > 0 && onRecycle && (
            <button
              type="button"
              onClick={() => {
                const gain = onRecycle(card.id, 1);
                if (gain > 0) setJustRecycled(gain);
              }}
              className="oct-md w-full py-2.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>1 Duplikat gegen Punkte eintauschen ({extras} übrig)</span>
            </button>
          )}

          {justRecycled != null && (
            <div className="text-center text-xs font-bold text-emerald-400">
              +{justRecycled} Punkte deinem Sammel-Konto gutgeschrieben!
            </div>
          )}

          <div className="text-center text-[10px] text-white/50">
            Tippe auf die Karte zum Umdrehen · Bewegen für 3D-Glanz
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
