import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { ChevronRight, Layers, Sparkles, X } from '../ui/icons';
import ligaLogo from '../assets/logo.png';
import TradingCard, { TradingCardBack } from './TradingCard';
import { CARD_RARITY_META } from './tcgConfig';
import {
  isTcgSoundMuted,
  playCardFlipSound,
  playCardSwipeSound,
  playFoilRipSound,
  setTcgSoundMuted,
  triggerHaptic,
} from './tcgAudio';

// ============================================================================
// Premium 60fps Folien-Booster-Erlebnis (Pokémon TCG Pocket / FUT-Feeling)
//  - Akt 1: Lebendiges 3D-Folien-Pack mit Tilt-Glanz & natürlichem Aufreiß-Schnitt
//    (Wischen über die Naht ODER 1 Tap -> echte rAF-Beschleunigungs-Animation!)
//  - Akt 2: Nahtloser Übergang – Kappe fliegt weg, Lichtstrahl & Funken zünden,
//    der echte Kartenstapel gleitet DIREKT aus der offenen Folien-Hülle hoch!
//  - Akt 3: Greifbarer 3D-Kartenstapel mit Seltenheits-Spannung, gehobenem
//    3D-Bogen-Flip + Glanz-Sweep, Hit-Partikeln & Swipe-to-Next ohne Flackern!
//  - Akt 4: Staggered Ausbeute-Übersicht + 1-Tap "Noch 1 Pack öffnen"-Loop!
// ============================================================================

const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

// 14 deterministische Burst-Partikel (0 Randomness im Render!)
const BURST_PARTICLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0.12 : -0.08);
  const dist = 110 + (i % 3) * 34;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 1.15,
    size: i % 3 === 0 ? 7 : i % 2 === 0 ? 5 : 4,
    rot: (i * 47) % 180,
    delay: (i % 4) * 0.025,
  };
});

const SoundToggleIcon = ({ muted }) => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="3,7.5 6.8,7.5 11,4 11,16 6.8,12.5 3,12.5" fill="currentColor" fillOpacity="0.22" />
    {muted ? (
      <>
        <line x1="14" y1="7.5" x2="18" y2="12.5" />
        <line x1="18" y1="7.5" x2="14" y2="12.5" />
      </>
    ) : (
      <>
        <path d="M13.8 7.2a4 4 0 0 1 0 5.6" />
        <path d="M16.1 4.9a7.2 7.2 0 0 1 0 10.2" opacity="0.65" />
      </>
    )}
  </svg>
);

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
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="50%" stopColor="#dbeafe" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-c2`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff4cc" stopOpacity="0.2" />
          <stop offset="45%" stopColor="#93c5fd" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points="0,0 80,0 28,68 0,44" fill={`url(#${idPrefix}-c1)`} />
      <polygon points="240,0 158,0 208,64 240,36" fill={`url(#${idPrefix}-c2)`} />
      <polygon points="0,310 0,242 46,270 84,310" fill={`url(#${idPrefix}-c2)`} />
      <polygon points="240,310 240,236 188,272 150,310" fill={`url(#${idPrefix}-c1)`} />
      <path d="M 6,14 Q 28,36 46,68" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" fill="none" />
      <path d="M 234,16 Q 210,40 194,72" stroke="#fff3c4" strokeOpacity="0.26" strokeWidth="1" fill="none" />
      <path d="M 8,292 Q 36,266 64,254" stroke="#dbeafe" strokeOpacity="0.22" strokeWidth="0.9" fill="none" />
      <path d="M 232,290 Q 204,266 180,252" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="0.9" fill="none" />
    </svg>
  );
});

// Kompaktes Mini-Folien-Päckchen für die Store-Liste
export function FoilPackVisual({ pack, compact = false }) {
  const accent = pack.accent || '#ff5c3e';
  return (
    <div
      className={`relative select-none ${compact ? 'w-[76px] h-[106px]' : 'w-[228px] h-[318px]'}`}
      style={{
        filter: compact
          ? 'drop-shadow(0 8px 14px rgba(0,0,0,0.45))'
          : `drop-shadow(0 24px 48px rgba(0,0,0,0.75)) drop-shadow(0 0 28px ${accent}44)`,
      }}
    >
      <div
        className="w-full relative overflow-hidden"
        style={{
          height: compact ? 13 : 28,
          clipPath: SAWTOOTH_TOP_CLIP,
          backgroundImage: [
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.42) 0px, rgba(255,255,255,0.42) 1.5px, rgba(3,7,18,0.62) 1.5px, rgba(3,7,18,0.62) 3.5px)',
            pack.foilGradient,
          ].join(', '),
        }}
      />
      <div
        className="w-full relative overflow-hidden flex flex-col items-center justify-between text-center"
        style={{
          height: compact ? 82 : 264,
          background: pack.foilGradient,
          borderTop: `1px solid ${accent}88`,
          borderBottom: `1px solid ${accent}66`,
          padding: compact ? '6px 4px' : '22px 16px',
        }}
      >
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
          style={{
            background:
              'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.42) 48%, rgba(255,255,255,0.12) 60%, transparent 82%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center my-auto">
          <div
            className="rounded-full blur-xl absolute inset-0 pointer-events-none"
            style={{ backgroundColor: `${accent}44` }}
          />
          <img
            src={ligaLogo}
            alt=""
            className={`relative object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] ${
              compact ? 'w-9 h-9' : 'w-24 h-24'
            }`}
          />
        </div>
        <div
          className="relative z-10 text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm leading-none"
          style={{ backgroundColor: 'rgba(7,8,13,0.78)', color: accent }}
        >
          {pack.cardCount}×
        </div>
      </div>
      <div
        className="w-full relative overflow-hidden"
        style={{
          height: compact ? 11 : 26,
          clipPath: SAWTOOTH_BOTTOM_CLIP,
          backgroundImage: [
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.4) 0px, rgba(255,255,255,0.4) 1.5px, rgba(3,7,18,0.62) 1.5px, rgba(3,7,18,0.62) 3.5px)',
            pack.foilGradient,
          ].join(', '),
        }}
      />
    </div>
  );
}

function getRarityTier(item) {
  if (!item) return 'standard';
  if (item.card.type === 'trophy') return 'trophy';
  if (item.isHolo) return 'holo';
  if (item.card.type === 'manager') return 'manager';
  if (item.card.type === 'crest') return 'crest';
  if (item.card.type === 'star') return 'star';
  return 'standard';
}

function getHitCallout(item) {
  if (!item) return null;
  if (item.card.type === 'trophy') return { label: 'MYTHIC TROPHÄE!', color: '#f4c542' };
  if (item.isHoloUpgrade) return { label: 'PRISM HOLO UPGRADE!', color: '#38bdf8' };
  if (item.isHolo) return { label: 'PRISM HOLO!', color: '#e879f9' };
  if (item.card.type === 'manager') return { label: 'MANAGER PRISM!', color: '#ff5c3e' };
  if (item.card.type === 'crest') return { label: 'VEREINSWAPPEN!', color: '#38bdf8' };
  if (item.card.type === 'star') return { label: 'STAR CHROME!', color: '#cbd5e1' };
  return null;
}

function getBadgeText(item) {
  if (item.isHoloUpgrade) return 'HOLO-UPGRADE!';
  if (item.isNew && item.isHolo) return 'NEU · HOLO!';
  if (item.isNew) return 'NEU';
  return 'DOPPELT';
}

const cardStackVariants = {
  enter: (fromEmergence) => ({
    opacity: fromEmergence ? 1 : 0.92,
    scale: fromEmergence ? 0.96 : 0.94,
    y: fromEmergence ? 18 : 12,
  }),
  center: {
    opacity: 1,
    scale: 1,
    y: 0,
    x: 0,
    rotate: 0,
    transition: { type: 'spring', stiffness: 360, damping: 28, mass: 0.85 },
  },
  exit: (dir) => ({
    opacity: 0,
    x: (dir >= 0 ? 1 : -1) * 280,
    y: 26,
    rotate: (dir >= 0 ? 1 : -1) * 16,
    scale: 0.88,
    transition: { duration: 0.28, ease: [0.32, 0, 0.67, 0] },
  }),
};

// ============================================================================
// Eigenständige aktive Karte auf dem Stapel (hält eigenen Flip-Latch,
// sodass eine weggewischte Karte NIEMALS rückwärts zurückklappt!)
// ============================================================================
function ActiveRevealCard({
  item,
  accent,
  flipped,
  onFlip,
  onDismiss,
  fromEmergence = false,
}) {
  const everFlippedRef = useRef(false);
  if (flipped) everFlippedRef.current = true;
  const displayFlipped = flipped || everFlippedRef.current;

  const tier = getRarityTier(item);
  const isBigHit = tier === 'trophy' || tier === 'holo' || tier === 'manager' || tier === 'crest';
  const isStarHit = isBigHit || tier === 'star';
  const hitColor =
    tier === 'holo' ? '#38bdf8' : tier === 'trophy' ? '#f4c542' : item.card.accent || accent;

  const cardShellRef = useRef(null);
  const swipeRef = useRef({ active: false, startX: 0, startY: 0, dx: 0, moved: false });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [showBurst, setShowBurst] = useState(false);

  useEffect(() => {
    if (displayFlipped && isStarHit) {
      setShowBurst(true);
      const t = window.setTimeout(() => setShowBurst(false), 900);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [displayFlipped, isStarHit]);

  const onPointerDown = (e) => {
    swipeRef.current = { active: true, startX: e.clientX, startY: e.clientY, dx: 0, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!swipeRef.current.active) {
      // Desktop-Hover 3D-Tilt auf der aufgedeckten Karte
      if (displayFlipped && e.pointerType !== 'touch' && cardShellRef.current) {
        const rect = cardShellRef.current.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -ny * 14, ry: nx * 16 });
      }
      return;
    }

    const dx = e.clientX - swipeRef.current.startX;
    const dy = e.clientY - swipeRef.current.startY;
    if (Math.hypot(dx, dy) > 8) swipeRef.current.moved = true;
    swipeRef.current.dx = dx;

    if (displayFlipped && cardShellRef.current) {
      // Direkte 60fps-Hand-Physik beim Wegwischen der aufgedeckten Karte
      const rot = Math.max(-18, Math.min(18, dx * 0.08));
      const liftY = Math.min(16, Math.abs(dx) * 0.06);
      const fade = Math.max(0.45, 1 - Math.abs(dx) / 360);
      cardShellRef.current.style.transition = 'none';
      cardShellRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      cardShellRef.current.style.opacity = fade.toFixed(3);
    }
  };

  const resetSwipeDom = () => {
    if (!cardShellRef.current) return;
    cardShellRef.current.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out';
    cardShellRef.current.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
    cardShellRef.current.style.opacity = '1';
  };

  const onPointerUp = () => {
    if (!swipeRef.current.active) return;
    const { dx, moved } = swipeRef.current;
    swipeRef.current.active = false;

    if (!displayFlipped) {
      // Sowohl Tap als auch leichtes Wischen auf der Rückseite dreht die Karte flüssig um!
      onFlip();
      return;
    }

    if (Math.abs(dx) > 58) {
      onDismiss(dx >= 0 ? 1 : -1);
      return;
    }

    resetSwipeDom();
    if (!moved) {
      onDismiss(-1);
    }
  };

  return (
    <Motion.div
      variants={cardStackVariants}
      initial={cardStackVariants.enter(fromEmergence)}
      animate="center"
      exit="exit"
      className="relative w-[248px] sm:w-[278px] touch-none select-none cursor-pointer z-20"
    >
      {/* Hintergrund-Aura (baut Spannung auf vor dem Flip, blüht beim Hit voll auf!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full blur-3xl transition-all duration-500"
        style={{
          background:
            tier === 'holo'
              ? 'radial-gradient(circle, rgba(253,224,71,0.55) 0%, rgba(56,189,248,0.45) 45%, rgba(232,121,249,0.35) 75%, transparent 100%)'
              : `radial-gradient(circle, ${hitColor}aa 0%, ${hitColor}22 60%, transparent 100%)`,
          opacity: displayFlipped ? (isBigHit ? 0.72 : isStarHit ? 0.45 : 0.22) : isBigHit ? 0.42 : 0.16,
          transform: displayFlipped && isBigHit ? 'scale(1.16)' : 'scale(0.95)',
        }}
      />

      {/* Hit-Partikel-Explosion beim Aufdecken einer seltenen Karte */}
      {showBurst && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-30 overflow-visible"
        >
          {/* Schneller Lichtring */}
          <Motion.div
            initial={{ scale: 0.45, opacity: 0.95 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-52 h-52 rounded-full border-2"
            style={{
              borderColor: hitColor,
              boxShadow: `0 0 36px ${hitColor}`,
            }}
          />
          {BURST_PARTICLES.map((pt) => (
            <Motion.span
              key={pt.id}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
              animate={{
                x: pt.x,
                y: pt.y,
                scale: [0, 1.25, 0],
                opacity: [1, 1, 0],
                rotate: pt.rot + 120,
              }}
              transition={{ duration: 0.72, delay: pt.delay, ease: [0.16, 1, 0.3, 1] }}
              className="absolute rounded-[1px]"
              style={{
                width: pt.size,
                height: pt.size,
                backgroundColor:
                  tier === 'holo'
                    ? ['#fde047', '#38bdf8', '#e879f9', '#34d399'][pt.id % 4]
                    : pt.id % 2 === 0
                      ? '#ffffff'
                      : hitColor,
                boxShadow: `0 0 8px ${hitColor}`,
              }}
            />
          ))}
        </div>
      )}

      {/* Direkte Swipe- & Hover-Tilt-Hülle */}
      <div
        ref={cardShellRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipeRef.current.active = false;
          resetSwipeDom();
        }}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
        style={{ perspective: '1300px' }}
        className="will-change-transform"
      >
        {/* Sanftes Spannungs-Atmen vor dem Flip bei Hits + Tilt nach dem Flip */}
        <Motion.div
          animate={
            displayFlipped
              ? {
                  scale: [1, isBigHit ? 1.09 : 1.045, 1],
                  rotateZ: [0, isBigHit ? -2.6 : -1.4, 0],
                  rotateX: tilt.rx,
                  rotateY: tilt.ry,
                }
              : isBigHit
                ? {
                    scale: [1, 1.022, 1],
                    rotateZ: [0, -0.55, 0.55, 0],
                    rotateX: 0,
                    rotateY: 0,
                  }
                : { scale: 1, rotateZ: 0, rotateX: 0, rotateY: 0 }
          }
          transition={
            displayFlipped
              ? {
                  scale: { duration: 0.52, times: [0, 0.44, 1], ease: [0.22, 1, 0.36, 1] },
                  rotateZ: { duration: 0.52, times: [0, 0.44, 1], ease: [0.22, 1, 0.36, 1] },
                  rotateX: { duration: 0.16, ease: 'easeOut' },
                  rotateY: { duration: 0.16, ease: 'easeOut' },
                }
              : isBigHit
                ? { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
          }
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* WebKit/Safari-sicherer 180°-3D-Flip-Layer (getrennt vom Tilt-Layer!) */}
          <div
            className="relative w-full aspect-[5/7]"
            style={{
              transform: `rotateY(${displayFlipped ? 180 : 0}deg)`,
              transition: isBigHit
                ? 'transform 620ms cubic-bezier(0.22, 1.08, 0.36, 1)'
                : 'transform 520ms cubic-bezier(0.22, 1.04, 0.36, 1)',
              transformStyle: 'preserve-3d',
              willChange: 'transform',
            }}
          >
            {/* Rückseite */}
            <div
              className="absolute inset-0"
              style={{
                transform: 'rotateY(0deg) translateZ(1px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            >
              <TradingCardBack
                card={item.card}
                holo={item.isHolo}
                mystery
                accentOverride={isStarHit ? hitColor : accent}
                in3dFlip
              />
            </div>

            {/* Vorderseite + einmaliger Glanz-Flash beim Aufdecken */}
            <div
              className="absolute inset-0"
              style={{
                transform: 'rotateY(180deg) translateZ(1px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            >
              <TradingCard
                card={item.card}
                holo={item.isHolo}
                badgeText={getBadgeText(item)}
                in3dFlip
              />
              {displayFlipped && (
                <Motion.div
                  aria-hidden="true"
                  initial={{ x: '-140%', opacity: 0.95 }}
                  animate={{ x: '220%', opacity: 0 }}
                  transition={{ duration: 0.65, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 overflow-hidden"
                  style={{
                    background:
                      'linear-gradient(108deg, transparent 10%, rgba(255,255,255,0.72) 48%, rgba(255,255,255,0.18) 64%, transparent 90%)',
                    mixBlendMode: 'screen',
                  }}
                />
              )}
            </div>
          </div>
        </Motion.div>
      </div>
    </Motion.div>
  );
}

// ============================================================================
// Haupt-Modal: Pack-Opening (4 nahtlose Akte)
// ============================================================================
export default function TcgPackOpening({
  opening, // { pack, cards: [{ card, isHolo, isNew, isHoloUpgrade, isDuplicate, refundValue }] }
  onClose,
  onGoToAlbum,
  canOpenAnother,
  onOpenAnother,
}) {
  const foilUid = useId().replace(/[:]/g, '');
  // 'sealed' -> 'tearing' (auto-rip rAF) -> 'emerging' (Karten gleiten aus Pack!) -> 'revealing' -> 'summary'
  const [phase, setPhase] = useState('sealed');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [justEmerged, setJustEmerged] = useState(false);
  const [exitDir, setExitDir] = useState(-1);
  const [muted, setMuted] = useState(() => isTcgSoundMuted());

  // 60fps DOM-Refs für natürliche Folien-Aufreiß-Physik & Pack-3D-Tilt
  const packStageRef = useRef(null);
  const packTiltRef = useRef(null);
  const packGlareRef = useRef(null);
  const stripRef = useRef(null);
  const pouchRef = useRef(null);
  const tearGlowRef = useRef(null);
  const tearSparkRef = useRef(null);
  const barRef = useRef(null);
  const innerGlowRef = useRef(null);

  const ripProgressRef = useRef(0);
  const dragRef = useRef({ active: false, startX: 0, moved: false, width: 248 });
  const rafRef = useRef(null);
  const timersRef = useRef([]);

  const clearAsync = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Preload aller Kartenbilder, solange das Pack noch zu ist -> 0 Lade-Ruckler beim Flip!
  useEffect(() => {
    if (!opening?.cards) return;
    opening.cards.forEach(({ card }) => {
      if (card?.imageUrl) {
        const img = new Image();
        img.src = card.imageUrl;
      }
      if (card?.logoUrl) {
        const img = new Image();
        img.src = card.logoUrl;
      }
      if (card?.teamLogoUrl) {
        const img = new Image();
        img.src = card.teamLogoUrl;
      }
    });
  }, [opening]);

  // Wendet den aktuellen Riss-Fortschritt (0..1) 100 % GPU-beschleunigt auf alle Folien-Teile an
  const paintRipProgress = useCallback((rawP) => {
    const p = Math.max(0, Math.min(1, rawP));
    ripProgressRef.current = p;

    if (stripRef.current) {
      // Lasche löst sich progressiv nach rechts-oben und kippt weich weg
      const tx = p * 54;
      const ty = -Math.pow(p, 1.35) * 26;
      const rot = Math.pow(p, 1.2) * 11.5;
      stripRef.current.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
    }
    if (pouchRef.current) {
      // Leichter physischer Gegenzug am Pack-Körper beim Ziehen
      const counterRot = -p * 1.9;
      const stretch = 1 + p * 0.014;
      pouchRef.current.style.transform = `rotate(${counterRot.toFixed(2)}deg) scale(${stretch.toFixed(4)})`;
    }
    if (tearGlowRef.current) {
      tearGlowRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      tearGlowRef.current.style.opacity = p > 0.01 ? Math.min(1, 0.35 + p * 0.85).toFixed(3) : '0';
    }
    if (tearSparkRef.current) {
      tearSparkRef.current.style.left = `${(p * 100).toFixed(2)}%`;
      tearSparkRef.current.style.opacity = p > 0.02 && p < 0.99 ? '1' : '0';
      tearSparkRef.current.style.transform = `translate(-50%, -50%) scale(${(0.7 + p * 0.65).toFixed(2)})`;
    }
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${Math.max(0.08, p).toFixed(4)})`;
    }
    if (innerGlowRef.current) {
      // Wachsender Lichtspalt zwischen Kappe und Hülle!
      innerGlowRef.current.style.opacity = (Math.pow(p, 1.1) * 0.95).toFixed(3);
      innerGlowRef.current.style.transform = `scaleY(${(0.35 + p * 1.65).toFixed(3)})`;
    }
  }, []);

  // Reset bei neuem Pack ("Noch 1× öffnen")
  useEffect(() => {
    clearAsync();
    setPhase('sealed');
    setCardIndex(0);
    setCardFlipped(false);
    setJustEmerged(false);
    ripProgressRef.current = 0;
    dragRef.current = { active: false, startX: 0, moved: false, width: 248 };
    requestAnimationFrame(() => paintRipProgress(0));
    return clearAsync;
  }, [opening, clearAsync, paintRipProgress]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase === 'summary') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  // Akt 2: Nahtloses Ausfahren des Kartenstapels aus der geöffneten Folien-Hülle
  const launchEmergence = useCallback(() => {
    clearAsync();
    playFoilRipSound();
    triggerHaptic([14, 24, 18]);
    setPhase('emerging');

    const t = window.setTimeout(() => {
      setJustEmerged(true);
      setPhase('revealing');
      setCardIndex(0);
      setCardFlipped(false);
    }, 560);
    timersRef.current.push(t);
  }, [clearAsync]);

  // Smooth rAF-Riss von beliebigem Startpunkt (z. B. 0 bei Tap, oder 0.58 nach kurzem Swipe) bis 1.0!
  const animateRipTo = useCallback(
    (target, durationMs, onDone) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const startVal = ripProgressRef.current;
      const startTs = performance.now();

      const step = (now) => {
        const t = Math.min(1, (now - startTs) / durationMs);
        // Natürliche Aufreiß-Kurve: erst sanfter Widerstand an der Kerbe, dann schneller Durchzug!
        const eased = target > startVal ? (t < 0.35 ? 2.4 * t * t : 1 - Math.pow(1 - t, 3)) : 1 - Math.pow(1 - t, 3);
        const val = startVal + (target - startVal) * eased;
        paintRipProgress(val);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          onDone?.();
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [paintRipProgress]
  );

  // Tap auf Pack oder Button -> natürliche, durchgehende rAF-Aufreißbewegung + nahtloser Übergang!
  const triggerNaturalAutoRip = useCallback(() => {
    if (phase !== 'sealed') return;
    setPhase('tearing');
    animateRipTo(1, 390, () => {
      launchEmergence();
    });
  }, [phase, animateRipTo, launchEmergence]);

  // Lebendiger 3D-Tilt auf dem noch verschlossenen Pack (Desktop & Finger-Hover)
  const onPackHoverMove = (e) => {
    if (phase !== 'sealed' || dragRef.current.active || e.pointerType === 'touch') return;
    const rect = packStageRef.current?.getBoundingClientRect();
    if (!rect || !packTiltRef.current) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    packTiltRef.current.style.transition = 'transform 160ms ease-out';
    packTiltRef.current.style.transform = `rotateX(${(-ny * 12).toFixed(2)}deg) rotateY(${(nx * 15).toFixed(2)}deg)`;
    if (packGlareRef.current) {
      packGlareRef.current.style.opacity = '0.32';
      packGlareRef.current.style.background = `radial-gradient(circle at ${(50 + nx * 70).toFixed(1)}% ${(50 + ny * 70).toFixed(1)}%, rgba(255,255,255,0.55) 0%, transparent 62%)`;
    }
  };

  const onPackHoverLeave = () => {
    if (!packTiltRef.current) return;
    packTiltRef.current.style.transition = 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)';
    packTiltRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
    if (packGlareRef.current) packGlareRef.current.style.opacity = '0';
  };

  // Interaktive Aufreiß-Geste über die obere Lasche
  const onStripPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const width = Math.max(150, stripRef.current?.getBoundingClientRect()?.width || 248);
    dragRef.current = { active: true, startX: e.clientX, moved: false, width };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onPackHoverLeave();
  };

  const onStripPointerMove = (e) => {
    e.stopPropagation();
    if (!dragRef.current.active || phase !== 'sealed') return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) dragRef.current.moved = true;
    // Auch schnelles Wischen ab 58 % der Breite zieht geschmeidig bis 100 % durch!
    const next = Math.max(0, Math.min(1, dx / (dragRef.current.width * 0.72)));
    paintRipProgress(next);

    if (next >= 0.72) {
      dragRef.current.active = false;
      setPhase('tearing');
      animateRipTo(1, 130, () => {
        launchEmergence();
      });
    }
  };

  const onStripPointerUp = (e) => {
    e.stopPropagation();
    if (!dragRef.current.active) return;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!moved) {
      triggerNaturalAutoRip();
    } else if (ripProgressRef.current >= 0.42) {
      // Über die Hälfte gerissen -> geschmeidig fertig durchziehen statt zurückzuschnappen!
      setPhase('tearing');
      animateRipTo(1, 190, () => {
        launchEmergence();
      });
    } else {
      // Sanft zurückfedern
      animateRipTo(0, 240);
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setTcgSoundMuted(next);
      return next;
    });
  };

  // Beste Seltenheit im Pack bestimmen (für subtilen Licht-Tease beim Aufreißen!)
  const bestTier = useMemo(() => {
    if (!opening?.cards?.length) return 'standard';
    const order = { trophy: 5, holo: 4, manager: 3, crest: 2, star: 1, standard: 0 };
    let best = 'standard';
    for (const item of opening.cards) {
      const t = getRarityTier(item);
      if (order[t] > order[best]) best = t;
    }
    return best;
  }, [opening]);

  if (!opening) return null;
  const { pack, cards } = opening;
  const current = cards[cardIndex];
  const remainingAfter = Math.max(0, cards.length - 1 - cardIndex);
  const newCount = cards.filter((c) => c.isNew).length;
  const holoUpCount = cards.filter((c) => c.isHoloUpgrade).length;
  const accent = pack.accent || '#ff5c3e';

  const burstAccent =
    bestTier === 'trophy'
      ? '#f4c542'
      : bestTier === 'holo'
        ? '#38bdf8'
        : bestTier === 'manager'
          ? '#ff5c3e'
          : accent;

  const handleFlipCurrent = () => {
    if (cardFlipped || !current) return;
    const tier = getRarityTier(current);
    setCardFlipped(true);
    playCardFlipSound(tier);
    if (tier === 'trophy' || tier === 'holo' || tier === 'manager') {
      triggerHaptic([18, 28, 34]);
    } else {
      triggerHaptic(10);
    }
  };

  const handleAdvanceCard = (dir = -1) => {
    playCardSwipeSound();
    setExitDir(dir >= 0 ? 1 : -1);
    setJustEmerged(false);
    if (cardIndex < cards.length - 1) {
      setCardFlipped(false);
      setCardIndex((i) => i + 1);
    } else {
      setPhase('summary');
    }
  };

  const handlePrimaryButton = () => {
    if (!cardFlipped) handleFlipCurrent();
    else handleAdvanceCard(-1);
  };

  const isPackStage = phase === 'sealed' || phase === 'tearing' || phase === 'emerging';
  const hitCallout = cardFlipped ? getHitCallout(current) : null;

  const crimpStyle = {
    backgroundImage: [
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(255,255,255,0.14) 3.5px, rgba(255,255,255,0.14) 5px)',
      pack.foilGradient,
    ].join(', '),
  };

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[120] bg-[#04050a]/97 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto overflow-x-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`${pack.name} öffnen`}
    >
      {/* Atmosphärischer Radial-Spotlight im Hintergrund */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-opacity duration-700"
        style={{
          background: `radial-gradient(circle at 50% 44%, ${
            phase === 'emerging' ? burstAccent : accent
          }26 0%, rgba(4,5,10,0) 64%)`,
        }}
      />

      {/* Top Bar */}
      <div className="relative z-20 w-full max-w-md flex items-center justify-between gap-2 shrink-0">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>
            {pack.name}
          </div>
          <div className="text-xs font-bold text-white/65">
            {isPackStage
              ? 'Zieh die Lasche nach rechts zum Aufreißen'
              : phase === 'revealing'
                ? `Karte ${cardIndex + 1} von ${cards.length}`
                : `${newCount} neu · ${cards.length - newCount} doppelt`}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Ton einschalten' : 'Ton stummschalten'}
            title={muted ? 'Ton einschalten' : 'Ton stummschalten'}
            className="oct-sm w-9 h-9 bg-white/8 hover:bg-white/16 text-white/80 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <SoundToggleIcon muted={muted} />
          </button>

          {phase === 'revealing' ? (
            <button
              type="button"
              onClick={() => setPhase('summary')}
              className="oct-pill px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[10px] font-black uppercase tracking-widest text-white cursor-pointer"
            >
              Alle zeigen
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="oct-sm w-9 h-9 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Mitte: Nahtlose Bühne für Pack -> Karten-Ausfahrt -> Stapel-Flip -> Summary */}
      <div className="relative z-10 w-full max-w-md my-auto py-3 flex flex-col items-center justify-center">
        {/* ================================================================ */}
        {/* AKT 1 & 2: LEBENDIGES FOLIEN-PACK + NAHTLOSES KARTEN-AUFSTEIGEN */}
        {/* ================================================================ */}
        {isPackStage && (
          <div
            ref={packStageRef}
            onPointerMove={onPackHoverMove}
            onPointerLeave={onPackHoverLeave}
            className="relative flex flex-col items-center justify-center w-full min-h-[400px]"
            style={{ perspective: '1200px' }}
          >
            {/* Akt 2: Lichtstrahl + Hexagon-Schockwelle + Funken + Kartenstapel gleitet HERAUS! */}
            {phase === 'emerging' && (
              <>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                  {/* Zentraler Licht-Bloom */}
                  <Motion.div
                    initial={{ scale: 0.35, opacity: 0.95 }}
                    animate={{ scale: 2.1, opacity: 0 }}
                    transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute w-64 h-64 rounded-full blur-2xl"
                    style={{
                      background: `radial-gradient(circle, #ffffff 0%, ${burstAccent}bb 42%, transparent 74%)`,
                    }}
                  />
                  {/* Hexagon-Schockwelle */}
                  <Motion.svg
                    viewBox="0 0 100 100"
                    className="w-72 h-72 will-change-transform"
                    initial={{ scale: 0.38, opacity: 0.92 }}
                    animate={{ scale: 1.65, opacity: 0 }}
                    transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <polygon
                      points="50,4 92,27 92,73 50,96 8,73 8,27"
                      fill="none"
                      stroke={burstAccent}
                      strokeWidth="1.6"
                    />
                  </Motion.svg>
                  {/* Funken-Burst */}
                  {BURST_PARTICLES.slice(0, 10).map((pt) => (
                    <Motion.span
                      key={pt.id}
                      initial={{ x: 0, y: -60, scale: 0, opacity: 1 }}
                      animate={{
                        x: pt.x * 1.15,
                        y: pt.y * 0.9 - 60,
                        scale: [0, 1.3, 0],
                        opacity: [1, 1, 0],
                      }}
                      transition={{ duration: 0.54, delay: pt.delay, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute rounded-[1px]"
                      style={{
                        width: pt.size,
                        height: pt.size,
                        backgroundColor: pt.id % 2 === 0 ? '#ffffff' : burstAccent,
                        boxShadow: `0 0 10px ${burstAccent}`,
                      }}
                    />
                  ))}
                </div>

                {/* DER ECHTE KARTENSTAPEL GLEITET DIREKT AUS DER GEÖFFNETEN HÜLLE HOCH! */}
                <Motion.div
                  initial={{ y: 58, scale: 0.84, opacity: 0 }}
                  animate={{ y: 0, scale: 0.96, opacity: 1 }}
                  transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute z-15 w-[248px] sm:w-[278px] pointer-events-none"
                >
                  <TradingCardBack
                    card={cards[0]?.card}
                    holo={cards[0]?.isHolo}
                    mystery
                    accentOverride={burstAccent}
                  />
                </Motion.div>
              </>
            )}

            {/* 3D-Tilt-Bühne für das Folien-Päckchen */}
            <Motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="relative z-10"
            >
              <div
                ref={packTiltRef}
                className="w-[244px] sm:w-[260px] relative will-change-transform"
                style={{
                  transformStyle: 'preserve-3d',
                  boxShadow:
                    phase === 'emerging'
                      ? 'none'
                      : `0 30px 58px -14px rgba(0,0,0,0.92), 0 0 46px -12px ${accent}58`,
                }}
              >
                {/* 1. OBERE GECRIMPTE AUFREISSLASCHE (fliegt bei emerging sauber weg!) */}
                <div
                  ref={stripRef}
                  onPointerDown={onStripPointerDown}
                  onPointerMove={onStripPointerMove}
                  onPointerUp={onStripPointerUp}
                  onPointerCancel={() => {
                    dragRef.current.active = false;
                    if (phase === 'sealed') animateRipTo(0, 220);
                  }}
                  className="relative z-20 cursor-grab active:cursor-grabbing touch-none overflow-hidden will-change-transform"
                  style={{
                    clipPath: SAWTOOTH_TOP_CLIP,
                    background: pack.foilGradient,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.52)',
                    transformOrigin: 'left bottom',
                    ...(phase === 'emerging'
                      ? {
                          transition:
                            'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease-out',
                          transform: 'translate3d(175px, -115px, 0) rotate(24deg) scale(0.92)',
                          opacity: 0,
                        }
                      : null),
                  }}
                >
                  <div className="h-[15px] w-full relative" style={crimpStyle}>
                    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55" />
                  </div>

                  <div className="relative px-4 pt-2 pb-2.5">
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-black uppercase tracking-[0.22em]"
                        style={{ color: '#ffffff', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                      >
                        AUFREISSEN
                      </span>
                      <Motion.span
                        animate={{ x: [0, 4, 0] }}
                        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                        className="inline-flex items-center text-white"
                      >
                        <ChevronRight size={14} strokeWidth={3} />
                        <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-65" />
                      </Motion.span>
                    </div>

                    <div className="relative z-10 mt-1.5 h-[3px] bg-black/45 rounded-full overflow-hidden">
                      <div
                        ref={barRef}
                        className="h-full w-full origin-left rounded-full will-change-transform"
                        style={{
                          transform: 'scaleX(0.08)',
                          background: `linear-gradient(90deg, #ffffff, ${accent}, #fef08a)`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* 2. PERFORATIONS-SCHNITTNAHT + WANDERNDER FUNKE + LICHTSPALT */}
                <div className="relative h-[6px] w-full flex items-center overflow-visible z-30">
                  {/* Wachsender Lichtspalt aus dem Inneren des Packs */}
                  <div
                    ref={innerGlowRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-2 top-1/2 -translate-y-1/2 h-4 blur-md will-change-transform"
                    style={{
                      opacity: 0,
                      transform: 'scaleY(0.35)',
                      background: `linear-gradient(90deg, transparent, ${burstAccent}, #ffffff, ${burstAccent}, transparent)`,
                    }}
                  />

                  <div
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderLeft: '6px solid #04050a',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderRight: '6px solid #04050a',
                    }}
                  />

                  <div className="w-full h-[5px] bg-[#060913] flex items-center relative overflow-hidden">
                    <div
                      className="w-full border-t border-dashed border-white/40"
                      style={{ opacity: phase === 'emerging' ? 0 : 0.72 }}
                    />
                    <div
                      ref={tearGlowRef}
                      className="absolute inset-0 origin-left will-change-transform"
                      style={{
                        transform: 'scaleX(0)',
                        opacity: 0,
                        background: `linear-gradient(90deg, #ffffff, ${burstAccent}, #fef08a)`,
                      }}
                    />
                  </div>

                  {/* Glühender Aufreiß-Funke exakt an der Finger-/Schnittposition! */}
                  <div
                    ref={tearSparkRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 w-5 h-5 rounded-full z-40 will-change-transform"
                    style={{
                      left: '0%',
                      opacity: 0,
                      transform: 'translate(-50%, -50%)',
                      background: `radial-gradient(circle, #ffffff 0%, ${burstAccent} 45%, transparent 72%)`,
                      boxShadow: `0 0 18px ${burstAccent}`,
                    }}
                  />
                </div>

                {/* 3. FOLIEN-PACK-KÖRPER (gleitet bei emerging sanft nach unten weg) */}
                <div
                  ref={pouchRef}
                  onClick={triggerNaturalAutoRip}
                  className="relative z-10 overflow-hidden cursor-pointer will-change-transform"
                  style={{
                    clipPath: SAWTOOTH_BOTTOM_CLIP,
                    background: pack.foilGradient,
                    transformOrigin: 'center bottom',
                    ...(phase === 'emerging'
                      ? {
                          transition:
                            'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease-out',
                          transform: 'translate3d(0, 120px, 0) scale(0.9)',
                          opacity: 0,
                        }
                      : null),
                  }}
                >
                  <FoilCrinkleOverlay idPrefix={foilUid} />

                  {/* Dynamischer 3D-Tilt-Glanz */}
                  <div
                    ref={packGlareRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-200 mix-blend-screen"
                  />

                  <div
                    aria-hidden="true"
                    className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
                    style={{
                      background:
                        'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.44) 48%, rgba(255,255,255,0.12) 60%, transparent 82%)',
                    }}
                  />

                  <div className="relative z-10 px-5 pt-5 pb-6 flex flex-col items-center text-center">
                    <div className="text-[9px] font-black uppercase tracking-[0.28em] text-white/75">
                      KICKBASE LIGA SYSTEM
                    </div>

                    <div className="relative my-5 flex items-center justify-center">
                      <div
                        className="absolute -inset-4 rounded-full blur-2xl opacity-50 pointer-events-none"
                        style={{ backgroundColor: accent }}
                      />
                      <img
                        src={ligaLogo}
                        alt="Kickbase Ligasystem"
                        className="relative w-24 h-24 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.68)]"
                      />
                    </div>

                    <div className="text-xl font-black uppercase tracking-tight text-white leading-none">
                      {pack.name}
                    </div>
                    <div
                      className="mt-2 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] rounded-sm"
                      style={{
                        backgroundColor: accent,
                        color: pack.id === 'collector' ? '#07080d' : '#ffffff',
                      }}
                    >
                      {pack.cardCount} TRADING CARDS
                    </div>
                    <div className="mt-3 text-[8.5px] font-bold uppercase tracking-[0.22em] text-white/55">
                      SEASON 26/27 · OFFICIAL PACK
                    </div>
                  </div>

                  <div className="h-[15px] w-full relative" style={crimpStyle}>
                    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[1.5px] bg-black/55" />
                  </div>
                </div>
              </div>
            </Motion.div>

            {/* Fallback-Button (löst dieselbe natürliche Aufreiß-Animation aus) */}
            <button
              type="button"
              disabled={phase !== 'sealed'}
              onClick={triggerNaturalAutoRip}
              className="mt-6 oct-pill px-5 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white/85 text-[10px] font-black uppercase tracking-[0.2em] cursor-pointer transition-all disabled:opacity-0"
            >
              Tippen zum Aufreißen
            </button>
          </div>
        )}

        {/* ================================================================ */}
        {/* AKT 3: GREIFBARER 3D-KARTENSTAPEL + GEHOBENER FLIP + SWIPE-NEXT */}
        {/* ================================================================ */}
        {phase === 'revealing' && current && (
          <div className="w-full flex flex-col items-center">
            {/* Fortschritts-Pills */}
            <div className="flex items-center gap-1.5 mb-4">
              {cards.map((item, idx) => {
                const itemTier = getRarityTier(item);
                const doneColor =
                  itemTier === 'trophy'
                    ? '#f4c542'
                    : itemTier === 'holo'
                      ? '#38bdf8'
                      : 'rgba(255,255,255,0.45)';
                return (
                  <span
                    key={`${item.card.id}-${idx}`}
                    className="h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: idx === cardIndex ? 26 : 8,
                      backgroundColor:
                        idx < cardIndex
                          ? doneColor
                          : idx === cardIndex
                            ? accent
                            : 'rgba(255,255,255,0.16)',
                    }}
                  />
                );
              })}
            </div>

            {/* Physischer Kartenstapel (Rest-Karten sichtbar dahinter!) */}
            <div className="relative flex items-center justify-center min-h-[360px] sm:min-h-[400px] w-full">
              {/* Karte 2 dahinter (falls noch >= 2 Karten im Stapel) */}
              {remainingAfter >= 2 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[248px] sm:w-[278px] z-0 transition-transform duration-300"
                  style={{
                    transform: 'translate3d(0, 18px, 0) scale(0.90) rotate(2.2deg)',
                    opacity: 0.42,
                  }}
                >
                  <TradingCardBack accentOverride={accent} in3dFlip />
                </div>
              )}

              {/* Nächste Karte direkt dahinter (springt beim Wegwischen sofort vor!) */}
              {remainingAfter >= 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[248px] sm:w-[278px] z-10 transition-transform duration-300"
                  style={{
                    transform: cardFlipped
                      ? 'translate3d(0, 8px, 0) scale(0.955) rotate(-1.2deg)'
                      : 'translate3d(0, 10px, 0) scale(0.945) rotate(-1.6deg)',
                    opacity: 0.72,
                  }}
                >
                  <TradingCardBack
                    card={cards[cardIndex + 1]?.card}
                    holo={cards[cardIndex + 1]?.isHolo}
                    accentOverride={
                      getRarityTier(cards[cardIndex + 1]) !== 'standard'
                        ? cards[cardIndex + 1]?.card?.accent || accent
                        : accent
                    }
                    in3dFlip
                  />
                </div>
              )}

              {/* Aktive oberste Karte – mode="popLayout" + custom={exitDir} für sofortiges flüssiges Nachrücken */}
              <AnimatePresence mode="popLayout" initial={false} custom={exitDir}>
                <ActiveRevealCard
                  key={`${current.card.id}-${cardIndex}`}
                  item={current}
                  accent={accent}
                  flipped={cardFlipped}
                  onFlip={handleFlipCurrent}
                  onDismiss={handleAdvanceCard}
                  fromEmergence={justEmerged && cardIndex === 0}
                />
              </AnimatePresence>
            </div>

            {/* Rarity Callout & Status */}
            <div className="mt-4 text-center space-y-1 min-h-[48px] flex flex-col items-center justify-center">
              {!cardFlipped ? (
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-white/75">
                  Tippe auf die Karte zum Aufdecken
                </div>
              ) : (
                <Motion.div
                  key={`meta-${cardIndex}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: 'easeOut' }}
                  className="flex flex-col items-center gap-1"
                >
                  {hitCallout ? (
                    <span
                      className="oct-pill px-3 py-0.5 text-[10px] font-black uppercase tracking-[0.2em]"
                      style={{
                        backgroundColor: `${hitCallout.color}24`,
                        color: hitCallout.color,
                        border: `1px solid ${hitCallout.color}66`,
                      }}
                    >
                      {hitCallout.label}
                    </span>
                  ) : (
                    <div className="text-[11px] font-black uppercase tracking-[0.18em] text-white/75">
                      {CARD_RARITY_META[current.card.type]?.label}
                    </div>
                  )}

                  {current.isDuplicate && !current.isHoloUpgrade && (
                    <div className="text-[11px] font-semibold text-white/55">
                      Im Doppelten-Stapel (Wert: +{current.refundValue} Pkt)
                    </div>
                  )}
                  {current.isNew && (
                    <div className="text-[11px] font-bold text-emerald-400">
                      Neu für dein Heft!
                    </div>
                  )}
                </Motion.div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrimaryButton}
              className="mt-3 oct-md px-6 py-3 bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span>
                {!cardFlipped
                  ? 'Karte aufdecken'
                  : cardIndex < cards.length - 1
                    ? 'Weiter (oder wischen)'
                    : 'Ausbeute ansehen'}
              </span>
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* ================================================================ */}
        {/* AKT 4: PACK-AUSBEUTE + "NOCH 1 PACK ÖFFNEN" DOPAMIN-LOOP        */}
        {/* ================================================================ */}
        {phase === 'summary' && (
          <div className="w-full space-y-4">
            <Motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="text-center"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[10px] font-black uppercase tracking-widest text-white mb-2">
                <Sparkles size={11} className="text-[#f4c542]" />
                <span>Pack-Ausbeute</span>
              </div>
              <h2 className="text-xl font-black uppercase text-white tracking-tight">
                {newCount > 0
                  ? `${newCount} ${newCount === 1 ? 'neue Karte' : 'neue Karten'} gezogen!`
                  : holoUpCount > 0
                    ? `${holoUpCount} Holo-Upgrade gezogen!`
                    : 'Alle im Doppelten-Stapel'}
              </h2>
            </Motion.div>

            <div className={`grid gap-2.5 ${cards.length === 3 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}`}>
              {cards.map((item, idx) => (
                <Motion.div
                  key={`${item.card.id}-${idx}`}
                  initial={{ opacity: 0, y: 18, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 26,
                    delay: idx * 0.065,
                  }}
                >
                  <TradingCard
                    card={item.card}
                    holo={item.isHolo}
                    badgeText={getBadgeText(item)}
                  />
                </Motion.div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              {canOpenAnother && (
                <button
                  type="button"
                  onClick={onOpenAnother}
                  className="oct-md oct-bd-none flex-1 py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform shadow-[0_12px_28px_-10px_rgba(255,92,62,0.85)]"
                >
                  <Sparkles size={14} />
                  <span>Noch 1× {pack.name} ({pack.price} Pkt)</span>
                </button>
              )}

              {newCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAlbum();
                  }}
                  className={`oct-md flex-1 py-3 text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform ${
                    canOpenAnother
                      ? 'bg-white/12 hover:bg-white/20 border border-white/15 text-white'
                      : 'oct-bd-none bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white'
                  }`}
                >
                  <Layers size={14} />
                  <span>Jetzt im Heft einheften</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="oct-md py-3 px-4 bg-white/6 hover:bg-white/12 border border-white/10 text-white/80 text-xs font-bold uppercase tracking-widest cursor-pointer"
              >
                Fertig
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="h-2 shrink-0" />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
