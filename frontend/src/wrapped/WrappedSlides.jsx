import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Trophy,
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
  BroadcastRule,
  StadiumTunnelSvg,
  FootballPitchBackdrop,
  PokalFloodlightsSvg,
  VarMonitorFrame,
  XpTelemetryGauge,
  ManagerDnaRadar,
} from './WrappedArt';
import PlayerWalkoutSlide from './PlayerWalkoutSlide';
import ManagerPackReveal from './ManagerPackReveal';

// ============================================================================
// 16 Einzigartige, nicht-generische Hinrunde-Wrapped-Slides (v5)
// Jede Slide hat ihre eigene Farbwelt, Komposition und Fußball-Metapher.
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

const PlayerPortrait = ({ imagePath, name, size = 48, borderColor = 'rgba(255,255,255,0.22)' }) => {
  const [failed, setFailed] = useState(false);
  const cut = Math.max(5, Math.round(size * 0.14));
  const poly = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;

  return (
    <div
      className="shrink-0"
      style={{ width: size, height: size, padding: '1.5px', background: borderColor, clipPath: poly }}
    >
      <div className="w-full h-full bg-[#13151d] flex items-center justify-center overflow-hidden" style={{ clipPath: poly }}>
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
    </div>
  );
};

// ============================================================================
// SLIDE 1: STADIUM TUNNEL OPENER (3D-Perspektiv-Oktagon-Tunnel)
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-3 px-1 overflow-hidden">
    <StadiumTunnelSvg accent={wrapped.leagueColor} intensity={1} />

    <div className="relative z-10 flex items-center justify-between">
      <div className="inline-flex items-center gap-2">
        <img src={ligaLogo} alt="" className="w-5 h-5 object-contain" />
        <span className="text-[10px] font-black uppercase tracking-[0.24em] text-white/75">
          KICKBASE 26/27
        </span>
      </div>
      <ChamferPill border={`${wrapped.leagueColor}88`} bg={`${wrapped.leagueColor}22`} color={wrapped.leagueColor}>
        {wrapped.leagueName}
      </ChamferPill>
    </div>

    <div className="relative z-10 my-auto flex flex-col items-center text-center">
      <Motion.div
        initial={{ scale: 0.55, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.65, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="mb-6"
      >
        <ManagerAvatar name={wrapped.name} size={118} ringColor={wrapped.leagueColor} ringWidth={2.5} />
      </Motion.div>

      <MaskedLine delay={0.28} className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60 mb-2">
        SPIELTAG 1–{wrapped.latestMatchday} · SAISONRÜCKBLICK
      </MaskedLine>

      <MaskedLine delay={0.36} className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.9] tracking-tighter text-white">
        HINRUNDE
      </MaskedLine>
      <MaskedLine
        delay={0.46}
        className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.92] tracking-tighter"
        style={{ color: wrapped.leagueColor }}
      >
        WRAPPED
      </MaskedLine>

      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.64, duration: 0.4 }}
        className="mt-5 text-sm font-semibold text-white/85 max-w-[260px]"
      >
        Einlauf für <span className="text-white font-black">{wrapped.name}</span>.
      </Motion.p>
    </div>

    <div className="relative z-10 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
      <span>{wrapped.matchdaysCount} Spieltage</span>
      <span className="text-white">Anstoß →</span>
    </div>
  </div>
);

// ============================================================================
// SLIDE 2: FULL-BLEED LIGA COLOR SCOREBOARD (Schweizer Editorial-Poster!)
// Kompletter Kontrast: Schwarze Monumental-Typo direkt auf voller Ligafarbe.
// ============================================================================
const PointsScoreboardSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-2 text-[#06070b]">
    {/* Obere Schweizer Typo-Leiste */}
    <div>
      <div className="flex items-center justify-between pb-3 border-b-2 border-black/20">
        <div className="inline-flex items-center gap-2">
          <img src={ligaLogo} alt="" className="w-6 h-6 object-contain" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-black/75">
            01 · GESAMTWERTUNG
          </span>
        </div>
        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-black/75">
          {wrapped.leagueName}
        </span>
      </div>

      <MaskedLine delay={0.08} className="mt-4 text-[26px] sm:text-[30px] font-black uppercase leading-[1.02] tracking-tight text-black">
        Deine Ausbeute in {wrapped.matchdaysCount} Spieltagen.
      </MaskedLine>
    </div>

    {/* Monumentale edge-to-edge Zahl (KEINE Box!) */}
    <div className="my-auto py-4">
      <Motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.16, duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        className="text-[76px] sm:text-[86px] font-black leading-[0.88] tracking-tighter text-black tabular-nums"
      >
        <CountUp to={wrapped.points} duration={1100} />
      </Motion.div>
      <div className="mt-3 flex items-center gap-3">
        <span className="h-[3px] w-10 bg-black" />
        <span className="text-xs font-black uppercase tracking-[0.24em] text-black/80">
          PUNKTE · Ø {formatPoints(wrapped.avgPoints)} / ST
        </span>
      </div>
    </div>

    {/* Untere Schweizer Datenzeile */}
    <Motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.44, duration: 0.4 }}
      className="border-t-2 border-black/25 pt-4 grid grid-cols-3 gap-3"
    >
      <div>
        <div className="text-[9px] font-black uppercase tracking-[0.18em] text-black/65">Liga-Rang</div>
        <div className="text-2xl font-black text-black tabular-nums mt-0.5">#{wrapped.rank}</div>
        <div className="text-[10px] font-bold text-black/70">von {wrapped.leagueSize}</div>
      </div>
      <div>
        <div className="text-[9px] font-black uppercase tracking-[0.18em] text-black/65">Gesamt</div>
        <div className="text-2xl font-black text-black tabular-nums mt-0.5">Top {wrapped.topPercent}%</div>
        <div className="text-[10px] font-bold text-black/70">#{wrapped.overallRank} / {wrapped.overallTotal}</div>
      </div>
      <div>
        <div className="text-[9px] font-black uppercase tracking-[0.18em] text-black/65">ST-Siege</div>
        <div className="text-2xl font-black text-black tabular-nums mt-0.5">{wrapped.matchdayWins}×</div>
        <div className="text-[10px] font-bold text-black/70">{wrapped.matchdays1000Plus}× über 1.000</div>
      </div>
    </Motion.div>
  </div>
);

// ============================================================================
// SLIDE 3: SPIELTAGS-FORMKURVE AM LIGA-DURCHSCHNITT (Benchmark-Linie!)
// ============================================================================
const MatchdaysBenchmarkSlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;
  const maxDelta = Math.max(280, ...wrapped.matchdays.map((m) => Math.abs(m.deltaVsAvg)));

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <img src={spielplanLogo} alt="" className="w-8 h-8 object-contain" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-400">
            FORMKURVE VS. LIGA-Ø
          </span>
        </div>
        <MaskedLine delay={0.08} className="text-[26px] sm:text-[30px] font-black text-white leading-[1.04] tracking-tight">
          Über oder unter dem Liga-Schnitt?
        </MaskedLine>
        <BroadcastRule color="#f59e0b" delay={0.16} className="mt-3" />
      </div>

      {/* Interaktive Mittellinien-Grafik (Balken ragen über/unter den Liga-Ø) */}
      <div
        data-story-interactive="true"
        onClick={(e) => e.stopPropagation()}
        className="my-auto py-3"
      >
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
          <span>ST antippen</span>
          {inspected && (
            <span className="text-white tabular-nums">
              ST {inspected.day}: <span className="text-amber-400">{formatPoints(inspected.points)} Pkt</span>
              {' '}({inspected.deltaVsAvg >= 0 ? '+' : ''}{inspected.deltaVsAvg})
            </span>
          )}
        </div>

        <div className="relative h-[200px] flex items-center gap-1.5 px-1">
          {/* Horizontale Liga-Durchschnitts-Mittellinie */}
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/30 pointer-events-none z-10">
            <span className="absolute right-0 -top-4 text-[8px] font-black uppercase tracking-widest text-white/45">
              LIGA-Ø
            </span>
          </div>

          {wrapped.matchdays.map((m, idx) => {
            const isAbove = m.deltaVsAvg >= 0;
            const ratio = Math.min(1, Math.abs(m.deltaVsAvg) / maxDelta);
            const hPct = Math.max(8, Math.round(ratio * 44));
            const isBest = m.day === wrapped.bestMatchday?.day;
            const isSel = m.day === inspected?.day;
            const color = isBest ? '#f59e0b' : isAbove ? '#10b981' : '#ff5c3e';

            return (
              <button
                key={m.day}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedDay(m.day);
                }}
                className="flex-1 h-full relative flex flex-col justify-end items-center cursor-pointer"
                aria-label={`Spieltag ${m.day}: ${m.points} Punkte`}
              >
                <Motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: 0.24 + idx * 0.035, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: 'absolute',
                    height: `${hPct}%`,
                    width: '100%',
                    top: isAbove ? `${50 - hPct}%` : '50%',
                    transformOrigin: isAbove ? 'bottom' : 'top',
                    background: color,
                    opacity: isSel ? 1 : 0.62,
                  }}
                />
                <span className={`text-[9px] font-black tabular-nums ${isSel ? 'text-white' : 'text-[#626978]'}`}>
                  {m.day}
                </span>
              </button>
            );
          })}
        </div>

        {/* Ausgewählter Spieltag Detailzeile */}
        {inspected && (
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-[#8b92a5] font-bold">
              Platz #{inspected.rank ?? '—'} · Liga-Ø {formatPoints(inspected.leagueAvg)}
            </span>
            <span className="font-black text-white truncate max-w-[170px]">
              {inspected.bestPlayer ? `MVP: ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Best & Worst Minimal-Zeile ohne Karten-Überladung */}
      <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400">Höhepunkt · ST {wrapped.bestMatchday?.day ?? '—'}</div>
          <div className="text-2xl font-black text-white tabular-nums mt-0.5">
            {wrapped.bestMatchday ? `${formatPoints(wrapped.bestMatchday.points)} Pkt` : '—'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5c3e]">Tiefpunkt · ST {wrapped.worstMatchday?.day ?? '—'}</div>
          <div className="text-2xl font-black text-white tabular-nums mt-0.5">
            {wrapped.worstMatchday ? `${formatPoints(wrapped.worstMatchday.points)} Pkt` : '—'}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 4: ZWISCHENSEITE 02 – OFF-WHITE SCHWEIZER PRINT-POSTER (Kontrastbruch!)
// ============================================================================
const InterludeSquadSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-4 text-[#07080d] overflow-hidden">
    <div className="flex items-center justify-between border-b-2 border-black/15 pb-3">
      <span className="text-[10px] font-black uppercase tracking-[0.26em] text-black/70">
        KAPITEL 02
      </span>
      <img src={kaderLogo} alt="" className="w-10 h-10 object-contain" />
    </div>

    <div className="my-auto">
      <Motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45 }}
        className="text-[88px] font-black leading-[0.82] tracking-tighter text-emerald-700/20 select-none"
      >
        02
      </Motion.div>
      <MaskedLine delay={0.14} className="text-[44px] sm:text-[50px] font-black uppercase leading-[0.92] tracking-tighter text-black -mt-4">
        DEINE
      </MaskedLine>
      <MaskedLine delay={0.24} className="text-[44px] sm:text-[50px] font-black uppercase leading-[0.92] tracking-tighter text-emerald-700">
        STARTELF.
      </MaskedLine>

      <Motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.36, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="h-1 w-24 bg-black origin-left my-5"
      />

      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.46, duration: 0.4 }}
        className="text-sm font-bold text-black/75 max-w-[270px] leading-relaxed"
      >
        {wrapped.players.uniquePlayersUsed} verschiedene Profis liefen für dich auf.
        Jetzt kommt dein #1 MVP aus dem Tunnel.
      </Motion.p>
    </div>

    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-emerald-800">
      WALKOUT WIRD VORBEREITET →
    </div>
  </div>
);

// ============================================================================
// SLIDE 6: TOP 5 AUFSTELLUNGSBOGEN AUF ECHTEM FLUTLICHT-RASEN (#041a12)
// ============================================================================
const Top5PitchLineupSlide = ({ wrapped }) => {
  const top5 = (wrapped.players.topPlayers || []).slice(0, 5);
  const topPts = Math.max(1, top5[0]?.totalPoints || 1);

  return (
    <div className="h-full relative flex flex-col justify-between py-2 overflow-hidden">
      <FootballPitchBackdrop />

      <div className="relative z-10 flex items-center justify-between pb-2.5 border-b border-emerald-400/25">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.24em] text-emerald-400">
            AUFSTELLUNGSBOGEN · TOP 5
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-black uppercase text-white leading-tight tracking-tight mt-0.5">
            Deine 5 Punktelieferanten
          </h2>
        </div>
        <img src={kaderLogo} alt="" className="w-9 h-9 object-contain shrink-0" />
      </div>

      {/* Offizielle Matchday-Lineup-Liste direkt über dem Spielfeld */}
      <div className="relative z-10 divide-y divide-white/10 my-auto">
        {top5.map((p, idx) => {
          const widthPct = Math.max(16, Math.round((p.totalPoints / topPts) * 100));
          const isFirst = idx === 0;
          return (
            <Motion.div
              key={p.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.14 + idx * 0.08, duration: 0.38 }}
              className="py-2.5 flex items-center gap-3"
            >
              <span className={`text-lg font-black w-7 tabular-nums leading-none ${isFirst ? 'text-emerald-400' : 'text-white/40'}`}>
                0{idx + 1}
              </span>
              <PlayerPortrait
                imagePath={p.imagePath}
                name={p.name}
                size={42}
                borderColor={isFirst ? '#34d399' : 'rgba(255,255,255,0.22)'}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-[13px] font-black text-white truncate">{p.name}</span>
                    {p.teamImagePath && (
                      <img
                        src={`https://kickbase.b-cdn.net/${p.teamImagePath}`}
                        alt=""
                        className="w-3.5 h-3.5 object-contain shrink-0 opacity-90"
                      />
                    )}
                  </div>
                  <span className={`text-base font-black tabular-nums shrink-0 ${isFirst ? 'text-emerald-400' : 'text-white'}`}>
                    {formatPoints(p.totalPoints)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <div className="flex-1 h-[3px] bg-white/10 overflow-hidden">
                    <Motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ delay: 0.28 + idx * 0.08, duration: 0.55 }}
                      className="h-full origin-left"
                      style={{ width: `${widthPct}%`, background: isFirst ? '#34d399' : '#ffffff' }}
                    />
                  </div>
                  <span className="text-[9px] font-bold text-emerald-200/75 tabular-nums shrink-0">
                    {p.starts}× · Ø {p.avgPoints}
                  </span>
                </div>
              </div>
            </Motion.div>
          );
        })}
      </div>

      <div className="relative z-10 pt-2 border-t border-emerald-400/20 flex items-center justify-between text-[10px] font-bold text-emerald-200/80">
        <span>
          {wrapped.players.mvpMoments250 > 0
            ? `250-Pkt-MVP-Regel: ${wrapped.players.mvpMoments250}× ausgelöst`
            : wrapped.players.singleGameHero
              ? `Bestes Einzelspiel: ${wrapped.players.singleGameHero.lastName} (${wrapped.players.singleGameHero.points})`
              : `${wrapped.players.uniquePlayersUsed} Profis eingesetzt`}
        </span>
        <span className="uppercase tracking-widest text-white/60">{wrapped.leagueShort}</span>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 7: ZWISCHENSEITE 03 – DEADLINE DAY (Full-Bleed Kickbase Coral #ff5c3e!)
// ============================================================================
const InterludeMarketSlide = () => (
  <div className="h-full relative flex flex-col justify-between py-4 text-[#07080d] overflow-hidden">
    <div className="flex items-center justify-between border-b-2 border-black/20 pb-3">
      <span className="text-[10px] font-black uppercase tracking-[0.26em] text-black/80">
        KAPITEL 03 · TRANSFERFENSTER
      </span>
      <img src={advisorLogo} alt="" className="w-10 h-10 object-contain" />
    </div>

    <div className="my-auto">
      <MaskedLine delay={0.1} className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.9] tracking-tighter text-black">
        DEADLINE
      </MaskedLine>
      <MaskedLine delay={0.2} className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.9] tracking-tighter text-white">
        DAY.
      </MaskedLine>

      <Motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.34, duration: 0.48 }}
        className="h-1 w-28 bg-black origin-left my-5"
      />

      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.44, duration: 0.4 }}
        className="text-sm font-bold text-black/85 max-w-[265px] leading-relaxed"
      >
        Zeit für den Kassenbon deiner Hinrunde — jeder Deal, jeder Gewinn, dein Rekord-Transfer.
      </Motion.p>
    </div>

    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-black/75">
      ABRECHNUNG FOLGT →
    </div>
  </div>
);

// ============================================================================
// SLIDE 8: TRANSFER-QUITTUNG / KASSENBON (Unverwechselbares Papier-Dossier!)
// ============================================================================
const TransferReceiptSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;

  // Gezackte Quittungskante per SVG
  const serratedPoints = Array.from({ length: 24 }, (_, i) => `${i * 15},0 ${i * 15 + 7.5},8`).join(' ') + ' 360,0';

  return (
    <div className="h-full flex flex-col justify-center py-1">
      <Motion.div
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[350px] mx-auto shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        {/* Quittungs-Körper in warmem Off-White */}
        <div className="bg-[#f3f0e8] text-[#111216] px-5 pt-5 pb-4 font-mono">
          {/* Kopf */}
          <div className="flex items-center justify-between pb-3 border-b border-dashed border-black/25">
            <div>
              <div className="text-[9px] font-black tracking-[0.2em] text-black/55 uppercase">
                KICKBASE TRANSFER-BELEG
              </div>
              <div className="text-base font-black tracking-tight uppercase mt-0.5 font-sans">
                {wrapped.name}
              </div>
            </div>
            <img src={advisorLogo} alt="" className="w-9 h-9 object-contain" />
          </div>

          {/* Einzelpositionen */}
          <div className="py-3.5 space-y-2.5 text-xs border-b border-dashed border-black/25">
            <div className="flex items-center justify-between">
              <span className="text-black/65">EINKÄUFE</span>
              <span className="font-black tabular-nums">{tr.buysCount} SPIELER</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-black/65">VERKÄUFE</span>
              <span className="font-black tabular-nums">{tr.sellsCount} SPIELER</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-black/65">GESAMT-VOLUMEN</span>
              <span className="font-black tabular-nums">{tr.totalCount} DEALS</span>
            </div>
            {tr.winRatePct != null && (
              <div className="flex items-center justify-between">
                <span className="text-black/65">PROFITABLE TRADES</span>
                <span className="font-black tabular-nums">{tr.winRatePct}%</span>
              </div>
            )}
            {tr.avgOverpayPct != null && (
              <div className="flex items-center justify-between">
                <span className="text-black/65">Ø OVERPAY</span>
                <span className="font-black tabular-nums">
                  {tr.avgOverpayPct > 0 ? '+' : ''}{tr.avgOverpayPct}%
                </span>
              </div>
            )}
          </div>

          {/* Summe: Trading-Profit */}
          <div className="py-4 border-b border-dashed border-black/25">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-black/65 font-sans">
                TRADING-PROFIT
              </span>
              {tr.profitLeagueRank && (
                <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 bg-black text-white font-sans">
                  #{tr.profitLeagueRank} {wrapped.leagueShort}
                </span>
              )}
            </div>
            <div
              className={`text-[34px] font-black tracking-tight tabular-nums leading-tight mt-1 font-sans ${
                profitPositive ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {tr.weightedProfit != null ? formatMoneyShort(tr.weightedProfit, { signed: true }) : '—'}
            </div>
          </div>

          {/* Fußzeile: Peak-Zeit & Handelspartner */}
          <div className="pt-3 flex items-center justify-between text-[10px] text-black/70">
            <span>PEAK: <strong className="text-black">{tr.peakHour?.window || '—'}</strong></span>
            <span>
              {tr.favoriteTradePartner ? (
                <>PARTNER: <strong className="text-black">{tr.favoriteTradePartner.name}</strong></>
              ) : (
                <>ST 1–{wrapped.latestMatchday}</>
              )}
            </span>
          </div>
        </div>

        {/* Gezackter Abrissrand unten */}
        <svg viewBox="0 0 360 10" preserveAspectRatio="none" className="w-full h-2.5 block">
          <polygon points={`0,0 360,0 ${serratedPoints}`} fill="#f3f0e8" />
        </svg>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 9: REKORD-TRANSFER – Offizielle Club-Signing Broadcast-Grafik!
// ============================================================================
const SigningAnnouncementSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const buy = tr.biggestBuy;

  return (
    <div className="h-full relative flex flex-col justify-between py-2 overflow-hidden">
      {/* Diagonale Broadcast-Fläche im Hintergrund */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(125deg, rgba(168,85,247,0.22) 0%, transparent 48%, rgba(34,211,238,0.14) 100%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.26em] text-purple-300">
            OFFICIAL SIGNING · HINRUNDE 26/27
          </div>
          <h2 className="text-[26px] sm:text-[30px] font-black uppercase text-white leading-tight tracking-tight mt-0.5">
            Dein Rekord-Transfer
          </h2>
        </div>
        {buy?.teamImagePath && (
          <img src={`https://kickbase.b-cdn.net/${buy.teamImagePath}`} alt="" className="w-10 h-10 object-contain shrink-0" />
        )}
      </div>

      {buy ? (
        <div className="relative z-10 my-auto">
          {/* Großes Spieler-Visual + Broadcast Lower-Third */}
          <div className="flex flex-col items-center">
            <Motion.div
              initial={{ opacity: 0, y: 24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="mb-4"
            >
              <PlayerPortrait imagePath={buy.imagePath} name={buy.playerName} size={140} borderColor="#a855f7" />
            </Motion.div>

            {/* Broadcast Lower-Third Balken */}
            <Motion.div
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.22, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <div className="flex items-stretch">
                <div className="w-2 bg-purple-500 shrink-0" />
                <div className="flex-1 bg-[#141222] border-y border-r border-purple-400/35 px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-black uppercase text-white truncate leading-none">
                      {buy.playerName}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-widest text-purple-300 shrink-0">
                      {buy.dateLabel || '26/27'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#a1a8b8] mt-1">
                    {buy.teamName || 'Bundesliga'}
                    {buy.partner ? ` · Transfer von ${buy.partner}` : ' · Vom Transfermarkt'}
                  </div>
                </div>
              </div>

              {/* Ablöse-Streifen direkt angedockt */}
              <div className="flex items-center justify-between bg-purple-500 text-black px-4 py-2">
                <span className="text-[10px] font-black uppercase tracking-[0.22em]">ABLÖSESUMME</span>
                <span className="text-lg font-black tabular-nums">{formatMoneyShort(buy.price)}</span>
              </div>
            </Motion.div>
          </div>
        </div>
      ) : (
        <div className="my-auto text-center text-sm text-[#8b92a5]">Keine Kaufdaten vorhanden.</div>
      )}

      {/* Unterer Effizienz-Streifen */}
      <div className="relative z-10 grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
        <div>
          <div className="text-base font-black text-white tabular-nums">{tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}</div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
        </div>
        <div>
          <div className="text-base font-black text-white tabular-nums">{tr.completedTrades}</div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Trades</div>
        </div>
        <div>
          <div className="text-base font-black text-purple-300 truncate">
            {tr.favoriteTradePartner ? tr.favoriteTradePartner.name : 'Markt'}
          </div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Top-Partner</div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 10: ZWISCHENSEITE 04 – BUNDESLIGA VAR-CHECK (Video-Beweis!)
// ============================================================================
const InterludeVarSlide = () => (
  <div className="h-full relative flex flex-col items-center justify-center text-center px-2">
    <div className="inline-flex items-center gap-2 mb-5">
      <Motion.span
        animate={{ opacity: [1, 0.2, 1] }}
        transition={{ duration: 1.1, repeat: Infinity }}
        className="w-2.5 h-2.5 rounded-full bg-rose-500"
      />
      <span className="text-[10px] font-black uppercase tracking-[0.28em] text-indigo-300">
        VAR · VIDEO-BEWEIS LÄUFT
      </span>
    </div>

    <div className="relative w-full flex items-center justify-center mb-6">
      <VarMonitorFrame color="#818cf8" />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Motion.img
          src={newsLogo}
          alt=""
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.45 }}
          className="w-12 h-12 object-contain mb-2"
        />
        <MaskedLine delay={0.3} className="text-[26px] sm:text-[30px] font-black uppercase tracking-tight text-white leading-none">
          GLÜCK ODER
        </MaskedLine>
        <MaskedLine delay={0.42} className="text-[26px] sm:text-[30px] font-black uppercase tracking-tight text-indigo-400 leading-tight">
          KÖNNEN?
        </MaskedLine>
      </div>
    </div>

    <Motion.p
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.65, duration: 0.4 }}
      className="text-xs font-semibold text-[#9aa4c2] max-w-[260px] leading-relaxed"
    >
      Abgleich deiner tatsächlichen Punkte mit den Expected Points (xP)…
    </Motion.p>
  </div>
);

// ============================================================================
// SLIDE 11: OPTA xP-URTEIL (Deep Tactical Navy #060d1f – Keine Box-Stapel!)
// ============================================================================
const XpOptaSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#34d399' : xp.verdict === 'unlucky' ? '#818cf8' : '#4ba6ff';

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <span className="text-[10px] font-black uppercase tracking-[0.24em]" style={{ color: accent }}>
            VAR-ENTSCHEIDUNG · xP
          </span>
          <img src={newsLogo} alt="" className="w-7 h-7 object-contain" />
        </div>
        <MaskedLine delay={0.08} className="mt-3 text-[26px] sm:text-[30px] font-black uppercase text-white leading-[1.04] tracking-tight">
          {xp.verdictTitle}
        </MaskedLine>
      </div>

      {/* Asymmetrischer Monumental-Delta-Block */}
      <div className="my-auto space-y-5">
        <div>
          <div
            className="text-[64px] sm:text-[72px] font-black leading-none tracking-tighter tabular-nums"
            style={{ color: accent }}
          >
            <CountUp to={Math.abs(xp.delta)} prefix={isPositive ? '+' : '−'} duration={1050} />
          </div>
          <p className="text-xs sm:text-[13px] text-[#b8c1db] mt-2 leading-relaxed max-w-[300px]">
            {xp.verdictSub}
          </p>
        </div>

        <XpTelemetryGauge delta={xp.delta} accent={accent} matchdays={wrapped.matchdays} />
      </div>

      {/* Saubere Vergleichszeile ohne schwere Rahmen */}
      <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#7c859e]">Expected Points (xP)</div>
          <div className="text-2xl font-black text-white/80 tabular-nums mt-0.5">{formatPoints(xp.totalExpected)}</div>
        </div>
        <div className="text-right">
          <div className="text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: accent }}>Echte Punkte</div>
          <div className="text-2xl font-black text-white tabular-nums mt-0.5">{formatPoints(xp.totalActual)}</div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 12: FLUTLICHT-POKAL-ABEND (Connected Vertical Bracket Tree)
// ============================================================================
const PokalFloodlightSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;

  return (
    <div className="h-full relative flex flex-col justify-between py-2 overflow-hidden">
      <PokalFloodlightsSvg />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.24em] text-purple-300">
            FLUTLICHT · POKAL 26/27
          </div>
          <MaskedLine delay={0.08} className="text-[26px] sm:text-[30px] font-black uppercase text-white leading-[1.04] tracking-tight mt-1">
            {pokal.isChampion
              ? 'Pokalsieger.'
              : pokal.isStillAlive
                ? `Im ${pokal.furthestRound}.`
                : pokal.participated
                  ? `Bis ins ${pokal.furthestRound}.`
                  : 'Pokal-Pause.'}
          </MaskedLine>
        </div>
        <img src={pokalLogo} alt="" className="w-11 h-11 object-contain shrink-0" />
      </div>

      {/* Verbundener K.-o.-Turnierbaum */}
      {pokal.participated ? (
        <div className="relative z-10 my-auto pl-5">
          {/* Vertikale Turnier-Leitungslinie */}
          <Motion.div
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-[7px] top-3 bottom-3 w-[2px] origin-top"
            style={{ background: 'linear-gradient(180deg, #c084fc, rgba(192,132,252,0.25))' }}
          />

          <div className="space-y-3">
            {pokal.rounds.map((r, idx) => {
              const dotColor = r.pending ? '#f4c542' : r.won ? '#34d399' : '#f43f5e';
              return (
                <Motion.div
                  key={r.key}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.16 + idx * 0.1, duration: 0.38 }}
                  className="relative"
                >
                  {/* Rauten-Knoten auf der Turnierlinie */}
                  <span
                    className="absolute -left-[19px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45"
                    style={{ background: dotColor }}
                  />

                  <div className="flex items-center justify-between gap-3 py-2.5 border-b border-purple-300/15">
                    <div className="min-w-0 flex-1">
                      <div className="text-[9px] font-black uppercase tracking-[0.2em] text-purple-300/80">
                        {r.label} · ST {r.matchday}
                      </div>
                      <div className="text-sm font-black text-white truncate mt-0.5">
                        {r.isBye ? 'Freilos (gesetzt)' : `vs. ${r.opponent}`}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      {r.pending ? (
                        <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                          Steht an
                        </span>
                      ) : r.isBye ? (
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                          Weiter
                        </span>
                      ) : (
                        <>
                          <div className={`text-sm font-black tabular-nums ${r.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {formatPoints(r.myScore)} : {formatPoints(r.oppScore)}
                          </div>
                          <div className="text-[9px] font-black uppercase tracking-widest text-purple-200/60">
                            {r.won ? (r.walkover ? 'Kampflos' : 'Sieg') : 'Aus'}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </Motion.div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="relative z-10 my-auto text-center">
          <Trophy size={32} className="text-purple-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">Noch kein Pokal-Einsatz</div>
        </div>
      )}

      <div className="relative z-10 pt-2.5 border-t border-purple-300/15 text-[11px] font-bold text-purple-200">
        {pokal.closestWin
          ? `Knappster K.-o.-Sieg: +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}`
          : pokal.highestScore
            ? `Pokal-Bestleistung: ${formatPoints(pokal.highestScore.myScore)} Pkt (${pokal.highestScore.label})`
            : 'Arena-Modus · 250 Mio. € Budget pro Runde'}
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 13: ZWISCHENSEITE 05 – OFF-WHITE SCOUTING-AKTE (Kontrastbruch vor Finale!)
// ============================================================================
const InterludeScoutingSlide = () => (
  <div className="h-full relative flex flex-col justify-between py-4 text-[#07080d] overflow-hidden">
    <div className="flex items-center justify-between border-b-2 border-black/15 pb-3">
      <span className="text-[10px] font-black uppercase tracking-[0.26em] text-black/70">
        KAPITEL 05 · FINALE
      </span>
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-black/55">
        SCOUTING-AKTE
      </span>
    </div>

    <div className="my-auto flex flex-col items-start">
      {/* Architektur-Viewfinder um account_logo */}
      <div className="relative w-20 h-20 flex items-center justify-center mb-6">
        <span className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-black" />
        <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-black" />
        <span className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-black" />
        <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-black" />
        <img src={accountLogo} alt="" className="w-12 h-12 object-contain" />
      </div>

      <MaskedLine delay={0.14} className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.92] tracking-tighter text-black">
        DEINE
      </MaskedLine>
      <MaskedLine delay={0.24} className="text-[42px] sm:text-[48px] font-black uppercase leading-[0.92] tracking-tighter text-[#ff5c3e]">
        MANAGER-DNA.
      </MaskedLine>

      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, duration: 0.4 }}
        className="mt-5 text-sm font-bold text-black/75 max-w-[270px] leading-relaxed"
      >
        Dein Archetyp aus 6 Rating-Säulen — und danach wartet dein versiegeltes Collector Pack.
      </Motion.p>
    </div>

    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-black/70">
      ANALYSE ÖFFNEN →
    </div>
  </div>
);

// ============================================================================
// SLIDE 14: MANAGER-DNA – Scouting-Dossier + 6-Achsen-Hex-Radar
// ============================================================================
const PersonaRadarSlide = ({ wrapped }) => {
  const { persona, pillars } = wrapped;

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <ChamferPill border={`${persona.accent}66`} bg={`${persona.accent}1f`} color={persona.accent}>
            {persona.badge}
          </ChamferPill>
          <img src={accountLogo} alt="" className="w-7 h-7 object-contain" />
        </div>

        <MaskedLine delay={0.08} className="text-[30px] sm:text-[34px] font-black uppercase text-white leading-[1.0] tracking-tight">
          {persona.title}
        </MaskedLine>
        <Motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.22, duration: 0.4 }}
          className="text-xs text-[#b4bac9] mt-2 leading-relaxed"
        >
          {persona.description}
        </Motion.p>
      </div>

      <div className="my-auto py-1">
        <ManagerDnaRadar pillars={pillars} accent={persona.accent} />
      </div>

      <div className="flex flex-wrap gap-1.5 justify-center pt-2 border-t border-white/10">
        {persona.traits.map((t) => (
          <ChamferPill key={t} border={`${persona.accent}48`} bg="rgba(255,255,255,0.04)" color="#ffffff">
            {t}
          </ChamferPill>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 16: CHAMPIONSHIP SHARE POSTER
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
          bg={`linear-gradient(155deg, ${wrapped.leagueColor}20 0%, rgba(12,13,18,0.96) 46%, ${wrapped.persona.accent}18 100%)`}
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
      return <PointsScoreboardSlide wrapped={wrapped} />;
    case 'journey':
      return <MatchdaysBenchmarkSlide wrapped={wrapped} />;

    case 'interlude_squad':
      return <InterludeSquadSlide wrapped={wrapped} />;
    case 'mvp':
      return <PlayerWalkoutSlide wrapped={wrapped} />;
    case 'top5':
      return <Top5PitchLineupSlide wrapped={wrapped} />;

    case 'interlude_market':
      return <InterludeMarketSlide />;
    case 'transfers_volume':
      return <TransferReceiptSlide wrapped={wrapped} />;
    case 'transfers_king':
      return <SigningAnnouncementSlide wrapped={wrapped} />;

    case 'interlude_xp':
      return <InterludeVarSlide />;
    case 'xp':
      return <XpOptaSlide wrapped={wrapped} />;

    case 'pokal':
      return <PokalFloodlightSlide wrapped={wrapped} />;

    case 'interlude_dna':
      return <InterludeScoutingSlide />;
    case 'persona':
      return <PersonaRadarSlide wrapped={wrapped} />;
    case 'card':
      return <ManagerPackReveal wrapped={wrapped} />;
    case 'summary':
      return <SummaryPosterSlide wrapped={wrapped} onReplay={onReplay} onClose={onClose} />;
    default:
      return null;
  }
}
