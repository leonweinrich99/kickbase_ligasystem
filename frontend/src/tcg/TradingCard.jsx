import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, Check, Layers, Sparkles, X } from '../ui/icons';
import FifaManagerCard from '../ui/FifaManagerCard';
import ligaLogo from '../assets/logo.png';
import TrophyArtwork from './TrophyArtwork';
import { CARD_RARITY_META, getClubTheme, POS_COLORS } from './tcgConfig';

// ============================================================================
// Kickbase Ligasystem Trading Card Component (v4 – Uniform CQW + WebKit-Safe 3D)
//
// - 100 % IDENTISCHE Proportionen in jeder Größe (Slot, Medium & Showcase!)
//   durch CSS Container Queries (`container-type: inline-size` + `cqw`).
// - Rahmenlose 45°-Oktagon-Spielerkarten: kompaktes App-Hexagon für Ø-Punkte,
//   freistehendes Vereinswappen ohne Box, kreatives asymmetrisches Namensband
// - Unverwechselbare Star Chrome (Brushed Liquid Titanium) & Prism Holo Refractor!
// - Individuelle Club-DNA-Hintergründe & riesiges Wappen auf Vereinswappen-Karten
// - Manager-Karten: pure FifaManagerCard komplett OHNE Hintergrund-Kasten
// - Minimalistische Karten-Rückseite & 100 % bugfreier WebKit/Safari 3D-Flip
// ============================================================================

// Prozentualer Oktagon-Schnitt -> exakt derselbe Winkel bei 90px wie bei 300px!
const CARD_CHAMFER_UNIFORM =
  'polygon(5.2% 0%, 94.8% 0%, 100% 3.7%, 100% 96.3%, 94.8% 100%, 5.2% 100%, 0% 96.3%, 0% 3.7%)';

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

// Kompaktes Ø-Punkteschnitt-Hexagon exakt im Kickbase-App-Look (skaliert proportional per cqw!)
const AvgPointsHex = ({ value, accent, starChrome = false, holo = false }) => {
  const uid = useId().replace(/[:]/g, '');
  return (
    <div
      className="relative flex flex-col items-center justify-center shrink-0"
      style={{
        width: '17.5cqw',
        height: '20cqw',
      }}
    >
      <svg viewBox="0 0 56 64" aria-hidden="true" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id={`hex-holo-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="35%" stopColor="#38bdf8" />
            <stop offset="70%" stopColor="#e879f9" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
          <linearGradient id={`hex-chrome-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
        </defs>
        <polygon
          points="28,1.5 53.5,16.2 53.5,47.8 28,62.5 2.5,47.8 2.5,16.2"
          fill="#0b0e17"
          stroke={holo ? `url(#hex-holo-${uid})` : starChrome ? `url(#hex-chrome-${uid})` : accent || '#ff5c3e'}
          strokeWidth="2.8"
          strokeLinejoin="miter"
        />
        <polygon
          points="28,6 49,18.2 49,45.8 28,58 7,45.8 7,18.2"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1"
        />
      </svg>
      <span
        className="relative z-10 font-black tabular-nums leading-none text-white"
        style={{ fontSize: '6.2cqw' }}
      >
        {value ?? 0}
      </span>
      <span
        className="relative z-10 font-black uppercase tracking-wider leading-none"
        style={{
          fontSize: '2.9cqw',
          marginTop: '0.6cqw',
          color: holo ? '#fde68a' : starChrome ? '#cbd5e1' : accent || '#ff5c3e',
        }}
      >
        Ø PKT
      </span>
    </div>
  );
};

// Unverwechselbares Hologramm-Prism-Refractor-Overlay (hinter dem Spielerbild, damit Spieler im Vordergrund!)
const PrismHoloLayer = () => {
  const uid = useId().replace(/[:]/g, '');
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {/* Facettierte Kristall-Prismen + holografisches Sparkle-Raster */}
      <svg viewBox="0 0 260 364" className="absolute inset-0 w-full h-full opacity-90">
        <defs>
          <linearGradient id={`holo-s1-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.45" />
            <stop offset="32%" stopColor="#38bdf8" stopOpacity="0.42" />
            <stop offset="66%" stopColor="#e879f9" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id={`holo-s2-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0.36" />
          </linearGradient>
          <pattern id={`holo-dots-${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <polygon points="8,2 10,8 8,14 6,8" fill="#ffffff" opacity="0.16" />
            <circle cx="2" cy="2" r="0.8" fill="#fde047" opacity="0.28" />
          </pattern>
        </defs>
        <rect width="260" height="364" fill={`url(#holo-dots-${uid})`} />
        <polygon points="0,0 165,0 64,195 0,130" fill={`url(#holo-s1-${uid})`} />
        <polygon points="260,364 95,364 196,170 260,235" fill={`url(#holo-s2-${uid})`} />
        <polygon points="180,0 260,0 260,115 110,180" fill="#ffffff" opacity="0.11" />
        <polygon points="0,250 140,185 70,364 0,364" fill="#38bdf8" opacity="0.12" />
        {/* Feine Laser-Refractor-Kanten */}
        <line x1="165" y1="0" x2="64" y2="195" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1" />
        <line x1="196" y1="170" x2="95" y2="364" stroke="#fde047" strokeOpacity="0.3" strokeWidth="1" />
      </svg>

      {/* Lebendiger Spektral-Licht-Sweep */}
      <div
        className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
        style={{
          background:
            'linear-gradient(108deg, transparent 10%, rgba(253,224,71,0.34) 34%, rgba(255,255,255,0.62) 48%, rgba(56,189,248,0.4) 62%, rgba(232,121,249,0.32) 74%, transparent 90%)',
          mixBlendMode: 'screen',
        }}
      />
    </div>
  );
};

// Gebürsteter Liquid-Chrome-Effekt (hinter dem Spielerbild für maximalen Kontrast!)
const StarChromeLayer = ({ accent }) => {
  const uid = useId().replace(/[:]/g, '');
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      <svg viewBox="0 0 260 364" className="absolute inset-0 w-full h-full">
        <defs>
          <linearGradient id={`chr-beam-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="45%" stopColor="#cbd5e1" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Gebürstete Metall-Facetten */}
        <polygon points="0,0 132,0 44,230 0,185" fill={`url(#chr-beam-${uid})`} />
        <polygon points="260,40 165,165 260,260" fill="#ffffff" opacity="0.06" />
        {/* Gestaffelte Chrome-Winkel im Hintergrund */}
        <polyline points="20,90 130,34 240,90" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.4" />
        <polyline points="20,106 130,50 240,106" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="1.2" />
      </svg>

      {/* Kühler Silber-Titan-Sweep */}
      <div
        className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
        style={{
          background:
            'linear-gradient(108deg, transparent 18%, rgba(226,232,240,0.28) 46%, rgba(255,255,255,0.52) 52%, rgba(148,163,184,0.2) 60%, transparent 82%)',
          mixBlendMode: 'screen',
        }}
      />
    </div>
  );
};

// Individuelles Vereins-DNA-Muster für Wappen-Karten (Rauten, Streifen, Brustring, Strahlen...)
const ClubIdentityBackdrop = ({ theme }) => {
  const { primary, secondary, pattern } = theme;
  return (
    <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full">
      {pattern === 'diamonds' && (
        <g opacity="0.26">
          <polygon points="130,10 250,120 130,230 10,120" fill={primary} opacity="0.45" />
          <polygon points="130,36 226,124 130,212 34,124" fill={secondary} opacity="0.22" />
          <polygon points="0,0 90,0 0,90" fill={secondary} opacity="0.35" />
          <polygon points="260,0 170,0 260,90" fill={primary} opacity="0.5" />
          <polygon points="0,364 115,364 0,248" fill={primary} opacity="0.42" />
          <polygon points="260,364 145,364 260,248" fill={secondary} opacity="0.28" />
        </g>
      )}
      {pattern === 'stripes' && (
        <g opacity="0.24">
          <polygon points="-20,0 45,0 -35,364 -100,364" fill={primary} />
          <polygon points="75,0 135,0 55,364 -5,364" fill={secondary} opacity="0.4" />
          <polygon points="165,0 225,0 145,364 85,364" fill={primary} />
          <polygon points="245,0 300,0 220,364 165,364" fill={secondary} opacity="0.35" />
        </g>
      )}
      {pattern === 'hoop' && (
        <g>
          <rect x="0" y="96" width="260" height="82" fill={primary} opacity="0.34" />
          <rect x="0" y="90" width="260" height="4" fill={secondary} opacity="0.45" />
          <rect x="0" y="180" width="260" height="4" fill={secondary} opacity="0.45" />
        </g>
      )}
      {pattern === 'sash' && (
        <g>
          <polygon points="0,220 260,28 260,118 0,310" fill={primary} opacity="0.34" />
          <polygon points="0,208 260,16 260,24 0,216" fill={secondary} opacity="0.42" />
          <polygon points="0,314 260,122 260,130 0,322" fill={secondary} opacity="0.42" />
        </g>
      )}
      {pattern === 'chevrons' && (
        <g fill="none" strokeLinecap="square">
          <polyline points="10,165 130,68 250,165" stroke={primary} strokeOpacity="0.45" strokeWidth="18" />
          <polyline points="10,210 130,113 250,210" stroke={secondary} strokeOpacity="0.22" strokeWidth="10" />
          <polyline points="10,246 130,149 250,246" stroke={primary} strokeOpacity="0.28" strokeWidth="6" />
        </g>
      )}
      {pattern === 'rays' && (
        <g>
          <polygon points="130,134 0,0 74,0" fill={primary} opacity="0.28" />
          <polygon points="130,134 186,0 260,0" fill={secondary} opacity="0.26" />
          <polygon points="130,134 260,110 260,190" fill={primary} opacity="0.22" />
          <polygon points="130,134 0,110 0,190" fill={secondary} opacity="0.2" />
        </g>
      )}
      {/* Feiner architektonischer Oktagon-Innenrahmen in Vereinsfarbe */}
      <polygon
        points="20,10 240,10 250,20 250,344 240,354 20,354 10,344 10,20"
        fill="none"
        stroke={primary}
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
    </svg>
  );
};

// ============================================================================
// Minimalistische, ikonische Karten-Rückseite (nur Artwork, Logo &
// "OFFICIAL TRADING CARD" – proportional in jeder Größe!)
// ============================================================================
export function TradingCardBack({
  card = null,
  holo = false,
  mystery = false,
  accentOverride = null,
  in3dFlip = false,
  className = '',
}) {
  const accent = accentOverride || card?.accent || '#ff5c3e';

  return (
    <div
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col items-center justify-center ${className}`}
      style={{
        containerType: 'inline-size',
        clipPath: CARD_CHAMFER_UNIFORM,
        background: `radial-gradient(circle at 50% 45%, ${accent}26 0%, #0b0d16 54%, #05060b 100%)`,
        filter: in3dFlip ? undefined : 'drop-shadow(0 14px 28px rgba(0,0,0,0.45))',
      }}
    >
      <CardHexOverlay dark opacity={0.095} />

      {/* Geometrischer Architektur-Tunnel & Facetten-Licht im Hintergrund */}
      <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full">
        <polygon points="0,0 160,0 72,182 0,118" fill="#ffffff" opacity="0.04" />
        <polygon points="260,364 100,364 188,182 260,246" fill={accent} opacity="0.06" />
        <polygon
          points="24,12 236,12 248,24 248,340 236,352 24,352 12,340 12,24"
          fill="none"
          stroke={accent}
          strokeOpacity="0.52"
          strokeWidth="1.3"
        />
        <polygon
          points="38,26 222,26 234,38 234,326 222,338 38,338 26,326 26,38"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.9"
        />
        <line x1="130" y1="26" x2="130" y2="96" stroke={accent} strokeOpacity="0.38" strokeWidth="1.1" />
        <line x1="130" y1="268" x2="130" y2="338" stroke={accent} strokeOpacity="0.38" strokeWidth="1.1" />
        <polygon points="130,36 135,44 130,52 125,44" fill={accent} opacity="0.7" />
        <polygon points="130,312 135,320 130,328 125,320" fill={accent} opacity="0.7" />
        <polygon
          points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
          fill="none"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1.5"
        />
      </svg>

      {holo && <PrismHoloLayer />}
      {!holo && mystery && (
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
          style={{
            background:
              'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.34) 48%, transparent 82%)',
            mixBlendMode: 'screen',
          }}
        />
      )}

      {/* Zentrales schimmerndes Hexagon-Medaillon mit Liga-Logo */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center" style={{ padding: '0 8cqw' }}>
        <div
          className="relative flex items-center justify-center"
          style={{ width: '48cqw', height: '53cqw' }}
        >
          <div
            className="absolute inset-2 rounded-full blur-2xl opacity-45 pointer-events-none"
            style={{ backgroundColor: accent }}
          />
          <svg viewBox="0 0 130 144" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <polygon
              points="65,3 125,37 125,107 65,141 5,107 5,37"
              fill="rgba(7,8,13,0.76)"
              stroke={accent}
              strokeOpacity="0.86"
              strokeWidth="2.2"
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
            className="relative z-10 w-[58%] h-[58%] object-contain"
          />
        </div>

        <div
          className="font-black uppercase text-white/80 whitespace-nowrap"
          style={{
            marginTop: '7cqw',
            fontSize: '3.7cqw',
            letterSpacing: '0.32em',
          }}
        >
          OFFICIAL TRADING CARD
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Karten-Vorderseite (100 % einheitlich in jeder Größe!)
// ============================================================================
export default function TradingCard({
  card,
  holo = false,
  count = 1,
  badgeText = null,
  in3dFlip = false,
  onClick,
  className = '',
}) {
  const cardUid = useId().replace(/[:]/g, '');
  if (!card) return null;

  const accent = card.accent || '#ff5c3e';

  // ── 1. MANAGER-KARTE: Pure FifaManagerCard KOMPLETT OHNE Hintergrund-Box! ──
  if (card.type === 'manager' && card.rating) {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
        className={`theme-dark-locked relative aspect-[5/7] w-full select-none flex items-center justify-center transition-transform duration-200 ${
          onClick ? 'cursor-pointer active:scale-[0.97]' : ''
        } ${className}`}
        style={{ containerType: 'inline-size' }}
      >
        <FifaManagerCard rating={card.rating} fitContainer />

        {count > 1 && (
          <span
            className="absolute bottom-[4%] right-[6%] z-30 rounded-sm font-black tabular-nums leading-none shadow"
            style={{
              fontSize: '4.5cqw',
              padding: '1.2cqw 2.4cqw',
              backgroundColor: '#07080d',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.28)',
            }}
          >
            ×{count}
          </span>
        )}

        {badgeText && (
          <span
            className="absolute top-[2%] left-1/2 -translate-x-1/2 z-30 rounded-sm font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
            style={{
              fontSize: '3.6cqw',
              padding: '1.2cqw 3cqw',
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

  // ── 2. VEREINSWAPPEN-KARTE: Individuelle Club-DNA + RIESIGES Wappen! ──────
  if (card.type === 'crest') {
    const clubTheme = getClubTheme(card.name);
    const primary = clubTheme.primary;
    const secondary = clubTheme.secondary;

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
          containerType: 'inline-size',
          clipPath: CARD_CHAMFER_UNIFORM,
          background: `radial-gradient(ellipse at 50% 38%, ${primary}66 0%, ${clubTheme.bg} 62%, #05060a 100%)`,
          filter: in3dFlip ? undefined : 'drop-shadow(0 10px 20px rgba(0,0,0,0.34))',
        }}
      >
        <CardHexOverlay dark opacity={0.075} />
        <ClubIdentityBackdrop theme={clubTheme} />

        {/* Dezenter Glanz-Sweep im Hintergrund */}
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 z-[6]"
          style={{
            background: `linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.34) 48%, ${primary}33 62%, transparent 85%)`,
            mixBlendMode: 'screen',
          }}
        />

        {/* RIESIGES freischwebendes Vereinswappen klar im Vordergrund */}
        <div className="absolute inset-x-0 top-[4%] bottom-[17%] z-[15] flex items-center justify-center pointer-events-none">
          <div
            className="absolute w-[84%] h-[72%] rounded-full blur-2xl opacity-55 pointer-events-none"
            style={{ backgroundColor: primary }}
          />
          {card.logoUrl && (
            <img
              src={card.logoUrl}
              alt={card.name}
              loading="lazy"
              className="relative z-10 shrink-0 max-w-none object-contain"
              style={{
                width: '102cqw',
                height: '102cqw',
                filter: 'drop-shadow(0 12px 22px rgba(0,0,0,0.74))',
              }}
            />
          )}
        </div>

        {/* Minimaler Saison-Tag oben */}
        <div
          className="absolute top-0 inset-x-0 z-20 flex items-center justify-between"
          style={{ padding: '4.5cqw 6cqw 0' }}
        >
          <span
            className="font-black uppercase tracking-[0.22em] text-white/70"
            style={{ fontSize: '3.2cqw' }}
          >
            CLUB CREST
          </span>
          <span
            className="font-black tabular-nums"
            style={{ fontSize: '3.4cqw', color: secondary === '#18181b' ? primary : secondary }}
          >
            {card.code}
          </span>
        </div>

        {/* Kreativer Club-Schriftzug unten in Vereinsfarben */}
        <div
          className="relative z-20"
          style={{
            padding: '12cqw 6.5cqw 5.5cqw',
            background: 'linear-gradient(to top, rgba(5,6,10,0.96) 54%, rgba(5,6,10,0.45) 82%, transparent 100%)',
          }}
        >
          <div className="flex items-center" style={{ gap: '2cqw', marginBottom: '1cqw' }}>
            <span
              className="rounded-full shrink-0"
              style={{ width: '9cqw', height: '0.9cqw', backgroundColor: primary }}
            />
            <span
              className="font-black uppercase tracking-[0.2em]"
              style={{ fontSize: '3.1cqw', color: primary }}
            >
              BUNDESLIGA
            </span>
          </div>
          <div
            className="font-black uppercase italic tracking-[-0.03em] text-white truncate leading-[0.95]"
            style={{ fontSize: '8.6cqw' }}
          >
            {card.name}
          </div>
        </div>

        {count > 1 && (
          <span
            className="absolute bottom-[2.5%] right-[4%] z-30 rounded-sm font-black tabular-nums leading-none shadow"
            style={{
              fontSize: '4.4cqw',
              padding: '1.1cqw 2.2cqw',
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
            className="absolute top-[3.5%] left-1/2 -translate-x-1/2 z-30 rounded-sm font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
            style={{
              fontSize: '3.5cqw',
              padding: '1.1cqw 2.8cqw',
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

  // ── 3. TROPHÄEN- & SPECIAL-KARTEN (Ligasystem-Pyramiden-Pokale!) ──────────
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
          containerType: 'inline-size',
          clipPath: CARD_CHAMFER_UNIFORM,
          background: `radial-gradient(circle at 50% 38%, ${accent}34 0%, #090a11 58%, #05060a 100%)`,
          filter: in3dFlip ? undefined : 'drop-shadow(0 12px 24px rgba(0,0,0,0.42))',
        }}
      >
        <CardHexOverlay dark opacity={0.075} />

        {/* Feiner gold/farbiger Mythic-Rahmen als SVG-Kante (kein doppelter Box-Clip!) */}
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20">
          <polygon
            points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
            fill="none"
            stroke={accent}
            strokeOpacity="0.82"
            strokeWidth="2.4"
          />
        </svg>

        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 z-15"
          style={{
            background:
              'linear-gradient(108deg, transparent 15%, rgba(255,246,196,0.34) 48%, rgba(255,255,255,0.44) 54%, transparent 82%)',
            mixBlendMode: 'screen',
          }}
        />

        {/* Großes Trophäen-Rendering */}
        <div className="absolute inset-x-0 top-[4%] bottom-[23%] z-10 flex items-center justify-center px-[3%]">
          <TrophyArtwork artKey={card.artKey} className="w-[95%] h-[95%]" />
        </div>

        {/* Kopfzeile */}
        <div
          className="absolute top-0 inset-x-0 z-20 flex items-center justify-between"
          style={{ padding: '4.5cqw 6cqw 0' }}
        >
          <span
            className="font-black uppercase tracking-[0.22em]"
            style={{ fontSize: '3.2cqw', color: '#fef08a' }}
          >
            MYTHIC
          </span>
          <span className="font-black tabular-nums text-white/60" style={{ fontSize: '3.4cqw' }}>
            {card.code}
          </span>
        </div>

        {/* Titel unten */}
        <div
          className="relative z-20"
          style={{
            padding: '12cqw 6.5cqw 5.5cqw',
            background: 'linear-gradient(to top, rgba(5,6,10,0.98) 54%, rgba(5,6,10,0.52) 82%, transparent 100%)',
          }}
        >
          <div className="flex items-center" style={{ gap: '2cqw', marginBottom: '1cqw' }}>
            <span
              className="rounded-full shrink-0"
              style={{
                width: '9cqw',
                height: '0.9cqw',
                background: `linear-gradient(90deg, ${accent}, ${sec})`,
              }}
            />
            <span
              className="font-black uppercase tracking-[0.18em] truncate"
              style={{ fontSize: '3.1cqw', color: accent }}
            >
              {card.kicker}
            </span>
          </div>
          <div
            className="font-black uppercase italic tracking-[-0.025em] text-white leading-[0.98] truncate"
            style={{ fontSize: '7.6cqw' }}
          >
            {card.name}
          </div>
          <div
            className="font-semibold text-white/65 truncate"
            style={{ fontSize: '3.8cqw', marginTop: '1cqw' }}
          >
            {card.subtitle}
          </div>
        </div>

        {count > 1 && (
          <span
            className="absolute bottom-[2.5%] right-[4%] z-30 rounded-sm font-black tabular-nums leading-none shadow"
            style={{
              fontSize: '4.4cqw',
              padding: '1.1cqw 2.2cqw',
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
            className="absolute top-[3.5%] left-1/2 -translate-x-1/2 z-30 rounded-sm font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
            style={{
              fontSize: '3.5cqw',
              padding: '1.1cqw 2.8cqw',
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

  // ── 4. BUNDESLIGA-SPIELER-KARTEN (Standard Editorial / Star Chrome / Prism Holo) ─
  // 100 % IDENTISCHES Layout in Slot, Medium & Showcase!
  const isStar = card.type === 'star';
  const isLightEditorial = !isStar && !holo;
  const posColor = POS_COLORS[card.pos] || '#525866';
  const firstName = card.firstName || '';
  const lastName = card.lastName || card.shortName || card.name;

  // Hintergrund je Seltenheit
  const cardBg = holo
    ? 'linear-gradient(148deg, #101326 0%, #1c1538 34%, #0f2538 66%, #1b1126 100%)'
    : isStar
      ? 'linear-gradient(132deg, #0b0f19 0%, #1e273b 24%, #3c4966 38%, #0f1524 52%, #29344e 72%, #0a0d16 100%)'
      : 'linear-gradient(162deg, #f6f3ec 0%, #eae4d8 64%, #e2dbd0 100%)';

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
        containerType: 'inline-size',
        clipPath: CARD_CHAMFER_UNIFORM,
        background: cardBg,
        filter: in3dFlip ? undefined : 'drop-shadow(0 8px 16px rgba(0,0,0,0.26))',
      }}
    >
      <CardHexOverlay dark={!isLightEditorial} opacity={isLightEditorial ? 0.065 : 0.085} />

      {/* Vereinsfarben-Akzentfläche im Hintergrund */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLightEditorial
            ? `linear-gradient(132deg, ${accent}24 0%, ${accent}0a 38%, transparent 64%)`
            : `radial-gradient(ellipse at 54% 30%, ${accent}42 0%, transparent 66%)`,
        }}
      />

      {/* Besondere Surface-Layer HINTER dem Spielerbild (z-[5]) */}
      {isStar && !holo && <StarChromeLayer accent={accent} />}
      {holo && <PrismHoloLayer />}

      {/* Star-Chrome-Außenkante als scharfes SVG über den Ecken */}
      {isStar && !holo && (
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20">
          <defs>
            <linearGradient id={`cb-${cardUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="30%" stopColor="#94a3b8" stopOpacity="0.55" />
              <stop offset="55%" stopColor={accent} stopOpacity="0.85" />
              <stop offset="82%" stopColor="#f8fafc" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#64748b" stopOpacity="0.6" />
            </linearGradient>
          </defs>
          <polygon
            points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
            fill="none"
            stroke={`url(#cb-${cardUid})`}
            strokeWidth="2.4"
          />
        </svg>
      )}

      {/* Holo-Prism-Außenkante als SVG */}
      {holo && (
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20">
          <defs>
            <linearGradient id={`hb-${cardUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="33%" stopColor="#38bdf8" />
              <stop offset="66%" stopColor="#e879f9" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          <polygon
            points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
            fill="none"
            stroke={`url(#hb-${cardUid})`}
            strokeWidth="3"
          />
        </svg>
      )}

      {/* Feine schräge Akzentlinie links (bei Standard-Spielern) */}
      {isLightEditorial && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 bottom-0 z-20"
          style={{ width: '1.6cqw', backgroundColor: accent }}
        />
      )}

      {/* SPIELERBILD: Hero-Größe (130cqw), kein Flex-Shrink & klar im Vordergrund (z-[15]) */}
      <div className="absolute inset-x-0 top-0 bottom-[13%] z-[15] overflow-hidden flex items-end justify-center pointer-events-none">
        {card.imageUrl ? (
          <img
            src={card.imageUrl}
            alt={card.name}
            loading="lazy"
            className="shrink-0 max-w-none object-contain object-bottom"
            style={{
              width: '136cqw',
              height: '130cqw',
              transform: 'translateY(6cqw)',
              filter: holo
                ? 'drop-shadow(0 10px 18px rgba(0,0,0,0.62))'
                : 'drop-shadow(0 8px 16px rgba(0,0,0,0.36))',
            }}
          />
        ) : (
          <div className="my-auto font-black opacity-25" style={{ fontSize: '14cqw' }}>
            {(lastName || '?').slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>

      {/* SCHWEBENDE TOP-ELEMENTE: Kompaktes Ø-Hexagon links + großes freistehendes Vereinswappen rechts */}
      <div
        className="absolute inset-x-0 top-0 z-20 flex items-start justify-between pointer-events-none"
        style={{ padding: '3.6cqw 3.4cqw 0 4.6cqw' }}
      >
        <div className="flex flex-col items-center" style={{ gap: '1.5cqw' }}>
          <AvgPointsHex
            value={card.avgPoints}
            accent={accent}
            starChrome={isStar}
            holo={holo}
          />
          {holo ? (
            <span
              className="font-black uppercase tracking-widest leading-none rounded-sm shadow"
              style={{
                fontSize: '2.7cqw',
                padding: '0.9cqw 2cqw',
                background: 'linear-gradient(90deg, #fde047, #38bdf8, #e879f9)',
                color: '#07080d',
              }}
            >
              PRISM HOLO
            </span>
          ) : isStar ? (
            <span
              className="font-black uppercase tracking-widest leading-none rounded-sm shadow"
              style={{
                fontSize: '2.6cqw',
                padding: '0.9cqw 2cqw',
                background: 'linear-gradient(90deg, #f8fafc, #94a3b8)',
                color: '#07080d',
              }}
            >
              CHROME
            </span>
          ) : null}
        </div>

        {/* Großes Vereinswappen komplett OHNE Box/Rahmen */}
        {card.teamLogoUrl && (
          <img
            src={card.teamLogoUrl}
            alt={card.teamName}
            className="object-contain shrink-0"
            style={{
              width: '26cqw',
              height: '26cqw',
              marginTop: '-0.4cqw',
              filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.48))',
            }}
          />
        )}
      </div>

      {/* KREATIVES ASYMMETRISCHES KEY-VISUAL-NAMENSBAND UNTEN (identisch in jeder Größe!) */}
      <div className="relative z-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0"
          style={{
            top: '-9cqw',
            height: '9.5cqw',
            background: isLightEditorial
              ? 'linear-gradient(to top, rgba(246,243,236,0.98), transparent)'
              : 'linear-gradient(to top, rgba(7,9,16,0.97), transparent)',
          }}
        />

        {/* Abgeschrägte Akzent-Schnittkante */}
        <div
          aria-hidden="true"
          style={{
            height: '1.1cqw',
            width: '74%',
            background: holo
              ? 'linear-gradient(90deg, #fde047, #38bdf8, #e879f9, transparent)'
              : isStar
                ? `linear-gradient(90deg, #ffffff, ${accent}, transparent)`
                : `linear-gradient(90deg, ${accent}, ${accent}44, transparent)`,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
          }}
        />

        <div
          style={{
            padding: '2.8cqw 5.5cqw 4.2cqw 6cqw',
            backgroundColor: isLightEditorial ? 'rgba(248,245,239,0.96)' : 'rgba(7,9,16,0.95)',
          }}
        >
          {/* Eyebrow: Position + Vorname + Code */}
          <div className="flex items-center justify-between leading-none" style={{ gap: '2cqw' }}>
            <div className="flex items-center min-w-0" style={{ gap: '1.8cqw' }}>
              <span
                className="font-black uppercase tracking-wider shrink-0"
                style={{ fontSize: '3.6cqw', color: posColor }}
              >
                {card.posLabel}
              </span>
              {firstName && (
                <span
                  className="font-bold uppercase tracking-[0.14em] truncate"
                  style={{
                    fontSize: '3.5cqw',
                    color: isLightEditorial ? '#666d7e' : 'rgba(255,255,255,0.6)',
                  }}
                >
                  {firstName}
                </span>
              )}
            </div>
            <span
              className="font-black tabular-nums shrink-0"
              style={{
                fontSize: '3.3cqw',
                color: isLightEditorial ? 'rgba(7,8,13,0.42)' : 'rgba(255,255,255,0.45)',
              }}
            >
              {card.code}
            </span>
          </div>

          {/* Markanter, leicht kursiver Editorial-/Chrome-Nachname */}
          <div
            className="font-black uppercase italic tracking-[-0.035em] truncate leading-[1.02]"
            style={{
              fontSize: '8.4cqw',
              marginTop: '0.8cqw',
              ...(isStar && !holo
                ? {
                    background: 'linear-gradient(180deg, #ffffff 0%, #cbd5e1 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }
                : holo
                  ? {
                      background: 'linear-gradient(90deg, #ffffff 0%, #fef08a 48%, #bae6fd 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }
                  : { color: '#07080d' }),
            }}
          >
            {lastName}
          </div>

          {/* Verein & Marktwert */}
          <div
            className="flex items-center justify-between tabular-nums"
            style={{ gap: '2cqw', marginTop: '1cqw', fontSize: '3.7cqw' }}
          >
            <span
              className="font-bold uppercase tracking-[0.1em] truncate"
              style={{ color: isLightEditorial ? '#525866' : 'rgba(255,255,255,0.62)' }}
            >
              {card.teamName}
            </span>
            <span className="font-black shrink-0" style={{ color: holo ? '#fde047' : accent }}>
              {formatMarketMio(card.marketValue)}
            </span>
          </div>
        </div>
      </div>

      {/* Duplikat-Zähler */}
      {count > 1 && (
        <span
          className="absolute bottom-[2.5%] right-[4%] z-30 rounded-sm font-black tabular-nums leading-none shadow"
          style={{
            fontSize: '4.4cqw',
            padding: '1.1cqw 2.2cqw',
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
          className="absolute top-[3.5%] left-1/2 -translate-x-1/2 z-30 rounded-sm font-black uppercase tracking-widest shadow-lg whitespace-nowrap"
          style={{
            fontSize: '3.5cqw',
            padding: '1.1cqw 2.8cqw',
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
        clipPath: CARD_CHAMFER_UNIFORM,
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
// WebKit/Safari-sicheres 3D-Tilt & 180°-Flip-Inspektions-Modal
// (Getrennte Tilt- & Flip-Ebenen + translateZ(1px) + kein filter auf Flip-Kind!)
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
    setTilt({ rx: 0, ry: 0 });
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
    if (e.pointerType === 'touch') return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 16, ry: x * 18 });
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
              {isHolo ? ' · PRISM HOLO' : ''}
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

        {/* 100 % WebKit/Safari-sichere 3D-Bühne: Äußerer Tilt-Layer + innerer Flip-Layer */}
        <div
          ref={stageRef}
          onPointerMove={handleMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
          onClick={() => setFlipped((f) => !f)}
          className="w-[265px] sm:w-[295px] py-2 cursor-pointer"
          style={{ perspective: '1200px' }}
        >
          <div
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 140ms ease-out',
              transformStyle: 'preserve-3d',
            }}
          >
            <div
              className="relative w-full aspect-[5/7]"
              style={{
                transform: `rotateY(${flipped ? 180 : 0}deg)`,
                transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                transformStyle: 'preserve-3d',
                willChange: 'transform',
              }}
            >
              {/* Vorderseite (translateZ(1px) verhindert Z-Buffer-Flackern) */}
              <div
                className="absolute inset-0"
                style={{
                  transform: 'rotateY(0deg) translateZ(1px)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <TradingCard card={card} holo={isHolo} count={entry?.count || 1} in3dFlip />
              </div>

              {/* Rückseite */}
              <div
                className="absolute inset-0"
                style={{
                  transform: 'rotateY(180deg) translateZ(1px)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <TradingCardBack card={card} holo={isHolo} in3dFlip />
              </div>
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
            Tippe auf die Karte zum Umdrehen
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
