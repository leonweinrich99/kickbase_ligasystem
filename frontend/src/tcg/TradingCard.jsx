import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Check, Layers, Sparkles, X } from '../ui/icons';
import FifaManagerCard from '../ui/FifaManagerCard';
import ligaLogo from '../assets/logo.png';
import TrophyArtwork from './TrophyArtwork';
import { CARD_RARITY_META, POS_COLORS } from './tcgConfig';

// ============================================================================
// Kickbase Ligasystem Trading Card Component (v3 – Key-Visual Edition)
//
// - Rahmenlose 45°-Oktagon-Spielerkarten: kompaktes App-Hexagon für Ø-Punkte,
//   freistehendes Vereinswappen ohne Box, kreatives asymmetrisches Namensband
//   (kleiner Vorname + markanter Nachname), optimale Fotogröße je Ansicht
// - Kreatives "Stadium Facet Crest"-Design für Vereinswappen-Karten
// - Manager-Karten mit echter FifaManagerCard
// - Ultra-minimale, ikonische Karten-Rückseite (nur Logo + "OFFICIAL TRADING CARD")
// ============================================================================

const CARD_CHAMFER_SMALL =
  'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)';
const CARD_CHAMFER_LARGE =
  'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

const SHARP_HEX_CLIP = 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

const formatMarketMio = (mv) => {
  const n = Number(mv) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} Mio`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return '—';
};

const CardHexOverlay = ({ dark = false, opacity }) => {
  const uid = useId().replace(/[:]/g, '');
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: opacity ?? (dark ? 0.08 : 0.055) }}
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

// Kompaktes Ø-Punkteschnitt-Hexagon exakt im Kickbase-App-Look (wie ManagerRatingHex)
const AvgPointsHex = ({ value, accent, light = false, size = 'slot' }) => {
  const dims =
    size === 'slot'
      ? { w: 26, h: 30, valClass: 'text-[9.5px]', subClass: 'text-[4.8px]' }
      : size === 'showcase'
        ? { w: 42, h: 48, valClass: 'text-[15px]', subClass: 'text-[6.8px]' }
        : { w: 32, h: 37, valClass: 'text-[11.5px]', subClass: 'text-[5.5px]' };

  return (
    <div
      className="relative flex flex-col items-center justify-center shrink-0"
      style={{
        width: dims.w,
        height: dims.h,
        filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.34))',
      }}
    >
      <svg
        viewBox="0 0 56 64"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full"
      >
        <polygon
          points="28,1.5 53.5,16.2 53.5,47.8 28,62.5 2.5,47.8 2.5,16.2"
          fill={light ? '#0c0e16' : '#10131e'}
          stroke={accent || '#ff5c3e'}
          strokeWidth="2.4"
          strokeLinejoin="miter"
        />
        <polygon
          points="28,5.5 49.5,18 49.5,46 28,58.5 6.5,46 6.5,18"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="0.9"
        />
      </svg>
      <span className={`relative z-10 font-black tabular-nums leading-none text-white ${dims.valClass}`}>
        {value ?? 0}
      </span>
      <span
        className={`relative z-10 font-black uppercase tracking-wider leading-none mt-[1px] ${dims.subClass}`}
        style={{ color: accent || '#ff5c3e' }}
      >
        Ø PKT
      </span>
    </div>
  );
};

const HoloShimmerLayer = ({ strong = false }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    style={{
      background: strong
        ? 'linear-gradient(125deg, rgba(255,92,62,0.16) 0%, rgba(244,197,66,0.22) 24%, rgba(56,189,248,0.22) 48%, rgba(168,85,247,0.24) 72%, rgba(52,211,153,0.18) 100%)'
        : 'linear-gradient(125deg, rgba(56,189,248,0.11) 0%, rgba(168,85,247,0.15) 36%, rgba(244,197,66,0.17) 68%, rgba(255,92,62,0.11) 100%)',
      mixBlendMode: 'screen',
    }}
  >
    <div
      className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
      style={{
        background:
          'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.44) 48%, rgba(255,246,196,0.28) 56%, transparent 82%)',
      }}
    />
  </div>
);

// ============================================================================
// Minimalistische, ikonische Karten-Rückseite (nur Artwork, Logo &
// "OFFICIAL TRADING CARD" – null Text-Ballast!)
// ============================================================================
export function TradingCardBack({
  card = null,
  holo = false,
  mystery = false,
  accentOverride = null,
  size = 'showcase',
  className = '',
}) {
  const isCompact = size === 'slot';
  const isShowcase = size === 'showcase';
  const clip = isCompact ? CARD_CHAMFER_SMALL : CARD_CHAMFER_LARGE;
  const accent = accentOverride || card?.accent || '#ff5c3e';

  return (
    <div
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col items-center justify-center ${className}`}
      style={{
        clipPath: clip,
        background: `radial-gradient(circle at 50% 45%, ${accent}24 0%, #0b0d16 54%, #05060b 100%)`,
        filter: isShowcase
          ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
          : 'drop-shadow(0 8px 18px rgba(0,0,0,0.34))',
      }}
    >
      <CardHexOverlay dark opacity={0.095} />

      {/* Geometrischer Architektur-Tunnel & Facetten-Licht im Hintergrund (Key-Visual-DNA) */}
      <svg
        viewBox="0 0 260 364"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        {/* Diagonale Lichtfacetten */}
        <polygon points="0,0 160,0 72,182 0,118" fill="#ffffff" opacity="0.035" />
        <polygon points="260,364 100,364 188,182 260,246" fill={accent} opacity="0.055" />

        {/* Gestaffelte symmetrische Oktagon-Linien */}
        <polygon
          points="26,12 234,12 248,26 248,338 234,352 26,352 12,338 12,26"
          fill="none"
          stroke={accent}
          strokeOpacity="0.48"
          strokeWidth="1.2"
        />
        <polygon
          points="40,28 220,28 232,40 232,324 220,336 40,336 28,324 28,40"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.9"
        />

        {/* Feine geometrische Vertikal- & Diagonal-Achsen */}
        <line x1="130" y1="28" x2="130" y2="96" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
        <line x1="130" y1="268" x2="130" y2="336" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
        <polygon points="130,36 135,44 130,52 125,44" fill={accent} opacity="0.65" />
        <polygon points="130,312 135,320 130,328 125,320" fill={accent} opacity="0.65" />

        {/* Feiner äußerer Haar-Rahmen */}
        <polygon
          points="14,1 246,1 259,14 259,350 246,363 14,363 1,350 1,14"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.5"
        />
      </svg>

      {(holo || mystery) && <HoloShimmerLayer strong={holo} />}

      {/* Zentrales schimmerndes Hexagon-Medaillon mit echtem Liga-Logo */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-6">
        <div className="relative flex items-center justify-center w-32 h-36 sm:w-36 sm:h-40">
          <div
            className="absolute inset-3 rounded-full blur-2xl opacity-45 pointer-events-none"
            style={{ backgroundColor: accent }}
          />
          <svg viewBox="0 0 130 144" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <polygon
              points="65,3 125,37 125,107 65,141 5,107 5,37"
              fill="rgba(7,8,13,0.74)"
              stroke={accent}
              strokeOpacity="0.82"
              strokeWidth="2"
            />
            <polygon
              points="65,12 117,42 117,102 65,132 13,102 13,42"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
          </svg>
          <img
            src={ligaLogo}
            alt="Kickbase Ligasystem"
            className="relative z-10 w-[58%] h-[58%] object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.72)]"
          />
        </div>

        {/* Ultra-minimaler Schriftzug – sonst kein Text */}
        <div
          className="mt-5 text-[9.5px] sm:text-[10.5px] font-black uppercase tracking-[0.34em] text-white/78"
        >
          OFFICIAL TRADING CARD
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Karten-Vorderseite (alle Kartentypen)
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

  // ── 1. MANAGER-KARTE: Echte FifaManagerCard (rahmenlos eingebettet) ───────
  if (card.type === 'manager' && card.rating) {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
        className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex items-center justify-center transition-transform duration-200 ${
          onClick ? 'cursor-pointer active:scale-[0.97]' : ''
        } ${className}`}
        style={{
          clipPath: clip,
          background: `radial-gradient(circle at 50% 44%, ${accent}34 0%, #090b14 66%, #05060b 100%)`,
          filter: isShowcase
            ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
            : 'drop-shadow(0 8px 18px rgba(0,0,0,0.3))',
        }}
      >
        <CardHexOverlay dark />

        <div className="relative z-10 w-[96%] h-[96%] flex items-center justify-center">
          <FifaManagerCard rating={card.rating} fitContainer />
        </div>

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
    );
  }

  // ── 2. VEREINSWAPPEN-KARTE ("Stadium Facet Crest" – kreativ & Key-Visual!) ─
  if (card.type === 'crest') {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
        className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col justify-end transition-transform duration-200 ${
          onClick ? 'cursor-pointer active:scale-[0.97]' : ''
        } ${className}`}
        style={{
          clipPath: clip,
          background: `radial-gradient(ellipse at 50% 34%, ${accent}52 0%, #0e121e 56%, #06070c 100%)`,
          filter: isShowcase
            ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
            : 'drop-shadow(0 8px 18px rgba(0,0,0,0.32))',
        }}
      >
        <CardHexOverlay dark opacity={0.09} />

        {/* Architektonische Stadium-Strahlen & offene Oktagon-Perspektivringe */}
        <svg
          viewBox="0 0 220 308"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon points="0,0 105,0 148,220 42,220" fill={accent} opacity="0.16" />
          <polygon points="220,0 130,0 74,220 172,220" fill="#ffffff" opacity="0.06" />
          {/* Perspektivische Oktagon-Tunnel-Konturen */}
          <polygon
            points="38,24 182,24 202,44 202,216 182,236 38,236 18,216 18,44"
            fill="none"
            stroke={accent}
            strokeOpacity="0.34"
            strokeWidth="1.2"
          />
          <polygon
            points="54,42 166,42 184,60 184,198 166,216 54,216 36,198 36,60"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="0.9"
          />
          {/* Offenes Hexagon-Signet (wie logo.png!) hinter dem Vereinswappen */}
          <g fill="none" stroke={accent} strokeOpacity="0.85" strokeWidth="2.4" strokeLinecap="round">
            <polyline points="90,52 110,41 130,52" />
            <polyline points="140,58 174,78 174,148" />
            <polyline points="174,162 174,172 110,208 46,172 46,162" />
            <polyline points="46,148 46,78 80,58" />
          </g>
        </svg>

        {/* Subtiles riesiges Wappen-Wasserzeichen im Hintergrund */}
        {card.logoUrl && (
          <img
            src={card.logoUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[98%] h-[62%] object-contain opacity-[0.07] blur-[1px]"
          />
        )}

        <HoloShimmerLayer />

        {/* Freistehendes, großes Vereinswappen mit kraftvoller Club-Aura */}
        <div className="absolute inset-x-0 top-[10%] bottom-[27%] z-10 flex items-center justify-center px-5">
          <div
            className="absolute w-[60%] h-[54%] rounded-full blur-2xl opacity-45 pointer-events-none"
            style={{ backgroundColor: accent }}
          />
          {card.logoUrl && (
            <img
              src={card.logoUrl}
              alt={card.name}
              loading="lazy"
              className="relative z-10 w-[72%] h-[78%] object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.78)]"
            />
          )}
        </div>

        {/* Schwebender Saison-Tag oben links */}
        <div
          className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between ${
            isCompact ? 'px-2 pt-1.5' : isShowcase ? 'px-4 pt-3.5' : 'px-3 pt-2.5'
          }`}
        >
          <span
            className={`font-black uppercase tracking-[0.22em] text-white/55 ${
              isCompact ? 'text-[6px]' : isShowcase ? 'text-[9.5px]' : 'text-[7.5px]'
            }`}
          >
            CLUB CREST
          </span>
          <span
            className={`font-black tabular-nums ${
              isCompact ? 'text-[6.5px]' : isShowcase ? 'text-[10px]' : 'text-[8px]'
            }`}
            style={{ color: accent }}
          >
            {card.code}
          </span>
        </div>

        {/* Kreativer, asymmetrisch abgeschrägter Vereins-Schriftzug unten */}
        <div
          className={`relative z-20 ${
            isCompact ? 'px-2.5 pb-2 pt-4' : isShowcase ? 'px-4 pb-4 pt-7' : 'px-3 pb-3 pt-5'
          }`}
          style={{
            background: `linear-gradient(to top, rgba(6,7,12,0.96) 55%, rgba(6,7,12,0.45) 82%, transparent 100%)`,
          }}
        >
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className="h-[2px] rounded-full"
              style={{ width: isCompact ? 12 : 22, backgroundColor: accent }}
            />
            <span
              className={`font-black uppercase tracking-[0.2em] ${
                isCompact ? 'text-[5.5px]' : isShowcase ? 'text-[9px]' : 'text-[7px]'
              }`}
              style={{ color: accent }}
            >
              BUNDESLIGA
            </span>
          </div>
          <div
            className={`font-black uppercase italic tracking-[-0.03em] text-white truncate leading-[0.96] ${
              isCompact ? 'text-[11px]' : isShowcase ? 'text-[22px]' : 'text-[14px]'
            }`}
          >
            {card.name}
          </div>
        </div>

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
              backgroundColor: badgeText === 'NEU' ? '#22c55e' : '#07080d',
              color: badgeText === 'DOPPELT' ? '#e5e7eb' : '#07080d',
            }}
          >
            {badgeText}
          </span>
        )}
      </div>
    );
  }

  // ── 3. TROPHÄEN- & SPECIAL-KARTEN (mit Nano-Banana-3-Trophäen!) ───────────
  if (card.type === 'trophy') {
    const sec = card.secondaryAccent || '#f4c542';
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
        className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col justify-end transition-transform duration-200 ${
          onClick ? 'cursor-pointer active:scale-[0.97]' : ''
        } ${className}`}
        style={{
          padding: isCompact ? '1px' : '1.5px',
          background: `linear-gradient(135deg, #fff6c9 0%, ${accent} 34%, ${sec} 68%, #fff4bd 100%)`,
          clipPath: clip,
          filter: isShowcase
            ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.72))'
            : 'drop-shadow(0 8px 18px rgba(0,0,0,0.34))',
        }}
      >
        <div
          className="relative w-full h-full overflow-hidden flex flex-col justify-end"
          style={{
            background: `radial-gradient(circle at 50% 38%, ${accent}2c 0%, #090a11 58%, #05060a 100%)`,
            clipPath: clip,
          }}
        >
          <CardHexOverlay dark opacity={0.075} />
          <HoloShimmerLayer strong />

          {/* Großes Trophäen-Artwork */}
          <div className="absolute inset-x-0 top-[4%] bottom-[24%] z-10 flex items-center justify-center px-1">
            <TrophyArtwork artKey={card.artKey} className="w-[94%] h-[94%]" />
          </div>

          {/* Feine Kopfzeile */}
          <div
            className={`absolute top-0 inset-x-0 z-20 flex items-center justify-between ${
              isCompact ? 'px-2 pt-1.5' : isShowcase ? 'px-4 pt-3.5' : 'px-3 pt-2.5'
            }`}
          >
            <span
              className={`font-black uppercase tracking-[0.2em] ${
                isCompact ? 'text-[5.8px]' : isShowcase ? 'text-[9.5px]' : 'text-[7.5px]'
              }`}
              style={{ color: '#fef08a' }}
            >
              MYTHIC
            </span>
            <span
              className={`font-black tabular-nums text-white/60 ${
                isCompact ? 'text-[6.5px]' : isShowcase ? 'text-[10px]' : 'text-[8px]'
              }`}
            >
              {card.code}
            </span>
          </div>

          {/* Kreativer abgeschrägter Titel unten */}
          <div
            className={`relative z-20 ${
              isCompact ? 'px-2 pb-2 pt-5' : isShowcase ? 'px-4 pb-4 pt-8' : 'px-3 pb-2.5 pt-6'
            }`}
            style={{
              background: 'linear-gradient(to top, rgba(5,6,10,0.98) 54%, rgba(5,6,10,0.55) 82%, transparent 100%)',
            }}
          >
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className="h-[2px] rounded-full"
                style={{
                  width: isCompact ? 12 : 24,
                  background: `linear-gradient(90deg, ${accent}, ${sec})`,
                }}
              />
              <span
                className={`font-black uppercase tracking-[0.18em] truncate ${
                  isCompact ? 'text-[5.5px]' : isShowcase ? 'text-[8.5px]' : 'text-[7px]'
                }`}
                style={{ color: accent }}
              >
                {card.kicker}
              </span>
            </div>
            <div
              className={`font-black uppercase italic tracking-[-0.025em] text-white leading-[0.98] truncate ${
                isCompact ? 'text-[10px]' : isShowcase ? 'text-[19px]' : 'text-[13px]'
              }`}
            >
              {card.name}
            </div>
            {!isCompact && (
              <div
                className={`font-semibold text-white/65 truncate mt-0.5 ${
                  isShowcase ? 'text-[11px]' : 'text-[9px]'
                }`}
              >
                {card.subtitle}
              </div>
            )}
          </div>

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
                backgroundColor: badgeText === 'NEU' ? '#22c55e' : '#07080d',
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

  // ── 4. BUNDESLIGA-SPIELER-KARTEN (Standard Editorial Light & Star Chrome) ─
  // Komplett RAHMENLOS direkt auf die 45°-Oktagon-Fläche!
  const isLightEditorial = card.type === 'standard' && !holo;
  const posColor = POS_COLORS[card.pos] || '#525866';

  const bgStyle = isLightEditorial
    ? 'linear-gradient(162deg, #f6f3ec 0%, #eae4d8 64%, #e2dbd0 100%)'
    : card.type === 'standard' && holo
      ? 'linear-gradient(155deg, #f6f3ec 0%, #e7e1f4 52%, #dfecf7 100%)'
      : 'linear-gradient(160deg, #171e2f 0%, #090c14 58%, #131928 100%)';

  const firstName = card.firstName || '';
  const lastName = card.lastName || card.shortName || card.name;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col justify-end transition-transform duration-200 ${
        onClick ? 'cursor-pointer active:scale-[0.97]' : ''
      } ${className}`}
      style={{
        clipPath: clip,
        background: bgStyle,
        filter: isShowcase
          ? 'drop-shadow(0 24px 44px rgba(0,0,0,0.68))'
          : 'drop-shadow(0 6px 14px rgba(0,0,0,0.22))',
      }}
    >
      <CardHexOverlay dark={!isLightEditorial} opacity={isLightEditorial ? 0.065 : 0.085} />

      {/* Kreativer diagonaler Vereinsfarben-Keil im Hintergrund (Key-Visual-Akzent!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLightEditorial
            ? `linear-gradient(132deg, ${accent}22 0%, ${accent}0a 36%, transparent 62%)`
            : `radial-gradient(ellipse at 55% 28%, ${accent}38 0%, transparent 65%)`,
        }}
      />

      {/* Feine schräge Akzent-Linie links oben statt plumpem Rahmen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 bottom-0 z-20"
        style={{
          width: isCompact ? 2.5 : 4,
          background: holo
            ? 'linear-gradient(180deg, #fde68a, #38bdf8, #c084fc, #ff5c3e)'
            : accent,
        }}
      />

      {holo && <HoloShimmerLayer strong />}

      {/* SPIELERBILD: Im kleinen Slot minimal kompakter, in Großansicht vollflächig groß! */}
      <div
        className={`absolute inset-x-0 z-10 overflow-hidden flex items-end justify-center ${
          isCompact ? 'top-[10%] bottom-[24%] px-1' : 'top-0 bottom-[21%]'
        }`}
      >
        {card.imageUrl ? (
          <img
            src={card.imageUrl}
            alt={card.name}
            loading="lazy"
            className={
              isCompact
                ? 'w-[90%] h-[96%] object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]'
                : 'w-full h-full object-cover object-top scale-[1.04] drop-shadow-[0_10px_18px_rgba(0,0,0,0.36)]'
            }
          />
        ) : (
          <div className="my-auto text-xl font-black opacity-25">
            {(lastName || '?').slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>

      {/* SCHWEBENDE TOP-ELEMENTE: Kleines Ø-Hexagon links + freistehendes Vereinswappen OHNE Box rechts! */}
      <div
        className={`absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1 pointer-events-none ${
          isCompact ? 'px-1.5 pt-1.5 pl-2' : isShowcase ? 'px-3.5 pt-3 pl-4.5' : 'px-2.5 pt-2 pl-3'
        }`}
      >
        <div className="flex flex-col items-center gap-0.5">
          <AvgPointsHex
            value={card.avgPoints}
            accent={card.type === 'star' ? '#93c5fd' : accent}
            light={isLightEditorial}
            size={size}
          />
          {holo && (
            <span
              className={`font-black uppercase tracking-wider leading-none rounded-sm shadow ${
                isCompact ? 'text-[5.5px] px-1 py-0.5' : 'text-[8px] px-1.5 py-0.5'
              }`}
              style={{
                background: 'linear-gradient(90deg, #f4c542, #38bdf8, #c084fc)',
                color: '#07080d',
              }}
            >
              HOLO
            </span>
          )}
        </div>

        {/* Vereinswappen komplett OHNE Box/Rahmen frei eingebettet */}
        {card.teamLogoUrl && (
          <img
            src={card.teamLogoUrl}
            alt={card.teamName}
            className={`object-contain shrink-0 ${
              isCompact
                ? 'w-5 h-5 mt-0.5 drop-shadow-[0_2px_5px_rgba(0,0,0,0.35)]'
                : isShowcase
                  ? 'w-11 h-11 mt-0.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]'
                  : 'w-7 h-7 mt-0.5 drop-shadow-[0_3px_6px_rgba(0,0,0,0.4)]'
            }`}
          />
        )}
      </div>

      {/* KREATIVES ASYMMETRISCHES KEY-VISUAL-NAMENSBAND UNTEN (kein plumper Kasten!) */}
      <div className="relative z-20">
        {/* Sanfter, leicht angeschrägter Übergang über den unteren Rand des Fotos */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 h-7"
          style={{
            background: isLightEditorial
              ? 'linear-gradient(to top, rgba(244,240,232,0.96), transparent)'
              : 'linear-gradient(to top, rgba(8,10,17,0.96), transparent)',
          }}
        />

        {/* Abgeschrägter Vereinsfarben-Schnitt oben am Namensband */}
        <div
          aria-hidden="true"
          className="h-[2.5px] w-[72%]"
          style={{
            background:
              card.type === 'star'
                ? `linear-gradient(90deg, #f8fafc, ${accent}, transparent)`
                : `linear-gradient(90deg, ${accent}, ${accent}44, transparent)`,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
          }}
        />

        <div
          className={
            isCompact ? 'px-2 pb-1.5 pt-1 pl-2.5' : isShowcase ? 'px-4 pb-3.5 pt-2 pl-5' : 'px-2.5 pb-2 pt-1.5 pl-3.5'
          }
          style={{
            backgroundColor: isLightEditorial ? 'rgba(248,245,239,0.95)' : 'rgba(8,10,17,0.94)',
          }}
        >
          {/* Vorname + Positions-Kürzel als stylische Eyebrow-Zeile */}
          <div className="flex items-center justify-between gap-1 leading-none">
            <div className="flex items-center gap-1 min-w-0">
              <span
                className={`font-black uppercase tracking-wider shrink-0 ${
                  isCompact ? 'text-[6px]' : isShowcase ? 'text-[9.5px]' : 'text-[7.5px]'
                }`}
                style={{ color: posColor }}
              >
                {card.posLabel}
              </span>
              {firstName && (
                <span
                  className={`font-bold uppercase tracking-[0.14em] truncate ${
                    isCompact ? 'text-[6px]' : isShowcase ? 'text-[9.5px]' : 'text-[7.5px]'
                  }`}
                  style={{ color: isLightEditorial ? '#666d7e' : 'rgba(255,255,255,0.58)' }}
                >
                  {firstName}
                </span>
              )}
            </div>
            {!isCompact && (
              <span
                className={`font-black tabular-nums shrink-0 ${
                  isShowcase ? 'text-[9.5px]' : 'text-[7.5px]'
                }`}
                style={{ color: isLightEditorial ? 'rgba(7,8,13,0.4)' : 'rgba(255,255,255,0.42)' }}
              >
                {card.code}
              </span>
            )}
          </div>

          {/* Markanter, leicht kursiver Editorial-Nachname */}
          <div
            className={`font-black uppercase italic tracking-[-0.035em] truncate leading-[1.02] mt-0.5 ${
              isCompact ? 'text-[10.5px]' : isShowcase ? 'text-[21px]' : 'text-[13.5px]'
            }`}
            style={{ color: isLightEditorial ? '#07080d' : '#ffffff' }}
          >
            {lastName}
          </div>

          {/* Club & Marktwert als ruhige Abschlusszeile */}
          <div
            className={`flex items-center justify-between gap-1.5 mt-0.5 tabular-nums ${
              isCompact ? 'text-[6.5px]' : isShowcase ? 'text-[10.5px]' : 'text-[8.5px]'
            }`}
          >
            <span
              className="font-bold uppercase tracking-[0.1em] truncate"
              style={{ color: isLightEditorial ? '#525866' : 'rgba(255,255,255,0.62)' }}
            >
              {card.teamName}
            </span>
            {!isCompact && (
              <span className="font-black shrink-0" style={{ color: accent }}>
                {formatMarketMio(card.marketValue)}
              </span>
            )}
          </div>
        </div>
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

        {/* 3D-Tilt & 180°-Flip-Bühne */}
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
            <div
              className="absolute inset-0"
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
            >
              <TradingCard card={card} holo={isHolo} size="showcase" count={entry?.count || 1} />
            </div>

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
