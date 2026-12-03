import React from 'react';
import { motion as Motion } from 'framer-motion';

// ============================================================================
// Pure-SVG & GPU-Safe Artistic Graphics fuer Hinrunde Wrapped
//
// Bewusst OHNE CSS `filter: blur()`, OHNE `border` auf `clip-path`, und OHNE
// `backdrop-filter` auf animierten Containern – garantiert gestochen scharfe
// 60fps-Animationen ohne Flackern auf iOS Safari, Android PWA & Desktop.
// ============================================================================

const HEX_POINTS = '50,4 92,27 92,73 50,96 8,73 8,27';

// 1. Kinetisches Endlos-Marquee-Band (Spotify-Wrapped-Poster-Look)
export const KineticMarquee = ({ text, color = '#ffffff', opacity = 0.09, speed = 22, reverse = false, angle = -6, className = '' }) => {
  const repeated = `${text}  ✦  `.repeat(6);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden whitespace-nowrap ${className}`}
      style={{ transform: `rotate(${angle}deg)` }}
    >
      <Motion.div
        className="inline-flex will-change-transform"
        animate={{ x: reverse ? ['-50%', '0%'] : ['0%', '-50%'] }}
        transition={{ duration: speed, repeat: Infinity, ease: 'linear' }}
      >
        <span
          className="text-[36px] sm:text-[42px] font-black uppercase tracking-[0.12em] pr-4"
          style={{ color, opacity }}
        >
          {repeated}
        </span>
        <span
          className="text-[36px] sm:text-[42px] font-black uppercase tracking-[0.12em] pr-4"
          style={{ color, opacity }}
        >
          {repeated}
        </span>
      </Motion.div>
    </div>
  );
};

// 2. Animierter SVG-Hexagon-Burst (scharfe Vektor-Polygone statt clip-path+border!)
export const HexPrismBurst = ({ color = '#4ba6ff', colorAlt = '#ff5c3e', size = 280, spin = true }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none relative flex items-center justify-center"
    style={{ width: size, height: size }}
  >
    {/* Aeusserer gestrichelter Hexagon-Ring */}
    <Motion.svg
      viewBox="0 0 100 100"
      className="absolute inset-0 w-full h-full will-change-transform"
      animate={spin ? { rotate: 360 } : { scale: [0.96, 1.04, 0.96] }}
      transition={spin ? { duration: 28, repeat: Infinity, ease: 'linear' } : { duration: 5, repeat: Infinity, ease: 'easeInOut' }}
    >
      <polygon
        points={HEX_POINTS}
        fill="none"
        stroke={color}
        strokeWidth="0.9"
        strokeDasharray="6 4"
        opacity="0.55"
      />
    </Motion.svg>

    {/* Mittlerer gegenlaeufiger Hexagon-Ring */}
    <Motion.svg
      viewBox="0 0 100 100"
      className="absolute w-[82%] h-[82%] will-change-transform"
      animate={spin ? { rotate: -360 } : { scale: [1.03, 0.95, 1.03] }}
      transition={spin ? { duration: 22, repeat: Infinity, ease: 'linear' } : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <polygon
        points={HEX_POINTS}
        fill="none"
        stroke={colorAlt}
        strokeWidth="1.2"
        opacity="0.45"
      />
    </Motion.svg>

    {/* Innerer pulsierender Facetten-Kern */}
    <Motion.svg
      viewBox="0 0 100 100"
      className="absolute w-[64%] h-[64%] will-change-transform"
      animate={{ scale: [0.94, 1.06, 0.94], opacity: [0.22, 0.42, 0.22] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <polygon points={HEX_POINTS} fill={color} opacity="0.22" />
      <polygon points={HEX_POINTS} fill="none" stroke="#ffffff" strokeWidth="0.8" opacity="0.5" />
    </Motion.svg>
  </div>
);

// 3. Animierte Sunburst-Strahlen (SVG – fuer MVP- & FIFA-Karten-Reveal)
export const SunburstRays = ({ color = '#f4c542', size = 340 }) => {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <Motion.svg
      aria-hidden="true"
      viewBox="0 0 200 200"
      className="pointer-events-none will-change-transform"
      style={{ width: size, height: size }}
      animate={{ rotate: 360 }}
      transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
    >
      <defs>
        <radialGradient id="sunburst-fade" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.45" />
          <stop offset="70%" stopColor={color} stopOpacity="0.1" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {rays.map((deg) => (
        <polygon
          key={deg}
          points="100,100 94,4 106,4"
          fill="url(#sunburst-fade)"
          transform={`rotate(${deg} 100 100)`}
        />
      ))}
    </Motion.svg>
  );
};

// 4. Schwebende geometrische Konfetti-Facetten (Rauten & Mini-Hexagone)
const FLOAT_PARTICLES = [
  { id: 'p1', left: '10%', top: '14%', size: 12, delay: 0, dur: 4.4, shape: 'hex' },
  { id: 'p2', left: '84%', top: '18%', size: 10, delay: 0.6, dur: 5.0, shape: 'diamond' },
  { id: 'p3', left: '16%', top: '76%', size: 9, delay: 1.1, dur: 4.8, shape: 'diamond' },
  { id: 'p4', left: '86%', top: '72%', size: 14, delay: 0.3, dur: 5.4, shape: 'hex' },
  { id: 'p5', left: '72%', top: '34%', size: 7, delay: 1.4, dur: 4.1, shape: 'diamond' },
  { id: 'p6', left: '24%', top: '32%', size: 8, delay: 0.9, dur: 4.6, shape: 'hex' },
];

export const FloatingFacets = ({ color = '#4ba6ff', colorAlt = '#ff5c3e' }) => (
  <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
    {FLOAT_PARTICLES.map((p, idx) => (
      <Motion.svg
        key={p.id}
        viewBox="0 0 24 24"
        className="absolute will-change-transform"
        style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
        animate={{
          y: [-8, 8, -8],
          rotate: [0, idx % 2 === 0 ? 45 : -45, 0],
          opacity: [0.35, 0.85, 0.35],
        }}
        transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
      >
        {p.shape === 'hex' ? (
          <polygon
            points="12,2 21,7 21,17 12,22 3,17 3,7"
            fill={idx % 2 === 0 ? color : colorAlt}
          />
        ) : (
          <polygon
            points="12,2 22,12 12,22 2,12"
            fill="none"
            stroke={idx % 2 === 0 ? colorAlt : '#ffffff'}
            strokeWidth="2.4"
          />
        )}
      </Motion.svg>
    ))}
  </div>
);

// 5. Verspielte SVG-Balkenwaage fuer "Glück oder Können?" (kippt je nach xP-Delta!)
export const LuckBalanceScale = ({ delta = 0, accent = '#34d399' }) => {
  // Positives Delta -> rechte Seite ("Glück / Überperformer") hebt sich triumphal oder kippt dynamisch
  const clamped = Math.max(-1400, Math.min(1400, delta));
  const tiltDeg = (clamped / 1400) * 16; // -16deg bis +16deg

  return (
    <svg viewBox="0 0 260 110" className="w-full max-w-[250px] mx-auto overflow-visible">
      {/* Sockel & Saeule */}
      <polygon points="116,102 144,102 138,94 122,94" fill="rgba(255,255,255,0.22)" />
      <line x1="130" y1="36" x2="130" y2="94" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="130,28 137,35 130,42 123,35" fill={accent} />

      {/* Kippender Waagebalken */}
      <Motion.g
        initial={{ rotate: 0 }}
        animate={{ rotate: tiltDeg }}
        transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.35 }}
        style={{ transformOrigin: '130px 35px' }}
      >
        <line x1="36" y1="35" x2="224" y2="35" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />

        {/* Linke Schale: Pech / xP-Last */}
        <line x1="44" y1="35" x2="32" y2="66" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <line x1="44" y1="35" x2="56" y2="66" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <path
          d="M 26 66 Q 44 80 62 66 Z"
          fill={delta < -100 ? '#818cf8' : 'rgba(255,255,255,0.16)'}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.4"
        />
        <text x="44" y="92" textAnchor="middle" fill="#8b92a5" fontSize="9" fontWeight="800" letterSpacing="1">
          PECH
        </text>

        {/* Rechte Schale: Glück / Clutch */}
        <line x1="216" y1="35" x2="204" y2="66" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <line x1="216" y1="35" x2="228" y2="66" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <path
          d="M 198 66 Q 216 80 234 66 Z"
          fill={delta > 100 ? '#34d399' : 'rgba(255,255,255,0.16)'}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1.4"
        />
        <text x="216" y="92" textAnchor="middle" fill="#8b92a5" fontSize="9" fontWeight="800" letterSpacing="1">
          CLUTCH
        </text>
      </Motion.g>
    </svg>
  );
};

// 6. Künstlerischer 6-Achsen Hexagon-Radar-Chart fuer Manager-DNA
export const ManagerDnaRadar = ({ pillars = [], accent = '#ff5c3e' }) => {
  const cx = 130;
  const cy = 115;
  const maxR = 76;
  const count = pillars.length || 6;

  const pointAt = (idx, ratio) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const ringPoints = (ratio) =>
    Array.from({ length: count }, (_, i) => {
      const pt = pointAt(i, ratio);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }).join(' ');

  const valueCoords = pillars.map((p, i) => pointAt(i, Math.max(0.18, Math.min(1, (p.value || 0) / 100))));
  const valuePoly = valueCoords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 260 230" className="w-full max-w-[260px] mx-auto overflow-visible">
      {/* Hintergrund-Gitter (3 konzentrische Hexagone) */}
      {[0.35, 0.68, 1].map((r) => (
        <polygon
          key={r}
          points={ringPoints(r)}
          fill={r === 1 ? 'rgba(255,255,255,0.03)' : 'none'}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
        />
      ))}

      {/* Achsenlinien */}
      {pillars.map((p, i) => {
        const outer = pointAt(i, 1);
        return (
          <line
            key={p.key}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
          />
        );
      })}

      {/* Animiertes Manager-DNA-Polygon */}
      <Motion.polygon
        points={valuePoly}
        fill={`${accent}38`}
        stroke={accent}
        strokeWidth="2.5"
        strokeLinejoin="round"
        initial={{ scale: 0.1, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />

      {/* Knotenpunkte & Labels */}
      {pillars.map((p, i) => {
        const pt = valueCoords[i];
        const lbl = pointAt(i, 1.24);
        const isFirst = p.leagueRank === 1;
        return (
          <g key={p.key}>
            <Motion.circle
              cx={pt.x}
              cy={pt.y}
              r={isFirst ? 4.5 : 3.2}
              fill={isFirst ? '#f4c542' : '#ffffff'}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.45 + i * 0.06, type: 'spring', stiffness: 280, damping: 18 }}
            />
            <text
              x={lbl.x}
              y={lbl.y - 4}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize="10.5"
              fontWeight="900"
              letterSpacing="0.8"
            >
              {p.label}
            </text>
            <text
              x={lbl.x}
              y={lbl.y + 9}
              textAnchor="middle"
              dominantBaseline="central"
              fill={isFirst ? '#f4c542' : '#8b92a5'}
              fontSize="9.5"
              fontWeight="800"
            >
              {p.value}{p.leagueRank ? ` · #${p.leagueRank}` : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// 7. Scharfe Oktagon-Poster-Karte OHNE backdrop-filter-Flimmern bei Animationen
export const PosterCard = ({ children, border = 'rgba(255,255,255,0.14)', bg = 'rgba(16,17,24,0.88)', className = '', onClick }) => (
  <div
    onClick={onClick}
    className={`rounded-2xl ${className}`}
    style={{
      background: bg,
      border: `1.5px solid ${border}`,
      boxShadow: '0 14px 36px -16px rgba(0,0,0,0.85)',
    }}
  >
    {children}
  </div>
);
