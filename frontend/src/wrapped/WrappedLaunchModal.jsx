import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { Play, Sparkles, X } from '../ui/icons';
import { useAuth } from '../AuthContext';
import { useTour } from '../Tour';
import { isSplashVisible, subscribeSplashVisible } from '../appLoadState';
import { CURRENT_PUSH_PROMPT_VERSION, isPushConfigured } from '../pushNotifications';
import archiveLogo from '../assets/archive_logo.png';
import ligaLogo from '../assets/logo.png';
import advisorLogo from '../assets/advisor_logo.png';
import newsLogo from '../assets/news_logo.png';
import pokalLogo from '../assets/pokal_logo.png';
import {
  WRAPPED_CONFIG,
  WRAPPED_MODAL_TEST_EVENT,
  canSeeWrapped,
  isWrappedModalSeen,
  isWrappedModalSnoozed,
  markWrappedModalSeen,
  markWrappedModalSnoozed,
} from './wrappedConfig';

const HIGHLIGHTS = [
  { label: 'MVP-Walkout', img: ligaLogo },
  { label: 'Transfer-Bilanz', img: advisorLogo },
  { label: 'xP-Urteil', img: newsLogo },
  { label: 'Pokal & Karte', img: pokalLogo },
];

/**
 * Vollbild-Einladung beim App-Start, sobald der Nutzer in der App ist.
 * Wartet sauber, bis der AppSplashOverlay ausgeblendet ist, kollidiert nicht
 * mit der Neulings-Tour oder dem Push-Prompt-Modal und respektiert die
 * Admin-Freigabe (`WRAPPED_CONFIG.isPublic`).
 */
export default function WrappedLaunchModal() {
  const {
    user,
    profile,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    effectiveKickbaseName,
  } = useAuth();
  const tour = useTour();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [splashActive, setSplashActive] = useState(() => isSplashVisible());
  const [open, setOpen] = useState(false);
  const [forcedByTest, setForcedByTest] = useState(false);

  const hasAccess = canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured });
  const isOnWrappedRoute =
    pathname === WRAPPED_CONFIG.route || pathname === WRAPPED_CONFIG.adminRoute;

  // Nicht mit dem Push-Setup-Popup kollidieren, falls dieses gerade fällig ist
  const pushPromptPending = Boolean(
    user &&
      profile &&
      isApproved &&
      isPushConfigured() &&
      (profile.pushPromptVersion || 0) < CURRENT_PUSH_PROMPT_VERSION &&
      (() => {
        try {
          return window.sessionStorage.getItem('kickbase_push_prompt_snoozed_v2') !== '1';
        } catch {
          return true;
        }
      })()
  );

  useEffect(() => {
    const unsub = subscribeSplashVisible((visible) => {
      setSplashActive(visible);
    });
    return unsub;
  }, []);

  // Admin-Test-Event zum jederzeitigen erneuten Öffnen des Popups
  useEffect(() => {
    if (!isAdmin) return undefined;
    const onTestOpen = () => {
      setForcedByTest(true);
      setOpen(true);
    };
    window.addEventListener(WRAPPED_MODAL_TEST_EVENT, onTestOpen);
    return () => window.removeEventListener(WRAPPED_MODAL_TEST_EVENT, onTestOpen);
  }, [isAdmin]);

  useEffect(() => {
    if (forcedByTest) return undefined;
    if (!hasAccess || splashActive || tour?.isActive || isOnWrappedRoute || pushPromptPending) {
      return undefined;
    }
    if (isWrappedModalSeen(user?.uid) || isWrappedModalSnoozed()) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [
    forcedByTest,
    hasAccess,
    splashActive,
    tour?.isActive,
    isOnWrappedRoute,
    pushPromptPending,
    user?.uid,
  ]);

  const handleOpenWrapped = () => {
    markWrappedModalSeen(user?.uid);
    setForcedByTest(false);
    setOpen(false);
    navigate(WRAPPED_CONFIG.route);
  };

  const handleSnooze = () => {
    markWrappedModalSnoozed();
    setForcedByTest(false);
    setOpen(false);
  };

  const handleDismissForever = () => {
    markWrappedModalSeen(user?.uid);
    setForcedByTest(false);
    setOpen(false);
  };

  if (!hasAccess) return null;

  const firstName =
    effectiveKickbaseName || profile?.displayName?.split(' ')[0] || null;

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          key="wrapped-launch-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="theme-dark-locked fixed inset-0 z-[85] bg-black/82 backdrop-blur-md flex items-center justify-center p-4"
          onClick={handleSnooze}
          role="dialog"
          aria-modal="true"
          aria-label="Season 1 Wrapped öffnen"
        >
          <Motion.div
            key="wrapped-launch-card"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="oct-box relative w-full max-w-[390px] overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.9)]"
            style={{
              background:
                'linear-gradient(155deg, rgba(255,92,62,0.22) 0%, rgba(16,17,24,0.97) 44%, rgba(168,85,247,0.22) 100%)',
              '--oct-bd': 'rgba(255, 92, 62, 0.52)',
            }}
          >
            {/* Subtiles Hexagon-Muster im Hintergrund */}
            <svg
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.06]"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern id="wrapped-modal-hex" width="44" height="38" patternUnits="userSpaceOnUse">
                  <polygon
                    points="22,1.5 41,12 41,33.5 22,44 3,33.5 3,12"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#wrapped-modal-hex)" />
            </svg>

            {/* Ambient Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-48 rounded-full blur-3xl opacity-35"
              style={{
                background: 'radial-gradient(circle, #ff5c3e 0%, #a855f7 60%, transparent 100%)',
              }}
            />

            <div className="relative z-10 p-5 sm:p-6">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="oct-pill px-2.5 py-1 bg-[#ff5c3e]/20 text-[#ff8a73] text-[9px] font-black uppercase tracking-[0.18em] inline-flex items-center gap-1">
                    <Sparkles size={10} />
                    <span>{WRAPPED_CONFIG.eyebrow}</span>
                  </span>
                  {!WRAPPED_CONFIG.isPublic && (
                    <span className="oct-pill px-2 py-1 bg-purple-500/25 text-purple-200 text-[8px] font-black uppercase tracking-[0.16em]">
                      Admin-Preview
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleSnooze}
                  aria-label="Schließen"
                  className="oct-sm w-8 h-8 bg-white/[0.06] hover:bg-white/[0.14] text-[#9aa1b3] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Hero Emblem + Copy */}
              <div className="text-center">
                <div className="relative mx-auto w-20 h-20 mb-3.5 flex items-center justify-center">
                  <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-[#ff5c3e]/35 to-purple-500/35 blur-md" />
                  <img
                    src={archiveLogo}
                    alt="Season 1 Wrapped"
                    className="relative w-16 h-16 object-contain drop-shadow-[0_10px_22px_rgba(255,92,62,0.45)]"
                  />
                </div>

                {firstName && (
                  <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#b4bac9] mb-1">
                    Hey {firstName}
                  </div>
                )}

                <h2 className="text-[22px] sm:text-2xl font-black uppercase tracking-tight text-white leading-[1.08]">
                  {WRAPPED_CONFIG.title}
                </h2>

                <p className="text-xs sm:text-[13px] text-[#b8bfd0] mt-2.5 leading-relaxed">
                  {WRAPPED_CONFIG.subtitle}
                </p>
              </div>

              {/* Highlight Pills */}
              <div className="grid grid-cols-2 gap-2 mt-4">
                {HIGHLIGHTS.map((item) => (
                  <div
                    key={item.label}
                    className="oct-sm bg-white/[0.045] px-2.5 py-2 flex items-center gap-2"
                    style={{ '--oct-bd': 'rgba(255,255,255,0.09)' }}
                  >
                    <img src={item.img} alt="" className="w-4 h-4 object-contain shrink-0" />
                    <span className="text-[10px] font-black uppercase tracking-wider text-gray-200 truncate">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleOpenWrapped}
                  className="oct-md oct-bd-none w-full py-3.5 px-5 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-[0_14px_30px_-10px_rgba(255,92,62,0.9)]"
                >
                  <Play size={14} />
                  <span>{WRAPPED_CONFIG.ctaLabel}</span>
                </button>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleSnooze}
                    className="flex-1 oct-sm py-2.5 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] font-bold text-gray-300 hover:text-white transition-colors cursor-pointer"
                    style={{ '--oct-bd': 'rgba(255,255,255,0.1)' }}
                  >
                    Später
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissForever}
                    className="flex-1 py-2.5 text-[11px] font-bold text-[#788092] hover:text-[#b4bac9] transition-colors cursor-pointer"
                  >
                    Nicht mehr zeigen
                  </button>
                </div>
              </div>

              <div className="mt-3 text-center text-[10px] text-[#767e90]">
                Jederzeit erneut abrufbar im Tab <span className="text-gray-300 font-bold">Account</span>.
              </div>
            </div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
