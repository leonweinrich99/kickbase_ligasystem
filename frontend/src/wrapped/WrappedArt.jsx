import React from 'react';
import { motion as Motion } from 'framer-motion';

// ============================================================================
// Fußball- & Broadcast-Architektur SVG-Komponenten (v6)
//
// - SlideFullBleedBackdrop: Rendert randlos im äußeren Story-Viewport (0 Clipping!)
// - ChamferCard / ChamferPill / MaskedLine / BroadcastRule
// - XpTelemetryGauge (im echten App-Chamfer-/Hex-Chart-Design)
// - ManagerDnaRadar (6-Achsen-Hexagon-Radar)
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

// 1. Randloser 3D-Perspektiv-Oktagon-Spielertunnel + durchgehende Scheinwerfer ab Top-Kante
const FullBleedTunnelSvg = ({ accent = '#4ba6ff', intensity = 1 }) => {
  const arches = [
    { inset: 8, opacity: 0.15, delay: 0.04 },
    { inset: 32, opacity: 0.22, delay: 0.1 },
    { inset: 60, opacity: 0.3, delay: 0.18 },
    { inset: 90, opacity: 0.4, delay: 0.26 },
    { inset: 120, opacity: 0.56, delay: 0.34 },
  ];

  const octPath = (x, y, w, h, c) =>
    `M ${x + c} ${y} L ${x + w - c} ${y} L ${x + w} ${y + c} L ${x + w} ${y + h - c} L ${x + w - c} ${y + h} L ${x + c} ${y + h} L ${x} ${y + h - c} L ${x} ${y + c} Z`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 430 840"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      <defs>
        <linearGradient id="fb-beam-l" x1="15%" y1="0%" x2="72%" y2="88%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.34 * intensity} />
          <stop offset="65%" stopColor={accent} stopOpacity={0.07 * intensity} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fb-beam-r" x1="85%" y1="0%" x2="28%" y2="88%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.22 * intensity} />
          <stop offset="65%" stopColor="#ffffff" stopOpacity={0.05 * intensity} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="fb-horizon" cx="50%" cy="40%" r="42%">
          <stop offset="0%" stopColor={accent} stopOpacity={0.3 * intensity} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="430" height="840" fill="url(#fb-horizon)" />

      {/* Durchgehende Scheinwerfer ab ganz oben (y = -40) ohne harte Kante */}
      <Motion.polygon
        points="-30,-40 165,-40 345,740 55,740"
        fill="url(#fb-beam-l)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.85 }}
      />
      <Motion.polygon
        points="460,-40 265,-40 85,740 375,740"
        fill="url(#fb-beam-r)"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.85, delay: 0.12 }}
      />

      {/* Perspektivische Oktagon-Tunnelbögen */}
      {arches.map((a, idx) => {
        const w = 430 - a.inset * 2;
        const h = 580 - a.inset * 2.35;
        const y = 78 + a.inset * 0.92;
        const cut = Math.max(12, 36 - idx * 5);
        return (
          <Motion.path
            key={a.inset}
            d={octPath(a.inset, y, w, h, cut)}
            fill="none"
            stroke={idx === arches.length - 1 ? accent : '#ffffff'}
            strokeWidth={idx === arches.length - 1 ? 1.4 : 0.85}
            initial={{ opacity: 0, scale: 1.07 }}
            animate={{ opacity: a.opacity, scale: 1 }}
            transition={{ duration: 0.65, delay: a.delay, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '215px 340px' }}
          />
        );
      })}

      {/* Perspektivische Bodenlinien */}
      <line x1="215" y1="455" x2="10" y2="840" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
      <line x1="215" y1="455" x2="420" y2="840" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
      <line x1="215" y1="455" x2="215" y2="840" stroke={accent} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="6 6" />
    </svg>
  );
};

// 2. Randloses Off-White Taktik-Spielfeld (Slide 6 – Kapitel 2 Kohärenz!)
const FullBleedLightPitchSvg = ({ accent = '#4ba6ff' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 430 840"
    preserveAspectRatio="xMidYMid slice"
    className="absolute inset-0 w-full h-full pointer-events-none"
  >
    {/* Feine Rasenstreifen in warmem Sand-Ton */}
    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
      <rect key={i} x="0" y={i * 96} width="430" height="48" fill="#000000" opacity="0.022" />
    ))}

    {/* Scharfe Taktik-Spielfeldlinien */}
    <rect x="20" y="20" width="390" height="800" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
    <line x1="20" y1="420" x2="410" y2="420" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
    <circle cx="215" cy="420" r="64" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
    <circle cx="215" cy="420" r="3.5" fill={accent} opacity="0.45" />

    <rect x="104" y="20" width="222" height="106" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
    <rect x="158" y="20" width="114" height="38" fill="none" stroke="rgba(0,0,0,0.075)" strokeWidth="1" />
    <path d="M 164 126 A 54 54 0 0 0 266 126" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />

    <rect x="104" y="714" width="222" height="106" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
    <rect x="158" y="782" width="114" height="38" fill="none" stroke="rgba(0,0,0,0.075)" strokeWidth="1" />
    <path d="M 164 714 A 54 54 0 0 1 266 714" fill="none" stroke="rgba(0,0,0,0.09)" strokeWidth="1.2" />
  </svg>
);

// 3. Zentraler Full-Bleed Backdrop-Renderer (wird direkt im Story-Viewport gerendert!)
export const SlideFullBleedBackdrop = ({ backdrop, accent }) => {
  if (!backdrop) return null;

  if (backdrop === 'tunnel_intro') {
    return <FullBleedTunnelSvg accent={accent} intensity={1} />;
  }
  if (backdrop === 'tunnel_walkout') {
    return <FullBleedTunnelSvg accent={accent} intensity={1.15} />;
  }
  if (backdrop === 'pitch_light') {
    return <FullBleedLightPitchSvg accent={accent} />;
  }
  if (backdrop === 'signing_full') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(132deg, rgba(168,85,247,0.38) 0%, rgba(15,10,28,0.92) 48%, rgba(34,211,238,0.22) 100%)',
        }}
      />
    );
  }
  if (backdrop === 'pokal_arena') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 85% 55% at 50% 18%, rgba(168,85,247,0.34) 0%, rgba(12,5,24,0.94) 68%), radial-gradient(circle at 50% 95%, rgba(244,197,66,0.12) 0%, transparent 50%)',
        }}
      />
    );
  }
  return null;
};

// 4. Bundesliga VAR-Monitor-Rahmen (xP Zwischenseite)
export const VarMonitorFrame = ({ color = '#818cf8' }) => (
  <svg aria-hidden="true" viewBox="0 0 320 200" className="w-full max-w-[310px] mx-auto overflow-visible">
    <Motion.path
      d="M 16 4 L 304 4 L 316 16 L 316 184 L 304 196 L 16 196 L 4 184 L 4 16 Z"
      fill="rgba(129, 140, 248, 0.06)"
      stroke={color}
      strokeWidth="2"
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    />
    <path d="M 22 22 L 42 22 M 22 22 L 22 42" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 298 22 L 278 22 M 298 22 L 298 42" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 22 178 L 42 178 M 22 178 L 22 158" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
    <path d="M 298 178 L 278 178 M 298 178 L 298 158" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
  </svg>
);

// 5. App-Style Chamfered xP-Abweichungs-Chart (passend zu ChartShapes & Oktagon-Design)
const BAR_CHAMFER_TOP = 'polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 0 100%, 0 3px)';
const BAR_CHAMFER_BOT = 'polygon(0 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))';

export const XpTelemetryGauge = ({ delta = 0, accent = '#22c55e', matchdays = [] }) => {
  const clamped = Math.max(-1500, Math.min(1500, delta));
  const pct = Math.round(((clamped + 1500) / 3000) * 100);
  const xpDays = matchdays.filter((m) => m.xpDelta != null);
  const maxAbs = Math.max(180, ...xpDays.map((m) => Math.abs(m.xpDelta)));

  return (
    <ChamferCard cut={10} border="rgba(255,255,255,0.12)" bg="rgba(10, 14, 28, 0.85)" className="p-4 space-y-4">
      {/* Gesamt-Abweichungsleiste mit Hexagon-Marker */}
      <div>
        <div className="relative h-2 bg-white/[0.08]">
          <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-white/55 z-10" />
          <Motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.75, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-0"
            style={{
              left: delta >= 0 ? '50%' : `${pct}%`,
              width: `${Math.abs(pct - 50)}%`,
              transformOrigin: delta >= 0 ? 'left' : 'right',
              background: accent,
            }}
          />
          <Motion.div
            initial={{ left: '50%', opacity: 0 }}
            animate={{ left: `${pct}%`, opacity: 1 }}
            transition={{ duration: 0.75, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 hex-beacon z-20"
            style={{ background: '#ffffff' }}
          />
        </div>
        <div className="flex justify-between text-[9px] font-black uppercase tracking-[0.18em] text-[#7c859e] mt-2">
          <span>Unter xP</span>
          <span className="text-white/70">0 · xP-Linie</span>
          <span>Über xP</span>
        </div>
      </div>

      {/* Gechamferte Spieltags-Abweichungsbalken mit ST-Achse */}
      {xpDays.length > 0 && (
        <div className="pt-3 border-t border-white/[0.08]">
          <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-[0.18em] text-[#7c859e] mb-2.5">
            <span>Abweichung je Spieltag</span>
            <span className="text-white/70 tabular-nums">ST 1–{xpDays[xpDays.length - 1].day}</span>
          </div>
          <div className="relative h-[86px] flex items-center gap-1.5">
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/25 pointer-events-none" />
            {xpDays.map((m, idx) => {
              const ratio = Math.min(1, Math.abs(m.xpDelta) / maxAbs);
              const hPct = Math.max(10, Math.round(ratio * 44));
              const pos = m.xpDelta >= 0;
              const col = pos ? '#22c55e' : '#ff5c3e';
              return (
                <div key={m.day} className="flex-1 h-full relative">
                  <Motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: 0.3 + idx * 0.03, duration: 0.4 }}
                    style={{
                      position: 'absolute',
                      height: `${hPct}%`,
                      width: '100%',
                      top: pos ? `${50 - hPct}%` : '50%',
                      transformOrigin: pos ? 'bottom' : 'top',
                      background: `linear-gradient(${pos ? '180deg' : '0deg'}, ${col}, ${col}66)`,
                      clipPath: pos ? BAR_CHAMFER_TOP : BAR_CHAMFER_BOT,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-1.5 mt-1.5">
            {xpDays.map((m) => (
              <span key={m.day} className="flex-1 text-center text-[8px] font-black text-[#626978] tabular-nums">
                {m.day}
              </span>
            ))}
          </div>
        </div>
      )}
    </ChamferCard>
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
