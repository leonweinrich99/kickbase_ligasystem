import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wallet,
} from '../ui/icons';
import ManagerAvatar from '../ui/ManagerAvatar';
import TradingCard, { TradingCardEmptySlot, TradingCardInspectModal } from './TradingCard';
import TcgPackOpening, { FoilPackVisual } from './TcgPackOpening';
import TcgMarket from './TcgMarket';
import { CARD_RARITY_META, PACK_DEFS, TCG_CONFIG } from './tcgConfig';
import { useTcgCatalog } from './tcgCatalog';
import { getCardRefundValue, useTcgLeaderboard, useTcgState } from './tcgStore';

// ============================================================================
// Haupt-Hub für das Kickbase Sammelkartenspiel (im Sammelalbum-Bereich):
//  - Tab 1: Sammelheft (durchblätterbar, aktiv einheften, +200 Pkt Seiten-Bonus)
//  - Tab 2: Store (4 Päckchen, 5/Tag-Limit, Admin-Karten-Design-Vorschau)
//  - Tab 3: Doppelte & Ehren-Vitrine (Duplikate eintauschen + Wrapped/POTY-Karten)
//  - Tab 4: Sammler-Rangliste
// ============================================================================

const TABS = [
  { id: 'album', label: 'Heft' },
  { id: 'store', label: 'Store' },
  { id: 'market', label: 'Börse' },
  { id: 'vault', label: 'Vitrine' },
  { id: 'ranking', label: 'Rang' },
];

export default function TcgHub({
  user,
  profile,
  isAdmin,
  isApproved,
  isFirebaseConfigured,
  effectiveKickbaseId,
  effectiveKickbaseName,
  vitrineContent,
}) {
  const { catalog, loading } = useTcgCatalog();
  const tcg = useTcgState({
    user,
    profile,
    kickbaseId: effectiveKickbaseId,
    kickbaseName: effectiveKickbaseName,
    catalog,
    isFirebaseConfigured,
  });

  const [activeTab, setActiveTab] = useState('store');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [myCardsSort, setMyCardsSort] = useState('rarity'); // 'rarity' | 'number' | 'holo'
  const [openingPack, setOpeningPack] = useState(null);
  const [storeNotice, setStoreNotice] = useState(null);
  const [inspectTarget, setInspectTarget] = useState(null); // { card, entry }
  const [showBudgetDetails, setShowBudgetDetails] = useState(false);
  const [showDesignPreview, setShowDesignPreview] = useState(false);
  const [bonusToast, setBonusToast] = useState(null);

  const ownLeaderboardEntry = useMemo(
    () => ({
      uid: user?.uid || 'self',
      kickbaseId: effectiveKickbaseId ? String(effectiveKickbaseId) : null,
      name: effectiveKickbaseName || profile?.displayName || 'Du',
      leagueName:
        (effectiveKickbaseId && catalog?.cardsById?.[`mgr-${effectiveKickbaseId}`]?.leagueName) ||
        profile?.league ||
        '',
      leagueColor:
        (effectiveKickbaseId && catalog?.cardsById?.[`mgr-${effectiveKickbaseId}`]?.leagueColor) ||
        '#ff5c3e',
      ownedCount: tcg.stats.ownedCount,
      holoCount: tcg.stats.holoCount,
      packsOpened: tcg.state.packsOpened,
    }),
    [
      user?.uid,
      effectiveKickbaseId,
      effectiveKickbaseName,
      profile?.displayName,
      profile?.league,
      catalog,
      tcg.stats.ownedCount,
      tcg.stats.holoCount,
      tcg.state.packsOpened,
    ]
  );

  const { entries: leaderboard, loading: leaderboardLoading } = useTcgLeaderboard({
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    ownEntry: ownLeaderboardEntry,
    enabled: activeTab === 'ranking',
  });

  // Erste Seite im Sammelheft = "Meine Karten", danach Kategorien & alle 18 Vereine
  const chapters = useMemo(() => {
    if (!catalog) return [];
    return [
      {
        id: 'my-cards',
        kind: 'owned',
        title: 'Meine Karten',
        subtitle: 'Alle deine gesammelten Karten',
        accent: '#ff5c3e',
        cardIds: Object.keys(tcg.state.owned),
      },
      ...(catalog.chapters || []),
    ];
  }, [catalog, tcg.state.owned]);

  const safeChapterIdx = Math.min(chapterIdx, Math.max(0, chapters.length - 1));
  const currentChapter = chapters[safeChapterIdx] || null;

  // Alle eigenen Karten sortiert für Seite 1 ("Meine Karten")
  const myOwnedCards = useMemo(() => {
    if (!catalog) return [];
    const list = [];
    for (const [id, entry] of Object.entries(tcg.state.owned)) {
      const card = catalog.cardsById[id];
      if (!card) continue;
      if (myCardsSort === 'holo' && !entry.holo) continue;
      list.push({ card, entry });
    }
    if (myCardsSort === 'number') {
      return list.sort((a, b) => (a.card.number || 0) - (b.card.number || 0));
    }
    // Standard: Seltenheit (Mythic -> Manager -> Wappen -> Holo -> Star -> Standard), dann Ø-Punkte / Nr.
    const scoreOf = ({ card, entry }) => {
      if (card.type === 'trophy') return 60;
      if (card.type === 'manager') return 50;
      if (card.type === 'crest') return 40;
      if (entry.holo) return 35;
      if (card.type === 'star') return 25;
      return 10;
    };
    return list.sort((a, b) => {
      const sd = scoreOf(b) - scoreOf(a);
      if (sd !== 0) return sd;
      const ap = (b.card.avgPoints || 0) - (a.card.avgPoints || 0);
      if (ap !== 0) return ap;
      return (a.card.number || 0) - (b.card.number || 0);
    });
  }, [catalog, tcg.state.owned, myCardsSort]);

  // Duplikate-Liste (sortiert nach Seltenheit & Anzahl)
  const duplicateList = useMemo(() => {
    if (!catalog) return [];
    const items = [];
    for (const [id, entry] of Object.entries(tcg.state.owned)) {
      const extras = Math.max(0, (entry.count || 1) - 1);
      if (extras <= 0) continue;
      const card = catalog.cardsById[id];
      if (!card) continue;
      items.push({
        card,
        entry,
        extras,
        unitValue: getCardRefundValue(card, false),
      });
    }
    return items.sort((a, b) => {
      const ra = CARD_RARITY_META[a.card.type]?.order || 0;
      const rb = CARD_RARITY_META[b.card.type]?.order || 0;
      if (rb !== ra) return rb - ra;
      return b.extras - a.extras;
    });
  }, [catalog, tcg.state.owned]);

  // Beispiel-Karten für die Admin-Design-Vorschau (alle 6 Kartentypen + alle 4 Trophäen)
  const designPreviewCards = useMemo(() => {
    if (!catalog) return [];
    const picks = [
      { card: catalog.pools.standard[0], holo: false, tag: 'Standard (Editorial)' },
      { card: catalog.pools.standard[1] || catalog.pools.standard[0], holo: true, tag: 'Standard · Holo' },
      { card: catalog.pools.star[0], holo: false, tag: 'Star Chrome' },
      { card: catalog.pools.crest[0], holo: false, tag: 'Vereinswappen Foil' },
      { card: catalog.pools.manager[0], holo: false, tag: 'Manager Prism' },
      ...catalog.pools.trophy.slice(0, 4).map((c) => ({ card: c, holo: false, tag: c.name })),
    ];
    return picks.filter((p) => p.card);
  }, [catalog]);

  const handleBuyPack = (packId) => {
    setStoreNotice(null);
    const res = tcg.buyAndOpenPack(packId);
    if (!res.ok) {
      setStoreNotice(res.error);
      return;
    }
    setOpeningPack({ pack: res.pack, cards: res.cards });
  };

  const handleClaimPageBonus = (chapterId) => {
    const gain = tcg.claimPageBonus(chapterId);
    if (gain > 0) {
      setBonusToast(`+${gain} Punkte Seiten-Bonus gutgeschrieben!`);
      window.setTimeout(() => setBonusToast(null), 3200);
    }
  };

  const handleRecycleAll = () => {
    const gain = tcg.recycleAllDuplicates();
    if (gain > 0) {
      setBonusToast(`+${gain.toLocaleString('de-DE')} Punkte für alle Doppelten erhalten!`);
      window.setTimeout(() => setBonusToast(null), 3200);
    }
  };

  const handleClaimDailyLogin = () => {
    const res = tcg.claimDailyLogin();
    if (res.ok) {
      setBonusToast(`Tag ${res.streak} Login-Serie: +${res.reward} Punkte gutgeschrieben!`);
      window.setTimeout(() => setBonusToast(null), 3200);
    }
  };

  const handleAdminTestReset = () => {
    tcg.resetTestState(false);
    setBonusToast('Testphase zurückgesetzt: Punkte, 0/5 Tages-Packs & Heft sind wieder frisch!');
    window.setTimeout(() => setBonusToast(null), 3400);
  };

  if (loading || !catalog) {
    return (
      <div className="space-y-3 py-4">
        <div className="h-24 card-surface oct-box rounded-2xl animate-pulse" />
        <div className="h-56 card-surface oct-box rounded-2xl animate-pulse" />
      </div>
    );
  }

  // Kapitel-Fortschritt für die aktuell geöffnete Heftseite
  const isOwnedOverview = currentChapter?.kind === 'owned';
  const chapterCards = currentChapter
    ? currentChapter.cardIds.map((id) => catalog.cardsById[id]).filter(Boolean)
    : [];
  const chapterOwnedCount = chapterCards.filter((c) => Boolean(tcg.state.owned[c.id])).length;
  const chapterPastedCount = chapterCards.filter((c) => Boolean(tcg.state.owned[c.id]?.pasted)).length;
  const chapterPendingIds = chapterCards
    .filter((c) => tcg.state.owned[c.id] && !tcg.state.owned[c.id].pasted)
    .map((c) => c.id);
  const chapterComplete = !isOwnedOverview && chapterCards.length > 0 && chapterPastedCount === chapterCards.length;
  const chapterBonusClaimed =
    !isOwnedOverview && currentChapter ? tcg.state.claimedPages.includes(currentChapter.id) : false;

  return (
    <div className="space-y-2.5">
      {/* Admin-Preview-Hinweis + Test-Reset-Button */}
      {!TCG_CONFIG.isPublic && isAdmin && (
        <div className="oct-sm px-2.5 py-1.5 bg-purple-500/12 border border-purple-400/35 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck size={12} className="text-purple-400 shrink-0" />
            <span className="font-bold text-purple-300 truncate">
              Testphase (Admin)
            </span>
          </div>
          <button
            type="button"
            onClick={handleAdminTestReset}
            className="oct-sm px-2 py-0.5 bg-purple-500/25 hover:bg-purple-500/40 text-purple-100 text-[9px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer shrink-0"
            title="Setzt Punkte, 0/5 Tages-Packs und Heft für die Testphase zurück"
          >
            <RotateCcw size={10} />
            <span>Test-Reset</span>
          </button>
        </div>
      )}

      {/* Schlanke Sammler-Statusleiste: Punkte, Tages-Packs & Heft-Stand */}
      <div className="card-surface kb-hero-surface oct-md rounded-xl px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowBudgetDetails((v) => !v)}
            className="flex items-center gap-1.5 min-w-0 cursor-pointer group"
          >
            <Wallet size={13} className="text-[#ff5c3e] shrink-0" />
            <span className="text-[15px] font-black text-white tabular-nums leading-none">
              {tcg.balance.toLocaleString('de-DE')}
            </span>
            <span className="text-[10px] font-bold text-[#8b92a5] leading-none">Pkt</span>
            {showBudgetDetails ? (
              <ChevronUp size={12} className="text-[#788092]" />
            ) : (
              <ChevronDown size={12} className="text-[#788092]" />
            )}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {/* Tages-Login-Bonus erst nach Freigabe anzeigen */}
            {TCG_CONFIG.dailyLoginBonusEnabled &&
              (!tcg.loginReward.claimedToday ? (
                <button
                  type="button"
                  onClick={handleClaimDailyLogin}
                  className="oct-sm oct-bd-none px-2 py-1 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[9.5px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer active:scale-95"
                  title={`Tag ${tcg.loginReward.nextStreak} Login-Bonus abholen`}
                >
                  <Flame size={10} />
                  <span>+{tcg.loginReward.todayReward} Pkt</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-black text-amber-400 tabular-nums"
                  title={`Login-Serie: Tag ${tcg.loginReward.currentStreak}`}
                >
                  <Flame size={11} />
                  <span>{tcg.loginReward.currentStreak}d</span>
                </span>
              ))}

            {/* 5 kompakte Pack-Hexagone */}
            <div
              className="flex items-center gap-0.5"
              title={`Heute ${tcg.openedToday}/${TCG_CONFIG.maxPacksPerDay} Packs geöffnet`}
            >
              {Array.from({ length: TCG_CONFIG.maxPacksPerDay }).map((_, idx) => {
                const available = idx < tcg.remainingToday;
                return (
                  <span
                    key={idx}
                    className="w-2.5 h-2.5 hex-beacon"
                    style={{
                      backgroundColor: available ? '#ff5c3e' : 'rgba(139,146,165,0.22)',
                    }}
                  />
                );
              })}
            </div>

            {/* Kompakter Heft-Zähler */}
            <span className="text-[10.5px] font-bold text-[#9aa1b3] tabular-nums">
              <strong className="text-white">{tcg.stats.ownedCount}</strong>/{tcg.stats.totalCount}
            </span>
          </div>
        </div>

        {/* Schmaler Heft-Fortschrittsbalken */}
        <div className="mt-1.5 w-full h-1 rounded-full bg-[#242424] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.max(tcg.stats.ownedCount > 0 ? 2 : 0, tcg.stats.progressPct)}%`,
              background: 'linear-gradient(90deg, #ff5c3e, #f4c542)',
            }}
          />
        </div>

        {/* Aufklappbare Punkte-Herkunft (inkl. Login-Serie) */}
        {showBudgetDetails && (
          <div className="mt-2.5 pt-2.5 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10.5px] tabular-nums">
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">
                {tcg.pointsBreakdown.usedMinFloor ? 'Start-Bonus' : 'Season 1'}
              </div>
              <div className="font-bold text-white mt-0.5">
                +{tcg.pointsBreakdown.startingPoints.toLocaleString('de-DE')} Pkt
              </div>
            </div>
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">Season 2</div>
              <div className="font-bold text-white mt-0.5">
                +{tcg.pointsBreakdown.season2Points.toLocaleString('de-DE')} Pkt
              </div>
            </div>
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">
                Login-Serie ({tcg.loginReward.currentStreak || 0}d)
              </div>
              <div className="font-bold text-amber-400 mt-0.5">
                +{tcg.loginBonusPoints.toLocaleString('de-DE')} Pkt
              </div>
            </div>
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">Duplikate & Boni</div>
              <div className="font-bold text-emerald-400 mt-0.5">
                +{(tcg.state.refundedPoints + tcg.state.bonusPoints).toLocaleString('de-DE')} Pkt
              </div>
            </div>
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">Ausgegeben</div>
              <div className="font-bold text-[#ff5c3e] mt-0.5">
                −{tcg.state.spentPoints.toLocaleString('de-DE')} Pkt
              </div>
            </div>
            <div className="oct-sm bg-[#0a0a0d] px-2 py-1.5">
              <div className="text-[8.5px] font-black uppercase tracking-wider text-[#788092]">
                Heft · {tcg.stats.progressPct} %
              </div>
              <div className="font-bold text-white mt-0.5">
                {tcg.stats.holoCount} Holo · {tcg.openedToday}/{TCG_CONFIG.maxPacksPerDay} heute
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Erfolgs-Toast (Seiten-Bonus / Duplikate) */}
      {bonusToast && (
        <div className="oct-md px-3.5 py-2.5 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check size={14} />
          <span>{bonusToast}</span>
        </div>
      )}

      {/* 5 Haupt-Tabs */}
      <div className="oct-md bg-[#171717] border border-[#2e2e2e] rounded-xl p-1 grid grid-cols-5 gap-1 shadow-md">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          const showDot = t.id === 'album' && tcg.stats.pendingPasteCount > 0;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`oct-sm oct-bd-none relative py-2 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer truncate ${
                active ? 'bg-white text-black shadow-sm' : 'text-[#8b92a5] hover:text-white'
              }`}
            >
              <span>{t.label}</span>
              {showDot && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[14px] h-[14px] px-1 rounded-full bg-[#ff5c3e] text-white text-[8px] font-black align-middle">
                  {tcg.stats.pendingPasteCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: PACK-STORE                                                    */}
      {/* ==================================================================== */}
      {activeTab === 'store' && (
        <div className="space-y-3">
          {storeNotice && (
            <div className="oct-md px-3.5 py-2.5 bg-red-500/15 border border-red-400/35 text-red-300 text-xs font-bold">
              {storeNotice}
            </div>
          )}

          {tcg.remainingToday === 0 && (
            <div className="card-surface oct-md rounded-2xl p-4 border border-amber-400/35 text-center space-y-1">
              <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                Tageslimit erreicht ({TCG_CONFIG.maxPacksPerDay} / {TCG_CONFIG.maxPacksPerDay} Packs)
              </div>
              <div className="text-xs text-[#8b92a5]">
                Um 00:00 Uhr werden deine 5 neuen Tages-Päckchen wieder freigeschaltet!
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {PACK_DEFS.map((pack) => {
              const canAfford = tcg.balance >= pack.price;
              const disabled = tcg.remainingToday <= 0 || !canAfford;
              return (
                <div
                  key={pack.id}
                  className="card-surface oct-box rounded-2xl p-3.5 sm:p-4 flex items-center gap-3.5"
                  style={{ '--oct-bd': `${pack.accent}48` }}
                >
                  <div className="shrink-0">
                    <FoilPackVisual pack={pack} compact />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[15px] font-black text-white leading-tight">
                        {pack.name}
                      </span>
                      <span
                        className="text-[8.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-sm"
                        style={{ backgroundColor: `${pack.accent}24`, color: pack.accent }}
                      >
                        {pack.badge}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-[#8b92a5] mt-0.5">
                      {pack.subtitle}
                    </div>
                    <p className="text-[11px] text-gray-300 mt-1.5 leading-snug">
                      {pack.guarantees}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-sm font-black tabular-nums text-white">
                        {pack.price.toLocaleString('de-DE')}{' '}
                        <span className="text-[10px] font-bold text-[#8b92a5]">Pkt</span>
                      </span>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleBuyPack(pack.id)}
                        className="oct-sm oct-bd-none px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: pack.accent,
                          color: pack.id === 'collector' ? '#07080d' : '#ffffff',
                        }}
                      >
                        {tcg.remainingToday <= 0
                          ? 'Limit erreicht'
                          : !canAfford
                            ? 'Zu wenig Pkt'
                            : 'Kaufen & öffnen'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Admin-only Karten-Design-Vorschau (alle 6 Kartentypen + alle 4 Trophäen) */}
          {isAdmin && (
            <div className="card-surface oct-box rounded-2xl p-4">
              <button
                type="button"
                onClick={() => setShowDesignPreview((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Eye size={15} className="text-[#ff5c3e]" />
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-white">
                      Karten-Design-Vorschau (Admin)
                    </div>
                    <div className="text-[11px] text-[#8b92a5]">
                      Alle 6 Kartentypen, Trophäen &amp; Rückseite (per Tap umdrehen!)
                    </div>
                  </div>
                </div>
                {showDesignPreview ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showDesignPreview && (
                <div className="grid grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-white/10">
                  {designPreviewCards.map((sample, idx) => (
                    <div key={`${sample.card.id}-${idx}`} className="space-y-1">
                      <TradingCard
                        card={sample.card}
                        holo={sample.holo}
                        size="slot"
                        onClick={() =>
                          setInspectTarget({
                            card: sample.card,
                            entry: { pasted: true, holo: sample.holo, count: 1 },
                          })
                        }
                      />
                      <div className="text-[9px] font-bold text-[#8b92a5] text-center truncate">
                        {sample.tag}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: INTERAKTIVES SAMMELHEFT                                       */}
      {/* ==================================================================== */}
      {activeTab === 'album' && currentChapter && (
        <div className="space-y-3.5">
          {/* Banner für neu gezogene, noch nicht eingeklebte Karten */}
          {tcg.stats.pendingPasteCount > 0 && (
            <div className="card-surface oct-md rounded-2xl p-3.5 border border-[#ff5c3e]/50 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-wider text-[#ff5c3e]">
                  {tcg.stats.pendingPasteCount}{' '}
                  {tcg.stats.pendingPasteCount === 1 ? 'neue Karte bereit' : 'neue Karten bereit'}
                </div>
                <div className="text-[11px] text-[#8b92a5] mt-0.5">
                  Tippe auf leuchtende Slots oder hefte alle auf einmal ein.
                </div>
              </div>
              <button
                type="button"
                onClick={() => tcg.pasteCards()}
                className="oct-sm oct-bd-none shrink-0 px-3.5 py-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
              >
                Alle einheften
              </button>
            </div>
          )}

          {/* Horizontaler Kapitel-Wähler (Meine Karten, danach Kategorien & alle 18 Clubs) */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-0.5">
            {chapters.map((ch, idx) => {
              const active = idx === safeChapterIdx;
              const isOwnedPill = ch.kind === 'owned';
              const pendingHere = ch.cardIds.some(
                (id) => tcg.state.owned[id] && !tcg.state.owned[id].pasted
              );
              const doneHere =
                !isOwnedPill &&
                ch.cardIds.length > 0 &&
                ch.cardIds.every((id) => tcg.state.owned[id]?.pasted);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChapterIdx(idx)}
                  className={`oct-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-black border-white'
                      : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
                  }`}
                >
                  {ch.logoUrl && (
                    <img src={ch.logoUrl} alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
                  )}
                  <span className="whitespace-nowrap">{ch.title}</span>
                  {isOwnedPill && (
                    <span
                      className={`text-[9.5px] font-black tabular-nums ${
                        active ? 'text-black/70' : 'text-[#ff5c3e]'
                      }`}
                    >
                      {tcg.stats.ownedCount}
                    </span>
                  )}
                  {pendingHere && (
                    <span className="w-2 h-2 rounded-full bg-[#ff5c3e] shrink-0" />
                  )}
                  {doneHere && !pendingHere && (
                    <Check size={11} className="text-emerald-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Aktuelle Heftseite */}
          <div className="card-surface oct-box rounded-2xl p-4 space-y-3.5">
            {/* Seiten-Kopf mit Club-Wappen, Fortschritt & Seiten-Bonus */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {currentChapter.logoUrl ? (
                  <div className="oct-sm w-10 h-10 bg-[#0a0a0d] flex items-center justify-center p-1.5 shrink-0">
                    <img src={currentChapter.logoUrl} alt="" className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div
                    className="oct-sm w-10 h-10 flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${currentChapter.accent}20`, color: currentChapter.accent }}
                  >
                    {currentChapter.kind === 'trophies' ? (
                      <Trophy size={18} />
                    ) : isOwnedOverview ? (
                      <Sparkles size={18} />
                    ) : (
                      <Layers size={18} />
                    )}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#788092]">
                    Seite {safeChapterIdx + 1} / {chapters.length}
                  </div>
                  <h2 className="text-base font-black uppercase tracking-tight text-white truncate leading-tight">
                    {currentChapter.title}
                  </h2>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-sm font-black tabular-nums text-white">
                  {isOwnedOverview
                    ? `${tcg.stats.ownedCount} / ${catalog.totalCount}`
                    : `${chapterPastedCount} / ${chapterCards.length}`}
                </div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#8b92a5]">
                  {isOwnedOverview ? 'gesammelt' : 'eingeheftet'}
                </div>
              </div>
            </div>

            {/* Sortier-/Filter-Leiste für Seite 1 ("Meine Karten") */}
            {isOwnedOverview && tcg.stats.ownedCount > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'rarity', label: 'Nach Seltenheit' },
                  { id: 'number', label: 'Karten-Nr.' },
                  ...(tcg.stats.holoCount > 0
                    ? [{ id: 'holo', label: `Holo (${tcg.stats.holoCount})` }]
                    : []),
                ].map((opt) => {
                  const active = myCardsSort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMyCardsSort(opt.id)}
                      className={`oct-sm px-2.5 py-1 text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#ff5c3e] border-[#ff5c3e] text-white'
                          : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Aktionen für diese Seite */}
            {!isOwnedOverview &&
              (chapterPendingIds.length > 0 || (chapterComplete && !chapterBonusClaimed)) && (
                <div className="flex flex-wrap gap-2">
                  {chapterPendingIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => tcg.pasteCards(chapterPendingIds)}
                      className="oct-sm oct-bd-none px-3.5 py-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
                    >
                      {chapterPendingIds.length} auf dieser Seite einheften
                    </button>
                  )}
                  {chapterComplete && !chapterBonusClaimed && (
                    <button
                      type="button"
                      onClick={() => handleClaimPageBonus(currentChapter.id)}
                      className="oct-sm oct-bd-none px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>+{TCG_CONFIG.pageBonusPoints} Pkt Seiten-Bonus abholen</span>
                    </button>
                  )}
                </div>
              )}

            {chapterComplete && chapterBonusClaimed && (
              <div className="oct-sm bg-emerald-500/12 border border-emerald-400/30 px-3 py-1.5 text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1.5">
                <Check size={13} />
                <span>Seite komplett · +{TCG_CONFIG.pageBonusPoints} Pkt Bonus erhalten</span>
              </div>
            )}

            {/* Karten-Raster der Heftseite */}
            {isOwnedOverview ? (
              myOwnedCards.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-xs text-[#8b92a5]">
                    Du hast noch keine Sammelkarten gezogen. Öffne dein erstes Pack im Store!
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('store')}
                    className="oct-sm oct-bd-none px-4 py-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
                  >
                    Zum Store
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {myOwnedCards.map(({ card, entry }) => (
                    <TradingCard
                      key={card.id}
                      card={card}
                      holo={entry.holo}
                      count={entry.count}
                      badgeText={!entry.pasted ? 'NEU' : null}
                      onClick={() => setInspectTarget({ card, entry })}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {chapterCards.map((card) => {
                  const entry = tcg.state.owned[card.id];
                  if (entry?.pasted) {
                    return (
                      <TradingCard
                        key={card.id}
                        card={card}
                        holo={entry.holo}
                        count={entry.count}
                        onClick={() => setInspectTarget({ card, entry })}
                      />
                    );
                  }
                  return (
                    <TradingCardEmptySlot
                      key={card.id}
                      card={card}
                      readyToPaste={Boolean(entry && !entry.pasted)}
                      holo={Boolean(entry?.holo)}
                      onPaste={() => tcg.pasteCard(card.id)}
                    />
                  );
                })}
              </div>
            )}

            {/* Blättern-Navigation unten */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                disabled={safeChapterIdx === 0}
                onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
                className="oct-sm px-3 py-2 bg-[#171717] border border-[#2e2e2e] text-xs font-bold text-gray-200 hover:text-white inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={14} />
                <span>Vorherige</span>
              </button>

              <span className="text-[11px] font-bold text-[#8b92a5] tabular-nums">
                {!isOwnedOverview && chapterOwnedCount > chapterPastedCount
                  ? `${chapterOwnedCount - chapterPastedCount} offen`
                  : `${safeChapterIdx + 1} / ${chapters.length}`}
              </span>

              <button
                type="button"
                disabled={safeChapterIdx >= chapters.length - 1}
                onClick={() => setChapterIdx((i) => Math.min(chapters.length - 1, i + 1))}
                className="oct-sm px-3 py-2 bg-[#171717] border border-[#2e2e2e] text-xs font-bold text-gray-200 hover:text-white inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer"
              >
                <span>Nächste</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: TAUSCHBÖRSE (Kaufen, Verkaufen & 1:1 Kartentausch)            */}
      {/* ==================================================================== */}
      {activeTab === 'market' && (
        <TcgMarket
          user={user}
          profile={profile}
          effectiveKickbaseId={effectiveKickbaseId}
          effectiveKickbaseName={effectiveKickbaseName}
          isFirebaseConfigured={isFirebaseConfigured}
          catalog={catalog}
          tcg={tcg}
          onInspectCard={(target) => setInspectTarget(target)}
          onNotify={(msg) => {
            setBonusToast(msg);
            window.setTimeout(() => setBonusToast(null), 3400);
          }}
        />
      )}

      {/* ==================================================================== */}
      {/* TAB 4: DOPPELTE & EHREN-VITRINE (Wrapped POTY / Manager-Rating)      */}
      {/* ==================================================================== */}
      {activeTab === 'vault' && (
        <div className="space-y-5">
          {/* Doppelten-Stapel */}
          <div className="card-surface oct-box rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#788092]">
                  Doppelten-Stapel
                </div>
                <div className="text-sm font-black text-white mt-0.5">
                  {tcg.stats.duplicateCount}{' '}
                  {tcg.stats.duplicateCount === 1 ? 'doppelte Karte' : 'doppelte Karten'}
                </div>
              </div>

              {tcg.stats.duplicateCount > 0 && (
                <button
                  type="button"
                  onClick={handleRecycleAll}
                  className="oct-sm oct-bd-none px-3 py-2 bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
                >
                  Alle → +{tcg.stats.duplicateValue.toLocaleString('de-DE')} Pkt
                </button>
              )}
            </div>

            {duplicateList.length === 0 ? (
              <p className="text-xs text-[#8b92a5] leading-relaxed">
                Noch keine doppelten Karten im Stapel. Doppelte kannst du hier jederzeit gegen neue
                Sammel-Punkte eintauschen oder für späteres Tauschen aufheben.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {duplicateList.map(({ card, entry, extras, unitValue }) => (
                  <div key={card.id} className="space-y-1.5">
                    <TradingCard
                      card={card}
                      holo={entry.holo}
                      count={extras + 1}
                      size="slot"
                      onClick={() => setInspectTarget({ card, entry })}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const gain = tcg.recycleDuplicate(card.id, 1);
                        if (gain > 0) {
                          setBonusToast(`+${gain} Pkt für ${card.shortName || card.name} erhalten`);
                          window.setTimeout(() => setBonusToast(null), 2400);
                        }
                      }}
                      className="oct-sm w-full py-1 bg-[#171717] border border-[#2e2e2e] hover:border-[#ff5c3e]/60 text-[9.5px] font-black text-gray-200 cursor-pointer"
                    >
                      1× → +{unitValue} Pkt
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bestehende Ehren-Vitrine (Season 1 Wrapped POTY & Manager-Rating-Karten) */}
          <div className="space-y-2.5">
            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#626978] px-1">
              Ehren-Vitrine · Manager- &amp; Wrapped-Karten
            </div>
            {vitrineContent}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: SAMMLER-RANGLISTE                                             */}
      {/* ==================================================================== */}
      {activeTab === 'ranking' && (
        <div className="card-surface oct-box rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#788092]">
                Ligasystem · Sammler
              </div>
              <h2 className="text-base font-black uppercase tracking-tight text-white">
                Sammler-Rangliste
              </h2>
            </div>
            <span className="text-[11px] font-bold text-[#8b92a5] tabular-nums">
              Ziel: {catalog.totalCount} Karten
            </span>
          </div>

          {leaderboardLoading ? (
            <div className="py-8 text-center text-xs text-[#8b92a5]">Lade Rangliste…</div>
          ) : leaderboard.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#8b92a5]">
              Öffne dein erstes Päckchen im Store, um in der Rangliste zu erscheinen!
            </div>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((row, idx) => {
                const isSelf =
                  (user?.uid && row.uid === user.uid) ||
                  (effectiveKickbaseId && String(row.kickbaseId) === String(effectiveKickbaseId));
                const pct =
                  catalog.totalCount > 0 ? Math.round(((row.ownedCount || 0) / catalog.totalCount) * 100) : 0;

                return (
                  <div
                    key={row.uid || row.id || row.name}
                    className={`oct-md px-3 py-2.5 rounded-xl border flex items-center gap-3 ${
                      isSelf
                        ? 'bg-[#ff5c3e]/12 border-[#ff5c3e]/45'
                        : 'bg-[#0a0a0d] border-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`w-5 text-center text-xs font-black tabular-nums shrink-0 ${
                        idx === 0 ? 'text-[#f4c542]' : 'text-[#8b92a5]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <ManagerAvatar name={row.name} size={36} ringColor={row.leagueColor || '#ff5c3e'} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white truncate">{row.name}</span>
                        {isSelf && (
                          <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5c3e] text-white shrink-0">
                            Du
                          </span>
                        )}
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#242424] overflow-hidden mt-1.5">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(row.ownedCount > 0 ? 3 : 0, pct)}%`,
                            backgroundColor: row.leagueColor || '#ff5c3e',
                          }}
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-black text-white">
                        {row.ownedCount} <span className="text-[10px] text-[#8b92a5]">/ {catalog.totalCount}</span>
                      </div>
                      <div className="text-[9.5px] font-bold text-[#f4c542]">
                        {row.holoCount || 0} Holo · {pct}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Pack-Öffnung */}
      {openingPack && (
        <TcgPackOpening
          opening={openingPack}
          onClose={() => setOpeningPack(null)}
          onGoToAlbum={() => setActiveTab('album')}
          canOpenAnother={tcg.remainingToday > 0 && tcg.balance >= openingPack.pack.price}
          onOpenAnother={() => handleBuyPack(openingPack.pack.id)}
        />
      )}

      {/* 3D-Tilt Karten-Inspektion */}
      {inspectTarget && (
        <TradingCardInspectModal
          card={inspectTarget.card}
          entry={tcg.state.owned[inspectTarget.card.id] || inspectTarget.entry}
          onClose={() => setInspectTarget(null)}
          onPaste={(id) => tcg.pasteCard(id)}
          onRecycle={(id, qty) => tcg.recycleDuplicate(id, qty)}
        />
      )}
    </div>
  );
}
