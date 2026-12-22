import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { ChevronRight, Layers, Sparkles, X } from '../ui/icons';
import ligaLogo from '../assets/logo.png';
import TradingCard, { TradingCardBack } from './TradingCard';
import { CARD_RARITY_META } from './tcgConfig';

// ============================================================================
// 60fps Folien-Booster-Aufreiß-Erlebnis (1:1 Wrapped-Physik!)
//  - Interaktive Aufreißlasche zum Rüberziehen (0 Re-Renders via DOM-Refs)
//  - Bei Klick auf den Button oder Antippen läuft eine flüssige Auto-Rip-Animation
//    von links nach rechts durch die Perforation, reißt die Folienkappe weg
//    und zündet den vertikalen Lichtstrahl + Hexagon-Schockwelle!
//  - WebKit/Safari-sicherer 180°-3D-Flip pro Karte + finale Pack-Übersicht
// ============================================================================

const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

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

export default function TcgPackOpening({
  opening, // { pack, cards: [{ card, isHolo, isNew, isHoloUpgrade, isDuplicate, refundValue }] }
  onClose,
  onGoToAlbum,
  canOpenAnother,
  onOpenAnother,
}) {
  const foilUid = useId().replace(/[:]/g, '');
  const [phase, setPhase] = useState('sealed'); // 'sealed' | 'auto_ripping' | 'ripping' | 'revealing' | 'summary'
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // DOM-Refs für 60fps-GPU-Aufreiß-Physik (0 React Re-Renders beim Ziehen!)
  const stripRef = useRef(null);
  const barRef = useRef(null);
  const perfGlowRef = useRef(null);
  const ripProgressRef = useRef(0);
  const dragRef = useRef({ active: false, startX: 0, moved: false });
  const timersRef = useRef([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const applyRipVisuals = useCallback((p, smooth = false, durationMs = 220) => {
    ripProgressRef.current = p;
    if (stripRef.current) {
      stripRef.current.style.transition = smooth
        ? `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
        : 'none';
      stripRef.current.style.transform = `translate3d(${(p * 32).toFixed(1)}px, ${(-p * 11).toFixed(1)}px, 0) rotate(${(p * 6.5).toFixed(2)}deg)`;
    }
    if (barRef.current) {
      barRef.current.style.transition = smooth ? `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none';
      barRef.current.style.transform = `scaleX(${Math.max(0.1, p).toFixed(3)})`;
    }
    if (perfGlowRef.current) {
      perfGlowRef.current.style.transition = smooth
        ? `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${Math.min(180, durationMs)}ms ease-out`
        : 'none';
      perfGlowRef.current.style.transform = `scaleX(${p.toFixed(3)})`;
      perfGlowRef.current.style.opacity = p > 0.02 ? '1' : '0';
    }
  }, []);

  useEffect(() => {
    clearTimers();
    setPhase('sealed');
    setCardIndex(0);
    setCardFlipped(false);
    ripProgressRef.current = 0;
    dragRef.current = { active: false, startX: 0, moved: false };
    requestAnimationFrame(() => applyRipVisuals(0, false));
    return clearTimers;
  }, [opening, clearTimers, applyRipVisuals]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase === 'summary') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  // Sofortiges Wegfliegen der Folie (nachdem der Nutzer selbst weit genug gezogen hat)
  const triggerBurstOpen = useCallback(() => {
    setPhase('ripping');
    const t = window.setTimeout(() => {
      setPhase('revealing');
      setCardIndex(0);
      setCardFlipped(false);
    }, 480);
    timersRef.current.push(t);
  }, []);

  // Button-Klick oder kurzes Antippen: animiert zuerst das sichtbare Aufreißen von links -> rechts!
  const triggerAnimatedRip = useCallback(() => {
    if (phase !== 'sealed') return;
    setPhase('auto_ripping');
    // Phase 1: Perforations-Strahl & Lasche ziehen sich in 320ms sichtbar durch
    requestAnimationFrame(() => {
      applyRipVisuals(1, true, 320);
    });
    // Phase 2: Kappe fliegt weg + Lichtstrahl + Hexagon-Schockwelle
    const t1 = window.setTimeout(() => {
      triggerBurstOpen();
    }, 310);
    timersRef.current.push(t1);
  }, [phase, applyRipVisuals, triggerBurstOpen]);

  // Interaktive Aufreißlaschen-Gesten (wie im Wrapped!)
  const onStripPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    dragRef.current = { active: true, startX: e.clientX, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onStripPointerMove = (e) => {
    e.stopPropagation();
    if (!dragRef.current.active || phase !== 'sealed') return;
    const width = Math.max(140, stripRef.current?.getBoundingClientRect()?.width || 236);
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) dragRef.current.moved = true;
    const next = Math.max(0, Math.min(1, dx / (width * 0.65)));
    applyRipVisuals(next, false);
    if (next >= 0.6) {
      dragRef.current.active = false;
      applyRipVisuals(1, false);
      triggerBurstOpen();
    }
  };

  const onStripPointerUp = (e) => {
    e.stopPropagation();
    if (!dragRef.current.active) return;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!moved) {
      triggerAnimatedRip();
    } else if (ripProgressRef.current < 0.6) {
      applyRipVisuals(0, true, 220);
    }
  };

  if (!opening) return null;
  const { pack, cards } = opening;
  const current = cards[cardIndex];
  const newCount = cards.filter((c) => c.isNew).length;
  const holoUpCount = cards.filter((c) => c.isHoloUpgrade).length;
  const accent = pack.accent || '#ff5c3e';

  const handleCardAction = () => {
    if (!cardFlipped) {
      setCardFlipped(true);
      return;
    }
    if (cardIndex < cards.length - 1) {
      setCardFlipped(false);
      setCardIndex((i) => i + 1);
    } else {
      setPhase('summary');
    }
  };

  const getBadgeText = (item) => {
    if (item.isHoloUpgrade) return 'HOLO-UPGRADE!';
    if (item.isNew && item.isHolo) return 'NEU · HOLO!';
    if (item.isNew) return 'NEU';
    return 'DOPPELT';
  };

  const isHighHit =
    current &&
    (current.card.type === 'trophy' ||
      current.card.type === 'manager' ||
      current.card.type === 'crest' ||
      current.isHolo);

  const isPackStage = phase === 'sealed' || phase === 'auto_ripping' || phase === 'ripping';

  const crimpStyle = {
    backgroundImage: [
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.48) 0px, rgba(255,255,255,0.48) 1.5px, rgba(3,7,18,0.68) 1.5px, rgba(3,7,18,0.68) 3.5px, rgba(255,255,255,0.14) 3.5px, rgba(255,255,255,0.14) 5px)',
      pack.foilGradient,
    ].join(', '),
  };

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[120] bg-[#05060b]/96 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`${pack.name} öffnen`}
    >
      {/* Top Bar */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 shrink-0">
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

      {/* Mitte: Interaktives Wrapped-Folienpack / Einzel-Reveal / Summary */}
      <div className="w-full max-w-md my-auto py-4 flex flex-col items-center justify-center relative">
        {isPackStage && (
          <div className="relative flex flex-col items-center justify-center w-full min-h-[380px]">
            {/* Vertikaler Energie-Lichtstrahl + Hexagon-Schockwelle beim Aufreißen (1:1 Wrapped!) */}
            {phase === 'ripping' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <Motion.div
                  initial={{ opacity: 0, scaleX: 0.25 }}
                  animate={{ opacity: [0, 0.96, 0], scaleX: [0.25, 1.4, 1.6] }}
                  transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-y-[-10%] w-36 will-change-transform"
                  style={{
                    background: `linear-gradient(180deg, transparent 0%, ${accent}88 30%, #ffffff 52%, ${accent}88 74%, transparent 100%)`,
                  }}
                />
                <Motion.svg
                  viewBox="0 0 100 100"
                  className="w-72 h-72 will-change-transform"
                  initial={{ scale: 0.4, opacity: 0.95 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 0.46, ease: 'easeOut' }}
                >
                  <polygon
                    points="50,4 92,27 92,73 50,96 8,73 8,27"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.8"
                  />
                </Motion.svg>
              </div>
            )}

            {/* ECHTES METALLISCHES FOLIEN-BOOSTER-PÄCKCHEN */}
            <div
              className="w-[242px] sm:w-[258px] relative"
              style={{
                boxShadow: `0 28px 50px -14px rgba(0,0,0,0.9), 0 0 42px -10px ${accent}55`,
              }}
            >
              {/* 1. OBERE GECRIMPTE AUFREISSLASCHE (interaktiv ziehbar!) */}
              <div
                ref={stripRef}
                onPointerDown={onStripPointerDown}
                onPointerMove={onStripPointerMove}
                onPointerUp={onStripPointerUp}
                onPointerCancel={() => {
                  dragRef.current.active = false;
                  if (phase === 'sealed') applyRipVisuals(0, true, 220);
                }}
                className="relative cursor-grab active:cursor-grabbing touch-none overflow-hidden will-change-transform"
                style={{
                  clipPath: SAWTOOTH_TOP_CLIP,
                  background: pack.foilGradient,
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.48)',
                  ...(phase === 'ripping'
                    ? {
                        transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease-out',
                        transform: 'translate3d(150px, -62px, 0) rotate(18deg)',
                        opacity: 0,
                      }
                    : null),
                }}
              >
                {/* Crimp-Siegelnaht oben */}
                <div className="h-[15px] w-full relative" style={crimpStyle}>
                  <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black/55" />
                </div>

                {/* Metallisches Aufreiß-Band */}
                <div className="relative px-4 pt-2 pb-2.5">
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className="text-[10px] font-black uppercase tracking-[0.22em]"
                      style={{ color: '#ffffff', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                    >
                      AUFREISSEN
                    </span>
                    <span className="inline-flex items-center text-white">
                      <ChevronRight size={14} strokeWidth={3} />
                      <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-65" />
                    </span>
                  </div>

                  {/* Fortschrittslinie beim Ziehen / Auto-Rip */}
                  <div className="relative z-10 mt-1.5 h-[3px] bg-black/45 rounded-full overflow-hidden">
                    <div
                      ref={barRef}
                      className="h-full w-full origin-left rounded-full will-change-transform"
                      style={{
                        transform: 'scaleX(0.1)',
                        background: `linear-gradient(90deg, #ffffff, ${accent}, #fef08a)`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* 2. FOLIEN-PERFORATIONSLINIE MIT LINKER & RECHTER KERBE + GLÜHSTRAHL */}
              <div className="relative h-[6px] w-full flex items-center overflow-visible">
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                  style={{
                    borderTop: '4px solid transparent',
                    borderBottom: '4px solid transparent',
                    borderLeft: '6px solid #05060b',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-0 h-0 z-20"
                  style={{
                    borderTop: '4px solid transparent',
                    borderBottom: '4px solid transparent',
                    borderRight: '6px solid #05060b',
                  }}
                />
                <div className="w-full h-[5px] bg-[#060913] flex items-center relative overflow-hidden">
                  <div
                    className="w-full border-t border-dashed border-white/40"
                    style={{ opacity: phase === 'ripping' ? 0 : 0.7 }}
                  />
                  {/* Aufreiß-Glühlinie von links nach rechts */}
                  <div
                    ref={perfGlowRef}
                    className="absolute inset-0 origin-left will-change-transform"
                    style={{
                      transform: 'scaleX(0)',
                      opacity: 0,
                      background: `linear-gradient(90deg, #ffffff, ${accent}, #fef08a)`,
                      boxShadow: `0 0 12px ${accent}`,
                    }}
                  />
                </div>
              </div>

              {/* 3. FOLIEN-PACK-KÖRPER (gleitet beim Öffnen nach unten weg!) */}
              <div
                onClick={triggerAnimatedRip}
                className="relative overflow-hidden cursor-pointer will-change-transform"
                style={{
                  clipPath: SAWTOOTH_BOTTOM_CLIP,
                  background: pack.foilGradient,
                  ...(phase === 'ripping'
                    ? {
                        transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease-out',
                        transform: 'translate3d(0, 74px, 0) scale(0.94)',
                        opacity: 0,
                      }
                    : null),
                }}
              >
                <FoilCrinkleOverlay idPrefix={foilUid} />

                {/* Animierter Folien-Glanz */}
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

                {/* Crimp-Siegelnaht unten */}
                <div className="h-[15px] w-full relative" style={crimpStyle}>
                  <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[1.5px] bg-black/55" />
                </div>
              </div>
            </div>

            {/* Dezenter Fallback-Button (löst dieselbe sichtbare Aufreiß-Animation aus!) */}
            <button
              type="button"
              disabled={phase !== 'sealed'}
              onClick={triggerAnimatedRip}
              className="mt-6 oct-pill px-5 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-white/85 text-[10px] font-black uppercase tracking-[0.2em] cursor-pointer transition-all disabled:opacity-0"
            >
              Oder hier tippen zum Aufreißen
            </button>
          </div>
        )}

        {phase === 'revealing' && current && (
          <div className="w-full flex flex-col items-center">
            <div className="flex items-center gap-1.5 mb-4">
              {cards.map((item, idx) => (
                <span
                  key={`${item.card.id}-${idx}`}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === cardIndex ? 26 : 8,
                    backgroundColor:
                      idx < cardIndex
                        ? 'rgba(255,255,255,0.45)'
                        : idx === cardIndex
                          ? accent
                          : 'rgba(255,255,255,0.16)',
                  }}
                />
              ))}
            </div>

            <AnimatePresence mode="wait">
              <Motion.div
                key={`${current.card.id}-${cardIndex}`}
                initial={{ opacity: 0, scale: 0.88, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, x: -60, scale: 0.9 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={handleCardAction}
                className="relative w-[245px] sm:w-[275px] cursor-pointer"
                style={{ perspective: '1200px' }}
              >
                {isHighHit && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-6 rounded-full blur-3xl transition-opacity duration-500"
                    style={{
                      backgroundColor: current.card.accent || accent,
                      opacity: cardFlipped ? 0.58 : 0.28,
                    }}
                  />
                )}

                <div
                  className="relative w-full aspect-[5/7]"
                  style={{
                    transform: `rotateY(${cardFlipped ? 180 : 0}deg)`,
                    transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                    transformStyle: 'preserve-3d',
                    willChange: 'transform',
                  }}
                >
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
                      mystery
                      accentOverride={isHighHit ? current.card.accent || accent : accent}
                      in3dFlip
                    />
                  </div>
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
              </Motion.div>
            </AnimatePresence>

            <div className="mt-5 text-center space-y-1 min-h-[38px]">
              {!cardFlipped ? (
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-white/75">
                  Tippe auf die Karte zum Umdrehen
                </div>
              ) : (
                <>
                  <div className="text-[11px] font-black uppercase tracking-[0.18em] text-white/75">
                    {CARD_RARITY_META[current.card.type]?.label}
                    {current.isHolo ? ' · PRISM HOLO' : ''}
                  </div>
                  {current.isDuplicate && !current.isHoloUpgrade && (
                    <div className="text-[11px] font-semibold text-white/55">
                      Im Doppelten-Stapel gesichert (Wert: +{current.refundValue} Pkt)
                    </div>
                  )}
                  {current.isNew && (
                    <div className="text-[11px] font-bold text-emerald-400">
                      Bereit zum Einheften im Sammelheft!
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleCardAction}
              className="mt-4 oct-md px-6 py-3 bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>
                {!cardFlipped
                  ? 'Karte aufdecken'
                  : cardIndex < cards.length - 1
                    ? 'Nächste Karte'
                    : 'Übersicht ansehen'}
              </span>
              <ChevronRight size={14} />
            </button>
          </div>
        )}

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
                <Motion.div
                  key={`${item.card.id}-${idx}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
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
              {newCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAlbum();
                  }}
                  className="oct-md flex-1 py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Layers size={14} />
                  <span>Jetzt im Heft einheften</span>
                </button>
              )}

              {canOpenAnother && (
                <button
                  type="button"
                  onClick={onOpenAnother}
                  className="oct-md flex-1 py-3 bg-white/12 hover:bg-white/20 border border-white/15 text-white text-xs font-black uppercase tracking-widest cursor-pointer"
                >
                  Noch 1× {pack.name} ({pack.price} Pkt)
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
