import React, { useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { RotateCcw, ChevronRight, Shield } from '../ui/icons';
import FifaManagerCard from '../ui/FifaManagerCard';
import ligaLogo from '../assets/logo.png';

// ============================================================================
// Interaktives Manager-Karten-Päckchen ("Aufreißen" wie EA FC / Sammelkarten)
//
// - Nutzer zieht mit dem Finger / der Maus über die obere Aufreißlasche
//   (live Riss-Fortschritt 0..100% + glühende Risskante) ODER tippt auf die
//   Lasche/das Pack.
// - Ab 62% Zug öffnet sich das Päckchen automatisch:
//     1. Obere Folienkappe reißt ab und fliegt weg
//     2. Vertikaler Tier-Lichtstrahl (Gold/Silber/Bronze) + scharfe SVG-Hexagon-
//        Druckwelle
//     3. Die echte Metallic-Prism FifaManagerCard fährt majestätisch hoch
//        samt diagonalem Lichtglanz.
// - data-story-interactive="true" schützt die Drag-Geste vor Story-Swipes!
// ============================================================================

const TIER_VISUAL = {
  gold: {
    label: 'GOLD EDITION',
    primary: '#f4c542',
    secondary: '#b8860b',
    foilBg: 'linear-gradient(155deg, #2a2210 0%, #14120c 48%, #241b0a 100%)',
    foilTop: 'linear-gradient(135deg, #3c2f12 0%, #1c170b 100%)',
    beam: 'linear-gradient(180deg, rgba(244,197,66,0) 0%, rgba(244,197,66,0.55) 45%, rgba(255,230,148,0.85) 55%, rgba(244,197,66,0) 100%)',
  },
  silver: {
    label: 'SILBER EDITION',
    primary: '#cfd8e3',
    secondary: '#7b8794',
    foilBg: 'linear-gradient(155deg, #20252d 0%, #111318 48%, #1c2129 100%)',
    foilTop: 'linear-gradient(135deg, #303742 0%, #181c23 100%)',
    beam: 'linear-gradient(180deg, rgba(207,216,227,0) 0%, rgba(207,216,227,0.5) 45%, rgba(255,255,255,0.8) 55%, rgba(207,216,227,0) 100%)',
  },
  bronze: {
    label: 'BRONZE EDITION',
    primary: '#e0935a',
    secondary: '#8a4a22',
    foilBg: 'linear-gradient(155deg, #291910 0%, #140e0b 48%, #22140d 100%)',
    foilTop: 'linear-gradient(135deg, #3a2315 0%, #1c120d 100%)',
    beam: 'linear-gradient(180deg, rgba(224,147,90,0) 0%, rgba(224,147,90,0.55) 45%, rgba(255,190,140,0.8) 55%, rgba(224,147,90,0) 100%)',
  },
};

const PACK_CLIP_TOP = 'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%, 0 14px)';
const PACK_CLIP_BODY = 'polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px))';

export default function ManagerPackReveal({ wrapped }) {
  const tierKey = wrapped.rating?.cardTier || 'gold';
  const visual = TIER_VISUAL[tierKey] || TIER_VISUAL.gold;
  const isElite = wrapped.rating?.level === 'Elite';

  // phase: 'sealed' | 'ripping' | 'revealed'
  const [phase, setPhase] = useState('sealed');
  const [ripProgress, setRipProgress] = useState(0); // 0..1

  const stripRef = useRef(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const hasMovedRef = useRef(false);

  const triggerOpen = () => {
    if (phase !== 'sealed') return;
    setRipProgress(1);
    setPhase('ripping');
    setTimeout(() => {
      setPhase('revealed');
    }, 520);
  };

  const resetPack = (e) => {
    e.stopPropagation();
    setPhase('sealed');
    setRipProgress(0);
  };

  const onStripPointerDown = (e) => {
    e.stopPropagation();
    if (phase !== 'sealed') return;
    draggingRef.current = true;
    hasMovedRef.current = false;
    startXRef.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onStripPointerMove = (e) => {
    e.stopPropagation();
    if (!draggingRef.current || phase !== 'sealed') return;
    const rect = stripRef.current?.getBoundingClientRect();
    const width = Math.max(140, rect?.width || 220);
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 6) hasMovedRef.current = true;
    const next = Math.max(0, Math.min(1, dx / (width * 0.72)));
    setRipProgress(next);
    if (next >= 0.62) {
      draggingRef.current = false;
      triggerOpen();
    }
  };

  const onStripPointerUp = (e) => {
    e.stopPropagation();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (!hasMovedRef.current) {
      // Einfaches Tippen auf die Lasche öffnet das Päckchen ebenfalls sofort
      triggerOpen();
    } else if (ripProgress < 0.62) {
      setRipProgress(0);
    }
  };

  const onPackTap = (e) => {
    e.stopPropagation();
    if (phase === 'sealed') triggerOpen();
  };

  return (
    <div
      data-story-interactive="true"
      className="h-full relative flex flex-col items-center justify-between py-2 text-center select-none"
    >
      {/* Header */}
      <div className="relative z-20 w-full">
        <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.22em] mb-1" style={{ color: visual.primary }}>
          <img src={ligaLogo} alt="" className="w-4 h-4 object-contain" />
          {phase === 'revealed' ? 'DEINE HINRUNDE-KARTE' : 'HINRUNDE COLLECTOR PACK'}
        </div>
        <h2 className="text-[24px] sm:text-[28px] font-black text-white leading-tight tracking-tight">
          {phase === 'revealed'
            ? `Rating ${wrapped.rating?.score ?? '—'} · ${wrapped.rating?.level || 'Bewertet'}`
            : 'Reiß dein Päckchen auf.'}
        </h2>
      </div>

      {/* Zentrale Bühne: Pack -> Lichtstrahl -> FIFA-Karte */}
      <div className="relative flex-1 w-full flex items-center justify-center my-1 overflow-visible">
        {/* Vertikaler Lichtstrahl + Hexagon-Schockwelle beim Aufreißen */}
        <AnimatePresence>
          {(phase === 'ripping' || phase === 'revealed') && (
            <>
              <Motion.div
                key="pack-beam"
                initial={{ opacity: 0, scaleX: 0.15 }}
                animate={{
                  opacity: phase === 'ripping' ? 0.95 : 0.28,
                  scaleX: phase === 'ripping' ? 1.45 : 0.9,
                }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-y-[-10%] w-40 pointer-events-none"
                style={{ background: visual.beam }}
              />

              <Motion.svg
                key="pack-wave"
                viewBox="0 0 100 100"
                className="absolute w-72 h-72 pointer-events-none"
                initial={{ scale: 0.35, opacity: 0.9 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.72, ease: 'easeOut' }}
              >
                <polygon
                  points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5"
                  fill="none"
                  stroke={visual.primary}
                  strokeWidth="1.6"
                />
              </Motion.svg>
            </>
          )}
        </AnimatePresence>

        {/* PHASE 1 & 2: VERSIEGELTES / AUFREISSENDES PÄCKCHEN */}
        <AnimatePresence>
          {phase !== 'revealed' && (
            <Motion.div
              key="foil-pack"
              initial={{ opacity: 0, y: 24, scale: 0.92 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
              }}
              exit={{ opacity: 0, scale: 0.92, y: 36, transition: { duration: 0.25 } }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-[238px] sm:w-[254px]"
            >
              {/* OBERE AUFREISSLASCHE (Tear Cap) */}
              <Motion.div
                ref={stripRef}
                onPointerDown={onStripPointerDown}
                onPointerMove={onStripPointerMove}
                onPointerUp={onStripPointerUp}
                onPointerCancel={() => {
                  draggingRef.current = false;
                  if (phase === 'sealed') setRipProgress(0);
                }}
                animate={
                  phase === 'ripping'
                    ? { x: 140, y: -56, rotate: 18, opacity: 0 }
                    : {
                        x: ripProgress * 22,
                        y: -ripProgress * 8,
                        rotate: ripProgress * 4.5,
                      }
                }
                transition={
                  phase === 'ripping'
                    ? { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0.04 }
                }
                className="relative cursor-grab active:cursor-grabbing touch-none"
                style={{
                  padding: '1.5px 1.5px 0 1.5px',
                  background: `linear-gradient(90deg, ${visual.primary}cc, rgba(255,255,255,0.35), ${visual.primary}cc)`,
                  clipPath: PACK_CLIP_TOP,
                }}
              >
                <div
                  className="px-4 py-3.5 relative overflow-hidden"
                  style={{ background: visual.foilTop, clipPath: PACK_CLIP_TOP }}
                >
                  {/* Crimped Foil Lines */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-2 opacity-30"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.6) 0 2px, transparent 2px 5px)',
                    }}
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: visual.primary }}>
                      <span>AUFREISSEN</span>
                    </div>
                    <Motion.div
                      animate={{ x: [0, 5, 0] }}
                      transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
                      className="inline-flex items-center"
                      style={{ color: visual.primary }}
                    >
                      <ChevronRight size={14} strokeWidth={3} />
                      <ChevronRight size={14} strokeWidth={3} className="-ml-2 opacity-60" />
                    </Motion.div>
                  </div>

                  {/* Fortschritts-Risslinie */}
                  <div className="mt-2 h-[3px] bg-white/10 overflow-hidden">
                    <div
                      className="h-full origin-left"
                      style={{
                        transform: `scaleX(${Math.max(0.08, ripProgress)})`,
                        background: visual.primary,
                      }}
                    />
                  </div>
                </div>
              </Motion.div>

              {/* GLÜHENDE RISSKANTE (Perforation zwischen Kappe & Körper) */}
              <div className="relative h-[4px] w-full bg-[#090a0f] flex items-center overflow-hidden">
                <div
                  className="w-full h-[2px]"
                  style={{
                    backgroundImage: `repeating-linear-gradient(90deg, ${visual.primary} 0 6px, transparent 6px 10px)`,
                    opacity: 0.45 + ripProgress * 0.55,
                  }}
                />
                {ripProgress > 0.04 && (
                  <div
                    className="absolute inset-y-0 left-0"
                    style={{
                      width: `${Math.round(ripProgress * 100)}%`,
                      background: `linear-gradient(90deg, ${visual.primary}, #ffffff)`,
                      boxShadow: `0 0 12px ${visual.primary}`,
                    }}
                  />
                )}
              </div>

              {/* UNTERER FOIL-PACK-KÖRPER */}
              <Motion.div
                onClick={onPackTap}
                animate={
                  phase === 'ripping'
                    ? { y: 42, opacity: 0, scale: 0.96 }
                    : { y: 0, opacity: 1, scale: 1 }
                }
                transition={{ duration: 0.4, ease: 'easeIn' }}
                className="relative cursor-pointer"
                style={{
                  padding: '0 1.5px 1.5px 1.5px',
                  background: `linear-gradient(180deg, ${visual.primary}bb, rgba(255,255,255,0.18), ${visual.secondary}cc)`,
                  clipPath: PACK_CLIP_BODY,
                }}
              >
                <div
                  className="relative px-5 py-7 flex flex-col items-center justify-between min-h-[268px] overflow-hidden"
                  style={{ background: visual.foilBg, clipPath: PACK_CLIP_BODY }}
                >
                  {/* Metallischer Diagonal-Glanz, der langsam übers Pack gleitet */}
                  <Motion.div
                    aria-hidden="true"
                    animate={{ x: ['-140%', '220%'] }}
                    transition={{ duration: 3.4, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                    className="absolute inset-y-0 w-24 pointer-events-none"
                    style={{
                      background: 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.14) 50%, transparent 80%)',
                    }}
                  />

                  {/* Feines Hexagon-Gitter auf der Folie */}
                  <svg viewBox="0 0 200 240" className="absolute inset-0 w-full h-full opacity-[0.14] pointer-events-none">
                    <polygon points="100,26 168,65 168,143 100,182 32,143 32,65" fill="none" stroke={visual.primary} strokeWidth="1.2" />
                    <polygon points="100,44 152,74 152,134 100,164 48,134 48,74" fill="none" stroke="#ffffff" strokeWidth="0.7" />
                  </svg>

                  <div className="relative z-10 text-[9px] font-black uppercase tracking-[0.26em] text-white/60">
                    KICKBASE LIGASYSTEM 26/27
                  </div>

                  {/* Zentrales Liga-Emblem */}
                  <div className="relative z-10 my-3 flex flex-col items-center">
                    <img src={ligaLogo} alt="" className="w-20 h-20 object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.75)]" />
                    <div
                      className="mt-3 text-[11px] font-black uppercase tracking-[0.26em]"
                      style={{ color: visual.primary }}
                    >
                      {isElite ? 'ELITE GOLD' : visual.label}
                    </div>
                    <div className="text-lg font-black text-white tracking-tight mt-0.5 uppercase">
                      MANAGER KARTE
                    </div>
                  </div>

                  {/* Untere Folien-Prägung */}
                  <div className="relative z-10 w-full pt-3 border-t border-white/10 flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">
                    <span>{wrapped.leagueName}</span>
                    <span>ST 1–{wrapped.latestMatchday}</span>
                  </div>
                </div>
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* PHASE 3: ENTHÜLLTE METALLIC-PRISM-KARTE */}
        <AnimatePresence>
          {phase === 'revealed' && (
            <Motion.div
              key="revealed-card"
              initial={{ opacity: 0, y: 42, scale: 0.76 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 170, damping: 18 }}
              className="relative z-10 w-full max-w-[260px] sm:max-w-[280px] mx-auto"
            >
              {wrapped.rating ? (
                <FifaManagerCard rating={wrapped.rating} />
              ) : (
                <div className="p-6 rounded-xl bg-[#14151c] border border-white/15">
                  <Shield size={36} className="text-amber-400 mx-auto mb-2" />
                  <div className="text-sm font-bold text-white">Noch kein Rating berechnet</div>
                </div>
              )}
            </Motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer-Hinweis / Reset */}
      <div className="relative z-20 min-h-[32px] flex items-center justify-center gap-3">
        {phase === 'sealed' ? (
          <p className="text-[11px] font-bold text-[#9aa1b3]">
            Oben nach rechts ziehen oder auf das Päckchen tippen
          </p>
        ) : phase === 'revealed' ? (
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <span className="text-xs text-[#b4bac9]">
              Top-Disziplin:{' '}
              <span className="text-white font-black">
                {wrapped.topPillars[0]?.full || 'Kader'} ({wrapped.topPillars[0]?.value ?? '—'})
              </span>
              {wrapped.topPillars[0]?.leagueRank === 1 ? ' · #1 der Liga' : ''}
            </span>
            <button
              type="button"
              onClick={resetPack}
              aria-label="Päckchen nochmal aufreißen"
              className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Nochmal</span>
            </button>
          </div>
        ) : (
          <span className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: visual.primary }}>
            Wird geöffnet…
          </span>
        )}
      </div>
    </div>
  );
}
