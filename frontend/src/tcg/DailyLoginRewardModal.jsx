import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { Check, Flame, Layers, Sparkles, X } from '../ui/icons';
import { useAuth } from '../AuthContext';
import { useTour } from '../Tour';
import { isSplashVisible, subscribeSplashVisible } from '../appLoadState';
import { CURRENT_PUSH_PROMPT_VERSION, isPushConfigured } from '../pushNotifications';
import {
  WRAPPED_CONFIG,
  canSeeWrapped,
  isWrappedModalSeen,
  isWrappedModalSnoozed,
} from '../wrapped/wrappedConfig';
import {
  canSeeTcg,
  DAILY_LOGIN_REWARDS,
  getBerlinDateKey,
} from './tcgConfig';
import {
  claimDailyLoginForUser,
  computeDailyLoginStatus,
  getMergedTcgState,
  TCG_STATE_UPDATED_EVENT,
} from './tcgStore';

const SNOOZE_KEY = 'kb_daily_login_reward_snoozed_v1';

const isSnoozedToday = () => {
  try {
    return window.sessionStorage.getItem(SNOOZE_KEY) === getBerlinDateKey();
  } catch {
    return false;
  }
};

const markSnoozedToday = () => {
  try {
    window.sessionStorage.setItem(SNOOZE_KEY, getBerlinDateKey());
  } catch {
    // ignore
  }
};

/**
 * Tägliche Anmelde-Belohnung:
 * Erscheint einmal pro Tag beim Öffnen der App, steigert sich pro Tag in Folge
 * (50 -> 75 -> 100 -> 125 -> 150 -> 175 -> max. 200 Pkt/Tag).
 * Kollidiert nicht mit Splash, Tour, Push-Prompt oder Wrapped-Modal und
 * respektiert `TCG_CONFIG.isPublic` (Admin-Preview).
 */
export default function DailyLoginRewardModal() {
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
  const [claiming, setClaiming] = useState(false);
  const [claimedResult, setClaimedResult] = useState(null);
  const [statusTick, setStatusTick] = useState(0);

  const hasAccess = canSeeTcg({ isAdmin, isApproved, isFirebaseConfigured });
  const isOnWrappedRoute =
    pathname === WRAPPED_CONFIG.route || pathname === WRAPPED_CONFIG.adminRoute;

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

  const wrappedModalPending = Boolean(
    canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured }) &&
      !isOnWrappedRoute &&
      !isWrappedModalSeen(user?.uid) &&
      !isWrappedModalSnoozed()
  );

  useEffect(() => {
    return subscribeSplashVisible((visible) => setSplashActive(visible));
  }, []);

  useEffect(() => {
    const onExt = () => setStatusTick((t) => t + 1);
    window.addEventListener(TCG_STATE_UPDATED_EVENT, onExt);
    return () => window.removeEventListener(TCG_STATE_UPDATED_EVENT, onExt);
  }, []);

  const merged = hasAccess ? getMergedTcgState(profile, user?.uid) : null;
  const loginStatus = merged ? computeDailyLoginStatus(merged.loginStreak) : null;

  useEffect(() => {
    if (
      !hasAccess ||
      !user?.uid ||
      splashActive ||
      tour?.isActive ||
      isOnWrappedRoute ||
      pushPromptPending ||
      wrappedModalPending ||
      claimedResult
    ) {
      return undefined;
    }
    if (!loginStatus || loginStatus.claimedToday || isSnoozedToday()) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    hasAccess,
    user?.uid,
    splashActive,
    tour?.isActive,
    isOnWrappedRoute,
    pushPromptPending,
    wrappedModalPending,
    loginStatus?.claimedToday,
    statusTick,
    claimedResult,
  ]);

  if (!hasAccess || !loginStatus) return null;

  const activeDay = claimedResult ? claimedResult.streak : loginStatus.nextStreak;
  const displayDayClamped = Math.min(DAILY_LOGIN_REWARDS.length, Math.max(1, activeDay));
  const rewardPoints = claimedResult ? claimedResult.reward : loginStatus.todayReward;
  const firstName = effectiveKickbaseName || profile?.displayName?.split(' ')[0] || null;

  const handleClaim = async () => {
    if (claiming || claimedResult) return;
    setClaiming(true);
    try {
      const res = await claimDailyLoginForUser({
        uid: user?.uid,
        profile,
        isFirebaseConfigured,
      });
      if (res.ok) {
        setClaimedResult(res);
      } else {
        setOpen(false);
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleClose = () => {
    if (!claimedResult) markSnoozedToday();
    setOpen(false);
  };

  const handleGoToAlbum = () => {
    setOpen(false);
    navigate('/account/cards');
  };

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          key="daily-login-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="theme-dark-locked fixed inset-0 z-[84] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Tägliche Anmelde-Belohnung"
        >
          <Motion.div
            key="daily-login-card"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="oct-box relative w-full max-w-[365px] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
            style={{
              background:
                'linear-gradient(155deg, rgba(255,92,62,0.2) 0%, rgba(14,15,22,0.98) 46%, rgba(244,197,66,0.14) 100%)',
              '--oct-bd': 'rgba(255, 92, 62, 0.5)',
            }}
          >
            <div className="relative z-10 p-5">
              {/* Kopfzeile */}
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <span className="oct-pill px-2.5 py-1 bg-[#ff5c3e]/20 text-[#ff8a73] text-[9px] font-black uppercase tracking-[0.18em] inline-flex items-center gap-1">
                  <Flame size={11} />
                  <span>Tag {activeDay} · Login-Serie</span>
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Schließen"
                  className="oct-sm w-7 h-7 bg-white/[0.06] hover:bg-white/[0.14] text-[#9aa1b3] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Haupt-Belohnung */}
              <div className="text-center">
                {firstName && (
                  <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#9aa1b3]">
                    Willkommen zurück, {firstName}
                  </div>
                )}
                <div className="mt-1.5 text-3xl font-black tabular-nums text-white leading-none">
                  +{rewardPoints}{' '}
                  <span className="text-sm font-black uppercase tracking-wider text-[#f4c542]">
                    Punkte
                  </span>
                </div>
                <p className="text-[11px] text-[#b4bac9] mt-1.5 leading-snug">
                  {claimedResult
                    ? `Deinem Sammelkarten-Konto gutgeschrieben! Morgen warten +${claimedResult.tomorrowReward} Pkt.`
                    : 'Jeden Tag anmelden steigert deinen Login-Bonus bis max. 200 Pkt/Tag.'}
                </p>
              </div>

              {/* 7-Tage-Serie (50 -> 200 max) */}
              <div className="grid grid-cols-7 gap-1 mt-4">
                {DAILY_LOGIN_REWARDS.map((pts, idx) => {
                  const dayNum = idx + 1;
                  const isCompleted = claimedResult
                    ? dayNum <= displayDayClamped
                    : dayNum < displayDayClamped;
                  const isToday = !claimedResult && dayNum === displayDayClamped;
                  return (
                    <div
                      key={dayNum}
                      className={`oct-sm py-1.5 px-0.5 flex flex-col items-center justify-center text-center border transition-all ${
                        isToday
                          ? 'bg-[#ff5c3e]/25 border-[#ff5c3e] scale-[1.04]'
                          : isCompleted
                            ? 'bg-emerald-500/15 border-emerald-400/40'
                            : 'bg-white/[0.03] border-white/[0.08]'
                      }`}
                    >
                      <span
                        className={`text-[7.5px] font-black uppercase tracking-wider ${
                          isToday
                            ? 'text-[#ff8a73]'
                            : isCompleted
                              ? 'text-emerald-300'
                              : 'text-[#788092]'
                        }`}
                      >
                        {dayNum === 7 ? '7+' : `T${dayNum}`}
                      </span>
                      <span
                        className={`text-[10px] font-black tabular-nums leading-tight mt-0.5 ${
                          isToday
                            ? 'text-white'
                            : isCompleted
                              ? 'text-emerald-200'
                              : 'text-gray-300'
                        }`}
                      >
                        {isCompleted ? <Check size={11} className="mx-auto my-0.5" /> : pts}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Aktionen */}
              <div className="mt-4 space-y-2">
                {!claimedResult ? (
                  <>
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaim}
                      className="oct-md oct-bd-none w-full py-3 px-4 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-[0_12px_26px_-10px_rgba(255,92,62,0.9)]"
                    >
                      <Sparkles size={14} />
                      <span>+{rewardPoints} Punkte abholen</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="w-full py-1.5 text-[11px] font-bold text-[#8b92a5] hover:text-white cursor-pointer"
                    >
                      Später abholen
                    </button>
                  </>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleGoToAlbum}
                      className="oct-md oct-bd-none flex-1 py-2.5 px-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Layers size={13} />
                      <span>Zu den Packs</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="oct-md px-4 py-2.5 bg-white/[0.07] hover:bg-white/[0.14] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Fertig
                    </button>
                  </div>
                )}
              </div>
            </div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
