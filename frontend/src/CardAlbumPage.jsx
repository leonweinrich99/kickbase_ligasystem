import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
} from './ui/icons';
import { useAuth } from './AuthContext';
import { useBackNavigation } from './useBackNavigation';
import { markInitialDataReady } from './appLoadState';
import PageHeader from './ui/PageHeader';
import CloseButton from './ui/CloseButton';
import FifaManagerCard from './ui/FifaManagerCard';
import { ManagerCardBackFace } from './ui/InteractiveManagerCard';
import PotyCardBackFace from './wrapped/PotyCardBackFace';
import { WRAPPED_CONFIG, canSeeWrapped } from './wrapped/wrappedConfig';
import { useUserAlbumCards } from './cardAlbum';
import { canSeeTcg } from './tcg/tcgConfig';
import TcgHub from './tcg/TcgHub';
import archiveLogo from './assets/archive_logo.png';

const swipeVariants = {
  enter: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? 72 : -72,
    scale: 0.94,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? -72 : 72,
    scale: 0.94,
    transition: { duration: 0.22, ease: 'easeIn' },
  }),
};

const formatSavedDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return null;
  }
};

export default function CardAlbumPage() {
  const {
    user,
    profile,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    effectiveKickbaseId,
    effectiveKickbaseName,
  } = useAuth();
  const goBack = useBackNavigation('/account');
  const tcgEnabled = canSeeTcg({ isAdmin, isApproved, isFirebaseConfigured });

  const cards = useUserAlbumCards(profile, user?.uid, effectiveKickbaseId);

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [flipped, setFlipped] = useState(false);

  const tiltRef = useRef(null);
  const glareRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, moved: false });
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    markInitialDataReady();
  }, []);

  const safeIndex = Math.min(index, Math.max(0, cards.length - 1));
  const activeCard = cards[safeIndex] || null;
  const hasMultiple = cards.length > 1;
  const canOpenWrapped = canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured });

  const goTo = useCallback(
    (nextIdx, dir) => {
      if (cards.length <= 1) return;
      const wrappedIdx = (nextIdx + cards.length) % cards.length;
      setDirection(dir);
      setIndex(wrappedIdx);
      setFlipped(false);
      targetTiltRef.current = { x: 0, y: 0 };
    },
    [cards.length]
  );

  const goNext = useCallback(() => goTo(safeIndex + 1, 1), [goTo, safeIndex]);
  const goPrev = useCallback(() => goTo(safeIndex - 1, -1), [goTo, safeIndex]);

  // Tastatur-Navigation am Desktop
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev]);

  // 60fps GPU-Tilt-Loop direkt auf DOM-Refs
  useEffect(() => {
    if (!activeCard) return undefined;
    let rafId = null;

    const tick = () => {
      const cur = currentTiltRef.current;
      const tgt = targetTiltRef.current;
      const factor = dragRef.current.active ? 0.32 : 0.16;
      cur.x += (tgt.x - cur.x) * factor;
      cur.y += (tgt.y - cur.y) * factor;

      if (tiltRef.current) {
        tiltRef.current.style.transform = `rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(2)}deg)`;
      }
      if (glareRef.current) {
        const gx = 50 + cur.y * 1.9;
        const gy = 50 - cur.x * 2.1;
        const intensity = Math.min(0.38, (Math.hypot(cur.x, cur.y) / 24) * 0.36);
        glareRef.current.style.opacity = intensity.toFixed(3);
        glareRef.current.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,246,204,0.65) 0%, rgba(147,197,253,0.22) 28%, transparent 60%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeCard]);

  // Swipe (horizontal > 56px bei mehreren Karten), 3D-Tilt (Drag) & 180°-Flip (Tap)
  const onPointerDown = (e) => {
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 8) dragRef.current.moved = true;

    targetTiltRef.current = {
      x: Math.max(-20, Math.min(20, -dy * 0.2)),
      y: Math.max(-24, Math.min(24, dx * 0.22)),
    };
  };

  const onPointerUp = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const wasTap = !dragRef.current.moved;
    dragRef.current.active = false;
    targetTiltRef.current = { x: 0, y: 0 };

    if (hasMultiple && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    if (wasTap) {
      setFlipped((f) => !f);
    }
  };

  const vitrineContent = !activeCard ? (
    /* Leerer Zustand */
    <div
      className="card-surface kb-album-tile oct-box p-7 text-center space-y-4"
      style={{
        '--oct-bd': 'rgba(240, 194, 75, 0.32)',
      }}
    >
      <img src={archiveLogo} alt="" className="w-16 h-16 object-contain mx-auto opacity-90" />
      <div>
        <h2 className="text-base font-black uppercase text-white tracking-tight">
          Noch keine Ehren-Karten gesammelt
        </h2>
        <p className="text-xs text-[#9aa1b3] mt-1.5 leading-relaxed max-w-xs mx-auto">
          Deine exklusiven Wrapped-Sonderkarten &amp; Manager-Rating-Karten erscheinen hier in deiner persönlichen Vitrine.
        </p>
      </div>
      {canOpenWrapped && (
        <Link
          to={WRAPPED_CONFIG.route}
          className="oct-md oct-bd-none inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest transition-colors"
        >
          <Sparkles size={14} />
          <span>Season 1 Wrapped öffnen</span>
        </Link>
      )}
    </div>
  ) : (
    <div className="space-y-4">
      {/* Editions-Kopfzeile & Zähler */}
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="oct-pill px-2.5 py-1 bg-[#102563]/60 border border-[#f0c24b]/40 text-[#f0c24b] text-[9.5px] font-black uppercase tracking-[0.18em] truncate">
                  {activeCard.edition || 'Sonderkarte'}
                </span>
                {activeCard.backStats?.personaTitle && (
                  <span className="text-[11px] font-bold text-[#9aa1b3] truncate">
                    {activeCard.backStats.personaTitle}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-black uppercase tracking-widest text-[#8b92a5] tabular-nums shrink-0">
                {safeIndex + 1} / {cards.length}
              </span>
            </div>

            {/* Swipeable 3D-Bühne */}
            <div
              className="theme-dark-locked card-surface oct-box p-4 sm:p-5 relative overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 50% 44%, rgba(37,99,235,0.22) 0%, rgba(12,13,20,0.96) 66%)',
                '--oct-bd': 'rgba(240, 194, 75, 0.34)',
              }}
            >
              <div className="relative flex items-center justify-center min-h-[385px]">
                {hasMultiple && (
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Vorherige Karte"
                    className="absolute left-0 z-30 w-9 h-9 oct-sm bg-black/55 border border-white/15 hover:border-[#f0c24b]/60 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={18} />
                  </button>
                )}

                <div className="w-full max-w-[270px] sm:max-w-[288px]" style={{ perspective: '1100px' }}>
                  <AnimatePresence mode="wait" custom={direction}>
                    <Motion.div
                      key={activeCard.id}
                      custom={direction}
                      variants={swipeVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                    >
                      <div
                        ref={tiltRef}
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={() => {
                          dragRef.current.active = false;
                          targetTiltRef.current = { x: 0, y: 0 };
                        }}
                        className="w-full cursor-grab active:cursor-grabbing touch-none will-change-transform select-none"
                        style={{ transformStyle: 'preserve-3d' }}
                      >
                        <Motion.div
                          animate={{ rotateY: flipped ? 180 : 0 }}
                          transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                          className="relative w-full"
                          style={{ transformStyle: 'preserve-3d' }}
                        >
                          <div
                            className="relative"
                            style={{
                              backfaceVisibility: 'hidden',
                              WebkitBackfaceVisibility: 'hidden',
                              transform: 'translateZ(1px)',
                            }}
                          >
                            <FifaManagerCard
                              rating={activeCard.rating}
                              variant={activeCard.variant || 'poty'}
                            />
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

                          <div
                            className="absolute inset-0"
                            style={{
                              backfaceVisibility: 'hidden',
                              WebkitBackfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg) translateZ(1px)',
                            }}
                          >
                            {(activeCard.variant || 'poty') === 'poty' ? (
                              <PotyCardBackFace
                                name={activeCard.backStats?.name || activeCard.rating?.name}
                                editionLabel={activeCard.editionLabel || 'PLAYER OF THE YEAR'}
                                rank={activeCard.backStats?.rank}
                                points={activeCard.backStats?.points}
                                pokalLabel={activeCard.backStats?.pokalLabel}
                                wert={activeCard.backStats?.wert}
                                tradingProfit={activeCard.backStats?.tradingProfit}
                              />
                            ) : (
                              <ManagerCardBackFace
                                name={activeCard.backStats?.name || activeCard.rating?.name}
                                tierKey={activeCard.rating?.cardTier || 'gold'}
                                eyebrow={activeCard.editionLabel || 'SAISON 26/27'}
                                rank={activeCard.backStats?.rank}
                                points={activeCard.backStats?.points}
                                pokalLabel={activeCard.backStats?.pokalLabel}
                                squadValue={activeCard.backStats?.squadValue}
                                tradingProfit={activeCard.backStats?.tradingProfitRaw}
                              />
                            )}
                          </div>
                        </Motion.div>
                      </div>
                    </Motion.div>
                  </AnimatePresence>
                </div>

                {hasMultiple && (
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Nächste Karte"
                    className="absolute right-0 z-30 w-9 h-9 oct-sm bg-black/55 border border-white/15 hover:border-[#f0c24b]/60 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight size={18} />
                  </button>
                )}
              </div>

              {/* Interaktions-Hinweis + Wenden-Button */}
              <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8b92a5]">
                  {hasMultiple
                    ? 'Swipen · Ziehen · Tippen zum Wenden'
                    : 'Ziehen für 3D · Tippen zum Wenden'}
                </div>
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="oct-sm px-3 py-1.5 bg-[#171822] border border-white/15 hover:border-[#f0c24b]/60 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeftRight size={12} />
                  <span>Wenden</span>
                </button>
              </div>
            </div>

            {/* Karten-Dots & Editions-Auswahl (zum schnellen Durchswipen bei mehreren Saisons) */}
            {hasMultiple && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
                {cards.map((c, i) => {
                  const active = i === safeIndex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => goTo(i, i >= safeIndex ? 1 : -1)}
                      className={`oct-pill px-3 py-1.5 text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-[#f0c24b] text-[#071130]'
                          : 'bg-[#17171d] border border-white/10 text-[#8b92a5] hover:text-white'
                      }`}
                    >
                      {c.edition || c.rating?.name} · {c.rating?.score}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Metadaten-Fußzeile */}
            <div className="flex items-center justify-between text-[11px] text-[#788092] px-1">
              <span>{activeCard.backStats?.leagueName || activeCard.rating?.league || 'Kickbase Ligasystem'}</span>
              {formatSavedDate(activeCard.savedAt) && (
                <span>Gespeichert am {formatSavedDate(activeCard.savedAt)}</span>
              )}
            </div>
          </div>
  );

  return (
    <div className="min-h-screen bg-[#000000] p-3.5 sm:p-8">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="oct-sm w-9 h-9 bg-[#102563]/60 border border-[#f0c24b]/40 text-[#f0c24b] flex items-center justify-center shrink-0">
              <Layers size={18} />
            </div>
            <PageHeader
              eyebrow={tcgEnabled ? 'TRADING CARDS · 26/27' : 'SAMMLUNG'}
              title="Sammelalbum"
            />
          </div>
          <CloseButton onClick={goBack} />
        </div>

        {tcgEnabled ? (
          <TcgHub
            user={user}
            profile={profile}
            isAdmin={isAdmin}
            isApproved={isApproved}
            isFirebaseConfigured={isFirebaseConfigured}
            effectiveKickbaseId={effectiveKickbaseId}
            effectiveKickbaseName={effectiveKickbaseName}
            vitrineContent={vitrineContent}
          />
        ) : (
          vitrineContent
        )}
      </div>
    </div>
  );
}
