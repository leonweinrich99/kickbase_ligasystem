import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from './AuthContext';
import {
  shouldShowSplash,
  markSplashShown,
  isInitialDataReady,
  subscribeInitialDataReady,
} from './appLoadState';
import logo from './assets/logo.png';
import pokalLogo from './assets/pokal_logo.png';
import kaderLogo from './assets/kader_logo.png';
import newsLogo from './assets/news_logo.png';
import spielplanLogo from './assets/spielplan_logo.png';
import advisorLogo from './assets/advisor_logo.png';
import rulesLogo from './assets/rules_logo.png';

// 6 eigene App-Icons auf den exakten Eckpunkten eines spitzen Sechsecks (Pointy-Top)
// rund um das zentrale Ligasystem-Logo.
const ORBIT_ITEMS = [
  { key: 'pokal', label: 'K.-o.-Pokal', angleDeg: -90, icon: pokalLogo, color: '#a855f7' },
  { key: 'live', label: 'Live & Kader', angleDeg: -30, icon: kaderLogo, color: '#ef4444' },
  { key: 'news', label: 'Newsfeed', angleDeg: 30, icon: newsLogo, color: '#ff5c3e' },
  { key: 'spielplan', label: 'Spielplan', angleDeg: 90, icon: spielplanLogo, color: '#3b82f6' },
  { key: 'advisor', label: 'Trading Advisor', angleDeg: 150, icon: advisorLogo, color: '#22d3ee' },
  { key: 'rules', label: '3 Ligen & Regeln', angleDeg: 210, icon: rulesLogo, color: '#22c55e' },
];

const SMOOTH_EASE = [0.22, 1, 0.36, 1];
const CONVERGE_EASE = [0.4, 0, 0.2, 1];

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
 * Ruhige, 60/120fps-optimierte Hexagon-Orbit Start-Animation (~4,45 Sek.):
 * - Phase 'intro'    (0,00s – 0,65s): Hauptlogo gleitet weich ein + Sechseck-Ring zeichnet sich
 * - Phase 'orbit'    (0,65s – 3,45s): 6 App-Icons fächern weich auf, ganzer Orbit dreht sich
 *                                     langsam & fließend (Icons bleiben per Counter-Rotation aufrecht),
 *                                     Spotlight wandert entspannt (~420ms pro Icon) reihum
 * - Phase 'converge' (3,45s – 4,45s): Icons ziehen seidig ins Hauptlogo zurück → sanfter Energy-Pulse
 *                                     + "Alles in einer App"
 * - Danach (sobald Sequenz komplett durch UND App-Daten fertig): weicher 600ms Fade-Out.
 */
const LoadingScreen = ({ onSequenceComplete, waitingForData = false }) => {
  const [isDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : false));
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  const [phase, setPhase] = useState('intro'); // 'intro' | 'orbit' | 'converge' | 'done'
  const [activeIdx, setActiveIdx] = useState(-1);

  const radius = isDesktop ? 124 : 96;
  const stageSize = isDesktop ? 328 : 264;
  const iconBox = isDesktop ? 54 : 44;
  const center = stageSize / 2;
  const hexPath = buildHexPath(center, center, radius);

  useEffect(() => {
    if (reducedMotion) {
      const t1 = setTimeout(() => setPhase('converge'), 150);
      const t2 = setTimeout(() => {
        setPhase('done');
        onSequenceComplete?.();
      }, 1100);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    const timers = [];

    // Phase 2: Alle 6 Icons fächern sanft aus dem Zentrum auf
    timers.push(setTimeout(() => {
      setPhase('orbit');
    }, 620));

    // Entspannter Spotlight-Durchlauf erst sobald der Orbit sich entfaltet hat (~420ms pro Icon)
    const spotlightStart = 960;
    const spotlightStep = 415;
    for (let i = 0; i < ORBIT_ITEMS.length; i += 1) {
      timers.push(setTimeout(() => {
        setActiveIdx(i);
      }, spotlightStart + i * spotlightStep));
    }

    // Phase 3: Alle 6 Icons ziehen seidig zurück ins Zentrum
    const convergeAt = spotlightStart + ORBIT_ITEMS.length * spotlightStep + 80; // ~3530ms
    timers.push(setTimeout(() => {
      setActiveIdx(-1);
      setPhase('converge');
    }, convergeAt));

    // Phase 4: Sequenz vollständig abgeschlossen (~4480ms)
    timers.push(setTimeout(() => {
      setPhase('done');
      onSequenceComplete?.();
    }, convergeAt + 950));

    return () => timers.forEach(clearTimeout);
  }, [onSequenceComplete, reducedMotion]);

  const activeItem = phase === 'orbit' && activeIdx >= 0 ? ORBIT_ITEMS[activeIdx] : null;
  const isOrbit = phase === 'orbit';
  const isConverged = phase === 'converge' || phase === 'done';

  // Sanfte kontinuierliche Orbit-Rotation (0° -> 24° während Orbit, zurück auf 36° beim Converge)
  const orbitRotation = phase === 'intro' ? -12 : isOrbit ? 18 : 36;

  return (
    <div className="min-h-screen w-full bg-[#000000] flex flex-col items-center justify-center px-6 relative overflow-hidden select-none">
      {/* Subtiles Sechseck-Hintergrundmuster */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.055]" aria-hidden="true">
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

      {/* GPU-freundlicher Radial-Glow (keine teure Blur-/Color-Neuberechnung, nur Opacity/Scale) */}
      <Motion.div
        aria-hidden="true"
        className="pointer-events-none absolute w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] rounded-full will-change-transform"
        style={{
          background: 'radial-gradient(circle, rgba(255,92,62,0.28) 0%, rgba(255,92,62,0.08) 42%, rgba(0,0,0,0) 72%)',
        }}
        initial={{ opacity: 0.25, scale: 0.85 }}
        animate={{
          opacity: isConverged ? 0.95 : isOrbit ? 0.6 : 0.4,
          scale: isConverged ? 1.18 : 1,
        }}
        transition={{ duration: 0.85, ease: SMOOTH_EASE }}
      />

      {/* Hexagon-Orbit-Bühne */}
      <div
        className="relative flex items-center justify-center"
        style={{ width: stageSize, height: stageSize }}
      >
        {/* Sanft rotierender Orbit-Wrapper (Ring + 6 Stationen drehen sich gemeinsam fließend) */}
        <Motion.div
          className="absolute inset-0 will-change-transform"
          initial={{ rotate: -12 }}
          animate={{ rotate: orbitRotation }}
          transition={{
            duration: isOrbit ? 2.9 : 0.85,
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
                opacity: isConverged ? 0 : isOrbit ? 0.45 : 0.35,
                scale: isConverged ? 0.35 : 1,
              }}
              style={{ transformOrigin: `${center}px ${center}px` }}
              transition={{
                pathLength: { duration: 0.9, ease: SMOOTH_EASE },
                scale: { duration: 0.72, ease: CONVERGE_EASE },
                opacity: { duration: 0.55, ease: SMOOTH_EASE },
              }}
            />
          </svg>

          {/* 6 App-Icons auf den Sechseck-Eckpunkten (Position getrennt von Spotlight-Scale!) */}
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
                        duration: 0.72,
                        delay: idx * 0.065,
                        ease: SMOOTH_EASE,
                      }
                    : {
                        duration: 0.68,
                        delay: idx * 0.03,
                        ease: CONVERGE_EASE,
                      }
                }
              >
                {/* Gegen-Rotation + weicher Spotlight-Scale (stört niemals x/y-Transition!) */}
                <Motion.div
                  className="relative w-full h-full flex items-center justify-center will-change-transform"
                  initial={{ rotate: 12, scale: 0.92, opacity: 0.72 }}
                  animate={{
                    rotate: -orbitRotation,
                    scale: isHighlighted ? 1.24 : 0.92,
                    opacity: isHighlighted ? 1 : 0.65,
                  }}
                  transition={{
                    rotate: { duration: isOrbit ? 2.9 : 0.85, ease: isOrbit ? 'linear' : CONVERGE_EASE },
                    scale: { duration: 0.34, ease: SMOOTH_EASE },
                    opacity: { duration: 0.3, ease: 'easeOut' },
                  }}
                >
                  {/* GPU-composited Glow-Halo hinter dem aktiven Icon */}
                  <Motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full"
                    style={{
                      background: `radial-gradient(circle, ${item.color}66 0%, ${item.color}18 55%, transparent 75%)`,
                    }}
                    animate={{
                      opacity: isHighlighted ? 1 : 0,
                      scale: isHighlighted ? 1.15 : 0.75,
                    }}
                    transition={{ duration: 0.32, ease: SMOOTH_EASE }}
                  />

                  <div
                    className="relative w-full h-full p-1.5 rounded-2xl flex items-center justify-center bg-[#101014]/90 border"
                    style={{
                      borderColor: isHighlighted ? `${item.color}bb` : 'rgba(255,255,255,0.1)',
                      transition: 'border-color 280ms ease-out',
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
          style={{ width: isDesktop ? 112 : 90, height: isDesktop ? 112 : 90 }}
          initial={{ scale: 0.76, opacity: 0 }}
          animate={
            phase === 'done' && waitingForData
              ? { scale: [1.02, 1.08, 1.02], opacity: 1 }
              : isConverged
                ? { scale: [1, 1.12, 1.03], opacity: 1 }
                : { scale: 1, opacity: 1 }
          }
          transition={
            phase === 'done' && waitingForData
              ? { duration: 2.0, repeat: Infinity, ease: 'easeInOut' }
              : isConverged
                ? { duration: 0.85, ease: SMOOTH_EASE }
                : { duration: 0.75, ease: SMOOTH_EASE }
          }
        >
          <img
            src={logo}
            alt="Kickbase Ligasystem Logo"
            className="w-full h-full object-contain drop-shadow-[0_0_28px_rgba(255,92,62,0.38)]"
          />
        </Motion.div>
      </div>

      {/* Titel + Ruhiges Feature-Label unter dem Orbit */}
      <div className="relative z-30 text-center mt-2 min-h-[110px] flex flex-col items-center">
        <Motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.65, ease: SMOOTH_EASE }}
        >
          <div className="text-[10px] sm:text-xs font-bold tracking-[0.28em] text-[#ff5c3e] uppercase mb-1">
            SAISON 26/27
          </div>
          <div className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            Ligasystem
          </div>
        </Motion.div>

        <div className="h-8 mt-3.5 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={activeItem.key}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.17, ease: SMOOTH_EASE }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10"
              >
                <span
                  className="w-2 h-2 rounded-full hex-beacon shrink-0"
                  style={{ backgroundColor: activeItem.color }}
                />
                <span className="text-xs font-bold tracking-wider uppercase text-gray-100">
                  {activeItem.label}
                </span>
              </Motion.div>
            ) : isConverged ? (
              <Motion.div
                key="converged-tagline"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: SMOOTH_EASE }}
                className="text-xs sm:text-sm font-semibold tracking-wide text-[#a1a8b8]"
              >
                {waitingForData ? 'Daten werden geladen …' : 'Alles in einer App'}
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Dezenter Fortschritts-Indikator falls Daten noch nachladen */}
        <div className="h-2 mt-2 flex items-center justify-center">
          {phase === 'done' && waitingForData && (
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
              className="h-[3px] w-28 rounded-full bg-[#171717] overflow-hidden"
            >
              <Motion.div
                className="h-full w-1/3 rounded-full bg-[#ff5c3e]"
                animate={{ x: ['-100%', '350%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              />
            </Motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Einmaliges Top-Level-Overlay in App.jsx:
 * - Liegt als fixed-Overlay über der bereits im Hintergrund ladenden App.
 * - Spielt die komplette Hexagon-Orbit-Sequenz garantiert zu Ende ab (~4,45s),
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
    // Sicherheitsfrist (6,5s), damit Routen ohne expliziten dataReady-Signalgeber
    // nach Ablauf der 4,45s-Sequenz niemals hängen bleiben.
    const safetyTimer = setTimeout(() => setSafetyElapsed(true), 6500);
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
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.6, ease: SMOOTH_EASE }}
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
