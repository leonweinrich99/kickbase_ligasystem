import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { RotateCcw, ChevronRight, Shield, Share, Check, ArrowLeftRight } from '../ui/icons';
import FifaManagerCard, { PRISM_CARD_PATH, TIER_THEME } from '../ui/FifaManagerCard';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import { formatMoneyShort, formatPoints } from './wrappedData';
import { shareOrDownloadWrappedPoster } from './wrappedCanvasExport';

// ============================================================================
// Finale: Interaktives Collector-Pack + 3D-drehbare & wendbare Manager-Karte
//
// - Phase 1 (sealed): Metallisches Oktagon-Päckchen zum Aufreißen (ziehen/tippen)
// - Phase 2 (ripping): Saubere Sequenz-Trennung (kein Layout-Sprung / Flackern!)
// - Phase 3 (revealed):
//     * Ziehen auf der Karte -> flüssiger 3D-Tilt (rotateX / rotateY)
//     * Tippen auf die Karte -> 180°-3D-Flip auf die Rückseite mit reinen
//       Saison-Kennzahlen (Platzierung, Punkte, Pokal, Wert, Trading-Profit)
//     * Unten: Teilen als Story-Bild, Wenden, Nochmal ansehen, Schließen
// ============================================================================

const PRISM_W = 340;
const PRISM_H = 490;
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';

const TIER_VISUAL = {
  gold: {
    label: 'GOLD EDITION',
    primary: '#f4c542',
    secondary: '#b8860b',
    foilBg: 'linear-gradient(155deg, #2a2210 0%, #14120c 48%, #241b0a 100%)',
    foilTop: 'linear-gradient(135deg, #3c2f12 0%, #1c170b 100%)',
    beam: 'linear-gradient(180deg, rgba(244,197,66,0) 0%, rgba(244,197,66,0.55) 48%, rgba(255,230,148,0.85) 56%, rgba(244,197,66,0) 100%)',
  },
  silver: {
    label: 'SILBER EDITION',
    primary: '#cfd8e3',
    secondary: '#7b8794',
    foilBg: 'linear-gradient(155deg, #20252d 0%, #111318 48%, #1c2129 100%)',
    foilTop: 'linear-gradient(135deg, #303742 0%, #181c23 100%)',
    beam: 'linear-gradient(180deg, rgba(207,216,227,0) 0%, rgba(207,216,227,0.5) 48%, rgba(255,255,255,0.8) 56%, rgba(207,216,227,0) 100%)',
  },
  bronze: {
    label: 'BRONZE EDITION',
    primary: '#e0935a',
    secondary: '#8a4a22',
    foilBg: 'linear-gradient(155deg, #291910 0%, #140e0b 48%, #22140d 100%)',
    foilTop: 'linear-gradient(135deg, #3a2315 0%, #1c120d 100%)',
    beam: 'linear-gradient(180deg, rgba(224,147,90,0) 0%, rgba(224,147,90,0.55) 48%, rgba(255,190,140,0.8) 56%, rgba(224,147,90,0) 100%)',
  },
};

const PACK_CLIP_TOP = 'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%, 0 14px)';
const PACK_CLIP_BODY = 'polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px))';

const shortPokalLabel = (pokal) => {
  if (!pokal?.participated) return '—';
  if (pokal.isChampion) return 'SIEGER';
  const r = pokal.furthestRound || '—';
  if (r === 'Sechzehntelfinale') return 'Runde 32';
  return r;
};

// Rückseite der Metallic-Prism-Manager-Karte (1:1 gleiche Oktagon-Kontur & Metall-Stufe)
const PrismCardBackFace = ({ wrapped, tierKey }) => {
  const uid = useId().replace(/[:]/g, '');
  const theme = TIER_THEME[tierKey] || TIER_THEME.gold;

  const tradingStr =
    wrapped.transfers.weightedProfit != null
      ? formatMoneyShort(wrapped.transfers.weightedProfit, { signed: true }).replace(' €', '')
      : `${wrapped.transfers.totalCount} Deals`;
  const wertStr = wrapped.estimatedBudgetNum
    ? formatMoneyShort(wrapped.estimatedBudgetNum).replace(' €', '')
    : '—';

  const rows = [
    { label: 'PLATZIERUNG', value: `#${wrapped.rank}` },
    { label: 'PUNKTE', value: formatPoints(wrapped.points) },
    { label: 'POKAL', value: shortPokalLabel(wrapped.pokal) },
    { label: 'WERT', value: wertStr },
    { label: 'TRADING PROFIT', value: tradingStr },
  ];

  const nameLen = (wrapped.name || '').length;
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
            {/* Metallischer Kartenkörper */}
            <path d={PRISM_CARD_PATH} fill={`url(#back-card-${uid})`} />

            {/* Dezentes dunkles Panel im Innenbereich für hohe Kontrastlesbarkeit */}
            <path d={PRISM_INNER_PATH} fill="#0c0d12" fillOpacity="0.12" />
            <path d={PRISM_INNER_PATH} fill="none" stroke={theme.border} strokeOpacity="0.45" strokeWidth="1.2" />

            {/* Kopfzeile: Liga-Logo + Season 1 Wrapped */}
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
              SEASON 1 · WRAPPED
            </text>

            {/* Namensband */}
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
              {(wrapped.name || '').toUpperCase()}
            </text>

            {/* 5 reine Zahlen-Zeilen (ohne verbose Subtitles, ohne Top-Spieler) */}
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

            {/* Fuß-Emblem (Hexagon-Ball) */}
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

          {/* Scharfe Außenkontur */}
          <path d={PRISM_CARD_PATH} fill="none" stroke={theme.border} strokeWidth="2.2" strokeLinejoin="miter" />
        </svg>
      </div>
    </div>
  );
};

export default function ManagerPackReveal({ wrapped, onReplay, onClose }) {
  const managerImages = useManagerImages();
  const tierKey = wrapped.rating?.cardTier || 'gold';
  const visual = TIER_VISUAL[tierKey] || TIER_VISUAL.gold;
  const isElite = wrapped.rating?.level === 'Elite';

  // phase: 'sealed' | 'ripping' | 'revealed'
  const [phase, setPhase] = useState('sealed');
  const [ripProgress, setRipProgress] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [gyroState, setGyroState] = useState(() => {
    if (typeof window === 'undefined') return 'unsupported';
    const hasOrient = 'DeviceOrientationEvent' in window;
    const hasMotion = 'DeviceMotionEvent' in window;
    if (!hasOrient && !hasMotion) return 'unsupported';
    const needsPerm =
      typeof window.DeviceOrientationEvent?.requestPermission === 'function' ||
      typeof window.DeviceMotionEvent?.requestPermission === 'function';
    return needsPerm ? 'prompt' : 'granted';
  });
  const [gyroActiveLive, setGyroActiveLive] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareDone, setShareDone] = useState(null);

  const stripRef = useRef(null);
  const tiltRef = useRef(null);
  const packDragRef = useRef({ active: false, startX: 0, moved: false });
  const cardDragRef = useRef({ active: false, startX: 0, startY: 0, moved: false });
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });
  const gyroBaseRef = useRef(null);
  const accelBaseRef = useRef(null);

  // iOS Safari / PWA erlaubt requestPermission() AUSSCHLIESSLICH direkt im onClick!
  // Niemals aus onPointerDown aufrufen, sonst lehnt WebKit stumm ab.
  const requestGyroPermission = useCallback(async () => {
    if (typeof window === 'undefined') return;
    let granted = false;
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === 'granted') granted = true;
      } else if ('DeviceOrientationEvent' in window) {
        granted = true;
      }
      if (typeof window.DeviceMotionEvent?.requestPermission === 'function') {
        try {
          const resM = await window.DeviceMotionEvent.requestPermission();
          if (resM === 'granted') granted = true;
        } catch {
          // ignore if orientation already granted
        }
      }
      setGyroState(granted ? 'granted' : 'prompt');
    } catch {
      // Falls Browser den Aufruf außerhalb eines Klicks ablehnt, bleibt der Button aktiv
      setGyroState('prompt');
    }
  }, []);

  // 60fps GPU-Tilt-Loop direkt auf dem DOM-Ref (0 React Re-Renders -> butterweich auf iPhone!)
  useEffect(() => {
    if (phase !== 'revealed') return undefined;
    let rafId = null;

    const tick = () => {
      const cur = currentTiltRef.current;
      const tgt = targetTiltRef.current;
      const factor = cardDragRef.current.active ? 0.35 : 0.16;
      cur.x += (tgt.x - cur.x) * factor;
      cur.y += (tgt.y - cur.y) * factor;

      if (tiltRef.current) {
        tiltRef.current.style.transform = `rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [phase]);

  // Live iPhone/Android Gyroskop + Accelerometer-Fallback
  useEffect(() => {
    if (phase !== 'revealed' || gyroState !== 'granted') return undefined;
    gyroBaseRef.current = null;
    accelBaseRef.current = null;
    let gotOrientation = false;

    const handleOrientation = (ev) => {
      if (cardDragRef.current.active) return;
      const beta = typeof ev.beta === 'number' ? ev.beta : null;
      const gamma = typeof ev.gamma === 'number' ? ev.gamma : null;
      if (beta === null || gamma === null) return;

      if (!gotOrientation) {
        gotOrientation = true;
        setGyroActiveLive(true);
      }
      if (!gyroBaseRef.current) {
        gyroBaseRef.current = { beta, gamma };
      }

      const dBeta = beta - gyroBaseRef.current.beta;
      const dGamma = gamma - gyroBaseRef.current.gamma;

      targetTiltRef.current = {
        x: Math.max(-22, Math.min(22, -dBeta * 0.85)),
        y: Math.max(-28, Math.min(28, dGamma * 0.95)),
      };
    };

    // Fallback über Schwerkraft-Vektor, falls iOS-PWA nur devicemotion liefert
    const handleMotion = (ev) => {
      if (gotOrientation || cardDragRef.current.active) return;
      const ag = ev.accelerationIncludingGravity;
      if (!ag || typeof ag.x !== 'number' || typeof ag.y !== 'number') return;

      setGyroActiveLive(true);
      if (!accelBaseRef.current) {
        accelBaseRef.current = { x: ag.x, y: ag.y };
      }
      const dx = ag.x - accelBaseRef.current.x;
      const dy = ag.y - accelBaseRef.current.y;

      targetTiltRef.current = {
        x: Math.max(-22, Math.min(22, dy * 4.5)),
        y: Math.max(-28, Math.min(28, dx * 5.2)),
      };
    };

    window.addEventListener('deviceorientation', handleOrientation, false);
    window.addEventListener('devicemotion', handleMotion, false);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, false);
      window.removeEventListener('devicemotion', handleMotion, false);
    };
  }, [phase, gyroState]);

  const triggerOpen = () => {
    if (phase !== 'sealed') return;
    setRipProgress(1);
    setPhase('ripping');
    setTimeout(() => {
      setPhase('revealed');
    }, 480);
  };

  // --- Pack-Tear-Strip Gesten ---
  const onStripPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    packDragRef.current = { active: true, startX: e.clientX, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onStripPointerMove = (e) => {
    e.stopPropagation();
    if (!packDragRef.current.active || phase !== 'sealed') return;
    const width = Math.max(140, stripRef.current?.getBoundingClientRect()?.width || 220);
    const dx = e.clientX - packDragRef.current.startX;
    if (Math.abs(dx) > 6) packDragRef.current.moved = true;
    const next = Math.max(0, Math.min(1, dx / (width * 0.7)));
    setRipProgress(next);
    if (next >= 0.6) {
      packDragRef.current.active = false;
      triggerOpen();
    }
  };

  const onStripPointerUp = (e) => {
    e.stopPropagation();
    if (!packDragRef.current.active) return;
    const moved = packDragRef.current.moved;
    packDragRef.current.active = false;
    if (!moved) triggerOpen();
    else if (ripProgress < 0.6) setRipProgress(0);
  };

  // --- 3D-Tilt (Drag) & 180°-Flip (Tap) auf der enthüllten Karte ---
  const onCardPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'revealed') return;
    cardDragRef.current = { active: true, startX: e.clientX, startY: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onCardPointerMove = (e) => {
    e.stopPropagation();
    if (!cardDragRef.current.active || phase !== 'revealed') return;
    const dx = e.clientX - cardDragRef.current.startX;
    const dy = e.clientY - cardDragRef.current.startY;
    if (Math.hypot(dx, dy) > 8) cardDragRef.current.moved = true;

    targetTiltRef.current = {
      x: Math.max(-22, Math.min(22, -dy * 0.22)),
      y: Math.max(-28, Math.min(28, dx * 0.25)),
    };
  };

  const onCardPointerUp = (e) => {
    e.stopPropagation();
    if (!cardDragRef.current.active) return;
    const wasTap = !cardDragRef.current.moved;
    cardDragRef.current.active = false;
    targetTiltRef.current = { x: 0, y: 0 };
    if (wasTap) {
      setFlipped((f) => !f);
    }
  };

  const handleShare = async (e) => {
    e.stopPropagation();
    if (sharing) return;
    setSharing(true);
    try {
      const avatarUrl = managerImages?.[wrapped.name] || null;
      const result = await shareOrDownloadWrappedPoster(wrapped, avatarUrl);
      if (result.ok) {
        setShareDone(result.method === 'share' ? 'Geteilt!' : 'Gespeichert!');
        setTimeout(() => setShareDone(null), 2400);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      data-story-interactive="true"
      className="h-full relative flex flex-col items-center justify-between py-1 text-center select-none"
    >
      {/* Header */}
      <div className="relative z-20 w-full shrink-0">
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] mb-0.5"
          style={{ color: visual.primary }}
        >
          <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
          {phase === 'revealed'
            ? flipped
              ? 'SAISON-BILANZ · RÜCKSEITE'
              : 'DEINE MANAGER-KARTE'
            : 'SEASON 1 COLLECTOR PACK'}
        </div>
        <h2 className="text-[22px] sm:text-[26px] font-black uppercase text-white leading-tight tracking-tight">
          {phase === 'revealed'
            ? `Rating ${wrapped.rating?.score ?? '—'} · ${wrapped.rating?.level || 'Bewertet'}`
            : 'Reiß dein Päckchen auf.'}
        </h2>
      </div>

      {/* Zentrale Bühne mit absoluten Ebenen (0 Layout-Sprünge / 0 Grafikfehler!) */}
      <div className="relative flex-1 w-full min-h-[340px] my-1">
        {/* Lichtstrahl + Hexagon-Schockwelle beim Öffnen */}
        {phase === 'ripping' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Motion.div
              initial={{ opacity: 0, scaleX: 0.2 }}
              animate={{ opacity: 0.9, scaleX: 1.35 }}
              transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-[-6%] w-36"
              style={{ background: visual.beam }}
            />
            <Motion.svg
              viewBox="0 0 100 100"
              className="w-72 h-72"
              initial={{ scale: 0.35, opacity: 0.9 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 0.48, ease: 'easeOut' }}
            >
              <polygon
                points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5"
                fill="none"
                stroke={visual.primary}
                strokeWidth="1.6"
              />
            </Motion.svg>
          </div>
        )}

        {/* EBENE A: VERSIEGELTES / AUFREISSENDES PÄCKCHEN */}
        <AnimatePresence>
          {phase !== 'revealed' && (
            <Motion.div
              key="foil-pack-layer"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.16 } }}
              className="absolute inset-0 flex items-center justify-center z-10"
            >
              <div className="w-[234px] sm:w-[248px]">
                {/* OBERE AUFREISSLASCHE */}
                <Motion.div
                  ref={stripRef}
                  onPointerDown={onStripPointerDown}
                  onPointerMove={onStripPointerMove}
                  onPointerUp={onStripPointerUp}
                  onPointerCancel={() => {
                    packDragRef.current.active = false;
                    if (phase === 'sealed') setRipProgress(0);
                  }}
                  animate={
                    phase === 'ripping'
                      ? { x: 135, y: -50, rotate: 16, opacity: 0 }
                      : { x: ripProgress * 22, y: -ripProgress * 8, rotate: ripProgress * 4.5 }
                  }
                  transition={phase === 'ripping' ? { duration: 0.38, ease: [0.22, 1, 0.36, 1] } : { duration: 0.04 }}
                  className="relative cursor-grab active:cursor-grabbing touch-none"
                  style={{
                    padding: '1.5px 1.5px 0 1.5px',
                    background: `linear-gradient(90deg, ${visual.primary}cc, rgba(255,255,255,0.35), ${visual.primary}cc)`,
                    clipPath: PACK_CLIP_TOP,
                  }}
                >
                  <div className="px-4 py-3.5 relative overflow-hidden" style={{ background: visual.foilTop, clipPath: PACK_CLIP_TOP }}>
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-2 opacity-30"
                      style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.6) 0 2px, transparent 2px 5px)' }}
                    />
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: visual.primary }}>
                        AUFREISSEN
                      </span>
                      <Motion.div
                        animate={{ x: [0, 5, 0] }}
                        transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
                        className="inline-flex items-center"
                        style={{ color: visual.primary }}
                      >
                        <ChevronRight size={14} strokeWidth={3} />
                        <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-60" />
                      </Motion.div>
                    </div>
                    <div className="mt-2 h-[3px] bg-white/10 overflow-hidden">
                      <div
                        className="h-full origin-left"
                        style={{ transform: `scaleX(${Math.max(0.08, ripProgress)})`, background: visual.primary }}
                      />
                    </div>
                  </div>
                </Motion.div>

                {/* GLÜHENDE PERFORATIONSKANTE */}
                <div className="relative h-[4px] w-full bg-[#090a0f] flex items-center overflow-hidden">
                  <div
                    className="w-full h-[2px]"
                    style={{
                      backgroundImage: `repeating-linear-gradient(90deg, ${visual.primary} 0 6px, transparent 6px 10px)`,
                      opacity: 0.45 + ripProgress * 0.55,
                    }}
                  />
                  {ripProgress > 0.04 && (
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{
                        width: `${Math.round(ripProgress * 100)}%`,
                        background: `linear-gradient(90deg, ${visual.primary}, #ffffff)`,
                      }}
                    />
                  )}
                </div>

                {/* FOIL-PACK-KÖRPER */}
                <Motion.div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (phase === 'sealed') {
                      if (gyroState === 'prompt') requestGyroPermission();
                      triggerOpen();
                    }
                  }}
                  animate={phase === 'ripping' ? { y: 36, opacity: 0 } : { y: 0, opacity: 1 }}
                  transition={{ duration: 0.36, ease: 'easeIn' }}
                  className="relative cursor-pointer"
                  style={{
                    padding: '0 1.5px 1.5px 1.5px',
                    background: `linear-gradient(180deg, ${visual.primary}bb, rgba(255,255,255,0.18), ${visual.secondary}cc)`,
                    clipPath: PACK_CLIP_BODY,
                  }}
                >
                  <div
                    className="relative px-5 py-7 flex flex-col items-center justify-between min-h-[260px] overflow-hidden"
                    style={{ background: visual.foilBg, clipPath: PACK_CLIP_BODY }}
                  >
                    <Motion.div
                      aria-hidden="true"
                      animate={{ x: ['-140%', '220%'] }}
                      transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                      className="absolute inset-y-0 w-24 pointer-events-none"
                      style={{ background: 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.14) 50%, transparent 80%)' }}
                    />
                    <svg viewBox="0 0 200 240" className="absolute inset-0 w-full h-full opacity-[0.14] pointer-events-none">
                      <polygon points="100,26 168,65 168,143 100,182 32,143 32,65" fill="none" stroke={visual.primary} strokeWidth="1.2" />
                      <polygon points="100,44 152,74 152,134 100,164 48,134 48,74" fill="none" stroke="#ffffff" strokeWidth="0.7" />
                    </svg>

                    <div className="relative z-10 text-[9px] font-black uppercase tracking-[0.26em] text-white/60">
                      SEASON 1 · 26/27
                    </div>
                    <div className="relative z-10 my-3 flex flex-col items-center">
                      <img src={ligaLogo} alt="" className="w-20 h-20 object-contain" />
                      <div className="mt-3 text-[11px] font-black uppercase tracking-[0.26em]" style={{ color: visual.primary }}>
                        {isElite ? 'ELITE GOLD' : visual.label}
                      </div>
                      <div className="text-lg font-black text-white tracking-tight mt-0.5 uppercase">
                        MANAGER KARTE
                      </div>
                    </div>
                    <div className="relative z-10 w-full pt-3 border-t border-white/10 flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">
                      <span>{wrapped.leagueName}</span>
                      <span>WRAPPED</span>
                    </div>
                  </div>
                </Motion.div>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* EBENE B: INTERAKTIVE 3D-MANAGER-KARTE (DRAG = 3D-TILT, TAP = FLIP!) */}
        {phase === 'revealed' && (
          <Motion.div
            key="revealed-3d-stage"
            initial={{ opacity: 0, y: 24, scale: 0.86 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex items-center justify-center z-20"
            style={{ perspective: '1100px' }}
          >
            <div
              ref={tiltRef}
              onPointerDown={onCardPointerDown}
              onPointerMove={onCardPointerMove}
              onPointerUp={onCardPointerUp}
              onPointerCancel={() => {
                cardDragRef.current.active = false;
                targetTiltRef.current = { x: 0, y: 0 };
              }}
              className="w-full max-w-[264px] sm:max-w-[280px] cursor-grab active:cursor-grabbing touch-none will-change-transform"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <Motion.div
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* VORDERSEITE: Echte Metallic-Prism FifaManagerCard */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'translateZ(1px)',
                  }}
                >
                  {wrapped.rating ? (
                    <FifaManagerCard rating={wrapped.rating} />
                  ) : (
                    <div className="p-8 bg-[#14151c] border border-white/15">
                      <Shield size={36} className="text-amber-400 mx-auto mb-2" />
                      <div className="text-sm font-bold text-white">Noch kein Rating</div>
                    </div>
                  )}
                </div>

                {/* RÜCKSEITE: Reine Zahlen (Platzierung, Punkte, Pokal, Wert, Trading Profit) */}
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(1px)',
                  }}
                >
                  <PrismCardBackFace wrapped={wrapped} tierKey={tierKey} />
                </div>
              </Motion.div>
            </div>
          </Motion.div>
        )}
      </div>

      {/* Footer-Steuerung */}
      <div className="relative z-20 w-full shrink-0">
        {phase === 'sealed' ? (
          <p className="text-[11px] font-bold text-[#9aa1b3] py-2">
            Oben nach rechts ziehen oder auf das Päckchen tippen
          </p>
        ) : phase === 'ripping' ? (
          <p className="text-[10px] font-black uppercase tracking-[0.22em] py-2" style={{ color: visual.primary }}>
            Wird geöffnet…
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#8b92a5] flex-wrap">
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
                  className="px-2.5 py-1 bg-[#f4c542]/20 border border-[#f4c542]/60 text-[#f4c542] hover:bg-[#f4c542]/30 rounded text-[9px] font-black tracking-widest cursor-pointer"
                >
                  3D-Sensor an
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={sharing}
                className="oct-sm oct-bd-none py-2.5 px-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {shareDone ? <Check size={13} strokeWidth={3} /> : <Share size={13} />}
                <span>{shareDone || (sharing ? '…' : 'Teilen')}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFlipped((f) => !f);
                }}
                className="oct-sm py-2.5 px-2 bg-[#17171d] border border-white/12 hover:border-white/30 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeftRight size={13} />
                <span>Wenden</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onReplay) onReplay();
                  else onClose?.();
                }}
                className="oct-sm py-2.5 px-2 bg-[#17171d] border border-white/12 hover:border-white/30 text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Nochmal</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
