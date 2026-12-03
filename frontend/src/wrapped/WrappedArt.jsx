import React from 'react';
import { motion as Motion } from 'framer-motion';

// ============================================================================
// Fußball- & Broadcast-Architektur SVG-Komponenten (v5)
//
// Jede Szene ist ein eigenständiges, gestochen scharfes Vektor-Bühnenbild:
// - StadiumTunnelSvg (3D-Perspektiv-Oktagon-Spielertunnel + Flutlichtkegel)
// - FootballPitchBackdrop (echte Spielfeld-Linien + Rasenstreifen)
// - PokalFloodlightsSvg (Flutlicht-Pokalabend-Kegel)
// - VarMonitorFrame (Bundesliga-VAR-Monitor-Rahmen)
// - ScoutingViewfinderSvg (Präzisions-Scouting-Sucher)
// - ChamferCard / ChamferPill / MaskedLine / BroadcastRule / XpTelemetryGauge / ManagerDnaRadar
// ============================================================================

export const ChamferCard = ({
  children,
  cut = 11,
  border = 'rgba(255,255,255,0.12)',
  bg = 'rgba(13, 14, 20, 0.92)',
  className = '',
  accentBar = null,
  onClick,
}) => {
  const poly = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;
  return (
    <div
      onClick={onClick}
      className="relative"
      style={{ padding: '1px', background: border, clipPath: poly }}
    >
      <div className={`relative overflow-hidden ${className}`} style={{ background: bg, clipPath: poly }}>
        {accentBar && (
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px]" style={{ background: accentBar }} />
        )}
        {children}
      </div>
    </div>
  );
};

export const ChamferPill = ({
  children,
  border = 'rgba(255,255,255,0.16)',
  bg = 'rgba(255,255,255,0.06)',
  color = '#ffffff',
  className = '',
}) => {
  const poly = 'polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)';
  return (
    <span className="inline-block align-middle" style={{ padding: '1px', background: border, clipPath: poly }}>
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] ${className}`}
        style={{ background: bg, color, clipPath: poly }}
      >
        {children}
      </span>
    </span>
  );
};

export const MaskedLine = ({ children, delay = 0, className = '', style }) => (
  <div className="overflow-hidden">
    <Motion.div
      initial={{ y: '108%', opacity: 0 }}
      animate={{ y: '0%', opacity: 1 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      style={style}
    >
      {children}
    </Motion.div>
  </div>
);

export const BroadcastRule = ({ color = '#ff5c3e', delay = 0.12, className = '' }) => (
  <Motion.div
    aria-hidden="true"
    initial={{ scaleX: 0, opacity: 0 }}
    animate={{ scaleX: 1, opacity: 1 }}
    transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    className={`h-[1.5px] w-full origin-left ${className}`}
    style={{ background: `linear-gradient(90deg, ${color}, rgba(255,255,255,0.18) 65%, transparent)` }}
  />
);

// 1. 3D-Perspektiv-Oktagon-Spielertunnel + Flutlichtstrahlen (Intro & Walkout)
export const StadiumTunnelSvg = ({ accent = '#4ba6ff', intensity = 1 }) => {
  const arches = [
    { inset: 8, opacity: 0.16, delay: 0.04 },
    { inset: 28, opacity: 0.24, delay: 0.12 },
    { inset: 52, opacity: 0.32, delay: 0.2 },
    { inset: 78, opacity: 0.42, delay: 0.28 },
    { inset: 106, opacity: 0.58, delay: 0.36 },
  ];

  const octPath = (x, y, w, h, c) =>
    `M ${x + c} ${y} L ${x + w - c} ${y} L ${x + w} ${y + c} L ${x + w} ${y + h - c} L ${x + w - c} ${y + h} L ${x + c} ${y + h} L ${x} ${y + h - c} L ${x} ${y + c} Z`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 640"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      <defs>
        <linearGradient id="tunnel-beam-l" x1="0%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.32 * intensity} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="tunnel-beam-r" x1="100%" y1="0%" x2="30%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.2 * intensity} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="tunnel-horizon" cx="50%" cy="42%" r="40%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.34 * intensity} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Horizont-Licht im Tunnelausgang */}
      <rect width="360" height="640" fill="url(#tunnel-horizon)" />

      {/* Flutlicht-Kegel von links & rechts oben */}
      <Motion.polygon
        points="0,0 130,0 260,520 60,520"
        fill="url(#tunnel-beam-l)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9 }}
      />
      <Motion.polygon
        points="360,0 230,0 100,520 300,520"
        fill="url(#tunnel-beam-r)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.15 }}
      />

      {/* Perspektivische Oktagon-Tunnelbögen */}
      {arches.map((a, idx) => {
        const w = 360 - a.inset * 2;
        const h = 480 - a.inset * 2.4;
        const y = 44 + a.inset * 0.92;
        const cut = Math.max(12, 34 - idx * 4.5);
        return (
          <Motion.path
            key={a.inset}
            d={octPath(a.inset, y, w, h, cut)}
            fill="none"
            stroke={idx === arches.length - 1 ? accent : '#ffffff'}
            strokeWidth={idx === arches.length - 1 ? 1.5 : 0.9}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: a.opacity, scale: 1 }}
            transition={{ duration: 0.7, delay: a.delay, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '180px 265px' }}
          />
        );
      })}

      {/* Perspektivische Boden-Führungslinien Richtung Rasen */}
      <line x1="180" y1="365" x2="20" y2="640" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1="180" y1="365" x2="340" y2="640" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1="180" y1="365" x2="180" y2="640" stroke={accent} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="6 6" />
    </svg>
  );
};

// 2. Echte Fußballfeld-Linien + Rasenstreifen (Top-5-Aufstellungsbogen)
export const FootballPitchBackdrop = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 360 640"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 w-full h-full pointer-events-none"
  >
    {/* Dezente gemähte Rasenstreifen */}
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
      <rect
        key={i}
        x="0"
        y={i * 80}
        width="360"
        height="40"
        fill="#ffffff"
        opacity="0.025"
      />
    ))}

    {/* Spielfeld-Außenrahmen */}
    <rect x="18" y="18" width="324" height="604" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />

    {/* Mittellinie & Mittelkreis */}
    <line x1="18" y1="320" x2="342" y2="320" stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />
    <circle cx="180" cy="320" r="56" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />
    <circle cx="180" cy="320" r="3" fill="rgba(255,255,255,0.22)" />

    {/* Strafraum oben */}
    <rect x="86" y="18" width="188" height="86" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />
    <rect x="132" y="18" width="96" height="32" fill="none" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
    <path d="M 138 104 A 46 46 0 0 0 222 104" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />

    {/* Strafraum unten */}
    <rect x="86" y="536" width="188" height="86" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1.2" />
    <rect x="132" y="590" width="96" height="32" fill="none" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
    <path d="M 138 536 A 46 46 0 0 1 222 536" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
  </svg>
);

// 3. Flutlicht-Pokalabend-Kegel (Pokal-Slide)
export const PokalFloodlightsSvg = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 360 640"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 w-full h-full pointer-events-none"
  >
    <defs>
      <linearGradient id="pokal-cone-l" x1="0%" y1="0%" x2="80%" y2="80%">
        <stop offset="0%" stopColor="#c084fc" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#c084fc" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="pokal-cone-r" x1="100%" y1="0%" x2="20%" y2="80%">
        <stop offset="0%" stopColor="#f4c542" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#f4c542" stopOpacity="0" />
      </linearGradient>
    </defs>
    <polygon points="-20,0 90,0 320,560 110,560" fill="url(#pokal-cone-l)" />
    <polygon points="380,0 270,0 40,560 250,560" fill="url(#pokal-cone-r)" />
    {/* Stilisierte Flutlicht-Lampen oben */}
    <g fill="#e9d5ff" opacity="0.6">
      <rect x="18" y="8" width="12" height="3" />
      <rect x="34" y="8" width="12" height="3" />
      <rect x="314" y="8" width="12" height="3" />
      <rect x="330" y="8" width="12" height="3" />
    </g>
  </svg>
);

// 4. Bundesliga VAR-Monitor-Rahmen (xP Zwischenseite)
export const VarMonitorFrame = ({ color = '#818cf8' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 320 200"
    className="w-full max-w-[310px] mx-auto overflow-visible"
  >
    {/* Sich selbst zeichnender Bildschirm-Rahmen */}
    <Motion.path
      d="M 16 4 L 304 4 L 316 16 L 316 184 L 304 196 L 16 196 L 4 184 L 4 16 Z"
      fill="rgba(129, 140, 248, 0.06)"
      stroke={color}
      strokeWidth="2"
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    />
    {/* Vier Ecken-Reticles */}
    <path d="M 22 22 L 42 22 M 22 22 L 22 42" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 298 22 L 278 22 M 298 22 L 298 42" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 22 178 L 42 178 M 22 178 L 22 158" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 298 178 L 278 178 M 298 178 L 298 158" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
  </svg>
);

// 5. xP-Telemetrie-Abweichungsbalken
export const XpTelemetryGauge = ({ delta = 0, accent = '#34d399', matchdays = [] }) => {
  const clamped = Math.max(-1500, Math.min(1500, delta));
  const pct = Math.round(((clamped + 1500) / 3000) * 100);
  const xpDays = matchdays.filter((m) => m.xpDelta != null);
  const maxAbs = Math.max(180, ...xpDays.map((m) => Math.abs(m.xpDelta)));

  return (
    <div className="space-y-4">
      <div>
        <div className="relative h-2.5 bg-white/[0.1] overflow-hidden">
          <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-white/60 z-10" />
          <Motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.75, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-0"
            style={{
              left: delta >= 0 ? '50%' : `${pct}%`,
              width: `${Math.abs(pct - 50)}%`,
              transformOrigin: delta >= 0 ? 'left' : 'right',
              background: accent,
            }}
          />
        </div>
        <div className="flex justify-between text-[9px] font-black uppercase tracking-[0.18em] text-[#7c859e] mt-1.5">
          <span>Unter xP</span>
          <span className="text-white/70">0 · xP-Linie</span>
          <span>Über xP</span>
        </div>
      </div>

      {xpDays.length > 0 && (
        <div className="pt-3 border-t border-white/[0.08]">
          <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.18em] text-[#7c859e] mb-2">
            <span>Abweichung je Spieltag</span>
            <span className="text-white/70">ST 1–{xpDays[xpDays.length - 1].day}</span>
          </div>
          <div className="relative h-[66px] flex items-center gap-1">
            <div className="absolute inset-x-0 top-1/2 h-[1px] bg-white/20 pointer-events-none" />
            {xpDays.map((m, idx) => {
              const ratio = Math.min(1, Math.abs(m.xpDelta) / maxAbs);
              const hPct = Math.max(8, Math.round(ratio * 46));
              const pos = m.xpDelta >= 0;
              return (
                <div key={m.day} className="flex-1 h-full relative">
                  <Motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: 0.32 + idx * 0.03, duration: 0.4 }}
                    style={{
                      position: 'absolute',
                      height: `${hPct}%`,
                      width: '100%',
                      top: pos ? `${50 - hPct}%` : '50%',
                      transformOrigin: pos ? 'bottom' : 'top',
                      background: pos ? '#34d399' : '#818cf8',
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

// 6. 6-Achsen Hexagon-Radar (Scouting-Dossier)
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
    <svg viewBox="0 0 260 228" className="w-full max-w-[262px] mx-auto overflow-visible">
      {[0.33, 0.66, 1].map((r) => (
        <polygon
          key={r}
          points={ringPoints(r)}
          fill={r === 1 ? 'rgba(255,255,255,0.025)' : 'none'}
          stroke="rgba(255,255,255,0.13)"
          strokeWidth="0.9"
        />
      ))}

      {pillars.map((p, i) => {
        const outer = pointAt(i, 1);
        return (
          <line key={p.key} x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(255,255,255,0.1)" strokeWidth="0.9" />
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
        transition={{ delay: 0.22, duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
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
              transition={{ delay: 0.44 + i * 0.05, duration: 0.3 }}
              style={{ transformOrigin: `${pt.x}px ${pt.y}px` }}
            />
            <text x={lbl.x} y={lbl.y - 4} textAnchor="middle" dominantBaseline="central" fill="#ffffff" fontSize="10.5" fontWeight="900" letterSpacing="1">
              {p.label}
            </text>
            <text x={lbl.x} y={lbl.y + 9} textAnchor="middle" dominantBaseline="central" fill={isFirst ? '#f4c542' : '#8b92a5'} fontSize="9.5" fontWeight="800">
              {p.value}{p.leagueRank ? ` · #${p.leagueRank}` : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
