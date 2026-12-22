import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Link2, Sparkles } from '../ui/icons';
import { useAuth } from '../AuthContext';
import { useBackNavigation } from '../useBackNavigation';
import { markInitialDataReady } from '../appLoadState';
import archiveLogo from '../assets/archive_logo.png';
import { loadWrappedBundle, buildManagerWrapped } from './wrappedData';
import WrappedStory from './WrappedStory';
import {
  WRAPPED_CONFIG,
  canSeeWrapped,
  markWrappedModalSeen,
} from './wrappedConfig';

export default function WrappedPlayerPage() {
  const {
    user,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    effectiveKickbaseId,
  } = useAuth();
  const goBack = useBackNavigation('/account');

  const hasAccess = canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured });

  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    markInitialDataReady();
  }, []);

  useEffect(() => {
    if (!hasAccess) return;
    markWrappedModalSeen(user?.uid);
  }, [hasAccess, user?.uid]);

  useEffect(() => {
    if (!hasAccess) return undefined;
    let cancelled = false;
    loadWrappedBundle()
      .then((b) => {
        if (!cancelled) {
          setBundle(b);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Daten konnten nicht geladen werden.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess]);

  const ownWrapped = useMemo(() => {
    if (!bundle || !effectiveKickbaseId) return null;
    return buildManagerWrapped(bundle, effectiveKickbaseId);
  }, [bundle, effectiveKickbaseId]);

  const handleClose = useCallback(() => {
    goBack();
  }, [goBack]);

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <div className="text-center card-surface oct-box rounded-2xl p-8 max-w-sm w-full">
          <img src={archiveLogo} alt="" className="w-14 h-14 object-contain mx-auto mb-4" />
          <h1 className="text-lg font-black text-white uppercase mb-2.5">Season 1 Wrapped</h1>
          <p className="text-sm text-[#8b92a5] mb-6 leading-relaxed">
            Das Season 1 Wrapped befindet sich noch in der finalen Prüfung und wird in Kürze für alle Manager freigeschaltet.
          </p>
          <Link
            to="/"
            className="inline-block text-[#ff5c3e] text-xs font-black uppercase tracking-widest hover:text-white transition-colors"
          >
            Zurück zum Ligasystem
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-6">
        <div className="text-center max-w-xs w-full space-y-4">
          <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#ff5c3e]/20 blur-xl animate-pulse" />
            <img src={archiveLogo} alt="" className="relative w-14 h-14 object-contain animate-pulse" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.24em] text-[#ff5c3e] mb-1">
              {WRAPPED_CONFIG.eyebrow}
            </div>
            <div className="text-sm font-black text-white uppercase tracking-wider flex items-center justify-center gap-1.5">
              <Zap size={14} className="text-[#ff5c3e]" />
              <span>Lade dein Wrapped…</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <div className="text-center card-surface oct-box rounded-2xl p-7 max-w-sm w-full space-y-4">
          <h1 className="text-base font-black text-white uppercase">Wrapped nicht verfügbar</h1>
          <p className="text-xs text-rose-400 leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={handleClose}
            className="oct-md oct-bd-none px-5 py-2.5 bg-[#ff5c3e] text-white text-xs font-black uppercase tracking-widest cursor-pointer"
          >
            Zurück
          </button>
        </div>
      </div>
    );
  }

  if (!ownWrapped) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <div className="text-center card-surface oct-box rounded-2xl p-7 max-w-sm w-full space-y-4">
          <div className="w-12 h-12 oct-sm oct-bd-none bg-[#ff5c3e]/15 text-[#ff5c3e] flex items-center justify-center mx-auto">
            <Link2 size={22} />
          </div>
          <h1 className="text-base font-black text-white uppercase tracking-tight">
            Kickbase-Account verknüpfen
          </h1>
          <p className="text-xs text-[#9aa1b3] leading-relaxed">
            Verbinde zuerst deinen Kickbase-Account in deinem Profil, damit wir dein persönliches Season 1 Wrapped berechnen können.
          </p>
          <div className="flex flex-col gap-2 pt-1">
            <Link
              to="/account/profile"
              className="oct-md oct-bd-none w-full py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-xs font-black uppercase tracking-widest transition-colors"
            >
              Zum Profil
            </Link>
            {isAdmin && (
              <Link
                to={WRAPPED_CONFIG.adminRoute}
                className="oct-md w-full py-2.5 bg-purple-500/15 border border-purple-500/35 text-purple-200 text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-1.5 hover:bg-purple-500/25 transition-colors"
              >
                <Sparkles size={13} />
                <span>Admin-Manager-Auswahl</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="text-[11px] font-bold text-[#8b92a5] hover:text-white py-1.5 cursor-pointer"
            >
              Zurück
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000]">
      <WrappedStory wrapped={ownWrapped} onClose={handleClose} />
    </div>
  );
}
