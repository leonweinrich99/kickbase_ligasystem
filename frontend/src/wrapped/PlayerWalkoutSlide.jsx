import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { RotateCcw } from '../ui/icons';
import kaderLogo from '../assets/kader_logo.png';
import { formatPoints } from './wrappedData';
import { BroadcastRule, ChamferPill } from './WrappedArt';

// ============================================================================
// 3-Beat Football Player Walkout (EA FC / Bundesliga Tunnel-Stil)
// Randloser Spielertunnel + Scheinwerfer liegen im äußeren Story-Viewport!
// Farblich abgestimmt auf Kapitel 2 (Liga-Farbe).
// ============================================================================

export default function PlayerWalkoutSlide({ wrapped }) {
  const mvp = wrapped.players.topPlayers?.[0] || null;
  const favClub = wrapped.players.favoriteClub;
  const accent = wrapped.leagueColor || '#4ba6ff';
  const [beat, setBeat] = useState(0);
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setBeat(1), 1150);
    const t2 = setTimeout(() => setBeat(2), 2350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [mvp?.id]);

  if (!mvp) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-[#8b92a5]">
        Keine Aufstellungsdaten vorhanden.
      </div>
    );
  }

  const replayWalkout = (e) => {
    e.stopPropagation();
    setBeat(0);
    setTimeout(() => setBeat(1), 1150);
    setTimeout(() => setBeat(2), 2350);
  };

  const polyPortrait = 'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)';

  return (
    <div className="h-full relative flex flex-col justify-between py-2">
      {/* Top Walkout Broadcast Header */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <img src={kaderLogo} alt="" className="w-6 h-6 object-contain" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>
            DEIN #1 MVP · WALKOUT
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((b) => (
            <span
              key={b}
              className="h-1 w-4 transition-colors duration-300"
              style={{ background: beat >= b ? accent : 'rgba(255,255,255,0.18)' }}
            />
          ))}
        </div>
      </div>

      {/* Zentrale Walkout-Bühne */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center my-2">
        <AnimatePresence mode="wait">
          {beat === 0 && (
            <Motion.div
              key="walkout-pos"
              initial={{ opacity: 0, scale: 0.74 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.2, transition: { duration: 0.26 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center"
            >
              <div className="text-[11px] font-black uppercase tracking-[0.34em] mb-2" style={{ color: accent }}>
                POSITION
              </div>
              <div className="text-[84px] sm:text-[96px] font-black uppercase leading-none tracking-tighter text-white">
                {mvp.positionLabel || 'MVP'}
              </div>
              <div className="mt-2 text-xs font-black uppercase tracking-[0.3em] text-white/60">
                {mvp.positionFull || 'STAMMKRÄFTE'}
              </div>
            </Motion.div>
          )}

          {beat === 1 && (
            <Motion.div
              key="walkout-club"
              initial={{ opacity: 0, scale: 0.74 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.2, transition: { duration: 0.26 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center"
            >
              <div className="text-[11px] font-black uppercase tracking-[0.34em] mb-4" style={{ color: accent }}>
                VEREIN
              </div>
              {mvp.teamImagePath && !crestFailed ? (
                <img
                  src={`https://kickbase.b-cdn.net/${mvp.teamImagePath}`}
                  alt={mvp.teamName}
                  onError={() => setCrestFailed(true)}
                  className="w-28 h-28 object-contain"
                />
              ) : (
                <div className="text-4xl font-black uppercase text-white tracking-tight">
                  {mvp.teamName || 'BUNDESLIGA'}
                </div>
              )}
              <div className="mt-4 text-xl font-black uppercase tracking-[0.18em] text-white">
                {mvp.teamName || 'BUNDESLIGA'}
              </div>
            </Motion.div>
          )}

          {beat === 2 && (
            <Motion.div
              key="walkout-player"
              initial={{ opacity: 0, y: 30, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full flex flex-col items-center"
            >
              {/* Übergroßer Nachname an der Rückwand */}
              <Motion.div
                aria-hidden="true"
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 0.08, x: 0 }}
                transition={{ duration: 0.65 }}
                className="absolute inset-x-[-20px] top-[6%] pointer-events-none select-none overflow-hidden whitespace-nowrap"
              >
                <span className="text-[76px] sm:text-[88px] font-black uppercase tracking-tighter leading-none" style={{ color: accent }}>
                  {mvp.lastName}
                </span>
              </Motion.div>

              {/* Spieler-Portrait im scharfen Oktagon-Rahmen + Vereinswappen */}
              <div className="relative z-10 mb-4">
                <div
                  style={{
                    width: 146,
                    height: 146,
                    padding: '2px',
                    background: `linear-gradient(145deg, ${accent}, #ffffff)`,
                    clipPath: polyPortrait,
                  }}
                >
                  <div
                    className="w-full h-full bg-[#0c0e14] flex items-center justify-center overflow-hidden"
                    style={{ clipPath: polyPortrait }}
                  >
                    {mvp.imagePath && !portraitFailed ? (
                      <img
                        src={`https://kickbase.b-cdn.net/${mvp.imagePath}`}
                        alt={mvp.name}
                        onError={() => setPortraitFailed(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-3xl font-black text-white uppercase">
                        {(mvp.name || '?').slice(0, 2)}
                      </span>
                    )}
                  </div>
                </div>

                {mvp.teamImagePath && !crestFailed && (
                  <div
                    className="absolute -bottom-2 -right-2 w-11 h-11 bg-[#090b10] border flex items-center justify-center p-1.5 shadow-xl"
                    style={{ borderColor: `${accent}88` }}
                  >
                    <img
                      src={`https://kickbase.b-cdn.net/${mvp.teamImagePath}`}
                      alt={mvp.teamName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="relative z-10">
                <ChamferPill border={`${accent}66`} bg={`${accent}22`} color="#ffffff">
                  {mvp.positionLabel} · {mvp.teamName || 'Bundesliga'}
                </ChamferPill>

                <h2 className="text-[30px] sm:text-[34px] font-black uppercase text-white leading-none tracking-tight mt-2.5">
                  {mvp.name}
                </h2>

                <BroadcastRule color={accent} delay={0.18} className="max-w-[160px] mx-auto my-3.5" />

                <div className="text-[54px] sm:text-[60px] font-black leading-none tabular-nums" style={{ color: accent }}>
                  {formatPoints(mvp.totalPoints)}
                </div>
                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-white/75 mt-1.5">
                  PUNKTE IN {mvp.starts} EINSÄTZEN · Ø {mvp.avgPoints} / ST
                </div>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="relative z-20 flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[10px]">
        <span className="font-bold text-[#a1a8b8] truncate">
          {favClub ? `Meistgenutzter Club: ${favClub.teamName} (${favClub.sharePct}%)` : 'Season 1 MVP'}
        </span>
        {beat === 2 && (
          <button
            type="button"
            data-story-interactive="true"
            onClick={replayWalkout}
            className="inline-flex items-center gap-1 font-black uppercase tracking-widest shrink-0 cursor-pointer"
            style={{ color: accent }}
          >
            <RotateCcw size={11} />
            <span>Walkout</span>
          </button>
        )}
      </div>
    </div>
  );
}
