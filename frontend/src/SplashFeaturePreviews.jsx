import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import HexFrame from './ui/HexFrame';
import ManagerAvatar from './ui/ManagerAvatar';
import ManagerRatingHex from './ui/ManagerRatingHex';
import FifaManagerCard from './ui/FifaManagerCard';
import { StartProbIcon } from './ui/StartProbBadge';
import { pointColor } from './ui/LivePlayerCircle';
import {
  Clock,
  HighlightEventIcon,
  TrendingDown,
  TrendingUp,
  Trophy,
} from './ui/icons';

const SMOOTH_EASE = [0.22, 1, 0.36, 1];

// Ruhiger rAF-Zähler für flüssige Zahlen-Animationen (Punkte, xP)
function useCountUp(from, to, delayMs, durationMs) {
  const [val, setVal] = useState(from);

  useEffect(() => {
    let rafId = null;
    let startTime = null;
    const startTimer = window.setTimeout(() => {
      const tick = (now) => {
        if (startTime == null) startTime = now;
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        setVal(Math.round(from + (to - from) * eased));
        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId != null) window.cancelAnimationFrame(rafId);
    };
  }, [from, to, delayMs, durationMs]);

  return val;
}

const formatPointsDe = (n) => n.toLocaleString('de-DE');

/* ============================================================================
 * 1. LIGASYSTEM — Echte Dashboard-UserRows (card-surface oct-md, ManagerAvatar,
 *    ManagerRatingHex, TrendingUp/Down) mit ruhigem Überholmanöver auf Platz 1
 * ========================================================================== */
const DEMO_RATING_TOP = { score: 87, cardTier: 'gold', level: 'Pro' };
const DEMO_RATING_YOU = { score: 91, cardTier: 'gold', level: 'Elite' };

const LigaPreview = () => {
  const [overtaken, setOvertaken] = useState(false);
  const myPoints = useCountUp(14790, 14945, 720, 900);

  useEffect(() => {
    const t = window.setTimeout(() => setOvertaken(true), 1080);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="w-full h-full flex flex-col justify-between px-3 py-2.5">
      {/* Originaler LeagueColumn-Header + 3-Ligen-Indikatoren */}
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <div className="w-1 h-4 mr-2.5 rounded-full bg-[#4ba6ff]" />
          <span className="text-xs font-bold tracking-wider uppercase text-gray-200">
            1. Liga
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="oct-sm oct-bd-none px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#4ba6ff]/20 text-[#4ba6ff]">
            1. Liga
          </span>
          <span className="oct-sm oct-bd-none px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#ff5c3e]/15 text-[#ff5c3e]">
            2. Liga
          </span>
          <span className="oct-sm oct-bd-none px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#22c55e]/15 text-[#22c55e]">
            3. Liga
          </span>
        </div>
      </div>

      {/* Zwei echte UserRow-Karten (identisch zu Dashboard.jsx) mit Positions-Tausch */}
      <div className="relative h-[116px] w-full mt-1.5">
        {/* Konkurrent: startet #1 (y=0), rutscht beim Überholen auf #2 (y=60) */}
        <Motion.div
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: overtaken ? 60 : 0, opacity: overtaken ? 0.68 : 1 }}
          transition={{ duration: 0.8, ease: SMOOTH_EASE }}
          className="absolute left-0 right-0 top-0 h-[54px] flex items-center px-2.5 card-surface oct-md shadow-sm overflow-hidden will-change-transform"
        >
          <div className="w-5 flex justify-center items-center text-xs font-semibold text-[#8b92a5] shrink-0 tabular-nums">
            {overtaken ? 2 : 1}
          </div>
          <div className="relative ml-1.5 shrink-0 flex items-center justify-center">
            <ManagerAvatar name="Max" size={34} />
            <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 z-10 pointer-events-none">
              <ManagerRatingHex rating={DEMO_RATING_TOP} size={22} backdrop />
            </div>
          </div>
          <div className="ml-3.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold tracking-wide text-gray-100 truncate">
                Max
              </span>
              {overtaken && (
                <Motion.span
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center gap-0.5 text-[10px] font-bold text-red-500 shrink-0"
                >
                  <TrendingDown size={11} /> 1
                </Motion.span>
              )}
            </div>
          </div>
          <div className="text-right mr-1 shrink-0">
            <div className="text-[15px] font-bold tabular-nums leading-none text-[#4ba6ff]">
              14.820
            </div>
            <div className="text-[8.5px] font-semibold text-[#626978] tracking-widest mt-0.5 uppercase">
              Punkte
            </div>
          </div>
        </Motion.div>

        {/* Dein Team: startet #2 (y=60), zählt hoch und zieht sauber auf #1 (y=0) */}
        <Motion.div
          initial={{ y: 60, scale: 1 }}
          animate={{
            y: overtaken ? 0 : 60,
            scale: overtaken ? [1, 1.025, 1] : 1,
          }}
          transition={{ duration: 0.82, ease: SMOOTH_EASE }}
          className="absolute left-0 right-0 top-0 h-[54px] flex items-center px-2.5 card-surface oct-md shadow-sm overflow-hidden will-change-transform z-10"
          style={{
            '--oct-bd': overtaken ? 'rgba(34, 197, 94, 0.55)' : 'rgba(255, 255, 255, 0.16)',
          }}
        >
          {/* Originaler grüner Aufstiegs-/Spitzen-Statusbalken links (Dashboard.jsx) */}
          <div
            className="absolute left-0 top-0 bottom-0 w-[3.5px] pointer-events-none transition-opacity duration-300"
            style={{
              backgroundColor: '#22c55e',
              opacity: overtaken ? 1 : 0.25,
              clipPath: 'polygon(0 7px, 100% 3.5px, 100% calc(100% - 3.5px), 0 calc(100% - 7px))',
            }}
          />
          <div className="w-5 flex justify-center items-center text-xs font-bold shrink-0 tabular-nums">
            {overtaken ? (
              <Trophy size={13} className="text-amber-400" />
            ) : (
              <span className="text-[#8b92a5]">2</span>
            )}
          </div>
          <div className="relative ml-1.5 shrink-0 flex items-center justify-center">
            <ManagerAvatar name="Dein Team" size={34} />
            <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 z-10 pointer-events-none">
              <ManagerRatingHex rating={DEMO_RATING_YOU} size={22} backdrop />
            </div>
          </div>
          <div className="ml-3.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold tracking-wide text-white truncate">
                Dein Team
              </span>
              {overtaken && (
                <Motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: SMOOTH_EASE }}
                  className="flex items-center gap-0.5 text-[10px] font-bold text-green-500 shrink-0"
                >
                  <TrendingUp size={11} /> 1
                </Motion.span>
              )}
            </div>
          </div>
          <div className="text-right mr-1 shrink-0">
            <div className="flex items-baseline justify-end gap-1">
              <Motion.span
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.35 }}
                className="text-[10px] font-extrabold text-green-400 tabular-nums"
              >
                +155
              </Motion.span>
              <span className="text-[15px] font-bold tabular-nums leading-none text-[#4ba6ff]">
                {formatPointsDe(myPoints)}
              </span>
            </div>
            <div className="text-[8.5px] font-semibold text-[#626978] tracking-widest mt-0.5 uppercase">
              Punkte
            </div>
          </div>
        </Motion.div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LIVE PUNKTE — Echter LivePlayerCircle (HexFrame + pointColor) +
 *    echte LiveHighlightOverlay Tor-Münze fliegt ein → Punkte 94 → 214 (+120)
 * ========================================================================== */
const LivePointsPreview = () => {
  const [stage, setStage] = useState('idle'); // 'idle' | 'coin' | 'fly' | 'impact'
  const points = useCountUp(94, 214, 1520, 720);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('coin'), 380);
    const t2 = window.setTimeout(() => setStage('fly'), 1120);
    const t3 = window.setTimeout(() => setStage('impact'), 1520);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const isImpact = stage === 'impact';
  const showCoin = stage === 'coin' || stage === 'fly';

  return (
    <div
      className="relative w-full h-full flex items-center justify-between px-4 py-3 overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, rgba(16,38,24,0.34) 0%, rgba(10,16,12,0.18) 100%)',
        perspective: '800px',
      }}
    >
      {/* Dezente Spielfeld-Geometrie wie im echten LiveLineupGrid */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 160"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
      >
        <line x1="0" y1="80" x2="360" y2="80" stroke="#22c55e" strokeWidth="1" />
        <polygon
          points="180,44 211,62 211,98 180,116 149,98 149,62"
          fill="none"
          stroke="#22c55e"
          strokeWidth="1"
        />
      </svg>

      {/* Links: Echter LivePlayerCircle-Aufbau mit HexFrame & pointColor() */}
      <div className="relative z-10 flex flex-col items-center w-[96px]">
        <Motion.div
          animate={isImpact ? { scale: [1, 1.1, 1] } : { scale: 1 }}
          transition={{ duration: 0.45, ease: SMOOTH_EASE }}
          className="will-change-transform"
        >
          <HexFrame
            className="w-16 h-16 transition-all duration-300"
            innerClassName="bg-[#1b1d24] shadow-md"
            ringColor={isImpact ? '#22c55e' : 'rgba(255, 255, 255, 0.2)'}
            ringWidth={isImpact ? 1.7 : 1}
            glowColor={isImpact ? 'rgba(34, 197, 94, 0.55)' : null}
          >
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#252834] to-[#121318]">
              <span className="text-[9px] font-black tracking-wider text-red-400 leading-none">
                ST
              </span>
              <span className="text-lg font-black text-white leading-none mt-0.5">
                #10
              </span>
            </div>
          </HexFrame>
        </Motion.div>

        <div className="mt-1.5 text-[10px] font-medium text-gray-300 leading-none">
          Torjäger
        </div>

        {/* Echte AnimatedPoints-Optik (pointColor + Delta-Badge darunter/daneben) */}
        <div className="mt-1 flex items-center justify-center gap-1.5">
          <Motion.span
            animate={isImpact ? { scale: [1, 1.24, 1] } : { scale: 1 }}
            transition={{ duration: 0.42, ease: SMOOTH_EASE }}
            className={`text-xl font-extrabold tabular-nums leading-none transition-colors duration-300 ${pointColor(points)}`}
          >
            {points}
          </Motion.span>
          <Motion.span
            initial={{ opacity: 0, y: 6, scale: 0.7 }}
            animate={isImpact ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 6, scale: 0.7 }}
            transition={{ duration: 0.35, ease: SMOOTH_EASE }}
            className="oct-sm oct-bd-green px-1.5 py-0.5 text-[10px] font-black bg-[#102418] text-[#22c55e] tabular-nums leading-none"
          >
            +120
          </Motion.span>
        </div>
      </div>

      {/* Fliegende 3D Tor-Münze exakt im LiveHighlightOverlay-Design (HexFrame + HighlightEventIcon) */}
      {showCoin && (
        <Motion.div
          initial={{ x: 0, y: 0, scale: 0.25, opacity: 0, rotateY: -180 }}
          animate={
            stage === 'coin'
              ? { x: 0, y: 0, scale: 1, opacity: 1, rotateY: 0 }
              : { x: -164, y: [0, -18, 0], scale: 0.42, opacity: [1, 1, 0], rotateY: 180 }
          }
          transition={
            stage === 'coin'
              ? { duration: 0.52, ease: SMOOTH_EASE }
              : {
                  duration: 0.42,
                  ease: [0.32, 0, 0.2, 1],
                  opacity: { duration: 0.42, times: [0, 0.78, 1] },
                }
          }
          className="absolute left-[196px] top-[34px] z-20 pointer-events-none will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <HexFrame
            className="w-16 h-16"
            ringColor="#22c55e"
            ringWidth={2}
            glowColor="rgba(34,197,94,0.45)"
          >
            <div
              className="w-full h-full flex items-center justify-center text-[#22c55e]"
              style={{
                background: 'radial-gradient(circle at 35% 28%, #1f472f 0%, #11261a 58%, #09130d 100%)',
              }}
            >
              <HighlightEventIcon type="goal" size={30} />
            </div>
          </HexFrame>
        </Motion.div>
      )}

      {/* Rechts: Echte App-Live-Status-Karte (card-surface oct-md) */}
      <div className="relative z-10 flex-1 flex flex-col items-end justify-center gap-2 pl-2">
        <div className="oct-pill oct-bd-red inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-500/15">
          <span className="w-1.5 h-1.5 hex-beacon bg-red-500 animate-pulse" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-300 tabular-nums">
            Live · 67&apos;
          </span>
        </div>

        <Motion.div
          initial={{ opacity: 0.35, y: 6 }}
          animate={isImpact ? { opacity: 1, y: 0 } : { opacity: 0.35, y: 6 }}
          transition={{ duration: 0.4, ease: SMOOTH_EASE }}
          className="w-full max-w-[186px] card-surface oct-md oct-bd-green px-3 py-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[#22c55e]">
                <HighlightEventIcon type="goal" size={15} />
              </span>
              <span className="text-xs font-black uppercase tracking-wide text-white">
                Tor!
              </span>
            </div>
            <span className="text-xs font-black tabular-nums text-[#22c55e]">
              +120 Pkt
            </span>
          </div>
          <div className="mt-1 text-[10px] text-[#8b92a5] flex items-center justify-between">
            <span>Live-Punkte</span>
            <span className="font-bold text-gray-200 tabular-nums">94 → 214</span>
          </div>
        </Motion.div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. POKALMODUS — 3-Runden-K.o.-Reise (Viertelfinale → Halbfinale → Finale)
 *    mit echtem Runden-Switcher, hochzählenden Punkten & grüner Sieger-Markierung
 * ========================================================================== */
const AnimatedMatchBox = ({
  p1,
  p2,
  s1 = 0,
  s2 = 0,
  start1 = 420,
  start2 = 390,
  winner = 1,
  revealWinner = false,
  color1,
  color2,
  isFinal = false,
}) => {
  const val1 = useCountUp(isFinal ? 0 : start1, isFinal ? 0 : s1, 180, 760);
  const val2 = useCountUp(isFinal ? 0 : start2, isFinal ? 0 : s2, 180, 760);

  const p1Won = revealWinner && winner === 1;
  const p2Won = revealWinner && winner === 2;
  const p1Lost = revealWinner && winner === 2;
  const p2Lost = revealWinner && winner === 1;

  return (
    <div
      className={`flex items-center gap-1.5 card-surface oct-md w-full px-2.5 py-2 transition-colors duration-300 ${
        isFinal ? 'oct-bd-purple shadow-[0_0_20px_rgba(139,92,246,0.28)]' : ''
      }`}
    >
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <ManagerAvatar name={p1} size={isFinal ? 34 : 26} ringColor={color1} ringWidth={1.3} />
        <span
          className={`text-[11px] font-bold truncate transition-colors duration-300 ${
            isFinal || p1Won ? 'text-white' : p1Lost ? 'text-gray-500' : 'text-gray-200'
          }`}
        >
          {p1}
        </span>
      </div>

      <div className="flex flex-col items-center shrink-0 px-1 min-w-[58px]">
        {isFinal ? (
          <>
            <Trophy size={13} className="text-amber-400" />
            <span className="text-[8.5px] font-black uppercase tracking-widest text-[#c4b5fd] mt-0.5">
              Finale
            </span>
          </>
        ) : (
          <div className="text-xs font-black whitespace-nowrap tabular-nums flex items-center">
            <Motion.span
              animate={p1Won ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 0.34, ease: SMOOTH_EASE }}
              className={`inline-block transition-colors duration-300 ${
                p1Won ? 'text-green-400' : p1Lost ? 'text-gray-500' : 'text-gray-200'
              }`}
            >
              {val1}
            </Motion.span>
            <span className="text-gray-600 mx-0.5">:</span>
            <Motion.span
              animate={p2Won ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={{ duration: 0.34, ease: SMOOTH_EASE }}
              className={`inline-block transition-colors duration-300 ${
                p2Won ? 'text-green-400' : p2Lost ? 'text-gray-500' : 'text-gray-200'
              }`}
            >
              {val2}
            </Motion.span>
          </div>
        )}
      </div>

      <div className="flex flex-row-reverse items-center gap-1.5 flex-1 min-w-0">
        <ManagerAvatar name={p2} size={isFinal ? 34 : 26} ringColor={color2} ringWidth={1.3} />
        <span
          className={`text-[11px] font-bold truncate text-right transition-colors duration-300 ${
            isFinal || p2Won ? 'text-white' : p2Lost ? 'text-gray-500' : 'text-gray-200'
          }`}
        >
          {p2}
        </span>
      </div>
    </div>
  );
};

const POKAL_ROUNDS = [
  { id: 'quarter', label: 'Viertelfinale' },
  { id: 'semi', label: 'Halbfinale' },
  { id: 'final', label: 'Finale', isFinal: true },
];

const PokalPreview = () => {
  const [round, setRound] = useState('quarter'); // 'quarter' | 'semi' | 'final'
  const [winnerRevealed, setWinnerRevealed] = useState(false);

  useEffect(() => {
    // 5,2s Gesamtdauer (exakt synchron zum 180ms + 760ms Count-Up je Runde):
    // 0,00 – 1,85s: Viertelfinale (Punkte zählen bis 0,94s hoch → ab 0,96s Sieger grün)
    // 1,85 – 3,70s: Halbfinale    (Punkte zählen bis 2,79s hoch → ab 2,81s Sieger grün)
    // 3,70 – 5,20s: Finale        (Casper vs. Ansgar + Aufstiegschance)
    const timers = [
      window.setTimeout(() => setWinnerRevealed(true), 960),
      window.setTimeout(() => {
        setWinnerRevealed(false);
        setRound('semi');
      }, 1850),
      window.setTimeout(() => setWinnerRevealed(true), 2810),
      window.setTimeout(() => {
        setWinnerRevealed(false);
        setRound('final');
      }, 3700),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const isQuarter = round === 'quarter';
  const isSemi = round === 'semi';

  return (
    <div className="w-full h-full flex flex-col justify-between px-3 py-2.5 overflow-hidden">
      {/* 3-Runden Pokal-Switcher (Viertelfinale · Halbfinale · Finale) */}
      <div className="card-surface oct-md h-8 p-1 grid grid-cols-3 gap-1 shrink-0">
        {POKAL_ROUNDS.map((r) => {
          const active = round === r.id;
          return (
            <div
              key={r.id}
              className={`oct-sm h-full flex items-center justify-center gap-1 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider transition-all duration-300 ${
                active
                  ? 'oct-bd-none bg-white text-black shadow-sm'
                  : r.isFinal
                    ? 'oct-bd-purple text-white/90 bg-[#8b5cf6]/15'
                    : 'oct-bd-none text-[#8b92a5]'
              }`}
            >
              {r.isFinal && (
                <span className={`w-1.5 h-1.5 hex-beacon shrink-0 ${active ? 'bg-[#8b5cf6]' : 'bg-purple-400'}`} />
              )}
              <span className="truncate">{r.label}</span>
            </div>
          );
        })}
      </div>

      {/* Nahtloser Pokal-Swipe-Übergang (Viertelfinale → Halbfinale → Finale) */}
      <div className="relative flex-1 mt-2 overflow-hidden">
        <AnimatePresence initial={false}>
          {isQuarter ? (
            <Motion.div
              key="pokal-quarter"
              initial={{ opacity: 0.9, x: 0 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -42 }}
              transition={{ duration: 0.36, ease: SMOOTH_EASE }}
              className="absolute inset-0 flex items-center gap-2"
            >
              <div className="flex-1 flex flex-col gap-2">
                <AnimatedMatchBox
                  p1="Casper"
                  p2="Lukas"
                  start1={610}
                  start2={580}
                  s1={1340}
                  s2={1095}
                  winner={1}
                  revealWinner={winnerRevealed}
                  color1="#ff5c3e"
                  color2="#4ba6ff"
                />
                <AnimatedMatchBox
                  p1="Ansgar"
                  p2="Tim"
                  start1={590}
                  start2={560}
                  s1={1285}
                  s2={1040}
                  winner={1}
                  revealWinner={winnerRevealed}
                  color1="#22c55e"
                  color2="#4ba6ff"
                />
              </div>
              <svg width="18" height="72" viewBox="0 0 18 72" className="shrink-0">
                <polyline
                  points="0,16 9,16 15,23 15,49 9,56 0,56"
                  fill="none"
                  stroke={winnerRevealed ? '#8b5cf6' : '#52525b'}
                  strokeWidth="1.8"
                  className="transition-colors duration-300"
                />
                <line
                  x1="15"
                  y1="36"
                  x2="18"
                  y2="36"
                  stroke={winnerRevealed ? '#c4b5fd' : '#52525b'}
                  strokeWidth="1.8"
                  className="transition-colors duration-300"
                />
              </svg>
            </Motion.div>
          ) : isSemi ? (
            <Motion.div
              key="pokal-semi"
              initial={{ opacity: 0, x: 42 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -42 }}
              transition={{ duration: 0.38, ease: SMOOTH_EASE }}
              className="absolute inset-0 flex items-center gap-2"
            >
              <div className="flex-1 flex flex-col gap-2">
                <AnimatedMatchBox
                  p1="Casper"
                  p2="Justin"
                  start1={640}
                  start2={410}
                  s1={1518}
                  s2={708}
                  winner={1}
                  revealWinner={winnerRevealed}
                  color1="#ff5c3e"
                  color2="#4ba6ff"
                />
                <AnimatedMatchBox
                  p1="Ansgar"
                  p2="Marco"
                  start1={620}
                  start2={540}
                  s1={1412}
                  s2={980}
                  winner={1}
                  revealWinner={winnerRevealed}
                  color1="#22c55e"
                  color2="#4ba6ff"
                />
              </div>
              <svg width="18" height="72" viewBox="0 0 18 72" className="shrink-0">
                <polyline
                  points="0,16 9,16 15,23 15,49 9,56 0,56"
                  fill="none"
                  stroke={winnerRevealed ? '#8b5cf6' : '#52525b'}
                  strokeWidth="1.8"
                  className="transition-colors duration-300"
                />
                <line
                  x1="15"
                  y1="36"
                  x2="18"
                  y2="36"
                  stroke={winnerRevealed ? '#c4b5fd' : '#52525b'}
                  strokeWidth="1.8"
                  className="transition-colors duration-300"
                />
              </svg>
            </Motion.div>
          ) : (
            <Motion.div
              key="pokal-final"
              initial={{ opacity: 0, x: 42, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: SMOOTH_EASE }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2.5"
            >
              <AnimatedMatchBox p1="Casper" p2="Ansgar" color1="#ff5c3e" color2="#22c55e" isFinal />
              <Motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.35 }}
                className="oct-pill oct-bd-purple px-3 py-1 bg-[#8b5cf6]/15 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]"
              >
                Sieger sichert Aufstiegschance
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. NEWSFEED — Echte FeedPage-Artikelkarten (card-surface oct-md + echte
 *    Cover-Bilder aus /feed-images/) fliegen gestaffelt ins Regal
 * ========================================================================== */
const REAL_FEED_CARDS = [
  {
    id: 'st12',
    cat: 'Spieltag',
    catColor: '#ff5c3e',
    title: 'Dreifacher Führungswechsel',
    readTime: '3 Min.',
    image: '/feed-images/spieltag-12.jpg',
    fromX: -54,
    fromY: 16,
    delay: 0.14,
  },
  {
    id: 'pokal',
    cat: 'Pokal',
    catColor: '#f59e0b',
    title: 'Halbfinal-Drama im Pokal',
    readTime: '2 Min.',
    image: '/feed-images/pokal-halbfinale.jpg',
    fromX: 0,
    fromY: 36,
    delay: 0.5,
  },
  {
    id: 'weekly',
    cat: 'Dein Weekly',
    catColor: '#a855f7',
    title: 'Dein Wochenrückblick',
    readTime: 'Persönlich',
    image: '/feed-images/weekly-cover.svg',
    fromX: 54,
    fromY: 16,
    delay: 0.88,
    highlight: true,
  },
];

const NewsfeedPreview = () => (
  <div className="w-full h-full flex flex-col justify-between px-3 py-2.5 overflow-hidden">
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 hex-beacon bg-[#ff5c3e]" />
        Redaktion &amp; Dein Weekly
      </span>
      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#8b92a5]">
        Newsfeed
      </span>
    </div>

    {/* 3 echte Artikel-Karten im CategoryShelf-Look fliegen nacheinander ein */}
    <div className="grid grid-cols-3 gap-2 flex-1 mt-2">
      {REAL_FEED_CARDS.map((card) => (
        <Motion.div
          key={card.id}
          initial={{ x: card.fromX, y: card.fromY, opacity: 0, scale: 0.88 }}
          animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          transition={{ delay: card.delay, duration: 0.56, ease: SMOOTH_EASE }}
          className={`flex flex-col card-surface oct-md overflow-hidden will-change-transform ${
            card.highlight ? 'oct-bd-purple' : ''
          }`}
        >
          <div className="relative flex-1 w-full bg-[#0e0e10] overflow-hidden">
            <img
              src={card.image}
              alt={card.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
            <span
              className="oct-sm oct-bd-none absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[7.5px] font-black uppercase tracking-wider text-white"
              style={{ backgroundColor: `${card.catColor}d9` }}
            >
              {card.cat}
            </span>
            <div className="absolute inset-x-0 bottom-0 p-1.5 text-[9.5px] font-bold leading-tight text-gray-100 line-clamp-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              {card.title}
            </div>
          </div>
          <div className="px-1.5 py-1 flex items-center gap-1 text-[8px] text-[#8b92a5] bg-[#0e0e12]">
            <Clock size={8} />
            <span className="truncate">{card.readTime}</span>
          </div>
        </Motion.div>
      ))}
    </div>
  </div>
);

/* ============================================================================
 * 5. TRADING ADVISOR — Echter Advisor-Look (card-surface oct-md, StartProbIcon,
 *    Marktwert-Kurve in Cyan + Spieltag xP Prognose)
 * ========================================================================== */
const AdvisorPreview = () => {
  const xpValue = useCountUp(0, 138, 460, 1080);

  return (
    <div className="w-full h-full flex flex-col justify-between px-3 py-2.5 overflow-hidden">
      {/* Mini-PlayerRowCard-Header wie in AdvisorPlayerCard */}
      <div className="flex items-center justify-between gap-2 card-surface oct-md oct-bd-cyan px-2.5 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <StartProbIcon code={1} size={17} />
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[9px] font-black text-[#38bdf8]">MF</span>
            <span className="text-xs font-bold text-white truncate">Trading-Tipp</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-black tabular-nums text-green-400">
            ▲ +2,4 Mio €
          </span>
          <span className="oct-sm oct-bd-cyan px-1.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider bg-cyan-400/15 text-cyan-300">
            Soon
          </span>
        </div>
      </div>

      {/* Split: Marktwert-Chart links + Spieltag xP Kachel rechts */}
      <div className="grid grid-cols-[1.5fr_1fr] gap-2 flex-1 mt-2">
        {/* Marktwertentwicklung */}
        <div className="card-surface oct-md px-2.5 py-2 flex flex-col justify-between">
          <div className="flex items-baseline justify-between">
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#8b92a5]">
              Marktwert
            </span>
            <span className="text-[11px] font-bold tabular-nums text-gray-100">
              27,20 Mio €
            </span>
          </div>

          <svg viewBox="0 0 168 58" className="w-full h-[58px] overflow-visible mt-0.5">
            <defs>
              <linearGradient id="splash-adv-mw-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" y1="18" x2="168" y2="18" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 3" />
            <line x1="0" y1="40" x2="168" y2="40" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 3" />

            <Motion.path
              d="M 4 49 C 26 47, 38 40, 58 36 C 78 32, 92 34, 114 20 C 134 10, 148 12, 162 6 L 162 56 L 4 56 Z"
              fill="url(#splash-adv-mw-grad)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.7 }}
            />

            <Motion.path
              d="M 4 49 C 26 47, 38 40, 58 36 C 78 32, 92 34, 114 20 C 134 10, 148 12, 162 6"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.4"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.25, duration: 1.2, ease: SMOOTH_EASE }}
            />

            <Motion.circle
              cx="162"
              cy="6"
              r="4"
              fill="#22d3ee"
              stroke="#0a1218"
              strokeWidth="1.6"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.35, 1], opacity: 1 }}
              transition={{ delay: 1.35, duration: 0.35 }}
            />
          </svg>
        </div>

        {/* Spieltag xP Prognose-Kachel */}
        <div className="card-surface oct-md oct-bd-cyan px-2.5 py-2 flex flex-col items-center justify-between text-center">
          <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-cyan-300">
            Spieltag xP
          </span>
          <div className="flex items-baseline justify-center gap-0.5">
            <span className="text-2xl font-black tabular-nums text-white leading-none">
              {xpValue}
            </span>
            <span className="text-[10px] font-extrabold text-cyan-300">xP</span>
          </div>
          <div className="flex items-center gap-1 text-[9px] font-bold text-gray-200">
            <StartProbIcon code={2} size={13} />
            <span>Startelf</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. EIGENES RATING — Die ECHTE FifaManagerCard-Komponente aus der App im
 *    3D-Tilt mit Lichtglanz-Sweep + Rating-Stat-Balken
 * ========================================================================== */
const DEMO_FIFA_RATING = {
  score: 91,
  cardTier: 'gold',
  level: 'Elite',
  name: 'Dein Team',
  kad: 94,
  pkt: 89,
  kon: 92,
  pro: 88,
  eff: 91,
  dis: 90,
};

const RATING_BARS = [
  { label: 'KAD', value: 94, pct: '94%' },
  { label: 'PKT', value: 89, pct: '89%' },
  { label: 'EFF', value: 91, pct: '91%' },
];

const FifaCardPreview = () => (
  <div
    className="w-full h-full flex items-center justify-center gap-5 px-4 py-1 overflow-hidden"
    style={{
      perspective: '840px',
      background:
        'radial-gradient(circle at 36% 50%, rgba(234,179,8,0.14) 0%, rgba(234,179,8,0.02) 50%, transparent 76%)',
    }}
  >
    {/* ECHTE FifaManagerCard aus ./ui/FifaManagerCard.jsx in 3D-Bühne */}
    <Motion.div
      initial={{ rotateY: -34, rotateX: 12, scale: 0.86, opacity: 0 }}
      animate={{
        rotateY: [-34, 24, -12, 6, 0],
        rotateX: [12, -8, 5, -2, 0],
        scale: [0.86, 1.05, 1.01, 1],
        opacity: 1,
      }}
      transition={{
        duration: 1.75,
        ease: SMOOTH_EASE,
        opacity: { duration: 0.35 },
      }}
      className="relative w-[104px] h-[150px] shrink-0 will-change-transform"
      style={{ transformStyle: 'preserve-3d' }}
    >
      {/* Skalierter Wrapper der originalen 340px FifaManagerCard */}
      <div
        className="absolute top-0 left-0 origin-top-left pointer-events-none"
        style={{
          width: 340,
          transform: 'scale(0.305)',
        }}
      >
        <FifaManagerCard rating={DEMO_FIFA_RATING} />
      </div>

      {/* Synchroner 3D-Glanz-Sweep über die echte Karte */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[6px] overflow-hidden"
        style={{
          clipPath: 'polygon(14% 0%, 86% 0%, 100% 9%, 100% 86%, 82% 100%, 18% 100%, 0% 86%, 0% 9%)',
        }}
      >
        <Motion.div
          className="absolute inset-y-0 w-10 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
          initial={{ x: '-140%' }}
          animate={{ x: '360%' }}
          transition={{ delay: 0.35, duration: 1.2, ease: SMOOTH_EASE }}
        />
      </div>
    </Motion.div>

    {/* Rechte Seite: Authentische Rating-Zusammenfassung */}
    <div className="flex flex-col justify-center gap-2 min-w-[138px]">
      <div className="oct-pill oct-bd-yellow self-start px-2.5 py-0.5 bg-[#eab308]/12 text-[9.5px] font-black uppercase tracking-wider text-[#f4c542]">
        ★ Gold · Elite
      </div>

      <div className="flex flex-col gap-1.5">
        {RATING_BARS.map((bar, idx) => (
          <div key={bar.label} className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span className="text-[#8b92a5] tracking-wider">{bar.label}</span>
              <span className="text-[#f4c542] tabular-nums font-black">{bar.value}</span>
            </div>
            <div className="h-1.5 w-full bg-white/[0.08] overflow-hidden">
              <Motion.div
                className="h-full bg-gradient-to-r from-[#b8860b] via-[#f4c542] to-[#ffe694] origin-left"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.3 + idx * 0.16, duration: 0.85, ease: SMOOTH_EASE }}
                style={{ width: bar.pct }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/* ============================================================================
 * Dispatcher für das aktuell aktive Feature im Hexagon-Orbit
 * ========================================================================== */
const SplashFeaturePreview = ({ featureKey }) => {
  switch (featureKey) {
    case 'liga':
      return <LigaPreview />;
    case 'live':
      return <LivePointsPreview />;
    case 'pokal':
      return <PokalPreview />;
    case 'news':
      return <NewsfeedPreview />;
    case 'advisor':
      return <AdvisorPreview />;
    case 'rating':
      return <FifaCardPreview />;
    default:
      return null;
  }
};

export default SplashFeaturePreview;
