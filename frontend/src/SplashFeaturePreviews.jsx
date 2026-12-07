import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { HighlightEventIcon, Sparkles, TrendingUp, Trophy } from './ui/icons';
import ligaLogo from './assets/logo.png';

const SMOOTH_EASE = [0.22, 1, 0.36, 1];

// Kleiner rAF-Zaehler fuer fluessige Zahlen-Animationen in den Mini-Previews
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
 * 1. LIGASYSTEM — Manager überholt Konkurrenten nach Punkten & springt auf #1
 * ========================================================================== */
const LigaPreview = () => {
  const [overtaken, setOvertaken] = useState(false);
  const myPoints = useCountUp(14790, 14945, 220, 560);

  useEffect(() => {
    const t = window.setTimeout(() => setOvertaken(true), 440);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="w-full h-full flex flex-col justify-between px-3.5 py-2.5">
      {/* 3-Ligen-Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider bg-[#4ba6ff]/20 text-[#4ba6ff] border border-[#4ba6ff]/40">
            1. Liga
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider text-[#ff5c3e]/75 bg-white/[0.03] border border-white/[0.06]">
            2. Liga
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider text-[#22c55e]/75 bg-white/[0.03] border border-white/[0.06]">
            3. Liga
          </span>
        </div>
        <span className="text-[9px] font-bold uppercase tracking-widest text-[#8b92a5]">
          Live-Tabelle
        </span>
      </div>

      {/* Animierte 2-Zeilen-Tabelle mit echtem Positions-Tausch */}
      <div className="relative h-[94px] w-full mt-1">
        {/* Konkurrent: startet #1 (y=0), rutscht beim Überholen auf #2 (y=48) */}
        <Motion.div
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: overtaken ? 48 : 0, opacity: overtaken ? 0.62 : 1 }}
          transition={{ duration: 0.56, ease: SMOOTH_EASE }}
          className="absolute left-0 right-0 top-0 h-[42px] rounded-xl px-2.5 flex items-center justify-between bg-[#15151a] border border-white/[0.08] will-change-transform"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 text-center text-[11px] font-black tabular-nums text-[#8b92a5]">
              {overtaken ? '#2' : '#1'}
            </span>
            <div
              className="w-6 h-6 flex items-center justify-center text-[10px] font-black text-white bg-[#4ba6ff]/25 border border-[#4ba6ff]/60 shrink-0"
              style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
            >
              M
            </div>
            <span className="text-xs font-bold text-gray-200 truncate">Max</span>
          </div>
          <span className="text-xs font-extrabold tabular-nums text-gray-300">
            14.820 <span className="text-[9px] font-semibold text-[#8b92a5]">Pkt</span>
          </span>
        </Motion.div>

        {/* Du: startet #2 (y=48), holt +155 Pkt und zieht dynamisch vorbei auf #1 (y=0) */}
        <Motion.div
          initial={{ y: 48, scale: 1 }}
          animate={{
            y: overtaken ? 0 : 48,
            scale: overtaken ? [1, 1.03, 1] : 1,
          }}
          transition={{ duration: 0.58, ease: SMOOTH_EASE }}
          className="absolute left-0 right-0 top-0 h-[42px] rounded-xl px-2.5 flex items-center justify-between bg-gradient-to-r from-[#ff5c3e]/18 via-[#1a1518] to-[#16161c] border will-change-transform z-10"
          style={{
            borderColor: overtaken ? 'rgba(255, 92, 62, 0.72)' : 'rgba(255, 255, 255, 0.14)',
            transition: 'border-color 300ms ease',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-5 text-center text-[11px] font-black tabular-nums transition-colors duration-300 ${
                overtaken ? 'text-amber-400' : 'text-gray-300'
              }`}
            >
              {overtaken ? '#1' : '#2'}
            </span>
            <div
              className="w-6 h-6 flex items-center justify-center text-[10px] font-black text-white bg-[#ff5c3e]/35 border border-[#ff5c3e] shrink-0"
              style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
            >
              DU
            </div>
            <span className="text-xs font-extrabold text-white truncate">Dein Team</span>
            <Motion.span
              initial={{ opacity: 0, scale: 0.6, y: 4 }}
              animate={overtaken ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.6, y: 4 }}
              transition={{ duration: 0.3, ease: SMOOTH_EASE }}
              className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-400 leading-none"
            >
              ▲ +1
            </Motion.span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Motion.span
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: [0, 1, 1], y: [5, 0, 0] }}
              transition={{ delay: 0.24, duration: 0.45 }}
              className="text-[9px] font-black text-emerald-400 tabular-nums"
            >
              +155
            </Motion.span>
            <span className="text-xs font-black tabular-nums text-white">
              {formatPointsDe(myPoints)}
            </span>
          </div>
        </Motion.div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LIVE PUNKTE — Tor-Münze fliegt auf Spieler-Hexagon & Punkte springen +120
 * ========================================================================== */
const LivePointsPreview = () => {
  const [stage, setStage] = useState('coin'); // 'coin' | 'fly' | 'impact'
  const points = useCountUp(94, 214, 720, 440);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('fly'), 460);
    const t2 = window.setTimeout(() => setStage('impact'), 720);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const isImpact = stage === 'impact';
  const pointTextColor = points >= 200 ? 'text-emerald-400' : points >= 100 ? 'text-green-400' : 'text-orange-400';

  return (
    <div
      className="relative w-full h-full flex items-center justify-between px-4 py-2.5 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 28% 55%, rgba(34,197,94,0.14) 0%, rgba(16,24,18,0.45) 48%, rgba(10,10,14,0) 80%)',
        perspective: '700px',
      }}
    >
      {/* Subtile Spielfeldlinien im Hintergrund */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 140"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
      >
        <line x1="160" y1="0" x2="160" y2="140" stroke="#22c55e" strokeWidth="1" />
        <circle cx="160" cy="70" r="34" fill="none" stroke="#22c55e" strokeWidth="1" />
      </svg>

      {/* Links: Spieler-Hexagon (wie LivePlayerCircle + AnimatedPoints) */}
      <div className="relative z-10 flex flex-col items-center w-[96px]">
        <div className="relative flex items-center justify-center">
          {/* Grüner Impact-Ring beim Einschlag der Tor-Münze */}
          <Motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2.5"
            style={{
              clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
              background: 'radial-gradient(circle, rgba(34,197,94,0.55) 0%, rgba(34,197,94,0) 72%)',
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={isImpact ? { opacity: [0, 1, 0.35], scale: [0.85, 1.25, 1.08] } : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.55, ease: SMOOTH_EASE }}
          />

          {/* Hexagon-Spielerkachel */}
          <Motion.div
            animate={isImpact ? { scale: [1, 1.1, 1] } : { scale: 1 }}
            transition={{ duration: 0.38, ease: SMOOTH_EASE }}
            className="relative w-14 h-14 flex items-center justify-center will-change-transform"
            style={{
              clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
              backgroundColor: isImpact ? '#22c55e' : 'rgba(255,255,255,0.22)',
              padding: '2px',
              transition: 'background-color 260ms ease',
            }}
          >
            <div
              className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#232631] to-[#111218]"
              style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
            >
              <span className="text-[9px] font-black tracking-wider text-red-400 leading-none">ST</span>
              <span className="text-base font-black text-white leading-none mt-0.5">#10</span>
            </div>
          </Motion.div>
        </div>

        <span className="mt-1 text-[10px] font-semibold text-gray-300 leading-none">
          Torjäger
        </span>

        {/* Live-Punkte + +120 Delta */}
        <div className="relative mt-0.5 flex items-baseline gap-1">
          <Motion.span
            animate={isImpact ? { scale: [1, 1.24, 1] } : { scale: 1 }}
            transition={{ duration: 0.36, ease: SMOOTH_EASE }}
            className={`text-xl font-black tabular-nums leading-none transition-colors duration-300 ${pointTextColor}`}
          >
            {points}
          </Motion.span>
          <Motion.span
            initial={{ opacity: 0, y: 6, scale: 0.7 }}
            animate={isImpact ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 6, scale: 0.7 }}
            transition={{ duration: 0.28, ease: SMOOTH_EASE }}
            className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 leading-none tabular-nums"
          >
            +120
          </Motion.span>
        </div>
      </div>

      {/* Fliegende 3D Tor-Münze — direkt im Preview-Container verankert, landet punktgenau auf dem Spieler-Hexagon */}
      <Motion.div
        initial={{ x: 0, y: 0, scale: 0.3, opacity: 0, rotateY: -180 }}
        animate={
          stage === 'coin'
            ? { x: 0, y: 0, scale: 1, opacity: 1, rotateY: 0 }
            : { x: -150, y: [0, -16, 0], scale: 0.34, opacity: [1, 1, 0], rotateY: 180 }
        }
        transition={
          stage === 'coin'
            ? { duration: 0.38, ease: SMOOTH_EASE }
            : {
                duration: 0.3,
                ease: [0.35, 0, 0.2, 1],
                opacity: { duration: 0.3, times: [0, 0.78, 1] },
              }
        }
        className="absolute left-[186px] top-[28px] z-20 will-change-transform pointer-events-none"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="w-14 h-14 flex items-center justify-center p-[2px]"
          style={{
            clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
            background: '#22c55e',
          }}
        >
          <div
            className="w-full h-full flex items-center justify-center text-[#22c55e]"
            style={{
              clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
              background: 'radial-gradient(circle at 35% 28%, #1f472f 0%, #11261a 60%, #09130d 100%)',
            }}
          >
            <HighlightEventIcon type="goal" size={26} />
          </div>
        </div>
      </Motion.div>

      {/* Mitte/Rechts: Live-Ticker + Match-Event */}
      <div className="relative z-10 flex-1 flex flex-col items-end justify-center pl-2">
        {/* Live-Ticker-Pill */}
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/35 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-red-300">
            Live · 67&apos;
          </span>
        </div>

        {/* Event-Karte nach dem Tor */}
        <Motion.div
          initial={{ opacity: 0, x: 14 }}
          animate={isImpact ? { opacity: 1, x: 0 } : { opacity: 0.25, x: 6 }}
          transition={{ duration: 0.34, ease: SMOOTH_EASE }}
          className="w-full max-w-[168px] rounded-xl px-2.5 py-2 bg-[#111914]/90 border border-emerald-500/35"
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-emerald-400">
                <HighlightEventIcon type="goal" size={14} />
              </span>
              <span className="text-[11px] font-black uppercase tracking-wide text-emerald-300">
                Tor!
              </span>
            </div>
            <span className="text-[11px] font-black tabular-nums text-emerald-400">+120 Pkt</span>
          </div>
          <div className="mt-1 text-[10px] text-[#9aa1b3] flex items-center justify-between">
            <span>Kickbase Live-Feed</span>
            <span className="font-bold text-white tabular-nums">67&apos;</span>
          </div>
        </Motion.div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. POKALMODUS — Umschalten von Halbfinale → Finale wie im Pokal-Tab
 * ========================================================================== */
const PokalPreview = () => {
  const [round, setRound] = useState('semi'); // 'semi' | 'final'

  useEffect(() => {
    const t = window.setTimeout(() => setRound('final'), 540);
    return () => window.clearTimeout(t);
  }, []);

  const isFinal = round === 'final';

  return (
    <div className="w-full h-full flex flex-col justify-between px-3.5 py-2.5 overflow-hidden">
      {/* Echter Pokal-Runden-Switcher */}
      <div className="relative grid grid-cols-2 p-0.5 rounded-xl bg-[#14141a] border border-white/10 h-7">
        <Motion.div
          className="absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-[10px] bg-gradient-to-r from-[#8b5cf6] to-[#a855f7] will-change-transform"
          animate={{ x: isFinal ? '100%' : '0%' }}
          transition={{ duration: 0.42, ease: SMOOTH_EASE }}
        />
        <div
          className={`relative z-10 flex items-center justify-center text-[10px] font-extrabold uppercase tracking-wider transition-colors duration-250 ${
            !isFinal ? 'text-white' : 'text-[#8b92a5]'
          }`}
        >
          Halbfinale
        </div>
        <div
          className={`relative z-10 flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider transition-colors duration-250 ${
            isFinal ? 'text-white' : 'text-[#8b92a5]'
          }`}
        >
          <Trophy size={10} />
          Finale
        </div>
      </div>

      {/* Bracket-Bühne */}
      <div className="relative flex-1 flex items-center justify-center mt-1.5 overflow-hidden">
        <AnimatePresence mode="wait">
          {!isFinal ? (
            <Motion.div
              key="pokal-semi"
              initial={{ opacity: 0.9, x: 0 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -34 }}
              transition={{ duration: 0.24, ease: SMOOTH_EASE }}
              className="w-full flex items-center gap-2"
            >
              <div className="flex-1 flex flex-col gap-1.5">
                <div className="rounded-lg px-2.5 py-1.5 bg-[#15151c] border border-white/10 flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-white">Casper</span>
                  <span className="font-black tabular-nums">
                    <span className="text-emerald-400">1518</span>
                    <span className="text-gray-600 mx-1">:</span>
                    <span className="text-gray-500">708</span>
                  </span>
                  <span className="font-semibold text-gray-400">Justin</span>
                </div>
                <div className="rounded-lg px-2.5 py-1.5 bg-[#15151c] border border-white/10 flex items-center justify-between text-[10px]">
                  <span className="font-extrabold text-white">Ansgar</span>
                  <span className="font-black tabular-nums">
                    <span className="text-emerald-400">1412</span>
                    <span className="text-gray-600 mx-1">:</span>
                    <span className="text-gray-500">980</span>
                  </span>
                  <span className="font-semibold text-gray-400">Marco</span>
                </div>
              </div>
              {/* Bracket-Verbinder */}
              <svg width="20" height="58" viewBox="0 0 20 58" className="shrink-0 opacity-60">
                <polyline points="0,12 10,12 10,46 0,46" fill="none" stroke="#a855f7" strokeWidth="1.6" />
                <line x1="10" y1="29" x2="20" y2="29" stroke="#a855f7" strokeWidth="1.6" />
              </svg>
            </Motion.div>
          ) : (
            <Motion.div
              key="pokal-final"
              initial={{ opacity: 0, x: 34, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.36, ease: SMOOTH_EASE }}
              className="w-full flex flex-col items-center gap-2"
            >
              <div
                className="w-full rounded-xl px-3 py-2.5 bg-gradient-to-r from-[#231438] via-[#1a1228] to-[#231438] border border-[#a855f7]/80 flex items-center justify-between"
                style={{ boxShadow: '0 0 18px rgba(168,85,247,0.22)' }}
              >
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-6 h-6 flex items-center justify-center text-[9px] font-black text-white bg-[#ff5c3e]/30 border border-[#ff5c3e]"
                    style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
                  >
                    C
                  </div>
                  <span className="text-xs font-black text-white">Casper</span>
                </div>

                <div className="flex flex-col items-center">
                  <Trophy size={14} className="text-amber-400" />
                  <span className="text-[8px] font-black uppercase tracking-widest text-purple-300 mt-0.5">
                    FINALE
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-white">Ansgar</span>
                  <div
                    className="w-6 h-6 flex items-center justify-center text-[9px] font-black text-white bg-[#22c55e]/30 border border-[#22c55e]"
                    style={{ clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)' }}
                  >
                    A
                  </div>
                </div>
              </div>

              <Motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.14, duration: 0.3 }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/35 text-[9px] font-extrabold uppercase tracking-wider text-purple-200"
              >
                <span className="text-amber-400">★</span>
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
 * 4. NEWSFEED — Artikel & persönliches Weekly fliegen gestaffelt herein
 * ========================================================================== */
const NEWS_CARDS = [
  {
    id: 'st',
    tag: 'SPIELTAG',
    tagClass: 'bg-[#ff5c3e]/20 text-[#ff866f] border-[#ff5c3e]/35',
    title: 'Dreifacher Führungswechsel am 12. Spieltag',
    fromX: -48,
    delay: 0.06,
  },
  {
    id: 'pokal',
    tag: 'POKAL',
    tagClass: 'bg-purple-500/20 text-purple-300 border-purple-400/35',
    title: 'Halbfinal-Drama: Das große Finale steht!',
    fromX: 48,
    delay: 0.2,
  },
  {
    id: 'weekly',
    tag: 'DEIN WEEKLY',
    tagClass: 'bg-amber-500/20 text-amber-300 border-amber-400/45',
    title: 'Dein persönlicher Spieltags-Rückblick',
    fromX: -36,
    delay: 0.36,
    highlight: true,
  },
];

const NewsfeedPreview = () => (
  <div className="w-full h-full flex flex-col justify-between px-3.5 py-2.5 overflow-hidden">
    {/* Mini Live-Ticker */}
    <div className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-wider text-orange-300/90">
      <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
      <span>Redaktion &amp; Markt-Ticker</span>
    </div>

    {/* 3 hereinfliegende Artikel-Karten */}
    <div className="flex flex-col gap-1.5 mt-1">
      {NEWS_CARDS.map((card) => (
        <Motion.div
          key={card.id}
          initial={{ x: card.fromX, opacity: 0, scale: 0.94 }}
          animate={{ x: 0, opacity: 1, scale: 1 }}
          transition={{ delay: card.delay, duration: 0.42, ease: SMOOTH_EASE }}
          className={`relative overflow-hidden rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 border will-change-transform ${
            card.highlight
              ? 'bg-gradient-to-r from-orange-500/20 via-[#1b1512] to-[#15151a] border-orange-400/55'
              : 'bg-[#15151b] border-white/[0.08]'
          }`}
        >
          {/* Licht-Glanz über "Dein Weekly" */}
          {card.highlight && (
            <Motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-16 -skew-x-12 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent"
              initial={{ x: '-140%' }}
              animate={{ x: '420%' }}
              transition={{ delay: 0.62, duration: 0.72, ease: SMOOTH_EASE }}
            />
          )}
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`shrink-0 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border ${card.tagClass}`}
            >
              {card.tag}
            </span>
            <span className="text-[10.5px] font-bold text-gray-100 truncate">
              {card.title}
            </span>
          </div>
          {card.highlight && <Sparkles size={12} className="text-amber-400 shrink-0" />}
        </Motion.div>
      ))}
    </div>
  </div>
);

/* ============================================================================
 * 5. TRADING ADVISOR — Animierte Marktwert-Kurve + Spieltag xP Prognose
 * ========================================================================== */
const AdvisorPreview = () => {
  const xpValue = useCountUp(0, 138, 220, 680);

  return (
    <div className="w-full h-full flex flex-col justify-between px-3.5 py-2.5 overflow-hidden">
      {/* Kopfzeile mit Coming Soon Badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <TrendingUp size={12} className="text-cyan-400" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-200">
            Marktwert-Trend
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-wider bg-cyan-400/15 text-cyan-300 border border-cyan-400/35">
          Coming Soon
        </span>
      </div>

      {/* Split: Marktwert-Chart links + Spieltag xP rechts */}
      <div className="grid grid-cols-[1.45fr_1fr] gap-2.5 items-stretch flex-1 mt-1.5">
        {/* Marktwert-Kurve */}
        <div className="rounded-xl bg-[#10161c] border border-cyan-400/20 px-2.5 py-2 flex flex-col justify-between">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] font-black tabular-nums text-white">27,2 Mio €</span>
            <Motion.span
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.35 }}
              className="text-[9.5px] font-black tabular-nums text-emerald-400"
            >
              ▲ +2,4 Mio
            </Motion.span>
          </div>

          <svg viewBox="0 0 156 54" className="w-full h-[54px] overflow-visible mt-0.5">
            <defs>
              <linearGradient id="splash-mw-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Feine Referenzlinien */}
            <line x1="0" y1="16" x2="156" y2="16" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
            <line x1="0" y1="36" x2="156" y2="36" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />

            {/* Flaeche unter der Kurve */}
            <Motion.path
              d="M 4 46 C 24 44, 34 38, 52 34 C 72 30, 84 32, 104 20 C 122 10, 138 11, 150 6 L 150 52 L 4 52 Z"
              fill="url(#splash-mw-area)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.32, duration: 0.5 }}
            />

            {/* Animierte Marktwert-Linie */}
            <Motion.path
              d="M 4 46 C 24 44, 34 38, 52 34 C 72 30, 84 32, 104 20 C 122 10, 138 11, 150 6"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.4"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.1, duration: 0.72, ease: SMOOTH_EASE }}
            />

            {/* Peak-Punkt */}
            <Motion.circle
              cx="150"
              cy="6"
              r="3.8"
              fill="#22d3ee"
              stroke="#08141c"
              strokeWidth="1.6"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.35, 1], opacity: 1 }}
              transition={{ delay: 0.74, duration: 0.3 }}
            />
          </svg>
        </div>

        {/* Spieltag xP Karte */}
        <div className="rounded-xl bg-gradient-to-b from-cyan-500/14 to-[#10141a] border border-cyan-400/35 px-2.5 py-2 flex flex-col items-center justify-between text-center">
          <span className="text-[8.5px] font-extrabold uppercase tracking-widest text-cyan-300/90">
            Spieltag xP
          </span>
          <div className="flex items-baseline justify-center gap-0.5 my-0.5">
            <span className="text-2xl font-black tabular-nums text-white leading-none">
              {xpValue}
            </span>
            <span className="text-[10px] font-extrabold text-cyan-300">xP</span>
          </div>
          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[8.5px] font-bold text-emerald-300">Startelf 95%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. EIGENES RATING — Metallic Prism FIFA-Karte mit 3D-Tilt & Glanz-Sweep
 * ========================================================================== */
const PRISM_CARD_PATH = 'M 54,24 L 286,24 L 316,54 L 316,416 L 266,466 L 74,466 L 24,416 L 24,54 Z';
const PRISM_INNER_PATH = 'M 60,33 L 280,33 L 307,60 L 307,410 L 260,457 L 80,457 L 33,410 L 33,60 Z';

const RATING_BARS = [
  { label: 'KAD', value: 94, pct: '94%' },
  { label: 'PKT', value: 89, pct: '89%' },
  { label: 'EFF', value: 91, pct: '91%' },
];

const FifaCardPreview = () => {
  const uid = useId().replace(/[:]/g, '');

  return (
    <div
      className="w-full h-full flex items-center justify-center gap-5 px-4 py-1.5 overflow-hidden"
      style={{
        perspective: '780px',
        background:
          'radial-gradient(circle at 38% 50%, rgba(234,179,8,0.16) 0%, rgba(234,179,8,0.03) 48%, transparent 75%)',
      }}
    >
      {/* 3D-animierte Gold Metallic Prism Karte */}
      <Motion.div
        initial={{ rotateY: -36, rotateX: 12, scale: 0.84, opacity: 0 }}
        animate={{
          rotateY: [-36, 22, -11, 5, 0],
          rotateX: [12, -8, 5, -2, 0],
          scale: [0.84, 1.05, 1.01, 1],
          opacity: 1,
        }}
        transition={{
          duration: 1.15,
          ease: SMOOTH_EASE,
          opacity: { duration: 0.25 },
        }}
        className="relative w-[92px] h-[132px] sm:w-[100px] sm:h-[144px] shrink-0 will-change-transform"
        style={{
          transformStyle: 'preserve-3d',
          filter: 'drop-shadow(0 8px 18px rgba(244, 197, 66, 0.34))',
        }}
      >
        <svg viewBox="0 0 340 490" className="w-full h-full block">
          <defs>
            <linearGradient id={`mini-gold-${uid}`} x1="0%" y1="0%" x2="70%" y2="100%">
              <stop offset="0%" stopColor="#ffe694" />
              <stop offset="24%" stopColor="#f4c542" />
              <stop offset="52%" stopColor="#b8860b" />
              <stop offset="78%" stopColor="#f4c542" />
              <stop offset="100%" stopColor="#ffe694" />
            </linearGradient>
            <linearGradient id={`mini-band-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#e9c94e" />
              <stop offset="100%" stopColor="#d6b638" />
            </linearGradient>
            <clipPath id={`mini-clip-${uid}`}>
              <path d={PRISM_CARD_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#mini-clip-${uid})`}>
            <path d={PRISM_CARD_PATH} fill={`url(#mini-gold-${uid})`} />
            <polygon points="24,24 192,24 118,248 24,180" fill="#ffffff" opacity="0.16" />
            <polygon points="192,24 316,24 316,220 118,248" fill="#000000" opacity="0.09" />

            {/* OVR Score + Liga-Logo */}
            <text
              x="90"
              y="100"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="64"
              fontWeight="900"
              letterSpacing="-2"
              fill="#382313"
            >
              91
            </text>
            <line x1="60" y1="138" x2="120" y2="138" stroke="#382313" strokeOpacity="0.3" strokeWidth="2" />
            <image href={ligaLogo} x="58" y="150" width="64" height="64" preserveAspectRatio="xMidYMid meet" />

            {/* Manager Silhouette / Emblem rechts oben */}
            <path d="M 152,62 L 284,62 L 292,70 L 292,248 L 144,248 L 144,70 Z" fill="#000000" opacity="0.11" />
            <circle cx="218" cy="130" r="30" fill="#4a2915" opacity="0.45" />
            <path d="M 170 236 C 174 190, 262 190, 266 236 Z" fill="#4a2915" opacity="0.45" />

            {/* Namensband */}
            <rect x="24" y="248" width="292" height="50" fill={`url(#mini-band-${uid})`} />
            <line x1="24" y1="248.5" x2="316" y2="248.5" stroke="#8f711e" strokeWidth="1.5" />
            <line x1="24" y1="298" x2="316" y2="298" stroke="#8f711e" strokeWidth="1.5" />
            <text
              x="170"
              y="274"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="28"
              fontWeight="900"
              letterSpacing="1.6"
              fill="#382313"
            >
              ELITE
            </text>

            {/* 6 Stats */}
            <text x="98" y="338" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">94 KAD</text>
            <text x="242" y="338" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">88 PRO</text>
            <text x="98" y="376" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">89 PKT</text>
            <text x="242" y="376" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">91 EFF</text>
            <text x="98" y="414" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">92 KON</text>
            <text x="242" y="414" textAnchor="middle" fontSize="22" fontWeight="800" fill="#382313">90 DIS</text>
            <line x1="170" y1="316" x2="170" y2="424" stroke="#8f711e" strokeWidth="1.5" opacity="0.65" />

            {/* Animierter Hologramm-Lichtstreifen über die Karte */}
            <g transform="skewX(-20)">
              <Motion.rect
                x="0"
                y="0"
                width="110"
                height="520"
                fill="#ffffff"
                opacity="0.34"
                initial={{ x: -160 }}
                animate={{ x: 460 }}
                transition={{ delay: 0.22, duration: 0.82, ease: SMOOTH_EASE }}
              />
            </g>
          </g>

          <path d={PRISM_CARD_PATH} fill="none" stroke="#7a5a06" strokeWidth="5" />
          <path d={PRISM_INNER_PATH} fill="none" stroke="#fff6cf" strokeWidth="1.6" opacity="0.55" />
        </svg>
      </Motion.div>

      {/* Rechte Seite: Kompakte Rating-Breakdown-Balken */}
      <div className="flex flex-col justify-center gap-2 min-w-[126px]">
        <div className="inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40">
          <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">
            ★ Gold Prism
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {RATING_BARS.map((bar, idx) => (
            <div key={bar.label} className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-[9.5px] font-bold">
                <span className="text-[#9aa1b3] tracking-wider">{bar.label}</span>
                <span className="text-amber-300 tabular-nums font-black">{bar.value}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <Motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#b8860b] via-[#f4c542] to-[#ffe694] origin-left"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.16 + idx * 0.1, duration: 0.55, ease: SMOOTH_EASE }}
                  style={{ width: bar.pct }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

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
