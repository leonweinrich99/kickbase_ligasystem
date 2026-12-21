import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import ManagerAvatar from '../ui/ManagerAvatar';
import ligaLogo from '../assets/logo.png';
import spielplanLogo from '../assets/spielplan_logo.png';
import kaderLogo from '../assets/kader_logo.png';
import advisorLogo from '../assets/advisor_logo.png';
import newsLogo from '../assets/news_logo.png';
import pokalLogo from '../assets/pokal_logo.png';
import accountLogo from '../assets/account_logo.png';
import { formatMoneyShort, formatPoints } from './wrappedData';
import {
  ChamferCard,
  ChamferPill,
  MaskedLine,
  BroadcastRule,
  VarMonitorFrame,
  XpTelemetryGauge,
  ManagerDnaRadar,
} from './WrappedArt';
import PlayerWalkoutSlide from './PlayerWalkoutSlide';
import ManagerPackReveal from './ManagerPackReveal';

// ============================================================================
// 15 Einzigartige Season-1-Wrapped-Slides (v6)
// Alle Full-Bleed-Backdrops (Tunnel-Scheinwerfer, Pitch, Signing, Pokal) werden
// randlos direkt im Story-Viewport gerendert – kein Clipping mehr!
// ============================================================================

const BAR_CHAMFER_TOP = 'polygon(3px 0, calc(100% - 3px) 0, 100% 3px, 100% 100%, 0 100%, 0 3px)';
const BAR_CHAMFER_BOT = 'polygon(0 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 3px 100%, 0 calc(100% - 3px))';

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

const PlayerPortrait = ({ imagePath, name, size = 48, borderColor = 'rgba(255,255,255,0.22)', bg = '#13151d' }) => {
  const [failed, setFailed] = useState(false);
  const cut = Math.max(5, Math.round(size * 0.14));
  const poly = `polygon(${cut}px 0, calc(100% - ${cut}px) 0, 100% ${cut}px, 100% calc(100% - ${cut}px), calc(100% - ${cut}px) 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)`;

  return (
    <div className="shrink-0" style={{ width: size, height: size, padding: '1.5px', background: borderColor, clipPath: poly }}>
      <div className="w-full h-full flex items-center justify-center overflow-hidden" style={{ background: bg, clipPath: poly }}>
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
// SLIDE 1: INTRO – STADIUM TUNNEL (Randlose Scheinwerfer via Story-Backdrop!)
// ============================================================================
const IntroSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-3 px-1">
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
        transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
        className="mb-7"
      >
        <ManagerAvatar name={wrapped.name} size={120} ringColor={wrapped.leagueColor} ringWidth={2.5} />
      </Motion.div>

      <MaskedLine delay={0.26} className="text-[10px] font-black uppercase tracking-[0.32em] text-white/65 mb-2.5">
        SAISONRÜCKBLICK
      </MaskedLine>

      <MaskedLine delay={0.34} className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.9] tracking-tighter text-white">
        SEASON 1
      </MaskedLine>
      <MaskedLine
        delay={0.44}
        className="text-[46px] sm:text-[52px] font-black uppercase leading-[0.92] tracking-tighter"
        style={{ color: wrapped.leagueColor }}
      >
        WRAPPED
      </MaskedLine>
    </div>

    <div className="relative z-10 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-white/55">
      <span>{wrapped.matchdaysCount} Spieltage</span>
      <span className="text-white">Anstoß →</span>
    </div>
  </div>
);

// ============================================================================
// SLIDE 2: FULL-BLEED LIGA COLOR SCOREBOARD (Unverändert stark!)
// ============================================================================
const PointsScoreboardSlide = ({ wrapped }) => (
  <div className="h-full relative flex flex-col justify-between py-2 text-[#06070b]">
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
// SLIDE 3: FORMKURVE IM APP-CHAMFER-DESIGN & STANDARD-FARBEN (CAPSLOCK!)
// ============================================================================
const MatchdaysBenchmarkSlide = ({ wrapped }) => {
  const [selectedDay, setSelectedDay] = useState(wrapped.bestMatchday?.day || null);
  const inspected = wrapped.matchdays.find((m) => m.day === selectedDay) || wrapped.bestMatchday;
  const maxDelta = Math.max(280, ...wrapped.matchdays.map((m) => Math.abs(m.deltaVsAvg)));
  const league = wrapped.leagueColor || '#4ba6ff';

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <img src={spielplanLogo} alt="" className="w-8 h-8 object-contain" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: league }}>
            FORMKURVE VS. LIGA-Ø
          </span>
        </div>
        <MaskedLine delay={0.08} className="text-[24px] sm:text-[28px] font-black uppercase text-white leading-[1.04] tracking-tight">
          ÜBER ODER UNTER DEM LIGA-SCHNITT?
        </MaskedLine>
        <BroadcastRule color={league} delay={0.16} className="mt-3" />
      </div>

      {/* App-Design Chamfer-Chart mit Hexagon-Marker & Standard-App-Farben */}
      <div data-story-interactive="true" onClick={(e) => e.stopPropagation()} className="my-auto py-2">
        <ChamferCard cut={12} border={`${league}44`} bg="rgba(13,14,20,0.92)" accentBar={league} className="p-4">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#8b92a5] mb-3">
            <span>ST antippen</span>
            {inspected && (
              <span className="text-white tabular-nums">
                ST {inspected.day}:{' '}
                <span style={{ color: inspected.deltaVsAvg >= 0 ? '#22c55e' : '#ff5c3e' }}>
                  {formatPoints(inspected.points)} Pkt
                </span>
                {' '}({inspected.deltaVsAvg >= 0 ? '+' : ''}{inspected.deltaVsAvg})
              </span>
            )}
          </div>

          <div className="relative h-[168px] flex items-center gap-1.5 px-0.5">
            {/* Gestrichelte Mittellinie + Hilfslinien */}
            <div className="absolute inset-x-0 top-[20%] border-t border-white/[0.05] pointer-events-none" />
            <div className="absolute inset-x-0 top-[80%] border-t border-white/[0.05] pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/30 pointer-events-none z-10">
              <span className="absolute right-0 -top-4 text-[8px] font-black uppercase tracking-widest text-white/50">
                LIGA-Ø
              </span>
            </div>

            {wrapped.matchdays.map((m, idx) => {
              const isAbove = m.deltaVsAvg >= 0;
              const ratio = Math.min(1, Math.abs(m.deltaVsAvg) / maxDelta);
              const hPct = Math.max(10, Math.round(ratio * 42));
              const isBest = m.day === wrapped.bestMatchday?.day;
              const isSel = m.day === inspected?.day;
              const color = isBest ? league : isAbove ? '#22c55e' : '#ff5c3e';

              return (
                <button
                  key={m.day}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDay(m.day);
                  }}
                  className="flex-1 h-full relative cursor-pointer"
                  aria-label={`Spieltag ${m.day}: ${m.points} Punkte`}
                >
                  <Motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: 0.2 + idx * 0.03, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      position: 'absolute',
                      height: `${hPct}%`,
                      width: '100%',
                      top: isAbove ? `${50 - hPct}%` : '50%',
                      transformOrigin: isAbove ? 'bottom' : 'top',
                      background: `linear-gradient(${isAbove ? '180deg' : '0deg'}, ${color}, ${color}55)`,
                      opacity: isSel ? 1 : 0.62,
                      clipPath: isAbove ? BAR_CHAMFER_TOP : BAR_CHAMFER_BOT,
                    }}
                  />
                  {/* Scharfer Hexagon-Marker am ausgewählten Spieltag */}
                  {isSel && (
                    <span
                      className="absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 hex-beacon z-20"
                      style={{
                        top: isAbove ? `calc(${50 - hPct}% - 6px)` : `calc(${50 + hPct}% - 4px)`,
                        background: '#ffffff',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* ST-Nummern-Achse */}
          <div className="flex gap-1.5 px-0.5 mt-1.5">
            {wrapped.matchdays.map((m) => {
              const isSel = m.day === inspected?.day;
              return (
                <span
                  key={m.day}
                  className={`flex-1 text-center text-[9px] font-black tabular-nums ${isSel ? 'text-white' : 'text-[#626978]'}`}
                >
                  {m.day}
                </span>
              );
            })}
          </div>

          {inspected && (
            <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px]">
              <span className="text-[#8b92a5] font-bold">
                Platz #{inspected.rank ?? '—'} · Liga-Ø {formatPoints(inspected.leagueAvg)}
              </span>
              <span className="font-black text-white truncate max-w-[165px]">
                {inspected.bestPlayer ? `MVP: ${inspected.bestPlayer.lastName} (${inspected.bestPlayer.points})` : ''}
              </span>
            </div>
          )}
        </ChamferCard>
      </div>

      {/* Best & Worst Minimal-Zeile in Standard-App-Farben */}
      <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: '#22c55e' }}>
            Höhepunkt · ST {wrapped.bestMatchday?.day ?? '—'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-0.5">
            {wrapped.bestMatchday ? `${formatPoints(wrapped.bestMatchday.points)} Pkt` : '—'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5c3e]">
            Tiefpunkt · ST {wrapped.worstMatchday?.day ?? '—'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-0.5">
            {wrapped.worstMatchday ? `${formatPoints(wrapped.worstMatchday.points)} Pkt` : '—'}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EINHEITLICHES KAPITEL-LAYOUT (Slide 4, Slide 7, Slide 13) – KEINE Überschneidung!
// ============================================================================
const ChapterCoverSlide = ({ number, eyebrow, icon, line1, line2, line2Color, teaser, cue, isCoral = false }) => (
  <div className="h-full relative flex flex-col justify-between py-4 text-[#07080d]">
    <div className="flex items-center justify-between border-b-2 border-black/15 pb-3">
      <span className="text-[10px] font-black uppercase tracking-[0.26em] text-black/75">
        KAPITEL {number} · {eyebrow}
      </span>
      <img src={icon} alt="" className="w-10 h-10 object-contain" />
    </div>

    <div className="my-auto">
      <Motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.42 }}
        className={`text-[54px] font-black leading-none tracking-tighter mb-2 select-none tabular-nums ${
          isCoral ? 'text-black/25' : 'text-black/18'
        }`}
      >
        {number}
      </Motion.div>
      <MaskedLine delay={0.12} className="text-[44px] sm:text-[50px] font-black uppercase leading-[0.92] tracking-tighter text-black">
        {line1}
      </MaskedLine>
      <MaskedLine
        delay={0.22}
        className="text-[44px] sm:text-[50px] font-black uppercase leading-[0.92] tracking-tighter"
        style={{ color: line2Color }}
      >
        {line2}
      </MaskedLine>

      <Motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.34, duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="h-1 w-24 bg-black origin-left my-5"
      />

      <Motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.44, duration: 0.4 }}
        className="text-sm font-bold text-black/80 max-w-[275px] leading-relaxed"
      >
        {teaser}
      </Motion.p>
    </div>

    <div className="text-[10px] font-black uppercase tracking-[0.24em] text-black/75">
      {cue}
    </div>
  </div>
);

// ============================================================================
// SLIDE 6: TOP 5 AUFSTELLUNGSBOGEN IM OFF-WHITE KAPITEL-2-DESIGN (kein Grün!)
// ============================================================================
const Top5PitchLineupSlide = ({ wrapped }) => {
  const top5 = (wrapped.players.topPlayers || []).slice(0, 5);
  const topPts = Math.max(1, top5[0]?.totalPoints || 1);
  const accent = wrapped.leagueColor || '#4ba6ff';

  return (
    <div className="h-full relative flex flex-col justify-between py-2 text-[#07080d]">
      <div className="relative z-10 flex items-center justify-between pb-3 border-b-2 border-black/15">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.24em]" style={{ color: accent }}>
            AUFSTELLUNGSBOGEN · TOP 5
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-black uppercase text-black leading-tight tracking-tight mt-0.5">
            Deine 5 Punktelieferanten
          </h2>
        </div>
        <img src={kaderLogo} alt="" className="w-9 h-9 object-contain shrink-0" />
      </div>

      {/* Offizielle Matchday-Lineup-Liste auf Off-White Taktik-Spielfeld */}
      <div className="relative z-10 divide-y divide-black/12 my-auto">
        {top5.map((p, idx) => {
          const widthPct = Math.max(16, Math.round((p.totalPoints / topPts) * 100));
          const isFirst = idx === 0;
          return (
            <Motion.div
              key={p.id}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.14 + idx * 0.08, duration: 0.36 }}
              className="py-2.5 flex items-center gap-3"
            >
              <span
                className="text-lg font-black w-7 tabular-nums leading-none"
                style={{ color: isFirst ? accent : 'rgba(0,0,0,0.35)' }}
              >
                0{idx + 1}
              </span>
              <PlayerPortrait
                imagePath={p.imagePath}
                name={p.name}
                size={42}
                borderColor={isFirst ? accent : 'rgba(0,0,0,0.22)'}
                bg="#e4dfd5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-[13px] font-black text-black truncate">{p.name}</span>
                    {p.teamImagePath && (
                      <img
                        src={`https://kickbase.b-cdn.net/${p.teamImagePath}`}
                        alt=""
                        className="w-3.5 h-3.5 object-contain shrink-0"
                      />
                    )}
                  </div>
                  <span
                    className="text-base font-black tabular-nums shrink-0"
                    style={{ color: isFirst ? accent : '#07080d' }}
                  >
                    {formatPoints(p.totalPoints)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <div className="flex-1 h-[3px] bg-black/10 overflow-hidden">
                    <Motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ delay: 0.28 + idx * 0.08, duration: 0.55 }}
                      className="h-full origin-left"
                      style={{ width: `${widthPct}%`, background: isFirst ? accent : '#07080d' }}
                    />
                  </div>
                  <span className="text-[9px] font-extrabold text-black/60 tabular-nums shrink-0">
                    {p.starts}× · Ø {p.avgPoints}
                  </span>
                </div>
              </div>
            </Motion.div>
          );
        })}
      </div>

      <div className="relative z-10 pt-2.5 border-t-2 border-black/15 flex items-center justify-between text-[10px] font-extrabold text-black/70">
        <span>
          {wrapped.players.mvpMoments250 > 0
            ? `250-Pkt-MVP-Regel: ${wrapped.players.mvpMoments250}× ausgelöst`
            : wrapped.players.singleGameHero
              ? `Bestes Einzelspiel: ${wrapped.players.singleGameHero.lastName} (${wrapped.players.singleGameHero.points})`
              : `${wrapped.players.uniquePlayersUsed} Profis eingesetzt`}
        </span>
        <span className="uppercase tracking-widest text-black/50">{wrapped.leagueShort}</span>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 8: TRANSFER-QUITTUNG / KASSENBON (Unverändert stark!)
// ============================================================================
const TransferReceiptSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const profitPositive = (tr.weightedProfit ?? 0) >= 0;
  const serratedPoints = Array.from({ length: 24 }, (_, i) => `${i * 15},0 ${i * 15 + 7.5},8`).join(' ') + ' 360,0';

  return (
    <div className="h-full flex flex-col justify-center py-1">
      <Motion.div
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[350px] mx-auto shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        <div className="bg-[#f3f0e8] text-[#111216] px-5 pt-5 pb-4 font-mono">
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

          <div className="py-3 space-y-2 text-xs border-b border-dashed border-black/25">
            <div className="flex items-center justify-between">
              <span className="text-black/65">EINKÄUFE</span>
              <span className="font-black tabular-nums">{tr.buysCount} SPIELER</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-black/65">VERKÄUFE</span>
              <span className="font-black tabular-nums">{tr.sellsCount} SPIELER</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-black/65">GESAMT-DEALS</span>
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

          {/* Geldfluss: Ausgegeben, Eingenommen & Gesamt bewegt */}
          <div className="py-3 space-y-1.5 text-xs border-b border-dashed border-black/25">
            <div className="flex items-center justify-between">
              <span className="text-black/65">AUSGEGEBEN</span>
              <span className="font-black tabular-nums">{formatMoneyShort(tr.totalSpent)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-black/65">EINGENOMMEN</span>
              <span className="font-black tabular-nums">{formatMoneyShort(tr.totalReceived)}</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-dotted border-black/20">
              <span className="font-black text-black">GESAMT BEWEGT</span>
              <span className="font-black tabular-nums text-black">
                {formatMoneyShort(tr.totalMoved ?? ((tr.totalSpent || 0) + (tr.totalReceived || 0)))}
              </span>
            </div>
          </div>

          <div className="py-3.5 border-b border-dashed border-black/25">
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

          <div className="pt-3 flex items-center justify-between text-[10px] text-black/70">
            <span>PEAK: <strong className="text-black">{tr.peakHour?.window || '—'}</strong></span>
            <span>
              {tr.favoriteTradePartner ? (
                <>PARTNER: <strong className="text-black">{tr.favoriteTradePartner.name}</strong></>
              ) : (
                <>SEASON 1</>
              )}
            </span>
          </div>
        </div>

        <svg viewBox="0 0 360 10" preserveAspectRatio="none" className="w-full h-2.5 block">
          <polygon points={`0,0 360,0 ${serratedPoints}`} fill="#f3f0e8" />
        </svg>
      </Motion.div>
    </div>
  );
};

// ============================================================================
// SLIDE 9: REKORD-TRANSFER & TOP-PROFIT-TRADES
// ============================================================================
const SigningAnnouncementSlide = ({ wrapped }) => {
  const tr = wrapped.transfers;
  const buy = tr.biggestBuy;
  const topTrades = Array.isArray(tr.topProfitTrades) ? tr.topProfitTrades : [];

  return (
    <div className="h-full relative flex flex-col justify-between py-1.5">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.26em] text-purple-300">
            TRANSFER-HIGHLIGHTS · SEASON 1
          </div>
          <h2 className="text-[23px] sm:text-[26px] font-black uppercase text-white leading-tight tracking-tight mt-0.5">
            Rekord &amp; Top-Trades
          </h2>
        </div>
        {buy?.teamImagePath && (
          <img src={`https://kickbase.b-cdn.net/${buy.teamImagePath}`} alt="" className="w-9 h-9 object-contain shrink-0" />
        )}
      </div>

      <div className="relative z-10 my-auto space-y-3 py-1">
        {/* 1. Kompakter Rekord-Transfer */}
        {buy ? (
          <Motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-purple-300 mb-1.5">
              TEUERSTER EINKAUF
            </div>
            <div className="flex items-stretch">
              <div className="w-1.5 bg-purple-500 shrink-0" />
              <div className="flex-1 bg-[#141222]/92 border-y border-r border-purple-400/35 px-3 py-2.5 flex items-center gap-3 min-w-0">
                <PlayerPortrait imagePath={buy.imagePath} name={buy.playerName} size={58} borderColor="#a855f7" />
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] sm:text-[17px] font-black uppercase text-white truncate leading-tight">
                    {buy.playerName}
                  </div>
                  <div className="text-[11px] font-bold text-[#a1a8b8] truncate mt-0.5">
                    {buy.teamName || 'Bundesliga'}
                    {buy.partner ? ` · von ${buy.partner}` : ' · Markt'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="px-2 py-1 bg-purple-500 text-black text-[12px] font-black tabular-nums leading-none">
                    {formatMoneyShort(buy.price)}
                  </div>
                  {buy.dateLabel && (
                    <div className="text-[9px] font-bold text-purple-300/80 mt-1 tabular-nums">
                      {buy.dateLabel}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Motion.div>
        ) : (
          <div className="text-center text-xs text-[#8b92a5]">Keine Kaufdaten vorhanden.</div>
        )}

        {/* 2. Top 3 Profit-Trades (womit am meisten verdient wurde) */}
        {topTrades.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-300">
                TOP-TRADES · AM MEISTEN VERDIENT
              </span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-white/45">
                Kauf → Verkauf/MW
              </span>
            </div>

            <div className="space-y-1.5">
              {topTrades.map((trade, idx) => (
                <Motion.div
                  key={`${trade.playerId}-${idx}`}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.16 + idx * 0.09, duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                >
                  <ChamferCard
                    cut={6}
                    border={idx === 0 ? 'rgba(52,211,153,0.55)' : 'rgba(255,255,255,0.12)'}
                    bg={idx === 0 ? 'rgba(12, 26, 24, 0.92)' : 'rgba(17, 15, 29, 0.9)'}
                    className="px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-[11px] font-black tabular-nums w-4 text-center shrink-0 ${
                          idx === 0 ? 'text-emerald-300' : 'text-white/50'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <PlayerPortrait
                        imagePath={trade.imagePath}
                        name={trade.playerName}
                        size={34}
                        borderColor={idx === 0 ? '#34d399' : 'rgba(255,255,255,0.22)'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[12.5px] font-black text-white truncate leading-tight">
                            {trade.playerName}
                          </span>
                          {trade.type === 'open' && (
                            <span className="text-[8px] font-black uppercase tracking-wider px-1 py-0.5 rounded bg-white/10 text-blue-200 shrink-0">
                              Kader
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-bold text-[#9aa1b3] tabular-nums truncate mt-0.5">
                          {formatMoneyShort(trade.buyPrice).replace(' €', '')} → {formatMoneyShort(trade.sellPrice).replace(' €', '')}
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[12px] font-black tabular-nums shrink-0 leading-none">
                        {formatMoneyShort(trade.profit, { signed: true })}
                      </span>
                    </div>
                  </ChamferCard>
                </Motion.div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10 grid grid-cols-3 gap-2 pt-2.5 border-t border-white/10 text-center">
        <div>
          <div className="text-sm sm:text-base font-black text-white tabular-nums">{tr.goodExitRatePct != null ? `${tr.goodExitRatePct}%` : '—'}</div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Gute Exits</div>
        </div>
        <div>
          <div className="text-sm sm:text-base font-black text-white tabular-nums">{tr.completedTrades}</div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Trades</div>
        </div>
        <div>
          <div className="text-sm sm:text-base font-black text-purple-300 truncate">
            {tr.favoriteTradePartner ? tr.favoriteTradePartner.name : 'Markt'}
          </div>
          <div className="text-[9px] font-black uppercase tracking-wider text-[#8b92a5]">Top-Partner</div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 10: BUNDESLIGA VAR-CHECK (Unverändert stark!)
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
// SLIDE 11: xP-URTEIL (mit angepasstem App-Chamfer-Graph!)
// ============================================================================
const XpOptaSlide = ({ wrapped }) => {
  const xp = wrapped.xp;
  const isPositive = xp.delta >= 0;
  const accent = xp.verdict === 'lucky' ? '#22c55e' : xp.verdict === 'unlucky' ? '#ff5c3e' : '#4ba6ff';

  return (
    <div className="h-full flex flex-col justify-between py-2">
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <span className="text-[10px] font-black uppercase tracking-[0.24em]" style={{ color: accent }}>
            VAR-ENTSCHEIDUNG · xP
          </span>
          <img src={newsLogo} alt="" className="w-7 h-7 object-contain" />
        </div>
        <MaskedLine delay={0.08} className="mt-3 text-[24px] sm:text-[28px] font-black uppercase text-white leading-[1.04] tracking-tight">
          {xp.verdictTitle}
        </MaskedLine>
      </div>

      <div className="my-auto space-y-4">
        <div>
          <div
            className="text-[58px] sm:text-[66px] font-black leading-none tracking-tighter tabular-nums"
            style={{ color: accent }}
          >
            <CountUp to={Math.abs(xp.delta)} prefix={isPositive ? '+' : '−'} duration={1050} />
          </div>
          <p className="text-xs text-[#b8c1db] mt-1.5 leading-relaxed max-w-[300px]">
            {xp.verdictSub}
          </p>
        </div>

        <XpTelemetryGauge delta={xp.delta} accent={accent} matchdays={wrapped.matchdays} />
      </div>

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
// SLIDE 12: POKAL-PYRAMIDE / TREPPCHEN-PODEST (wie unser Logo- & Icon-Design!)
// ============================================================================
const PYRAMID_STAGES = [
  { key: 'f', label: 'FINALE', widthPct: 76 },
  { key: 'sf', label: 'HALBFINALE', widthPct: 82 },
  { key: 'qf', label: 'VIERTELFINALE', widthPct: 88 },
  { key: 'r16', label: 'ACHTELFINALE', widthPct: 94 },
  { key: 'r32', label: 'RUNDE 32', widthPct: 100 },
];

const PokalPyramidSlide = ({ wrapped }) => {
  const pokal = wrapped.pokal;
  const roundByKey = {};
  (pokal.rounds || []).forEach((r) => {
    roundByKey[r.key] = r;
  });

  return (
    <div className="h-full relative flex flex-col justify-between py-2">
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.24em] text-purple-300">
            POKAL · DER AUFSTIEG
          </div>
          <MaskedLine delay={0.08} className="text-[24px] sm:text-[28px] font-black uppercase text-white leading-[1.04] tracking-tight mt-1">
            {pokal.isChampion
              ? 'GIPFELSTÜRMER.'
              : pokal.isStillAlive
                ? `STUFE: ${pokal.furthestRound}.`
                : pokal.participated
                  ? `BIS INS ${pokal.furthestRound}.`
                  : 'POKAL-PAUSE.'}
          </MaskedLine>
        </div>
      </div>

      {/* Architektonische Treppchen-Pyramide mit Pokal-Icon am Gipfel */}
      <div className="relative z-10 my-auto flex flex-col items-center w-full py-1">
        {/* Gipfel: Unser Pokal-Logo auf dem Podest */}
        <Motion.div
          initial={{ opacity: 0, y: -14, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-3 flex flex-col items-center"
        >
          <img src={pokalLogo} alt="Pokal" className="w-16 h-16 object-contain" />
          <div className="h-3 w-[2px] bg-gradient-to-b from-amber-400 to-purple-500/40 mt-1" />
        </Motion.div>

        {/* 5 aufsteigende Pyramiden-Stufen (von oben schmal nach unten breit) */}
        <div className="w-full flex flex-col items-center gap-1.5">
          {PYRAMID_STAGES.map((stage, idx) => {
            const r = roundByKey[stage.key];
            const reached = Boolean(r);
            const isActive = reached && r.pending;
            const isWon = reached && r.won === true;
            const isLost = reached && r.won === false;

            const border = isActive
              ? '#f4c542'
              : isWon
                ? '#34d399'
                : isLost
                  ? '#ff6b52'
                  : 'rgba(168,85,247,0.28)';

            const bg = isActive
              ? 'linear-gradient(90deg, rgba(28, 22, 12, 0.94), rgba(18, 12, 34, 0.94))'
              : isWon
                ? 'linear-gradient(90deg, rgba(10, 26, 22, 0.94), rgba(16, 12, 30, 0.94))'
                : isLost
                  ? 'linear-gradient(90deg, rgba(32, 13, 18, 0.94), rgba(18, 10, 28, 0.94))'
                  : 'rgba(14, 10, 26, 0.72)';

            // Stufen von unten nach oben animieren (idx 4 zuerst -> idx 0 zuletzt)
            const animDelay = 0.12 + (4 - idx) * 0.08;

            return (
              <Motion.div
                key={stage.key}
                initial={{ opacity: 0, scaleX: 0.88 }}
                animate={{ opacity: 1, scaleX: 1 }}
                transition={{ delay: animDelay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                style={{ width: `${stage.widthPct}%` }}
              >
                <ChamferCard cut={7} border={border} bg={bg} className="px-3 py-2">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[9px] font-black uppercase tracking-[0.18em] leading-none ${
                          isActive ? 'text-amber-300' : reached ? 'text-purple-200/90' : 'text-white/35'
                        }`}
                      >
                        {stage.label}
                      </div>
                      {reached && (
                        <div className="text-[12px] font-bold text-white truncate mt-1 leading-tight">
                          {r.isBye ? 'Freilos' : `vs. ${r.opponent}`}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      {!reached ? (
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/25">—</span>
                      ) : isActive ? (
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40">
                          {r.myScore != null && r.oppScore != null ? (
                            <span className="text-[12px] font-black tabular-nums text-amber-200 tracking-tight">
                              {formatPoints(r.myScore)} : {formatPoints(r.oppScore)}
                            </span>
                          ) : (
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">LIVE</span>
                          )}
                        </div>
                      ) : r.isBye ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black uppercase tracking-widest text-emerald-300">
                          BYE
                        </span>
                      ) : (
                        <span
                          className={`inline-block px-2 py-0.5 rounded tabular-nums text-[12.5px] font-black tracking-tight border ${
                            isWon
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                              : 'bg-[#ff5c3e]/18 border-[#ff5c3e]/45 text-rose-200'
                          }`}
                        >
                          {formatPoints(r.myScore)} : {formatPoints(r.oppScore)}
                        </span>
                      )}
                    </div>
                  </div>
                </ChamferCard>
              </Motion.div>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 pt-2.5 border-t border-purple-300/15 text-[11px] font-bold text-purple-200">
        {pokal.closestWin
          ? `Knappster K.-o.-Sieg: +${pokal.closestWin.margin} Pkt gegen ${pokal.closestWin.opponent}`
          : pokal.highestScore
            ? `Pokal-Bestwert: ${formatPoints(pokal.highestScore.myScore)} Pkt (${pokal.highestScore.label})`
            : 'Arena-Modus · 250 Mio. € Budget pro Runde'}
      </div>
    </div>
  );
};

// ============================================================================
// SLIDE 13: SCOUTING-AKTE INTERLUDE (Unverändert stark!)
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
// SLIDE 14: MANAGER-DNA – SCOUTING-DOSSIER + 6-ACHSEN-HEX-RADAR (Unverändert!)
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
// Zentraler Slide-Renderer (15 Slides – Finale = 3D Pack & Double-Sided Card!)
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
      return (
        <ChapterCoverSlide
          number="02"
          eyebrow="DEIN KADER"
          icon={kaderLogo}
          line1="DEINE"
          line2="STARTELF."
          line2Color={wrapped.leagueColor || '#4ba6ff'}
          teaser={`${wrapped.players.uniquePlayersUsed} verschiedene Profis liefen für dich auf. Jetzt kommt dein #1 MVP aus dem Tunnel.`}
          cue="WALKOUT WIRD VORBEREITET →"
        />
      );
    case 'mvp':
      return <PlayerWalkoutSlide wrapped={wrapped} />;
    case 'top5':
      return <Top5PitchLineupSlide wrapped={wrapped} />;

    case 'interlude_market':
      return (
        <ChapterCoverSlide
          number="03"
          eyebrow="TRANSFERFENSTER"
          icon={advisorLogo}
          line1="DEADLINE"
          line2="DAY."
          line2Color="#ffffff"
          teaser="Zeit für den Kassenbon deiner Saison — jeder Deal, jeder Gewinn, dein Rekord-Transfer."
          cue="ABRECHNUNG FOLGT →"
          isCoral
        />
      );
    case 'transfers_volume':
      return <TransferReceiptSlide wrapped={wrapped} />;
    case 'transfers_king':
      return <SigningAnnouncementSlide wrapped={wrapped} />;

    case 'interlude_xp':
      return <InterludeVarSlide />;
    case 'xp':
      return <XpOptaSlide wrapped={wrapped} />;

    case 'pokal':
      return <PokalPyramidSlide wrapped={wrapped} />;

    case 'interlude_dna':
      return <InterludeScoutingSlide />;
    case 'persona':
      return <PersonaRadarSlide wrapped={wrapped} />;
    case 'card':
      return <ManagerPackReveal wrapped={wrapped} onReplay={onReplay} onClose={onClose} />;
    default:
      return null;
  }
}
