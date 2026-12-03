import React from 'react';
import { motion as Motion } from 'framer-motion';

// ============================================================================
// Architektonische Kickbase Oktagon/Hexagon SVG-Komponenten (v4)
//
// 100% in unserer Design-Sprache: scharfe 45-Grad-Fasen, präzise Haarlinien,
// dunkle Graphit-Flächen, keine verspielten Sticker/Konfetti, kein
// backdrop-filter-Flimmern auf animierten Ebenen.
// ============================================================================

const HEX_POINTS = '50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5';

// 1. Präzise Oktagon-Karte mit scharfen 45°-Ecken (CSS clip-path + SVG-Rahmen
//    über ein nicht-transformiertes Inneres – absolut flimmerfrei!)
export const ChamferCard = ({
  children,
  cut = 11,
  border = 'rgba(255,255,255,0.12)',
  bg = 'rgba(15, 16, 22, 0.9)',
  className = '',
  accentBar = null,
  onClick,
}) => {
  const poly = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  return (
    <div
      onClick={onClick}
      className="relative"
      style={{
        padding: '1px',
        background: border,
        clipPath: poly,
      }}
    >
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: bg,
          clipPath: poly,
        }}
      >
        {accentBar && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px]"
            style={{ background: accentBar }}
          />
        )}
        {children}
      </div>
    </div>
  );
};

// 2. Scharfe Oktagon-Pill / Badge (exakt in der App-Formensprache)
export const ChamferPill = ({
  children,
  border = 'rgba(255,255,255,0.16)',
  bg = 'rgba(255,255,255,0.06)',
  color = '#ffffff',
  className = '',
}) => {
  const poly = 'polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)';
  return (
    <span
      className="inline-block align-middle"
      style={{ padding: '1px', background: border, clipPath: poly }}
    >
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] ${className}`}
        style={{ background: bg, color, clipPath: poly }}
      >
        {children}
      </span>
    </span>
  );
};

// 3. Sports-Broadcast Masked Text Reveal (sauberes Hochgleiten aus einer Maske)
export const MaskedLine = ({ children, delay = 0, className = '', style }) => (
  <div className="overflow-hidden">
    <Motion.div
      initial={{ y: '105%', opacity: 0 }}
      animate={{ y: '0%', opacity: 1 }}
      transition={{ duration: 0.52, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      style={style}
    >
      {children}
    </Motion.div>
  </div>
);

// 4. Präzisions-Hexagon-Rahmen, der sich per SVG pathLength selbst zeichnet
export const HexAperture = ({ color = '#4ba6ff', colorAlt = 'rgba(255,255,255,0.22)', size = 210 }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none relative flex items-center justify-center"
    style={{ width: size, height: size }}
  >
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible">
      <Motion.polygon
        points={HEX_POINTS}
        fill="none"
        stroke={color}
        strokeWidth="0.9"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 0.72 }}
        transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
      />
      <Motion.polygon
        points="50,11 86,30.5 86,69.5 50,89 14,69.5 14,30.5"
        fill="none"
        stroke={colorAlt}
        strokeWidth="0.65"
        strokeDasharray="4 3"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 0.55, scale: 1 }}
        transition={{ duration: 0.7, delay: 0.25 }}
        style={{ transformOrigin: '50px 50px' }}
      />
    </svg>

    {/* Langsame, dezente Rotation eines zweiten Haarlinien-Hexagons */}
    <Motion.svg
      viewBox="0 0 100 100"
      className="absolute w-[112%] h-[112%] will-change-transform"
      animate={{ rotate: 360 }}
      transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
    >
      <polygon
        points={HEX_POINTS}
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="0.55"
        strokeDasharray="2 6"
      />
    </Motion.svg>
  </div>
);

// 5. Subtile diagonale Broadcast-Lichtlinie (ersetzt schrille Marquees)
export const BroadcastRule = ({ color = '#ff5c3e', delay = 0.12, className = '' }) => (
  <Motion.div
    aria-hidden="true"
    initial={{ scaleX: 0, opacity: 0 }}
    animate={{ scaleX: 1, opacity: 1 }}
    transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    className={`h-[1.5px] w-full origin-left ${className}`}
    style={{
      background: `linear-gradient(90deg, ${color}, rgba(255,255,255,0.22) 60%, transparent)`,
    }}
  />
);

// 6. Professionelle xP-Abweichungs-Telemetrie (F1 / Broadcast-Stil)
export const XpTelemetryGauge = ({ delta = 0, accent = '#34d399', matchdays = [] }) => {
  const clamped = Math.max(-1500, Math.min(1500, delta));
  const pct = Math.round(((clamped + 1500) / 3000) * 100);
  const xpDays = matchdays.filter((m) => m.xpDelta != null);
  const maxAbs = Math.max(180, ...xpDays.map((m) => Math.abs(m.xpDelta)));

  return (
    <div className="space-y-4">
      {/* Haupt-Abweichungsbalken ab Nulllinie */}
      <div>
        <div className="relative h-2 bg-white/[0.08] overflow-hidden">
          <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-white/50 z-10" />
          <Motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.75, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-0"
            style={{
              left: delta >= 0 ? '50%' : `${pct}%`,
              width: `${Math.abs(pct - 50)}%`,
              transformOrigin: delta >= 0 ? 'left' : 'right',
              background: accent,
            }}
          />
        </div>
        <div className="flex justify-between text-[9px] font-black uppercase tracking-[0.18em] text-[#626978] mt-1.5">
          <span>Unter xP</span>
          <span className="text-white/60">0 · Erwartung</span>
          <span>Über xP</span>
        </div>
      </div>

      {/* Kompakte Spieltags-Abweichungs-Telemetrie (+/- pro ST) */}
      {xpDays.length > 0 && (
        <div className="pt-2 border-t border-white/[0.07]">
          <div className="text-[9px] font-black uppercase tracking-[0.18em] text-[#626978] mb-2 text-left">
            Abweichung pro Spieltag (ST 1–{xpDays[xpDays.length - 1].day})
          </div>
          <div className="relative h-[58px] flex items-center gap-1">
            <div className="absolute inset-x-0 top-1/2 h-[1px] bg-white/15 pointer-events-none" />
            {xpDays.map((m, idx) => {
              const ratio = Math.min(1, Math.abs(m.xpDelta) / maxAbs);
              const hPct = Math.max(8, Math.round(ratio * 46));
              const pos = m.xpDelta >= 0;
              return (
                <div key={m.day} className="flex-1 h-full relative flex flex-col items-center">
                  <Motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: 0.35 + idx * 0.03, duration: 0.4 }}
                    style={{
                      position: 'absolute',
                      height: `${hPct}%`,
                      width: '100%',
                      top: pos ? `${50 - hPct}%` : '50%',
                      transformOrigin: pos ? 'bottom' : 'top',
                      background: pos ? '#34d399' : '#818cf8',
                      opacity: 0.85,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// 7. Präzisions-6-Achsen Hexagon-Radar (Sports Analytics Look)
export const ManagerDnaRadar = ({ pillars = [], accent = '#ff5c3e' }) => {
  const cx = 130;
  const cy = 114;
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
    <svg viewBox="0 0 260 228" className="w-full max-w-[260px] mx-auto overflow-visible">
      {[0.33, 0.66, 1].map((r) => (
        <polygon
          key={r}
          points={ringPoints(r)}
          fill={r === 1 ? 'rgba(255,255,255,0.025)' : 'none'}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.9"
        />
      ))}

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
            strokeWidth="0.9"
          />
        );
      })}

      <Motion.polygon
        points={valuePoly}
        fill={`${accent}30`}
        stroke={accent}
        strokeWidth="2.2"
        strokeLinejoin="miter"
        initial={{ scale: 0.12, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.24, duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />

      {pillars.map((p, i) => {
        const pt = valueCoords[i];
        const lbl = pointAt(i, 1.24);
        const isFirst = p.leagueRank === 1;
        return (
          <g key={p.key}>
            <Motion.polygon
              points={`${pt.x},${pt.y - 4} ${pt.x + 3.5},${pt.y - 2} ${pt.x + 3.5},${pt.y + 2} ${pt.x},${pt.y + 4} ${pt.x - 3.5},${pt.y + 2} ${pt.x - 3.5},${pt.y - 2}`}
              fill={isFirst ? '#f4c542' : '#ffffff'}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.45 + i * 0.05, duration: 0.3 }}
              style={{ transformOrigin: `${pt.x}px ${pt.y}px` }}
            />
            <text
              x={lbl.x}
              y={lbl.y - 4}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#ffffff"
              fontSize="10.5"
              fontWeight="900"
              letterSpacing="1"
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
