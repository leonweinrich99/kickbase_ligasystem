import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useBackNavigation } from './useBackNavigation';
import { useManagerRatings } from './useManagerRatings';
import { IconBackButton } from './ui/CloseButton';
import { Check, Layers } from './ui/icons';
import InteractiveManagerCard from './ui/InteractiveManagerCard';
import RatingCalculationSection from './ui/RatingCalculationSection';
import { canSeeWrapped } from './wrapped/wrappedConfig';
import {
  buildSavedStandardCard,
  buildStandardCardId,
  resolveUserAlbumCards,
  saveCardToAlbum,
} from './cardAlbum';

const parseGermanInt = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (!val) return null;
  const n = parseInt(String(val).replace(/\./g, '').replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};

const resolvePokalLabel = (pokal, managerName) => {
  if (!pokal || !managerName) return '—';
  const target = String(managerName).trim().toLowerCase();
  const stages = [
    { label: 'Finale', lists: ['final'] },
    { label: 'Halbfinale', lists: ['semiFinalsLeft', 'semiFinalsRight'] },
    { label: 'Viertelfinale', lists: ['quarterFinalsLeft', 'quarterFinalsRight'] },
    { label: 'Achtelfinale', lists: ['roundOf16Left', 'roundOf16Right'] },
    { label: 'Runde 32', lists: ['roundOf32Left', 'roundOf32Right'] },
  ];
  for (const s of stages) {
    const matches = s.lists.flatMap((k) => (Array.isArray(pokal[k]) ? pokal[k] : []));
    const match = matches.find(
      (m) => String(m.p1 || '').trim().toLowerCase() === target || String(m.p2 || '').trim().toLowerCase() === target
    );
    if (!match) continue;
    if (s.label === 'Finale') {
      const isP1 = String(match.p1 || '').trim().toLowerCase() === target;
      const won = isP1 ? match.winner === 1 : match.winner === 2;
      if (won) return 'SIEGER';
    }
    return s.label;
  }
  return '—';
};

// Vollbild-Seite (eigene Route /account/manager-rating bzw.
// /manager-rating/:kickbaseId) statt Bottom-Sheet-Modal - gleiche
// Design-Strategie wie UserDetail/OptimalTeam: Header mit Zurueck-Button,
// Inhalt direkt darunter, kein Card-Rahmen mehr.

const ManagerRatingPage = () => {
  const { kickbaseId: paramId } = useParams();
  const navigate = useNavigate();
  const {
    user,
    profile,
    isAdmin,
    isApproved,
    isFirebaseConfigured,
    isPreviewingManager,
    effectiveKickbaseId,
  } = useAuth();
  const kickbaseId = paramId || effectiveKickbaseId;
  const isOwnRating = !paramId || paramId === effectiveKickbaseId;
  const goBack = useBackNavigation(paramId ? `/user/${paramId}` : '/account');
  const allRatings = useManagerRatings();
  const loading = Boolean(kickbaseId) && allRatings === null;
  const rating = kickbaseId && allRatings ? (allRatings[kickbaseId] || null) : null;
  const [seasonData, setSeasonData] = useState(null);
  const [pokalData, setPokalData] = useState(null);
  const [savingCard, setSavingCard] = useState(false);
  const [justSavedScore, setJustSavedScore] = useState(null);

  const canSaveToAlbum = Boolean(
    isOwnRating &&
      kickbaseId &&
      rating &&
      (canSeeWrapped({ isAdmin, isApproved, isFirebaseConfigured }) ||
        resolveUserAlbumCards(profile, user?.uid).length > 0)
  );
  const savedStandardCard = useMemo(() => {
    if (!kickbaseId) return null;
    const id = buildStandardCardId(kickbaseId);
    return resolveUserAlbumCards(profile, user?.uid).find((c) => c.id === id) || null;
  }, [kickbaseId, profile, user?.uid]);
  const isCurrentScoreSaved = Boolean(
    rating &&
      ((justSavedScore != null && justSavedScore === rating.score) ||
        (savedStandardCard &&
          savedStandardCard.rating?.score === rating.score &&
          savedStandardCard.rating?.cardTier === rating.cardTier))
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/data.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/pokal-data.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([d, p]) => {
      if (!cancelled) {
        setSeasonData(d);
        setPokalData(p);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const backStats = useMemo(() => {
    if (!rating) return null;
    let leagueUser = null;
    if (seasonData?.leagues && kickbaseId) {
      for (const l of seasonData.leagues) {
        const hit = (l.users || []).find((u) => String(u.id) === String(kickbaseId));
        if (hit) {
          leagueUser = hit;
          break;
        }
      }
    }
    return {
      rank: leagueUser?.rank ?? rating.calculation?.pkt?.leagueRank ?? null,
      points: leagueUser ? parseGermanInt(leagueUser.points) : (rating.calculation?.pkt?.points ?? null),
      pokalLabel: resolvePokalLabel(pokalData, rating.name),
      squadValue: leagueUser?.estimatedBudget
        ? parseGermanInt(leagueUser.estimatedBudget)
        : (rating.calculation?.pkt?.managerSquadValue ?? null),
      tradingProfit: rating.calculation?.pro?.weightedTotalProfit ?? null,
    };
  }, [rating, seasonData, pokalData, kickbaseId]);

  // Liga-Vergleichslisten fuer alle 6 gewichteten Karten-Attribute
  const leaguePeers = useMemo(() => {
    if (!allRatings || !rating) return { kad: [], pkt: [], pro: [], dis: [], kon: [], eff: [] };
    const peers = Object.entries(allRatings)
      .filter(([, r]) => r.league === rating.league)
      .map(([uid, r]) => ({ uid, name: r.name, r }));

    const kad = peers
      .filter(p => p.r.calculation?.kad?.expectedLineupPoints != null)
      .map(p => ({ name: p.name, value: p.r.calculation.kad.expectedLineupPoints, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    const pkt = peers
      .filter(p => (p.r.calculation?.pkt?.points || 0) > 0)
      .map(p => ({ name: p.name, value: p.r.calculation.pkt.points, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    const pro = peers
      .filter(p => p.r.calculation?.pro?.weightedTotalProfit != null)
      .map(p => ({ name: p.name, value: p.r.calculation.pro.weightedTotalProfit, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    const dis = peers
      .filter(p => p.r.calculation?.dis?.disciplineRaw != null)
      .map(p => ({ name: p.name, value: p.r.calculation.dis.disciplineRaw, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    const kon = peers
      .filter(p => p.r.calculation?.kon?.floor3 != null)
      .map(p => ({ name: p.name, value: p.r.calculation.kon.floor3, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    const eff = peers
      .filter(p => p.r.calculation?.eff?.profitPerTrade != null)
      .map(p => ({ name: p.name, value: p.r.calculation.eff.profitPerTrade, isYou: p.uid === kickbaseId }))
      .sort((a, b) => b.value - a.value);

    return { kad, pkt, pro, dis, kon, eff };
  }, [allRatings, rating, kickbaseId]);

  if (loading) {
    return <div className="min-h-screen bg-[#000000]"></div>;
  }

  if (!rating) {
    return (
      <div className="min-h-screen bg-[#000000] flex flex-col justify-center items-center gap-5 p-6 text-center">
        <div className="max-w-sm space-y-2">
          <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#f0c24b]">
            Season 2 · Rückrunde 26/27
          </div>
          <div className="text-white text-xl font-black uppercase tracking-tight">
            Ratings starten ab Spieltag 15 neu
          </div>
          <p className="text-xs text-[#8b92a5] leading-relaxed">
            Die Manager-Ratings wurden für die neue Saison zurückgesetzt. Deine finale Season-1-Karte wurde automatisch in deinem Sammelalbum gesichert.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {isOwnRating && (
            <button
              type="button"
              onClick={() => navigate('/account/album')}
              className="oct-md bg-[#f0c24b]/15 border border-[#f0c24b]/45 px-5 py-3 rounded-xl text-[#f0c24b] hover:bg-[#f0c24b]/25 text-xs font-black uppercase tracking-widest inline-flex items-center gap-2 transition-all cursor-pointer"
            >
              <Layers size={14} />
              <span>Zum Sammelalbum</span>
            </button>
          )}
          <button
            type="button"
            onClick={goBack}
            className="oct-md bg-[#171717] border border-[#2e2e2e] px-5 py-3 rounded-xl text-gray-300 hover:text-white hover:border-[#ff5c3e] text-xs font-bold transition-all cursor-pointer"
          >
            {isOwnRating ? 'Zurück zum Account' : 'Zurück zum Manager'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#000000] min-h-screen relative flex flex-col pb-10">
      {/* Moderner Detail-Header im normalen Fluss (kein sticky-Ruckeln beim Scrollen) */}
      <div className="max-w-[600px] w-full mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center">
        <IconBackButton onClick={goBack} />
      </div>

      <div className="max-w-[600px] w-full mx-auto pt-3 pb-8 px-4 sm:px-6 flex flex-col gap-6">
        <div>
          <h2 className="text-[17px] sm:text-3xl font-black tracking-tight uppercase leading-[1.1] break-words">Manager Rating</h2>
          <p className="text-sm text-[#8b92a5] mt-1">
            {isOwnRating ? 'Wie gut managst du deinen Kader?' : `${rating.name} · ${rating.level || 'Manager-Bewertung'}`}
          </p>
        </div>

        {/* Interaktive 3D-FIFA-Karte: Drag / iPhone-Neigen + Tippen zum Wenden auf die Rückseite */}
        <InteractiveManagerCard
          rating={rating}
          photoURL={isOwnRating && !isPreviewingManager ? profile?.photoURL : null}
          backStats={backStats}
          eyebrow="SEASON 2 · 26/27"
          maxWidthClass="max-w-[320px]"
        />

        {/* Eigene Standard-Karte (Gold/Silber/Bronze) im Sammelalbum sichern */}
        {canSaveToAlbum && (
          <div className="flex justify-center -mt-2">
            <button
              type="button"
              disabled={savingCard}
              onClick={async () => {
                if (isCurrentScoreSaved) {
                  navigate('/account/album');
                  return;
                }
                const card = buildSavedStandardCard({ kickbaseId, rating, backStats });
                if (!card) return;
                setSavingCard(true);
                try {
                  const res = await saveCardToAlbum({
                    uid: user?.uid,
                    profile,
                    card,
                    isFirebaseConfigured,
                  });
                  if (res.ok) setJustSavedScore(rating.score);
                } finally {
                  setSavingCard(false);
                }
              }}
              className={`oct-md px-4 py-2.5 text-[11px] font-black uppercase tracking-widest inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                isCurrentScoreSaved
                  ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25'
                  : 'bg-[#171822] border border-[#f0c24b]/45 text-[#f0c24b] hover:bg-[#f0c24b]/15'
              }`}
            >
              {isCurrentScoreSaved ? (
                <>
                  <Check size={14} strokeWidth={3} />
                  <span>Im Sammelalbum · Album öffnen</span>
                </>
              ) : (
                <>
                  <Layers size={14} />
                  <span>
                    {savingCard
                      ? 'Speichere…'
                      : savedStandardCard
                        ? 'Karte im Sammelalbum aktualisieren'
                        : 'Im Sammelalbum speichern'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Transparenz: woraus setzen sich die 6 Kartenwerte zusammen? Nutzt
            die vom Backend mitgelieferten Rohdaten/Formeln 1:1. */}
        <RatingCalculationSection
          calculation={rating.calculation}
          isOwnRating={isOwnRating}
          kadLeaguePeers={leaguePeers.kad}
          pktLeaguePeers={leaguePeers.pkt}
          proLeaguePeers={leaguePeers.pro}
          disLeaguePeers={leaguePeers.dis}
          konLeaguePeers={leaguePeers.kon}
          effLeaguePeers={leaguePeers.eff}
        />
      </div>
    </div>
  );
};

export default ManagerRatingPage;
