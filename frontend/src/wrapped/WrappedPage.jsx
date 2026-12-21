import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import {
  Play,
  Search,
  Zap,
  Users,
  Sparkles,
  Eye,
} from '../ui/icons';
import { useAuth } from '../AuthContext';
import { useBackNavigation } from '../useBackNavigation';
import PageHeader from '../ui/PageHeader';
import CloseButton from '../ui/CloseButton';
import ManagerAvatar from '../ui/ManagerAvatar';
import ligaLogo from '../assets/logo.png';
import archiveLogo from '../assets/archive_logo.png';
import advisorLogo from '../assets/advisor_logo.png';
import newsLogo from '../assets/news_logo.png';
import pokalLogo from '../assets/pokal_logo.png';
import kaderLogo from '../assets/kader_logo.png';
import spielplanLogo from '../assets/spielplan_logo.png';
import {
  loadWrappedBundle,
  buildManagerWrapped,
  buildAllManagersPreviewList,
  formatPoints,
  formatMoneyShort,
} from './wrappedData';
import WrappedStory from './WrappedStory';
import {
  WRAPPED_CONFIG,
  WRAPPED_MODAL_TEST_EVENT,
  resetWrappedModalState,
} from './wrappedConfig';

const LEAGUE_FILTERS = ['ALL', 'LIGA 1', 'LIGA 2', 'LIGA 3'];

export default function WrappedPage() {
  const { user, isAdmin, profile } = useAuth();
  const goBack = useBackNavigation('/account');

  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeManagerId, setActiveManagerId] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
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
  }, [isAdmin]);

  const managersList = useMemo(() => (bundle ? buildAllManagersPreviewList(bundle) : []), [bundle]);

  const activeWrapped = useMemo(() => {
    if (!bundle || !activeManagerId) return null;
    return buildManagerWrapped(bundle, activeManagerId);
  }, [bundle, activeManagerId]);

  const ownKickbaseId = profile?.kickbaseId ? String(profile.kickbaseId) : null;
  const ownManager = useMemo(() => {
    if (!ownKickbaseId) return null;
    return managersList.find((m) => m.id === ownKickbaseId) || null;
  }, [managersList, ownKickbaseId]);

  // Ligaweite Quick-Highlights ueber alle 26 Manager
  const awards = useMemo(() => {
    if (!managersList.length) return [];
    const topScorer = [...managersList].sort((a, b) => b.points - a.points)[0];
    const topTrader = [...managersList].sort((a, b) => b.profit - a.profit)[0];
    const topLucky = [...managersList].sort((a, b) => b.xpDelta - a.xpDelta)[0];
    const topUnlucky = [...managersList].sort((a, b) => a.xpDelta - b.xpDelta)[0];

    return [
      {
        key: 'scorer',
        label: 'Punkte-König',
        icon: ligaLogo,
        accent: '#f4c542',
        manager: topScorer,
        metric: `${formatPoints(topScorer.points)} Pkt`,
      },
      {
        key: 'trader',
        label: 'Trading-Shark',
        icon: advisorLogo,
        accent: '#22d3ee',
        manager: topTrader,
        metric: formatMoneyShort(topTrader.profit, { signed: true }),
      },
      {
        key: 'lucky',
        label: 'Top-Überperformer',
        icon: newsLogo,
        accent: '#34d399',
        manager: topLucky,
        metric: `+${formatPoints(topLucky.xpDelta)} vs. xP`,
      },
      {
        key: 'unlucky',
        label: 'Größter Pechvogel',
        icon: kaderLogo,
        accent: '#818cf8',
        manager: topUnlucky,
        metric: `${formatPoints(topUnlucky.xpDelta)} vs. xP`,
      },
    ];
  }, [managersList]);

  const filteredManagers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return managersList.filter((m) => {
      if (leagueFilter !== 'ALL' && m.leagueName !== leagueFilter) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.personaTitle.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [managersList, leagueFilter, search]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <div className="text-center card-surface rounded-2xl p-8 max-w-sm w-full">
          <h1 className="text-lg font-black text-white uppercase mb-3">Admin-Vorschau</h1>
          <p className="text-sm text-[#8b92a5] mb-6">
            Das Hinrunde Wrapped befindet sich noch in der Vorbereitung und wird zum Hinrunden-Ende für alle Manager freigeschaltet.
          </p>
          <Link to="/" className="text-[#ff5c3e] text-sm font-bold uppercase tracking-widest">
            Zurück zum Ligasystem
          </Link>
        </div>
      </div>
    );
  }

  const latestMd = bundle?.matchdays?.[bundle.matchdays.length - 1] || bundle?.data?.matchday || 0;

  return (
    <div className="min-h-screen bg-[#000000] p-4 sm:p-10">
      <div className="max-w-3xl mx-auto">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <img src={archiveLogo} alt="Hinrunde Wrapped" className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0" />
            <PageHeader eyebrow="ADMIN · VORSCHAU" title="Hinrunde Wrapped" />
          </div>
          <CloseButton onClick={goBack} />
        </div>

        {/* Hero Launch Banner */}
        <Motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="card-surface oct-box p-5 sm:p-6 mb-6 relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,92,62,0.18) 0%, rgba(20,21,28,0.92) 52%, rgba(168,85,247,0.18) 100%)',
            '--oct-bd': 'rgba(255, 92, 62, 0.48)',
          }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
            <span className="oct-pill px-2.5 py-1 bg-purple-500/20 text-purple-300 text-[9px] font-black uppercase tracking-[0.2em]">
              {WRAPPED_CONFIG.isPublic ? 'Für alle Manager live' : 'Nur für Admins sichtbar'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#b4bac9]">
              <img src={ligaLogo} alt="" className="w-3.5 h-3.5 object-contain" />
              Datenstand: ST 1–{latestMd || '…'}{latestMd >= 14 ? ' · Hinrunde komplett' : ' (Auto-Sync bis ST 14)'}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Spotify-Wrapped-Rückblick für unsere 26 Manager
          </h2>
          <p className="text-xs sm:text-[13px] text-[#b4bac9] mt-1.5 leading-relaxed max-w-xl">
            Entzerrter 16-Slide-Story-Flow mit animierten Kapitel-Zwischenseiten, unseren Hexagon-Icons,
            #1-MVP-Spotlight, Transfer-Kassensturz, xP-Wahrheit, Pokal-Weg, Manager-DNA &amp; Story-Poster-Export.
          </p>

          <div className="mt-3.5 flex items-center gap-2 flex-wrap">
            {[
              { img: ligaLogo, label: 'Liga' },
              { img: spielplanLogo, label: 'Spieltage' },
              { img: kaderLogo, label: 'Kader' },
              { img: advisorLogo, label: 'Markt' },
              { img: newsLogo, label: 'xP' },
              { img: pokalLogo, label: 'Pokal' },
            ].map((item) => (
              <span
                key={item.label}
                className="oct-pill inline-flex items-center gap-1.5 px-2 py-1 bg-white/[0.05] text-[9px] font-black uppercase tracking-wider text-[#b4bac9]"
              >
                <img src={item.img} alt="" className="w-3.5 h-3.5 object-contain" />
                {item.label}
              </span>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={loading || (!ownManager && !managersList[0])}
              onClick={() => setActiveManagerId(ownManager?.id || managersList[0]?.id)}
              className="oct-md oct-bd-none px-5 py-3 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-widest inline-flex items-center gap-2 transition-all active:scale-[0.98] disabled:opacity-40 cursor-pointer shadow-[0_10px_24px_-10px_rgba(255,92,62,0.85)]"
            >
              <Play size={14} />
              <span>
                {ownManager ? `Mein Wrapped starten (${ownManager.name})` : 'Wrapped-Vorschau starten'}
              </span>
            </button>
            <Link
              to={WRAPPED_CONFIG.route}
              className="oct-md px-3.5 py-2.5 bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-gray-100 text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 transition-colors"
            >
              <Eye size={13} className="text-[#ff5c3e]" />
              <span>Spieler-Route (/wrapped)</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                resetWrappedModalState(user?.uid);
                window.dispatchEvent(new Event(WRAPPED_MODAL_TEST_EVENT));
              }}
              className="oct-md px-3.5 py-2.5 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-purple-200 text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles size={13} />
              <span>Start-Popup testen</span>
            </button>
            {ownManager && (
              <span className="text-[11px] text-[#a1a8b8] font-bold">
                Deine DNA: <span className="text-white">{ownManager.personaTitle}</span>
              </span>
            )}
          </div>
        </Motion.div>

        {loading ? (
          <div className="card-surface oct-box p-10 text-center">
            <Zap size={24} className="text-[#ff5c3e] mx-auto mb-2 animate-pulse" />
            <div className="text-xs font-black uppercase tracking-widest text-[#8b92a5]">
              Berechne Hinrunde Wrapped für alle 26 Manager…
            </div>
          </div>
        ) : error ? (
          <div className="card-surface oct-box p-6 text-center text-rose-400 text-sm font-bold">
            {error}
          </div>
        ) : (
          <>
            {/* Ligaweite Highlights (1-Click Launch) */}
            <div className="mb-6">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#626978] mb-2.5 px-1">
                Hinrunden-Extreme zum Direkt-Testen
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {awards.map((a) => (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setActiveManagerId(a.manager.id)}
                      className="card-surface oct-md p-3 text-left hover:bg-[#1d1e25] transition-all active:scale-[0.98] cursor-pointer"
                      style={{ '--oct-bd': `${a.accent}44` }}
                    >
                      <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider" style={{ color: a.accent }}>
                        <img src={a.icon} alt="" className="w-4 h-4 object-contain shrink-0" />
                        <span className="truncate">{a.label}</span>
                      </div>
                      <div className="text-xs font-black text-white truncate mt-1.5">{a.manager.name}</div>
                      <div className="text-[11px] font-bold text-[#a1a8b8] tabular-nums mt-0.5">{a.metric}</div>
                    </button>
                  ))}
              </div>
            </div>

            {/* Manager Picker Header + Filters */}
            <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 px-1">
                <Users size={14} className="text-[#ff5c3e]" />
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b92a5]">
                  Alle Manager testen ({filteredManagers.length})
                </span>
              </div>

              <div className="relative sm:w-56">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#626978] pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Manager oder DNA suchen…"
                  className="oct-md w-full bg-[#121318] border border-[#2a2a30] pl-8 pr-3 py-2 text-xs text-white placeholder-[#626978] focus:outline-none focus:border-[#ff5c3e]"
                />
              </div>
            </div>

            {/* League Filter Pills */}
            <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1">
              {LEAGUE_FILTERS.map((lf) => {
                const active = leagueFilter === lf;
                return (
                  <button
                    key={lf}
                    type="button"
                    onClick={() => setLeagueFilter(lf)}
                    className={`oct-sm px-3.5 py-2 text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ff5c3e] text-white oct-bd-none'
                        : 'bg-[#171717] text-[#8b92a5] hover:text-white border border-[#2e2e2e]'
                    }`}
                  >
                    {lf === 'ALL' ? `Alle (${managersList.length})` : lf}
                  </button>
                );
              })}
            </div>

            {/* Manager List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredManagers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveManagerId(m.id)}
                  className="card-surface oct-md p-3 flex items-center gap-3 text-left hover:bg-[#1d1e25] active:scale-[0.99] transition-all group cursor-pointer"
                >
                  <ManagerAvatar name={m.name} size={42} ringColor={m.leagueColor} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-black text-white truncate">{m.name}</span>
                      <span
                        className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white/[0.06] shrink-0"
                        style={{ color: m.leagueColor }}
                      >
                        {m.leagueShort} #{m.rank}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold truncate mt-0.5" style={{ color: m.personaAccent }}>
                      {m.personaTitle}
                    </div>
                    <div className="text-[10px] text-[#8b92a5] tabular-nums mt-0.5">
                      {formatPoints(m.points)} Pkt · Rating {m.ratingScore ?? '—'} · {m.transfersCount} Deals
                    </div>
                  </div>
                  <div className="w-8 h-8 oct-sm bg-[#ff5c3e]/15 group-hover:bg-[#ff5c3e] text-[#ff5c3e] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                    <Play size={13} />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Fullscreen Season 1 Wrapped Story */}
      {activeWrapped && (
        <WrappedStory
          wrapped={activeWrapped}
          onClose={() => setActiveManagerId(null)}
        />
      )}
    </div>
  );
}
