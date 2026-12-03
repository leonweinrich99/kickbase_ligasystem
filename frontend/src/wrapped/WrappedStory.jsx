import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { X, Play, Pause, ChevronLeft, ChevronRight } from '../ui/icons';
import ManagerAvatar from '../ui/ManagerAvatar';
import { getWrappedSlideConfigs } from './wrappedData';
import WrappedSlideRenderer from './WrappedSlides';
import { SlideFullBleedBackdrop } from './WrappedArt';

// Exakt das gleiche geometrische Hexagon-Muster wie in der Haupt-App
const HexBackdropPattern = ({ isLight }) => (
  <svg
    aria-hidden="true"
    className="absolute inset-0 w-full h-full pointer-events-none"
    style={{ opacity: isLight ? 0.05 : 0.045 }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern id="wrapped-hex-grid" width="56" height="48.5" patternUnits="userSpaceOnUse">
        <polygon
          points="28,2 52,15.5 52,42.5 28,56 4,42.5 4,15.5"
          fill="none"
          stroke={isLight ? '#000000' : '#ffffff'}
          strokeWidth="1"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#wrapped-hex-grid)" />
  </svg>
);

const slideVariants = {
  enter: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? 32 : -32,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? -32 : 32,
    transition: { duration: 0.22, ease: 'easeIn' },
  }),
};

export default function WrappedStory({ wrapped, onClose }) {
  const slides = useMemo(() => (wrapped ? getWrappedSlideConfigs(wrapped) : []), [wrapped]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  const holdTimerRef = useRef(null);
  const didHoldRef = useRef(false);
  const touchStartRef = useRef(null);
  const progressRef = useRef(0);

  const safeIndex = Math.min(index, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIndex];
  const isEffectivelyPaused = paused || holding || !activeSlide?.durationMs;

  const goNext = useCallback(() => {
    setDirection(1);
    setIndex((cur) => (cur < slides.length - 1 ? cur + 1 : cur));
    setProgress(0);
    progressRef.current = 0;
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setIndex((cur) => (cur > 0 ? cur - 1 : 0));
    setProgress(0);
    progressRef.current = 0;
  }, []);

  const handleReplay = useCallback(() => {
    setDirection(-1);
    setIndex(0);
    setProgress(0);
    progressRef.current = 0;
    setPaused(false);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onClose]);

  useEffect(() => {
    if (!activeSlide?.durationMs || isEffectivelyPaused) return undefined;

    let rafId = null;
    let lastTs = performance.now();
    const duration = activeSlide.durationMs;

    const tick = (now) => {
      const dt = now - lastTs;
      lastTs = now;
      const next = Math.min(1, progressRef.current + dt / duration);
      progressRef.current = next;
      setProgress(next);

      if (next >= 1) {
        if (safeIndex < slides.length - 1) goNext();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [activeSlide?.durationMs, isEffectivelyPaused, safeIndex, slides.length, goNext]);

  const handlePointerDown = (e) => {
    if (e.target.closest('button, a, select, input, [data-story-interactive="true"]')) return;
    didHoldRef.current = false;
    touchStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    holdTimerRef.current = setTimeout(() => {
      didHoldRef.current = true;
      setHolding(true);
    }, 180);
  };

  const handlePointerUp = (e) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holding) setHolding(false);

    if (e.target.closest('button, a, select, input, [data-story-interactive="true"]')) {
      touchStartRef.current = null;
      return;
    }

    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    if (didHoldRef.current) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.28) goPrev();
    else if (safeIndex < slides.length - 1) goNext();
  };

  const handlePointerCancel = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHolding(false);
    touchStartRef.current = null;
  };

  if (!wrapped || !activeSlide) return null;

  const activeBarProgress = activeSlide.durationMs ? progress : 1;
  const isLight = activeSlide.chromeTheme === 'light';
  const canvasBg = activeSlide.canvasBg || '#06060b';

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex items-center justify-center sm:p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Season 1 Wrapped für ${wrapped.name}`}
    >
      {/* Desktop Prev */}
      <button
        type="button"
        onClick={goPrev}
        disabled={safeIndex === 0}
        aria-label="Vorherige Slide"
        className="hidden sm:flex items-center justify-center w-11 h-11 oct-sm bg-[#171717]/90 border border-white/10 text-white hover:border-white/30 disabled:opacity-20 transition-all mr-4 cursor-pointer"
      >
        <ChevronLeft size={20} />
      </button>

      {/* Story Viewport */}
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="relative w-full h-full sm:w-[430px] sm:h-[min(840px,92dvh)] sm:rounded-3xl sm:border sm:border-white/15 overflow-hidden flex flex-col shadow-[0_25px_80px_rgba(0,0,0,0.9)] transition-colors duration-500"
        style={{
          backgroundColor: canvasBg,
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
        }}
      >
        {/* RANDLOSER FULL-BLEED SLIDE-BACKDROP (Scheinwerfer, Pitch, Signing, Pokal – 0 Clipping!) */}
        <SlideFullBleedBackdrop backdrop={activeSlide.backdrop} accent={activeSlide.accent} />

        {/* Subtiles Hexagon-Muster */}
        <HexBackdropPattern isLight={isLight} />

        {/* TOP BAR: Echtes Manager-View ohne Admin-Umschalter */}
        <div className="relative z-30 px-4 pt-1 shrink-0">
          <div className="flex gap-1 mb-3">
            {slides.map((s, i) => {
              const fill = i < safeIndex ? 1 : i === safeIndex ? activeBarProgress : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Zu Slide ${i + 1}: ${s.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDirection(i >= safeIndex ? 1 : -1);
                    setIndex(i);
                    setProgress(0);
                    progressRef.current = 0;
                  }}
                  className={`flex-1 h-[3px] rounded-full overflow-hidden cursor-pointer py-1 -my-1 bg-clip-content ${
                    isLight ? 'bg-black/20' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`h-full w-full rounded-full origin-left will-change-transform ${
                      isLight ? 'bg-black' : 'bg-white'
                    }`}
                    style={{ transform: `scaleX(${fill})` }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <ManagerAvatar name={wrapped.name} size={28} ringColor={isLight ? '#000000' : wrapped.leagueColor} />
              <div className="min-w-0">
                <div className={`text-xs font-black truncate leading-tight ${isLight ? 'text-black' : 'text-white'}`}>
                  {wrapped.name}
                </div>
                <div className={`text-[9px] font-bold uppercase tracking-wider leading-tight ${isLight ? 'text-black/60' : 'text-[#8b92a5]'}`}>
                  Season 1 Wrapped · {activeSlide.label}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeSlide.durationMs && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPaused((p) => !p);
                  }}
                  aria-label={paused ? 'Fortsetzen' : 'Pausieren'}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-black/10 hover:bg-black/20 text-black'
                      : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                  }`}
                >
                  {paused || holding ? <Play size={13} /> : <Pause size={13} />}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Schließen"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-black/10 hover:bg-black/20 text-black'
                    : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                }`}
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* SLIDE BODY */}
        <div className="relative z-20 flex-1 min-h-0 px-5 pt-3 pb-2 overflow-x-hidden overflow-y-auto">
          <AnimatePresence mode="wait" custom={direction}>
            <Motion.div
              key={`${wrapped.id}-${activeSlide.id}`}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="h-full"
            >
              <WrappedSlideRenderer
                slideId={activeSlide.id}
                wrapped={wrapped}
                onReplay={handleReplay}
                onClose={onClose}
              />
            </Motion.div>
          </AnimatePresence>
        </div>

        {/* BOTTOM FOOTER */}
        <div
          className={`relative z-20 px-5 pt-1 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.18em] shrink-0 ${
            isLight ? 'text-black/55' : 'text-[#626978]'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            disabled={safeIndex === 0}
            className={`disabled:opacity-40 transition-colors cursor-pointer ${isLight ? 'hover:text-black' : 'hover:text-white'}`}
          >
            {safeIndex + 1} / {slides.length} · {activeSlide.label}
          </button>
          {safeIndex < slides.length - 1 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              className={`transition-colors cursor-pointer ${isLight ? 'text-black/80 hover:text-black' : 'text-white/80 hover:text-white'}`}
            >
              {holding ? 'Pausiert' : 'Weiter →'}
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              Fertig
            </button>
          )}
        </div>
      </div>

      {/* Desktop Next */}
      <button
        type="button"
        onClick={goNext}
        disabled={safeIndex === slides.length - 1}
        aria-label="Nächste Slide"
        className="hidden sm:flex items-center justify-center w-11 h-11 oct-sm bg-[#171717]/90 border border-white/10 text-white hover:border-white/30 disabled:opacity-20 transition-all ml-4 cursor-pointer"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
