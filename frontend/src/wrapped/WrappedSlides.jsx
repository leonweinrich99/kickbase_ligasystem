import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Trophy,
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
import {
  KineticMarquee,
  HexPrismBurst,
  SunburstRays,
  FloatingFacets,
  LuckBalanceScale,
  ManagerDnaRadar,
  PosterCard,
} from './WrappedArt';

// ============================================================================
// Hilfskomponenten – 100% GPU-clean (nur transform + opacity, kein Flackern)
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

// Verspielter schraeger Sticker-Tag (Spotify-Wrapped-Look)
const StickerTag = ({ children, bg = '#ff5c3e', color = '#ffffff', rotate = -3, delay = 0.2, className = '' }) => (
  <Motion.span
    initial={{ opacity: 0, scale: 0.7, rotate: rotate - 8 }}
    animate={{ opacity: 1, scale: 1, rotate }}
    transition={{ type: 'spring', stiffness: 280, damping: 18, delay }}
    className={`inline-block px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-[0.18em] shadow-lg ${className}`}
    style={{ background: bg, color }}
  >
    {children}
  </Motion.span>
);

const SlideHeader = ({ icon, eyebrow, color, title }) => (
  <div className="flex items-start gap-3 relative z-10">
    {icon && (
      <Motion.img
        src={icon}
        alt=""
        initial={{ opacity: 0, scale: 0.65, rotate: -14 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="w-11 h-11 object-contain shrink-0 mt-0.5"
      />
    )}
    <div className="min-w-0 flex-1">
      <Motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-[10px] font-black uppercase tracking-[0.22em] mb-1"
        style={{ color: color || '#8b92a5' }}
      >
        {eyebrow}
      </Motion.div>
      <Motion.h2
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="text-[25px] sm:text-[29px] font-black text-white leading-[1.05] tracking-tight"
      >
        {title}
      </Motion.h2>
    </div>
  </div>
);

const PlayerPortrait = ({ imagePath, name, size = 56, ringColor = 'rgba(255,255,255,0.22)' }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className="rounded-2xl overflow-hidden bg-[#1a1c26] flex items-center justify-center shrink-0 shadow-xl"
      style={{
        width: size,
        height: size,
        border: `2px solid ${ringColor}`,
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

const getHourJoke = (hour) => {
  if (hour == null) return 'Immer ein Auge auf dem Transfermarkt.';
  if (hour === 22 || hour === 23) return 'Pünktlich zum 22-Uhr-Update — Schlaf wird überbewertet.';
  if (hour >= 0 && hour <= 5) return 'Wenn normale Menschen schlafen, bietest du.';
  if (hour >= 6 && hour <= 9) return 'Erster Kaffee, erstes Gebot — Profi-Routine.';
  if (hour >= 10 && hour <= 14) return 'Zwischen Terminen kurz mal die Liga ausstechen.';
  if (hour >= 15 && hour <= 18) return 'Feierabend? Nein, Transfer-Prime-Time!';
  return 'Abends auf der Couch wird der Kader gebaut.';
};

// ============================================================================
// KÜNSTLERISCHE SPOTIFY-WRAPPED-ZWISCHENSEITE (CHAPTER INTERLUDE)
// ============================================================================
const ChapterInterlude = ({ icon, chapter, marqueeText, lines, accent, accentAlt, teaser, styleMode = 'burst' }) => (
  <div className="h-full relative flex flex-col items-center justify-center text-center px-3 overflow-hidden">
    {/* Kinetische Marquee-Bänder im Hintergrund */}
    <div className="absolute inset-x-[-24%] top-[10%] pointer-events-none">
      <KineticMarquee text={marqueeText} color={accent} opacity={0.11} speed={20} angle={-7} />
    </div>
    <div className="absolute inset-x-[-24%] bottom-[12%] pointer-events-none">
      <KineticMarquee text={marqueeText} color={accentAlt || '#ffffff'} opacity={0.08} speed={24} reverse angle={-7} />
    </div>

    <FloatingFacets color={accent} colorAlt={accentAlt || '#ffffff'} />

    {/* Zentrales Vektor-Motiv */}
    <div className="relative z-10 flex items-center justify-center mb-5">
      <div className="absolute">
        {styleMode === 'sunburst' ? (
          <SunburstRays color={accent} size={260} />
        ) : (
          <HexPrismBurst color={accent} colorAlt={accentAlt || '#ffffff'} size={210} />
        )}
      </div>
      <Motion.div
        initial={{ scale: 0.35, opacity: 0, rotate: -18 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 250, damping: 16, delay: 0.08 }}
        className="relative z-10 w-24 h-24 rounded-3xl flex items-center justify-center p-3"
        style={{
          background: 'rgba(12, 13, 19, 0.86)',
          border: `2px solid ${accent}88`,
          boxShadow: `0 18px 42px -12px ${accent}77`,
        }}
      >
        <img src={icon} alt="" className="w-16 h-16 object-contain" />
      </Motion.div>
    </div>

    <Motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.16, duration: 0.35 }}
      className="relative z-10 text-[10px] font-black uppercase tracking-[0.26em] mb-3.5"
      style={{ color: accent }}
    >
      {chapter}
    </Motion.div>

    {/* Staggered Poster-Typografie */}
    <div className="relative z-10 space-y-1.5">
      {lines.map((line, idx) => {
        const isLast = idx === lines.length - 1;
        return (
          <Motion.div
            key={line}
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.22 + idx * 0.14, duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
            className="flex justify-center"
          >
            {isLast ? (
              <span
                className="inline-block px-4 py-1.5 rounded-xl text-[26px] sm:text-[31px] font-black uppercase leading-none tracking-tight text-black shadow-xl"
                style={{
                  background: `linear-gradient(115deg, ${accent}, ${accentAlt || accent})`,
                  transform: 'rotate(-1.8deg)',
                }}
              >
                {line}
              </span>
            ) : (
              <span className="text-[32px] sm:text-[38px] font-black uppercase leading-[0.98] tracking-tight text-white">
                {line}
              </span>
            )}
          </Motion.div>
        );
      })}
    </div>

    {teaser && (
      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7, duration: 0.38 }}
        className="relative z-10 mt-6 text-xs sm:text-[13px] font-semibold text-[#c9d0df] max-w-[275px] leading-relaxed"
      >
        {teaser}
      </Motion.p>
    )}
  </div>
);

// ============================================================================
// SLIDE 1: INTRO – Künstlerisches Spotify-Wrapped-Poster-Opening!
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col items-center justify-center text-center px-3 overflow-hidden">
    {/* Kinetisches Hintergrund-Marquee */}
    <div className="absolute inset-x-[-24%] top-[8%] pointer-events-none">
      <KineticMarquee
        text={`HINRUNDE 26/27 · ${wrapped.leagueName} · KICKBASE`}
        color={wrapped.leagueColor}
        opacity={0.12}
        speed={22}
        angle={-6}
      />
    </div>
    <div className="absolute inset-x-[-24%] bottom-[8%] pointer-events-none">
      <KineticMarquee
        text={`${wrapped.name} · WRAPPED · ST 1–${wrapped.latestMatchday}`}
        color="#ff5c3e"
        opacity={0.09}
        speed={26}
        reverse
        angle={-6}
      />
    </div>

    {/* Riesiges 26/27 Poster-Wasserzeichen */}
    <Motion.div
      initial={{ opacity: 0, scale: 1.15 }}
      animate={{ opacity: 0.06, scale: 1 }}
      transition={{ duration: 0.9, ease: 'easeOut' }}
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
    >
      <span className="text-[165px] font-black tracking-tighter text-white leading-none">26</span>
    </Motion.div>

    <FloatingFacets color={wrapped.leagueColor} colorAlt="#ff5c3e" />

    {/* Avatar im rotierenden SVG-Hexagon-Prism */}
    <div className="relative z-10 flex items-center justify-center mb-6">
      <div className="absolute">
        <HexPrismBurst color={wrapped.leagueColor} colorAlt="#ff5c3e" size={210} />
      </div>
      <Motion.div
        initial={{ scale: 0.4, opacity: 0, rotate: -14 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.12 }}
        className="relative z-10"
      >
        <ManagerAvatar name={wrapped.name} size={112} ringColor={wrapped.leagueColor} ringWidth={2.5} />
      </Motion.div>
      {/* Kleines schraeges Brand-Icon-Badge am Avatar */}
      <Motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 8 }}
        transition={{ type: 'spring', stiffness: 300, damping: 16, delay: 0.35 }}
        className="absolute -bottom-2 -right-2 z-20 w-10 h-10 rounded-xl bg-[#0e0f15] border-2 flex items-center justify-center p-1.5 shadow-xl"
        style={{ borderColor: wrapped.leagueColor }}
      >
        <img src={ligaLogo} alt="" className="w-full h-full object-contain" />
      </Motion.div>
    </div>

    <StickerTag bg={wrapped.leagueColor} color="#06101d" rotate={-2.5} delay={0.28} className="relative z-10 mb-3">
      {wrapped.leagueName} · ST 1–{wrapped.latestMatchday}
    </StickerTag>

    <Motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.38, duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10"
    >
      <div className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.9] tracking-tight text-white">
        DEINE
      </div>
      <div className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.92] tracking-tight text-white">
        HINRUNDE
      </div>
      <Motion.div
        initial={{ opacity: 0, scale: 0.82, rotate: -4 }}
        animate={{ opacity: 1, scale: 1, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 240, damping: 16, delay: 0.54 }}
        className="inline-block mt-2 px-5 py-1.5 rounded-xl bg-[#ff5c3e] text-white text-[34px] sm:text-[38px] font-black uppercase leading-none tracking-tight shadow-[0_14px_34px_-10px_rgba(255,92,62,0.9)]"
      >
        WRAPPED
      </Motion.div>
    </Motion.div>

    <Motion.p
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.72, duration: 0.4 }}
      className="relative z-10 mt-5 text-sm font-medium text-[#c9d0df] max-w-[270px] leading-relaxed"
    >
      Schnall dich an, <span className="text-white font-black">{wrapped.name}</span>.
      Deine Saison-Story startet jetzt.
    </Motion.p>
  </div>
);

// ============================================================================
// SLIDE 2: DEINE GESAMTPUNKTE – Bold Typo Poster
// ============================================================================
const PointsHeroSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-3 overflow-hidden">
    <FloatingFacets color={wrapped.leagueColor} colorAlt="#f4c542" />

    <SlideHeader
      icon={ligaLogo}
      eyebrow="KAPITEL 01 · DEINE PUNKTE"
      color={wrapped.leagueColor}
      title="So viel Zählbares hast du abgeräumt."
    />

    {/* Zentraler Hero-Zähler mit SVG-Hexagon-Halo */}
    <div className="relative my-auto flex flex-col items-center justify-center text-center py-4">
      <div className="absolute pointer-events-none opacity-85">
        <HexPrismBurst color={wrapped.leagueColor} colorAlt="#ffffff" size={265} />
      </div>

      <Motion.div
        initial={{ scale: 0.75, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.16, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10"
      >
        <div
          className="text-[66px] sm:text-[74px] font-black leading-none tracking-tighter drop-shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
          style={{ color: wrapped.leagueColor }}
        >
          <CountUp to={wrapped.points} duration={1100} />
        </div>
        <div className="text-xs font-black uppercase tracking-[0.26em] text-white mt-2">
          PUNKTE IN {wrapped.matchdaysCount} SPIELTAGEN
        </div>
        <div className="text-xs font-bold text-[#a1a8b8] mt-1">
          Das sind Ø {formatPoints(wrapped.avgPoints)} Punkte jedes Wochenende
        </div>
      </Motion.div>

      <div className="relative z-10 mt-6 flex items-center justify-center gap-2 flex-wrap">
        <StickerTag bg={wrapped.leagueColor} color="#06101d" rotate={-2} delay={0.42}>
          Platz {wrapped.rank} in {wrapped.leagueName}
        </StickerTag>
        <StickerTag bg="#1b1d27" color="#ffffff" rotate={2} delay={0.5} className="border border-white/15">
          Top {wrapped.topPercent}% gesamt
        </StickerTag>
      </div>
    </div>

    {/* Zwei verspielte Bottom-Stats */}
    <Motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.56, duration: 0.4 }}
      className="relative z-10 grid grid-cols-2 gap-2.5"
    >
      <PosterCard border="rgba(245,158,11,0.45)" className="p-3.5 text-center">
        <div className="text-2xl font-black text-amber-400 tabular-nums">{wrapped.matchdayWins}×</div>
        <div className="text-[10px] font-black uppercase tracking-widest text-[#9aa1b3] mt-0.5">
          Spieltagssieger
        </div>
      </PosterCard>
      <PosterCard border="rgba(16,185,129,0.45)" className="p-3.5 text-center">
        <div className="text-2xl font-black text-emerald-400 tabular-nums">{wrapped.matchdays1000Plus}×</div>
        <div className="text-[10px] font-black uppercase tracking-widest text-[#9aa1b3] mt-0.5">
          1.000+ geknackt
        </div>
      </PosterCard>
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 3: SPIELTAGE – Interaktive Equalizer-Skyline
// ============================================================================
const MatchdaysJourneySlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const maxPts = Math.max(1200, ...wrapped.matchdays.map((m) => m.points));
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={spielplanLogo}
        eyebrow="DEINE ACHTERBAHN"
        color="#f59e0b"
        title="Zwischen Gala-Abend &amp; Krisensitzung."
      />

      {/* Verspielte Sticker-Karten für Best & Worst */}
      <div className="grid grid-cols-2 gap-2.5 my-2">
        <Motion.div
          initial={{ opacity: 0, y: 14, rotate: -1.5 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          transition={{ delay: 0.16, duration: 0.42 }}
        >
          <PosterCard border="rgba(245,158,11,0.55)" bg="rgba(245,158,11,0.12)" className="p-3.5">
            <span className="inline-block px-2 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black uppercase tracking-widest">
              GALA-TAG
            </span>
            <div className="text-3xl font-black text-white tabular-nums mt-1.5">
              {wrapped.bestMatchday ? formatPoints(wrapped.bestMatchday.points) : '—'}
            </div>
            <div className="text-[11px] font-bold text-amber-300 mt-0.5">
              Spieltag {wrapped.bestMatchday?.day ?? '—'}
            </div>
          </PosterCard>
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, y: 14, rotate: 1.5 }}
          animate={{ opacity: 1, y: 0, rotate: 1 }}
          transition={{ delay: 0.24, duration: 0.42 }}
        >
          <PosterCard border="rgba(244,63,94,0.55)" bg="rgba(244,63,94,0.12)" className="p-3.5">
            <span className="inline-block px-2 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black uppercase tracking-widest">
              AUTSCH
            </span>
            <div className="text-3xl font-black text-white tabular-nums mt-1.5">
              {wrapped.worstMatchday ? formatPoints(wrapped.worstMatchday.points) : '—'}
            </div>
            <div className="text-[11px] font-bold text-rose-300 mt-0.5">
              Spieltag {wrapped.worstMatchday?.day ?? '—'}
            </div>
          </PosterCard>
        </Motion.div>
      </div>

      {/* Interaktive Equalizer-Skyline */}
      <Motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.34, duration: 0.42 }}
        onClick={(e) => e.stopPropagation()}
      >
        <PosterCard className="p-4">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
            <span>Tippe auf einen Spieltag</span>
            {inspected && (
              <span className="text-white tabular-nums">
                ST {inspected.day}: <span className="text-amber-400">{formatPoints(inspected.points)}</span>
              </span>
            )}
          </div>

          <div className="flex items-end gap-1.5 h-[138px] pt-2">
            {wrapped.matchdays.map((m, idx) => {
              const pct = Math.max(10, Math.min(100, Math.round((Math.max(0, m.points) / maxPts) * 100)));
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
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer"
                  aria-label={`Spieltag ${m.day}: ${m.points} Punkte`}
                >
                  <Motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: 0.36 + idx * 0.03, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      height: `${pct}%`,
                      transformOrigin: 'bottom',
                      background: `linear-gradient(180deg, ${barColor}, ${barColor}55)`,
                      opacity: isSel ? 1 : 0.68,
                    }}
                    className="w-full rounded-t-md relative overflow-hidden"
                  >
                    <div
                      className="h-[3px] w-full"
                      style={{ background: isSel ? '#ffffff' : barColor }}
                    />
                  </Motion.div>
                  <span className={`text-[9px] font-black tabular-nums ${isSel ? 'text-white' : 'text-[#626978]'}`}>
                    {m.day}
                  </span>
                </button>
              );
            })}
          </div>

          {inspected && (
            <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
              <span className="text-[#9aa1b3]">
                Platz #{inspected.rank ?? '—'} · Ø Liga {formatPoints(inspected.leagueAvg)}
              </span>
              <span className="font-black text-white truncate max-w-[165px]">
                {inspected.bestPlayer ? `★ ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : ''}
              </span>
            </div>
          )}
        </PosterCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 5: DEIN #1 HINRUNDE-MVP – Magazin-Cover-Spotlight!
// ============================================================================
const MvpHeroSlide = ({ wrapped }) => {
  const mvp = wrapped.players.topPlayers?.[0] || null;
  const favClub = wrapped.players.favoriteClub;

  return (
    <div className="h-full relative flex flex-col justify-between py-3 overflow-hidden">
      {/* Riesiges "#1" Wasserzeichen */}
      <div aria-hidden="true" className="absolute right-[-10px] top-[14%] pointer-events-none select-none opacity-[0.06]">
        <span className="text-[170px] font-black text-emerald-400 leading-none">#1</span>
      </div>

      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEIN #1 HINRUNDE-MVP"
        color="#10b981"
        title="Keiner hat dich öfter getragen."
      />

      {mvp ? (
        <div className="relative my-auto flex flex-col items-center text-center py-2">
          <div className="absolute pointer-events-none">
            <SunburstRays color="#10b981" size={300} />
          </div>

          <Motion.div
            initial={{ scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.16 }}
            className="relative z-10 mb-3"
          >
            <PlayerPortrait imagePath={mvp.imagePath} name={mvp.name} size={132} ringColor="#10b981" />
            <StickerTag
              bg="#10b981"
              color="#041c13"
              rotate={-6}
              delay={0.4}
              className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap"
            >
              {mvp.starts}× STARTELF
            </StickerTag>
          </Motion.div>

          <Motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.4 }}
            className="relative z-10 mt-3"
          >
            <div className="text-[28px] sm:text-[32px] font-black text-white leading-tight">{mvp.name}</div>
            <div className="text-xs font-bold text-[#a1a8b8] mt-0.5">{mvp.teamName || 'Bundesliga'}</div>
            <div className="text-[52px] font-black text-emerald-400 leading-none tabular-nums mt-3">
              <CountUp to={mvp.totalPoints} duration={950} />
            </div>
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-white/80 mt-1">
              PUNKTE · Ø {mvp.avgPoints} PRO EINSATZ
            </div>
          </Motion.div>
        </div>
      ) : (
        <PosterCard className="my-auto p-6 text-center text-sm text-[#8b92a5]">
          Keine Aufstellungsdaten gefunden.
        </PosterCard>
      )}

      {favClub && (
        <Motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.54, duration: 0.38 }}
          className="relative z-10"
        >
          <PosterCard border="rgba(34,211,238,0.4)" className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              Quasi Co-Trainer bei
            </span>
            <span className="text-xs font-black text-white">
              {favClub.teamName} ({favClub.sharePct}% deiner Elf)
            </span>
          </PosterCard>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 6: DEINE TOP 5 – Spotify-Wrapped-Style Ranked Poster
// ============================================================================
const Top5PlayersSlide = ({ wrapped }) => {
  const top5 = (wrapped.players.topPlayers || []).slice(0, 5);
  const topPts = Math.max(1, top5[0]?.totalPoints || 1);
  const rankColors = ['#10b981', '#22d3ee', '#4ba6ff', '#a855f7', '#ff5c3e'];

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEINE TOP 5"
        color="#22d3ee"
        title="Die Hall of Fame deiner Hinrunde."
      />

      <div className="space-y-2.5 my-auto py-1">
        {top5.map((p, idx) => {
          const widthPct = Math.max(20, Math.round((p.totalPoints / topPts) * 100));
          const col = rankColors[idx] || '#22d3ee';
          return (
            <Motion.div
              key={p.id}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.14 + idx * 0.08, duration: 0.36 }}
            >
              <PosterCard border={idx === 0 ? `${col}77` : 'rgba(255,255,255,0.1)'} className="px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className="text-lg font-black w-7 tabular-nums leading-none"
                    style={{ color: col }}
                  >
                    0{idx + 1}
                  </span>
                  <PlayerPortrait imagePath={p.imagePath} name={p.name} size={38} ringColor={`${col}88`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-black text-white truncate">{p.name}</span>
                      <span className="text-sm font-black tabular-nums shrink-0" style={{ color: idx === 0 ? col : '#ffffff' }}>
                        {formatPoints(p.totalPoints)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                      <Motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.28 + idx * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full origin-left"
                        style={{ width: `${widthPct}%`, background: col }}
                      />
                    </div>
                  </div>
                </div>
              </PosterCard>
            </Motion.div>
          );
        })}
      </div>

      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.35 }}
        className="text-center text-[11px] font-bold text-[#c4cad8]"
      >
        {wrapped.players.mvpMoments250 > 0
          ? `🔥 ${wrapped.players.mvpMoments250}× die 250-Punkte-MVP-Regel ausgelöst!`
          : wrapped.players.singleGameHero
            ? `Einzelspiel-Rekord: ${wrapped.players.singleGameHero.lastName} mit ${wrapped.players.singleGameHero.points} Pkt (ST ${wrapped.players.singleGameHero.day})`
            : `${wrapped.players.uniquePlayersUsed} verschiedene Profis eingesetzt`}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 8: TRANSFER-HUSTLE – VOLUMEN & PROFIT (Playful Stock-Poster!)
// ============================================================================
const TransfersVolumeSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;

  return (
    <div className="h-full relative flex flex-col justify-between py-3 overflow-hidden">
      <FloatingFacets color="#22d3ee" colorAlt="#10b981" />

      <SlideHeader
        icon={advisorLogo}
        eyebrow="KASSENSTURZ"
        color="#22d3ee"
        title="Dein Handy hatte keine Pause."
      />

      <div className="space-y-3 my-auto relative z-10">
        <Motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="text-center py-3"
        >
          <div className="text-[64px] font-black text-white leading-none tabular-nums">
            <CountUp to={tr.totalCount} duration={950} />
          </div>
          <div className="text-xs font-black uppercase tracking-[0.22em] text-cyan-400 mt-1.5">
            DEALS ({tr.buysCount} KÄUFE · {tr.sellsCount} VERKÄUFE)
          </div>
        </Motion.div>

        <Motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.34, duration: 0.45 }}
        >
          <PosterCard
            border={profitPositive ? 'rgba(52,211,153,0.55)' : 'rgba(244,63,94,0.55)'}
            bg={profitPositive ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)'}
            className="p-5 text-center"
          >
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#c4cad8]">
              TRADING-PROFIT
            </div>
            <div
              className={`text-[38px] sm:text-[42px] font-black leading-tight tabular-nums mt-1 ${
                profitPositive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {tr.weightedProfit != null ? formatMoneyShort(tr.weightedProfit, { signed: true }) : '—'}
            </div>
            {tr.profitLeagueRank && (
              <StickerTag
                bg={profitPositive ? '#10b981' : '#f43f5e'}
                color={profitPositive ? '#041c13' : '#ffffff'}
                rotate={-1.5}
                delay={0.5}
                className="mt-2"
              >
                Platz {tr.profitLeagueRank} in {wrapped.leagueName}
              </StickerTag>
            )}
          </PosterCard>
        </Motion.div>
      </div>

      {tr.peakHour && (
        <Motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.56, duration: 0.38 }}
          className="relative z-10"
        >
          <PosterCard border="rgba(34,211,238,0.38)" className="p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-cyan-400">
                <Clock size={13} /> Peak-Stunde: {tr.peakHour.window}
              </span>
              <span className="text-[10px] font-black text-white uppercase">{tr.peakHour.title}</span>
            </div>
            <p className="text-[11px] text-[#b4bac9] mt-1">{getHourJoke(tr.peakHour.hour)}</p>
          </PosterCard>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 9: KÖNIGSTRANSFER – Mit knalligem "REKORD-DEAL"-Stempel!
// ============================================================================
const TransfersKingSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={advisorLogo}
        eyebrow="DEIN KÖNIGSTRANSFER"
        color="#c084fc"
        title="Für ihn wurde das Konto geplündert."
      />

      {tr.biggestBuy ? (
        <Motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="my-auto relative"
        >
          <PosterCard
            border="rgba(168,85,247,0.58)"
            bg="linear-gradient(155deg, rgba(139,92,246,0.22), rgba(14,15,22,0.92))"
            className="p-6 text-center relative overflow-visible"
          >
            {/* Knalliger springender Stempel oben rechts */}
            <Motion.div
              initial={{ scale: 2.1, opacity: 0, rotate: 18 }}
              animate={{ scale: 1, opacity: 1, rotate: 8 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.45 }}
              className="absolute -top-3 -right-2 px-3 py-1 rounded-lg bg-[#ff5c3e] text-white text-[9px] font-black uppercase tracking-[0.2em] shadow-xl"
            >
              REKORD-DEAL
            </Motion.div>

            <div className="flex justify-center mb-3.5">
              <PlayerPortrait
                imagePath={tr.biggestBuy.imagePath}
                name={tr.biggestBuy.playerName}
                size={104}
                ringColor="#a855f7"
              />
            </div>

            <div className="text-2xl font-black text-white">{tr.biggestBuy.playerName}</div>
            <div className="text-xs font-bold text-[#a1a8b8] mt-0.5">
              {tr.biggestBuy.dateLabel ? `Am ${tr.biggestBuy.dateLabel}` : 'Diese Hinrunde'}
              {tr.biggestBuy.partner ? ` · abgekauft von ${tr.biggestBuy.partner}` : ''}
            </div>

            <div className="mt-4 pt-4 border-t border-white/[0.08]">
              <div className="text-[36px] font-black text-cyan-300 tabular-nums leading-none">
                {formatMoneyShort(tr.biggestBuy.price)}
              </div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#8b92a5] mt-1">
                HÖCHSTE ABLÖSE
              </div>
            </div>
          </PosterCard>
        </Motion.div>
      ) : (
        <PosterCard className="my-auto p-6 text-center text-sm text-[#8b92a5]">
          Keine Kaufdaten vorhanden.
        </PosterCard>
      )}

      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, duration: 0.4 }}
        className="space-y-2"
      >
        <div className="grid grid-cols-3 gap-2">
          <PosterCard className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.winRatePct != null ? `${tr.winRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Win-Rate</div>
          </PosterCard>
          <PosterCard className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.avgOverpayPct != null ? `${tr.avgOverpayPct > 0 ? '+' : ''}${tr.avgOverpayPct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Ø Overpay</div>
          </PosterCard>
          <PosterCard className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
          </PosterCard>
        </div>

        {tr.favoriteTradePartner && (
          <PosterCard border="rgba(168,85,247,0.4)" className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-300">
              <ArrowLeftRight size={12} /> Beste Geschäftsfreunde
            </span>
            <span className="text-xs font-black text-white">
              {tr.favoriteTradePartner.name} ({tr.favoriteTradePartner.count} Deals)
            </span>
          </PosterCard>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 11: GLÜCK ODER KÖNNEN? – Mit verspielter kippender SVG-Waage!
// ============================================================================
const LuckVsSkillSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#34d399' : xp.verdict === 'unlucky' ? '#818cf8' : '#4ba6ff';
  const cheekyNote =
    xp.delta >= 400
      ? 'Der Fußballgott hat definitiv deine Handynummer.'
      : xp.delta <= -400
        ? 'Statistisch gesehen schuldet dir die Bundesliga Punkte.'
        : 'Genau im Gleichgewicht — weder Geschenk noch Fluch.';

  return (
    <div className="h-full flex flex-col justify-between py-3">
      <SlideHeader
        icon={newsLogo}
        eyebrow="DIE xP-WAHRHEIT"
        color={accent}
        title={xp.verdictTitle}
      />

      <div className="my-auto text-center">
        <Motion.div
          initial={{ scale: 0.84, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.16, duration: 0.45 }}
        >
          <div
            className="text-[58px] sm:text-[64px] font-black leading-none tracking-tight tabular-nums"
            style={{ color: accent }}
          >
            <CountUp to={Math.abs(xp.delta)} prefix={isPositive ? '+' : '−'} duration={1050} />
          </div>
          <div className="text-[10px] font-black uppercase tracking-[0.22em] text-white/80 mt-1.5">
            PUNKTE VS. EXPECTED POINTS (xP)
          </div>
        </Motion.div>

        {/* Animierte kippende SVG-Waage */}
        <div className="my-4">
          <LuckBalanceScale delta={xp.delta} accent={accent} />
        </div>

        <Motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.48, duration: 0.4 }}
          className="text-xs sm:text-[13px] font-semibold text-[#c9d0df] max-w-[280px] mx-auto leading-relaxed"
        >
          {cheekyNote}
        </Motion.p>
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.52, duration: 0.4 }}
        className="grid grid-cols-2 gap-2.5"
      >
        <PosterCard className="p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Erwartet (xP)</div>
          <div className="text-xl font-black text-gray-200 tabular-nums mt-0.5">
            {formatPoints(xp.totalExpected)}
          </div>
        </PosterCard>
        <PosterCard border={`${accent}55`} className="p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Tatsächlich</div>
          <div className="text-xl font-black text-white tabular-nums mt-0.5">
            {formatPoints(xp.totalActual)}
          </div>
        </PosterCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 12: POKAL-WEG (Pokal Purple Arena)
// ============================================================================
const PokalSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;

  return (
    <div className="h-full relative flex flex-col justify-between py-3 overflow-hidden">
      <FloatingFacets color="#a855f7" colorAlt="#f4c542" />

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
        <div className="space-y-2.5 my-auto relative z-10">
          {pokal.rounds.map((r, idx) => {
            const border = r.pending
              ? 'rgba(192, 132, 252, 0.7)'
              : r.won
                ? 'rgba(52, 211, 153, 0.5)'
                : 'rgba(244, 63, 94, 0.5)';
            return (
              <Motion.div
                key={r.key}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.16 + idx * 0.1, duration: 0.36 }}
              >
                <PosterCard border={border} className="p-3.5 flex items-center justify-between gap-3">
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
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-500/25 text-purple-200 text-[10px] font-black uppercase tracking-wider">
                        Steht an!
                      </span>
                    ) : r.isBye ? (
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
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
                </PosterCard>
              </Motion.div>
            );
          })}
        </div>
      ) : (
        <PosterCard border="rgba(168,85,247,0.45)" className="p-6 text-center my-auto relative z-10">
          <Trophy size={32} className="text-purple-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Pokal-Einsatz</div>
          <p className="text-xs text-[#8b92a5] mt-1">
            Nächste Saison greifst du im 250-Mio.-Arena-Modus an!
          </p>
        </PosterCard>
      )}

      <Motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.35 }}
        className="relative z-10"
      >
        <PosterCard border="rgba(168,85,247,0.4)" bg="rgba(168,85,247,0.12)" className="px-4 py-3 text-[11px] text-purple-200 font-bold leading-snug">
          {pokal.closestWin
            ? `Nervenkrimi: Knappster Sieg mit nur +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}!`
            : pokal.highestScore
              ? `Pokal-Bestleistung: ${formatPoints(pokal.highestScore.myScore)} Pkt im ${pokal.highestScore.label}.`
              : 'Im Pokal winkt für Liga 2 & 3 sogar die Aufstiegs-Relegation!'}
        </PosterCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 14: DEINE MANAGER-DNA – Mit animiertem 6-Achsen-Hexagon-Radar!
// ============================================================================
const PersonaSlide = ({ wrapped }) => {
  const { persona, pillars } = wrapped;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <img src={accountLogo} alt="" className="w-7 h-7 object-contain" />
          <StickerTag bg={persona.accent} color="#06101d" rotate={-2} delay={0.1}>
            {persona.badge}
          </StickerTag>
        </div>

        <Motion.h2
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.16, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="text-[30px] sm:text-[34px] font-black text-white leading-[1.02] tracking-tight"
        >
          {persona.title}
        </Motion.h2>
        <Motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.28, duration: 0.4 }}
          className="text-xs text-[#c7cddb] mt-1.5 leading-relaxed max-w-[310px] mx-auto"
        >
          {persona.description}
        </Motion.p>
      </div>

      {/* Animierter 6-Achsen Hexagon-Radar */}
      <div className="my-auto py-1">
        <ManagerDnaRadar pillars={pillars} accent={persona.accent} />
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.56, duration: 0.35 }}
        className="flex flex-wrap gap-1.5 justify-center"
      >
        {persona.traits.map((t) => (
          <span
            key={t}
            className="px-3 py-1 rounded-full bg-white/[0.07] text-[10px] font-black uppercase tracking-wider text-white"
            style={{ border: `1px solid ${persona.accent}66` }}
          >
            {t}
          </span>
        ))}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 15: METALLIC PRISM FIFA MANAGER KARTE (Ohne glitchy rotateY!)
// ============================================================================
const RatingCardSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col items-center justify-between py-2 text-center overflow-hidden">
    <div className="relative z-10">
      <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] text-amber-400 mb-1">
        <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
        DEINE HINRUNDE-KARTE
      </div>
      <Motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38 }}
        className="text-[26px] sm:text-[30px] font-black text-white leading-tight tracking-tight"
      >
        Rating {wrapped.rating?.score ?? '—'} · {wrapped.rating?.level || 'Bewertet'}
      </Motion.h2>
    </div>

    <div className="relative my-auto flex items-center justify-center w-full">
      <div className="absolute pointer-events-none">
        <SunburstRays color="#f4c542" size={340} />
      </div>
      {wrapped.rating ? (
        <Motion.div
          initial={{ opacity: 0, scale: 0.8, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 18, delay: 0.14 }}
          className="relative z-10 w-full max-w-[265px] sm:max-w-[285px] mx-auto"
        >
          <FifaManagerCard rating={wrapped.rating} />
        </Motion.div>
      ) : (
        <PosterCard className="p-6 relative z-10">
          <Shield size={36} className="text-amber-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Rating berechnet</div>
        </PosterCard>
      )}
    </div>

    <Motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.35 }}
      className="relative z-10 text-xs text-[#c4cad8]"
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
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <PosterCard
          border={`${wrapped.leagueColor}88`}
          bg={`linear-gradient(155deg, ${wrapped.leagueColor}26 0%, rgba(14,15,21,0.96) 46%, ${wrapped.persona.accent}20 100%)`}
          className="p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <img src={archiveLogo} alt="" className="w-5 h-5 object-contain" />
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#b4bac9]">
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
              <div className="text-[10px] text-[#9aa1b3]">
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
              <div className="text-[10px] text-[#9aa1b3]">{wrapped.transfers.totalCount} Transfers</div>
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gala-Spieltag</div>
              <div className="text-base font-black text-amber-400 tabular-nums">
                {wrapped.bestMatchday ? `${formatPoints(wrapped.bestMatchday.points)} Pkt` : '—'}
              </div>
              <div className="text-[10px] text-[#9aa1b3]">Spieltag {wrapped.bestMatchday?.day ?? '—'}</div>
            </div>
            <div>
              <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Pokal</div>
              <div className="text-base font-black text-purple-300 truncate">
                {wrapped.pokal.furthestRound || '—'}
              </div>
              <div className="text-[10px] text-[#9aa1b3]">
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
                    <span className="text-[#626978] mr-1.5 font-black">0{idx + 1}</span>
                    {p.name}
                  </span>
                  <span className="font-black text-emerald-400 tabular-nums shrink-0 ml-2">
                    {formatPoints(p.totalPoints)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </PosterCard>
      </Motion.div>

      <div className="space-y-2 mt-3" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={handleShare}
          disabled={sharing}
          className="w-full py-3.5 px-4 rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-[0_10px_24px_-10px_rgba(255,92,62,0.85)] disabled:opacity-60"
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
            className="py-2.5 px-3 rounded-xl bg-[#17171d] border border-white/10 hover:border-white/25 text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
            className="py-2.5 px-3 rounded-xl bg-[#17171d] border border-white/10 hover:border-white/25 text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Zentraler Slide-Renderer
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
          marqueeText="STARTELF · DEIN MVP · PUNKTE · KADER"
          lines={['ABER EIN TEAM', 'GEWINNT MAN', 'NICHT ALLEIN.']}
          accent="#10b981"
          accentAlt="#22d3ee"
          styleMode="burst"
          teaser={`Du hast ${wrapped.players.uniquePlayersUsed} verschiedene Profis getestet. Einer stach heraus…`}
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
          marqueeText="BUY · SELL · OVERPAY · CASH · DEALS"
          lines={['UND AM', 'TRANSFERMARKT?', 'DA WAR WAS LOS.']}
          accent="#22d3ee"
          accentAlt="#a855f7"
          styleMode="burst"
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
          marqueeText="EXPECTED POINTS · GLÜCK · KÖNNEN · xP"
          lines={['DIE GROSSE', 'FRAGE:', 'GLÜCK ODER KÖNNEN?']}
          accent="#818cf8"
          accentAlt="#c084fc"
          styleMode="sunburst"
          teaser="Wir legen deine Punkte auf die statistische Waage…"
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
          marqueeText="ARCHETYP · MANAGER-DNA · RATING · FINALE"
          lines={['ALLES ZUSAMMEN', 'ERGIBT NUR', 'EINEN TYP:']}
          accent={wrapped.persona?.accent || '#ff5c3e'}
          accentAlt="#f4c542"
          styleMode="sunburst"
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
