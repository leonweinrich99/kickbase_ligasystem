import React, { useId, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { Shield } from './icons';
import FifaManagerCard, { PRISM_CARD_PATH, TIER_THEME } from './FifaManagerCard';
import { useCard3DMotion } from './useCard3DMotion';
import ligaLogo from '../assets/logo.png';

// ============================================================================
// Wiederverwendbare 3D-Manager-Karte (Vorder- & Rückseite)
//
// - Drag auf der Karte -> flüssiger 3D-Tilt (60fps direkt via DOM-Ref)
// - iPhone/Android Gyroskop + Accelerometer-Fallback (onClick-Permission!)
// - Tippen auf die Karte -> 180°-3D-Flip auf die Metallic-Prism-Rückseite
//   mit reinen Saison-Kennzahlen (Platzierung, Punkte, Pokal, Wert, Trading Profit)
// ============================================================================

const PRISM_W = 340;
const PRISM_H = 490;
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';

const formatPointsDe = (val) => {
  if (val == null || Number.isNaN(Number(val))) return '—';
  return Math.round(Number(val)).toLocaleString('de-DE');
};

const formatMio = (val, { signed = false } = {}) => {
  if (val == null || Number.isNaN(Number(val))) return '—';
  const n = Number(val);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : signed && n > 0 ? '+' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')} Mio.`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000).toLocaleString('de-DE')}k`;
  return `${sign}${Math.round(abs).toLocaleString('de-DE')}`;
};

// Rückseite im 1:1 Metallic-Prism-Design der Vorderseite
export const ManagerCardBackFace = ({
  name,
  tierKey = 'gold',
  eyebrow = 'SAISON 26/27',
  rank,
  points,
  pokalLabel,
  squadValue,
  tradingProfit,
}) => {
  const uid = useId().replace(/[:]/g, '');
  const theme = TIER_THEME[tierKey] || TIER_THEME.gold;

  const rows = [
    { label: 'PLATZIERUNG', value: rank != null ? `#${rank}` : '—' },
    { label: 'PUNKTE', value: formatPointsDe(points) },
    { label: 'POKAL', value: pokalLabel || '—' },
    { label: 'WERT', value: formatMio(squadValue) },
    { label: 'TRADING PROFIT', value: formatMio(tradingProfit, { signed: true }) },
  ];

  const nameLen = (name || '').length;
  const nameSize = nameLen > 17 ? 17 : nameLen > 13 ? 20 : 23;

  return (
    <div className="w-full flex justify-center py-2">
      <div
        className="relative"
        style={{
          width: 'min(340px, calc(100vw - 2rem))',
          aspectRatio: `${PRISM_W} / ${PRISM_H}`,
        }}
      >
        <svg
          viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
          className="w-full h-full block"
          style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
        >
          <defs>
            <linearGradient id={`back-card-${uid}`} x1="0%" y1="0%" x2="70%" y2="100%">
              {theme.cardStops.map(([offset, color]) => (
                <stop key={offset} offset={`${offset}%`} stopColor={color} />
              ))}
            </linearGradient>
            <linearGradient id={`back-band-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              {theme.bandStops.map(([offset, color]) => (
                <stop key={offset} offset={`${offset}%`} stopColor={color} />
              ))}
            </linearGradient>
            <clipPath id={`back-clip-${uid}`}>
              <path d={PRISM_CARD_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#back-clip-${uid})`}>
            <path d={PRISM_CARD_PATH} fill={`url(#back-card-${uid})`} />
            <path d={PRISM_INNER_PATH} fill="#0c0d12" fillOpacity="0.12" />
            <path d={PRISM_INNER_PATH} fill="none" stroke={theme.border} strokeOpacity="0.45" strokeWidth="1.2" />

            <image href={ligaLogo} x="150" y="42" width="40" height="40" preserveAspectRatio="xMidYMid meet" />
            <text
              x="170"
              y="98"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontWeight="800"
              letterSpacing="2.4"
              fill={theme.subtext}
            >
              {eyebrow}
            </text>

            <rect x="24" y="114" width="292" height="42" fill={`url(#back-band-${uid})`} />
            <line x1="24" y1="114.5" x2="316" y2="114.5" stroke={theme.bandBorder} strokeWidth="1" />
            <line x1="24" y1="155.5" x2="316" y2="155.5" stroke={theme.bandBorder} strokeWidth="1" />
            <text
              x="170"
              y="136"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={nameSize}
              fontWeight="900"
              letterSpacing="1.2"
              fill={theme.text}
            >
              {(name || '').toUpperCase()}
            </text>

            {rows.map((row, idx) => {
              const y = 194 + idx * 46;
              return (
                <g key={row.label}>
                  {idx > 0 && (
                    <line
                      x1="54"
                      y1={y - 23}
                      x2="286"
                      y2={y - 23}
                      stroke={theme.divider}
                      strokeOpacity="0.38"
                      strokeWidth="1"
                    />
                  )}
                  <text
                    x="54"
                    y={y}
                    textAnchor="start"
                    dominantBaseline="central"
                    fontSize="11.5"
                    fontWeight="800"
                    letterSpacing="1.3"
                    fill={theme.subtext}
                  >
                    {row.label}
                  </text>
                  <text
                    x="286"
                    y={y}
                    textAnchor="end"
                    dominantBaseline="central"
                    fontSize="21"
                    fontWeight="900"
                    letterSpacing="-0.3"
                    fill={theme.text}
                  >
                    {row.value}
                  </text>
                </g>
              );
            })}

            <g transform="translate(170, 434)">
              <polygon
                points="0,-10 8.5,-5 8.5,5 0,10 -8.5,5 -8.5,-5"
                fill="none"
                stroke={theme.subtext}
                strokeWidth="1.4"
              />
              <circle cx="0" cy="0" r="2.5" fill={theme.subtext} />
            </g>
          </g>

          <path d={PRISM_CARD_PATH} fill="none" stroke={theme.border} strokeWidth="2.2" strokeLinejoin="miter" />
        </svg>
      </div>
    </div>
  );
};

export default function InteractiveManagerCard({
  rating,
  photoURL = null,
  backStats = null,
  eyebrow = 'SAISON 26/27',
  maxWidthClass = 'max-w-[320px]',
  showHint = true,
}) {
  const [flipped, setFlipped] = useState(false);
  const tiltRef = useRef(null);

  const { gyroState, gyroActiveLive, requestGyroPermission, createPointerHandlers } = useCard3DMotion({
    enabled: true,
    tiltRef,
  });

  const pointerHandlers = createPointerHandlers(() => setFlipped((f) => !f));
  const tierKey = rating?.cardTier || 'gold';

  return (
    <div className="w-full flex flex-col items-center select-none">
      <div className="w-full flex justify-center" style={{ perspective: '1100px' }}>
        <div
          ref={tiltRef}
          {...pointerHandlers}
          className={`w-full ${maxWidthClass} cursor-grab active:cursor-grabbing touch-none will-change-transform`}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <Motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* VORDERSEITE */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'translateZ(1px)',
              }}
            >
              {rating ? (
                <FifaManagerCard rating={rating} photoURL={photoURL} />
              ) : (
                <div className="p-8 bg-[#14151c] border border-white/15 text-center">
                  <Shield size={36} className="text-amber-400 mx-auto mb-2" />
                  <div className="text-sm font-bold text-white">Noch kein Rating</div>
                </div>
              )}
            </div>

            {/* RÜCKSEITE */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg) translateZ(1px)',
              }}
            >
              <ManagerCardBackFace
                name={rating?.name}
                tierKey={tierKey}
                eyebrow={eyebrow}
                rank={backStats?.rank ?? rating?.calculation?.pkt?.leagueRank ?? null}
                points={backStats?.points ?? rating?.calculation?.pkt?.points ?? null}
                pokalLabel={backStats?.pokalLabel ?? '—'}
                squadValue={backStats?.squadValue ?? rating?.calculation?.pkt?.managerSquadValue ?? null}
                tradingProfit={backStats?.tradingProfit ?? rating?.calculation?.pro?.weightedTotalProfit ?? null}
              />
            </div>
          </Motion.div>
        </div>
      </div>

      {showHint && (
        <div className="mt-1 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#8b92a5] flex-wrap">
          <span>
            {gyroActiveLive ? 'iPhone neigen / ziehen · Tippen zum Wenden' : 'Ziehen für 3D · Tippen zum Wenden'}
          </span>
          {gyroState === 'prompt' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                requestGyroPermission();
              }}
              className="px-2.5 py-1 bg-[#f4c542]/15 border border-[#f4c542]/55 text-[#f4c542] hover:bg-[#f4c542]/25 rounded text-[9px] font-black tracking-widest cursor-pointer"
            >
              3D-Sensor an
            </button>
          )}
        </div>
      )}
    </div>
  );
}
