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

// Hilfsfunktion für exakte Pointy-Top-Hexagon-Geometrie im 260×364-Kartenkoordinatensystem
const hexPts = (cx, cy, hw = 20.4, r = 23.6, hs = 11.8) =>
  `${cx},${(cy - r).toFixed(2)} ${(cx + hw).toFixed(2)},${(cy - hs).toFixed(2)} ${(cx + hw).toFixed(2)},${(cy + hs).toFixed(2)} ${cx},${(cy + r).toFixed(2)} ${(cx - hw).toFixed(2)},${(cy + hs).toFixed(2)} ${(cx - hw).toFixed(2)},${(cy - hs).toFixed(2)}`;

const hexTopHighlight = (cx, cy, hw = 20.4, r = 23.6, hs = 11.8) =>
  `${(cx - hw).toFixed(2)},${(cy + hs).toFixed(2)} ${(cx - hw).toFixed(2)},${(cy - hs).toFixed(2)} ${cx},${(cy - r).toFixed(2)} ${(cx + hw).toFixed(2)},${(cy - hs).toFixed(2)}`;

const hexBottomShadow = (cx, cy, hw = 20.4, r = 23.6, hs = 11.8) =>
  `${(cx + hw).toFixed(2)},${(cy - hs).toFixed(2)} ${(cx + hw).toFixed(2)},${(cy + hs).toFixed(2)} ${cx},${(cy + r).toFixed(2)} ${(cx - hw).toFixed(2)},${(cy + hs).toFixed(2)}`;

// Ausgewählte Metallic-Hero-Waben (exakt auf dem 44×76-Wabenraster), die wie
// gefräste Chrom-Facetten das Studio-Licht & die Vereinsfarbe einfangen
const CHROME_HERO_HEXES = [
  { cx: 66, cy: 25.33, kind: 'bright' },
  { cx: 110, cy: 25.33, kind: 'silver' },
  { cx: 198, cy: 25.33, kind: 'accent' },
  { cx: 44, cy: 63.33, kind: 'silver' },
  { cx: 88, cy: 63.33, kind: 'bright' },
  { cx: 176, cy: 63.33, kind: 'silver' },
  { cx: 220, cy: 63.33, kind: 'bright' },
  { cx: 22, cy: 101.33, kind: 'accent' },
  { cx: 66, cy: 101.33, kind: 'bright' },
  { cx: 198, cy: 101.33, kind: 'bright' },
  { cx: 242, cy: 101.33, kind: 'silver' },
  { cx: 44, cy: 139.33, kind: 'silver' },
  { cx: 220, cy: 139.33, kind: 'accent' },
  { cx: 22, cy: 177.33, kind: 'bright' },
  { cx: 66, cy: 177.33, kind: 'accent' },
  { cx: 198, cy: 177.33, kind: 'silver' },
  { cx: 242, cy: 177.33, kind: 'bright' },
  { cx: 44, cy: 215.33, kind: 'bright' },
  { cx: 220, cy: 215.33, kind: 'silver' },
  { cx: 66, cy: 253.33, kind: 'silver' },
  { cx: 198, cy: 253.33, kind: 'accent' },
];

// 3D-Metallic-Hexagon-Chrom-Hintergrund (skaliert 100 % identisch in Klein & Groß!)
const StarChromeLayer = ({ accent, subtle = false }) => {
  const uid = useId().replace(/[:]/g, '');
  const tileCenters = [
    { cx: 22, cy: 25.33 },
    { cx: 0, cy: 63.33 },
    { cx: 44, cy: 63.33 },
    { cx: 0, cy: -12.67 },
    { cx: 44, cy: -12.67 },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
      style={{ opacity: subtle ? 0.55 : 1 }}
    >
      <svg viewBox="0 0 260 364" className="absolute inset-0 w-full h-full">
        <defs>
          {/* Metallischer Liquid-Silver-Grundton jeder einzelnen gefrästen Chrom-Wabe */}
          <linearGradient id={`chx-cell-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.88" />
            <stop offset="28%" stopColor="#4f5f7a" stopOpacity="0.9" />
            <stop offset="62%" stopColor="#263146" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#101726" stopOpacity="0.98" />
          </linearGradient>

          {/* Hochglanz-Spiegelchrom für lichtfangende Hero-Waben */}
          <linearGradient id={`chx-bright-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="34%" stopColor="#e2e8f0" stopOpacity="0.78" />
            <stop offset="68%" stopColor="#64748b" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#253044" stopOpacity="0.82" />
          </linearGradient>

          {/* Gebürstetes Silber-Titan für mittlere Facetten-Waben */}
          <linearGradient id={`chx-silver-${uid}`} x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#f1f5f9" stopOpacity="0.68" />
            <stop offset="46%" stopColor="#94a3b8" stopOpacity="0.56" />
            <stop offset="100%" stopColor="#1e293b" stopOpacity="0.78" />
          </linearGradient>

          {/* Eloxierter Vereinsfarben-Chrom-Akzent auf einzelnen Waben */}
          <linearGradient id={`chx-accent-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.56" />
            <stop offset="48%" stopColor="#cbd5e1" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#172033" stopOpacity="0.78" />
          </linearGradient>

          {/* Gebürstete Metall-Haarlinien */}
          <pattern id={`chx-brush-${uid}`} width="10" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
            <line x1="0" y1="0" x2="10" y2="0" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="0.6" />
            <line x1="0" y1="1.8" x2="10" y2="1.8" stroke="#020617" strokeOpacity="0.18" strokeWidth="0.5" />
          </pattern>

          {/* Nahtloses 3D-gefastes Metallic-Waben-Muster (44×76) */}
          <pattern id={`chx-grid-${uid}`} width="44" height="76" patternUnits="userSpaceOnUse">
            <rect width="44" height="76" fill="#090d16" />
            {tileCenters.map((c, i) => (
              <g key={i}>
                <polygon
                  points={hexPts(c.cx, c.cy, 20.3, 23.4, 11.7)}
                  fill={`url(#chx-cell-${uid})`}
                />
                {/* Obere linke Lichtfase (scharfe 3D-Chrom-Kante) */}
                <polyline
                  points={hexTopHighlight(c.cx, c.cy, 20.1, 23.2, 11.6)}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.66"
                  strokeWidth="1.2"
                  strokeLinejoin="miter"
                />
                {/* Untere rechte Schattenfase */}
                <polyline
                  points={hexBottomShadow(c.cx, c.cy, 20.1, 23.2, 11.6)}
                  fill="none"
                  stroke="#02040a"
                  strokeOpacity="0.92"
                  strokeWidth="1.35"
                  strokeLinejoin="miter"
                />
                {/* Feine eingravierte Innenwabe */}
                <polygon
                  points={hexPts(c.cx, c.cy, 15.6, 18.0, 9.0)}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeOpacity="0.22"
                  strokeWidth="0.7"
                />
              </g>
            ))}
          </pattern>

          {/* Großflächiger Liquid-Chrome-Spiegelglanz diagonal über die Waben */}
          <linearGradient id={`chx-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.44" />
            <stop offset="18%" stopColor="#94a3b8" stopOpacity="0.08" />
            <stop offset="38%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="52%" stopColor="#0f172a" stopOpacity="0.24" />
            <stop offset="74%" stopColor="#e2e8f0" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#070a12" stopOpacity="0.46" />
          </linearGradient>

          {/* Studio-Chrom-Spotlight direkt hinter dem Spieler */}
          <radialGradient id={`chx-spot-${uid}`} cx="50%" cy="38%" r="54%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="36%" stopColor={accent} stopOpacity="0.22" />
            <stop offset="72%" stopColor="#1e293b" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#060911" stopOpacity="0.48" />
          </radialGradient>
        </defs>

        {/* 1. Vollflächige 3D-Metallic-Wabenpanzerung */}
        <rect width="260" height="364" fill={`url(#chx-grid-${uid})`} />

        {/* 2. Einzelne spiegelnde Chrom- & Akzent-Waben für echte Tiefe */}
        {CHROME_HERO_HEXES.map((h, idx) => (
          <g key={idx}>
            <polygon
              points={hexPts(h.cx, h.cy, 20.1, 23.2, 11.6)}
              fill={
                h.kind === 'bright'
                  ? `url(#chx-bright-${uid})`
                  : h.kind === 'accent'
                    ? `url(#chx-accent-${uid})`
                    : `url(#chx-silver-${uid})`
              }
            />
            <polyline
              points={hexTopHighlight(h.cx, h.cy, 19.9, 23.0, 11.5)}
              fill="none"
              stroke={h.kind === 'accent' ? accent : '#ffffff'}
              strokeOpacity={h.kind === 'bright' ? '0.82' : '0.62'}
              strokeWidth="1.2"
            />
            {h.kind === 'bright' && (
              <polygon
                points={hexPts(h.cx, h.cy, 15.2, 17.6, 8.8)}
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.3"
                strokeWidth="0.7"
              />
            )}
          </g>
        ))}

        {/* 3. Gebürstete Metall-Textur + diagonaler Chrom-Lichtspiegel */}
        <rect width="260" height="364" fill={`url(#chx-brush-${uid})`} />
        <rect width="260" height="364" fill={`url(#chx-sheen-${uid})`} />
        <rect width="260" height="364" fill={`url(#chx-spot-${uid})`} />

        {/* 4. Scharfe Chrom-Lichtstrahlen als subtiler Framing-Akzent hinter den Schultern */}
        <line x1="0" y1="78" x2="128" y2="0" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1" />
        <line x1="138" y1="0" x2="260" y2="74" stroke={accent} strokeOpacity="0.34" strokeWidth="1.1" />
        <line x1="0" y1="224" x2="260" y2="96" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="1.4" />
      </svg>

      {/* Hochglänzender Liquid-Chrome-Spiegel-Sweep über die gefasten Waben */}
      {!subtle && (
        <div
          className="kb-foil-sweep absolute inset-y-0 -left-1/3 w-1/2"
          style={{
            background:
              'linear-gradient(108deg, transparent 14%, rgba(203,213,225,0.22) 38%, rgba(255,255,255,0.62) 50%, rgba(148,163,184,0.28) 62%, transparent 86%)',
            mixBlendMode: 'screen',
          }}
        />
      )}
    </div>
  );
};

// Individuelles Vereins-DNA-Artwork für jede der 18 Bundesliga-Wappen-Karten
const ClubIdentityBackdrop = ({ theme }) => {
  const uid = useId().replace(/[:]/g, '');
  const { primary, secondary, tertiary = '#f8fafc', pattern } = theme;

  return (
    <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full">
      <defs>
        {/* Bayern: echte bayrische Rauten */}
        <pattern id={`pat-bayern-${uid}`} width="38" height="38" patternUnits="userSpaceOnUse" patternTransform="rotate(26)">
          <polygon points="19,0 38,19 19,38 0,19" fill={secondary} opacity="0.42" />
          <polygon points="19,5 33,19 19,33 5,19" fill={tertiary} opacity="0.16" />
        </pattern>
        {/* Dortmund: Signal-Iduna Waben-Mesh */}
        <pattern id={`pat-bvb-${uid}`} width="24" height="20.8" patternUnits="userSpaceOnUse">
          <polygon points="12,1 23,6.5 23,14.5 12,20 1,14.5 1,6.5" fill="none" stroke={primary} strokeWidth="1.2" opacity="0.34" />
        </pattern>
        {/* Bremen / Gladbach: feines Rauten-Gitter */}
        <pattern id={`pat-raute-${uid}`} width="32" height="44" patternUnits="userSpaceOnUse">
          <polygon points="16,2 30,22 16,42 2,22" fill="none" stroke={tertiary} strokeWidth="1" opacity="0.18" />
        </pattern>
        <linearGradient id={`club-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primary} stopOpacity="0.42" />
          <stop offset="50%" stopColor={secondary} stopOpacity="0.12" />
          <stop offset="100%" stopColor="#05060a" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      <rect width="260" height="364" fill={`url(#club-sheen-${uid})`} />

      {pattern === 'bayern' && (
        <g>
          {/* Bayrisches Rauten-Band diagonal + roter Stern-Rahmen */}
          <polygon points="0,42 260,0 260,198 0,255" fill={`url(#pat-bayern-${uid})`} />
          <polygon points="0,38 260,-4 260,4 0,46" fill={tertiary} opacity="0.45" />
          <polygon points="0,253 260,196 260,204 0,261" fill={primary} opacity="0.7" />
          <circle cx="130" cy="148" r="98" fill="none" stroke={tertiary} strokeOpacity="0.22" strokeWidth="1.4" />
          <circle cx="130" cy="148" r="110" fill="none" stroke={primary} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="10 6" />
        </g>
      )}

      {pattern === 'dortmund' && (
        <g>
          <rect width="260" height="364" fill={`url(#pat-bvb-${uid})`} />
          {/* Markante gelb-schwarze Borussen-Schrägstreifen */}
          <polygon points="-20,0 64,0 -40,364 -120,364" fill={primary} opacity="0.34" />
          <polygon points="118,0 162,0 58,364 14,364" fill={primary} opacity="0.24" />
          <polygon points="212,0 260,0 166,364 118,364" fill="#09090b" opacity="0.55" />
          <line x1="66" y1="0" x2="-38" y2="364" stroke={primary} strokeOpacity="0.75" strokeWidth="2.2" />
          <line x1="164" y1="0" x2="60" y2="364" stroke={primary} strokeOpacity="0.55" strokeWidth="1.6" />
        </g>
      )}

      {pattern === 'stuttgart' && (
        <g>
          {/* Ikonischer weißer Hintergrund-Satin + markanter roter VfB-Brustring */}
          <rect x="0" y="0" width="260" height="290" fill={secondary} opacity="0.14" />
          <rect x="0" y="102" width="260" height="86" fill={primary} opacity="0.62" />
          <rect x="0" y="95" width="260" height="4" fill={secondary} opacity="0.72" />
          <rect x="0" y="191" width="260" height="4" fill={secondary} opacity="0.72" />
          <rect x="0" y="88" width="260" height="1.5" fill={tertiary} opacity="0.55" />
          <rect x="0" y="200" width="260" height="1.5" fill={tertiary} opacity="0.55" />
        </g>
      )}

      {pattern === 'hamburg' && (
        <g>
          {/* Ikonische HSV-Raute (Blau · Weiß · Schwarz ineinander geschachtelt) */}
          <rect width="260" height="364" fill={primary} opacity="0.26" />
          <polygon points="130,18 252,148 130,278 8,148" fill={secondary} opacity="0.24" />
          <polygon points="130,38 232,148 130,258 28,148" fill={tertiary} opacity="0.58" />
          <polygon points="130,52 218,148 130,244 42,148" fill="none" stroke={secondary} strokeOpacity="0.6" strokeWidth="2.5" />
          <polygon points="130,28 242,148 130,268 18,148" fill="none" stroke={primary} strokeOpacity="0.8" strokeWidth="2" />
        </g>
      )}

      {pattern === 'bremen' && (
        <g>
          {/* Werder Weser-Rauten-Architektur */}
          <rect width="260" height="364" fill={`url(#pat-raute-${uid})`} />
          <polygon points="130,12 246,148 130,284 14,148" fill={primary} opacity="0.42" />
          <polygon points="130,28 230,148 130,268 30,148" fill="none" stroke={secondary} strokeOpacity="0.65" strokeWidth="2.5" />
          <polygon points="130,44 214,148 130,252 46,148" fill="none" stroke={tertiary} strokeOpacity="0.35" strokeWidth="1.2" />
        </g>
      )}

      {pattern === 'schalke' && (
        <g>
          {/* Königsblaues Stadion-Strahlenmeer + weiße Zechen-Winkel */}
          <polygon points="130,148 0,0 78,0" fill={primary} opacity="0.52" />
          <polygon points="130,148 182,0 260,0" fill={primary} opacity="0.52" />
          <polygon points="130,148 260,96 260,192" fill={tertiary} opacity="0.26" />
          <polygon points="130,148 0,96 0,192" fill={tertiary} opacity="0.26" />
          <polyline points="16,240 130,170 244,240" fill="none" stroke={secondary} strokeOpacity="0.42" strokeWidth="4" />
          <polyline points="16,262 130,192 244,262" fill="none" stroke={tertiary} strokeOpacity="0.32" strokeWidth="2" />
          <circle cx="130" cy="148" r="96" fill="none" stroke={secondary} strokeOpacity="0.32" strokeWidth="1.6" />
        </g>
      )}

      {pattern === 'elversberg' && (
        <g>
          {/* Moderne Saarland Schwarz-Weiß-Schärpe + Flutlicht-Linien */}
          <polygon points="0,248 260,34 260,136 0,342" fill={primary} opacity="0.24" />
          <polygon points="0,236 260,22 260,30 0,244" fill={primary} opacity="0.62" />
          <polygon points="0,346 260,140 260,146 0,352" fill={secondary} opacity="0.58" />
          <polyline points="20,96 130,38 240,96" fill="none" stroke={primary} strokeOpacity="0.34" strokeWidth="2.5" />
          <polyline points="36,112 130,62 224,112" fill="none" stroke={secondary} strokeOpacity="0.42" strokeWidth="1.4" />
        </g>
      )}

      {pattern === 'frankfurt' && (
        <g>
          {/* Adler-Schwingen & Rot-Schwarz-Weiß Vertikal-Split */}
          <rect x="0" y="0" width="88" height="364" fill={primary} opacity="0.34" />
          <rect x="88" y="0" width="84" height="364" fill="#09090b" opacity="0.45" />
          <rect x="172" y="0" width="88" height="364" fill={primary} opacity="0.34" />
          <line x1="88" y1="0" x2="88" y2="364" stroke={secondary} strokeOpacity="0.5" strokeWidth="2" />
          <line x1="172" y1="0" x2="172" y2="364" stroke={secondary} strokeOpacity="0.5" strokeWidth="2" />
          <polygon points="0,108 130,168 260,108 260,132 130,192 0,132" fill={secondary} opacity="0.16" />
        </g>
      )}

      {pattern === 'leverkusen' && (
        <g>
          {/* Werkself-Karbon mit glühendem rotem Doppel-Kreuz */}
          <polygon points="-10,20 270,264 270,310 -10,66" fill={primary} opacity="0.44" />
          <polygon points="270,20 -10,264 -10,310 270,66" fill={primary} opacity="0.28" />
          <line x1="0" y1="28" x2="260" y2="256" stroke={tertiary} strokeOpacity="0.42" strokeWidth="1.5" />
          <line x1="260" y1="28" x2="0" y2="256" stroke={tertiary} strokeOpacity="0.34" strokeWidth="1.5" />
        </g>
      )}

      {pattern === 'leipzig' && (
        <g>
          {/* Dynamische Speed-Blades in Rot, Navy & Gold */}
          <polygon points="0,0 170,0 74,364 0,364" fill={secondary} opacity="0.62" />
          <polygon points="150,0 260,0 170,364 60,364" fill={primary} opacity="0.42" />
          <polygon points="142,0 154,0 64,364 52,364" fill="#ffffff" opacity="0.58" />
          <polygon points="178,0 185,0 95,364 88,364" fill={tertiary} opacity="0.62" />
        </g>
      )}

      {pattern === 'freiburg' && (
        <g>
          {/* Schwarzwald Rot-Weiß-Schwarz + dynamischer Greifen-Schnitt */}
          <polygon points="0,0 260,0 0,248" fill={primary} opacity="0.46" />
          <polygon points="260,96 260,364 0,364" fill="#09090b" opacity="0.55" />
          <polygon points="0,240 260,26 260,44 0,258" fill={secondary} opacity="0.62" />
          <polygon points="0,264 260,50 260,58 0,272" fill={primary} opacity="0.72" />
        </g>
      )}

      {pattern === 'gladbach' && (
        <g>
          {/* Fohlen-Raute + Grün-Weiß-Schwarz Vertikalstreifen */}
          <rect width="260" height="364" fill={`url(#pat-raute-${uid})`} />
          <rect x="26" y="0" width="38" height="364" fill={primary} opacity="0.34" />
          <rect x="196" y="0" width="38" height="364" fill={primary} opacity="0.34" />
          <line x1="66" y1="0" x2="66" y2="364" stroke={secondary} strokeOpacity="0.48" strokeWidth="2" />
          <line x1="194" y1="0" x2="194" y2="364" stroke={secondary} strokeOpacity="0.48" strokeWidth="2" />
          <polygon points="130,30 222,148 130,266 38,148" fill="none" stroke={secondary} strokeOpacity="0.55" strokeWidth="2.2" />
        </g>
      )}

      {pattern === 'mainz' && (
        <g>
          {/* Fastnachts-Diagonalschärpen in Rot, Weiß & Gold */}
          <polygon points="-20,160 280,10 280,82 -20,232" fill={primary} opacity="0.52" />
          <polygon points="-20,238 280,88 280,118 -20,268" fill={secondary} opacity="0.28" />
          <polygon points="-20,152 280,2 280,8 -20,158" fill={tertiary} opacity="0.55" />
          <polygon points="-20,272 280,122 280,128 -20,278" fill={tertiary} opacity="0.45" />
        </g>
      )}

      {pattern === 'hoffenheim' && (
        <g>
          {/* Kraichgau-Wellen & Königsblau-Eisblau Geometrie */}
          <circle cx="130" cy="148" r="142" fill={primary} opacity="0.26" />
          <circle cx="130" cy="148" r="112" fill="none" stroke={secondary} strokeOpacity="0.46" strokeWidth="2.2" />
          <circle cx="130" cy="148" r="88" fill="none" stroke={tertiary} strokeOpacity="0.26" strokeWidth="1.2" />
          <polygon points="0,256 130,192 260,256 260,282 130,218 0,282" fill={secondary} opacity="0.26" />
        </g>
      )}

      {pattern === 'augsburg' && (
        <g>
          {/* Fuggerstadt Rot-Weiß-Grün Trikolore */}
          <rect x="0" y="0" width="86" height="364" fill={primary} opacity="0.44" />
          <rect x="86" y="0" width="88" height="364" fill={tertiary} opacity="0.14" />
          <rect x="174" y="0" width="86" height="364" fill={secondary} opacity="0.4" />
          <line x1="86" y1="0" x2="86" y2="364" stroke={tertiary} strokeOpacity="0.55" strokeWidth="1.8" />
          <line x1="174" y1="0" x2="174" y2="364" stroke={tertiary} strokeOpacity="0.55" strokeWidth="1.8" />
          <polygon points="130,36 218,148 130,260 42,148" fill="none" stroke="#facc15" strokeOpacity="0.42" strokeWidth="1.5" />
        </g>
      )}

      {pattern === 'union' && (
        <g>
          {/* Eisern Union: Stahlträger-Bänder in Eisenrot & Gold */}
          <rect x="0" y="64" width="260" height="168" fill={primary} opacity="0.42" />
          <rect x="0" y="56" width="260" height="5" fill={secondary} opacity="0.72" />
          <rect x="0" y="235" width="260" height="5" fill={secondary} opacity="0.72" />
          <line x1="0" y1="108" x2="260" y2="108" stroke={tertiary} strokeOpacity="0.22" strokeWidth="1.5" />
          <line x1="0" y1="188" x2="260" y2="188" stroke={tertiary} strokeOpacity="0.22" strokeWidth="1.5" />
          <polygon points="0,64 62,64 0,148" fill="#09090b" opacity="0.4" />
          <polygon points="260,64 198,64 260,148" fill="#09090b" opacity="0.4" />
        </g>
      )}

      {pattern === 'koeln' && (
        <g>
          {/* Effzeh Rot-Weiß Vertikalstreifen + stilisierte Dom-Spitzen */}
          <rect x="18" y="0" width="36" height="364" fill={primary} opacity="0.42" />
          <rect x="74" y="0" width="36" height="364" fill={secondary} opacity="0.16" />
          <rect x="150" y="0" width="36" height="364" fill={secondary} opacity="0.16" />
          <rect x="206" y="0" width="36" height="364" fill={primary} opacity="0.42" />
          {/* Stilisiertes Dom-Doppelspitzen-Motiv */}
          <polyline points="42,262 84,56 126,262" fill="none" stroke={secondary} strokeOpacity="0.28" strokeWidth="2" />
          <polyline points="134,262 176,56 218,262" fill="none" stroke={secondary} strokeOpacity="0.28" strokeWidth="2" />
        </g>
      )}

      {pattern === 'paderborn' && (
        <g>
          {/* SCP Blau-Schwarz Chevrons + elektrisches Cyan */}
          <polyline points="8,144 130,52 252,144" fill="none" stroke={primary} strokeOpacity="0.62" strokeWidth="24" />
          <polyline points="8,196 130,104 252,196" fill="none" stroke={secondary} strokeOpacity="0.42" strokeWidth="10" />
          <polyline points="8,242 130,150 252,242" fill="none" stroke={primary} strokeOpacity="0.44" strokeWidth="14" />
        </g>
      )}

      {(pattern === 'wolfsburg' || pattern === 'pauli' || pattern === 'rays') && (
        <g>
          <polygon points="130,148 0,0 82,0" fill={primary} opacity="0.38" />
          <polygon points="130,148 178,0 260,0" fill={secondary} opacity="0.28" />
          <polygon points="130,148 260,110 260,204" fill={primary} opacity="0.32" />
          <polygon points="130,148 0,110 0,204" fill={secondary} opacity="0.24" />
          <polygon points="0,248 260,64 260,96 0,280" fill={primary} opacity="0.28" />
        </g>
      )}

      {/* Scharfer architektonischer Oktagon-Doppelrahmen in Vereinsfarben */}
      <polygon
        points="16,4 244,4 256,16 256,348 244,360 16,360 4,348 4,16"
        fill="none"
        stroke={primary}
        strokeOpacity="0.72"
        strokeWidth="2.2"
      />
      <polygon
        points="24,13 236,13 247,24 247,340 236,351 24,351 13,340 13,24"
        fill="none"
        stroke={secondary === '#141418' ? tertiary : secondary}
        strokeOpacity="0.32"
        strokeWidth="1"
      />
    </svg>
  );
};

// ============================================================================
// 100 % EINHEITLICHE Karten-Rückseite (identisch für JEDE Karte – kein Spoiler!)
// ============================================================================
export function TradingCardBack({
  in3dFlip = false,
  className = '',
}) {
  const accent = '#ff5c3e';

  return (
    <div
      className={`theme-dark-locked relative aspect-[5/7] w-full select-none overflow-hidden flex flex-col items-center justify-center ${className}`}
      style={{
        containerType: 'inline-size',
        clipPath: CARD_CHAMFER_UNIFORM,
        background: 'radial-gradient(circle at 50% 45%, #171c2b 0%, #0b0d16 54%, #05060b 100%)',
        filter: in3dFlip ? undefined : 'drop-shadow(0 14px 28px rgba(0,0,0,0.45))',
      }}
    >
      <CardHexOverlay dark opacity={0.095} />

      {/* Einheitlicher geometrischer Architektur-Rahmen (keine Seltenheits-Farbe!) */}
      <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full">
        <polygon points="0,0 160,0 72,182 0,118" fill="#ffffff" opacity="0.035" />
        <polygon points="260,364 100,364 188,182 260,246" fill="#ff5c3e" opacity="0.055" />
        <polygon
          points="24,12 236,12 248,24 248,340 236,352 24,352 12,340 12,24"
          fill="none"
          stroke={accent}
          strokeOpacity="0.46"
          strokeWidth="1.3"
        />
        <polygon
          points="38,26 222,26 234,38 234,326 222,338 38,338 26,326 26,38"
          fill="none"
          stroke="rgba(255,255,255,0.13)"
          strokeWidth="0.9"
        />
        <line x1="130" y1="26" x2="130" y2="96" stroke={accent} strokeOpacity="0.34" strokeWidth="1.1" />
        <line x1="130" y1="268" x2="130" y2="338" stroke={accent} strokeOpacity="0.34" strokeWidth="1.1" />
        <polygon points="130,36 135,44 130,52 125,44" fill={accent} opacity="0.7" />
        <polygon points="130,312 135,320 130,328 125,320" fill={accent} opacity="0.7" />
        <polygon
          points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
      </svg>

      {/* Zentrales Hexagon-Medaillon mit Liga-Logo */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center" style={{ padding: '0 8cqw' }}>
        <div
          className="relative flex items-center justify-center"
          style={{ width: '48cqw', height: '53cqw' }}
        >
          <div
            className="absolute inset-2 rounded-full opacity-35 pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(255,92,62,0.55) 0%, transparent 72%)',
            }}
          />
          <svg viewBox="0 0 130 144" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <polygon
              points="65,3 125,37 125,107 65,141 5,107 5,37"
              fill="rgba(7,8,13,0.82)"
              stroke={accent}
              strokeOpacity="0.82"
              strokeWidth="2.2"
            />
            <polygon
              points="65,12 117,42 117,102 65,132 13,102 13,42"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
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

  // ── 2. VEREINSWAPPEN-KARTE: Eigenes vollflächiges Club-Artwork + RIESIGES Wappen! ─
  if (card.type === 'crest') {
    const clubTheme = getClubTheme(card.name);
    const primary = clubTheme.primary;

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
          backgroundColor: clubTheme.bg || '#0a0c12',
          filter: in3dFlip ? undefined : 'drop-shadow(0 10px 20px rgba(0,0,0,0.34))',
        }}
      >
        {/* 100 % INDIVIDUELLER FULL-BLEED CLUB-HINTERGRUND (komplett eigenes Artwork pro Verein!) */}
        {clubTheme.bgImage ? (
          <img
            src={clubTheme.bgImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover z-[1]"
          />
        ) : (
          <ClubIdentityBackdrop theme={clubTheme} />
        )}

        {/* Dezenter Glanz-Sweep über das Club-Artwork */}
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 z-[6]"
          style={{
            background:
              'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.38) 48%, rgba(255,255,255,0.12) 62%, transparent 85%)',
            mixBlendMode: 'screen',
          }}
        />

        {/* Feiner metallischer Oktagon-Kantenrahmen */}
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-[18]">
          <polygon
            points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
            fill="none"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="2.2"
          />
        </svg>

        {/* RIESIGES freischwebendes Vereinswappen klar im Vordergrund */}
        <div className="absolute inset-x-0 top-[4%] bottom-[17%] z-[15] flex items-center justify-center pointer-events-none">
          {card.logoUrl && (
            <img
              src={card.logoUrl}
              alt={card.name}
              loading="lazy"
              className="relative z-10 shrink-0 max-w-none object-contain"
              style={{
                width: '96cqw',
                height: '96cqw',
                filter: 'drop-shadow(0 12px 24px rgba(0,0,0,0.68)) drop-shadow(0 2px 6px rgba(0,0,0,0.45))',
              }}
            />
          )}
        </div>

        {/* Minimaler Saison-Tag oben mit sanftem Kontrast-Schleier (auch auf hellen Artworks lesbar!) */}
        <div
          className="absolute top-0 inset-x-0 z-20 flex items-center justify-between"
          style={{
            padding: '4.5cqw 6cqw 7cqw',
            background: 'linear-gradient(to bottom, rgba(5,6,10,0.58) 0%, rgba(5,6,10,0.22) 55%, transparent 100%)',
          }}
        >
          <span
            className="font-black uppercase tracking-[0.22em] text-white/90"
            style={{ fontSize: '3.2cqw', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}
          >
            CLUB CREST
          </span>
          <span
            className="font-black tabular-nums text-white/90"
            style={{ fontSize: '3.4cqw', textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}
          >
            {card.code}
          </span>
        </div>

        {/* Kreativer Club-Schriftzug unten in Vereinsfarben */}
        <div
          className="relative z-20"
          style={{
            padding: '13cqw 6.5cqw 5.5cqw',
            background: 'linear-gradient(to top, rgba(5,6,10,0.92) 48%, rgba(5,6,10,0.42) 78%, transparent 100%)',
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

  // ── 3a. SEASON-1 HALL-OF-FAME EHRENKARTEN (Full-Bleed Editorial Poster + 3D-Trophäe!) ─
  if (card.type === 'trophy' && card.isHonor) {
    const sec = card.secondaryAccent || '#f0c24b';
    const posterStamp =
      card.artKey === 's1-champion'
        ? '01'
        : card.artKey === 's1-pokal'
          ? 'CUP'
          : card.artKey === 's1-record'
            ? '15K'
            : 'PRO';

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
          background: 'linear-gradient(160deg, #121520 0%, #090b12 58%, #05060a 100%)',
          filter: in3dFlip ? undefined : 'drop-shadow(0 12px 24px rgba(0,0,0,0.48))',
        }}
      >
        {/* FULL-BLEED SIEGER-FOTO OHNE RAHMEN/KASTEN (fließt rahmenlos bis an die Kanten!) */}
        <div className="absolute inset-x-0 top-0 bottom-[18%] z-[2] overflow-hidden pointer-events-none">
          {card.winnerImageUrl ? (
            <img
              src={card.winnerImageUrl}
              alt={card.winnerName || card.name}
              loading="lazy"
              className="w-full h-full object-cover object-top"
              style={{
                transform: 'scale(1.05)',
                transformOrigin: '50% 18%',
                filter: 'contrast(1.08) saturate(1.06)',
              }}
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `linear-gradient(145deg, ${accent}30 0%, #0b0e17 65%, #05060a 100%)`,
              }}
            />
          )}

          {/* Editorial Duotone-Lichtkante & Tiefen-Vignette (verbindet Foto organisch mit der Karte!) */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(150deg, ${accent}38 0%, transparent 42%, rgba(5,6,10,0.35) 72%, rgba(5,6,10,0.98) 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[28%]"
            style={{
              background: 'linear-gradient(to bottom, rgba(5,6,10,0.72) 0%, transparent 100%)',
            }}
          />
        </div>

        {/* Subtiles Ligasystem-Hexagon-Muster über den dunklen Zonen */}
        <CardHexOverlay dark opacity={0.07} />

        {/* Übergroße Editorial-Magazin-Typo als grafischer Hintergrund-Akzent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-3cqw] top-[8cqw] z-[5] font-black italic uppercase leading-none select-none"
          style={{
            fontSize: '34cqw',
            letterSpacing: '-0.06em',
            color: 'transparent',
            WebkitTextStroke: `0.55cqw ${accent}44`,
          }}
        >
          {posterStamp}
        </div>

        {/* Scharfe metallische 45°-Kartenkante + schräge Editorial-Schnittlinie */}
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-[18]">
          <defs>
            <linearGradient id={`hf-bdr-${cardUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
              <stop offset="46%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="100%" stopColor={sec} stopOpacity="0.9" />
            </linearGradient>
          </defs>
          <polygon
            points="14,1.5 246,1.5 258.5,14 258.5,350 246,362.5 14,362.5 1.5,350 1.5,14"
            fill="none"
            stroke={`url(#hf-bdr-${cardUid})`}
            strokeWidth="2.4"
          />
        </svg>

        {/* Feiner schimmernder Folien-Sweep */}
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 z-[8]"
          style={{
            background:
              'linear-gradient(108deg, transparent 16%, rgba(255,255,255,0.24) 48%, rgba(255,244,196,0.24) 55%, transparent 82%)',
            mixBlendMode: 'screen',
          }}
        />

        {/* Minimaler Editorial-Header oben (kein Kasten, keine Krone!) */}
        <div
          className="absolute inset-x-0 top-0 z-20 flex items-start justify-between pointer-events-none"
          style={{ padding: '4.5cqw 5.5cqw 0' }}
        >
          <div className="flex items-center" style={{ gap: '2cqw' }}>
            <span
              className="shrink-0"
              style={{
                width: '1.1cqw',
                height: '6.5cqw',
                background: `linear-gradient(180deg, ${accent}, ${sec})`,
              }}
            />
            <div className="leading-none">
              <div
                className="font-black uppercase tracking-[0.22em] text-white/95"
                style={{ fontSize: '3.1cqw', textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
              >
                HALL OF FAME
              </div>
              <div
                className="font-extrabold uppercase tracking-[0.18em]"
                style={{ fontSize: '2.7cqw', marginTop: '0.9cqw', color: accent, textShadow: '0 1px 5px rgba(0,0,0,0.9)' }}
              >
                SEASON 1
              </div>
            </div>
          </div>

          <span
            className="font-black tabular-nums text-white/80"
            style={{ fontSize: '3.3cqw', textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
          >
            {card.code}
          </span>
        </div>

        {/* SCHWEBENDE 3D-TROPHÄE (bzw. Ligasystem-Trading-Monument) klar über der Namens-Naht rechts! */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-[24] flex items-end justify-end"
          style={{ right: '3.2cqw', bottom: '23.5cqw' }}
        >
          {card.trophyCutout ? (
            <img
              src={card.trophyCutout}
              alt=""
              loading="lazy"
              className="object-contain"
              style={{
                width: '32cqw',
                height: '32cqw',
                filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.88)) drop-shadow(0 0 12px rgba(255,255,255,0.12))',
              }}
            />
          ) : (
            /* Edles Ligasystem-Logo + Trading-Pfeil-Badge für Transfermarkt-Legende */
            <div className="relative flex items-center justify-center" style={{ width: '24cqw', height: '24cqw' }}>
              <img
                src={ligaLogo}
                alt=""
                className="w-full h-full object-contain"
                style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.9))' }}
              />
              <span
                className="absolute -bottom-[1.5cqw] -right-[1cqw] font-black uppercase tracking-wider leading-none"
                style={{
                  fontSize: '3.2cqw',
                  padding: '1cqw 2cqw',
                  backgroundColor: accent,
                  color: '#05150f',
                  clipPath: 'polygon(10% 0, 100% 0, 90% 100%, 0 100%)',
                }}
              >
                PRO 95
              </span>
            </div>
          )}
        </div>

        {/* EDITORIAL-NAMENSBAND UNTEN (nahtlos über das Full-Bleed-Foto gezogen!) */}
        <div className="relative z-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0"
            style={{
              top: '-18cqw',
              height: '18.5cqw',
              background: 'linear-gradient(to top, rgba(6,8,14,0.98) 12%, rgba(6,8,14,0.62) 55%, transparent 100%)',
            }}
          />

          {/* Scharfe asymmetrische Akzent-Schnittkante */}
          <div
            aria-hidden="true"
            style={{
              height: '1.1cqw',
              width: '62%',
              background: `linear-gradient(90deg, ${accent}, ${sec}, transparent)`,
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
            }}
          />

          <div
            style={{
              padding: '2.8cqw 5.5cqw 4.5cqw 5.8cqw',
              backgroundColor: 'rgba(6,8,14,0.96)',
            }}
          >
            <div
              className="font-black uppercase tracking-[0.2em] truncate"
              style={{ fontSize: '3.1cqw', color: accent, maxWidth: '72%' }}
            >
              {card.kicker}
            </div>

            <div
              className="font-black uppercase italic tracking-[-0.035em] text-white truncate leading-[1.0]"
              style={{ fontSize: '8.2cqw', marginTop: '0.8cqw' }}
            >
              {card.name}
            </div>

            <div
              className="flex items-center justify-between tabular-nums border-t border-white/10"
              style={{ gap: '2cqw', marginTop: '2.2cqw', paddingTop: '2cqw', fontSize: '3.5cqw' }}
            >
              <span className="font-bold uppercase tracking-[0.08em] truncate text-white/65">
                {card.subtitle}
              </span>
              {card.honorStat && (
                <span className="font-black shrink-0" style={{ color: accent }}>
                  {card.honorStat}
                </span>
              )}
            </div>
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

  // ── 3b. DIE 4 HAUPT-TROPHÄEN (Ligasystem-Pyramiden-Pokale & Arena-Pokal) ─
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

        {/* Feiner gold/farbiger Mythic-Rahmen als SVG-Kante */}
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
          <TrophyArtwork artKey={card.artKey} card={card} className="w-[95%] h-[95%]" />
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
      ? 'linear-gradient(135deg, #0b101a 0%, #263147 26%, #4c5d7a 42%, #131a29 58%, #34425c 78%, #0a0e17 100%)'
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
      {/* Standard & Standard-Holo bekommen das dezente Wabenmuster; Star Chrome hat eigene 3D-Metallic-Waben! */}
      {!isStar && <CardHexOverlay dark={!isLightEditorial} opacity={isLightEditorial ? 0.065 : 0.085} />}

      {/* Vereinsfarben-Akzentfläche im Hintergrund */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLightEditorial
            ? `linear-gradient(132deg, ${accent}24 0%, ${accent}0a 38%, transparent 64%)`
            : isStar
              ? `radial-gradient(ellipse at 52% 28%, ${accent}34 0%, transparent 62%)`
              : `radial-gradient(ellipse at 54% 30%, ${accent}42 0%, transparent 66%)`,
        }}
      />

      {/* Besondere Surface-Layer HINTER dem Spielerbild (Star Chrome Holo kombiniert Metallic-Hex + Prism!) */}
      {isStar && <StarChromeLayer accent={accent} subtle={holo} />}
      {holo && <PrismHoloLayer />}

      {/* Star-Chrome-Doppelfasen-Rahmen aus poliertem Liquid Chrome */}
      {isStar && !holo && (
        <svg viewBox="0 0 260 364" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20">
          <defs>
            <linearGradient id={`cb-${cardUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
              <stop offset="24%" stopColor="#94a3b8" stopOpacity="0.72" />
              <stop offset="48%" stopColor="#f8fafc" stopOpacity="0.96" />
              <stop offset="68%" stopColor={accent} stopOpacity="0.9" />
              <stop offset="86%" stopColor="#e2e8f0" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#475569" stopOpacity="0.78" />
            </linearGradient>
          </defs>
          {/* Äußere polierte Chrom-Kante */}
          <polygon
            points="14,1.6 246,1.6 258.4,14 258.4,350 246,362.4 14,362.4 1.6,350 1.6,14"
            fill="none"
            stroke={`url(#cb-${cardUid})`}
            strokeWidth="3.2"
          />
          {/* Feine innere CNC-Gravur-Linie */}
          <polygon
            points="19,7 241,7 253,19 253,345 241,357 19,357 7,345 7,19"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="0.85"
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

      {/* SPIELERBILD: Großes Oberkörper-Portrait (Kopf, Schultern & Trikot komplett sichtbar über Namensband) */}
      <div className="absolute inset-x-0 top-[2%] bottom-[17%] z-[15] overflow-hidden pointer-events-none">
        {card.imageUrl ? (
          <img
            src={card.imageUrl}
            alt={card.name}
            loading="lazy"
            className="w-full h-full object-cover object-top"
            style={{
              transform: 'scale(1.04)',
              transformOrigin: '50% 0%',
              filter: holo
                ? 'drop-shadow(0 10px 18px rgba(0,0,0,0.62))'
                : 'drop-shadow(0 8px 16px rgba(0,0,0,0.36))',
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-black opacity-25" style={{ fontSize: '14cqw' }}>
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
              className="font-black uppercase tracking-[0.16em] leading-none rounded-sm shadow-md"
              style={{
                fontSize: '2.5cqw',
                padding: '0.9cqw 2.1cqw',
                background: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 48%, #64748b 54%, #e2e8f0 100%)',
                color: '#070a12',
                border: '0.4cqw solid rgba(255,255,255,0.7)',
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
            height: isStar && !holo ? '1.25cqw' : '1.1cqw',
            width: isStar && !holo ? '82%' : '74%',
            background: holo
              ? 'linear-gradient(90deg, #fde047, #38bdf8, #e879f9, transparent)'
              : isStar
                ? `linear-gradient(90deg, #ffffff 0%, #e2e8f0 32%, ${accent} 68%, transparent 100%)`
                : `linear-gradient(90deg, ${accent}, ${accent}44, transparent)`,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
          }}
        />

        <div
          style={{
            padding: '2.8cqw 5.5cqw 4.2cqw 6cqw',
            background: isLightEditorial
              ? 'rgba(248,245,239,0.96)'
              : isStar && !holo
                ? 'linear-gradient(165deg, rgba(20,27,43,0.97) 0%, rgba(8,11,20,0.98) 100%)'
                : 'rgba(7,9,16,0.95)',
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
                    background: 'linear-gradient(180deg, #ffffff 0%, #e2e8f0 42%, #94a3b8 56%, #f8fafc 100%)',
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

              {/* Rückseite (100 % einheitlich, kein Spoiler) */}
              <div
                className="absolute inset-0"
                style={{
                  transform: 'rotateY(180deg) translateZ(1px)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <TradingCardBack in3dFlip />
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
