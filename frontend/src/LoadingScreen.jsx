import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from './AuthContext';
import {
  shouldShowSplash,
  markSplashShown,
  isInitialDataReady,
  subscribeInitialDataReady,
  triggerTabBarDockShimmer,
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
const ORBIT_ITEMS = [
  { key: 'liga', label: 'Ligasystem', subtitle: 'Alle 3 Ligen im Überblick', angleDeg: -90, icon: logo, color: '#ff5c3e', tabTourId: 'tab-liga', fallbackSlot: 1 },
  { key: 'live', label: 'Live Punkte', subtitle: 'Wie bei Kickbase Pro', angleDeg: -30, icon: kaderLogo, color: '#ef4444', tabTourId: 'tab-live', fallbackSlot: 2 },
  { key: 'pokal', label: 'Pokalmodus', subtitle: 'Mit Aufstiegschance', angleDeg: 30, icon: pokalLogo, color: '#a855f7', tabTourId: 'tab-pokal', fallbackSlot: 3 },
  { key: 'news', label: 'Newsfeed', subtitle: 'Aktuelle Artikel & dein Weekly', angleDeg: 90, icon: newsLogo, color: '#f97316', tabTourId: 'tab-feed', fallbackSlot: 0 },
  { key: 'advisor', label: 'Trading Advisor', subtitle: 'Coming Soon', angleDeg: 150, icon: advisorLogo, color: '#22d3ee', tabTourId: 'tab-account', fallbackSlot: 4 },
  { key: 'rating', label: 'Eigenes Rating', subtitle: 'Mit deiner FIFA-Karte', angleDeg: 210, icon: accountLogo, color: '#eab308', tabTourId: 'tab-account', fallbackSlot: 4 },
];

const SMOOTH_EASE = [0.22, 1, 0.36, 1];
const CONVERGE_EASE = [0.4, 0, 0.2, 1];
const GENIE_EASE = [0.32, 0, 0.2, 1];

// Ruhiges, klar nachvollziehbares Timing-Raster (2,80s pro Feature-Showcase)
const INTRO_MS = 650;
const SPOTLIGHT_START_MS = 1150;
const SPOTLIGHT_STEP_MS = 2800;
const CONVERGE_AT_MS = SPOTLIGHT_START_MS + ORBIT_ITEMS.length * SPOTLIGHT_STEP_MS + 150; // 18100ms
const CONVERGE_DURATION_MS = 1050;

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

  const [phase, setPhase] = useState('intro'); // 'intro' | 'orbit' | 'converge' | 'dock' | 'done'
  const [activeIdx, setActiveIdx] = useState(-1);
  const [dockTargets, setDockTargets] = useState(null);
  const stageRef = useRef(null);
  const timersRef = useRef([]);
  const completedRef = useRef(false);

  // Großer, präsenter Hexagon-Orbit (exakt gerade auf 12/2/4/6/8/10 Uhr)
  const radius = isDesktop ? 128 : 104;
  const stageSize = isDesktop ? 336 : 276;
  const iconBox = isDesktop ? 60 : 52;
  const center = stageSize / 2;
  const hexPath = buildHexPath(center, center, radius);

  const finishSequence = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setPhase('done');
    onSequenceComplete?.();
  }, [onSequenceComplete]);

  const measureTabBarTargets = useCallback((fromOrbit) => {
    const stageEl = stageRef.current;
    const stageRect = stageEl?.getBoundingClientRect();
    const stageCenterX = stageRect ? stageRect.left + stageRect.width / 2 : window.innerWidth / 2;
    const stageCenterY = stageRect ? stageRect.top + stageRect.height / 2 : window.innerHeight * 0.36;

    const fallbackY = window.innerHeight - 44 - stageCenterY;
    const fallbackSpread = Math.min(window.innerWidth - 48, 340);
    const byKey = {};

    ORBIT_ITEMS.forEach((item) => {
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

    return {
      fromOrbit,
      byKey,
      center: byKey.liga || { x: 0, y: fallbackY },
    };
  }, []);

  const handleSkip = useCallback(() => {
    if (!canSkip || completedRef.current) return;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    const targets = measureTabBarTargets(phase === 'orbit');
    setDockTargets(targets);
    setActiveIdx(-1);
    setPhase('dock');
    onDockStart?.();

    // Sobald die Icons in der App Bar aufsetzen, startet der Metallic-Schimmer am Rand
    const shimmerTimer = setTimeout(() => {
      triggerTabBarDockShimmer();
    }, 430);
    const doneTimer = setTimeout(finishSequence, 670);
    timersRef.current.push(shimmerTimer, doneTimer);
  }, [canSkip, finishSequence, measureTabBarTargets, onDockStart, phase]);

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

    // Phase 2: Alle 6 Icons fächern sanft auf die 6 geraden Sechseck-Ecken auf
    timers.push(setTimeout(() => {
      setPhase('orbit');
    }, INTRO_MS));

    // Ruhiger Spotlight- & Preview-Durchlauf (2,80s pro Feature)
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
    timers.push(setTimeout(() => {
      triggerTabBarDockShimmer();
      finishSequence();
    }, CONVERGE_AT_MS + CONVERGE_DURATION_MS));

    timersRef.current = timers;
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [finishSequence, reducedMotion]);

  const activeItem = phase === 'orbit' && activeIdx >= 0 ? ORBIT_ITEMS[activeIdx] : null;
  const isOrbit = phase === 'orbit';
  const isDocking = phase === 'dock';
  const isConverged = phase === 'converge' || phase === 'done';

  // Leuchtender Fortschritts-Pfad entlang der geraden Sechseck-Kanten (läuft exakt bis zum aktiven Icon)
  const hexTraceProgress = isConverged ? 1 : activeIdx >= 0 ? activeIdx / ORBIT_ITEMS.length : 0;

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-3 relative overflow-hidden select-none">
      {/* Hintergrund-Ebene: blendet beim Genie-Dock weich aus, damit App & TabBar sichtbar werden */}
      <Motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#000000]"
        initial={{ opacity: 1 }}
        animate={{ opacity: isDocking ? 0 : 1 }}
        transition={{ duration: 0.42, ease: SMOOTH_EASE }}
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
            opacity: isDocking ? 0 : isConverged ? 0.95 : isOrbit ? 0.52 : 0.38,
            scale: isConverged ? 1.18 : 1,
          }}
          transition={{ duration: isDocking ? 0.3 : 0.85, ease: SMOOTH_EASE }}
        />
      </Motion.div>

      {/* Kompakter 1-Zeilen-Eyebrow ganz oben, damit das große Hexagon die Bühne dominiert */}
      <Motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={isDocking ? { opacity: 0, y: 12, scale: 0.94 } : { opacity: 1, y: 0, scale: 1 }}
        transition={isDocking ? { duration: 0.22, ease: SMOOTH_EASE } : { delay: 0.14, duration: 0.55, ease: SMOOTH_EASE }}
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
              opacity: isConverged || isDocking ? 0 : 1,
              scale: isConverged ? 0.3 : isDocking ? 0.72 : 1,
            }}
            style={{ transformOrigin: `${center}px ${center}px` }}
            transition={{
              pathLength: { duration: 0.85, ease: SMOOTH_EASE },
              scale: { duration: isDocking ? 0.26 : 0.72, ease: CONVERGE_EASE },
              opacity: { duration: isDocking ? 0.22 : 0.5, ease: SMOOTH_EASE },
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
              opacity: isConverged || isDocking ? 0 : activeIdx >= 0 ? 0.88 : 0,
              scale: isConverged ? 0.3 : isDocking ? 0.72 : 1,
            }}
            style={{ transformOrigin: `${center}px ${center}px` }}
            transition={{
              pathLength: { duration: 0.65, ease: SMOOTH_EASE },
              scale: { duration: isDocking ? 0.26 : 0.72, ease: CONVERGE_EASE },
              opacity: { duration: isDocking ? 0.2 : 0.35, ease: SMOOTH_EASE },
            }}
          />
        </svg>

        {/* 6 App-Icons auf den exakten, geraden Sechseck-Eckpunkten im Oktagon-Look */}
        {ORBIT_ITEMS.map((item, idx) => {
          const { x, y } = getOrbitPoint(item.angleDeg, radius);
          const isHighlighted = isOrbit && activeIdx === idx;
          const isVisited = isOrbit && activeIdx > idx;
          const dockTarget = isDocking ? dockTargets?.byKey?.[item.key] : null;
          const startX = dockTargets?.fromOrbit ? x : 0;
          const startY = dockTargets?.fromOrbit ? y : 0;
          const midX = dockTarget ? startX * 0.28 + dockTarget.x * 0.72 : 0;
          const midY = dockTarget ? startY + (dockTarget.y - startY) * 0.46 : 0;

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
                zIndex: isDocking ? 40 : isHighlighted ? 20 : 10,
              }}
              initial={{ x: 0, y: 0, scaleX: 0.25, scaleY: 0.25, opacity: 0 }}
              animate={
                isDocking && dockTarget
                  ? {
                      x: [startX, midX, dockTarget.x, dockTarget.x],
                      y: [startY, midY, dockTarget.y, dockTarget.y],
                      scaleX: [1, 0.66, 0.46, 0.36],
                      scaleY: [1, 1.34, 0.46, 0.36],
                      opacity: [1, 1, 0.92, 0],
                    }
                  : isOrbit
                    ? { x, y, scaleX: 1, scaleY: 1, opacity: 1 }
                    : { x: 0, y: 0, scaleX: 0.2, scaleY: 0.2, opacity: 0 }
              }
              transition={
                isDocking && dockTarget
                  ? {
                      duration: 0.56,
                      delay: idx * 0.026,
                      times: [0, 0.48, 0.84, 1],
                      ease: GENIE_EASE,
                    }
                  : isOrbit
                    ? {
                        duration: 0.72,
                        delay: idx * 0.06,
                        ease: SMOOTH_EASE,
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
                  scale: isDocking ? 1 : isHighlighted ? 1.24 : 0.92,
                  opacity: isDocking ? 1 : isHighlighted ? 1 : isVisited ? 0.76 : 0.56,
                }}
                transition={{
                  scale: { duration: isDocking ? 0.16 : 0.4, ease: SMOOTH_EASE },
                  opacity: { duration: isDocking ? 0.14 : 0.32, ease: 'easeOut' },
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
                    opacity: isDocking ? 0.65 : isHighlighted ? 1 : 0,
                    scale: isDocking ? 0.9 : isHighlighted ? 1.2 : 0.72,
                  }}
                  transition={{ duration: 0.3, ease: SMOOTH_EASE }}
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

        {/* Zentrales Ligasystem-Hauptlogo */}
        <Motion.div
          className="relative z-30 flex items-center justify-center will-change-transform"
          style={{ width: isDesktop ? 116 : 94, height: isDesktop ? 116 : 94 }}
          initial={{ x: 0, y: 0, scaleX: 0.76, scaleY: 0.76, opacity: 0 }}
          animate={
            isDocking && dockTargets?.center
              ? {
                  x: [0, dockTargets.center.x * 0.65, dockTargets.center.x, dockTargets.center.x],
                  y: [0, dockTargets.center.y * 0.44, dockTargets.center.y, dockTargets.center.y],
                  scaleX: [1, 0.56, 0.26, 0.2],
                  scaleY: [1, 1.26, 0.26, 0.2],
                  opacity: [1, 0.95, 0.82, 0],
                }
              : phase === 'done' && waitingForData
                ? { x: 0, y: 0, scaleX: [1.02, 1.09, 1.02], scaleY: [1.02, 1.09, 1.02], opacity: 1 }
                : isConverged
                  ? { x: 0, y: 0, scaleX: [1, 1.16, 1.05], scaleY: [1, 1.16, 1.05], opacity: 1 }
                  : { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 }
          }
          transition={
            isDocking && dockTargets?.center
              ? { duration: 0.52, times: [0, 0.48, 0.82, 1], ease: GENIE_EASE }
              : phase === 'done' && waitingForData
                ? { duration: 2.0, repeat: Infinity, ease: 'easeInOut' }
                : isConverged
                  ? { duration: 0.85, ease: SMOOTH_EASE }
                  : { duration: 0.72, ease: SMOOTH_EASE }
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
        animate={isDocking ? { opacity: 0, y: 24, scaleY: 0.9 } : { opacity: 1, y: 0, scaleY: 1 }}
        transition={{ duration: 0.24, ease: SMOOTH_EASE }}
        className="relative z-30 w-full max-w-[356px] sm:max-w-[396px] flex flex-col items-center mt-0.5 will-change-transform"
      >
        {/* Zweizeiliges Feature-Badge im Oktagon-Look */}
        <div className="min-h-[46px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={activeItem.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                className="flex flex-col items-center gap-0.5"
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
            ) : isConverged ? (
              <Motion.div
                key="converged-tagline"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: SMOOTH_EASE }}
                className="text-sm sm:text-base font-extrabold tracking-wide text-white"
              >
                {waitingForData ? 'Daten werden geladen …' : 'Alles in einer App'}
              </Motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* App-Element-Vorschau-Bühne (card-surface oct-md, feste Höhe, kein Springen) */}
        <div className="relative w-full h-[168px] sm:h-[176px] mt-2 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {activeItem ? (
              <Motion.div
                key={`preview-${activeItem.key}`}
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.26, ease: SMOOTH_EASE }}
                className="relative w-full h-full card-surface oct-md overflow-hidden will-change-transform"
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
                    transition={{ duration: SPOTLIGHT_STEP_MS / 1000, ease: 'linear' }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Manueller Skip-Button im Oktagon-Look: erst scharfgeschaltet, wenn alle Daten geladen sind */}
        <div className="h-11 mt-3.5 flex items-center justify-center">
          <AnimatePresence>
            {!isConverged && !isDocking && !reducedMotion && (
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
  // eingeloggt ist (oder Firebase lokal aus ist).
  useEffect(() => {
    if (!eligible || !isAuthenticatedOrOpen) return undefined;
    markSplashShown();
    const unsub = subscribeInitialDataReady(() => setDataReady(true));
    // Sicherheitsfrist (5s nach Auth), damit auch tiefe Routen ohne expliziten
    // dataReady-Signalgeber (z.B. /rules, /admin) den Button sauber freigeben.
    const safetyTimer = setTimeout(() => setSafetyElapsed(true), 5000);
    return () => {
      unsub();
      clearTimeout(safetyTimer);
    };
  }, [eligible, isAuthenticatedOrOpen]);

  const isAppReady = isAuthenticatedOrOpen && ((dataReady && prefetchReady) || safetyElapsed);
  const visible = eligible && !isLoggedOut && !(sequenceDone && isAppReady);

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
            onDockStart={() => setDocking(true)}
            onSequenceComplete={() => {
              if (!isLoggedOut) setSequenceDone(true);
            }}
            waitingForData={sequenceDone && !isAppReady}
          />
        </Motion.div>
      )}
    </AnimatePresence>
  );
};

export default LoadingScreen;
