import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from './AuthContext';
import {
  shouldShowSplash,
  markSplashShown,
  isInitialDataReady,
  subscribeInitialDataReady,
  setTabBarIntroMode,
  getTabBarIntroState,
  triggerTabBarDockShimmer,
  setSplashVisible,
} from './appLoadState';
import { prefetchAppData, isPrefetchReady } from './appPrefetch';
import SplashFeaturePreview from './SplashFeaturePreviews';
import { ChevronRight } from './ui/icons';
import logo from './assets/logo.png';
import kaderLogo from './assets/kader_logo.png';
import pokalLogo from './assets/pokal_logo.png';
import newsLogo from './assets/news_logo.png';
import advisorLogo from './assets/advisor_logo.png';
import accountLogo from './assets/account_logo.png';

// 6 eigene App-Icons auf den exakten, perfekt geraden Eckpunkten eines spitzen
// Sechsecks (12, 2, 4, 6, 8 und 10 Uhr) rund um das zentrale Ligasystem-Logo.
const DEFAULT_STEP_MS = 2800;

const ORBIT_ITEMS = [
  { key: 'liga', label: 'Ligasystem', subtitle: 'Alle 3 Ligen im Überblick', angleDeg: -90, icon: logo, color: '#ff5c3e', tabTourId: 'tab-liga', fallbackSlot: 1, dockDelay: 0.09, durationMs: DEFAULT_STEP_MS },
  { key: 'live', label: 'Live Punkte', subtitle: 'Wie bei Kickbase Pro', angleDeg: -30, icon: kaderLogo, color: '#ef4444', tabTourId: 'tab-live', fallbackSlot: 2, dockDelay: 0.18, durationMs: DEFAULT_STEP_MS },
  { key: 'pokal', label: 'Pokalmodus', subtitle: 'Mit Aufstiegschance', angleDeg: 30, icon: pokalLogo, color: '#a855f7', tabTourId: 'tab-pokal', fallbackSlot: 3, dockDelay: 0.27, durationMs: 5200 },
  { key: 'news', label: 'Newsfeed', subtitle: 'Aktuelle Artikel & dein Weekly', angleDeg: 90, icon: newsLogo, color: '#f97316', tabTourId: 'tab-feed', fallbackSlot: 0, dockDelay: 0, durationMs: DEFAULT_STEP_MS },
  { key: 'advisor', label: 'Trading Advisor', subtitle: 'Coming Soon', angleDeg: 150, icon: advisorLogo, color: '#22d3ee', tabTourId: null, fallbackSlot: 4, dockDelay: 0, durationMs: DEFAULT_STEP_MS },
  { key: 'rating', label: 'Eigenes Rating', subtitle: 'Mit deiner FIFA-Karte', angleDeg: 210, icon: accountLogo, color: '#eab308', tabTourId: 'tab-account', fallbackSlot: 4, dockDelay: 0.36, durationMs: DEFAULT_STEP_MS },
];

const SMOOTH_EASE = [0.22, 1, 0.36, 1];
const CONVERGE_EASE = [0.36, 0.04, 0.24, 1];
const ARC_X_EASE = [0.32, 0.0, 0.2, 1];
const ARC_Y_EASE = [0.42, 0.0, 0.2, 1];
const ORBIT_SPRING = { type: 'spring', stiffness: 125, damping: 19, mass: 0.9 };
const SPOTLIGHT_SPRING = { type: 'spring', stiffness: 210, damping: 24 };

// Ruhiges, klar nachvollziehbares Timing-Raster (individuell je Feature, Pokal 5,2s für 3 Runden)
const INTRO_MS = 650;
const SPOTLIGHT_START_MS = 1150;
const SPOTLIGHT_TIMELINE = ORBIT_ITEMS.reduce((acc, item) => {
  const startMs = acc.length === 0
    ? SPOTLIGHT_START_MS
    : acc[acc.length - 1].startMs + acc[acc.length - 1].durationMs;
  acc.push({ startMs, durationMs: item.durationMs });
  return acc;
}, []);
const CONVERGE_AT_MS =
  SPOTLIGHT_TIMELINE[SPOTLIGHT_TIMELINE.length - 1].startMs +
  SPOTLIGHT_TIMELINE[SPOTLIGHT_TIMELINE.length - 1].durationMs +
  150;
const GATHER_TO_LAUNCH_MS = 540;
const DOCK_DURATION_S = 0.82;

const getOrbitPoint = (angleDeg, radius) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
  };
};

// Exakt aufrechtes Sechseck (Pointy-Top: Start exakt oben bei 12 Uhr, im Uhrzeigersinn)
const buildHexPath = (cx, cy, radius) => {
  const pts = ORBIT_ITEMS.map((item) => {
    const { x, y } = getOrbitPoint(item.angleDeg, radius);
    return `${(cx + x).toFixed(1)},${(cy + y).toFixed(1)}`;
  });
  return `M ${pts[0]} L ${pts.slice(1).join(' L ')} Z`;
};

/**
 * Große, exakt gerade Hexagon-Orbit + App-Feature-Showcase Start-Animation:
 * - Phase 'intro'    (0,00s – 0,65s): Hauptlogo gleitet ein + gerades Sechseck zeichnet sich
 * - Phase 'orbit'    (0,65s – 18,1s): 6 App-Icons fächern symmetrisch auf die 6 geraden Ecken auf;
 *                                     ein leuchtender Pfad wandert von Ecke zu Ecke und zeigt zu jedem
 *                                     Feature 2,80 Sek. lang eine echte App-Mini-Animation
 * - Phase 'converge' (18,1s – 19,15s): Icons ziehen seidig ins Hauptlogo zurück → Energy-Pulse
 *                                      + "Alles in einer App"
 * - Manuelles "Überspringen" jederzeit möglich, aber niemals automatischer Abbruch.
 */
const LoadingScreen = ({ onSequenceComplete, onDockStart, waitingForData = false, canSkip = true }) => {
  const [isDesktop] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : false));
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  // 'intro' | 'orbit' | 'converge' | 'gather' (erst in die Mitte) | 'dock' (aus der Mitte auf die App Bar) | 'done'
  const [phase, setPhase] = useState('intro');
  const [activeIdx, setActiveIdx] = useState(-1);
  const [dockTargets, setDockTargets] = useState(null);
  const stageRef = useRef(null);
  const timersRef = useRef([]);
  const completedRef = useRef(false);
  const skippingRef = useRef(false);

  // Callbacks in Refs halten, damit Re-Renders im Parent (z.B. setDocking(true))
  // NIEMALS den Sequenz-useEffect abbrechen oder neu starten!
  const onSequenceCompleteRef = useRef(onSequenceComplete);
  const onDockStartRef = useRef(onDockStart);
  useEffect(() => {
    onSequenceCompleteRef.current = onSequenceComplete;
  }, [onSequenceComplete]);
  useEffect(() => {
    onDockStartRef.current = onDockStart;
  }, [onDockStart]);

  // Großer, präsenter Hexagon-Orbit (exakt gerade auf 12/2/4/6/8/10 Uhr)
  const radius = isDesktop ? 128 : 104;
  const stageSize = isDesktop ? 336 : 276;
  const iconBox = isDesktop ? 60 : 52;
  const center = stageSize / 2;
  const hexPath = buildHexPath(center, center, radius);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const finishSequence = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearAllTimers();
    setPhase('done');
    onSequenceCompleteRef.current?.();
  }, [clearAllTimers]);

  const measureTabBarTargets = useCallback(() => {
    const stageEl = stageRef.current;
    const stageRect = stageEl?.getBoundingClientRect();
    const stageCenterX = stageRect ? stageRect.left + stageRect.width / 2 : window.innerWidth / 2;
    const stageCenterY = stageRect ? stageRect.top + stageRect.height / 2 : window.innerHeight * 0.36;

    const fallbackY = window.innerHeight - 44 - stageCenterY;
    const fallbackSpread = Math.min(window.innerWidth - 48, 340);
    const byKey = {};

    ORBIT_ITEMS.forEach((item) => {
      if (!item.tabTourId) return;
      const tabEl = document.querySelector(`[data-tour="${item.tabTourId}"]`);
      if (tabEl) {
        const iconEl = tabEl.firstElementChild || tabEl;
        const rect = iconEl.getBoundingClientRect();
        byKey[item.key] = {
          x: rect.left + rect.width / 2 - stageCenterX,
          y: rect.top + rect.height / 2 - stageCenterY,
        };
      } else {
        const slotOffset = ((item.fallbackSlot - 2) / 4) * fallbackSpread;
        byKey[item.key] = {
          x: window.innerWidth / 2 + slotOffset - stageCenterX,
          y: fallbackY,
        };
      }
    });

    return { byKey };
  }, []);

  // Einheitlicher 2-Phasen-Übergang (sowohl beim Klick auf "In die App" als auch am Durchlauf-Ende):
  // 1) Phase 'gather' (0 – 540ms): Alle 6 Orbit-Icons tauchen weich ins große zentrale Hauptlogo ein
  // 2) Phase 'dock'   (540 – 1760ms): Hintergrund blendet weich aus, die 5 Tab-Icons lösen sich
  //    versetzt (News → Liga → Live → Pokal → Account) aus der Mitte und gleiten sanft in die App Bar
  const startDockSequence = useCallback(() => {
    if (completedRef.current || skippingRef.current) return;
    skippingRef.current = true;
    clearAllTimers();
    setActiveIdx(-1);
    setPhase('gather');

    const launchTimer = setTimeout(() => {
      if (completedRef.current) return;
      const targets = measureTabBarTargets();
      setDockTargets(targets);
      setPhase('dock');
      setTabBarIntroMode('landing');
      onDockStartRef.current?.();
    }, GATHER_TO_LAUNCH_MS);

    // Erst nachdem alle 5 Icons (News → Account, letzter bei ~1020ms) aufgesetzt haben,
    // zieht sich der Oktagon-Rahmen um die App Bar und startet danach den Metallic-Schimmer
    const frameTimer = setTimeout(() => {
      if (completedRef.current) return;
      setTabBarIntroMode('frame');
    }, GATHER_TO_LAUNCH_MS + 1060);

    const doneTimer = setTimeout(() => {
      finishSequence();
    }, GATHER_TO_LAUNCH_MS + 1320);

    timersRef.current = [launchTimer, frameTimer, doneTimer];
  }, [clearAllTimers, finishSequence, measureTabBarTargets]);

  const handleSkip = useCallback(() => {
    if (!canSkip) return;
    startDockSequence();
  }, [canSkip, startDockSequence]);

  useEffect(() => {
    if (reducedMotion) {
      const t1 = setTimeout(() => setPhase('gather'), 150);
      const t2 = setTimeout(() => {
        triggerTabBarDockShimmer();
        finishSequence();
      }, 1100);
      timersRef.current = [t1, t2];
      return clearAllTimers;
    }

    const timers = [];

    // Phase 2: Alle 6 Icons fächern sanft auf die 6 geraden Sechseck-Ecken auf
    timers.push(setTimeout(() => {
      setPhase('orbit');
    }, INTRO_MS));

    // Ruhiger Spotlight- & Preview-Durchlauf (jeweils mit eigener Feature-Dauer)
    for (let i = 0; i < ORBIT_ITEMS.length; i += 1) {
      timers.push(setTimeout(() => {
        setActiveIdx(i);
      }, SPOTLIGHT_TIMELINE[i].startMs));
    }

    // Phase 3: Durchlauf-Ende nutzt exakt denselben Übergang wie der "In die App"-Button
    // (erst groß ins zentrale Haupticon, dann versetzt weich in die App Bar)
    timers.push(setTimeout(() => {
      startDockSequence();
    }, CONVERGE_AT_MS));

    timersRef.current = timers;
    return clearAllTimers;
  }, [clearAllTimers, finishSequence, reducedMotion, startDockSequence]);

  const activeItem = phase === 'orbit' && activeIdx >= 0 ? ORBIT_ITEMS[activeIdx] : null;
  const isOrbit = phase === 'orbit';
  const isGathering = phase === 'gather';
  const isDocking = phase === 'dock';
  const isLeaving = isGathering || isDocking;
  const isConverged = phase === 'converge' || phase === 'done';

  // Leuchtender Fortschritts-Pfad fließt kontinuierlich entlang der geraden Sechseck-Kanten
  const hexTraceProgress = isConverged ? 1 : activeIdx >= 0 ? (activeIdx + 1) / ORBIT_ITEMS.length : 0;

  return (
    <div className="theme-dark-locked min-h-screen w-full flex flex-col items-center justify-center px-4 py-3 relative overflow-hidden select-none">
      {/* Hintergrund-Ebene: bleibt beim Sammeln im Haupticon deckend, blendet beim Flug in die App Bar ruhig aus */}
      <Motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#000000]"
        initial={{ opacity: 1 }}
        animate={{ opacity: isDocking ? 0 : 1 }}
        transition={{ duration: 0.72, ease: SMOOTH_EASE }}
      >
        {/* Subtiles Sechseck-Hintergrundmuster */}
        <div className="absolute inset-0 opacity-[0.05]">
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

        {/* GPU-freundlicher Radial-Glow im Zentrum */}
        <Motion.div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] sm:w-[540px] sm:h-[540px] rounded-full will-change-transform"
          style={{
            background: 'radial-gradient(circle, rgba(255,92,62,0.24) 0%, rgba(255,92,62,0.06) 44%, rgba(0,0,0,0) 72%)',
          }}
          initial={{ opacity: 0.25, scale: 0.85 }}
          animate={{
            opacity: isDocking ? 0 : isGathering || isConverged ? 0.92 : isOrbit ? 0.52 : 0.38,
            scale: isGathering || isConverged ? 1.16 : 1,
          }}
          transition={{ duration: isLeaving ? 0.32 : 0.85, ease: SMOOTH_EASE }}
        />
      </Motion.div>

      {/* Kompakter 1-Zeilen-Eyebrow ganz oben, damit das große Hexagon die Bühne dominiert */}
      <Motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={isLeaving ? { opacity: 0, y: -8, scale: 0.95 } : { opacity: 1, y: 0, scale: 1 }}
        transition={isLeaving ? { duration: 0.22, ease: SMOOTH_EASE } : { delay: 0.14, duration: 0.55, ease: SMOOTH_EASE }}
        className="relative z-30 flex items-center gap-2 mb-0.5"
      >
        <span className="text-[10px] sm:text-xs font-extrabold tracking-[0.26em] text-[#ff5c3e] uppercase">
          SAISON 26/27
        </span>
        <span className="text-white/25 text-xs">·</span>
        <span className="text-xs sm:text-sm font-black uppercase tracking-[0.12em] text-white">
          Ligasystem
        </span>
      </Motion.div>

      {/* GROSSE, EXAKT GERADE Hexagon-Orbit-Bühne (0° aufrecht, niemals schief!) */}
      <div
        ref={stageRef}
        className="relative flex items-center justify-center shrink-0"
        style={{ width: stageSize, height: stageSize }}
      >
        {/* Basis-Sechseck + leuchtender Fortschritts-Pfad entlang der geraden Kanten */}
        <svg
          width={stageSize}
          height={stageSize}
          viewBox={`0 0 ${stageSize} ${stageSize}`}
          className="absolute inset-0 pointer-events-none"
          aria-hidden="true"
        >
          {/* Basis-Sechseck-Ring */}
          <Motion.path
            d={hexPath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth="1.4"
            strokeLinejoin="miter"
            initial={{ pathLength: 0, opacity: 0, scale: 0.88 }}
            animate={{
              pathLength: 1,
              opacity: isConverged || isLeaving ? 0 : 1,
              scale: isConverged || isLeaving ? 0.28 : 1,
            }}
            style={{ transformOrigin: `${center}px ${center}px` }}
            transition={{
              pathLength: { duration: 0.85, ease: SMOOTH_EASE },
              scale: { duration: isLeaving ? 0.3 : 0.72, ease: CONVERGE_EASE },
              opacity: { duration: isLeaving ? 0.24 : 0.5, ease: SMOOTH_EASE },
            }}
          />

          {/* Leuchtender Fortschritts-Strahl im Uhrzeigersinn entlang der geraden Sechseck-Kanten */}
          <Motion.path
            d={hexPath}
            fill="none"
            stroke={activeItem?.color || '#ff5c3e'}
            strokeWidth="2.2"
            strokeLinejoin="miter"
            initial={{ pathLength: 0, opacity: 0, scale: 1 }}
            animate={{
              pathLength: hexTraceProgress,
              opacity: isConverged || isLeaving ? 0 : activeIdx >= 0 ? 0.85 : 0,
              scale: isConverged || isLeaving ? 0.28 : 1,
            }}
            style={{ transformOrigin: `${center}px ${center}px` }}
            transition={{
              pathLength: { duration: (activeItem?.durationMs || DEFAULT_STEP_MS) / 1000, ease: 'linear' },
              scale: { duration: isLeaving ? 0.3 : 0.72, ease: CONVERGE_EASE },
              opacity: { duration: isLeaving ? 0.22 : 0.35, ease: SMOOTH_EASE },
            }}
          />
        </svg>

        {/* 6 App-Icons auf den exakten, geraden Sechseck-Eckpunkten im Oktagon-Look */}
        {ORBIT_ITEMS.map((item, idx) => {
          const { x, y } = getOrbitPoint(item.angleDeg, radius);
          const isHighlighted = isOrbit && activeIdx === idx;
          const isVisited = isOrbit && activeIdx > idx;
          const dockTarget = isDocking ? dockTargets?.byKey?.[item.key] : null;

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
                // Beim Sammeln tauchen die Icons sauber HINTER das große Hauptlogo (z-30),
                // beim Abflug schweben sie vorne (z-40) weich in die App Bar
                zIndex: isDocking ? 40 : isGathering ? 15 : isHighlighted ? 20 : 10,
              }}
              initial={{ x: 0, y: 0, scale: 0.25, opacity: 0 }}
              animate={
                isDocking
                  ? dockTarget
                    ? {
                        x: dockTarget.x,
                        y: dockTarget.y,
                        scale: 0.44,
                        opacity: 0,
                      }
                    : { x: 0, y: 0, scale: 0.2, opacity: 0 }
                  : isGathering
                    ? { x: 0, y: 0, scale: 0.4, opacity: 0.88 }
                    : isOrbit
                      ? { x, y, scale: 1, opacity: 1 }
                      : { x: 0, y: 0, scale: 0.2, opacity: 0 }
              }
              transition={
                isDocking
                  ? dockTarget
                    ? {
                        x: { duration: DOCK_DURATION_S, delay: item.dockDelay, ease: ARC_X_EASE },
                        y: { duration: DOCK_DURATION_S, delay: item.dockDelay, ease: ARC_Y_EASE },
                        scale: { duration: DOCK_DURATION_S, delay: item.dockDelay, ease: SMOOTH_EASE },
                        opacity: { duration: 0.22, delay: item.dockDelay + DOCK_DURATION_S - 0.18, ease: 'easeOut' },
                      }
                    : { duration: 0.22, ease: SMOOTH_EASE }
                  : isGathering
                    ? {
                        duration: 0.46,
                        delay: idx * 0.02,
                        ease: CONVERGE_EASE,
                      }
                    : isOrbit
                      ? {
                          x: { ...ORBIT_SPRING, delay: idx * 0.045 },
                          y: { ...ORBIT_SPRING, delay: idx * 0.045 },
                          scale: { ...ORBIT_SPRING, delay: idx * 0.045 },
                          opacity: { duration: 0.42, delay: idx * 0.045, ease: 'easeOut' },
                        }
                      : {
                          duration: 0.68,
                          delay: idx * 0.03,
                          ease: CONVERGE_EASE,
                        }
              }
            >
              {/* Spotlight-Scale + Glow getrennt von x/y-Orbit-Position */}
              <Motion.div
                className="relative w-full h-full flex items-center justify-center will-change-transform"
                initial={{ scale: 0.92, opacity: 0.7 }}
                animate={{
                  scale: isLeaving ? 1 : isHighlighted ? 1.2 : 0.92,
                  opacity: isLeaving ? 1 : isHighlighted ? 1 : isVisited ? 0.78 : 0.58,
                }}
                transition={{
                  scale: isLeaving ? { duration: 0.22, ease: SMOOTH_EASE } : SPOTLIGHT_SPRING,
                  opacity: { duration: isLeaving ? 0.18 : 0.34, ease: 'easeOut' },
                }}
              >
                {/* GPU-composited Glow-Halo hinter dem aktiven Icon */}
                <Motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-2.5 rounded-full"
                  style={{
                    background: `radial-gradient(circle, ${item.color}70 0%, ${item.color}1e 52%, transparent 74%)`,
                  }}
                  animate={{
                    opacity: isDocking ? 0.4 : isHighlighted ? 1 : 0,
                    scale: isDocking ? 0.85 : isHighlighted ? 1.18 : 0.75,
                  }}
                  transition={{ duration: 0.34, ease: SMOOTH_EASE }}
                />

                {/* Authentische Oktagon-Kachel (card-surface oct-md) */}
                <div
                  className="relative w-full h-full p-1.5 flex items-center justify-center card-surface oct-md bg-[#111116]"
                  style={{
                    '--oct-bd': isDocking || isHighlighted
                      ? `${item.color}e6`
                      : isVisited
                        ? `${item.color}55`
                        : 'rgba(255,255,255,0.14)',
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

        {/* Zentrales Ligasystem-Hauptlogo: wächst beim Einsammeln groß in die Mitte und gibt die Icons sanft frei */}
        <Motion.div
          className="relative z-30 flex items-center justify-center will-change-transform"
          style={{ width: isDesktop ? 116 : 94, height: isDesktop ? 116 : 94 }}
          initial={{ x: 0, y: 0, scale: 0.78, opacity: 0 }}
          animate={
            isDocking
              ? { scale: 0.82, opacity: 0 }
              : isGathering
                ? { scale: 1.28, opacity: 1 }
                : phase === 'done' && waitingForData
                  ? { scale: [1.04, 1.1, 1.04], opacity: 1 }
                  : { scale: 1, opacity: 1 }
          }
          transition={
            isDocking
              ? { duration: 0.56, ease: SMOOTH_EASE }
              : isGathering
                ? { type: 'spring', stiffness: 135, damping: 18 }
                : phase === 'done' && waitingForData
                  ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                  : { type: 'spring', stiffness: 130, damping: 20 }
          }
        >
          <img
            src={logo}
            alt="Kickbase Ligasystem Logo"
            className="w-full h-full object-contain drop-shadow-[0_0_28px_rgba(255,92,62,0.4)]"
          />
        </Motion.div>
      </div>

      {/* Feature-Label + Echte App-Element-Vorschau */}
      <Motion.div
        animate={isLeaving ? { opacity: 0, y: 16, scale: 0.96 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: SMOOTH_EASE }}
        className="relative z-30 w-full max-w-[356px] sm:max-w-[396px] flex flex-col items-center mt-0.5 will-change-transform"
      >
        {/* Zweizeiliges Feature-Badge im Oktagon-Look (nahtloser Crossfade ohne Leer-Pause) */}
        <div className="relative w-full h-[46px] flex items-center justify-center">
          <AnimatePresence initial={false}>
            {activeItem ? (
              <Motion.div
                key={activeItem.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.34, ease: SMOOTH_EASE }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-0.5"
              >
                <div
                  className="oct-pill card-surface inline-flex items-center gap-2 px-3 py-1"
                  style={{ '--oct-bd': `${activeItem.color}66` }}
                >
                  <span
                    className="w-2 h-2 hex-beacon shrink-0"
                    style={{ backgroundColor: activeItem.color }}
                  />
                  <span className="text-[11px] sm:text-xs font-extrabold tracking-wider uppercase text-white">
                    {activeItem.label}
                  </span>
                </div>
                <span className="text-[11px] sm:text-xs font-medium text-[#8b92a5]">
                  {activeItem.subtitle}
                </span>
              </Motion.div>
            ) : phase === 'done' && waitingForData ? (
              <Motion.div
                key="waiting-tagline"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: SMOOTH_EASE }}
                className="absolute inset-0 flex items-center justify-center text-sm sm:text-base font-extrabold tracking-wide text-white"
              >
                Daten werden geladen …
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* App-Element-Vorschau-Bühne (nahtloser Crossfade ohne schwarze Lücke) */}
        <div className="relative w-full h-[168px] sm:h-[176px] mt-2 flex items-center justify-center">
          <AnimatePresence initial={false}>
            {activeItem ? (
              <Motion.div
                key={`preview-${activeItem.key}`}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.985 }}
                transition={{ duration: 0.38, ease: SMOOTH_EASE }}
                className="absolute inset-0 card-surface oct-md overflow-hidden will-change-transform"
                style={{
                  '--oct-bd': `${activeItem.color}66`,
                }}
              >
                {/* Farbiges Top-Akzentlicht im Oktagon-Rahmen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] z-20"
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
                <div className="h-[3px] w-32 bg-[#171717] overflow-hidden">
                  <Motion.div
                    className="h-full w-1/3 bg-[#ff5c3e]"
                    animate={{ x: ['-100%', '350%'] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </div>
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* 6-Segment Story-Fortschrittsbalken */}
        <div className="w-full max-w-[260px] grid grid-cols-6 gap-1.5 mt-3.5 h-1">
          {ORBIT_ITEMS.map((item, idx) => {
            const isPast = isConverged || (activeIdx >= 0 && idx < activeIdx);
            const isCurrent = isOrbit && activeIdx === idx;

            return (
              <div
                key={item.key}
                className="relative h-full bg-white/[0.12] overflow-hidden"
              >
                {isPast && (
                  <div
                    className="absolute inset-0"
                    style={{ backgroundColor: item.color, opacity: 0.65 }}
                  />
                )}
                {isCurrent && (
                  <Motion.div
                    key={`bar-${item.key}`}
                    className="absolute inset-0 origin-left will-change-transform"
                    style={{ backgroundColor: item.color }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: item.durationMs / 1000, ease: 'linear' }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Manueller Skip-Button im Oktagon-Look: erst scharfgeschaltet, wenn alle Daten geladen sind */}
        <div className="h-11 mt-3.5 flex items-center justify-center">
          <AnimatePresence>
            {!isConverged && !isLeaving && !reducedMotion && (
              <Motion.button
                key="splash-skip-btn"
                type="button"
                disabled={!canSkip}
                onClick={handleSkip}
                initial={{ opacity: 0, y: 8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: canSkip ? [0.97, 1.03, 1] : 1,
                }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                transition={{
                  opacity: { delay: phase === 'intro' ? 0.35 : 0, duration: 0.32, ease: SMOOTH_EASE },
                  y: { delay: phase === 'intro' ? 0.35 : 0, duration: 0.32, ease: SMOOTH_EASE },
                  scale: { duration: 0.35, ease: SMOOTH_EASE },
                }}
                className={`oct-md inline-flex items-center justify-center gap-2 px-6 py-2.5 text-[11px] font-black uppercase tracking-[0.16em] transition-colors ${
                  canSkip
                    ? 'bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white active:scale-[0.97] cursor-pointer'
                    : 'bg-[#16161c] text-[#8b92a5] cursor-wait'
                }`}
                style={{
                  '--oct-bd': canSkip ? 'rgba(255, 255, 255, 0.26)' : 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <span
                  className={`w-1.5 h-1.5 hex-beacon shrink-0 ${
                    canSkip ? 'bg-white/95' : 'bg-[#ff5c3e] animate-pulse'
                  }`}
                  aria-hidden="true"
                />
                <span>{canSkip ? 'In die App' : 'Daten laden …'}</span>
                {canSkip && <ChevronRight size={14} strokeWidth={2.75} />}
              </Motion.button>
            )}
          </AnimatePresence>
        </div>
      </Motion.div>
    </div>
  );
};

/**
 * Einmaliges Top-Level-Overlay in App.jsx:
 * - Startet ab 0 ms parallel zu Firebase Auth das Vorladen aller öffentlichen
 *   App-Daten (Liga, Ratings, Bilder, Feed, Pokal, Live-Rankings).
 * - Eingeloggte Nutzer sehen sofort ohne schwarzen Bildschirm die Hexagon-Orbit-
 *   Animation, während Auth + Daten im Hintergrund fertig laden.
 * - Ausgeloggte Nutzer landen direkt beim Login (Splash blendet aus, sobald
 *   Auth "nicht eingeloggt" meldet) und sehen die Animation erst nach dem Login.
 */
export const AppSplashOverlay = () => {
  const { loading: authLoading, user, isFirebaseConfigured } = useAuth();
  const [eligible] = useState(() => shouldShowSplash());
  const [sequenceDone, setSequenceDone] = useState(false);
  const [docking, setDocking] = useState(false);
  const [dataReady, setDataReady] = useState(() => isInitialDataReady());
  const [prefetchReady, setPrefetchReady] = useState(() => isPrefetchReady());
  const [safetyElapsed, setSafetyElapsed] = useState(false);

  const authReady = !isFirebaseConfigured || !authLoading;
  const isLoggedOut = isFirebaseConfigured && !authLoading && !user;
  const isAuthenticatedOrOpen = authReady && !isLoggedOut;

  // Ab 0 ms parallel zu Firebase Auth alle öffentlichen JSONs & Live-Rankings vorwärmen
  useEffect(() => {
    if (!eligible) return undefined;
    let cancelled = false;
    prefetchAppData().then(() => {
      if (!cancelled) setPrefetchReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [eligible]);

  // Splash erst dann als "gezeigt" für die Sitzung verbuchen, wenn der Nutzer
  // eingeloggt ist (oder Firebase lokal aus ist) – und TabBar für den
  // synchronisierten Einflug-Aufbau scharfschalten.
  useEffect(() => {
    if (!eligible || !isAuthenticatedOrOpen) return undefined;
    markSplashShown();
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!prefersReduced && getTabBarIntroState().mode === 'normal' && !sequenceDone) {
      setTabBarIntroMode('armed');
    }
    const unsub = subscribeInitialDataReady(() => setDataReady(true));
    // Sicherheitsfrist (5s nach Auth), damit auch tiefe Routen ohne expliziten
    // dataReady-Signalgeber (z.B. /rules, /admin) den Button sauber freigeben.
    const safetyTimer = setTimeout(() => setSafetyElapsed(true), 5000);
    return () => {
      unsub();
      clearTimeout(safetyTimer);
    };
  }, [eligible, isAuthenticatedOrOpen, sequenceDone]);

  const isAppReady = isAuthenticatedOrOpen && ((dataReady && prefetchReady) || safetyElapsed);
  const visible = eligible && !isLoggedOut && !(sequenceDone && isAppReady);

  // Sicherheitsnetz: Falls das Overlay aus irgendeinem Grund schließt, ohne
  // den TabBar-Rahmen freigegeben zu haben, TabBar sofort normal einblenden.
  useEffect(() => {
    setSplashVisible(visible);
    if (!visible && getTabBarIntroState().mode === 'armed') {
      setTabBarIntroMode('normal');
    }
    return () => {
      setSplashVisible(false);
    };
  }, [visible]);

  const handleDockStart = useCallback(() => {
    setDocking(true);
  }, []);

  const handleSequenceComplete = useCallback(() => {
    setSequenceDone(true);
  }, []);

  if (!eligible) return null;

  return (
    <AnimatePresence>
      {visible && (
        <Motion.div
          key="app-splash-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: docking ? 1 : 1.03 }}
          transition={{ duration: docking ? 0.12 : 0.45, ease: SMOOTH_EASE }}
          className={`fixed inset-0 z-[9999] will-change-transform ${docking ? 'pointer-events-none' : ''}`}
        >
          <LoadingScreen
            canSkip={isAppReady}
            onDockStart={handleDockStart}
            onSequenceComplete={handleSequenceComplete}
            waitingForData={sequenceDone && !isAppReady}
          />
        </Motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoadingScreen;
