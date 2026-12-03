import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Sparkles,
  Trophy,
  Flame,
  TrendingUp,
  TrendingDown,
  Zap,
  ArrowLeftRight,
  Award,
  Clock,
  Share,
  RotateCcw,
  Check,
  Shield,
  Target,
  Star,
} from '../ui/icons';
import ManagerAvatar from '../ui/ManagerAvatar';
import FifaManagerCard from '../ui/FifaManagerCard';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import pokalLogo from '../assets/pokal_logo.png';
import { formatMoneyShort, formatPoints } from './wrappedData';
import { shareOrDownloadWrappedPoster } from './wrappedCanvasExport';

// ============================================================================
// Hilfskomponenten fuer choreografierte Spotify-Wrapped-Animationen
// im Kickbase-Ligasystem Oktagon/Hexagon-Design
// ============================================================================

const CountUp = ({ to, duration = 900, prefix = '', suffix = '', formatter = formatPoints }) => {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const target = Number(to) || 0;
    let rafId = null;
    const start = performance.now();

    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      // Cubic ease-out
      const eased = 1 - (1 - p) ** 3;
      setVal(Math.round(target * eased));
      if (p < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [to, duration]);

  return (
    <span className="tabular-nums">
      {prefix}
      {formatter(val)}
      {suffix}
    </span>
  );
};

const Eyebrow = ({ children, color }) => (
  <Motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35 }}
    className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] mb-2"
    style={{ color: color || '#8b92a5' }}
  >
    {children}
  </Motion.div>
);

const SlideHeadline = ({ children, delay = 0.08 }) => (
  <Motion.h2
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
    className="text-[28px] sm:text-[32px] font-black text-white leading-[1.06] tracking-tight"
  >
    {children}
  </Motion.h2>
);

const PlayerMiniPortrait = ({ imagePath, name, size = 44, ringColor }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className="oct-sm overflow-hidden bg-[#1a1c24] flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        '--oct-bd': ringColor || 'rgba(255,255,255,0.18)',
      }}
    >
      {imagePath && !failed ? (
        <img
          src={`https://kickbase.b-cdn.net/${imagePath}`}
          alt={name}
          className="w-full h-full object-cover object-top"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-xs font-black text-[#8b92a5] uppercase">{(name || '?').slice(0, 2)}</span>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 1: INTRO – Dramatischer Hinrunden-Auftakt
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col items-center justify-center text-center px-2">
    {/* Animierte konzentrische Hexagon-Ringe */}
    <div className="relative flex items-center justify-center mb-7">
      <Motion.div
        initial={{ scale: 0.65, opacity: 0 }}
        animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.22, 0.42, 0.22] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-44 h-44 hex-beacon"
        style={{ background: `radial-gradient(circle, ${wrapped.leagueColor}40 0%, transparent 72%)` }}
      />
      <Motion.div
        initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.12 }}
        className="relative z-10"
      >
        <ManagerAvatar
          name={wrapped.name}
          size={112}
          ringColor={wrapped.leagueColor}
          ringWidth={2.5}
        />
      </Motion.div>
    </div>

    <Motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.24, duration: 0.4 }}
      className="oct-pill px-3.5 py-1.5 bg-white/[0.06] inline-flex items-center gap-2 mb-4"
      style={{ '--oct-bd': `${wrapped.leagueColor}66` }}
    >
      <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">
        {wrapped.leagueName} · ST 1–{wrapped.latestMatchday}
      </span>
    </Motion.div>

    <Motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.34, duration: 0.45 }}
      className="text-[11px] font-black uppercase tracking-[0.26em] text-[#8b92a5] mb-1.5"
    >
      KICKBASE LIGASYSTEM 26/27
    </Motion.div>

    <Motion.h1
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.42, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.95] tracking-tight text-white mb-3"
    >
      HINRUNDE
      <span
        className="block bg-clip-text text-transparent"
        style={{
          backgroundImage: `linear-gradient(120deg, ${wrapped.leagueColor}, #ffffff 55%, #ff5c3e)`,
        }}
      >
        WRAPPED
      </span>
    </Motion.h1>

    <Motion.p
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.56, duration: 0.4 }}
      className="text-sm text-[#c2c8d6] max-w-[290px] leading-relaxed"
    >
      Hey <span className="text-white font-black">{wrapped.name}</span> — {wrapped.matchdaysCount} Spieltage,
      {' '}<span className="text-white font-bold">{wrapped.transfers.totalCount} Deals</span> und unzählige Nervenkrisen.
      Bereit für deine Bilanz?
    </Motion.p>

    <Motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.85, duration: 0.5 }}
      className="mt-8 text-[10px] font-black uppercase tracking-[0.22em] text-[#626978]"
    >
      Rechts tippen oder wischen →
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 2: PUNKTE & TABELLEN-REISE
// ============================================================================
const PointsJourneySlide = ({ wrapped }) => {
  const ranks = wrapped.matchdays.filter((m) => m.rank != null);
  const maxRank = Math.max(wrapped.leagueSize || 9, ...ranks.map((r) => r.rank));

  // Build SVG rank trajectory points (rank 1 = top, maxRank = bottom)
  const svgW = 300;
  const svgH = 74;
  const padX = 12;
  const padY = 12;
  const coords = ranks.map((r, idx) => {
    const x = ranks.length > 1 ? padX + (idx / (ranks.length - 1)) * (svgW - padX * 2) : svgW / 2;
    const norm = maxRank > 1 ? (r.rank - 1) / (maxRank - 1) : 0;
    const y = padY + norm * (svgH - padY * 2);
    return { x, y, day: r.day, rank: r.rank };
  });
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color={wrapped.leagueColor}>
          <Zap size={12} /> DEINE AUSBEUTE
        </Eyebrow>
        <SlideHeadline>
          So viele Punkte hast du abgeräumt.
        </SlideHeadline>
      </div>

      {/* Hero Counter */}
      <Motion.div
        initial={{ scale: 0.86, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.18, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="my-3 text-center py-5 px-4 card-surface oct-box"
        style={{ '--oct-bd': `${wrapped.leagueColor}66` }}
      >
        <div
          className="text-[54px] sm:text-[62px] font-black leading-none tracking-tight"
          style={{ color: wrapped.leagueColor }}
        >
          <CountUp to={wrapped.points} duration={1050} />
        </div>
        <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#a1a8b8] mt-2">
          PUNKTE IN {wrapped.matchdaysCount} SPIELTAGEN · Ø {formatPoints(wrapped.avgPoints)} / ST
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-center gap-2 flex-wrap">
          <span
            className="oct-pill px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-white"
            style={{ background: `${wrapped.leagueColor}33`, '--oct-bd': `${wrapped.leagueColor}77` }}
          >
            Platz {wrapped.rank} in {wrapped.leagueName}
          </span>
          <span className="oct-pill px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-gray-200 bg-white/[0.06]">
            #{wrapped.overallRank} / {wrapped.overallTotal} gesamt (Top {wrapped.topPercent}%)
          </span>
        </div>
      </Motion.div>

      {/* Rank Sparkline */}
      {coords.length >= 2 && (
        <Motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.36, duration: 0.45 }}
          className="card-surface oct-md p-3.5 mb-3"
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-1.5">
            <span>Tabellen-Verlauf</span>
            <span className="text-white">
              Start #{wrapped.startRank} → Peak #{wrapped.peakRank} → Aktuell #{wrapped.rank}
            </span>
          </div>
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[70px] overflow-visible">
            <Motion.path
              d={pathD}
              fill="none"
              stroke={wrapped.leagueColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.45, duration: 0.9, ease: 'easeOut' }}
            />
            {coords.map((c, idx) => (
              <g key={c.day}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={idx === coords.length - 1 ? 4.5 : 2.8}
                  fill={idx === coords.length - 1 ? '#ffffff' : wrapped.leagueColor}
                />
              </g>
            ))}
          </svg>
        </Motion.div>
      )}

      {/* 3 Mini Stat Tiles */}
      <Motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.48, duration: 0.4 }}
        className="grid grid-cols-3 gap-2"
      >
        <div className="card-surface oct-sm p-3 text-center">
          <div className="text-2xl font-black text-amber-400 tabular-nums">{wrapped.matchdayWins}</div>
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">
            Spieltags-Siege
          </div>
        </div>
        <div className="card-surface oct-sm p-3 text-center">
          <div className="text-2xl font-black text-emerald-400 tabular-nums">{wrapped.matchdays1000Plus}</div>
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">
            1.000+ Pkt ST
          </div>
        </div>
        <div className="card-surface oct-sm p-3 text-center">
          <div className="text-2xl font-black text-white tabular-nums">#{wrapped.peakRank}</div>
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">
            Höchst-Platz
          </div>
        </div>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 3: HÖHEN & TIEFEN (Interaktives Balkendiagramm!)
// ============================================================================
const RollercoasterSlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const maxPts = Math.max(1200, ...wrapped.matchdays.map((m) => m.points));
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color="#f59e0b">
          <Flame size={12} /> ACHTERBAHNFAHRT
        </Eyebrow>
        <SlideHeadline>
          Zwischen Sahne-Spieltag &amp; Krisensitzung.
        </SlideHeadline>
      </div>

      {/* Best & Worst Highlight Pair */}
      <div className="grid grid-cols-2 gap-2.5 my-2">
        <Motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.16, duration: 0.4 }}
          className="card-surface oct-md p-3.5"
          style={{ '--oct-bd': 'rgba(245, 158, 11, 0.5)' }}
        >
          <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-amber-400">
            <TrendingUp size={11} /> BESTER ST
          </div>
          <div className="text-3xl font-black text-white tabular-nums mt-1">
            {wrapped.bestMatchday ? formatPoints(wrapped.bestMatchday.points) : '—'}
          </div>
          <div className="text-[11px] font-bold text-amber-300/90 mt-0.5">
            Spieltag {wrapped.bestMatchday?.day ?? '—'}
          </div>
          {wrapped.bestMatchday?.bestPlayer && (
            <div className="mt-2 pt-2 border-t border-white/[0.07] text-[10px] text-[#b4bac9] truncate">
              MVP: <span className="text-white font-bold">{wrapped.bestMatchday.bestPlayer.lastName}</span> ({wrapped.bestMatchday.bestPlayer.points})
            </div>
          )}
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.24, duration: 0.4 }}
          className="card-surface oct-md p-3.5"
          style={{ '--oct-bd': 'rgba(244, 63, 94, 0.45)' }}
        >
          <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-rose-400">
            <TrendingDown size={11} /> TIEFPUNKT
          </div>
          <div className="text-3xl font-black text-white tabular-nums mt-1">
            {wrapped.worstMatchday ? formatPoints(wrapped.worstMatchday.points) : '—'}
          </div>
          <div className="text-[11px] font-bold text-rose-300/90 mt-0.5">
            Spieltag {wrapped.worstMatchday?.day ?? '—'}
          </div>
          <div className="mt-2 pt-2 border-t border-white/[0.07] text-[10px] text-[#b4bac9] truncate">
            {wrapped.worstMatchday?.isNegativeBudgetDay
              ? 'Im Minus beim Anpfiff!'
              : `${wrapped.worstMatchday?.deltaVsAvg >= 0 ? '+' : ''}${wrapped.worstMatchday?.deltaVsAvg ?? 0} vs. Liga-Ø`}
          </div>
        </Motion.div>
      </div>

      {/* Interactive Matchday Bar Chart */}
      <Motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.34, duration: 0.45 }}
        className="card-surface oct-box p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
          <span>Alle Spieltage (tippen)</span>
          {inspected && (
            <span className="text-white tabular-nums">
              ST {inspected.day}: <span className="text-amber-400">{formatPoints(inspected.points)} Pkt</span>
            </span>
          )}
        </div>

        <div className="flex items-end gap-1.5 h-[126px] pt-2">
          {wrapped.matchdays.map((m, idx) => {
            const pct = Math.max(8, Math.min(100, Math.round((Math.max(0, m.points) / maxPts) * 100)));
            const isBest = m.day === wrapped.bestMatchday?.day;
            const isWorst = m.day === wrapped.worstMatchday?.day;
            const isSel = m.day === inspected?.day;
            const barColor = isBest
              ? '#f59e0b'
              : isWorst
                ? '#f43f5e'
                : m.points >= 1000
                  ? '#10b981'
                  : wrapped.leagueColor;

            return (
              <button
                key={m.day}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedDay(m.day);
                }}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1 group cursor-pointer"
                aria-label={`Spieltag ${m.day}: ${m.points} Punkte`}
              >
                <Motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: 0.38 + idx * 0.035, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    height: `${pct}%`,
                    transformOrigin: 'bottom',
                    background: barColor,
                    opacity: isSel ? 1 : 0.72,
                    boxShadow: isSel ? `0 0 14px ${barColor}99` : undefined,
                  }}
                  className="w-full rounded-t-[4px] transition-opacity"
                />
                <span className={`text-[9px] font-black tabular-nums ${isSel ? 'text-white' : 'text-[#626978]'}`}>
                  {m.day}
                </span>
              </button>
            );
          })}
        </div>

        {inspected && (
          <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-[11px]">
            <span className="text-[#8b92a5]">
              ST {inspected.day} · Liga-Ø {formatPoints(inspected.leagueAvg)}
            </span>
            <span className="font-bold text-white truncate max-w-[175px]">
              {inspected.bestPlayer ? `★ ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : `Platz ${inspected.rank ?? '—'}`}
            </span>
          </div>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 4: DEINE TOP-SPIELER & LIEBLINGSCLUB
// ============================================================================
const TopPlayersSlide = ({ wrapped }) => {
  const top5 = wrapped.players.topPlayers || [];
  const mvp = top5[0] || null;
  const rest = top5.slice(1, 5);

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color="#10b981">
          <Star size={12} /> DEINE SÄULEN
        </Eyebrow>
        <SlideHeadline>
          Ohne diese Jungs wäre nichts gelaufen.
        </SlideHeadline>
      </div>

      {/* #1 MVP Hero Card */}
      {mvp && (
        <Motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="card-surface oct-box p-3.5 my-2 flex items-center gap-3.5"
          style={{
            background: 'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(20,21,27,0.88))',
            '--oct-bd': 'rgba(16, 185, 129, 0.55)',
          }}
        >
          <PlayerMiniPortrait imagePath={mvp.imagePath} name={mvp.name} size={66} ringColor="rgba(16,185,129,0.7)" />
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-400">
              #1 DEIN HINRUNDE-MVP
            </div>
            <div className="text-lg font-black text-white truncate leading-tight mt-0.5">{mvp.name}</div>
            <div className="text-[11px] text-[#b4bac9] mt-0.5">
              {mvp.teamName || 'Bundesliga'} · {mvp.starts} Einsätze · Ø {mvp.avgPoints} Pkt
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-black text-emerald-400 tabular-nums leading-none">
              <CountUp to={mvp.totalPoints} duration={850} />
            </div>
            <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-1">PUNKTE</div>
          </div>
        </Motion.div>
      )}

      {/* #2 - #5 Compact List */}
      <div className="space-y-1.5">
        {rest.map((p, idx) => (
          <Motion.div
            key={p.id}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.28 + idx * 0.08, duration: 0.35 }}
            className="card-surface oct-sm px-3 py-2 flex items-center gap-2.5"
          >
            <span className="text-xs font-black text-[#626978] w-5 tabular-nums">#{idx + 2}</span>
            <PlayerMiniPortrait imagePath={p.imagePath} name={p.name} size={34} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{p.name}</div>
              <div className="text-[10px] text-[#8b92a5] truncate">
                {p.teamName || 'BL'} · {p.starts}× Startelf · Ø {p.avgPoints}
              </div>
            </div>
            <div className="text-sm font-black text-white tabular-nums shrink-0">
              {formatPoints(p.totalPoints)}
            </div>
          </Motion.div>
        ))}
      </div>

      {/* Bottom Fun Fact Chips */}
      <Motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.62, duration: 0.38 }}
        className="grid grid-cols-2 gap-2 mt-2"
      >
        <div className="card-surface oct-sm p-2.5">
          <div className="text-[9px] font-black uppercase tracking-widest text-cyan-400">Lieblings-Club</div>
          <div className="text-xs font-black text-white truncate mt-0.5">
            {wrapped.players.favoriteClub ? wrapped.players.favoriteClub.teamName : '—'}
          </div>
          <div className="text-[10px] text-[#8b92a5]">
            {wrapped.players.favoriteClub
              ? `${wrapped.players.favoriteClub.starts} Einsätze (${wrapped.players.favoriteClub.sharePct}%)`
              : `${wrapped.players.uniquePlayersUsed} Spieler eingesetzt`}
          </div>
        </div>
        <div className="card-surface oct-sm p-2.5">
          <div className="text-[9px] font-black uppercase tracking-widest text-amber-400">
            {wrapped.players.mvpMoments250 > 0 ? '250-Pkt-MVP-Momente' : 'Bestes Einzelspiel'}
          </div>
          <div className="text-xs font-black text-white truncate mt-0.5">
            {wrapped.players.singleGameHero
              ? `${wrapped.players.singleGameHero.lastName} (${wrapped.players.singleGameHero.points})`
              : '—'}
          </div>
          <div className="text-[10px] text-[#8b92a5]">
            {wrapped.players.mvpMoments250 > 0
              ? `${wrapped.players.mvpMoments250}× die 250er-Marke geknackt`
              : wrapped.players.singleGameHero
                ? `Am Spieltag ${wrapped.players.singleGameHero.day}`
                : '—'}
          </div>
        </div>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 5: TRANSFERMARKT-WAHNSINN
// ============================================================================
const TransferHustleSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color="#22d3ee">
          <ArrowLeftRight size={12} /> TRANSFERMARKT-HUSTLE
        </Eyebrow>
        <SlideHeadline>
          Dein Büro war der Kickbase-Markt.
        </SlideHeadline>
      </div>

      {/* Big Dual KPI */}
      <div className="grid grid-cols-2 gap-2.5 my-2">
        <Motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.4 }}
          className="card-surface oct-md p-3.5"
          style={{ '--oct-bd': 'rgba(34, 211, 238, 0.45)' }}
        >
          <div className="text-[9px] font-black uppercase tracking-widest text-cyan-400">TRANSAKTIONEN</div>
          <div className="text-[36px] font-black text-white leading-tight tabular-nums mt-1">
            <CountUp to={tr.totalCount} duration={900} />
          </div>
          <div className="text-[10px] text-[#a1a8b8] font-bold">
            {tr.buysCount} Käufe · {tr.sellsCount} Verkäufe
          </div>
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24, duration: 0.4 }}
          className="card-surface oct-md p-3.5"
          style={{ '--oct-bd': profitPositive ? 'rgba(52,211,153,0.45)' : 'rgba(244,63,94,0.45)' }}
        >
          <div className="text-[9px] font-black uppercase tracking-widest text-emerald-400">
            TRADING-PROFIT
          </div>
          <div
            className={`text-[24px] sm:text-[26px] font-black leading-tight tabular-nums mt-2 ${
              profitPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {tr.weightedProfit != null ? formatMoneyShort(tr.weightedProfit, { signed: true }) : '—'}
          </div>
          <div className="text-[10px] text-[#a1a8b8] font-bold mt-1">
            {tr.profitLeagueRank ? `Platz ${tr.profitLeagueRank} in ${wrapped.leagueName}` : `${tr.completedTrades} Trades`}
          </div>
        </Motion.div>
      </div>

      {/* Königstransfer */}
      {tr.biggestBuy && (
        <Motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.34, duration: 0.4 }}
          className="card-surface oct-box p-3.5 flex items-center gap-3"
        >
          <PlayerMiniPortrait
            imagePath={tr.biggestBuy.imagePath}
            name={tr.biggestBuy.playerName}
            size={52}
            ringColor="rgba(34,211,238,0.55)"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-400">
              DEIN KÖNIGSTRANSFER
            </div>
            <div className="text-base font-black text-white truncate">{tr.biggestBuy.playerName}</div>
            <div className="text-[11px] text-[#8b92a5]">
              {tr.biggestBuy.dateLabel ? `Am ${tr.biggestBuy.dateLabel}` : 'Diese Hinrunde'}
              {tr.biggestBuy.partner ? ` · von ${tr.biggestBuy.partner}` : ''}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-black text-white tabular-nums">
              {formatMoneyShort(tr.biggestBuy.price)}
            </div>
            <div className="text-[9px] font-bold text-[#8b92a5] uppercase">Ablöse</div>
          </div>
        </Motion.div>
      )}

      {/* Trading Habits & Metrics */}
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.46, duration: 0.4 }}
        className="space-y-2 mt-2"
      >
        <div className="grid grid-cols-3 gap-2">
          <div className="card-surface oct-sm p-2.5 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.winRatePct != null ? `${tr.winRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Win-Rate</div>
          </div>
          <div className="card-surface oct-sm p-2.5 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.avgOverpayPct != null ? `${tr.avgOverpayPct > 0 ? '+' : ''}${tr.avgOverpayPct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Ø Overpay</div>
          </div>
          <div className="card-surface oct-sm p-2.5 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="card-surface oct-sm p-2.5 flex items-center gap-2.5">
            <Clock size={16} className="text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Lieblingszeit</div>
              <div className="text-xs font-black text-white truncate">{tr.peakHour?.window || '—'}</div>
              <div className="text-[10px] text-cyan-300/90 truncate">{tr.peakHour?.title || 'Aktiv'}</div>
            </div>
          </div>
          <div className="card-surface oct-sm p-2.5 flex items-center gap-2.5">
            <ArrowLeftRight size={16} className="text-purple-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Lieblings-Partner</div>
              <div className="text-xs font-black text-white truncate">
                {tr.favoriteTradePartner ? tr.favoriteTradePartner.name : 'Solo-Trader'}
              </div>
              <div className="text-[10px] text-purple-300/90 truncate">
                {tr.favoriteTradePartner
                  ? `${tr.favoriteTradePartner.count} Deals (${formatMoneyShort(tr.favoriteTradePartner.volume)})`
                  : 'Nur gegen den Markt'}
              </div>
            </div>
          </div>
        </div>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 6: GLÜCK ODER KÖNNEN? (xP vs. REALITÄT)
// ============================================================================
const LuckVsSkillSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#34d399' : xp.verdict === 'unlucky' ? '#818cf8' : '#4ba6ff';
  // Gauge position from -1500 to +1500 mapped to 8%..92%
  const clamped = Math.max(-1400, Math.min(1400, xp.delta));
  const gaugePct = Math.round(((clamped + 1400) / 2800) * 84 + 8);

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color={accent}>
          <Target size={12} /> GLÜCK ODER KÖNNEN?
        </Eyebrow>
        <SlideHeadline>
          Die Wahrheit hinter deinen Punkten.
        </SlideHeadline>
      </div>

      {/* Giant Delta Reveal */}
      <Motion.div
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.18, duration: 0.45 }}
        className="card-surface oct-box p-5 text-center my-2"
        style={{ '--oct-bd': `${accent}66` }}
      >
        <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8b92a5] mb-1">
          IST-PUNKTE VS. EXPECTED POINTS (xP)
        </div>
        <div
          className="text-[52px] sm:text-[58px] font-black leading-none tracking-tight tabular-nums"
          style={{ color: accent }}
        >
          <CountUp
            to={Math.abs(xp.delta)}
            prefix={isPositive ? '+' : '−'}
            duration={1000}
          />
        </div>
        <div className="text-base font-black text-white mt-2">{xp.verdictTitle}</div>
        <p className="text-xs text-[#b4bac9] mt-1 leading-relaxed">{xp.verdictSub}</p>

        {/* Tug-of-war gauge */}
        <div className="mt-5">
          <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div className="absolute inset-y-0 left-1/2 w-[2px] bg-white/40 z-10" />
            <Motion.div
              initial={{ left: '50%' }}
              animate={{ left: `${gaugePct}%` }}
              transition={{ delay: 0.45, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 hex-beacon z-20"
              style={{ background: accent, boxShadow: `0 0 14px ${accent}` }}
            />
          </div>
          <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-[#626978] mt-1.5">
            <span>Pechvogel</span>
            <span>Erwartung</span>
            <span>Überperformer</span>
          </div>
        </div>
      </Motion.div>

      {/* Comparison Stats */}
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, duration: 0.4 }}
        className="space-y-2"
      >
        <div className="grid grid-cols-2 gap-2">
          <div className="card-surface oct-sm p-3 text-center">
            <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Erwartet (xP)</div>
            <div className="text-xl font-black text-gray-200 tabular-nums mt-0.5">
              {formatPoints(xp.totalExpected)}
            </div>
            <div className="text-[10px] text-[#626978]">Ø {xp.avgExpected} / ST</div>
          </div>
          <div className="card-surface oct-sm p-3 text-center">
            <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Tatsächlich</div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">
              {formatPoints(xp.totalActual)}
            </div>
            <div className="text-[10px] text-[#626978]">Ø {xp.avgActual} / ST</div>
          </div>
        </div>

        {xp.biggestOverperfDay && xp.biggestUnderperfDay && (
          <div className="grid grid-cols-2 gap-2">
            <div className="card-surface oct-sm p-2.5">
              <div className="text-[9px] font-black uppercase tracking-wider text-emerald-400">Größter Ausreißer ↑</div>
              <div className="text-xs font-black text-white mt-0.5 tabular-nums">
                ST {xp.biggestOverperfDay.day}: {xp.biggestOverperfDay.xpDelta >= 0 ? '+' : ''}{Math.round(xp.biggestOverperfDay.xpDelta)} vs. xP
              </div>
            </div>
            <div className="card-surface oct-sm p-2.5">
              <div className="text-[9px] font-black uppercase tracking-wider text-rose-400">Größtes Pech ↓</div>
              <div className="text-xs font-black text-white mt-0.5 tabular-nums">
                ST {xp.biggestUnderperfDay.day}: {Math.round(xp.biggestUnderperfDay.xpDelta)} vs. xP
              </div>
            </div>
          </div>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 7: POKAL-WEG (Signature Pokal Purple)
// ============================================================================
const PokalSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow color="#c084fc">
            <Trophy size={12} /> DER POKAL-RUN
          </Eyebrow>
          <SlideHeadline>
            {pokal.isChampion
              ? 'Du hast dir den Pokal geholt!'
              : pokal.isStillAlive
                ? `Du stehst im ${pokal.furthestRound}!`
                : pokal.participated
                  ? `Endstation ${pokal.furthestRound}.`
                  : 'Pokal-Pause diese Runde.'}
          </SlideHeadline>
        </div>
        <img src={pokalLogo} alt="" className="w-11 h-11 object-contain shrink-0 mt-1" />
      </div>

      {pokal.participated ? (
        <div className="space-y-2.5 my-2">
          {pokal.rounds.map((r, idx) => {
            const border = r.pending
              ? 'rgba(168, 85, 247, 0.65)'
              : r.won
                ? 'rgba(52, 211, 153, 0.45)'
                : 'rgba(244, 63, 94, 0.45)';
            return (
              <Motion.div
                key={r.key}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.16 + idx * 0.1, duration: 0.38 }}
                className="card-surface oct-md p-3.5 flex items-center justify-between gap-3"
                style={{ '--oct-bd': border }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-black uppercase tracking-widest text-purple-300">
                      {r.label}
                    </span>
                    <span className="text-[9px] text-[#626978] font-bold">· ST {r.matchday}</span>
                  </div>
                  <div className="text-sm font-black text-white truncate mt-0.5">
                    {r.isBye ? 'Freilos (gesetzt)' : `vs. ${r.opponent}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {r.pending ? (
                    <span className="oct-pill px-2.5 py-1 bg-purple-500/20 text-purple-200 text-[10px] font-black uppercase tracking-wider">
                      Steht an!
                    </span>
                  ) : r.isBye ? (
                    <span className="oct-pill px-2.5 py-1 bg-emerald-500/15 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                      Weiter
                    </span>
                  ) : (
                    <>
                      <div className={`text-sm font-black tabular-nums ${r.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatPoints(r.myScore)} : {formatPoints(r.oppScore)}
                      </div>
                      <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">
                        {r.won ? (r.walkover ? 'Kampflos weiter' : 'Sieg') : 'Ausgeschieden'}
                      </div>
                    </>
                  )}
                </div>
              </Motion.div>
            );
          })}
        </div>
      ) : (
        <div className="card-surface oct-box p-6 text-center my-4">
          <Trophy size={32} className="text-purple-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Pokal-Einsatz</div>
          <p className="text-xs text-[#8b92a5] mt-1">
            Nächste Saison greifst du im 250-Mio.-Arena-Modus voll an!
          </p>
        </div>
      )}

      {/* Pokal Highlight Footer */}
      <Motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55, duration: 0.35 }}
        className="card-surface oct-sm p-3 flex items-center justify-between gap-2"
        style={{ '--oct-bd': 'rgba(168,85,247,0.35)' }}
      >
        <div className="text-[11px] text-[#c4b5fd] font-bold leading-snug">
          {pokal.closestWin
            ? `Nervenkrimi: Knappster Sieg mit nur +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}!`
            : pokal.highestScore
              ? `Pokal-Bestleistung: ${formatPoints(pokal.highestScore.myScore)} Pkt im ${pokal.highestScore.label}.`
              : 'Im Pokal winkt für Liga 2 & 3 sogar die Relegations-Chance!'}
        </div>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 8: DEIN MANAGER-TYP / DNA (Spotify Wrapped Archetype Reveal)
// ============================================================================
const PersonaSlide = ({ wrapped }) => {
  const { persona, pillars } = wrapped;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <Eyebrow color={persona.accent}>
          <Sparkles size={12} /> DEINE MANAGER-DNA
        </Eyebrow>
        <Motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.14, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <span
            className="inline-block oct-pill px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.22em] mb-2"
            style={{ background: `${persona.accent}26`, color: persona.accent, '--oct-bd': `${persona.accent}66` }}
          >
            {persona.badge}
          </span>
          <h2 className="text-[32px] sm:text-[36px] font-black text-white leading-[1.02] tracking-tight">
            {persona.title}
          </h2>
          <p className="text-xs sm:text-[13px] text-[#c7cddb] mt-2 leading-relaxed">
            {persona.description}
          </p>
        </Motion.div>
      </div>

      {/* Trait Pills */}
      <Motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.32, duration: 0.35 }}
        className="flex flex-wrap gap-1.5 my-2"
      >
        {persona.traits.map((t) => (
          <span
            key={t}
            className="oct-pill px-2.5 py-1 bg-white/[0.06] text-[10px] font-black uppercase tracking-wider text-white"
            style={{ '--oct-bd': `${persona.accent}44` }}
          >
            {t}
          </span>
        ))}
      </Motion.div>

      {/* 6-Pillar DNA Bars */}
      <Motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.45 }}
        className="card-surface oct-box p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5]">
          <span>Deine 6 Rating-Säulen</span>
          <span className="text-white">Liga-Rang</span>
        </div>
        {pillars.map((p, idx) => {
          const isTop = wrapped.topPillars.some((tp) => tp.key === p.key);
          return (
            <div key={p.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="font-black text-white w-8">{p.label}</span>
                  <span className="text-[#8b92a5] text-[10px]">{p.full}</span>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className={`font-black ${isTop ? 'text-white' : 'text-gray-300'}`}>{p.value}</span>
                  {p.leagueRank && (
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        p.leagueRank === 1
                          ? 'bg-amber-400/20 text-amber-300'
                          : 'bg-white/[0.06] text-[#8b92a5]'
                      }`}
                    >
                      #{p.leagueRank}
                    </span>
                  )}
                </div>
              </div>
              <div className="h-1.5 bg-white/[0.07] rounded-full overflow-hidden">
                <Motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(6, p.value))}%` }}
                  transition={{ delay: 0.48 + idx * 0.06, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{ background: isTop ? persona.accent : 'rgba(255,255,255,0.38)' }}
                />
              </div>
            </div>
          );
        })}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 9: METALLIC PRISM FIFA MANAGER KARTE (Das Finale!)
// ============================================================================
const RatingCardSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col items-center justify-between py-2 text-center">
    <div>
      <Eyebrow color="#f4c542">
        <Award size={12} /> DEINE HINRUNDE-KARTE
      </Eyebrow>
      <SlideHeadline>
        Rating {wrapped.rating?.score ?? '—'} · {wrapped.rating?.level || 'Bewertet'}
      </SlideHeadline>
    </div>

    {wrapped.rating ? (
      <Motion.div
        initial={{ opacity: 0, scale: 0.78, rotateY: -22 }}
        animate={{ opacity: 1, scale: 1, rotateY: 0 }}
        transition={{ delay: 0.16, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[275px] sm:max-w-[295px] mx-auto my-auto"
      >
        <FifaManagerCard rating={wrapped.rating} />
      </Motion.div>
    ) : (
      <div className="card-surface oct-box p-6 my-auto">
        <Shield size={36} className="text-amber-400 mx-auto mb-2" />
        <div className="text-sm font-bold text-white">Noch kein Rating berechnet</div>
      </div>
    )}

    <Motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.55, duration: 0.4 }}
      className="text-xs text-[#a1a8b8] max-w-[300px]"
    >
      Stärkste Disziplin:{' '}
      <span className="text-white font-black">
        {wrapped.topPillars[0]?.full || 'Kader'} ({wrapped.topPillars[0]?.value ?? '—'})
      </span>
      {wrapped.topPillars[0]?.leagueRank === 1 ? ' — #1 in deiner Liga!' : ''}
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 10: SHAREABLE WRAPPED SUMMARY POSTER
// ============================================================================
const SummaryPosterSlide = ({ wrapped, onReplay, onClose }) => {
  const managerImages = useManagerImages();
  const [sharing, setSharing] = useState(false);
  const [shareDone, setShareDone] = useState(null);

  const handleShare = async (e) => {
    e.stopPropagation();
    if (sharing) return;
    setSharing(true);
    try {
      const avatarUrl = managerImages?.[wrapped.name] || null;
      const result = await shareOrDownloadWrappedPoster(wrapped, avatarUrl);
      if (result.ok) {
        setShareDone(result.method === 'share' ? 'Geteilt!' : 'Als Bild gespeichert!');
        setTimeout(() => setShareDone(null), 2600);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between py-1">
      {/* Compact Editorial Poster Preview */}
      <Motion.div
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="card-surface oct-box p-4 relative overflow-hidden"
        style={{
          background: `linear-gradient(155deg, ${wrapped.leagueColor}22 0%, rgba(16,17,22,0.95) 48%, ${wrapped.persona.accent}1a 100%)`,
          '--oct-bd': `${wrapped.leagueColor}77`,
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <img src={ligaLogo} alt="" className="w-5 h-5 object-contain" />
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#a1a8b8]">
              HINRUNDE WRAPPED 26/27
            </span>
          </div>
          <span
            className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-white/[0.08]"
            style={{ color: wrapped.leagueColor }}
          >
            ST 1–{wrapped.latestMatchday}
          </span>
        </div>

        {/* Identity Row */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
          <ManagerAvatar name={wrapped.name} size={48} ringColor={wrapped.leagueColor} />
          <div className="min-w-0 flex-1">
            <div className="text-lg font-black text-white truncate leading-tight">{wrapped.name}</div>
            <div className="text-[11px] font-bold truncate" style={{ color: wrapped.persona.accent }}>
              {wrapped.persona.title}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xl font-black text-amber-400 tabular-nums leading-none">
              {wrapped.rating?.score ?? '—'}
            </div>
            <div className="text-[8px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">RATING</div>
          </div>
        </div>

        {/* 4 Compact Numbers */}
        <div className="grid grid-cols-2 gap-2.5 py-3 border-b border-white/[0.08]">
          <div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gesamtpunkte</div>
            <div className="text-xl font-black text-white tabular-nums">{formatPoints(wrapped.points)}</div>
            <div className="text-[10px] text-[#8b92a5]">
              Platz {wrapped.rank} ({wrapped.leagueName})
            </div>
          </div>
          <div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Trading-Profit</div>
            <div className="text-xl font-black text-cyan-400 tabular-nums">
              {wrapped.transfers.weightedProfit != null
                ? formatMoneyShort(wrapped.transfers.weightedProfit, { signed: true })
                : `${wrapped.transfers.totalCount} Deals`}
            </div>
            <div className="text-[10px] text-[#8b92a5]">{wrapped.transfers.totalCount} Transfers</div>
          </div>
          <div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Sahne-Spieltag</div>
            <div className="text-base font-black text-amber-400 tabular-nums">
              {wrapped.bestMatchday ? `${formatPoints(wrapped.bestMatchday.points)} Pkt` : '—'}
            </div>
            <div className="text-[10px] text-[#8b92a5]">Spieltag {wrapped.bestMatchday?.day ?? '—'}</div>
          </div>
          <div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Pokal</div>
            <div className="text-base font-black text-purple-300 truncate">
              {wrapped.pokal.furthestRound || '—'}
            </div>
            <div className="text-[10px] text-[#8b92a5]">
              {wrapped.pokal.isStillAlive ? 'Noch im Rennen!' : `${wrapped.pokal.winsCount} Siege`}
            </div>
          </div>
        </div>

        {/* Top 3 Compact */}
        <div className="pt-3">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mb-1.5">
            Top 3 Punktebringer
          </div>
          <div className="space-y-1">
            {wrapped.players.topPlayers.slice(0, 3).map((p, idx) => (
              <div key={p.id} className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-100 truncate">
                  <span className="text-[#626978] mr-1.5 font-black">{idx + 1}.</span>
                  {p.name}
                </span>
                <span className="font-black text-emerald-400 tabular-nums shrink-0 ml-2">
                  {formatPoints(p.totalPoints)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Motion.div>

      {/* Action Buttons */}
      <div className="space-y-2 mt-3" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={handleShare}
          disabled={sharing}
          className="oct-md oct-bd-none w-full py-3.5 px-4 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-[0_10px_24px_-10px_rgba(255,92,62,0.85)] disabled:opacity-60"
        >
          {shareDone ? <Check size={15} strokeWidth={3} /> : <Share size={15} />}
          <span>{sharing ? 'Erstelle Story-Bild…' : shareDone || 'Als Story-Bild teilen / speichern'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="oct-md py-2.5 px-3 bg-[#171717] border border-[#2e2e2e] hover:border-[#404040] text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Nochmal</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="oct-md py-2.5 px-3 bg-[#171717] border border-[#2e2e2e] hover:border-[#404040] text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Zentraler Slide-Renderer (einzelner Component-Export fuer React Fast Refresh)
// ============================================================================
export default function WrappedSlideRenderer({ slideId, wrapped, onReplay, onClose }) {
  switch (slideId) {
    case 'intro':
      return <IntroSlide wrapped={wrapped} />;
    case 'points':
      return <PointsJourneySlide wrapped={wrapped} />;
    case 'rollercoaster':
      return <RollercoasterSlide wrapped={wrapped} />;
    case 'players':
      return <TopPlayersSlide wrapped={wrapped} />;
    case 'transfers':
      return <TransferHustleSlide wrapped={wrapped} />;
    case 'xp':
      return <LuckVsSkillSlide wrapped={wrapped} />;
    case 'pokal':
      return <PokalSlide wrapped={wrapped} />;
    case 'persona':
      return <PersonaSlide wrapped={wrapped} />;
    case 'card':
      return <RatingCardSlide wrapped={wrapped} />;
    case 'summary':
      return <SummaryPosterSlide wrapped={wrapped} onReplay={onReplay} onClose={onClose} />;
    default:
      return null;
  }
}
