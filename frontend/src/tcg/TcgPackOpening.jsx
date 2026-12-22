import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { ChevronRight, Layers, Sparkles, X } from '../ui/icons';
import ligaLogo from '../assets/logo.png';
import TradingCard, { TradingCardBack } from './TradingCard';
import { CARD_RARITY_META } from './tcgConfig';

// ============================================================================
// 60fps Folien-Päckchen-Aufreiß-Erlebnis + Karten-Einzelreveal + Übersicht
// ============================================================================

const SAWTOOTH_TOP_CLIP =
  'polygon(0% 5px, 5% 0%, 10% 5px, 15% 0%, 20% 5px, 25% 0%, 30% 5px, 35% 0%, 40% 5px, 45% 0%, 50% 5px, 55% 0%, 60% 5px, 65% 0%, 70% 5px, 75% 0%, 80% 5px, 85% 0%, 90% 5px, 95% 0%, 100% 5px, 100% 100%, 0% 100%)';

const SAWTOOTH_BOTTOM_CLIP =
  'polygon(0% 0%, 100% 0%, 100% calc(100% - 5px), 95% 100%, 90% calc(100% - 5px), 85% 100%, 80% calc(100% - 5px), 75% 100%, 70% calc(100% - 5px), 65% 100%, 60% calc(100% - 5px), 55% 100%, 50% calc(100% - 5px), 45% 100%, 40% calc(100% - 5px), 35% 100%, 30% calc(100% - 5px), 25% 100%, 20% calc(100% - 5px), 15% 100%, 10% calc(100% - 5px), 5% 100%, 0% calc(100% - 5px))';

// Wiederverwendbares Mini-Folien-Päckchen für Store & Opening
export function FoilPackVisual({ pack, compact = false, tearing = false }) {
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
      {/* Oberer Abreißstreifen (fliegt beim Öffnen ab) */}
      <Motion.div
        animate={
          tearing
            ? { y: -64, x: 26, rotate: -14, opacity: 0 }
            : { y: 0, x: 0, rotate: 0, opacity: 1 }
        }
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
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

      {/* Pack-Körper */}
      <Motion.div
        animate={tearing ? { scale: 1.06, opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={{ duration: 0.42, delay: tearing ? 0.14 : 0, ease: [0.22, 1, 0.36, 1] }}
        className="w-full relative overflow-hidden flex flex-col items-center justify-between text-center"
        style={{
          height: compact ? 82 : 264,
          background: pack.foilGradient,
          borderTop: `1px solid ${accent}88`,
          borderBottom: `1px solid ${accent}66`,
          padding: compact ? '6px 4px' : '22px 16px',
        }}
      >
        {/* Animierter metallischer Folien-Glanz */}
        <div
          aria-hidden="true"
          className="kb-foil-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/2"
          style={{
            background:
              'linear-gradient(108deg, transparent 15%, rgba(255,255,255,0.42) 48%, rgba(255,255,255,0.12) 60%, transparent 82%)',
          }}
        />

        {!compact && (
          <div className="relative z-10 text-[9px] font-black uppercase tracking-[0.26em] text-white/75">
            KICKBASE LIGASYSTEM
          </div>
        )}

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
          {!compact && (
            <>
              <div className="mt-4 text-xl font-black uppercase tracking-tight text-white leading-none">
                {pack.name}
              </div>
              <div
                className="mt-1.5 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] rounded-sm"
                style={{ backgroundColor: accent, color: '#07080d' }}
              >
                {pack.cardCount} KARTEN
              </div>
            </>
          )}
        </div>

        {compact ? (
          <div
            className="relative z-10 text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm leading-none"
            style={{ backgroundColor: 'rgba(7,8,13,0.78)', color: accent }}
          >
            {pack.cardCount}×
          </div>
        ) : (
          <div className="relative z-10 text-[9px] font-bold uppercase tracking-[0.18em] text-white/65">
            SEASON 26/27 · EDITION
          </div>
        )}
      </Motion.div>

      {/* Unterer Siegel-Rand */}
      <Motion.div
        animate={tearing ? { y: 40, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ duration: 0.4, delay: tearing ? 0.14 : 0 }}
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
  const [phase, setPhase] = useState('sealed'); // 'sealed' | 'ripping' | 'revealing' | 'summary'
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  useEffect(() => {
    setPhase('sealed');
    setCardIndex(0);
    setCardFlipped(false);
  }, [opening]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && phase === 'summary') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  if (!opening) return null;
  const { pack, cards } = opening;
  const current = cards[cardIndex];
  const newCount = cards.filter((c) => c.isNew).length;
  const holoUpCount = cards.filter((c) => c.isHoloUpgrade).length;

  const handleRip = () => {
    if (phase !== 'sealed') return;
    setPhase('ripping');
    window.setTimeout(() => {
      setPhase('revealing');
      setCardIndex(0);
      setCardFlipped(false);
    }, 460);
  };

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

  const modal = (
    <div
      className="theme-dark-locked fixed inset-0 z-[120] bg-[#05060b]/96 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${pack.name} öffnen`}
    >
      {/* Top Bar */}
      <div className="w-full max-w-md flex items-center justify-between gap-2 shrink-0">
        <div>
          <div
            className="text-[10px] font-black uppercase tracking-[0.22em]"
            style={{ color: pack.accent }}
          >
            {pack.name}
          </div>
          <div className="text-xs font-bold text-white/65">
            {phase === 'sealed'
              ? 'Tippe auf das Päckchen zum Aufreißen'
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

      {/* Mitte: Pack / Einzel-Reveal / Summary */}
      <div className="w-full max-w-md my-auto py-4 flex flex-col items-center justify-center">
        {(phase === 'sealed' || phase === 'ripping') && (
          <div className="relative flex flex-col items-center">
            {phase === 'ripping' && (
              <Motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: [0, 1, 0], scale: [0.5, 1.8, 2.2] }}
                transition={{ duration: 0.45 }}
                className="pointer-events-none absolute inset-0 rounded-full blur-3xl"
                style={{ backgroundColor: pack.accent }}
              />
            )}

            <Motion.button
              type="button"
              onClick={handleRip}
              whileHover={{ scale: 1.03, rotate: -1 }}
              whileTap={{ scale: 0.96 }}
              className="cursor-pointer focus:outline-none"
            >
              <FoilPackVisual pack={pack} tearing={phase === 'ripping'} />
            </Motion.button>

            <button
              type="button"
              onClick={handleRip}
              className="mt-7 oct-md px-6 py-3 text-xs font-black uppercase tracking-[0.2em] text-white cursor-pointer active:scale-95 transition-transform shadow-xl"
              style={{ backgroundColor: pack.accent, color: pack.id === 'collector' ? '#07080d' : '#ffffff' }}
            >
              Päckchen aufreißen
            </button>
          </div>
        )}

        {phase === 'revealing' && current && (
          <div className="w-full flex flex-col items-center">
            {/* Fortschritts-Punkte */}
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
                          ? pack.accent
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
                style={{ perspective: '1100px' }}
              >
                {isHighHit && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-6 rounded-full blur-3xl transition-opacity duration-500"
                    style={{
                      backgroundColor: current.card.accent || pack.accent,
                      opacity: cardFlipped ? 0.58 : 0.28,
                    }}
                  />
                )}

                {/* 100 % WebKit/Safari-sicherer 180°-3D-Flip: verdeckt -> Tippen deckt auf! */}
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
                      accentOverride={isHighHit ? current.card.accent || pack.accent : pack.accent}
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
                    {current.isHolo ? ' · HOLO' : ''}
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
                    size="slot"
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
