import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { RotateCcw, ChevronRight, Shield, Share, Check, ArrowLeftRight } from '../ui/icons';
import FifaManagerCard, { PRISM_CARD_PATH } from '../ui/FifaManagerCard';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import { formatMoneyShort, formatPoints } from './wrappedData';
import { shareOrDownloadWrappedPoster } from './wrappedCanvasExport';

// ============================================================================
// Finale: Realistisches Folien-Booster-Pack ("Kickbase Liga System") +
//         3D-drehbare & wendbare Player-of-the-Year Manager-Karte
//
// - Phase 1 (sealed): Echtes metallisches Folien-Päckchen mit geprägter
//   Zacken-/Crimp-Siegelnaht oben & unten, zylindrischem Folien-Glanz,
//   authentischen Knitter-Lichtkanten und Aufreiß-Kerbe (ziehen oder tippen)
// - Phase 2 (ripping): Saubere Sequenz-Trennung mit Gold/Saphir-Lichtblitz
// - Phase 3 (revealed):
//     * Exklusive Player-of-the-Year-Karte (Royal Sapphire Blue + 24K Gold)
//     * Ziehen / iPhone-Gyroskop -> flüssiger 3D-Tilt + dynamischer Lichtglanz
//     * Tippen auf die Karte -> 180°-3D-Flip auf die POTY-Rückseite mit
//       reinen Saison-Kennzahlen (Platzierung, Punkte, Pokal, Wert, Profit)
// ============================================================================

const PRISM_W = 340;
const PRISM_H = 490;
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';

// Zacken-Silhouette für die obere & untere verschweißte Folien-Kante (wie echte Booster-Packs)
const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 4% 0%, 8% 5px, 12% 0%, 16% 5px, 20% 0%, 24% 5px, 28% 0%, 32% 5px, 36% 0%, 40% 5px, 44% 0%, 48% 5px, 52% 0%, 56% 5px, 60% 0%, 64% 5px, 68% 0%, 72% 5px, 76% 0%, 80% 5px, 84% 0%, 88% 5px, 92% 0%, 96% 5px, 100% 0%, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 96% 100%, 92% calc(100% - 5px), 88% 100%, 84% calc(100% - 5px), 80% 100%, 76% calc(100% - 5px), 72% 100%, 68% calc(100% - 5px), 64% 100%, 60% calc(100% - 5px), 56% 100%, 52% calc(100% - 5px), 48% 100%, 44% calc(100% - 5px), 40% 100%, 36% calc(100% - 5px), 32% 100%, 28% calc(100% - 5px), 24% 100%, 20% calc(100% - 5px), 16% 100%, 12% calc(100% - 5px), 8% 100%, 4% calc(100% - 5px), 0% 100%)';

const POTY_ACCENT = {
  gold: '#f5c84c',
  goldBright: '#fff2b2',
  sapphire: '#3b82f6',
  beam:
    'linear-gradient(180deg, rgba(37,99,235,0) 0%, rgba(59,130,246,0.5) 28%, rgba(245,200,76,0.72) 50%, rgba(255,244,196,0.92) 56%, rgba(59,130,246,0.45) 74%, rgba(37,99,235,0) 100%)',
};

// Geprägte vertikale Siegel-Riffelung (Crimp-Muster echter Alu-/Mylar-Booster-Tüten)
const FOIL_CRIMP_STYLE = {
  backgroundImage: [
    'repeating-linear-gradient(90deg, rgba(255,255,255,0.52) 0px, rgba(255,255,255,0.52) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(191,219,254,0.22) 3.5px, rgba(191,219,254,0.22) 5px)',
    'linear-gradient(90deg, #0c1326 0%, #2b4482 14%, #7da2e8 24%, #dbeafe 28%, #28407a 37%, #14224a 50%, #2a4380 64%, #88aef0 74%, #e0ecff 78%, #243970 88%, #0a1020 100%)',
  ].join(', '),
};

const shortPokalLabel = (pokal) => {
  if (!pokal?.participated) return '—';
  if (pokal.isChampion) return 'SIEGER';
  const r = pokal.furthestRound || '—';
  if (r === 'Sechzehntelfinale') return 'Runde 32';
  return r;
};

// Rückseite der Player-of-the-Year-Karte (exakt gleiches Royal-Sapphire + 24K-Gold-Design)
const PotyCardBackFace = ({ wrapped }) => {
  const uid = useId().replace(/[:]/g, '');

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
          filter:
            'drop-shadow(0 0 18px rgba(245, 200, 76, 0.45)) drop-shadow(0 12px 32px rgba(29, 78, 216, 0.42))',
        }}
      >
        <svg
          viewBox={`0 0 ${PRISM_W} ${PRISM_H}`}
          className="w-full h-full block"
          style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
        >
          <defs>
            <linearGradient id={`pback-bg-${uid}`} x1="8%" y1="0%" x2="92%" y2="100%">
              <stop offset="0%" stopColor="#071236" />
              <stop offset="30%" stopColor="#122d7a" />
              <stop offset="56%" stopColor="#0a1b52" />
              <stop offset="82%" stopColor="#153388" />
              <stop offset="100%" stopColor="#050b24" />
            </linearGradient>
            <radialGradient id={`pback-glow-${uid}`} cx="50%" cy="22%" r="58%">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#050b24" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`pback-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff6c8" />
              <stop offset="24%" stopColor="#f7cc54" />
              <stop offset="48%" stopColor="#b97d10" />
              <stop offset="72%" stopColor="#ffe794" />
              <stop offset="100%" stopColor="#fff3b8" />
            </linearGradient>
            <linearGradient id={`pback-gold-h-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9e6b0c" />
              <stop offset="22%" stopColor="#ffe89e" />
              <stop offset="50%" stopColor="#f5c443" />
              <stop offset="78%" stopColor="#ffe89e" />
              <stop offset="100%" stopColor="#9e6b0c" />
            </linearGradient>
            <linearGradient id={`pback-band-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#07102e" />
              <stop offset="50%" stopColor="#173380" />
              <stop offset="100%" stopColor="#07102e" />
            </linearGradient>
            <pattern id={`pback-grid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 12 0 L 24 12 L 12 24 L 0 12 Z" fill="none" stroke="#93c5fd" strokeOpacity="0.08" strokeWidth="0.7" />
            </pattern>
            <clipPath id={`pback-clip-${uid}`}>
              <path d={PRISM_CARD_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#pback-clip-${uid})`}>
            {/* Royal-Sapphire-Kartenkörper */}
            <path d={PRISM_CARD_PATH} fill={`url(#pback-bg-${uid})`} />
            <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#pback-glow-${uid})`} />
            <rect x="0" y="0" width={PRISM_W} height={PRISM_H} fill={`url(#pback-grid-${uid})`} />

            {/* Dezente Kristall-Facetten + dunkler Innenbereich */}
            <polygon points="24,24 170,24 170,170 24,120" fill="#3b82f6" opacity="0.12" />
            <path d={PRISM_INNER_PATH} fill="#04081a" fillOpacity="0.34" />

            {/* Kopfzeile: Liga-Logo + Player of the Year */}
            <image href={ligaLogo} x="150" y="42" width="40" height="40" preserveAspectRatio="xMidYMid meet" />
            <text
              x="170"
              y="98"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="9.5"
              fontWeight="900"
              letterSpacing="2.4"
              fill="#f4c542"
            >
              PLAYER OF THE YEAR · 26/27
            </text>

            {/* Namensband mit doppeltem 24K-Gold-Rahmen */}
            <rect x="24" y="114" width="292" height="42" fill={`url(#pback-band-${uid})`} />
            <line x1="24" y1="114.5" x2="316" y2="114.5" stroke={`url(#pback-gold-h-${uid})`} strokeWidth="1.8" />
            <line x1="24" y1="155.5" x2="316" y2="155.5" stroke={`url(#pback-gold-h-${uid})`} strokeWidth="1.8" />
            <text
              x="170"
              y="136"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={nameSize}
              fontWeight="900"
              letterSpacing="1.4"
              fill="#fff9e6"
            >
              {(wrapped.name || '').toUpperCase()}
            </text>

            {/* 5 reine Zahlen-Zeilen */}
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
                      stroke={`url(#pback-gold-h-${uid})`}
                      strokeOpacity="0.35"
                      strokeWidth="1"
                    />
                  )}
                  <text
                    x="54"
                    y={y}
                    textAnchor="start"
                    dominantBaseline="central"
                    fontSize="11"
                    fontWeight="800"
                    letterSpacing="1.4"
                    fill="#f4c542"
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
                    fill="#ffffff"
                  >
                    {row.value}
                  </text>
                </g>
              );
            })}

            {/* Goldene Fuß-Linien & Hexagon-Ball-Emblem */}
            <line x1="118" y1="434" x2="148" y2="434" stroke={`url(#pback-gold-h-${uid})`} strokeOpacity="0.55" strokeWidth="1" />
            <line x1="192" y1="434" x2="222" y2="434" stroke={`url(#pback-gold-h-${uid})`} strokeOpacity="0.55" strokeWidth="1" />
            <g transform="translate(170, 434)">
              <polygon
                points="0,-10 8.5,-5 8.5,5 0,10 -8.5,5 -8.5,-5"
                fill="none"
                stroke="#f6cc55"
                strokeWidth="1.5"
              />
              <circle cx="0" cy="0" r="2.6" fill="#f6cc55" />
            </g>
          </g>

          {/* Doppelter 24K-Gold-Außenrahmen */}
          <path
            d={PRISM_INNER_PATH}
            fill="none"
            stroke={`url(#pback-gold-${uid})`}
            strokeOpacity="0.58"
            strokeWidth="1.2"
            strokeLinejoin="miter"
          />
          <path
            d={PRISM_CARD_PATH}
            fill="none"
            stroke={`url(#pback-gold-${uid})`}
            strokeWidth="3.8"
            strokeLinejoin="miter"
          />
          <path
            d={PRISM_CARD_PATH}
            fill="none"
            stroke="#fff8d6"
            strokeOpacity="0.4"
            strokeWidth="0.9"
            strokeLinejoin="miter"
          />
        </svg>
      </div>
    </div>
  );
};

// Realistische Folien-Falten & Specular-Knicke als leichtes Vektor-Overlay
const FoilCrinkleOverlay = ({ idPrefix }) => (
  <svg
    viewBox="0 0 240 310"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute inset-0 w-full h-full pointer-events-none"
  >
    <defs>
      <linearGradient id={`${idPrefix}-crinkle-1`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
        <stop offset="45%" stopColor="#dbeafe" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-crinkle-2`} x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fff4cc" stopOpacity="0.22" />
        <stop offset="40%" stopColor="#93c5fd" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${idPrefix}-crinkle-shadow`} x1="0%" y1="0%" x2="100%" y2="40%">
        <stop offset="0%" stopColor="#020617" stopOpacity="0.34" />
        <stop offset="55%" stopColor="#020617" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Typische Zug-Falten an den 4 Ecken & Siegel-Nähten einer echten Booster-Folie */}
    <polygon points="0,0 82,0 30,72 0,48" fill={`url(#${idPrefix}-crinkle-1)`} />
    <polygon points="240,0 156,0 208,68 240,38" fill={`url(#${idPrefix}-crinkle-2)`} />
    <polygon points="0,310 0,240 48,270 88,310" fill={`url(#${idPrefix}-crinkle-2)`} />
    <polygon points="240,310 240,234 188,272 148,310" fill={`url(#${idPrefix}-crinkle-1)`} />

    {/* Fächer-Falten von oberer & unterer Siegelnaht (Alu-Folie spannt über die Karte) */}
    <polygon points="58,0 74,0 64,46 44,34" fill="#ffffff" opacity="0.14" />
    <polygon points="166,0 182,0 194,38 174,48" fill="#dbeafe" opacity="0.14" />
    <polygon points="48,310 72,310 60,262 38,274" fill="#dbeafe" opacity="0.12" />
    <polygon points="168,310 192,310 198,272 178,260" fill="#fff3c4" opacity="0.12" />

    {/* Sanfte diagonale Folien-Wellen über die Mitte */}
    <polygon points="0,84 102,120 28,158 0,138" fill="#ffffff" opacity="0.09" />
    <polygon points="240,122 142,166 216,210 240,188" fill="#dbeafe" opacity="0.1" />
    <polygon points="16,224 132,194 94,248 16,258" fill={`url(#${idPrefix}-crinkle-shadow)`} />

    {/* Scharfe metallische Lichtkanten an den Folien-Knickstellen */}
    <path d="M 6,14 Q 28,36 48,70" stroke="#ffffff" strokeOpacity="0.34" strokeWidth="1" fill="none" />
    <path d="M 234,16 Q 210,42 194,74" stroke="#fff3c4" strokeOpacity="0.3" strokeWidth="1" fill="none" />
    <path d="M 8,292 Q 36,266 64,254" stroke="#dbeafe" strokeOpacity="0.28" strokeWidth="0.9" fill="none" />
    <path d="M 232,290 Q 204,266 180,252" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="0.9" fill="none" />
    <path d="M 22,124 Q 56,138 78,152" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="0.8" fill="none" />
    <path d="M 218,158 Q 186,174 166,188" stroke="#dbeafe" strokeOpacity="0.18" strokeWidth="0.8" fill="none" />
  </svg>
);

export default function ManagerPackReveal({ wrapped, onReplay, onClose }) {
  const managerImages = useManagerImages();
  const foilUid = useId().replace(/[:]/g, '');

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
  const glareRef = useRef(null);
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
      setGyroState('prompt');
    }
  }, []);

  // 60fps GPU-Tilt-Loop + dynamischer Holografik-Lichtglanz direkt auf DOM-Refs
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
      if (glareRef.current) {
        const gx = 50 + cur.y * 1.9;
        const gy = 50 - cur.x * 2.1;
        const intensity = Math.min(0.45, (Math.hypot(cur.x, cur.y) / 26) * 0.42);
        glareRef.current.style.opacity = intensity.toFixed(3);
        glareRef.current.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,246,204,0.72) 0%, rgba(147,197,253,0.28) 28%, transparent 62%)`;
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
    }, 520);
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
      {/* Dezente Royal-Sapphire + Gold-Bühnen-Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-20%] top-[12%] bottom-[12%] rounded-full blur-3xl opacity-55"
        style={{
          background:
            phase === 'revealed'
              ? 'radial-gradient(circle, rgba(37,99,235,0.42) 0%, rgba(245,200,76,0.16) 44%, transparent 72%)'
              : 'radial-gradient(circle, rgba(59,130,246,0.28) 0%, rgba(245,200,76,0.1) 48%, transparent 72%)',
        }}
      />

      {/* Header */}
      <div className="relative z-20 w-full shrink-0">
        <div
          className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] mb-0.5"
          style={{ color: POTY_ACCENT.gold }}
        >
          <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
          {phase === 'revealed'
            ? flipped
              ? 'PLAYER OF THE YEAR · RÜCKSEITE'
              : 'PLAYER OF THE YEAR · SEASON 1'
            : 'KICKBASE LIGA SYSTEM'}
        </div>
        <h2 className="text-[22px] sm:text-[26px] font-black uppercase text-white leading-tight tracking-tight">
          {phase === 'revealed'
            ? `Rating ${wrapped.rating?.score ?? '—'} · ${wrapped.rating?.level || 'Bewertet'}`
            : 'Reiß dein Päckchen auf.'}
        </h2>
      </div>

      {/* Zentrale Bühne mit absoluten Ebenen */}
      <div className="relative flex-1 w-full min-h-[340px] my-1">
        {/* Lichtstrahl + doppelte Gold/Saphir-Hexagon-Schockwelle beim Öffnen */}
        {phase === 'ripping' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Motion.div
              initial={{ opacity: 0, scaleX: 0.18 }}
              animate={{ opacity: 0.95, scaleX: 1.45 }}
              transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-[-8%] w-40"
              style={{ background: POTY_ACCENT.beam }}
            />
            <Motion.svg
              viewBox="0 0 100 100"
              className="w-76 h-76"
              initial={{ scale: 0.32, opacity: 0.95 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            >
              <polygon
                points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5"
                fill="none"
                stroke={POTY_ACCENT.gold}
                strokeWidth="1.8"
              />
              <polygon
                points="50,14 84,32 84,68 50,86 16,68 16,32"
                fill="none"
                stroke="#60a5fa"
                strokeWidth="1.2"
              />
            </Motion.svg>
          </div>
        )}

        {/* EBENE A: ECHTES METALLISCHES FOLIEN-BOOSTER-PÄCKCHEN */}
        <AnimatePresence>
          {phase !== 'revealed' && (
            <Motion.div
              key="foil-pack-layer"
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.18 } }}
              className="absolute inset-0 flex items-center justify-center z-10"
            >
              <div
                className="w-[238px] sm:w-[254px] relative"
                style={{
                  filter:
                    'drop-shadow(0 24px 36px rgba(0, 0, 0, 0.85)) drop-shadow(0 0 24px rgba(59, 130, 246, 0.24))',
                }}
              >
                {/* OBERE GECRIMPTE FOLIEN-AUFREISSLASCHE */}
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
                      ? { x: 145, y: -56, rotate: 18, opacity: 0 }
                      : { x: ripProgress * 24, y: -ripProgress * 9, rotate: ripProgress * 5 }
                  }
                  transition={phase === 'ripping' ? { duration: 0.4, ease: [0.22, 1, 0.36, 1] } : { duration: 0.04 }}
                  className="relative cursor-grab active:cursor-grabbing touch-none overflow-hidden"
                  style={{
                    clipPath: SAWTOOTH_TOP_CLIP,
                    background:
                      'linear-gradient(90deg, #060a17 0%, #14224a 8%, #2e4b94 17%, #7098e6 23%, #b8d3ff 25.5%, #3757a8 30%, #13224e 42%, #192d66 53%, #2b4790 67%, #6f96e4 74%, #c2daff 76.5%, #2f4d98 83%, #14224a 92%, #060a17 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5)',
                  }}
                >
                  {/* Geprägte Crimp-Siegelnaht ganz oben */}
                  <div className="h-[15px] w-full relative" style={FOIL_CRIMP_STYLE}>
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55"
                    />
                  </div>

                  {/* Metallisches Aufreiß-Band */}
                  <div className="relative px-4 pt-2 pb-2.5">
                    {/* Seitliche Folien-Schatten */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(0,0,0,0.42) 0%, transparent 11%, rgba(255,255,255,0.16) 27%, transparent 45%, rgba(255,255,255,0.12) 73%, transparent 89%, rgba(0,0,0,0.42) 100%)',
                      }}
                    />

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-black uppercase tracking-[0.22em]"
                        style={{ color: POTY_ACCENT.goldBright, textShadow: '0 1px 4px rgba(0,0,0,0.75)' }}
                      >
                        AUFREISSEN
                      </span>
                      <Motion.div
                        animate={{ x: [0, 5, 0] }}
                        transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
                        className="inline-flex items-center"
                        style={{ color: POTY_ACCENT.goldBright }}
                      >
                        <ChevronRight size={14} strokeWidth={3} />
                        <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-65" />
                      </Motion.div>
                    </div>

                    {/* Aufreiß-Fortschrittslinie */}
                    <div className="relative z-10 mt-1.5 h-[3px] bg-black/45 rounded-full overflow-hidden">
                      <div
                        className="h-full origin-left rounded-full"
                        style={{
                          transform: `scaleX(${Math.max(0.1, ripProgress)})`,
                          background: 'linear-gradient(90deg, #93c5fd, #fff2b2, #f5c84c)',
                        }}
                      />
                    </div>
                  </div>
                </Motion.div>

                {/* FOLIEN-PERFORATIONSLINIE MIT LINKER & RECHTER AUFREISS-KERBE */}
                <div className="relative h-[6px] w-full flex items-center overflow-visible">
                  {/* Linke & rechte kleine V-Kerbe (echter Booster-Tear-Notch) */}
                  <div
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderLeft: '6px solid #050508',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderRight: '6px solid #050508',
                    }}
                  />
                  <div className="w-full h-[5px] bg-[#060913] flex items-center relative overflow-hidden">
                    <div
                      className="w-full h-[1.5px]"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, rgba(226,238,255,0.8) 0 5px, transparent 5px 9px)',
                        opacity: 0.45 + ripProgress * 0.55,
                      }}
                    />
                    {ripProgress > 0.03 && (
                      <div
                        className="absolute inset-y-0 left-0"
                        style={{
                          width: `${Math.round(ripProgress * 100)}%`,
                          background: 'linear-gradient(90deg, #60a5fa, #fff7d6, #ffffff)',
                          boxShadow: '0 0 12px rgba(255, 245, 200, 0.95)',
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* HAUPTKÖRPER DES METALLISCHEN FOLIEN-PÄCKCHENS */}
                <Motion.div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (phase === 'sealed') {
                      if (gyroState === 'prompt') requestGyroPermission();
                      triggerOpen();
                    }
                  }}
                  animate={phase === 'ripping' ? { y: 40, opacity: 0 } : { y: 0, opacity: 1 }}
                  transition={{ duration: 0.38, ease: 'easeIn' }}
                  className="relative cursor-pointer overflow-hidden"
                  style={{
                    clipPath: SAWTOOTH_BOTTOM_CLIP,
                    // 3D-Zylinder-Folien-Shading mit echten Chrom-/Saphir-Lichtkanten auf den gewölbten Schultern
                    background:
                      'linear-gradient(90deg, #060a17 0%, #14224a 8%, #2e4b94 17%, #7098e6 23%, #b8d3ff 25.5%, #3757a8 30%, #13224e 42%, #192d66 53%, #2b4790 67%, #6f96e4 74%, #c2daff 76.5%, #2f4d98 83%, #14224a 92%, #060a17 100%)',
                    boxShadow:
                      'inset 1.5px 0 0 rgba(255,255,255,0.34), inset -1.5px 0 0 rgba(255,255,255,0.34)',
                  }}
                >
                  {/* Sanfte Abdunklung hinter der zentralen Typo für maximalen Kontrast trotz glänzender Folie */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(5,10,28,0.52) 0%, rgba(5,10,28,0.18) 65%, rgba(2,6,23,0.44) 100%)',
                    }}
                  />

                  {/* Feine horizontale gebürstete Alu-Folien-Mikrostruktur */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.14]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(180deg, rgba(255,255,255,0.35) 0px, transparent 1px, transparent 3px)',
                    }}
                  />

                  {/* Subtile seitliche Press-Kanten (wo Vorder- & Rückfolie verschweißt sind) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-[7px] w-[1px] bg-white/18"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-[7px] w-[1px] bg-white/18"
                  />

                  {/* Realistische Folien-Falten & Knitter-Lichtkanten */}
                  <FoilCrinkleOverlay idPrefix={foilUid} />

                  {/* Irideszenter holografischer Folien-Glanz-Sweep */}
                  <Motion.div
                    aria-hidden="true"
                    animate={{ x: ['-150%', '230%'] }}
                    transition={{ duration: 3.1, repeat: Infinity, repeatDelay: 1.1, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 w-28"
                    style={{
                      background:
                        'linear-gradient(108deg, transparent 12%, rgba(147,197,253,0.16) 32%, rgba(255,255,255,0.34) 48%, rgba(255,230,148,0.24) 60%, rgba(192,132,252,0.14) 72%, transparent 88%)',
                    }}
                  />

                  {/* Inhalt auf der Folie */}
                  <div className="relative z-10 px-5 pt-5 pb-4 flex flex-col items-center justify-between min-h-[258px]">
                    {/* Subtiles geprägtes Hexagon-Emblem hinter dem Logo */}
                    <svg
                      viewBox="0 0 200 220"
                      className="absolute inset-0 w-full h-full opacity-[0.22] pointer-events-none"
                    >
                      <polygon
                        points="100,26 164,63 164,137 100,174 36,137 36,63"
                        fill="none"
                        stroke="#fff2b2"
                        strokeWidth="1.2"
                      />
                      <polygon
                        points="100,42 150,71 150,129 100,158 50,129 50,71"
                        fill="none"
                        stroke="#bfdbfe"
                        strokeWidth="0.7"
                      />
                    </svg>

                    {/* Top Eyebrow */}
                    <div className="relative z-10 text-[8.5px] font-black uppercase tracking-[0.28em] text-blue-100/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                      HINRUNDE WRAPPED · 26/27
                    </div>

                    {/* Zentrales Kickbase Liga System Branding */}
                    <div className="relative z-10 my-2 flex flex-col items-center">
                      <div className="relative mb-2.5 flex items-center justify-center">
                        <div className="absolute inset-[-10px] rounded-full bg-blue-400/25 blur-xl" />
                        <img
                          src={ligaLogo}
                          alt="Kickbase Liga System"
                          className="relative w-20 h-20 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.75)]"
                        />
                      </div>

                      <div
                        className="text-[19px] font-black uppercase tracking-[0.14em] leading-none"
                        style={{
                          background: 'linear-gradient(180deg, #ffffff 0%, #dbeafe 55%, #93c5fd 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))',
                        }}
                      >
                        KICKBASE
                      </div>
                      <div
                        className="text-[14px] font-black uppercase tracking-[0.24em] mt-1 leading-none"
                        style={{
                          background: 'linear-gradient(180deg, #fff8d6 0%, #f5c84c 58%, #b97d10 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.9))',
                        }}
                      >
                        LIGA SYSTEM
                      </div>

                      <div
                        className="mt-2.5 px-2.5 py-0.5 rounded-full border border-white/20 bg-black/35 text-[8px] font-black uppercase tracking-[0.24em] text-blue-100/90 backdrop-blur-[2px]"
                      >
                        SEASON 1 · COLLECTOR PACK
                      </div>
                    </div>

                    {/* Untere Info-Zeile über der Crimp-Naht */}
                    <div className="relative z-10 w-full pt-2.5 border-t border-white/15 flex items-center justify-between text-[8.5px] font-black uppercase tracking-[0.18em] text-blue-100/75">
                      <span>{wrapped.leagueName}</span>
                      <span>ST 1–14</span>
                    </div>
                  </div>

                  {/* Geprägte Crimp-Siegelnaht ganz unten */}
                  <div className="relative z-10 h-[16px] w-full" style={FOIL_CRIMP_STYLE}>
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[1.5px] bg-black/55"
                    />
                  </div>
                </Motion.div>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* EBENE B: INTERAKTIVE 3D PLAYER-OF-THE-YEAR KARTE (DRAG = 3D-TILT, TAP = FLIP!) */}
        {phase === 'revealed' && (
          <Motion.div
            key="revealed-3d-stage"
            initial={{ opacity: 0, y: 26, scale: 0.84 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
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
                {/* VORDERSEITE: Exklusive Player-of-the-Year FifaManagerCard */}
                <div
                  className="relative"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'translateZ(1px)',
                  }}
                >
                  {wrapped.rating ? (
                    <FifaManagerCard rating={wrapped.rating} variant="poty" />
                  ) : (
                    <div className="p-8 bg-[#0b1538] border border-amber-400/40">
                      <Shield size={36} className="text-amber-400 mx-auto mb-2" />
                      <div className="text-sm font-bold text-white">Noch kein Rating</div>
                    </div>
                  )}
                  {/* Dynamischer 3D-Neigungs-Glanz exakt in der Oktagon-Kontur der POTY-Karte */}
                  <div
                    ref={glareRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 inset-y-2 opacity-0 mix-blend-screen transition-opacity duration-75"
                    style={{
                      clipPath:
                        'polygon(15.9% 4.9%, 84.1% 4.9%, 92.9% 11%, 92.9% 84.9%, 78.2% 95.1%, 21.8% 95.1%, 7.1% 84.9%, 7.1% 11%)',
                    }}
                  />
                </div>

                {/* RÜCKSEITE: Passende POTY-Rückseite mit reinen Saison-Zahlen */}
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(1px)',
                  }}
                >
                  <PotyCardBackFace wrapped={wrapped} />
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
          <p className="text-[10px] font-black uppercase tracking-[0.22em] py-2" style={{ color: POTY_ACCENT.gold }}>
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
