import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import {
  RotateCcw,
  ChevronRight,
  Shield,
  Share,
  Check,
  ArrowLeftRight,
  Layers,
} from '../ui/icons';
import FifaManagerCard from '../ui/FifaManagerCard';
import { useAuth } from '../AuthContext';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import { formatMoneyShort } from './wrappedData';
import { shareOrDownloadWrappedPoster } from './wrappedCanvasExport';
import PotyCardBackFace from './PotyCardBackFace';
import {
  buildPotyCardId,
  buildSavedPotyCard,
  formatShortPokalLabel,
  resolveUserAlbumCards,
  saveCardToAlbum,
} from '../cardAlbum';

// ============================================================================
// Finale: 60fps-optimiertes Folien-Booster-Pack ("Kickbase Liga System") +
//         3D-drehbare & wendbare minimalistische Player-of-the-Year-Karte
//         inkl. exklusivem "Im Sammelalbum speichern"-Button.
// ============================================================================

// Gezackte Siegel-Silhouetten oben & unten (wie echte Collector-Folienpacks)
const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

const POTY_ACCENT = {
  gold: '#f0c24b',
  goldBright: '#fff2b2',
  beam:
    'linear-gradient(180deg, rgba(37,99,235,0) 0%, rgba(59,130,246,0.45) 30%, rgba(240,194,75,0.75) 50%, rgba(255,244,196,0.9) 56%, rgba(59,130,246,0.38) 74%, rgba(37,99,235,0) 100%)',
};

// Geprägte vertikale Siegel-Riffelung (Crimp-Muster echter Alu-/Mylar-Booster-Tüten)
const FOIL_CRIMP_STYLE = {
  backgroundImage: [
    'repeating-linear-gradient(90deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(191,219,254,0.2) 3.5px, rgba(191,219,254,0.2) 5px)',
    'linear-gradient(90deg, #0c1326 0%, #2b4482 14%, #7da2e8 24%, #dbeafe 28%, #28407a 37%, #14224a 50%, #2a4380 64%, #88aef0 74%, #e0ecff 78%, #243970 88%, #0a1020 100%)',
  ].join(', '),
};

const FOIL_BASE_GRADIENT =
  'linear-gradient(90deg, #060a17 0%, #14224a 8%, #2e4b94 17%, #7098e6 23%, #b8d3ff 25.5%, #3757a8 30%, #13224e 42%, #192d66 53%, #2b4790 67%, #6f96e4 74%, #c2daff 76.5%, #2f4d98 83%, #14224a 92%, #060a17 100%)';

// Leichtgewichtiges statisches Folien-Knick-Overlay (GPU-gecacht, 0 Re-Renders)
const FoilCrinkleOverlay = React.memo(function FoilCrinkleOverlay({ idPrefix }) {
  return (
    <svg
      viewBox="0 0 240 310"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      <defs>
        <linearGradient id={`${idPrefix}-c1`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.26" />
          <stop offset="50%" stopColor="#dbeafe" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-c2`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff4cc" stopOpacity="0.22" />
          <stop offset="45%" stopColor="#93c5fd" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points="0,0 80,0 28,68 0,44" fill={`url(#${idPrefix}-c1)`} />
      <polygon points="240,0 158,0 208,64 240,36" fill={`url(#${idPrefix}-c2)`} />
      <polygon points="0,310 0,242 46,270 84,310" fill={`url(#${idPrefix}-c2)`} />
      <polygon points="240,310 240,236 188,272 150,310" fill={`url(#${idPrefix}-c1)`} />
      <polygon points="56,0 74,0 64,44 44,32" fill="#ffffff" opacity="0.13" />
      <polygon points="166,0 184,0 194,36 174,46" fill="#dbeafe" opacity="0.13" />
      <polygon points="0,88 98,122 26,158 0,138" fill="#ffffff" opacity="0.07" />
      <polygon points="240,124 144,166 214,208 240,188" fill="#dbeafe" opacity="0.08" />
      <path d="M 6,14 Q 28,36 46,68" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" fill="none" />
      <path d="M 234,16 Q 210,40 194,72" stroke="#fff3c4" strokeOpacity="0.28" strokeWidth="1" fill="none" />
      <path d="M 8,292 Q 36,266 64,254" stroke="#dbeafe" strokeOpacity="0.24" strokeWidth="0.9" fill="none" />
      <path d="M 232,290 Q 204,266 180,252" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="0.9" fill="none" />
    </svg>
  );
});

export default function ManagerPackReveal({ wrapped, onReplay, onClose }) {
  const { user, profile, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const managerImages = useManagerImages();
  const foilUid = useId().replace(/[:]/g, '');

  // phase: 'sealed' | 'ripping' | 'revealed'
  const [phase, setPhase] = useState('sealed');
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
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);

  // DOM-Refs für komplett ruckelfreie 60/120fps-Gesten (0 React Re-Renders beim Ziehen!)
  const stripRef = useRef(null);
  const barRef = useRef(null);
  const perfGlowRef = useRef(null);
  const tiltRef = useRef(null);
  const glareRef = useRef(null);
  const ripProgressRef = useRef(0);
  const packDragRef = useRef({ active: false, startX: 0, moved: false });
  const cardDragRef = useRef({ active: false, startX: 0, startY: 0, moved: false });
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });
  const gyroBaseRef = useRef(null);
  const accelBaseRef = useRef(null);

  const cardId = useMemo(() => buildPotyCardId(wrapped.id), [wrapped.id]);
  const isAlreadyInAlbum = useMemo(() => {
    if (savedLocally) return true;
    const cards = resolveUserAlbumCards(profile, user?.uid);
    return cards.some((c) => c.id === cardId);
  }, [savedLocally, profile, user?.uid, cardId]);

  const backStats = useMemo(() => {
    const tradingProfit =
      wrapped.transfers?.weightedProfit != null
        ? formatMoneyShort(wrapped.transfers.weightedProfit, { signed: true }).replace(' €', '')
        : `${wrapped.transfers?.totalCount ?? 0} Deals`;
    const wert = wrapped.estimatedBudgetNum
      ? formatMoneyShort(wrapped.estimatedBudgetNum).replace(' €', '')
      : '—';
    return {
      name: wrapped.name,
      rank: wrapped.rank,
      points: wrapped.points,
      pokalLabel: formatShortPokalLabel(wrapped.pokal),
      wert,
      tradingProfit,
    };
  }, [wrapped]);

  // iOS Safari / PWA erlaubt requestPermission() AUSSCHLIESSLICH direkt im onClick!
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

  // Direkte GPU-Aktualisierung der Aufreißlasche ohne React Re-Render
  const applyRipVisuals = useCallback((p, smoothReset = false) => {
    ripProgressRef.current = p;
    if (stripRef.current) {
      stripRef.current.style.transition = smoothReset
        ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      stripRef.current.style.transform = `translate3d(${(p * 26).toFixed(1)}px, ${(-p * 9).toFixed(1)}px, 0) rotate(${(p * 5).toFixed(2)}deg)`;
    }
    if (barRef.current) {
      barRef.current.style.transition = smoothReset ? 'transform 220ms ease-out' : 'none';
      barRef.current.style.transform = `scaleX(${Math.max(0.1, p).toFixed(3)})`;
    }
    if (perfGlowRef.current) {
      perfGlowRef.current.style.transition = smoothReset ? 'transform 220ms ease-out, opacity 220ms ease-out' : 'none';
      perfGlowRef.current.style.transform = `scaleX(${p.toFixed(3)})`;
      perfGlowRef.current.style.opacity = p > 0.02 ? '1' : '0';
    }
  }, []);

  // 60fps GPU-Tilt-Loop + dynamischer Lichtglanz direkt auf DOM-Refs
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
        const intensity = Math.min(0.4, (Math.hypot(cur.x, cur.y) / 26) * 0.38);
        glareRef.current.style.opacity = intensity.toFixed(3);
        glareRef.current.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,246,204,0.68) 0%, rgba(147,197,253,0.24) 28%, transparent 60%)`;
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

  const triggerOpen = useCallback(() => {
    if (phase !== 'sealed') return;
    applyRipVisuals(1, false);
    setPhase('ripping');
    window.setTimeout(() => {
      setPhase('revealed');
    }, 440);
  }, [phase, applyRipVisuals]);

  // --- Pack-Tear-Strip Gesten (0 React Re-Renders beim Ziehen!) ---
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
    const next = Math.max(0, Math.min(1, dx / (width * 0.65)));
    applyRipVisuals(next, false);
    if (next >= 0.58) {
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
    else if (ripProgressRef.current < 0.58) applyRipVisuals(0, true);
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

  const handleSaveToAlbum = async (e) => {
    e.stopPropagation();
    if (savingAlbum || !wrapped.rating) return;
    if (isAlreadyInAlbum) {
      onClose?.();
      navigate('/account/album');
      return;
    }
    const card = buildSavedPotyCard(wrapped);
    if (!card) return;
    setSavingAlbum(true);
    try {
      const res = await saveCardToAlbum({
        uid: user?.uid,
        profile,
        card,
        isFirebaseConfigured,
      });
      if (res.ok) {
        setSavedLocally(true);
      }
    } finally {
      setSavingAlbum(false);
    }
  };

  return (
    <div
      data-story-interactive="true"
      className="h-full relative flex flex-col items-center justify-between py-1 text-center select-none"
    >
      {/* Leichtgewichtige statische Radial-Aura (ohne teuren CSS-blur-Filter!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-10%]"
        style={{
          background:
            phase === 'revealed'
              ? 'radial-gradient(circle at 50% 48%, rgba(37,99,235,0.28) 0%, rgba(240,194,75,0.12) 32%, transparent 66%)'
              : 'radial-gradient(circle at 50% 48%, rgba(59,130,246,0.22) 0%, rgba(240,194,75,0.06) 36%, transparent 66%)',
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

      {/* Zentrale Bühne mit absoluten GPU-Ebenen */}
      <div className="relative flex-1 w-full min-h-[330px] my-1">
        {/* Lichtstrahl + Hexagon-Schockwelle beim Öffnen (reine GPU-Transforms) */}
        {phase === 'ripping' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Motion.div
              initial={{ opacity: 0, scaleX: 0.25 }}
              animate={{ opacity: [0, 0.95, 0], scaleX: [0.25, 1.35, 1.5] }}
              transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-[-6%] w-36 will-change-transform"
              style={{ background: POTY_ACCENT.beam }}
            />
            <Motion.svg
              viewBox="0 0 100 100"
              className="w-72 h-72 will-change-transform"
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 1.45, opacity: 0 }}
              transition={{ duration: 0.44, ease: 'easeOut' }}
            >
              <polygon
                points="50,4 92,27 92,73 50,96 8,73 8,27"
                fill="none"
                stroke={POTY_ACCENT.gold}
                strokeWidth="1.6"
              />
            </Motion.svg>
          </div>
        )}

        {/* EBENE A: ECHTES METALLISCHES FOLIEN-BOOSTER-PÄCKCHEN (60fps GPU-optimiert) */}
        {phase !== 'revealed' && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div
              className="w-[238px] sm:w-[254px] relative"
              style={{
                boxShadow: '0 26px 46px -14px rgba(0, 0, 0, 0.88)',
              }}
            >
              {/* OBERE GECRIMPTE FOLIEN-AUFREISSLASCHE */}
              <div
                ref={stripRef}
                onPointerDown={onStripPointerDown}
                onPointerMove={onStripPointerMove}
                onPointerUp={onStripPointerUp}
                onPointerCancel={() => {
                  packDragRef.current.active = false;
                  if (phase === 'sealed') applyRipVisuals(0, true);
                }}
                className="relative cursor-grab active:cursor-grabbing touch-none overflow-hidden will-change-transform"
                style={{
                  clipPath: SAWTOOTH_TOP_CLIP,
                  background: FOIL_BASE_GRADIENT,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.48)',
                  ...(phase === 'ripping'
                    ? {
                        transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease-out',
                        transform: 'translate3d(140px, -54px, 0) rotate(17deg)',
                        opacity: 0,
                      }
                    : null),
                }}
              >
                {/* Geprägte Crimp-Siegelnaht oben */}
                <div className="h-[15px] w-full relative" style={FOIL_CRIMP_STYLE}>
                  <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55" />
                </div>

                {/* Metallisches Aufreiß-Band */}
                <div className="relative px-4 pt-2 pb-2.5">
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-black uppercase tracking-[0.22em]"
                      style={{ color: POTY_ACCENT.goldBright, textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
                    >
                      AUFREISSEN
                    </span>
                    <span className="inline-flex items-center" style={{ color: POTY_ACCENT.goldBright }}>
                      <ChevronRight size={14} strokeWidth={3} />
                      <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-65" />
                    </span>
                  </div>

                  {/* Fortschrittslinie (DOM-Ref driven) */}
                  <div className="relative z-10 mt-1.5 h-[3px] bg-black/45 rounded-full overflow-hidden">
                    <div
                      ref={barRef}
                      className="h-full w-full origin-left rounded-full will-change-transform"
                      style={{
                        transform: 'scaleX(0.1)',
                        background: 'linear-gradient(90deg, #93c5fd, #fff2b2, #f0c24b)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* FOLIEN-PERFORATIONSLINIE MIT LINKER & RECHTER AUFREISS-KERBE */}
              <div className="relative h-[6px] w-full flex items-center overflow-visible">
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
                    className="w-full h-[1.5px] opacity-65"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, rgba(226,238,255,0.82) 0 5px, transparent 5px 9px)',
                    }}
                  />
                  <div
                    ref={perfGlowRef}
                    className="absolute inset-0 origin-left will-change-transform"
                    style={{
                      transform: 'scaleX(0)',
                      opacity: 0,
                      background: 'linear-gradient(90deg, #60a5fa, #fff7d6, #ffffff)',
                    }}
                  />
                </div>
              </div>

              {/* HAUPTKÖRPER DES METALLISCHEN FOLIEN-PÄCKCHENS */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (phase === 'sealed') {
                    if (gyroState === 'prompt') requestGyroPermission();
                    triggerOpen();
                  }
                }}
                className="relative cursor-pointer overflow-hidden will-change-transform"
                style={{
                  clipPath: SAWTOOTH_BOTTOM_CLIP,
                  background: FOIL_BASE_GRADIENT,
                  boxShadow:
                    'inset 1.5px 0 0 rgba(255,255,255,0.34), inset -1.5px 0 0 rgba(255,255,255,0.34)',
                  ...(phase === 'ripping'
                    ? {
                        transition: 'transform 340ms ease-in, opacity 320ms ease-in',
                        transform: 'translate3d(0, 38px, 0) scale(0.96)',
                        opacity: 0,
                      }
                    : null),
                }}
              >
                {/* Kontrast-Vignette hinter der zentralen Typo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(5,10,28,0.52) 0%, rgba(5,10,28,0.18) 65%, rgba(2,6,23,0.44) 100%)',
                  }}
                />

                {/* Seitliche Press-Kanten */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[7px] w-[1px] bg-white/18" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-[7px] w-[1px] bg-white/18" />

                {/* Realistische Folien-Falten */}
                <FoilCrinkleOverlay idPrefix={foilUid} />

                {/* Reiner CSS-GPU-Folien-Glanz-Sweep (0 JS-Thread-Last!) */}
                <div
                  aria-hidden="true"
                  className="kb-foil-sweep pointer-events-none absolute inset-y-0 left-0 w-28"
                  style={{
                    background:
                      'linear-gradient(108deg, transparent 12%, rgba(147,197,253,0.16) 32%, rgba(255,255,255,0.32) 48%, rgba(255,230,148,0.22) 60%, rgba(192,132,252,0.12) 72%, transparent 88%)',
                  }}
                />

                {/* Inhalt auf der Folie */}
                <div className="relative z-10 px-5 pt-5 pb-4 flex flex-col items-center justify-between min-h-[256px]">
                  <div className="text-[8.5px] font-black uppercase tracking-[0.28em] text-blue-100/85">
                    SEASON 1 WRAPPED · 26/27
                  </div>

                  {/* Zentrales Kickbase Liga System Branding */}
                  <div className="my-2 flex flex-col items-center">
                    <img
                      src={ligaLogo}
                      alt="Kickbase Liga System"
                      className="w-20 h-20 object-contain mb-2.5"
                    />

                    <div
                      className="text-[19px] font-black uppercase tracking-[0.14em] leading-none"
                      style={{
                        background: 'linear-gradient(180deg, #ffffff 0%, #dbeafe 55%, #93c5fd 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      KICKBASE
                    </div>
                    <div
                      className="text-[14px] font-black uppercase tracking-[0.24em] mt-1 leading-none"
                      style={{
                        background: 'linear-gradient(180deg, #fff8d6 0%, #f0c24b 58%, #b97d10 100%)',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }}
                    >
                      LIGA SYSTEM
                    </div>

                    <div className="mt-2.5 px-2.5 py-0.5 rounded-full border border-white/20 bg-black/45 text-[8px] font-black uppercase tracking-[0.24em] text-blue-100/90">
                      SEASON 1 · COLLECTOR PACK
                    </div>
                  </div>

                  {/* Untere Info-Zeile */}
                  <div className="w-full pt-2.5 border-t border-white/15 flex items-center justify-between text-[8.5px] font-black uppercase tracking-[0.18em] text-blue-100/80">
                    <span>{wrapped.leagueName}</span>
                    <span>ST 1–14</span>
                  </div>
                </div>

                {/* Geprägte Crimp-Siegelnaht unten */}
                <div className="relative z-10 h-[16px] w-full" style={FOIL_CRIMP_STYLE}>
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[1.5px] bg-black/55" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* EBENE B: INTERAKTIVE 3D PLAYER-OF-THE-YEAR KARTE */}
        {phase === 'revealed' && (
          <Motion.div
            key="revealed-3d-stage"
            initial={{ opacity: 0, y: 20, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex items-center justify-center z-20 will-change-transform"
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
              className="w-full max-w-[258px] sm:max-w-[274px] cursor-grab active:cursor-grabbing touch-none will-change-transform"
              style={{ transformStyle: 'preserve-3d' }}
            >
              <Motion.div
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-full"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* VORDERSEITE: Minimalistische Player-of-the-Year FifaManagerCard */}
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
                  {/* Dynamischer 3D-Neigungs-Glanz exakt in der Oktagon-Kontur */}
                  <div
                    ref={glareRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 inset-y-2 opacity-0 mix-blend-screen"
                    style={{
                      clipPath:
                        'polygon(15.9% 4.9%, 84.1% 4.9%, 92.9% 11%, 92.9% 84.9%, 78.2% 95.1%, 21.8% 95.1%, 7.1% 84.9%, 7.1% 11%)',
                    }}
                  />
                </div>

                {/* RÜCKSEITE: Minimalistische POTY-Rückseite */}
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(1px)',
                  }}
                >
                  <PotyCardBackFace {...backStats} />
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
                  className="px-2.5 py-1 bg-[#f0c24b]/20 border border-[#f0c24b]/60 text-[#f0c24b] hover:bg-[#f0c24b]/30 rounded text-[9px] font-black tracking-widest cursor-pointer"
                >
                  3D-Sensor an
                </button>
              )}
            </div>

            {/* Exklusiver Sammelalbum-Speichern-Button (nur hier im Wrapped!) */}
            {wrapped.rating && (
              <button
                type="button"
                onClick={handleSaveToAlbum}
                disabled={savingAlbum}
                className={`oct-sm w-full py-2.5 px-3 text-[10.5px] font-black uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  isAlreadyInAlbum
                    ? 'bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25'
                    : 'oct-bd-none text-[#071130] hover:brightness-110'
                }`}
                style={
                  isAlreadyInAlbum
                    ? undefined
                    : { background: 'linear-gradient(90deg, #fae084 0%, #f0c24b 50%, #e5b235 100%)' }
                }
              >
                {isAlreadyInAlbum ? (
                  <>
                    <Check size={13} strokeWidth={3} />
                    <span>Im Sammelalbum gespeichert · Album öffnen</span>
                  </>
                ) : (
                  <>
                    <Layers size={13} />
                    <span>{savingAlbum ? 'Speichere…' : 'Im Sammelalbum speichern'}</span>
                  </>
                )}
              </button>
            )}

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
