import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Layers, Sparkles, X } from '../ui/icons';
import ligaLogo from '../assets/logo.png';
import TradingCard, { TradingCardBack } from './TradingCard';
import { CARD_RARITY_META, getClubTheme } from './tcgConfig';
import {
  isTcgSoundMuted,
  playCardFlipSound,
  playCardSwipeSound,
  playFoilRipSound,
  setTcgSoundMuted,
  triggerHaptic,
} from './tcgAudio';

// ============================================================================
// Butterweiche 60/120fps Pack-Öffnung & Karten-Stapel-Engine
//  - 0 animierte clip-paths, 0 blur()-Filter, 0 React-Re-Renders beim Ziehen
//  - Nur reine GPU-Properties: transform (translate3d/scale/rotate) & opacity
//  - Einheitliche, spoilerfreie Kartenrückseiten (Überraschung erst beim Flip!)
//  - Persistenter Karten-Stapel: nächste Karte liegt bereits gerendert darunter
//    und gleitet beim Wegwischen ruckelfrei und natürlich nach vorne!
// ============================================================================

const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

const SoundToggleIcon = ({ muted }) => (
  <svg
    viewBox="0 0 20 20"
    width="15"
    height="15"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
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

// Kompaktes Mini-Folien-Päckchen für die Store-Liste
export function FoilPackVisual({ pack, compact = false }) {
  const accent = pack.accent || '#ff5c3e';
  return (
    <div className={`relative select-none ${compact ? 'w-[76px] h-[106px]' : 'w-[228px] h-[318px]'}`}>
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
          <img
            src={ligaLogo}
            alt=""
            className={`relative object-contain ${compact ? 'w-9 h-9' : 'w-24 h-24'}`}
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
  if (item.card.type === 'trophy') return { label: 'MYTHIC TROPHÄE', color: '#f4c542' };
  if (item.isHoloUpgrade) return { label: 'PRISM HOLO UPGRADE', color: '#38bdf8' };
  if (item.isHolo) return { label: 'PRISM HOLO', color: '#e879f9' };
  if (item.card.type === 'manager') return { label: 'MANAGER PRISM', color: '#ff5c3e' };
  if (item.card.type === 'crest') return { label: 'VEREINSWAPPEN', color: '#38bdf8' };
  if (item.card.type === 'star') return { label: 'STAR CHROME', color: '#cbd5e1' };
  return null;
}

function getBadgeText(item) {
  if (item.isHoloUpgrade) return 'HOLO-UPGRADE!';
  if (item.isNew && item.isHolo) return 'NEU · HOLO!';
  if (item.isNew) return 'NEU';
  return 'DOPPELT';
}

export default function TcgPackOpening({
  opening, // { pack, cards: [...] }
  onClose,
  onGoToAlbum,
  canOpenAnother,
  onOpenAnother,
}) {
  // 'sealed' -> 'opening' -> 'revealing' -> 'summary'
  const [phase, setPhase] = useState('sealed');
  const [cardIndex, setCardIndex] = useState(0);
  const [flippedMap, setFlippedMap] = useState({});
  const [dismissDirs, setDismissDirs] = useState({});
  const [muted, setMuted] = useState(() => isTcgSoundMuted());

  // Reine GPU-Refs für das Pack-Aufreißen (kein einziges animiertes clip-path!)
  const topCapRef = useRef(null);
  const tearSlitRef = useRef(null);
  const tearSparkRef = useRef(null);
  const lightBurstRef = useRef(null);
  const pouchRef = useRef(null);
  const packWrapperRef = useRef(null);

  // Reine GPU-Refs für den persistenten Kartenstapel
  const cardSlotRefs = useRef([]);
  const cardDragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    vx: 0,
    dx: 0,
    moved: false,
  });

  const ripRef = useRef(0);
  const tearDragRef = useRef({ active: false, startX: 0, moved: false, width: 256 });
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

  // Alle Kartenbilder (inkl. individuelle Wappen- & Hall-of-Fame-Artworks) direkt vorladen
  useEffect(() => {
    if (!opening?.cards) return;
    opening.cards.forEach(({ card }) => {
      const crestBg = card?.type === 'crest' ? getClubTheme(card.name)?.bgImage : null;
      [
        card?.imageUrl,
        card?.logoUrl,
        card?.teamLogoUrl,
        crestBg,
        card?.honorBgImage,
        card?.winnerImageUrl,
        card?.trophyCutout,
      ].forEach((url) => {
        if (!url) return;
        const img = new Image();
        img.src = url;
      });
    });
  }, [opening]);

  // Aktualisiert den physischen Aufreiß-Fortschritt p = 0..1 rein per GPU transform/opacity
  const paintRip = useCallback((rawP) => {
    const p = Math.max(0, Math.min(1, rawP));
    ripRef.current = p;

    // 1. Leuchtender Riss-Spalt wächst per scaleX(p) von links nach rechts
    if (tearSlitRef.current) {
      tearSlitRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      tearSlitRef.current.style.opacity = p > 0.01 ? '1' : '0';
    }

    // 2. Gleitender Riss-Funken direkt an der Fingerspitze (translate3d!)
    if (tearSparkRef.current) {
      const xPx = p * (tearDragRef.current.width || 256);
      tearSparkRef.current.style.transform = `translate3d(${xPx.toFixed(1)}px, -50%, 0)`;
      tearSparkRef.current.style.opacity = p > 0.015 && p < 0.99 ? '1' : '0';
    }

    // 3. Obere Folienkappe hebt sich am linken Rand progressiv an & biegt nach oben auf
    if (topCapRef.current) {
      const liftY = -(p * 12 + p * p * 14);
      const liftX = p * 6;
      const tiltDeg = p * 11.5;
      topCapRef.current.style.transform = `translate3d(${liftX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
    }

    // 4. Natürlicher Gegenzug am Pack-Körper beim Reißen
    if (pouchRef.current) {
      const tilt = -p * 2.1;
      const dropY = p * 4.5;
      pouchRef.current.style.transform = `translate3d(0, ${dropY.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    }
  }, []);

  // Reset bei neuem Pack
  useEffect(() => {
    clearAsync();
    setPhase('sealed');
    setCardIndex(0);
    setFlippedMap({});
    setDismissDirs({});
    cardSlotRefs.current = [];
    ripRef.current = 0;
    tearDragRef.current = { active: false, startX: 0, moved: false, width: 256 };
    requestAnimationFrame(() => {
      if (topCapRef.current) {
        topCapRef.current.style.transition = 'none';
        topCapRef.current.style.opacity = '1';
      }
      if (pouchRef.current) {
        pouchRef.current.style.transition = 'none';
        pouchRef.current.style.opacity = '1';
      }
      if (lightBurstRef.current) {
        lightBurstRef.current.style.transition = 'none';
        lightBurstRef.current.style.opacity = '0';
        lightBurstRef.current.style.transform = 'scale(0.35)';
      }
      paintRip(0);
    });
    return clearAsync;
  }, [opening, clearAsync, paintRip]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase === 'summary') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  // Nahtloser GPU-Übergang: Licht-Flash -> Kappe fliegt weg, Hülle gleitet runter, Kartenstapel übernimmt!
  const finishPackOpen = useCallback(() => {
    clearAsync();
    playFoilRipSound();
    triggerHaptic([14, 24, 18]);
    setPhase('opening');

    requestAnimationFrame(() => {
      if (lightBurstRef.current) {
        lightBurstRef.current.style.transition =
          'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), opacity 380ms ease-out';
        lightBurstRef.current.style.transform = 'scale(1.85)';
        lightBurstRef.current.style.opacity = '0.9';
      }
      if (topCapRef.current) {
        topCapRef.current.style.transition =
          'transform 360ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease-out';
        topCapRef.current.style.transform = 'translate3d(44px, -118px, 0) rotate(24deg) scale(0.92)';
        topCapRef.current.style.opacity = '0';
      }
      if (pouchRef.current) {
        pouchRef.current.style.transition =
          'transform 400ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease-out';
        pouchRef.current.style.transform = 'translate3d(0, 128px, 0) scale(0.92)';
        pouchRef.current.style.opacity = '0';
      }
      if (tearSlitRef.current) {
        tearSlitRef.current.style.opacity = '0';
      }
      if (tearSparkRef.current) {
        tearSparkRef.current.style.opacity = '0';
      }
    });

    const tFadeBurst = window.setTimeout(() => {
      if (lightBurstRef.current) {
        lightBurstRef.current.style.opacity = '0';
      }
    }, 180);

    const tDone = window.setTimeout(() => {
      setPhase('revealing');
    }, 390);

    timersRef.current.push(tFadeBurst, tDone);
  }, [clearAsync]);

  const animateRipTo = useCallback(
    (target, durationMs, onDone) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const start = ripRef.current;
      const t0 = performance.now();

      const tick = (now) => {
        const u = Math.min(1, (now - t0) / durationMs);
        // Natürliche Aufreiß-Dynamik (sanfter Zug, dann knackiges Durchziehen)
        const ease =
          target > start
            ? 1 - Math.pow(1 - u, 2.4)
            : 1 - Math.pow(1 - u, 3);
        paintRip(start + (target - start) * ease);
        if (u < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          onDone?.();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [paintRip]
  );

  const triggerAutoRip = useCallback(() => {
    if (phase !== 'sealed') return;
    setPhase('opening');
    animateRipTo(1, 300, finishPackOpen);
  }, [phase, animateRipTo, finishPackOpen]);

  const onTearPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const rect = packWrapperRef.current?.getBoundingClientRect() || e.currentTarget.getBoundingClientRect();
    tearDragRef.current = {
      active: true,
      startX: e.clientX,
      moved: false,
      width: Math.max(180, rect.width || 256),
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onTearPointerMove = (e) => {
    e.stopPropagation();
    if (!tearDragRef.current.active || phase !== 'sealed') return;
    const dx = e.clientX - tearDragRef.current.startX;
    if (Math.abs(dx) > 5) tearDragRef.current.moved = true;
    const next = Math.max(0, Math.min(1, dx / (tearDragRef.current.width * 0.78)));
    paintRip(next);
    if (next >= 0.85) {
      tearDragRef.current.active = false;
      setPhase('opening');
      animateRipTo(1, 90, finishPackOpen);
    }
  };

  const onTearPointerUp = (e) => {
    e.stopPropagation();
    if (!tearDragRef.current.active) return;
    const moved = tearDragRef.current.moved;
    tearDragRef.current.active = false;
    if (!moved) {
      triggerAutoRip();
    } else if (ripRef.current >= 0.45) {
      setPhase('opening');
      animateRipTo(1, 160, finishPackOpen);
    } else {
      animateRipTo(0, 220);
    }
  };

  if (!opening) return null;
  const { pack, cards } = opening;
  const current = cards[cardIndex];
  const currentFlipped = Boolean(flippedMap[cardIndex]);
  const newCount = cards.filter((c) => c.isNew).length;
  const holoUpCount = cards.filter((c) => c.isHoloUpgrade).length;
  const accent = pack.accent || '#ff5c3e';

  const currentTier = getRarityTier(current);
  const isCurrentBigHit =
    currentTier === 'trophy' ||
    currentTier === 'holo' ||
    currentTier === 'manager' ||
    currentTier === 'crest';
  const currentGlowColor =
    currentTier === 'holo'
      ? '#38bdf8'
      : currentTier === 'trophy'
        ? '#f4c542'
        : current?.card?.accent || accent;

  // WICHTIG: Aura & Callout bleiben VOR dem Flip neutral (kein Spoiler!)
  const stageGlowColor = phase === 'revealing' && currentFlipped && isCurrentBigHit ? currentGlowColor : accent;
  const hitCallout = currentFlipped ? getHitCallout(current) : null;

  const handleFlipCurrent = () => {
    if (phase !== 'revealing' || currentFlipped || !current) return;
    setFlippedMap((prev) => ({ ...prev, [cardIndex]: true }));
    playCardFlipSound(currentTier);
    if (isCurrentBigHit) triggerHaptic([16, 26, 30]);
    else triggerHaptic(10);
  };

  // Butterweiches Wegwischen ohne Remount: Karte gleitet raus, darunterliegende Karte rückt direkt vor!
  const handleAdvanceCard = (dir = -1) => {
    if (phase !== 'revealing' || !currentFlipped) return;
    const idx = cardIndex;
    if (dismissDirs[idx]) return;

    playCardSwipeSound();
    // Inline-Drag-Styles sauber zurückgeben, damit die CSS-Transition übernimmt
    const el = cardSlotRefs.current[idx];
    if (el) {
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
    }
    const nextEl = cardSlotRefs.current[idx + 1];
    if (nextEl) {
      nextEl.style.transition = '';
      nextEl.style.transform = '';
      nextEl.style.opacity = '';
    }

    setDismissDirs((prev) => ({ ...prev, [idx]: dir }));

    if (idx < cards.length - 1) {
      // Sofortiger Index-Wechsel -> die bereits gemountete nächste Karte übernimmt nahtlos!
      setCardIndex(idx + 1);
    } else {
      const t = window.setTimeout(() => {
        setPhase('summary');
      }, 300);
      timersRef.current.push(t);
    }
  };

  // 1:1 Finger-Drag auf der aktiven Karte + Echtzeit-Nachrücken der Karte darunter
  const onCardPointerDown = (e) => {
    if (phase !== 'revealing' || dismissDirs[cardIndex]) return;
    const now = performance.now();
    cardDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: now,
      vx: 0,
      dx: 0,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onCardPointerMove = (e) => {
    const drag = cardDragRef.current;
    if (!drag.active || phase !== 'revealing') return;
    const now = performance.now();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const dt = Math.max(1, now - drag.lastTime);
    drag.vx = (e.clientX - drag.lastX) / dt;
    drag.lastX = e.clientX;
    drag.lastTime = now;
    drag.dx = dx;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;

    if (!currentFlipped) return;

    const topEl = cardSlotRefs.current[cardIndex];
    if (topEl) {
      const rot = Math.max(-15, Math.min(15, dx * 0.055));
      const dropY = Math.min(18, Math.abs(dx) * 0.06);
      const fade = Math.max(0.55, 1 - Math.abs(dx) / 420);
      topEl.style.transition = 'none';
      topEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      topEl.style.opacity = fade.toFixed(3);
    }

    // Nächste Karte darunter gleitet 1:1 mit dem Swipe nach vorne!
    const nextEl = cardSlotRefs.current[cardIndex + 1];
    if (nextEl) {
      const progress = Math.min(1, Math.abs(dx) / 140);
      const sc = 0.945 + progress * 0.055;
      const y = 11 * (1 - progress);
      const rot = -1.4 * (1 - progress);
      const op = 0.78 + progress * 0.22;
      nextEl.style.transition = 'none';
      nextEl.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
      nextEl.style.opacity = op.toFixed(3);
    }
  };

  const snapActiveBack = () => {
    const topEl = cardSlotRefs.current[cardIndex];
    if (topEl) {
      topEl.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out';
      topEl.style.transform = '';
      topEl.style.opacity = '';
    }
    const nextEl = cardSlotRefs.current[cardIndex + 1];
    if (nextEl) {
      nextEl.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out';
      nextEl.style.transform = '';
      nextEl.style.opacity = '';
    }
  };

  const onCardPointerUp = () => {
    const drag = cardDragRef.current;
    if (!drag.active) return;
    const { dx, vx, moved } = drag;
    drag.active = false;

    if (!currentFlipped) {
      handleFlipCurrent();
      return;
    }

    // Natürlicher Swipe-Schwellenwert: entweder Distanz > 46px ODER schneller Flick!
    if (Math.abs(dx) > 46 || Math.abs(vx) > 0.32) {
      const dir = dx !== 0 ? (dx > 0 ? 1 : -1) : vx > 0 ? 1 : -1;
      handleAdvanceCard(dir);
      return;
    }

    if (!moved) {
      handleAdvanceCard(-1);
      return;
    }

    snapActiveBack();
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setTcgSoundMuted(next);
      return next;
    });
  };

  const showPackStage = phase === 'sealed' || phase === 'opening';
  const showDeckStage = phase === 'opening' || phase === 'revealing';

  const crimpStyle = {
    backgroundImage: [
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(255,255,255,0.14) 3.5px, rgba(255,255,255,0.14) 5px)',
      pack.foilGradient,
    ].join(', '),
  };

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[120] flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto overflow-x-hidden select-none"
      style={{
        backgroundColor: '#05060b',
        backgroundImage: `radial-gradient(circle at 50% 44%, ${stageGlowColor}33 0%, rgba(7, 9, 16, 0.94) 50%, #040509 100%)`,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${pack.name} öffnen`}
    >
      {/* Top Bar */}
      <div className="relative z-30 w-full max-w-md flex items-center justify-between gap-2 shrink-0">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>
            {pack.name}
          </div>
          <div className="text-xs font-bold text-white/65">
            {phase === 'sealed' || phase === 'opening'
              ? 'Oben aufreißen oder tippen'
              : phase === 'revealing'
                ? `Karte ${Math.min(cardIndex + 1, cards.length)} von ${cards.length}`
                : `${newCount} neu · ${cards.length - newCount} doppelt`}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Ton einschalten' : 'Ton stummschalten'}
            className="oct-sm w-9 h-9 bg-white/8 hover:bg-white/16 text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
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

      {/* Mitte: Gemeinsame Bühne (Pack & Kartenstapel in einer Ebene -> 0 Sprung!) */}
      <div className="relative z-10 w-full max-w-md my-auto py-3 flex flex-col items-center justify-center">
        {phase !== 'summary' && (
          <div className="w-full flex flex-col items-center">
            {/* Fortschritts-Pills (erscheinen sanft beim Karten-Aufdecken) */}
            <div
              className="flex items-center gap-1.5 mb-3 transition-opacity duration-300"
              style={{ opacity: phase === 'revealing' ? 1 : 0 }}
            >
              {cards.map((item, idx) => {
                const t = getRarityTier(item);
                const doneCol =
                  t === 'trophy' ? '#f4c542' : t === 'holo' ? '#38bdf8' : 'rgba(255,255,255,0.45)';
                return (
                  <span
                    key={`${item.card.id}-${idx}`}
                    className="h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: idx === cardIndex ? 26 : 8,
                      backgroundColor:
                        idx < cardIndex
                          ? doneCol
                          : idx === cardIndex
                            ? accent
                            : 'rgba(255,255,255,0.16)',
                    }}
                  />
                );
              })}
            </div>

            {/* Hauptbühne für Pack + Stapel */}
            <div className="relative flex items-center justify-center min-h-[386px] sm:min-h-[416px] w-full">
              {/* Neutraler / Rarity-Aura-Glow (vor Flip neutral -> kein Spoiler!) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[340px] h-[340px] rounded-full transition-opacity duration-300"
                style={{
                  background: `radial-gradient(circle, ${stageGlowColor}62 0%, ${stageGlowColor}14 48%, transparent 72%)`,
                  opacity:
                    phase === 'revealing'
                      ? currentFlipped
                        ? isCurrentBigHit
                          ? 0.92
                          : 0.42
                        : 0.22
                      : 0.35,
                }}
              />

              {/* Licht-Burst genau beim Aufreißen */}
              <div
                ref={lightBurstRef}
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-[260px] h-[160px] rounded-full will-change-transform"
                style={{
                  opacity: 0,
                  transform: 'scale(0.35)',
                  background: `radial-gradient(ellipse, #ffffff 0%, ${accent}cc 36%, transparent 72%)`,
                }}
              />

              {/* ========================================================== */}
              {/* PERSISTENTER KARTEN-STAPEL (0 Remount, 100 % GPU-Swipe!)   */}
              {/* ========================================================== */}
              {showDeckStage && (
                <div
                  className="relative flex items-center justify-center w-[248px] sm:w-[274px] aspect-[5/7] will-change-transform"
                  style={{
                    zIndex: phase === 'revealing' ? 20 : 10,
                    transform:
                      phase === 'revealing'
                        ? 'translate3d(0, 0, 0) scale(1)'
                        : 'translate3d(0, 32px, 0) scale(0.88)',
                    opacity: phase === 'revealing' ? 1 : 0.85,
                    transition:
                      'transform 390ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-out',
                  }}
                >
                  {cards.map((item, idx) => {
                    const offset = idx - cardIndex;
                    const dismissedDir = dismissDirs[idx];
                    // Nur die weggewischte, die aktive und die nächsten 2 Karten sichtbar halten
                    const isDismissed = Boolean(dismissedDir);
                    const isTooDeep = offset > 2;
                    const isActive = offset === 0 && !isDismissed && phase === 'revealing';
                    const isFlipped = Boolean(flippedMap[idx]);

                    let slotTransform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
                    let slotOpacity = 1;
                    let slotZ = 20 - Math.max(0, offset);

                    if (isDismissed) {
                      slotTransform = `translate3d(${dismissedDir * 350}px, 22px, 0) rotate(${dismissedDir * 14}deg) scale(0.92)`;
                      slotOpacity = 0;
                      slotZ = 30;
                    } else if (offset === 1) {
                      slotTransform = 'translate3d(0, 11px, 0) scale(0.945) rotate(-1.4deg)';
                      slotOpacity = 0.78;
                    } else if (offset === 2) {
                      slotTransform = 'translate3d(0, 20px, 0) scale(0.895) rotate(1.6deg)';
                      slotOpacity = 0.45;
                    } else if (isTooDeep) {
                      slotTransform = 'translate3d(0, 24px, 0) scale(0.86)';
                      slotOpacity = 0;
                    }

                    return (
                      <div
                        key={`${item.card.id}-${idx}`}
                        ref={(el) => {
                          cardSlotRefs.current[idx] = el;
                        }}
                        onPointerDown={isActive ? onCardPointerDown : undefined}
                        onPointerMove={isActive ? onCardPointerMove : undefined}
                        onPointerUp={isActive ? onCardPointerUp : undefined}
                        onPointerCancel={
                          isActive
                            ? () => {
                                cardDragRef.current.active = false;
                                snapActiveBack();
                              }
                            : undefined
                        }
                        className={`absolute inset-0 will-change-transform ${
                          isActive ? 'cursor-pointer touch-none' : 'pointer-events-none'
                        }`}
                        style={{
                          zIndex: slotZ,
                          perspective: '1200px',
                          transform: slotTransform,
                          opacity: slotOpacity,
                          transition: isDismissed
                            ? 'transform 330ms cubic-bezier(0.16, 1, 0.3, 1), opacity 270ms ease-out'
                            : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out',
                          visibility: isTooDeep ? 'hidden' : 'visible',
                        }}
                      >
                        <div
                          className="relative w-full h-full will-change-transform"
                          style={{
                            transform: `rotateY(${isFlipped ? 180 : 0}deg)`,
                            transition: 'transform 430ms cubic-bezier(0.22, 1, 0.36, 1)',
                            transformStyle: 'preserve-3d',
                          }}
                        >
                          {/* 100 % EINHEITLICHE, SPOILERFREIE RÜCKSEITE */}
                          <div
                            className="absolute inset-0"
                            style={{
                              transform: 'rotateY(0deg) translateZ(1px)',
                              backfaceVisibility: 'hidden',
                              WebkitBackfaceVisibility: 'hidden',
                            }}
                          >
                            <TradingCardBack in3dFlip />
                          </div>

                          {/* VORDERSEITE (erst sichtbar, sobald die Karte gedreht wird!) */}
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
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ========================================================== */}
              {/* FOLIEN-PACK (reine GPU-Transforms, 0 animierte clip-paths) */}
              {/* ========================================================== */}
              {showPackStage && (
                <div
                  ref={packWrapperRef}
                  className="absolute z-25 w-[248px] sm:w-[264px]"
                  style={{ pointerEvents: phase === 'sealed' ? 'auto' : 'none' }}
                >
                  {/* OBERE FOLIEN-KAPPE (bleibt scharf & kippt beim Aufreißen hoch!) */}
                  <div
                    ref={topCapRef}
                    onPointerDown={onTearPointerDown}
                    onPointerMove={onTearPointerMove}
                    onPointerUp={onTearPointerUp}
                    onPointerCancel={() => {
                      tearDragRef.current.active = false;
                      if (phase === 'sealed') animateRipTo(0, 220);
                    }}
                    className="relative z-30 h-[52px] w-full cursor-grab active:cursor-grabbing touch-none will-change-transform"
                    style={{ transformOrigin: '100% 100%' }}
                  >
                    <div
                      className="w-full h-full overflow-hidden relative"
                      style={{
                        clipPath: SAWTOOTH_TOP_CLIP,
                        background: pack.foilGradient,
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                      }}
                    >
                      <div className="h-[15px] w-full relative" style={crimpStyle}>
                        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55" />
                      </div>
                      <div className="relative px-4 pt-2 pb-2 flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-black uppercase tracking-[0.22em] text-white"
                          style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                        >
                          AUFREISSEN
                        </span>
                        <span className="inline-flex items-center text-white/90">
                          <ChevronRight size={14} strokeWidth={3} />
                          <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-60" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* LEUCHTENDER RISS-SPALT & FUNKEN AN DER PERFORATION (100 % GPU scaleX/translate3d!) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none relative z-40 h-[3px] w-full -my-[1.5px]"
                  >
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-dashed border-white/45" />
                    <div
                      ref={tearSlitRef}
                      className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[4px] will-change-transform"
                      style={{
                        transformOrigin: '0% 50%',
                        transform: 'scaleX(0)',
                        opacity: 0,
                        background: `linear-gradient(90deg, ${accent} 0%, #ffffff 78%, #ffffff 100%)`,
                      }}
                    />
                    <div
                      ref={tearSparkRef}
                      className="absolute left-0 top-1/2 w-5 h-5 -ml-2.5 rounded-full will-change-transform"
                      style={{
                        transform: 'translate3d(0, -50%, 0)',
                        opacity: 0,
                        background: `radial-gradient(circle, #ffffff 0%, ${accent} 50%, transparent 74%)`,
                      }}
                    />
                  </div>

                  {/* FOLIEN-PACK-KÖRPER */}
                  <div
                    ref={pouchRef}
                    onClick={triggerAutoRip}
                    className="relative z-20 overflow-hidden cursor-pointer will-change-transform"
                    style={{
                      clipPath: SAWTOOTH_BOTTOM_CLIP,
                      background: pack.foilGradient,
                      boxShadow: '0 24px 44px -14px rgba(0,0,0,0.88)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
                      style={{
                        background:
                          'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.28) 48%, rgba(255,255,255,0.08) 62%, transparent 85%)',
                      }}
                    />

                    <div className="relative z-10 px-5 pt-6 pb-6 flex flex-col items-center text-center">
                      <div className="text-[9px] font-black uppercase tracking-[0.28em] text-white/75">
                        KICKBASE LIGA SYSTEM
                      </div>

                      <div
                        className="relative my-5 w-28 h-28 flex items-center justify-center rounded-full"
                        style={{
                          background: `radial-gradient(circle, ${accent}48 0%, transparent 68%)`,
                        }}
                      >
                        <img
                          src={ligaLogo}
                          alt="Kickbase Ligasystem"
                          className="w-24 h-24 object-contain"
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
              )}
            </div>

            {/* Status & Primär-Button unter der Bühne */}
            {phase === 'sealed' || phase === 'opening' ? (
              <button
                type="button"
                disabled={phase !== 'sealed'}
                onClick={triggerAutoRip}
                className="mt-4 oct-pill px-5 py-2.5 bg-white/10 hover:bg-white/18 border border-white/15 text-white/90 text-[10.5px] font-black uppercase tracking-[0.2em] cursor-pointer transition-opacity disabled:opacity-0"
              >
                Tippen zum Aufreißen
              </button>
            ) : (
              <>
                <div className="mt-3 text-center space-y-1 min-h-[44px] flex flex-col items-center justify-center">
                  {!currentFlipped ? (
                    <div className="text-[11px] font-black uppercase tracking-[0.2em] text-white/75">
                      Tippen zum Aufdecken
                    </div>
                  ) : (
                    <>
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
                          {CARD_RARITY_META[current?.card?.type]?.label}
                        </div>
                      )}

                      {current?.isDuplicate && !current?.isHoloUpgrade && (
                        <div className="text-[11px] font-semibold text-white/55">
                          Doppelt (Wert: +{current.refundValue} Pkt)
                        </div>
                      )}
                      {current?.isNew && (
                        <div className="text-[11px] font-bold text-emerald-400">
                          Neu im Heft!
                        </div>
                      )}
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (!currentFlipped ? handleFlipCurrent() : handleAdvanceCard(-1))}
                  className="mt-2.5 oct-md px-6 py-3 bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                >
                  <span>
                    {!currentFlipped
                      ? 'Karte aufdecken'
                      : cardIndex < cards.length - 1
                        ? 'Nächste Karte'
                        : 'Ausbeute ansehen'}
                  </span>
                  <ChevronRight size={14} />
                </button>
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* PACK-AUSBEUTE                                                    */}
        {/* ================================================================ */}
        {phase === 'summary' && (
          <div className="w-full space-y-4">
            <div className="text-center">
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
            </div>

            <div className={`grid gap-2.5 ${cards.length === 3 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}`}>
              {cards.map((item, idx) => (
                <div key={`${item.card.id}-${idx}`}>
                  <TradingCard
                    card={item.card}
                    holo={item.isHolo}
                    badgeText={getBadgeText(item)}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              {canOpenAnother && (
                <button
                  type="button"
                  onClick={onOpenAnother}
                  className="oct-md oct-bd-none flex-1 py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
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
                  className={`oct-md flex-1 py-3 text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                    canOpenAnother
                      ? 'bg-white/12 hover:bg-white/20 border border-white/15 text-white'
                      : 'oct-bd-none bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white'
                  }`}
                >
                  <Layers size={14} />
                  <span>Im Heft ansehen</span>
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
