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
 * Hexagon-Orbit Start-Animation:
 * - Phase 'intro'    (0,00s – 0,45s): Hauptlogo erscheint + Sechseck-Ring zeichnet sich
 * - Phase 'orbit'    (0,45s – 2,10s): 6 App-Icons fächern im Sechseck-Orbit auf und
 *                                     leuchten reihum mit Bereichs-Label auf
 * - Phase 'converge' (2,10s – 2,95s): Icons ziehen ins Hauptlogo zurück → Energy-Pulse
 *                                     + "SAISON 26/27 · LIGASYSTEM · Alles in einer App"
 * - Danach (sobald onSequenceComplete feuert UND Daten im Hintergrund fertig sind):
 *   weicher Fade-Out direkt in die geladene App.
 */
const LoadingScreen = ({ onSequenceComplete, waitingForData = false }) => {
  const [isDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : false));
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  const [phase, setPhase] = useState('intro'); // 'intro' | 'orbit' | 'converge' | 'done'
  const [activeIdx, setActiveIdx] = useState(-1);

  const radius = isDesktop ? 122 : 94;
  const stageSize = isDesktop ? 320 : 256;
  const center = stageSize / 2;
  const hexPath = buildHexPath(center, center, radius);

  useEffect(() => {
    if (reducedMotion) {
      const t1 = setTimeout(() => setPhase('converge'), 120);
      const t2 = setTimeout(() => {
        setPhase('done');
        onSequenceComplete?.();
      }, 950);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    const timers = [];

    // Phase 2: Orbit öffnen & reihum alle 6 Icons highlighten
    timers.push(setTimeout(() => {
      setPhase('orbit');
      setActiveIdx(0);
    }, 450));

    for (let i = 1; i < ORBIT_ITEMS.length; i += 1) {
      timers.push(setTimeout(() => {
        setActiveIdx(i);
      }, 450 + i * 265));
    }

    // Phase 3: Alle Icons ziehen ins Zentrum zurück → Logo-Impact
    timers.push(setTimeout(() => {
      setActiveIdx(-1);
      setPhase('converge');
    }, 2120));

    // Sequenz garantiert komplett durchgelaufen
    timers.push(setTimeout(() => {
      setPhase('done');
      onSequenceComplete?.();
    }, 2950));

    return () => timers.forEach(clearTimeout);
  }, [onSequenceComplete, reducedMotion]);

  const activeItem = phase === 'orbit' && activeIdx >= 0 ? ORBIT_ITEMS[activeIdx] : null;
  const isConverged = phase === 'converge' || phase === 'done';

  return (
    <div className="min-h-screen w-full bg-[#000000] flex flex-col items-center justify-center px-6 relative overflow-hidden select-none">
      {/* Subtiles Sechseck-Hintergrundmuster */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" aria-hidden="true">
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

      {/* Dynamischer Radial-Glow passend zur aktiven Orbit-Farbe */}
      <Motion.div
        aria-hidden="true"
        className="pointer-events-none absolute w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] rounded-full blur-[90px]"
        animate={{
          backgroundColor: activeItem ? activeItem.color : '#ff5c3e',
          opacity: isConverged ? 0.24 : phase === 'orbit' ? 0.16 : 0.12,
          scale: isConverged ? 1.1 : 1,
        }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />

      {/* Hexagon-Orbit-Bühne */}
      <div
        className="relative flex items-center justify-center"
        style={{ width: stageSize, height: stageSize }}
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
            stroke={activeItem ? activeItem.color : '#ff5c3e'}
            strokeWidth="1.25"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{
              pathLength: 1,
              opacity: isConverged ? 0.12 : 0.35,
              scale: isConverged ? 0.42 : 1,
            }}
            style={{ transformOrigin: `${center}px ${center}px` }}
            transition={{
              pathLength: { duration: 0.55, ease: 'easeOut' },
              scale: { duration: 0.48, ease: [0.32, 0, 0.2, 1] },
              opacity: { duration: 0.35 },
              stroke: { duration: 0.25 },
            }}
          />
        </svg>

        {/* 6 App-Icons auf den Sechseck-Eckpunkten */}
        {ORBIT_ITEMS.map((item, idx) => {
          const { x, y } = getOrbitPoint(item.angleDeg, radius);
          const isHighlighted = phase === 'orbit' && activeIdx === idx;
          const isVisibleOrbit = phase === 'orbit';

          return (
            <Motion.div
              key={item.key}
              className="absolute flex items-center justify-center"
              style={{
                left: center,
                top: center,
                width: isDesktop ? 54 : 44,
                height: isDesktop ? 54 : 44,
                marginLeft: isDesktop ? -27 : -22,
                marginTop: isDesktop ? -27 : -22,
                zIndex: isHighlighted ? 20 : 10,
              }}
              initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
              animate={
                isVisibleOrbit
                  ? {
                      x,
                      y,
                      scale: isHighlighted ? 1.24 : 0.94,
                      opacity: isHighlighted ? 1 : 0.68,
                    }
                  : isConverged
                    ? {
                        x: 0,
                        y: 0,
                        scale: 0.2,
                        opacity: 0,
                      }
                    : {
                        x: 0,
                        y: 0,
                        scale: 0.2,
                        opacity: 0,
                      }
              }
              transition={
                isVisibleOrbit
                  ? {
                      x: { type: 'spring', stiffness: 210, damping: 20, delay: activeIdx <= 0 ? idx * 0.05 : 0 },
                      y: { type: 'spring', stiffness: 210, damping: 20, delay: activeIdx <= 0 ? idx * 0.05 : 0 },
                      scale: { type: 'spring', stiffness: 320, damping: 20 },
                      opacity: { duration: 0.22 },
                    }
                  : {
                      duration: 0.42,
                      delay: idx * 0.025,
                      ease: [0.32, 0, 0.2, 1],
                    }
              }
            >
              <div
                className="w-full h-full p-1.5 rounded-2xl flex items-center justify-center transition-all duration-200"
                style={{
                  backgroundColor: isHighlighted ? 'rgba(20, 20, 24, 0.92)' : 'rgba(14, 14, 18, 0.72)',
                  boxShadow: isHighlighted
                    ? `0 0 24px ${item.color}66, inset 0 0 0 1.5px ${item.color}aa`
                    : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
                }}
              >
                <img
                  src={item.icon}
                  alt={item.label}
                  className="w-full h-full object-contain"
                />
              </div>
            </Motion.div>
          );
        })}

        {/* Zentrales Ligasystem-Hauptlogo */}
        <Motion.div
          className="relative z-30 flex items-center justify-center"
          style={{ width: isDesktop ? 112 : 90, height: isDesktop ? 112 : 90 }}
          initial={{ scale: 0.65, opacity: 0 }}
          animate={
            phase === 'done' && waitingForData
              ? { scale: [1, 1.06, 1], opacity: 1 }
              : isConverged
                ? { scale: [1, 1.15, 1.04], opacity: 1 }
                : { scale: 1, opacity: 1 }
          }
          transition={
            phase === 'done' && waitingForData
              ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
              : isConverged
                ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                : { type: 'spring', stiffness: 220, damping: 18 }
          }
        >
          <img
            src={logo}
            alt="Kickbase Ligasystem Logo"
            className="w-full h-full object-contain"
            style={{
              filter: isConverged
                ? 'drop-shadow(0 0 36px rgba(255, 92, 62, 0.55))'
                : 'drop-shadow(0 0 20px rgba(255, 92, 62, 0.25))',
            }}
          />
        </Motion.div>
      </div>

      {/* Titel + Dynamisches Feature-Label unter dem Orbit */}
      <div className="relative z-30 text-center mt-2 min-h-[108px] flex flex-col items-center">
        <Motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
        >
          <div className="text-[10px] sm:text-xs font-bold tracking-[0.28em] text-[#ff5c3e] uppercase mb-1">
            SAISON 26/27
          </div>
          <div className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            Ligasystem
          </div>
        </Motion.div>

        <div className="h-8 mt-3 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={activeItem.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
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
                transition={{ duration: 0.28 }}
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
              className="h-[3px] w-28 rounded-full bg-[#171717] overflow-hidden"
            >
              <Motion.div
                className="h-full w-1/3 rounded-full bg-[#ff5c3e]"
                animate={{ x: ['-100%', '350%'] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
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
 * - Spielt die komplette Hexagon-Orbit-Sequenz garantiert zu Ende ab (~2,95s),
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
    // Falls der Nutzer auf einer Route ohne expliziten dataReady-Signalgeber startet
    // (z.B. /login, /rules, /account, /feed), darf der Splash nach der Sequenz + kurzer
    // Sicherheitsfrist (4,5s gesamt) niemals dauerhaft hängen bleiben.
    const safetyTimer = setTimeout(() => setSafetyElapsed(true), 4500);
    return () => {
      unsub();
      clearTimeout(safetyTimer);
    };
  }, [shouldMount]);

  // Wenn Auth durch ist und kein Login vorliegt (Login-Screen), sofort bereit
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
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] bg-[#000000]"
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
