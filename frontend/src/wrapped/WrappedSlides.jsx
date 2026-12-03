import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Clock,
  Share,
  RotateCcw,
  Check,
  Shield,
  ArrowLeftRight,
} from '../ui/icons';
import ManagerAvatar from '../ui/ManagerAvatar';
import FifaManagerCard from '../ui/FifaManagerCard';
import { useManagerImages } from '../useManagerImages';
import ligaLogo from '../assets/logo.png';
import spielplanLogo from '../assets/spielplan_logo.png';
import kaderLogo from '../assets/kader_logo.png';
import advisorLogo from '../assets/advisor_logo.png';
import newsLogo from '../assets/news_logo.png';
import pokalLogo from '../assets/pokal_logo.png';
import accountLogo from '../assets/account_logo.png';
import archiveLogo from '../assets/archive_logo.png';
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

// Einheitlicher Slide-Kopf mit unserem jeweiligen Hexagon-Brand-Icon
const SlideHeader = ({ icon, eyebrow, color, title }) => (
  <div className="flex items-start gap-3">
    {icon && (
      <Motion.img
        src={icon}
        alt=""
        initial={{ opacity: 0, scale: 0.7, rotate: -12 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="w-11 h-11 object-contain shrink-0 mt-0.5 drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
      />
    )}
    <div className="min-w-0 flex-1">
      <Motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-[10px] font-black uppercase tracking-[0.22em] mb-1"
        style={{ color: color || '#8b92a5' }}
      >
        {eyebrow}
      </Motion.div>
      <Motion.h2
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="text-[26px] sm:text-[30px] font-black text-white leading-[1.06] tracking-tight"
      >
        {title}
      </Motion.h2>
    </div>
  </div>
);

const PlayerPortrait = ({ imagePath, name, size = 48, ringColor }) => {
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
        <span className="text-sm font-black text-[#8b92a5] uppercase">{(name || '?').slice(0, 2)}</span>
      )}
    </div>
  );
};

// ============================================================================
// SPOTIFY-STYLE ANIMIERTE ZWISCHENSEITE (CHAPTER INTERLUDE / BUMPER)
//
// Kurze, kinetische Ueberleitung (~3.6s) mit rotierenden/pulsierenden
// Hexagon-Geometrien, diagonalen Energie-Streifen, unserem Brand-Icon und
// zeilenweise reinfliegender Display-Typografie.
// ============================================================================
const ChapterInterlude = ({ icon, chapter, lines, accent, accentAlt, teaser, variant = 'rings' }) => (
  <div className="h-full relative flex flex-col items-center justify-center text-center px-3 overflow-hidden">
    {/* Kinetische Hintergrund-Geometrie je Variante */}
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      {variant === 'rings' && (
        <>
          <Motion.div
            initial={{ scale: 0.35, opacity: 0, rotate: -30 }}
            animate={{ scale: [0.65, 1.38], opacity: [0.55, 0], rotate: 24 }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut' }}
            className="absolute w-64 h-64 hex-beacon"
            style={{ border: `2px solid ${accent}`, background: `${accent}14` }}
          />
          <Motion.div
            initial={{ scale: 0.4, opacity: 0, rotate: 20 }}
            animate={{ scale: [0.5, 1.15], opacity: [0.45, 0], rotate: -20 }}
            transition={{ duration: 2.6, delay: 0.9, repeat: Infinity, ease: 'easeOut' }}
            className="absolute w-52 h-52 hex-beacon"
            style={{ background: `${accentAlt || accent}20` }}
          />
        </>
      )}

      {variant === 'stripes' && (
        <div className="absolute inset-0 overflow-hidden opacity-30">
          {[-1, 0, 1, 2].map((i) => (
            <Motion.div
              key={i}
              initial={{ x: i % 2 === 0 ? '-120%' : '120%' }}
              animate={{ x: i % 2 === 0 ? '120%' : '-120%' }}
              transition={{ duration: 2.8, delay: i * 0.25, repeat: Infinity, ease: 'linear' }}
              className="absolute w-[140%] h-10 -rotate-12"
              style={{
                top: `${16 + i * 22}%`,
                background: `linear-gradient(90deg, transparent, ${i % 2 === 0 ? accent : accentAlt || accent}55, transparent)`,
              }}
            />
          ))}
        </div>
      )}

      {variant === 'pulse' && (
        <>
          <Motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: [0.75, 1.25, 0.85], opacity: [0.22, 0.48, 0.22], rotate: [0, 60, 120] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            className="w-72 h-72 hex-beacon"
            style={{ background: `radial-gradient(circle, ${accent}38 0%, transparent 70%)` }}
          />
          <Motion.div
            initial={{ scale: 1.4, opacity: 0 }}
            animate={{ scale: 0.95, opacity: 0.22 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-80 h-80 hex-beacon"
            style={{ background: `${accentAlt || accent}18` }}
          />
        </>
      )}
    </div>

    {/* Kapitel-Badge + Brand-Icon Pop-In */}
    <Motion.div
      initial={{ scale: 0.3, opacity: 0, rotate: -25 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 16, delay: 0.06 }}
      className="relative z-10 mb-5"
    >
      <div
        className="w-24 h-24 hex-beacon flex items-center justify-center p-3"
        style={{
          background: `radial-gradient(circle, ${accent}30 0%, rgba(15,16,22,0.85) 75%)`,
          boxShadow: `0 0 40px ${accent}45`,
        }}
      >
        <img src={icon} alt="" className="w-16 h-16 object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]" />
      </div>
    </Motion.div>

    <Motion.div
      initial={{ opacity: 0, letterSpacing: '0.4em' }}
      animate={{ opacity: 1, letterSpacing: '0.24em' }}
      transition={{ delay: 0.16, duration: 0.45 }}
      className="relative z-10 text-[10px] font-black uppercase mb-4"
      style={{ color: accent }}
    >
      {chapter}
    </Motion.div>

    {/* Kinetische Zeilen-Typografie */}
    <div className="relative z-10 space-y-1">
      {lines.map((line, idx) => {
        const isHighlight = idx === lines.length - 1;
        return (
          <Motion.div
            key={line}
            initial={{ opacity: 0, y: 26, scale: 0.9, skewX: idx % 2 === 0 ? -4 : 4 }}
            animate={{ opacity: 1, y: 0, scale: 1, skewX: 0 }}
            transition={{
              delay: 0.24 + idx * 0.14,
              duration: 0.48,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`text-[34px] sm:text-[40px] font-black uppercase leading-[0.98] tracking-tight ${
              isHighlight ? 'bg-clip-text text-transparent' : 'text-white'
            }`}
            style={
              isHighlight
                ? { backgroundImage: `linear-gradient(120deg, ${accent}, #ffffff 60%, ${accentAlt || accent})` }
                : undefined
            }
          >
            {line}
          </Motion.div>
        );
      })}
    </div>

    {teaser && (
      <Motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.72, duration: 0.4 }}
        className="relative z-10 mt-6 text-xs sm:text-[13px] font-semibold text-[#c4cad8] max-w-[280px] leading-relaxed"
      >
        {teaser}
      </Motion.p>
    )}
  </div>
);

// ============================================================================
// SLIDE 1: INTRO – Dramatischer Hinrunden-Auftakt
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col items-center justify-center text-center px-2">
    <div className="relative flex items-center justify-center mb-7">
      <Motion.div
        initial={{ scale: 0.65, opacity: 0 }}
        animate={{ scale: [0.92, 1.12, 0.92], opacity: [0.24, 0.45, 0.24] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-48 h-48 hex-beacon"
        style={{ background: `radial-gradient(circle, ${wrapped.leagueColor}45 0%, transparent 70%)` }}
      />
      <Motion.div
        initial={{ scale: 0.45, opacity: 0, rotate: -10 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.1 }}
        className="relative z-10"
      >
        <ManagerAvatar name={wrapped.name} size={116} ringColor={wrapped.leagueColor} ringWidth={2.5} />
      </Motion.div>
    </div>

    <Motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.22, duration: 0.38 }}
      className="oct-pill px-3.5 py-1.5 bg-white/[0.06] inline-flex items-center gap-2 mb-5"
      style={{ '--oct-bd': `${wrapped.leagueColor}66` }}
    >
      <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">
        {wrapped.leagueName} · ST 1–{wrapped.latestMatchday}
      </span>
    </Motion.div>

    <Motion.h1
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.34, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="text-[44px] sm:text-[50px] font-black uppercase leading-[0.94] tracking-tight text-white mb-4"
    >
      HINRUNDE
      <span
        className="block bg-clip-text text-transparent"
        style={{ backgroundImage: `linear-gradient(120deg, ${wrapped.leagueColor}, #ffffff 55%, #ff5c3e)` }}
      >
        WRAPPED
      </span>
    </Motion.h1>

    <Motion.p
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.4 }}
      className="text-sm text-[#c4cad8] max-w-[270px] leading-relaxed"
    >
      Hey <span className="text-white font-black">{wrapped.name}</span> — {wrapped.matchdaysCount} Spieltage
      in einem Rückblick. Lehn dich zurück.
    </Motion.p>

    <Motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.85, duration: 0.5 }}
      className="mt-10 text-[10px] font-black uppercase tracking-[0.22em] text-[#626978]"
    >
      Tippen oder wischen →
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 2: DEINE GESAMTPUNKTE (Entzerrt – EIN klarer Hero-Moment)
// ============================================================================
const PointsHeroSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col justify-between py-3">
    <SlideHeader
      icon={ligaLogo}
      eyebrow="DEINE AUSBEUTE"
      color={wrapped.leagueColor}
      title="So viele Punkte hast du eingesammelt."
    />

    <Motion.div
      initial={{ scale: 0.82, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.2, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="my-auto text-center py-8 px-4 card-surface oct-box"
      style={{ '--oct-bd': `${wrapped.leagueColor}66` }}
    >
      <div
        className="text-[60px] sm:text-[68px] font-black leading-none tracking-tight"
        style={{ color: wrapped.leagueColor }}
      >
        <CountUp to={wrapped.points} duration={1100} />
      </div>
      <div className="text-xs font-black uppercase tracking-[0.22em] text-[#b4bac9] mt-3">
        PUNKTE · Ø {formatPoints(wrapped.avgPoints)} PRO SPIELTAG
      </div>

      <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-center gap-2 flex-wrap">
        <span
          className="oct-pill px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-white"
          style={{ background: `${wrapped.leagueColor}30`, '--oct-bd': `${wrapped.leagueColor}77` }}
        >
          Platz {wrapped.rank} in {wrapped.leagueName}
        </span>
        <span className="oct-pill px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-gray-200 bg-white/[0.06]">
          Top {wrapped.topPercent}% gesamt (#{wrapped.overallRank}/{wrapped.overallTotal})
        </span>
      </div>
    </Motion.div>

    <Motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.52, duration: 0.4 }}
      className="grid grid-cols-2 gap-2.5"
    >
      <div className="card-surface oct-sm p-3.5 text-center">
        <div className="text-2xl font-black text-amber-400 tabular-nums">{wrapped.matchdayWins}</div>
        <div className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">
          Spieltagssiege
        </div>
      </div>
      <div className="card-surface oct-sm p-3.5 text-center">
        <div className="text-2xl font-black text-emerald-400 tabular-nums">{wrapped.matchdays1000Plus}</div>
        <div className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">
          1.000er-Spieltage
        </div>
      </div>
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 3: SPIELTAGE & ACHTERBAHNFAHRT (Interaktives Diagramm + Höhen/Tiefen)
// ============================================================================
const MatchdaysJourneySlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const maxPts = Math.max(1200, ...wrapped.matchdays.map((m) => m.points));
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={spielplanLogo}
        eyebrow="DEINE SPIELTAGE"
        color="#f59e0b"
        title="Zwischen Gala-Tag &amp; Krisensitzung."
      />

      {/* Best & Worst compact pair */}
      <div className="grid grid-cols-2 gap-2.5 my-3">
        <Motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.16, duration: 0.4 }}
          className="card-surface oct-md p-4"
          style={{ '--oct-bd': 'rgba(245, 158, 11, 0.5)' }}
        >
          <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-amber-400">
            <TrendingUp size={11} /> SAHNE-ST
          </div>
          <div className="text-3xl font-black text-white tabular-nums mt-1">
            {wrapped.bestMatchday ? formatPoints(wrapped.bestMatchday.points) : '—'}
          </div>
          <div className="text-[11px] font-bold text-amber-300/90 mt-0.5">
            Spieltag {wrapped.bestMatchday?.day ?? '—'}
          </div>
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.24, duration: 0.4 }}
          className="card-surface oct-md p-4"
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
        </Motion.div>
      </div>

      {/* Interactive Bar Chart */}
      <Motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.34, duration: 0.45 }}
        className="card-surface oct-box p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
          <span>Tippe auf einen Spieltag</span>
          {inspected && (
            <span className="text-white tabular-nums">
              ST {inspected.day}: <span className="text-amber-400">{formatPoints(inspected.points)} Pkt</span>
            </span>
          )}
        </div>

        <div className="flex items-end gap-1.5 h-[142px] pt-2">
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
                className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer"
                aria-label={`Spieltag ${m.day}: ${m.points} Punkte`}
              >
                <Motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: 0.36 + idx * 0.03, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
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
          <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
            <span className="text-[#8b92a5]">
              Platz #{inspected.rank ?? '—'} · Liga-Ø {formatPoints(inspected.leagueAvg)}
            </span>
            <span className="font-bold text-white truncate max-w-[165px]">
              {inspected.bestPlayer ? `★ ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : ''}
            </span>
          </div>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 5: DEIN #1 HINRUNDE-MVP (Wie Spotifys "#1 Top Song"!)
// ============================================================================
const MvpHeroSlide = ({ wrapped }) => {
  const mvp = wrapped.players.topPlayers?.[0] || null;
  const favClub = wrapped.players.favoriteClub;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEIN #1 HINRUNDE-MVP"
        color="#10b981"
        title="Keiner hat dich öfter gerettet."
      />

      {mvp ? (
        <Motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.18, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="my-auto card-surface oct-box p-6 text-center relative overflow-hidden"
          style={{
            background: 'linear-gradient(155deg, rgba(16,185,129,0.22), rgba(16,17,22,0.92))',
            '--oct-bd': 'rgba(16, 185, 129, 0.6)',
          }}
        >
          <div className="flex justify-center mb-4">
            <PlayerPortrait imagePath={mvp.imagePath} name={mvp.name} size={116} ringColor="rgba(16,185,129,0.85)" />
          </div>

          <div className="text-2xl sm:text-[28px] font-black text-white leading-tight">{mvp.name}</div>
          <div className="text-xs font-bold text-[#a1a8b8] mt-1">
            {mvp.teamName || 'Bundesliga'} · {mvp.starts} Startelf-Einsätze
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.08]">
            <div className="text-[48px] font-black text-emerald-400 leading-none tabular-nums">
              <CountUp to={mvp.totalPoints} duration={950} />
            </div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#a1a8b8] mt-1.5">
              PUNKTE FÜR DEIN TEAM · Ø {mvp.avgPoints} / ST
            </div>
          </div>
        </Motion.div>
      ) : (
        <div className="my-auto card-surface oct-box p-6 text-center text-sm text-[#8b92a5]">
          Keine Aufstellungsdaten gefunden.
        </div>
      )}

      {favClub && (
        <Motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.52, duration: 0.4 }}
          className="card-surface oct-sm px-4 py-3 flex items-center justify-between gap-2"
        >
          <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
            Dein Lieblings-Club
          </span>
          <span className="text-xs font-black text-white">
            {favClub.teamName} · {favClub.starts} Einsätze ({favClub.sharePct}%)
          </span>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 6: DEINE TOP 5 PUNKTEBRINGER (Spotify-Style Ranked List)
// ============================================================================
const Top5PlayersSlide = ({ wrapped }) => {
  const top5 = (wrapped.players.topPlayers || []).slice(0, 5);
  const topPts = Math.max(1, top5[0]?.totalPoints || 1);

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEINE TOP 5"
        color="#22d3ee"
        title="Das Rückgrat deiner Startelf."
      />

      <div className="space-y-2.5 my-auto py-2">
        {top5.map((p, idx) => {
          const widthPct = Math.max(18, Math.round((p.totalPoints / topPts) * 100));
          return (
            <Motion.div
              key={p.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.16 + idx * 0.09, duration: 0.38 }}
              className="card-surface oct-md px-3.5 py-2.5"
              style={idx === 0 ? { '--oct-bd': 'rgba(16, 185, 129, 0.5)' } : undefined}
            >
              <div className="flex items-center gap-3">
                <span className={`text-sm font-black w-5 tabular-nums ${idx === 0 ? 'text-emerald-400' : 'text-[#626978]'}`}>
                  #{idx + 1}
                </span>
                <PlayerPortrait imagePath={p.imagePath} name={p.name} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-black text-white truncate">{p.name}</span>
                    <span className={`text-sm font-black tabular-nums shrink-0 ${idx === 0 ? 'text-emerald-400' : 'text-white'}`}>
                      {formatPoints(p.totalPoints)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                    <Motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${widthPct}%` }}
                      transition={{ delay: 0.32 + idx * 0.09, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{ background: idx === 0 ? '#10b981' : '#22d3ee' }}
                    />
                  </div>
                </div>
              </div>
            </Motion.div>
          );
        })}
      </div>

      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.65, duration: 0.35 }}
        className="text-center text-[11px] font-bold text-[#a1a8b8]"
      >
        {wrapped.players.mvpMoments250 > 0
          ? `🔥 ${wrapped.players.mvpMoments250}× die 250-Punkte-MVP-Marke geknackt!`
          : wrapped.players.singleGameHero
            ? `Bestes Einzelspiel: ${wrapped.players.singleGameHero.lastName} mit ${wrapped.players.singleGameHero.points} Pkt (ST ${wrapped.players.singleGameHero.day})`
            : `${wrapped.players.uniquePlayersUsed} verschiedene Profis eingesetzt`}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 8: TRANSFER-HUSTLE – VOLUMEN & PROFIT (Entzerrt!)
// ============================================================================
const TransfersVolumeSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={advisorLogo}
        eyebrow="TRANSFERMARKT-BILANZ"
        color="#22d3ee"
        title="Dein Büro war der Kickbase-Markt."
      />

      <div className="space-y-3 my-auto">
        <Motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="card-surface oct-box p-6 text-center"
          style={{ '--oct-bd': 'rgba(34, 211, 238, 0.5)' }}
        >
          <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-400">
            TRANSAKTIONEN IN DER HINRUNDE
          </div>
          <div className="text-[58px] font-black text-white leading-none tabular-nums mt-2">
            <CountUp to={tr.totalCount} duration={950} />
          </div>
          <div className="text-xs font-bold text-[#a1a8b8] mt-2">
            {tr.buysCount} Käufe · {tr.sellsCount} Verkäufe
          </div>
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.34, duration: 0.45 }}
          className="card-surface oct-box p-5 text-center"
          style={{ '--oct-bd': profitPositive ? 'rgba(52,211,153,0.5)' : 'rgba(244,63,94,0.5)' }}
        >
          <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8b92a5]">
            GEWICHTETER TRADING-PROFIT
          </div>
          <div
            className={`text-[36px] sm:text-[40px] font-black leading-tight tabular-nums mt-1 ${
              profitPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {tr.weightedProfit != null ? formatMoneyShort(tr.weightedProfit, { signed: true }) : '—'}
          </div>
          {tr.profitLeagueRank && (
            <div className="text-xs font-bold text-white/90 mt-1">
              Platz {tr.profitLeagueRank} in {wrapped.leagueName}
            </div>
          )}
        </Motion.div>
      </div>

      {tr.peakHour && (
        <Motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.52, duration: 0.38 }}
          className="card-surface oct-sm px-4 py-3 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-cyan-400">
            <Clock size={13} /> Aktivste Zeit
          </span>
          <span className="text-xs font-black text-white">
            {tr.peakHour.window} · {tr.peakHour.title}
          </span>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 9: KÖNIGSTRANSFER & MARKTSTIL (Entzerrt!)
// ============================================================================
const TransfersKingSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={advisorLogo}
        eyebrow="DEIN KÖNIGSTRANSFER"
        color="#a855f7"
        title="Für ihn hast du am tiefsten gegriffen."
      />

      {tr.biggestBuy ? (
        <Motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.18, duration: 0.48 }}
          className="my-auto card-surface oct-box p-6 text-center"
          style={{
            background: 'linear-gradient(155deg, rgba(139,92,246,0.2), rgba(16,17,22,0.92))',
            '--oct-bd': 'rgba(139, 92, 246, 0.55)',
          }}
        >
          <div className="flex justify-center mb-4">
            <PlayerPortrait
              imagePath={tr.biggestBuy.imagePath}
              name={tr.biggestBuy.playerName}
              size={100}
              ringColor="rgba(168,85,247,0.75)"
            />
          </div>
          <div className="text-2xl font-black text-white">{tr.biggestBuy.playerName}</div>
          <div className="text-xs font-bold text-[#a1a8b8] mt-1">
            {tr.biggestBuy.dateLabel ? `Verpflichtet am ${tr.biggestBuy.dateLabel}` : 'Diese Hinrunde'}
            {tr.biggestBuy.partner ? ` · von ${tr.biggestBuy.partner}` : ''}
          </div>
          <div className="mt-4 pt-4 border-t border-white/[0.08]">
            <div className="text-[36px] font-black text-cyan-300 tabular-nums leading-none">
              {formatMoneyShort(tr.biggestBuy.price)}
            </div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8b92a5] mt-1.5">
              HÖCHSTE ABLÖSE
            </div>
          </div>
        </Motion.div>
      ) : (
        <div className="my-auto card-surface oct-box p-6 text-center text-sm text-[#8b92a5]">
          Keine Kaufdaten vorhanden.
        </div>
      )}

      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.44, duration: 0.4 }}
        className="space-y-2"
      >
        <div className="grid grid-cols-3 gap-2">
          <div className="card-surface oct-sm p-3 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.winRatePct != null ? `${tr.winRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Win-Rate</div>
          </div>
          <div className="card-surface oct-sm p-3 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.avgOverpayPct != null ? `${tr.avgOverpayPct > 0 ? '+' : ''}${tr.avgOverpayPct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Ø Overpay</div>
          </div>
          <div className="card-surface oct-sm p-3 text-center">
            <div className="text-lg font-black text-white tabular-nums">
              {tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
          </div>
        </div>

        {tr.favoriteTradePartner && (
          <div className="card-surface oct-sm px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-300">
              <ArrowLeftRight size={12} /> Lieblings-Partner
            </span>
            <span className="text-xs font-black text-white">
              {tr.favoriteTradePartner.name} ({tr.favoriteTradePartner.count} Deals)
            </span>
          </div>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 11: GLÜCK ODER KÖNNEN? (xP vs. REALITÄT – Entzerrt!)
// ============================================================================
const LuckVsSkillSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#34d399' : xp.verdict === 'unlucky' ? '#818cf8' : '#4ba6ff';
  const clamped = Math.max(-1400, Math.min(1400, xp.delta));
  const gaugePct = Math.round(((clamped + 1400) / 2800) * 84 + 8);

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={newsLogo}
        eyebrow="DIE xP-WAHRHEIT"
        color={accent}
        title={xp.verdictTitle}
      />

      <Motion.div
        initial={{ scale: 0.86, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.18, duration: 0.48 }}
        className="my-auto card-surface oct-box p-6 text-center"
        style={{ '--oct-bd': `${accent}66` }}
      >
        <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8b92a5] mb-2">
          DIFFERENZ ZU EXPECTED POINTS (xP)
        </div>
        <div
          className="text-[56px] sm:text-[62px] font-black leading-none tracking-tight tabular-nums"
          style={{ color: accent }}
        >
          <CountUp to={Math.abs(xp.delta)} prefix={isPositive ? '+' : '−'} duration={1050} />
        </div>
        <p className="text-xs sm:text-[13px] text-[#c4cad8] mt-3 leading-relaxed max-w-[290px] mx-auto">
          {xp.verdictSub}
        </p>

        {/* Animierte Waage */}
        <div className="mt-6">
          <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div className="absolute inset-y-0 left-1/2 w-[2px] bg-white/40 z-10" />
            <Motion.div
              initial={{ left: '50%' }}
              animate={{ left: `${gaugePct}%` }}
              transition={{ delay: 0.45, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 hex-beacon z-20"
              style={{ background: accent, boxShadow: `0 0 14px ${accent}` }}
            />
          </div>
          <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-[#626978] mt-2">
            <span>Pechvogel</span>
            <span>xP</span>
            <span>Überperformer</span>
          </div>
        </div>
      </Motion.div>

      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45, duration: 0.4 }}
        className="grid grid-cols-2 gap-2.5"
      >
        <div className="card-surface oct-sm p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Erwartet (xP)</div>
          <div className="text-xl font-black text-gray-200 tabular-nums mt-0.5">
            {formatPoints(xp.totalExpected)}
          </div>
        </div>
        <div className="card-surface oct-sm p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Tatsächlich</div>
          <div className="text-xl font-black text-white tabular-nums mt-0.5">
            {formatPoints(xp.totalActual)}
          </div>
        </div>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 12: POKAL-WEG (Signature Pokal Purple + pokal_logo.png)
// ============================================================================
const PokalSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={pokalLogo}
        eyebrow="DER POKAL-RUN"
        color="#c084fc"
        title={
          pokal.isChampion
            ? 'Du hast dir den Pokal geholt!'
            : pokal.isStillAlive
              ? `Du stehst im ${pokal.furthestRound}!`
              : pokal.participated
                ? `Endstation ${pokal.furthestRound}.`
                : 'Pokal-Pause diese Runde.'
        }
      />

      {pokal.participated ? (
        <div className="space-y-2.5 my-auto">
          {pokal.rounds.map((r, idx) => {
            const border = r.pending
              ? 'rgba(168, 85, 247, 0.65)'
              : r.won
                ? 'rgba(52, 211, 153, 0.45)'
                : 'rgba(244, 63, 94, 0.45)';
            return (
              <Motion.div
                key={r.key}
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.16 + idx * 0.1, duration: 0.38 }}
                className="card-surface oct-md p-3.5 flex items-center justify-between gap-3"
                style={{ '--oct-bd': border }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[9px] font-black uppercase tracking-widest text-purple-300">
                    {r.label} · ST {r.matchday}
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
                        {r.won ? (r.walkover ? 'Kampflos' : 'Sieg') : 'Aus'}
                      </div>
                    </>
                  )}
                </div>
              </Motion.div>
            );
          })}
        </div>
      ) : (
        <div className="card-surface oct-box p-6 text-center my-auto">
          <Trophy size={32} className="text-purple-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Pokal-Einsatz</div>
          <p className="text-xs text-[#8b92a5] mt-1">
            Nächste Saison greifst du im 250-Mio.-Arena-Modus an!
          </p>
        </div>
      )}

      <Motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.52, duration: 0.35 }}
        className="card-surface oct-sm px-4 py-3 text-[11px] text-[#c4b5fd] font-bold leading-snug"
        style={{ '--oct-bd': 'rgba(168,85,247,0.35)' }}
      >
        {pokal.closestWin
          ? `Nervenkrimi: Knappster Sieg mit nur +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}!`
          : pokal.highestScore
            ? `Pokal-Bestleistung: ${formatPoints(pokal.highestScore.myScore)} Pkt im ${pokal.highestScore.label}.`
            : 'Im Pokal winkt für Liga 2 & 3 sogar die Aufstiegs-Relegation!'}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 14: DEINE MANAGER-DNA / PERSONA
// ============================================================================
const PersonaSlide = ({ wrapped }) => {
  const { persona, pillars } = wrapped;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <img src={accountLogo} alt="" className="w-8 h-8 object-contain shrink-0" />
          <span
            className="oct-pill px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.22em]"
            style={{ background: `${persona.accent}26`, color: persona.accent, '--oct-bd': `${persona.accent}66` }}
          >
            {persona.badge}
          </span>
        </div>

        <Motion.h2
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.14, duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="text-[32px] sm:text-[36px] font-black text-white leading-[1.02] tracking-tight"
        >
          {persona.title}
        </Motion.h2>
        <Motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.26, duration: 0.4 }}
          className="text-xs sm:text-[13px] text-[#c7cddb] mt-2 leading-relaxed"
        >
          {persona.description}
        </Motion.p>
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.36, duration: 0.45 }}
        className="card-surface oct-box p-4 space-y-2.5 my-auto"
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5]">
          <span>Deine 6 Säulen</span>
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
                        p.leagueRank === 1 ? 'bg-amber-400/20 text-amber-300' : 'bg-white/[0.06] text-[#8b92a5]'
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
                  transition={{ delay: 0.44 + idx * 0.06, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{ background: isTop ? persona.accent : 'rgba(255,255,255,0.38)' }}
                />
              </div>
            </div>
          );
        })}
      </Motion.div>

      <Motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.56, duration: 0.35 }}
        className="flex flex-wrap gap-1.5 justify-center"
      >
        {persona.traits.map((t) => (
          <span
            key={t}
            className="oct-pill px-3 py-1 bg-white/[0.06] text-[10px] font-black uppercase tracking-wider text-white"
            style={{ '--oct-bd': `${persona.accent}55` }}
          >
            {t}
          </span>
        ))}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 15: METALLIC PRISM FIFA MANAGER KARTE (Das Finale!)
// ============================================================================
const RatingCardSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col items-center justify-between py-3 text-center">
    <div>
      <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] text-amber-400 mb-1">
        <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
        DEINE HINRUNDE-KARTE
      </div>
      <Motion.h2
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="text-[28px] sm:text-[32px] font-black text-white leading-tight tracking-tight"
      >
        Rating {wrapped.rating?.score ?? '—'} · {wrapped.rating?.level || 'Bewertet'}
      </Motion.h2>
    </div>

    {wrapped.rating ? (
      <Motion.div
        initial={{ opacity: 0, scale: 0.72, rotateY: -26 }}
        animate={{ opacity: 1, scale: 1, rotateY: 0 }}
        transition={{ delay: 0.16, duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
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
      className="text-xs text-[#b4bac9]"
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
// SLIDE 16: SHAREABLE WRAPPED SUMMARY POSTER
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
            <img src={archiveLogo} alt="" className="w-5 h-5 object-contain" />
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
      return <PointsHeroSlide wrapped={wrapped} />;
    case 'journey':
      return <MatchdaysJourneySlide wrapped={wrapped} />;

    case 'interlude_squad':
      return (
        <ChapterInterlude
          icon={kaderLogo}
          chapter="KAPITEL 02 · DEIN KADER"
          lines={['ABER EIN TEAM', 'GEWINNT MAN', 'NICHT ALLEIN.']}
          accent="#10b981"
          accentAlt="#22d3ee"
          variant="rings"
          teaser={`Du hast ${wrapped.players.uniquePlayersUsed} verschiedene Profis in deine Startelf gestellt. Einer stach heraus…`}
        />
      );
    case 'mvp':
      return <MvpHeroSlide wrapped={wrapped} />;
    case 'top5':
      return <Top5PlayersSlide wrapped={wrapped} />;

    case 'interlude_market':
      return (
        <ChapterInterlude
          icon={advisorLogo}
          chapter="KAPITEL 03 · TRANSFERMARKT"
          lines={['UND AM', 'TRANSFERMARKT?', 'DA WAR WAS LOS.']}
          accent="#22d3ee"
          accentAlt="#a855f7"
          variant="stripes"
          teaser="Zeit für den großen Kassensturz deiner Hinrunde…"
        />
      );
    case 'transfers_volume':
      return <TransfersVolumeSlide wrapped={wrapped} />;
    case 'transfers_king':
      return <TransfersKingSlide wrapped={wrapped} />;

    case 'interlude_xp':
      return (
        <ChapterInterlude
          icon={newsLogo}
          chapter="KAPITEL 04 · REALITÄTSCHECK"
          lines={['DIE GROSSE', 'FRAGE DER', 'HINRUNDE:', 'GLÜCK ODER KÖNNEN?']}
          accent="#818cf8"
          accentAlt="#c084fc"
          variant="pulse"
          teaser="Wir vergleichen deine echten Punkte mit den Expected Points (xP)…"
        />
      );
    case 'xp':
      return <LuckVsSkillSlide wrapped={wrapped} />;

    case 'pokal':
      return <PokalSlide wrapped={wrapped} />;

    case 'interlude_dna':
      return (
        <ChapterInterlude
          icon={accountLogo}
          chapter="FINALE · DEINE DNA"
          lines={['ALLES ZUSAMMEN', 'ERGIBT NUR', 'EINEN TYP:']}
          accent={wrapped.persona?.accent || '#ff5c3e'}
          accentAlt="#f4c542"
          variant="rings"
          teaser="Aus allen Spieltagen, Trades und xP-Daten entsteht dein Profil…"
        />
      );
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
