import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { Check, Flame, X } from '../ui/icons';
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
  TCG_CONFIG,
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
 * Minimalistische tägliche Anmelde-Belohnung:
 * Tag 1 -> 50 Pkt ... Tag 7+ -> max. 200 Pkt.
 */
export default function DailyLoginRewardModal() {
  const {
    user,
    profile,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
  } = useAuth();
  const tour = useTour();
  const { pathname } = useLocation();

  const [splashActive, setSplashActive] = useState(() => isSplashVisible());
  const [open, setOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedResult, setClaimedResult] = useState(null);
  const [statusTick, setStatusTick] = useState(0);
  const closeTimerRef = useRef(null);

  const hasAccess =
    TCG_CONFIG.dailyLoginBonusEnabled &&
    canSeeTcg({ isAdmin, isApproved, isFirebaseConfigured });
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
    return () => {
      window.removeEventListener(TCG_STATE_UPDATED_EVENT, onExt);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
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

    const timer = window.setTimeout(() => setOpen(true), 600);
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
        closeTimerRef.current = window.setTimeout(() => setOpen(false), 950);
      } else {
        setOpen(false);
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    if (!claimedResult) markSnoozedToday();
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          key="daily-login-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="theme-dark-locked fixed inset-0 z-[84] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label="Tages-Bonus"
        >
          <Motion.div
            key="daily-login-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="oct-box relative w-full max-w-[296px] bg-[#0e1017] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
            style={{ '--oct-bd': 'rgba(255, 255, 255, 0.12)' }}
          >
            {/* Minimaler Kopf */}
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.2em] text-[#ff7056]">
                <Flame size={11} />
                <span>Tag {activeDay}</span>
              </span>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Schließen"
                className="w-7 h-7 flex items-center justify-center text-white/45 hover:text-white cursor-pointer transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Fokus: Punktezahl */}
            <div className="text-center my-5">
              <div className="text-4xl font-black tabular-nums tracking-tight text-white leading-none">
                +{rewardPoints}
                <span className="text-sm font-extrabold text-[#f4c542] ml-1.5">Pkt</span>
              </div>
            </div>

            {/* Schlanke 7-Tage-Leiste (50 -> 200) */}
            <div className="grid grid-cols-7 gap-1.5 mb-5">
              {DAILY_LOGIN_REWARDS.map((pts, idx) => {
                const dayNum = idx + 1;
                const done = claimedResult
                  ? dayNum <= displayDayClamped
                  : dayNum < displayDayClamped;
                const current = !claimedResult && dayNum === displayDayClamped;
                return (
                  <div key={dayNum} className="flex flex-col items-center gap-1">
                    <span
                      className="w-full h-1.5 rounded-full transition-colors"
                      style={{
                        backgroundColor: done
                          ? '#22c55e'
                          : current
                            ? '#ff5c3e'
                            : 'rgba(255,255,255,0.12)',
                      }}
                    />
                    <span
                      className={`text-[9px] font-bold tabular-nums ${
                        current
                          ? 'text-white'
                          : done
                            ? 'text-emerald-400/80'
                            : 'text-white/30'
                      }`}
                    >
                      {pts}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Einzelner cleaner Action-Button */}
            <button
              type="button"
              disabled={claiming}
              onClick={claimedResult ? handleClose : handleClaim}
              className={`oct-md oct-bd-none w-full py-2.5 text-xs font-black uppercase tracking-[0.18em] inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
                claimedResult
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white'
              }`}
            >
              {claimedResult ? (
                <>
                  <Check size={14} />
                  <span>Eingesammelt</span>
                </>
              ) : (
                <span>Einsammeln</span>
              )}
            </button>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
