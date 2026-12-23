import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
// Ultraleichte 60/120fps Folien-Booster-Engine (Zero Blur Filters, Zero Lag!)
//  - Echtes 2-teiliges Folien-Aufreißen: rechte Seite bleibt verschweißt,
//    während die linke Lasche direkt am Riss-Punkt abhebt, sich hochbiegt
//    und die offene Folien-Öffnung + Oberkante der Karten freilegt!
//  - Nahtloses Herausgleiten des Kartenstapels aus der geöffneten Hülle
//  - Reiner GPU-CSS-3D-Flip + 1:1 Hand-Swipe ohne Framer-Motion-Ruckler
// ============================================================================

const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

const CARD_CHAMFER =
  'polygon(5.2% 0%, 94.8% 0%, 100% 3.7%, 100% 96.3%, 94.8% 100%, 5.2% 100%, 0% 96.3%, 0% 3.7%)';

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

// Ultraleichter Proxy für die hinteren Karten im Stapel (0 SVG-Patterns, 0 GPU-Last!)
function StackBackProxy({ accent, style }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute w-[246px] sm:w-[274px] aspect-[5/7]"
      style={{
        clipPath: CARD_CHAMFER,
        background: `radial-gradient(circle at 50% 45%, ${accent}22 0%, #0b0e18 60%, #05060b 100%)`,
        border: `1px solid ${accent}44`,
        ...style,
      }}
    />
  );
}

// ============================================================================
// Haupt-Modal: Echtes Folien-Aufreißen & flüssiges 60fps-Karten-Aufdecken
// ============================================================================
export default function TcgPackOpening({
  opening, // { pack, cards: [...] }
  onClose,
  onGoToAlbum,
  canOpenAnother,
  onOpenAnother,
}) {
  // 'sealed' -> 'tearing' -> 'emerging' -> 'revealing' -> 'summary'
  const [phase, setPhase] = useState('sealed');
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [dismissingDir, setDismissingDir] = useState(0); // -1 left, 1 right, 0 idle
  const [muted, setMuted] = useState(() => isTcgSoundMuted());

  // 100 % GPU-DOM-Refs fürs physische 2-Teile-Aufreißen (0 React Re-Renders!)
  const attachedStripRef = useRef(null); // rechte noch verschweißte Hälfte
  const tornFlapRef = useRef(null); // linke abgerissene & hochgebogene Lasche
  const openMouthRef = useRef(null); // offener dunkler Folien-Mund + Kartenoberkante
  const tearPointRef = useRef(null); // glühender Riss-Scheitelpunkt am Finger
  const pouchRef = useRef(null); // Pack-Körper (leichter Gegenzug + gleitet nach unten weg)
  const emergingStackRef = useRef(null); // echter Kartenstapel der aus der Hülle hochgleitet

  // 60fps Hand-Swipe-Ref für die aufgedeckte Karte
  const activeCardRef = useRef(null);
  const cardDragRef = useRef({ active: false, startX: 0, startY: 0, dx: 0, moved: false });

  const ripRef = useRef(0);
  const tearDragRef = useRef({ active: false, startX: 0, moved: false, width: 252 });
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

  // Alle Kartenbilder schon im geschlossenen Zustand vorladen
  useEffect(() => {
    if (!opening?.cards) return;
    opening.cards.forEach(({ card }) => {
      [card?.imageUrl, card?.logoUrl, card?.teamLogoUrl].forEach((url) => {
        if (!url) return;
        const img = new Image();
        img.src = url;
      });
    });
  }, [opening]);

  // Zeichnet den physischen Riss-Zustand (p = 0..1) rein über GPU transform + clipPath
  const paintTear = useCallback((rawP) => {
    const p = Math.max(0, Math.min(1, rawP));
    ripRef.current = p;
    const pct = (p * 100).toFixed(2);

    // 1. Rechte noch verschweißte Hälfte bleibt exakt bündig am Pack!
    if (attachedStripRef.current) {
      attachedStripRef.current.style.clipPath = `inset(0 0 0 ${pct}%)`;
    }

    // 2. Linke abgerissene Lasche wächst bis p% und biegt sich am Riss-Punkt nach oben/hinten auf!
    if (tornFlapRef.current) {
      tornFlapRef.current.style.opacity = p > 0.01 ? '1' : '0';
      tornFlapRef.current.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`;
      tornFlapRef.current.style.transformOrigin = `${pct}% 100%`;
      const liftY = -(p * 16 + Math.pow(p, 1.8) * 14);
      const peelRot = -(12 + p * 16);
      const shiftX = -p * 8;
      tornFlapRef.current.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${peelRot.toFixed(2)}deg)`;
    }

    // 3. Offene Folien-Öffnung + hervorblitzende Oberkante der Karten (0..p%)
    if (openMouthRef.current) {
      openMouthRef.current.style.opacity = p > 0.02 ? '1' : '0';
      openMouthRef.current.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`;
      openMouthRef.current.style.transform = `translate3d(0, ${(-p * 6).toFixed(1)}px, 0)`;
    }

    // 4. Feiner weißer Glanzpunkt exakt am beweglichen Riss-Punkt
    if (tearPointRef.current) {
      tearPointRef.current.style.left = `${pct}%`;
      tearPointRef.current.style.opacity = p > 0.02 && p < 0.99 ? '1' : '0';
    }

    // 5. Leichter natürlicher Gegenzug am Pack-Körper beim Reißen
    if (pouchRef.current) {
      const tilt = -p * 1.6;
      const pushY = p * 4;
      pouchRef.current.style.transform = `translate3d(0, ${pushY.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    }
  }, []);

  // Reset bei neuem Pack
  useEffect(() => {
    clearAsync();
    setPhase('sealed');
    setCardIndex(0);
    setCardFlipped(false);
    setDismissingDir(0);
    ripRef.current = 0;
    tearDragRef.current = { active: false, startX: 0, moved: false, width: 252 };
    requestAnimationFrame(() => paintTear(0));
    return clearAsync;
  }, [opening, clearAsync, paintTear]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase === 'summary') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  // Nahtloser Übergang nach 100 % Riss: Kappe fliegt weg, Hülle gleitet runter, Stapel fährt hoch!
  const startEmergence = useCallback(() => {
    clearAsync();
    playFoilRipSound();
    triggerHaptic([12, 22, 16]);
    setPhase('emerging');

    // Ein Frame nach State-Wechsel die reinen GPU-Transitions starten
    requestAnimationFrame(() => {
      if (tornFlapRef.current) {
        tornFlapRef.current.style.transition =
          'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease-out';
        tornFlapRef.current.style.transform = 'translate3d(70px, -135px, 0) rotate(-32deg) scale(0.92)';
        tornFlapRef.current.style.opacity = '0';
      }
      if (pouchRef.current) {
        pouchRef.current.style.transition =
          'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease-out';
        pouchRef.current.style.transform = 'translate3d(0, 145px, 0) scale(0.92)';
        pouchRef.current.style.opacity = '0';
      }
      if (emergingStackRef.current) {
        emergingStackRef.current.style.transition =
          'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out';
        emergingStackRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
        emergingStackRef.current.style.opacity = '1';
      }
    });

    const t = window.setTimeout(() => {
      setPhase('revealing');
      setCardIndex(0);
      setCardFlipped(false);
    }, 480);
    timersRef.current.push(t);
  }, [clearAsync]);

  // Echte rAF-Riss-Animation (für Tap oder zum Fertigziehen nach kurzem Wischen)
  const animateTearTo = useCallback(
    (target, durationMs, onDone) => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const start = ripRef.current;
      const t0 = performance.now();

      const tick = (now) => {
        const u = Math.min(1, (now - t0) / durationMs);
        // Natürliche Folien-Riss-Kurve: kleiner Anfangswiderstand, dann zügiges Durchreißen
        const ease =
          target > start
            ? u < 0.3
              ? 2.2 * u * u
              : 1 - Math.pow(1 - u, 2.8)
            : 1 - Math.pow(1 - u, 3);
        paintTear(start + (target - start) * ease);
        if (u < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          onDone?.();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [paintTear]
  );

  const triggerAutoTear = useCallback(() => {
    if (phase !== 'sealed') return;
    setPhase('tearing');
    animateTearTo(1, 410, startEmergence);
  }, [phase, animateTearTo, startEmergence]);

  const onTearPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    tearDragRef.current = {
      active: true,
      startX: e.clientX,
      moved: false,
      width: Math.max(160, rect.width || 252),
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onTearPointerMove = (e) => {
    e.stopPropagation();
    if (!tearDragRef.current.active || phase !== 'sealed') return;
    const dx = e.clientX - tearDragRef.current.startX;
    if (Math.abs(dx) > 6) tearDragRef.current.moved = true;
    const next = Math.max(0, Math.min(1, dx / (tearDragRef.current.width * 0.82)));
    paintTear(next);
    if (next >= 0.84) {
      tearDragRef.current.active = false;
      setPhase('tearing');
      animateTearTo(1, 110, startEmergence);
    }
  };

  const onTearPointerUp = (e) => {
    e.stopPropagation();
    if (!tearDragRef.current.active) return;
    const moved = tearDragRef.current.moved;
    tearDragRef.current.active = false;
    if (!moved) {
      triggerAutoTear();
    } else if (ripRef.current >= 0.45) {
      setPhase('tearing');
      animateTearTo(1, 180, startEmergence);
    } else {
      animateTearTo(0, 220);
    }
  };

  // Beste Seltenheit im Pack für dezenten Licht-Tease beim Öffnen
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
  const hitCallout = cardFlipped ? getHitCallout(current) : null;

  const handleFlip = () => {
    if (cardFlipped || dismissingDir !== 0 || !current) return;
    setCardFlipped(true);
    playCardFlipSound(currentTier);
    if (isCurrentBigHit) triggerHaptic([16, 26, 30]);
    else triggerHaptic(10);
  };

  const handleDismissCard = (dir = -1) => {
    if (dismissingDir !== 0) return;
    playCardSwipeSound();
    setDismissingDir(dir);
    if (activeCardRef.current) {
      activeCardRef.current.style.transition =
        'transform 240ms cubic-bezier(0.32, 0, 0.67, 0), opacity 210ms ease-out';
      activeCardRef.current.style.transform = `translate3d(${dir * 290}px, 24px, 0) rotate(${dir * 16}deg) scale(0.9)`;
      activeCardRef.current.style.opacity = '0';
    }
    const t = window.setTimeout(() => {
      if (cardIndex < cards.length - 1) {
        setCardFlipped(false);
        setCardIndex((i) => i + 1);
        setDismissingDir(0);
        // Nächste Karte sauber zurücksetzen (springt direkt aus Stapel nach vorne!)
        requestAnimationFrame(() => {
          if (activeCardRef.current) {
            activeCardRef.current.style.transition = 'none';
            activeCardRef.current.style.transform = 'translate3d(0, 12px, 0) scale(0.95)';
            activeCardRef.current.style.opacity = '0.9';
            requestAnimationFrame(() => {
              if (activeCardRef.current) {
                activeCardRef.current.style.transition =
                  'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out';
                activeCardRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
                activeCardRef.current.style.opacity = '1';
              }
            });
          }
        });
      } else {
        setDismissingDir(0);
        setPhase('summary');
      }
    }, 220);
    timersRef.current.push(t);
  };

  // Direkte 60fps-Hand-Physik auf der aktiven Karte (Tap = Flip / Next, Swipe = Wegwischen)
  const onCardPointerDown = (e) => {
    if (dismissingDir !== 0) return;
    cardDragRef.current = { active: true, startX: e.clientX, startY: e.clientY, dx: 0, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onCardPointerMove = (e) => {
    if (!cardDragRef.current.active || dismissingDir !== 0) return;
    const dx = e.clientX - cardDragRef.current.startX;
    const dy = e.clientY - cardDragRef.current.startY;
    if (Math.hypot(dx, dy) > 8) cardDragRef.current.moved = true;
    cardDragRef.current.dx = dx;

    if (cardFlipped && activeCardRef.current) {
      const rot = Math.max(-16, Math.min(16, dx * 0.07));
      const liftY = Math.min(14, Math.abs(dx) * 0.05);
      const fade = Math.max(0.5, 1 - Math.abs(dx) / 360);
      activeCardRef.current.style.transition = 'none';
      activeCardRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      activeCardRef.current.style.opacity = fade.toFixed(3);
    }
  };

  const resetActiveCardDom = () => {
    if (!activeCardRef.current) return;
    activeCardRef.current.style.transition =
      'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out';
    activeCardRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
    activeCardRef.current.style.opacity = '1';
  };

  const onCardPointerUp = () => {
    if (!cardDragRef.current.active) return;
    const { dx, moved } = cardDragRef.current;
    cardDragRef.current.active = false;

    if (!cardFlipped) {
      handleFlip();
      return;
    }
    if (Math.abs(dx) > 54) {
      handleDismissCard(dx >= 0 ? 1 : -1);
      return;
    }
    resetActiveCardDom();
    if (!moved) {
      handleDismissCard(-1);
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setTcgSoundMuted(next);
      return next;
    });
  };

  const isPackStage = phase === 'sealed' || phase === 'tearing' || phase === 'emerging';

  const crimpStyle = {
    backgroundImage: [
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(255,255,255,0.14) 3.5px, rgba(255,255,255,0.14) 5px)',
      pack.foilGradient,
    ].join(', '),
  };

  // Wiederverwendbarer Inhalt der oberen Aufreißlasche (behält Sägezahn-Kante beim Teilen!)
  const renderTopStripContent = (isTornHalf = false) => (
    <div
      className="w-full h-full overflow-hidden"
      style={{
        clipPath: SAWTOOTH_TOP_CLIP,
        background: pack.foilGradient,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.48)',
      }}
    >
      <div className="h-[15px] w-full relative" style={crimpStyle}>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55" />
      </div>
      <div className="relative px-4 pt-2 pb-2.5 flex items-center justify-between gap-2">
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
      {/* Silberne metallische Folien-Unterseite an der abgerissenen Kante! */}
      {isTornHalf && (
        <div
          aria-hidden="true"
          className="w-full h-[3px]"
          style={{
            background: 'linear-gradient(90deg, #e2e8f0, #ffffff, #94a3b8)',
          }}
        />
      )}
    </div>
  );

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[120] flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto overflow-x-hidden select-none"
      style={{
        // 100 % blickdichter dunkler Studio-Hintergrund (nichts von der App darunter scheint durch!)
        backgroundColor: '#05060b',
        backgroundImage: `radial-gradient(circle at 50% 42%, ${
          phase === 'revealing' && cardFlipped && isCurrentBigHit ? currentGlowColor : accent
        }33 0%, rgba(7, 9, 16, 0.94) 48%, #040509 100%)`,
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${pack.name} öffnen`}
    >
      {/* Top Bar */}
      <div className="relative z-20 w-full max-w-md flex items-center justify-between gap-2 shrink-0">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>
            {pack.name}
          </div>
          <div className="text-xs font-bold text-white/65">
            {isPackStage
              ? 'Von links nach rechts aufreißen'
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

      {/* Mitte: Bühne */}
      <div className="relative z-10 w-full max-w-md my-auto py-3 flex flex-col items-center justify-center">
        {/* ================================================================ */}
        {/* AKT 1 & 2: ECHTES 2-TEILE-FOLIEN-AUFREISSEN + KARTEN-AUSFAHRT    */}
        {/* ================================================================ */}
        {isPackStage && (
          <div className="relative flex flex-col items-center justify-center w-full min-h-[400px]">
            {/* Der echte Kartenstapel (ruht unsichtbar in der Hülle & gleitet bei 'emerging' HOCH!) */}
            <div
              ref={emergingStackRef}
              className="pointer-events-none absolute z-15 w-[246px] sm:w-[274px] will-change-transform"
              style={{
                opacity: 0,
                transform: 'translate3d(0, 74px, 0) scale(0.84)',
              }}
            >
              <TradingCardBack
                card={cards[0]?.card}
                holo={cards[0]?.isHolo}
                accentOverride={burstAccent}
                in3dFlip
              />
            </div>

            {/* FOLIEN-BOOSTER-PACK */}
            <div className="w-[248px] sm:w-[264px] relative">
              {/* INTERAKTIVE AUFREISS-ZONE OBEN (2 echte Folien-Schichten: verschweißt rechts + abgerissen links!) */}
              <div
                onPointerDown={onTearPointerDown}
                onPointerMove={onTearPointerMove}
                onPointerUp={onTearPointerUp}
                onPointerCancel={() => {
                  tearDragRef.current.active = false;
                  if (phase === 'sealed') animateTearTo(0, 220);
                }}
                className="relative z-30 h-[50px] w-full cursor-grab active:cursor-grabbing touch-none overflow-visible"
              >
                {/* A) GEÖFFNETER FOLIEN-MUND + HERVORBLITZENDE KARTEN-OBERKANTE (erscheint genau unter dem Riss!) */}
                <div
                  ref={openMouthRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[4px] bottom-[-6px] h-[22px] z-10 will-change-transform"
                  style={{
                    opacity: 0,
                    clipPath: 'inset(0 100% 0 0)',
                  }}
                >
                  {/* Dunkles Folien-Innere */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-[14px] rounded-t-sm"
                    style={{
                      background: `linear-gradient(180deg, #04050a 0%, ${burstAccent}55 100%)`,
                      borderTop: '1px solid rgba(255,255,255,0.28)',
                    }}
                  />
                  {/* Oberkante der ersten Karte blitzt im offenen Spalt auf! */}
                  <div
                    className="absolute inset-x-[14px] bottom-[2px] h-[15px] rounded-t-[3px]"
                    style={{
                      background: `linear-gradient(180deg, ${burstAccent} 0%, #0f1320 45%, #06080f 100%)`,
                      borderTop: '1.5px solid #ffffff',
                    }}
                  />
                </div>

                {/* B) RECHTE, NOCH VERSCHWEISSTE HÄLFTE DER LASCHE (bleibt exakt am Pack!) */}
                <div
                  ref={attachedStripRef}
                  className="absolute inset-0 z-20"
                  style={{ clipPath: 'inset(0 0 0 0%)' }}
                >
                  {renderTopStripContent(false)}
                </div>

                {/* C) LINKE, ABGERISSENE & HOCHGEBOGENE FOLIEN-LASCHE (biegt sich am Riss-Punkt hoch!) */}
                <div
                  ref={tornFlapRef}
                  className="absolute inset-0 z-30 will-change-transform"
                  style={{
                    opacity: 0,
                    clipPath: 'inset(0 100% 0 0)',
                  }}
                >
                  {renderTopStripContent(true)}
                </div>

                {/* D) PERFORATIONS-KERBEN & BEWEGLICHER RISS-GLANZPUNKT */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-[-3px] h-[6px] z-40 flex items-center"
                >
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-0"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderLeft: '6px solid #05060b',
                    }}
                  />
                  <div
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0"
                    style={{
                      borderTop: '4px solid transparent',
                      borderBottom: '4px solid transparent',
                      borderRight: '6px solid #05060b',
                    }}
                  />
                  <div
                    className="w-full border-t border-dashed border-white/40"
                    style={{ opacity: phase === 'emerging' ? 0 : 0.7 }}
                  />
                  <div
                    ref={tearPointRef}
                    className="absolute top-1/2 w-6 h-6 rounded-full -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: '0%',
                      opacity: 0,
                      background: `radial-gradient(circle, #ffffff 0%, ${burstAccent} 45%, transparent 72%)`,
                    }}
                  />
                </div>
              </div>

              {/* FOLIEN-PACK-KÖRPER (reiner GPU-Layer, gleitet beim Öffnen nach unten weg) */}
              <div
                ref={pouchRef}
                onClick={triggerAutoTear}
                className="relative z-20 overflow-hidden cursor-pointer will-change-transform"
                style={{
                  clipPath: SAWTOOTH_BOTTOM_CLIP,
                  background: pack.foilGradient,
                  boxShadow: '0 24px 44px -14px rgba(0,0,0,0.88)',
                }}
              >
                {/* Dezenter statischer Folien-Falten-Lichtreflex (reines CSS, 0 SVG-Overhead!) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, transparent 28%, rgba(0,0,0,0.18) 54%, rgba(255,255,255,0.12) 78%, transparent 100%)',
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

            <button
              type="button"
              disabled={phase !== 'sealed'}
              onClick={triggerAutoTear}
              className="mt-6 oct-pill px-5 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white/85 text-[10px] font-black uppercase tracking-[0.2em] cursor-pointer transition-opacity disabled:opacity-0"
            >
              Tippen zum Aufreißen
            </button>
          </div>
        )}

        {/* ================================================================ */}
        {/* AKT 3: REINER 60FPS GPU-STAPEL, 3D-FLIP & 1:1 HAND-SWIPE         */}
        {/* ================================================================ */}
        {phase === 'revealing' && current && (
          <div className="w-full flex flex-col items-center">
            {/* Fortschritts-Pills */}
            <div className="flex items-center gap-1.5 mb-4">
              {cards.map((item, idx) => {
                const t = getRarityTier(item);
                const doneCol =
                  t === 'trophy' ? '#f4c542' : t === 'holo' ? '#38bdf8' : 'rgba(255,255,255,0.45)';
                return (
                  <span
                    key={`${item.card.id}-${idx}`}
                    className="h-1.5 rounded-full transition-all duration-200"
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

            {/* Physischer Kartenstapel */}
            <div className="relative flex items-center justify-center min-h-[360px] sm:min-h-[396px] w-full">
              {/* Reiner CSS-Radial-Glow (kein blur-Filter -> 120fps!) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[340px] h-[340px] rounded-full transition-opacity duration-400"
                style={{
                  background: `radial-gradient(circle, ${currentGlowColor}66 0%, ${currentGlowColor}14 48%, transparent 72%)`,
                  opacity: cardFlipped ? (isCurrentBigHit ? 0.95 : 0.45) : isCurrentBigHit ? 0.55 : 0.2,
                }}
              />

              {/* Ultraleichte hintere Stapel-Karten */}
              {remainingAfter >= 2 && (
                <StackBackProxy
                  accent={accent}
                  style={{
                    zIndex: 1,
                    transform: 'translate3d(0, 18px, 0) scale(0.90) rotate(2deg)',
                    opacity: 0.45,
                  }}
                />
              )}
              {remainingAfter >= 1 && (
                <StackBackProxy
                  accent={accent}
                  style={{
                    zIndex: 2,
                    transform: cardFlipped
                      ? 'translate3d(0, 8px, 0) scale(0.955) rotate(-1.2deg)'
                      : 'translate3d(0, 10px, 0) scale(0.945) rotate(-1.5deg)',
                    opacity: 0.78,
                    transition: 'transform 220ms ease-out',
                  }}
                />
              )}

              {/* Aktive Karte (direkt auf GPU, 0 Re-Render-Drag, 100 % WebKit-sicherer 3D-Flip!) */}
              <div
                ref={activeCardRef}
                onPointerDown={onCardPointerDown}
                onPointerMove={onCardPointerMove}
                onPointerUp={onCardPointerUp}
                onPointerCancel={() => {
                  cardDragRef.current.active = false;
                  resetActiveCardDom();
                }}
                className="relative z-10 w-[246px] sm:w-[274px] cursor-pointer touch-none will-change-transform"
                style={{ perspective: '1200px' }}
              >
                <div
                  key={`flip-${current.card.id}-${cardIndex}`}
                  className="relative w-full aspect-[5/7] will-change-transform"
                  style={{
                    transform: `rotateY(${cardFlipped ? 180 : 0}deg) scale(${cardFlipped ? 1 : 0.985})`,
                    transition: isCurrentBigHit
                      ? 'transform 560ms cubic-bezier(0.22, 1.06, 0.36, 1)'
                      : 'transform 460ms cubic-bezier(0.22, 1.03, 0.36, 1)',
                    transformStyle: 'preserve-3d',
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
                      card={current.card}
                      holo={current.isHolo}
                      accentOverride={isCurrentBigHit ? currentGlowColor : accent}
                      in3dFlip
                    />
                  </div>

                  {/* Vorderseite */}
                  <div
                    className="absolute inset-0"
                    style={{
                      transform: 'rotateY(180deg) translateZ(1px)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <TradingCard
                      card={current.card}
                      holo={current.isHolo}
                      badgeText={getBadgeText(current)}
                      in3dFlip
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Rarity Callout & Status */}
            <div className="mt-4 text-center space-y-1 min-h-[44px] flex flex-col items-center justify-center">
              {!cardFlipped ? (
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
                      {CARD_RARITY_META[current.card.type]?.label}
                    </div>
                  )}

                  {current.isDuplicate && !current.isHoloUpgrade && (
                    <div className="text-[11px] font-semibold text-white/55">
                      Doppelt (Wert: +{current.refundValue} Pkt)
                    </div>
                  )}
                  {current.isNew && (
                    <div className="text-[11px] font-bold text-emerald-400">
                      Neu im Heft!
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => (!cardFlipped ? handleFlip() : handleDismissCard(-1))}
              className="mt-3 oct-md px-6 py-3 bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span>
                {!cardFlipped
                  ? 'Karte aufdecken'
                  : cardIndex < cards.length - 1
                    ? 'Nächste Karte'
                    : 'Ausbeute ansehen'}
              </span>
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* ================================================================ */}
        {/* AKT 4: PACK-AUSBEUTE                                             */}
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
