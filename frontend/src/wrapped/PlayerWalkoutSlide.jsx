import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { RotateCcw } from '../ui/icons';
import kaderLogo from '../assets/kader_logo.png';
import { formatPoints } from './wrappedData';
import { StadiumTunnelSvg, BroadcastRule, ChamferPill } from './WrappedArt';

// ============================================================================
// 3-Beat Football Player Walkout (EA FC / Bundesliga Tunnel-Stil)
//
// Beat 0 (0.0s - 1.1s): Position flammt im Spielertunnel auf (ABW / MF / ST / TW)
// Beat 1 (1.1s - 2.3s): Echtes Bundesliga-Vereinswappen fährt aus dem Licht
// Beat 2 (2.3s+):       WALKOUT! Dein #1 MVP betritt den Platz – übergroßer
//                       Nachname an der Rückwand, Portrait, Gesamtpunkte & Stats
// ============================================================================

export default function PlayerWalkoutSlide({ wrapped }) {
  const mvp = wrapped.players.topPlayers?.[0] || null;
  const favClub = wrapped.players.favoriteClub;
  const [beat, setBeat] = useState(0); // 0 = position, 1 = club, 2 = player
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
    <div className="h-full relative flex flex-col justify-between py-2 overflow-hidden">
      <StadiumTunnelSvg accent="#10b981" intensity={beat === 2 ? 1.25 : 0.9} />

      {/* Top Walkout Broadcast Header */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <img src={kaderLogo} alt="" className="w-6 h-6 object-contain" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-400">
            DEIN #1 MVP · WALKOUT
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((b) => (
            <span
              key={b}
              className="h-1 w-4 transition-colors duration-300"
              style={{ background: beat >= b ? '#10b981' : 'rgba(255,255,255,0.18)' }}
            />
          ))}
        </div>
      </div>

      {/* Zentrale Walkout-Bühne */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center my-2">
        <AnimatePresence mode="wait">
          {/* BEAT 0: POSITION */}
          {beat === 0 && (
            <Motion.div
              key="walkout-pos"
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.25, transition: { duration: 0.28 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center"
            >
              <div className="text-[11px] font-black uppercase tracking-[0.34em] text-emerald-400 mb-2">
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

          {/* BEAT 1: BUNDESLIGA-VEREINSWAPPEN */}
          {beat === 1 && (
            <Motion.div
              key="walkout-club"
              initial={{ opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.25, transition: { duration: 0.28 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center"
            >
              <div className="text-[11px] font-black uppercase tracking-[0.34em] text-emerald-400 mb-4">
                VEREIN
              </div>
              {mvp.teamImagePath && !crestFailed ? (
                <img
                  src={`https://kickbase.b-cdn.net/${mvp.teamImagePath}`}
                  alt={mvp.teamName}
                  onError={() => setCrestFailed(true)}
                  className="w-28 h-28 object-contain drop-shadow-[0_14px_30px_rgba(16,185,129,0.35)]"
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

          {/* BEAT 2: THE WALKOUT */}
          {beat === 2 && (
            <Motion.div
              key="walkout-player"
              initial={{ opacity: 0, y: 34, scale: 0.86 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full flex flex-col items-center"
            >
              {/* Übergroßer Nachname an der Tunnel-Rückwand */}
              <Motion.div
                aria-hidden="true"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 0.085, x: 0 }}
                transition={{ duration: 0.7 }}
                className="absolute inset-x-[-20px] top-[6%] pointer-events-none select-none overflow-hidden whitespace-nowrap"
              >
                <span className="text-[76px] sm:text-[88px] font-black uppercase tracking-tighter text-emerald-300 leading-none">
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
                    background: 'linear-gradient(145deg, #34d399, #f4c542)',
                    clipPath: polyPortrait,
                  }}
                >
                  <div
                    className="w-full h-full bg-[#0c1512] flex items-center justify-center overflow-hidden"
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
                      <span className="text-3xl font-black text-emerald-300 uppercase">
                        {(mvp.name || '?').slice(0, 2)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Echtes Vereinswappen unten rechts am Rahmen */}
                {mvp.teamImagePath && !crestFailed && (
                  <div className="absolute -bottom-2 -right-2 w-11 h-11 bg-[#08110e] border border-emerald-400/60 flex items-center justify-center p-1.5 shadow-xl">
                    <img
                      src={`https://kickbase.b-cdn.net/${mvp.teamImagePath}`}
                      alt={mvp.teamName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Name & Position/Verein */}
              <div className="relative z-10">
                <ChamferPill border="rgba(52,211,153,0.55)" bg="rgba(16,185,129,0.16)" color="#6ee7b7">
                  {mvp.positionLabel} · {mvp.teamName || 'Bundesliga'}
                </ChamferPill>

                <h2 className="text-[30px] sm:text-[34px] font-black uppercase text-white leading-none tracking-tight mt-2.5">
                  {mvp.name}
                </h2>

                <BroadcastRule color="#10b981" delay={0.18} className="max-w-[160px] mx-auto my-3.5" />

                {/* Monumentale Punktezahl */}
                <div className="text-[54px] sm:text-[60px] font-black text-emerald-400 leading-none tabular-nums">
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

      {/* Footer: Stamm-Verein & Walkout-Replay */}
      <div className="relative z-20 flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[10px]">
        <span className="font-bold text-[#a1a8b8] truncate">
          {favClub ? `Meistgenutzter Club: ${favClub.teamName} (${favClub.sharePct}%)` : 'Hinrunde MVP'}
        </span>
        {beat === 2 && (
          <button
            type="button"
            data-story-interactive="true"
            onClick={replayWalkout}
            className="inline-flex items-center gap-1 font-black uppercase tracking-widest text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span>Walkout</span>
          </button>
        )}
      </div>
    </div>
  );
}
