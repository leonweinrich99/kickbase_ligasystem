import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from './AuthContext';
import {
  shouldShowSplash,
  markSplashShown,
  isInitialDataReady,
  subscribeInitialDataReady,
} from './appLoadState';
import SplashFeaturePreview from './SplashFeaturePreviews';
import { ChevronRight } from './ui/icons';
import logo from './assets/logo.png';
import kaderLogo from './assets/kader_logo.png';
import pokalLogo from './assets/pokal_logo.png';
import newsLogo from './assets/news_logo.png';
import advisorLogo from './assets/advisor_logo.png';
import accountLogo from './assets/account_logo.png';

// 6 eigene App-Icons auf den exakten Eckpunkten eines spitzen Sechsecks (Pointy-Top)
// rund um das zentrale Ligasystem-Logo.
const ORBIT_ITEMS = [
  { key: 'liga', label: 'Ligasystem', subtitle: 'Alle 3 Ligen im Überblick', angleDeg: -90, icon: logo, color: '#ff5c3e' },
  { key: 'live', label: 'Live Punkte', subtitle: 'Wie bei Kickbase Pro', angleDeg: -30, icon: kaderLogo, color: '#ef4444' },
  { key: 'pokal', label: 'Pokalmodus', subtitle: 'Mit Aufstiegschance', angleDeg: 30, icon: pokalLogo, color: '#a855f7' },
  { key: 'news', label: 'Newsfeed', subtitle: 'Aktuelle Artikel & dein Weekly', angleDeg: 90, icon: newsLogo, color: '#f97316' },
  { key: 'advisor', label: 'Trading Advisor', subtitle: 'Coming Soon', angleDeg: 150, icon: advisorLogo, color: '#22d3ee' },
  { key: 'rating', label: 'Eigenes Rating', subtitle: 'Mit deiner FIFA-Karte', angleDeg: 210, icon: accountLogo, color: '#eab308' },
];

const SMOOTH_EASE = [0.22, 1, 0.36, 1];
const CONVERGE_EASE = [0.4, 0, 0.2, 1];

// Zentrales Timing-Raster (alle Phasen perfekt aufeinander abgestimmt)
const INTRO_MS = 580;
const SPOTLIGHT_START_MS = 960;
const SPOTLIGHT_STEP_MS = 1600;
const CONVERGE_AT_MS = SPOTLIGHT_START_MS + ORBIT_ITEMS.length * SPOTLIGHT_STEP_MS + 80; // 10640ms
const CONVERGE_DURATION_MS = 950;
const ORBIT_ROTATION_SEC = (CONVERGE_AT_MS - INTRO_MS) / 1000;

const getOrbitPoint = (angleDeg, radius) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
  };
};

// Baut die SVG-Polygon-Punkte für den Sechseck-Ring durch alle 6 Orbit-Stationen
const buildHexPath = (cx, cy, radius) => {
  const pts = ORBIT_ITEMS.map((item) => {
    const { x, y } = getOrbitPoint(item.angleDeg, radius);
    return `${(cx + x).toFixed(1)},${(cy + y).toFixed(1)}`;
  });
  return `M ${pts[0]} L ${pts.slice(1).join(' L ')} Z`;
};

/**
 * 60/120fps-optimierte Hexagon-Orbit + Feature-Showcase Start-Animation:
 * - Phase 'intro'    (0,00s – 0,58s): Hauptlogo gleitet ein + Sechseck-Ring zeichnet sich
 * - Phase 'orbit'    (0,58s – 10,64s): 6 App-Icons fächern auf, Orbit rotiert weich weiter,
 *                                      zu jedem Feature läuft eine eigene App-Mini-Animation
 *                                      (1,60s pro Kategorie) mit 6-Segment-Fortschrittsbalken
 * - Phase 'converge' (10,64s – 11,59s): Icons ziehen seidig ins Hauptlogo zurück → Energy-Pulse
 *                                       + "Alles in einer App"
 * - Danach (sobald Sequenz komplett durch UND App-Daten fertig): weicher 550ms Fade-Out.
 */
const LoadingScreen = ({ onSequenceComplete, waitingForData = false }) => {
  const [isDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : false));
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  const [phase, setPhase] = useState('intro'); // 'intro' | 'orbit' | 'converge' | 'done'
  const [activeIdx, setActiveIdx] = useState(-1);
  const timersRef = useRef([]);
  const completedRef = useRef(false);

  const radius = isDesktop ? 96 : 76;
  const stageSize = isDesktop ? 256 : 208;
  const iconBox = isDesktop ? 46 : 38;
  const center = stageSize / 2;
  const hexPath = buildHexPath(center, center, radius);

  const finishSequence = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setPhase('done');
    onSequenceComplete?.();
  }, [onSequenceComplete]);

  const handleSkip = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setActiveIdx(-1);
    setPhase('converge');
    const t = setTimeout(finishSequence, 380);
    timersRef.current.push(t);
  }, [finishSequence]);

  useEffect(() => {
    if (reducedMotion) {
      const t1 = setTimeout(() => setPhase('converge'), 150);
      const t2 = setTimeout(finishSequence, 1100);
      timersRef.current = [t1, t2];
      return () => {
        timersRef.current.forEach(clearTimeout);
        timersRef.current = [];
      };
    }

    const timers = [];

    // Phase 2: Alle 6 Icons fächern sanft aus dem Zentrum auf
    timers.push(setTimeout(() => {
      setPhase('orbit');
    }, INTRO_MS));

    // Spotlight + Mini-Showcase für jedes der 6 Features (1,60s pro Feature)
    for (let i = 0; i < ORBIT_ITEMS.length; i += 1) {
      timers.push(setTimeout(() => {
        setActiveIdx(i);
      }, SPOTLIGHT_START_MS + i * SPOTLIGHT_STEP_MS));
    }

    // Phase 3: Alle 6 Icons ziehen seidig zurück ins Zentrum
    timers.push(setTimeout(() => {
      setActiveIdx(-1);
      setPhase('converge');
    }, CONVERGE_AT_MS));

    // Phase 4: Sequenz vollständig abgeschlossen
    timers.push(setTimeout(finishSequence, CONVERGE_AT_MS + CONVERGE_DURATION_MS));

    timersRef.current = timers;
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [finishSequence, reducedMotion]);

  const activeItem = phase === 'orbit' && activeIdx >= 0 ? ORBIT_ITEMS[activeIdx] : null;
  const isOrbit = phase === 'orbit';
  const isConverged = phase === 'converge' || phase === 'done';

  // Kontinuierliche, sehr ruhige Orbit-Rotation über die gesamte Showcase-Dauer
  const orbitRotation = phase === 'intro' ? -12 : isOrbit ? 48 : 66;

  return (
    <div className="min-h-screen w-full bg-[#000000] flex flex-col items-center justify-center px-5 py-4 relative overflow-hidden select-none">
      {/* Subtiles Sechseck-Hintergrundmuster */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.05]" aria-hidden="true">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="splash-hex-grid" width="56" height="48.5" patternUnits="userSpaceOnUse">
              <polygon
                points="28,2 52,15.5 52,42.5 28,56 4,42.5 4,15.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#splash-hex-grid)" />
        </svg>
      </div>

      {/* GPU-freundlicher Radial-Glow (keine teure Blur-/Color-Neuberechnung) */}
      <Motion.div
        aria-hidden="true"
        className="pointer-events-none absolute w-[360px] h-[360px] sm:w-[480px] sm:h-[480px] rounded-full will-change-transform"
        style={{
          background: 'radial-gradient(circle, rgba(255,92,62,0.24) 0%, rgba(255,92,62,0.06) 44%, rgba(0,0,0,0) 72%)',
        }}
        initial={{ opacity: 0.25, scale: 0.85 }}
        animate={{
          opacity: isConverged ? 0.95 : isOrbit ? 0.55 : 0.38,
          scale: isConverged ? 1.18 : 1,
        }}
        transition={{ duration: 0.85, ease: SMOOTH_EASE }}
      />

      {/* Kompakter Brand-Header über dem Orbit */}
      <Motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.14, duration: 0.6, ease: SMOOTH_EASE }}
        className="relative z-30 text-center mb-1"
      >
        <div className="text-[10px] sm:text-[11px] font-bold tracking-[0.28em] text-[#ff5c3e] uppercase">
          SAISON 26/27
        </div>
        <div className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white leading-tight mt-0.5">
          Ligasystem
        </div>
      </Motion.div>

      {/* Hexagon-Orbit-Bühne */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: stageSize, height: stageSize }}
      >
        {/* Sanft rotierender Orbit-Wrapper */}
        <Motion.div
          className="absolute inset-0 will-change-transform"
          initial={{ rotate: -12 }}
          animate={{ rotate: orbitRotation }}
          transition={{
            duration: isOrbit ? ORBIT_ROTATION_SEC : 0.8,
            ease: isOrbit ? 'linear' : CONVERGE_EASE,
          }}
        >
          {/* Gezeichneter SVG-Sechseck-Orbit-Ring */}
          <svg
            width={stageSize}
            height={stageSize}
            viewBox={`0 0 ${stageSize} ${stageSize}`}
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
          >
            <Motion.path
              d={hexPath}
              fill="none"
              stroke="rgba(255, 92, 62, 0.55)"
              strokeWidth="1.2"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0, scale: 0.88 }}
              animate={{
                pathLength: 1,
                opacity: isConverged ? 0 : isOrbit ? 0.42 : 0.35,
                scale: isConverged ? 0.32 : 1,
              }}
              style={{ transformOrigin: `${center}px ${center}px` }}
              transition={{
                pathLength: { duration: 0.85, ease: SMOOTH_EASE },
                scale: { duration: 0.7, ease: CONVERGE_EASE },
                opacity: { duration: 0.5, ease: SMOOTH_EASE },
              }}
            />
          </svg>

          {/* 6 App-Icons auf den Sechseck-Eckpunkten */}
          {ORBIT_ITEMS.map((item, idx) => {
            const { x, y } = getOrbitPoint(item.angleDeg, radius);
            const isHighlighted = isOrbit && activeIdx === idx;

            return (
              <Motion.div
                key={item.key}
                className="absolute flex items-center justify-center will-change-transform"
                style={{
                  left: center,
                  top: center,
                  width: iconBox,
                  height: iconBox,
                  marginLeft: -iconBox / 2,
                  marginTop: -iconBox / 2,
                  zIndex: isHighlighted ? 20 : 10,
                }}
                initial={{ x: 0, y: 0, scale: 0.25, opacity: 0 }}
                animate={
                  isOrbit
                    ? { x, y, scale: 1, opacity: 1 }
                    : { x: 0, y: 0, scale: 0.2, opacity: 0 }
                }
                transition={
                  isOrbit
                    ? {
                        duration: 0.68,
                        delay: idx * 0.055,
                        ease: SMOOTH_EASE,
                      }
                    : {
                        duration: 0.64,
                        delay: idx * 0.025,
                        ease: CONVERGE_EASE,
                      }
                }
              >
                {/* Gegen-Rotation + weicher Spotlight-Scale */}
                <Motion.div
                  className="relative w-full h-full flex items-center justify-center will-change-transform"
                  initial={{ rotate: 12, scale: 0.9, opacity: 0.72 }}
                  animate={{
                    rotate: -orbitRotation,
                    scale: isHighlighted ? 1.26 : 0.9,
                    opacity: isHighlighted ? 1 : 0.58,
                  }}
                  transition={{
                    rotate: { duration: isOrbit ? ORBIT_ROTATION_SEC : 0.8, ease: isOrbit ? 'linear' : CONVERGE_EASE },
                    scale: { duration: 0.34, ease: SMOOTH_EASE },
                    opacity: { duration: 0.3, ease: 'easeOut' },
                  }}
                >
                  {/* GPU-composited Glow-Halo hinter dem aktiven Icon */}
                  <Motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full"
                    style={{
                      background: `radial-gradient(circle, ${item.color}6b 0%, ${item.color}1c 54%, transparent 75%)`,
                    }}
                    animate={{
                      opacity: isHighlighted ? 1 : 0,
                      scale: isHighlighted ? 1.18 : 0.75,
                    }}
                    transition={{ duration: 0.3, ease: SMOOTH_EASE }}
                  />

                  <div
                    className="relative w-full h-full p-1.5 rounded-xl sm:rounded-2xl flex items-center justify-center bg-[#101014]/95 border"
                    style={{
                      borderColor: isHighlighted ? `${item.color}cc` : 'rgba(255,255,255,0.1)',
                      transition: 'border-color 260ms ease-out',
                    }}
                  >
                    <img
                      src={item.icon}
                      alt={item.label}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </Motion.div>
              </Motion.div>
            );
          })}
        </Motion.div>

        {/* Zentrales Ligasystem-Hauptlogo */}
        <Motion.div
          className="relative z-30 flex items-center justify-center will-change-transform"
          style={{ width: isDesktop ? 86 : 70, height: isDesktop ? 86 : 70 }}
          initial={{ scale: 0.74, opacity: 0 }}
          animate={
            phase === 'done' && waitingForData
              ? { scale: [1.02, 1.09, 1.02], opacity: 1 }
              : isConverged
                ? { scale: [1, 1.16, 1.05], opacity: 1 }
                : { scale: 1, opacity: 1 }
          }
          transition={
            phase === 'done' && waitingForData
              ? { duration: 2.0, repeat: Infinity, ease: 'easeInOut' }
              : isConverged
                ? { duration: 0.85, ease: SMOOTH_EASE }
                : { duration: 0.7, ease: SMOOTH_EASE }
          }
        >
          <img
            src={logo}
            alt="Kickbase Ligasystem Logo"
            className="w-full h-full object-contain drop-shadow-[0_0_24px_rgba(255,92,62,0.38)]"
          />
        </Motion.div>
      </div>

      {/* Feature-Label + Live Mini-Animation-Bühne */}
      <div className="relative z-30 w-full max-w-[336px] sm:max-w-[368px] flex flex-col items-center mt-1">
        {/* Zweizeiliges Feature-Badge */}
        <div className="min-h-[46px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={activeItem.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                className="flex flex-col items-center gap-0.5"
              >
                <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
                  <span
                    className="w-2 h-2 rounded-full hex-beacon shrink-0"
                    style={{ backgroundColor: activeItem.color }}
                  />
                  <span className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase text-gray-100">
                    {activeItem.label}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#9aa1b3]">
                  {activeItem.subtitle}
                </span>
              </Motion.div>
            ) : isConverged ? (
              <Motion.div
                key="converged-tagline"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, ease: SMOOTH_EASE }}
                className="text-sm sm:text-base font-extrabold tracking-wide text-white"
              >
                {waitingForData ? 'Daten werden geladen …' : 'Alles in einer App'}
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Interaktive Feature-Vorschau-Bühne (feste Höhe, null Layout-Shift) */}
        <div className="relative w-full h-[148px] sm:h-[158px] mt-2.5 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={`preview-${activeItem.key}`}
                initial={{ opacity: 0, y: 10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                className="relative w-full h-full rounded-2xl bg-[#0c0c10]/95 border overflow-hidden will-change-transform"
                style={{
                  borderColor: `${activeItem.color}4d`,
                  boxShadow: `0 12px 32px -12px ${activeItem.color}38`,
                }}
              >
                {/* Farbiges Top-Highlight im Showcase-Rahmen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px]"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${activeItem.color}, transparent)`,
                  }}
                />
                <SplashFeaturePreview featureKey={activeItem.key} />
              </Motion.div>
            ) : isConverged && phase === 'done' && waitingForData ? (
              <Motion.div
                key="waiting-bar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center gap-3"
              >
                <div className="h-[3px] w-32 rounded-full bg-[#171717] overflow-hidden">
                  <Motion.div
                    className="h-full w-1/3 rounded-full bg-[#ff5c3e]"
                    animate={{ x: ['-100%', '350%'] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </div>
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* 6-Segment Story-Fortschrittsbalken */}
        <div className="w-full max-w-[240px] grid grid-cols-6 gap-1.5 mt-4 h-1">
          {ORBIT_ITEMS.map((item, idx) => {
            const isPast = isConverged || (activeIdx >= 0 && idx < activeIdx);
            const isCurrent = isOrbit && activeIdx === idx;

            return (
              <div
                key={item.key}
                className="relative h-full rounded-full bg-white/[0.1] overflow-hidden"
              >
                {isPast && (
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: item.color, opacity: 0.65 }}
                  />
                )}
                {isCurrent && (
                  <Motion.div
                    key={`bar-${item.key}`}
                    className="absolute inset-0 rounded-full origin-left will-change-transform"
                    style={{ backgroundColor: item.color }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SPOTLIGHT_STEP_MS / 1000, ease: 'linear' }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Dezenter manueller Skip-Button (bricht niemals automatisch ab) */}
        <div className="h-7 mt-3 flex items-center justify-center">
          {isOrbit && !reducedMotion && (
            <Motion.button
              type="button"
              onClick={handleSkip}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.4 }}
              className="inline-flex items-center gap-0.5 px-3 py-1 rounded-full text-[11px] font-semibold text-white/40 hover:text-white/80 active:scale-95 transition-colors cursor-pointer"
            >
              <span>Überspringen</span>
              <ChevronRight size={12} />
            </Motion.button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Einmaliges Top-Level-Overlay in App.jsx:
 * - Liegt als fixed-Overlay über der bereits im Hintergrund ladenden App.
 * - Spielt die komplette Hexagon-Orbit- & Feature-Showcase-Sequenz garantiert zu Ende ab,
 *   egal wie schnell die Daten da sind (kein vorzeitiger Abbruch).
 * - Wartet zusätzlich auf Auth + initiale Daten (mit Safety-Timeout), bevor es
 *   weich in die fertige App ausblendet.
 */
export const AppSplashOverlay = () => {
  const { loading: authLoading, user, isFirebaseConfigured } = useAuth();
  const [shouldMount] = useState(() => {
    const should = shouldShowSplash();
    if (should) markSplashShown();
    return should;
  });
  const [sequenceDone, setSequenceDone] = useState(false);
  const [dataReady, setDataReady] = useState(() => isInitialDataReady());
  const [safetyElapsed, setSafetyElapsed] = useState(false);

  useEffect(() => {
    if (!shouldMount) return undefined;
    const unsub = subscribeInitialDataReady(() => setDataReady(true));
    // Sicherheitsfrist (13,5s), damit Routen ohne expliziten dataReady-Signalgeber
    // nach Ablauf der Sequenz niemals hängen bleiben.
    const safetyTimer = setTimeout(() => setSafetyElapsed(true), 13500);
    return () => {
      unsub();
      clearTimeout(safetyTimer);
    };
  }, [shouldMount]);

  const authReady = !isFirebaseConfigured || !authLoading;
  const isLoginOnly = isFirebaseConfigured && !authLoading && !user;
  const isAppReady = authReady && (dataReady || isLoginOnly || safetyElapsed);
  const visible = shouldMount && !(sequenceDone && isAppReady);

  if (!shouldMount) return null;

  return (
    <AnimatePresence>
      {visible && (
        <Motion.div
          key="app-splash-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.55, ease: SMOOTH_EASE }}
          className="fixed inset-0 z-[9999] bg-[#000000] will-change-transform"
        >
          <LoadingScreen
            onSequenceComplete={() => setSequenceDone(true)}
            waitingForData={sequenceDone && !isAppReady}
          />
        </Motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoadingScreen;
