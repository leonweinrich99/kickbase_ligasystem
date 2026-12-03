import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Trophy,
  Clock,
  Share,
  RotateCcw,
  Check,
  ArrowLeftRight,
} from '../ui/icons';
import ManagerAvatar from '../ui/ManagerAvatar';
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
  ChamferCard,
  ChamferPill,
  MaskedLine,
  HexAperture,
  BroadcastRule,
  XpTelemetryGauge,
  ManagerDnaRadar,
} from './WrappedArt';
import ManagerPackReveal from './ManagerPackReveal';

// ============================================================================
// Professionelle Sports-Broadcast Hinrunde-Wrapped-Slides (v4)
// Exakt in der Kickbase-Ligasystem Oktagon-/Hexagon-Designsprache.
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

const SlideHeader = ({ icon, eyebrow, color, title }) => (
  <div className="relative z-10">
    <div className="flex items-start gap-3">
      {icon && (
        <Motion.img
          src={icon}
          alt=""
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-11 h-11 object-contain shrink-0 mt-0.5"
        />
      )}
      <div className="min-w-0 flex-1">
        <MaskedLine delay={0.02} className="text-[10px] font-black uppercase tracking-[0.22em] mb-1" style={{ color: color || '#8b92a5' }}>
          {eyebrow}
        </MaskedLine>
        <MaskedLine delay={0.09} className="text-[24px] sm:text-[28px] font-black text-white leading-[1.06] tracking-tight">
          {title}
        </MaskedLine>
      </div>
    </div>
    <BroadcastRule color={color || '#ff5c3e'} delay={0.18} className="mt-3" />
  </div>
);

const PlayerPortrait = ({ imagePath, name, size = 56, borderColor = 'rgba(255,255,255,0.22)' }) => {
  const [failed, setFailed] = useState(false);
  const cut = Math.max(6, Math.round(size * 0.14));
  const poly = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;

  return (
    <div
      className="shrink-0"
      style={{ width: size, height: size, padding: '1.5px', background: borderColor, clipPath: poly }}
    >
      <div
        className="w-full h-full bg-[#171820] flex items-center justify-center overflow-hidden"
        style={{ clipPath: poly }}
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
    </div>
  );
};

// ============================================================================
// SPORTS-BROADCAST KAPITEL-ZWISCHENSEITE (Professionell, präzise, kinetisch)
// ============================================================================
const ChapterInterlude = ({ number, icon, chapter, lines, accent, teaser }) => (
  <div className="h-full relative flex flex-col justify-between py-6 px-2 overflow-hidden">
    {/* Subtiles übergroßes Kapitel-Wasserzeichen */}
    <Motion.div
      aria-hidden="true"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 0.055, x: 0 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="absolute right-[-8px] top-[14%] pointer-events-none select-none font-black text-[180px] leading-none tracking-tighter text-white tabular-nums"
    >
      {number}
    </Motion.div>

    {/* Oben: Kapitel-Kennung + Broadcast-Linie */}
    <div className="relative z-10">
      <MaskedLine delay={0.04} className="text-[10px] font-black uppercase tracking-[0.26em]" style={{ color: accent }}>
        KAPITEL {number} · {chapter}
      </MaskedLine>
      <BroadcastRule color={accent} delay={0.1} className="mt-2.5" />
    </div>

    {/* Mitte: Präzisions-Hexagon-Aperture + Brand-Icon + Masked Display Typo */}
    <div className="relative z-10 my-auto flex flex-col items-start">
      <div className="relative flex items-center justify-center mb-6">
        <div className="absolute">
          <HexAperture color={accent} size={136} />
        </div>
        <Motion.img
          src={icon}
          alt=""
          initial={{ opacity: 0, scale: 0.65 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-16 h-16 object-contain"
        />
      </div>

      <div className="space-y-1">
        {lines.map((line, idx) => {
          const isLast = idx === lines.length - 1;
          return (
            <MaskedLine
              key={line}
              delay={0.22 + idx * 0.12}
              className="text-[34px] sm:text-[38px] font-black uppercase leading-[0.98] tracking-tight"
              style={{ color: isLast ? accent : '#ffffff' }}
            >
              {line}
            </MaskedLine>
          );
        })}
      </div>
    </div>

    {/* Unten: Teaser-Zeile */}
    <div className="relative z-10">
      <BroadcastRule color="rgba(255,255,255,0.22)" delay={0.55} className="mb-3" />
      <Motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.62, duration: 0.4 }}
        className="text-xs sm:text-[13px] font-medium text-[#b4bac9] leading-relaxed"
      >
        {teaser}
      </Motion.p>
    </div>
  </div>
);

// ============================================================================
// SLIDE 1: INTRO – Broadcast-Grade Kickbase Season Opener
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-4 px-1 overflow-hidden">
    {/* Subtiles Saison-Wasserzeichen */}
    <Motion.div
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.045 }}
      transition={{ duration: 0.9 }}
      className="absolute inset-x-0 top-[26%] text-center pointer-events-none select-none font-black text-[150px] leading-none tracking-tighter text-white"
    >
      26/27
    </Motion.div>

    {/* Top Broadcast Header */}
    <div className="relative z-10 flex items-center justify-between">
      <div className="inline-flex items-center gap-2">
        <img src={ligaLogo} alt="" className="w-5 h-5 object-contain" />
        <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[#a1a8b8]">
          KICKBASE LIGASYSTEM
        </span>
      </div>
      <ChamferPill border={`${wrapped.leagueColor}77`} bg={`${wrapped.leagueColor}1a`} color={wrapped.leagueColor}>
        {wrapped.leagueName}
      </ChamferPill>
    </div>

    {/* Center Avatar + SVG Aperture + Masked Title */}
    <div className="relative z-10 my-auto flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center mb-7">
        <div className="absolute">
          <HexAperture color={wrapped.leagueColor} colorAlt="rgba(255,255,255,0.25)" size={196} />
        </div>
        <Motion.div
          initial={{ scale: 0.65, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10"
        >
          <ManagerAvatar name={wrapped.name} size={114} ringColor={wrapped.leagueColor} ringWidth={2.2} />
        </Motion.div>
      </div>

      <MaskedLine delay={0.28} className="text-[10px] font-black uppercase tracking-[0.28em] text-[#8b92a5] mb-2">
        SAISON 26/27 · SPIELTAG 1–{wrapped.latestMatchday}
      </MaskedLine>

      <MaskedLine delay={0.36} className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.94] tracking-tight text-white">
        HINRUNDE
      </MaskedLine>
      <MaskedLine
        delay={0.46}
        className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.94] tracking-tight"
        style={{ color: wrapped.leagueColor }}
      >
        WRAPPED
      </MaskedLine>

      <BroadcastRule color={wrapped.leagueColor} delay={0.58} className="max-w-[140px] my-4" />

      <Motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.66, duration: 0.4 }}
        className="text-sm text-[#c4cad8] max-w-[270px] leading-relaxed"
      >
        Dein persönlicher Rückblick, <span className="text-white font-black">{wrapped.name}</span>.
      </Motion.p>
    </div>

    {/* Bottom Cue */}
    <Motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.85, duration: 0.45 }}
      className="relative z-10 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-[#626978]"
    >
      <span>{wrapped.matchdaysCount} Spieltage ausgewertet</span>
      <span className="text-white/70">Starten →</span>
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 2: DEINE GESAMTPUNKTE – Präzise & Monumental
// ============================================================================
const PointsHeroSlide = ({ wrapped }) => (
  <div className="h-full flex flex-col justify-between py-2">
    <SlideHeader
      icon={ligaLogo}
      eyebrow="KAPITEL 01 · GESAMTWERTUNG"
      color={wrapped.leagueColor}
      title="Deine Punkte-Bilanz."
    />

    <Motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.16, duration: 0.48 }}
      className="my-auto"
    >
      <ChamferCard
        cut={14}
        border={`${wrapped.leagueColor}66`}
        accentBar={wrapped.leagueColor}
        className="py-8 px-5 text-center"
      >
        <div className="text-[10px] font-black uppercase tracking-[0.24em] text-[#8b92a5] mb-2">
          GESAMTPUNKTE · ST 1–{wrapped.latestMatchday}
        </div>
        <div
          className="text-[62px] sm:text-[68px] font-black leading-none tracking-tighter"
          style={{ color: wrapped.leagueColor }}
        >
          <CountUp to={wrapped.points} duration={1050} />
        </div>
        <div className="text-xs font-bold text-[#c4cad8] mt-3 tabular-nums">
          Ø {formatPoints(wrapped.avgPoints)} Punkte pro Spieltag
        </div>

        <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-center gap-2 flex-wrap">
          <ChamferPill border={`${wrapped.leagueColor}77`} bg={`${wrapped.leagueColor}22`} color="#ffffff">
            Platz {wrapped.rank} · {wrapped.leagueName}
          </ChamferPill>
          <ChamferPill>
            #{wrapped.overallRank} / {wrapped.overallTotal} gesamt (Top {wrapped.topPercent}%)
          </ChamferPill>
        </div>
      </ChamferCard>
    </Motion.div>

    <Motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45, duration: 0.4 }}
      className="grid grid-cols-3 gap-2"
    >
      <ChamferCard cut={8} className="p-3 text-center">
        <div className="text-xl font-black text-amber-400 tabular-nums">{wrapped.matchdayWins}</div>
        <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">ST-Siege</div>
      </ChamferCard>
      <ChamferCard cut={8} className="p-3 text-center">
        <div className="text-xl font-black text-emerald-400 tabular-nums">{wrapped.matchdays1000Plus}</div>
        <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">1.000+ ST</div>
      </ChamferCard>
      <ChamferCard cut={8} className="p-3 text-center">
        <div className="text-xl font-black text-white tabular-nums">#{wrapped.peakRank}</div>
        <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5] mt-0.5">Best-Rang</div>
      </ChamferCard>
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 3: SPIELTAGE – Interaktive Chamfer-Balken & Best/Worst
// ============================================================================
const MatchdaysJourneySlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const maxPts = Math.max(1200, ...wrapped.matchdays.map((m) => m.points));
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={spielplanLogo}
        eyebrow="SPIELTAGS-VERLAUF"
        color="#f59e0b"
        title="Hochs &amp; Tiefs der Hinrunde."
      />

      <div className="grid grid-cols-2 gap-2.5 my-2">
        <Motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.38 }}>
          <ChamferCard cut={10} border="rgba(245,158,11,0.48)" accentBar="#f59e0b" className="p-3.5">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400">Bester Spieltag</div>
            <div className="text-3xl font-black text-white tabular-nums mt-1">
              {wrapped.bestMatchday ? formatPoints(wrapped.bestMatchday.points) : '—'}
            </div>
            <div className="text-[11px] font-bold text-[#a1a8b8] mt-0.5">
              Spieltag {wrapped.bestMatchday?.day ?? '—'}
            </div>
          </ChamferCard>
        </Motion.div>

        <Motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.38 }}>
          <ChamferCard cut={10} border="rgba(244,63,94,0.45)" accentBar="#f43f5e" className="p-3.5">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-rose-400">Schwächster ST</div>
            <div className="text-3xl font-black text-white tabular-nums mt-1">
              {wrapped.worstMatchday ? formatPoints(wrapped.worstMatchday.points) : '—'}
            </div>
            <div className="text-[11px] font-bold text-[#a1a8b8] mt-0.5">
              Spieltag {wrapped.worstMatchday?.day ?? '—'}
            </div>
          </ChamferCard>
        </Motion.div>
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.32, duration: 0.42 }}
        data-story-interactive="true"
        onClick={(e) => e.stopPropagation()}
      >
        <ChamferCard cut={12} className="p-4">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
            <span>Spieltag wählen</span>
            {inspected && (
              <span className="text-white tabular-nums">
                ST {inspected.day}: <span className="text-amber-400">{formatPoints(inspected.points)} Pkt</span>
              </span>
            )}
          </div>

          <div className="flex items-end gap-1.5 h-[136px] pt-2">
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
                    transition={{ delay: 0.34 + idx * 0.03, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      height: `${pct}%`,
                      transformOrigin: 'bottom',
                      background: `linear-gradient(180deg, ${barColor}, ${barColor}55)`,
                      opacity: isSel ? 1 : 0.65,
                    }}
                    className="w-full relative"
                  >
                    <div className="h-[2px] w-full" style={{ background: isSel ? '#ffffff' : barColor }} />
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
              <span className="text-[#8b92a5]">
                Platz #{inspected.rank ?? '—'} · Liga-Ø {formatPoints(inspected.leagueAvg)}
              </span>
              <span className="font-bold text-white truncate max-w-[165px]">
                {inspected.bestPlayer ? `MVP: ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : ''}
              </span>
            </div>
          )}
        </ChamferCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 5: DEIN #1 HINRUNDE-MVP – Clean Sports Spotlight
// ============================================================================
const MvpHeroSlide = ({ wrapped }) => {
  const mvp = wrapped.players.topPlayers?.[0] || null;
  const favClub = wrapped.players.favoriteClub;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEIN #1 PUNKTELIEFERANT"
        color="#10b981"
        title="Der Anker deiner Startelf."
      />

      {mvp ? (
        <Motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16, duration: 0.45 }}
          className="my-auto"
        >
          <ChamferCard
            cut={14}
            border="rgba(16,185,129,0.55)"
            bg="linear-gradient(160deg, rgba(16,185,129,0.16), rgba(14,15,21,0.95))"
            accentBar="#10b981"
            className="p-6 text-center"
          >
            <div className="flex justify-center mb-4">
              <PlayerPortrait imagePath={mvp.imagePath} name={mvp.name} size={118} borderColor="#10b981" />
            </div>

            <div className="text-[26px] font-black text-white leading-tight">{mvp.name}</div>
            <div className="text-xs font-bold text-[#a1a8b8] mt-1">
              {mvp.teamName || 'Bundesliga'} · {mvp.starts} Startelf-Einsätze
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.08]">
              <div className="text-[50px] font-black text-emerald-400 leading-none tabular-nums">
                <CountUp to={mvp.totalPoints} duration={950} />
              </div>
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#a1a8b8] mt-1.5">
                PUNKTE FÜR DEIN TEAM · Ø {mvp.avgPoints} / EINSATZ
              </div>
            </div>
          </ChamferCard>
        </Motion.div>
      ) : (
        <ChamferCard className="my-auto p-6 text-center text-sm text-[#8b92a5]">
          Keine Aufstellungsdaten vorhanden.
        </ChamferCard>
      )}

      {favClub && (
        <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46, duration: 0.35 }}>
          <ChamferCard cut={8} border="rgba(34,211,238,0.38)" className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              Stamm-Verein
            </span>
            <span className="text-xs font-black text-white">
              {favClub.teamName} · {favClub.starts} Einsätze ({favClub.sharePct}%)
            </span>
          </ChamferCard>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 6: DEINE TOP 5 PUNKTEBRINGER
// ============================================================================
const Top5PlayersSlide = ({ wrapped }) => {
  const top5 = (wrapped.players.topPlayers || []).slice(0, 5);
  const topPts = Math.max(1, top5[0]?.totalPoints || 1);

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={kaderLogo}
        eyebrow="DEINE TOP 5"
        color="#22d3ee"
        title="Die tragenden Säulen."
      />

      <div className="space-y-2 my-auto">
        {top5.map((p, idx) => {
          const widthPct = Math.max(18, Math.round((p.totalPoints / topPts) * 100));
          const isFirst = idx === 0;
          const accent = isFirst ? '#10b981' : '#22d3ee';
          return (
            <Motion.div
              key={p.id}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.14 + idx * 0.08, duration: 0.36 }}
            >
              <ChamferCard cut={8} border={isFirst ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.1)'} className="px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-black w-6 tabular-nums ${isFirst ? 'text-emerald-400' : 'text-[#626978]'}`}>
                    0{idx + 1}
                  </span>
                  <PlayerPortrait imagePath={p.imagePath} name={p.name} size={38} borderColor={isFirst ? '#10b981' : 'rgba(255,255,255,0.16)'} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-black text-white truncate">{p.name}</span>
                      <span className={`text-sm font-black tabular-nums shrink-0 ${isFirst ? 'text-emerald-400' : 'text-white'}`}>
                        {formatPoints(p.totalPoints)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-[3px] bg-white/[0.08] overflow-hidden">
                      <Motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ delay: 0.28 + idx * 0.08, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full origin-left"
                        style={{ width: `${widthPct}%`, background: accent }}
                      />
                    </div>
                  </div>
                </div>
              </ChamferCard>
            </Motion.div>
          );
        })}
      </div>

      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.58, duration: 0.35 }}
        className="text-center text-[11px] font-bold text-[#a1a8b8]"
      >
        {wrapped.players.mvpMoments250 > 0
          ? `250-Punkte-MVP-Marke: ${wrapped.players.mvpMoments250}× in dieser Hinrunde erreicht`
          : wrapped.players.singleGameHero
            ? `Bester Einzelauftritt: ${wrapped.players.singleGameHero.lastName} mit ${wrapped.players.singleGameHero.points} Pkt (ST ${wrapped.players.singleGameHero.day})`
            : `${wrapped.players.uniquePlayersUsed} Spieler in der Startelf eingesetzt`}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 8: TRANSFERMARKT – VOLUMEN & PROFIT
// ============================================================================
const TransfersVolumeSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={advisorLogo}
        eyebrow="TRANSFER-BILANZ"
        color="#22d3ee"
        title="Aktivität &amp; Trading-Ertrag."
      />

      <div className="space-y-3 my-auto">
        <Motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.42 }}>
          <ChamferCard cut={12} border="rgba(34,211,238,0.45)" accentBar="#22d3ee" className="p-5 text-center">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-cyan-400">
              TRANSAKTIONEN GESAMT
            </div>
            <div className="text-[56px] font-black text-white leading-none tabular-nums mt-2">
              <CountUp to={tr.totalCount} duration={950} />
            </div>
            <div className="text-xs font-bold text-[#a1a8b8] mt-2">
              {tr.buysCount} Käufe · {tr.sellsCount} Verkäufe
            </div>
          </ChamferCard>
        </Motion.div>

        <Motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.42 }}>
          <ChamferCard
            cut={12}
            border={profitPositive ? 'rgba(52,211,153,0.48)' : 'rgba(244,63,94,0.48)'}
            accentBar={profitPositive ? '#34d399' : '#f43f5e'}
            className="p-5 text-center"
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
              <div className="mt-2">
                <ChamferPill
                  border={profitPositive ? 'rgba(52,211,153,0.5)' : 'rgba(244,63,94,0.5)'}
                  bg={profitPositive ? 'rgba(52,211,153,0.14)' : 'rgba(244,63,94,0.14)'}
                  color={profitPositive ? '#6ee7b7' : '#fda4af'}
                >
                  Platz {tr.profitLeagueRank} in {wrapped.leagueName}
                </ChamferPill>
              </div>
            )}
          </ChamferCard>
        </Motion.div>
      </div>

      {tr.peakHour && (
        <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.48, duration: 0.35 }}>
          <ChamferCard cut={8} className="px-4 py-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-cyan-400">
              <Clock size={13} /> Aktivste Zeit
            </span>
            <span className="text-xs font-black text-white">
              {tr.peakHour.window} · {tr.peakHour.title}
            </span>
          </ChamferCard>
        </Motion.div>
      )}
    </div>
  );
};

// ============================================================================
// SLIDE 9: KÖNIGSTRANSFER & MARKTEFFIZIENZ
// ============================================================================
const TransfersKingSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={advisorLogo}
        eyebrow="TOP-INVESTITION"
        color="#c084fc"
        title="Dein Königstransfer."
      />

      {tr.biggestBuy ? (
        <Motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.44 }} className="my-auto">
          <ChamferCard
            cut={14}
            border="rgba(168,85,247,0.52)"
            bg="linear-gradient(160deg, rgba(139,92,246,0.16), rgba(14,15,21,0.95))"
            accentBar="#a855f7"
            className="p-6 text-center"
          >
            <div className="flex justify-center mb-4">
              <PlayerPortrait imagePath={tr.biggestBuy.imagePath} name={tr.biggestBuy.playerName} size={102} borderColor="#a855f7" />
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
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8b92a5] mt-1.5">
                HÖCHSTE ABLÖSE
              </div>
            </div>
          </ChamferCard>
        </Motion.div>
      ) : (
        <ChamferCard className="my-auto p-6 text-center text-sm text-[#8b92a5]">
          Keine Kaufdaten vorhanden.
        </ChamferCard>
      )}

      <Motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.38 }} className="space-y-2">
        <div className="grid grid-cols-3 gap-2">
          <ChamferCard cut={8} className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.winRatePct != null ? `${tr.winRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Win-Rate</div>
          </ChamferCard>
          <ChamferCard cut={8} className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.avgOverpayPct != null ? `${tr.avgOverpayPct > 0 ? '+' : ''}${tr.avgOverpayPct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Ø Overpay</div>
          </ChamferCard>
          <ChamferCard cut={8} className="p-2.5 text-center">
            <div className="text-base font-black text-white tabular-nums">
              {tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}
            </div>
            <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
          </ChamferCard>
        </div>

        {tr.favoriteTradePartner && (
          <ChamferCard cut={8} border="rgba(168,85,247,0.38)" className="px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-300">
              <ArrowLeftRight size={12} /> Häufigster Partner
            </span>
            <span className="text-xs font-black text-white">
              {tr.favoriteTradePartner.name} ({tr.favoriteTradePartner.count} Deals)
            </span>
          </ChamferCard>
        )}
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 11: GLÜCK ODER KÖNNEN? – Broadcast xP-Telemetrie
// ============================================================================
const LuckVsSkillSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#34d399' : xp.verdict === 'unlucky' ? '#818cf8' : '#4ba6ff';

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={newsLogo}
        eyebrow="EXPECTED POINTS ANALYSE"
        color={accent}
        title={xp.verdictTitle}
      />

      <Motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.45 }} className="my-auto">
        <ChamferCard cut={14} border={`${accent}55`} accentBar={accent} className="p-5 text-center">
          <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8b92a5] mb-1">
            IST-PUNKTE VS. EXPECTED POINTS
          </div>
          <div className="text-[54px] sm:text-[60px] font-black leading-none tracking-tight tabular-nums" style={{ color: accent }}>
            <CountUp to={Math.abs(xp.delta)} prefix={isPositive ? '+' : '−'} duration={1050} />
          </div>
          <p className="text-xs text-[#b4bac9] mt-2 mb-5 leading-relaxed">{xp.verdictSub}</p>

          <XpTelemetryGauge delta={xp.delta} accent={accent} matchdays={wrapped.matchdays} />
        </ChamferCard>
      </Motion.div>

      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46, duration: 0.38 }} className="grid grid-cols-2 gap-2.5">
        <ChamferCard cut={8} className="p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Erwartet (xP)</div>
          <div className="text-xl font-black text-gray-200 tabular-nums mt-0.5">{formatPoints(xp.totalExpected)}</div>
        </ChamferCard>
        <ChamferCard cut={8} border={`${accent}48`} className="p-3.5 text-center">
          <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Tatsächlich</div>
          <div className="text-xl font-black text-white tabular-nums mt-0.5">{formatPoints(xp.totalActual)}</div>
        </ChamferCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 12: POKAL-WEG
// ============================================================================
const PokalSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <SlideHeader
        icon={pokalLogo}
        eyebrow="DER POKAL-RUN"
        color="#c084fc"
        title={
          pokal.isChampion
            ? 'Pokalsieger der Hinrunde.'
            : pokal.isStillAlive
              ? `Im ${pokal.furthestRound} dabei.`
              : pokal.participated
                ? `Endstation ${pokal.furthestRound}.`
                : 'Kein Pokal-Start.'
        }
      />

      {pokal.participated ? (
        <div className="space-y-2 my-auto">
          {pokal.rounds.map((r, idx) => {
            const border = r.pending
              ? 'rgba(192, 132, 252, 0.65)'
              : r.won
                ? 'rgba(52, 211, 153, 0.45)'
                : 'rgba(244, 63, 94, 0.45)';
            return (
              <Motion.div
                key={r.key}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.14 + idx * 0.09, duration: 0.36 }}
              >
                <ChamferCard cut={10} border={border} className="p-3.5 flex items-center justify-between gap-3">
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
                      <ChamferPill border="rgba(192,132,252,0.55)" bg="rgba(168,85,247,0.2)" color="#e9d5ff">
                        Steht an
                      </ChamferPill>
                    ) : r.isBye ? (
                      <ChamferPill border="rgba(52,211,153,0.45)" bg="rgba(16,185,129,0.14)" color="#6ee7b7">
                        Weiter
                      </ChamferPill>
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
                </ChamferCard>
              </Motion.div>
            );
          })}
        </div>
      ) : (
        <ChamferCard cut={12} border="rgba(168,85,247,0.4)" className="p-6 text-center my-auto">
          <Trophy size={30} className="text-purple-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Pokal-Einsatz</div>
          <p className="text-xs text-[#8b92a5] mt-1">
            Nächste Runde greifst du im 250-Mio.-Arena-Modus an.
          </p>
        </ChamferCard>
      )}

      <Motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.46, duration: 0.35 }}>
        <ChamferCard cut={8} border="rgba(168,85,247,0.38)" bg="rgba(168,85,247,0.1)" className="px-4 py-3 text-[11px] text-purple-200 font-bold leading-snug">
          {pokal.closestWin
            ? `Knappster Sieg: +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}`
            : pokal.highestScore
              ? `Pokal-Bestwert: ${formatPoints(pokal.highestScore.myScore)} Pkt (${pokal.highestScore.label})`
              : 'Im Pokal winkt für Liga 2 & 3 die Aufstiegs-Relegation.'}
        </ChamferCard>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 14: DEINE MANAGER-DNA – 6-Achsen-Hexagon-Radar
// ============================================================================
const PersonaSlide = ({ wrapped }) => {
  const { persona, pillars } = wrapped;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <img src={accountLogo} alt="" className="w-8 h-8 object-contain shrink-0" />
          <ChamferPill border={`${persona.accent}66`} bg={`${persona.accent}1f`} color={persona.accent}>
            {persona.badge}
          </ChamferPill>
        </div>

        <MaskedLine delay={0.1} className="text-[30px] sm:text-[34px] font-black text-white leading-[1.02] tracking-tight">
          {persona.title}
        </MaskedLine>
        <Motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.24, duration: 0.4 }}
          className="text-xs text-[#b4bac9] mt-2 leading-relaxed"
        >
          {persona.description}
        </Motion.p>
      </div>

      <div className="my-auto py-1">
        <ManagerDnaRadar pillars={pillars} accent={persona.accent} />
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.52, duration: 0.35 }}
        className="flex flex-wrap gap-1.5 justify-center"
      >
        {persona.traits.map((t) => (
          <ChamferPill key={t} border={`${persona.accent}48`} bg="rgba(255,255,255,0.05)" color="#ffffff">
            {t}
          </ChamferPill>
        ))}
      </Motion.div>
    </div>
  );
};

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
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <ChamferCard
          cut={14}
          border={`${wrapped.leagueColor}77`}
          bg={`linear-gradient(155deg, ${wrapped.leagueColor}20 0%, rgba(14,15,21,0.96) 46%, ${wrapped.persona.accent}18 100%)`}
          accentBar={wrapped.leagueColor}
          className="p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <img src={archiveLogo} alt="" className="w-5 h-5 object-contain" />
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#b4bac9]">
                HINRUNDE WRAPPED 26/27
              </span>
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: wrapped.leagueColor }}>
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
              <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Bester ST</div>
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
                {wrapped.pokal.isStillAlive ? 'Noch im Rennen' : `${wrapped.pokal.winsCount} Siege`}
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
        </ChamferCard>
      </Motion.div>

      <div className="space-y-2 mt-3" data-story-interactive="true" onClick={(e) => e.stopPropagation()}>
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
            className="oct-md py-2.5 px-3 bg-[#17171d] border border-white/10 hover:border-white/25 text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
            className="oct-md py-2.5 px-3 bg-[#17171d] border border-white/10 hover:border-white/25 text-gray-200 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer"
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
          number="02"
          icon={kaderLogo}
          chapter="DEIN KADER"
          lines={['EIN TEAM', 'TRÄGT DICH', 'DURCH DIE LIGA.']}
          accent="#10b981"
          teaser={`${wrapped.players.uniquePlayersUsed} verschiedene Profis standen in deiner Startelf. Wer hat den Unterschied gemacht?`}
        />
      );
    case 'mvp':
      return <MvpHeroSlide wrapped={wrapped} />;
    case 'top5':
      return <Top5PlayersSlide wrapped={wrapped} />;

    case 'interlude_market':
      return (
        <ChapterInterlude
          number="03"
          icon={advisorLogo}
          chapter="TRANSFERMARKT"
          lines={['BILANZ AM', 'TRANSFER-', 'MARKT.']}
          accent="#22d3ee"
          teaser="Käufe, Verkäufe, Overpay und dein wertvollster Transfer der Hinrunde."
        />
      );
    case 'transfers_volume':
      return <TransfersVolumeSlide wrapped={wrapped} />;
    case 'transfers_king':
      return <TransfersKingSlide wrapped={wrapped} />;

    case 'interlude_xp':
      return (
        <ChapterInterlude
          number="04"
          icon={newsLogo}
          chapter="xP-ANALYSE"
          lines={['REALITÄT', 'GEGEN', 'ERWARTUNG.']}
          accent="#818cf8"
          teaser="Wie viele Punkte waren laut Expected Points (xP) tatsächlich drin?"
        />
      );
    case 'xp':
      return <LuckVsSkillSlide wrapped={wrapped} />;

    case 'pokal':
      return <PokalSlide wrapped={wrapped} />;

    case 'interlude_dna':
      return (
        <ChapterInterlude
          number="05"
          icon={accountLogo}
          chapter="DEIN PROFIL"
          lines={['DEINE', 'MANAGER-', 'DNA.']}
          accent={wrapped.persona?.accent || '#ff5c3e'}
          teaser="Aus allen Spieltagen, Trades und Rating-Säulen entsteht dein Profil — und dein Collector Pack."
        />
      );
    case 'persona':
      return <PersonaSlide wrapped={wrapped} />;
    case 'card':
      return <ManagerPackReveal wrapped={wrapped} />;
    case 'summary':
      return <SummaryPosterSlide wrapped={wrapped} onReplay={onReplay} onClose={onClose} />;
    default:
      return null;
  }
}
