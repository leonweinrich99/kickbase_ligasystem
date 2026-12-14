import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Users, Star, Trophy, Info, ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from './ui/icons';
import logo from './assets/logo.png';
import archiveLogo from './assets/archive_logo.png';
import TabPageHeader from './ui/TabPageHeader';
import CloseButton from './ui/CloseButton';
import ManagerAvatar from './ui/ManagerAvatar';
import ManagerRatingHex from './ui/ManagerRatingHex';
import AdBanner from './ui/AdBanner';
import RelegationSection from './ui/RelegationSection';
import { useManagerRatings } from './useManagerRatings';

export const TrophyIcon = ({ type }) => {
  const colors = { gold: '#eab308', silver: '#94a3b8', bronze: '#ca8a04' };
  return <Trophy size={18} color={colors[type]} strokeWidth={2.5} />;
};

export const UsersIcon = ({ className }) => (
  <Users size={18} strokeWidth={2.5} className={className} />
);

export const Header = ({
  participants,
  currentView,
  onNext,
  onPrev,
  mode = 'live',
  routeBase = '',
  onOpenTrueTableInfo
}) => {
  const isTrueTable = currentView === 'wahre-tabelle';
  const displayLabel = isTrueTable ? 'Wahre Tabelle' : (currentView === 'saison' ? 'Gesamt' : `Spieltag ${currentView}`);

  return (
    <TabPageHeader
      className="mb-4 sm:mb-6"
      logo={<img src={mode === 'archive' ? archiveLogo : logo} alt={mode === 'archive' ? 'Quali-Archiv Logo' : 'Kickbase Liga Logo'} className="w-full h-full object-contain" />}
      eyebrow="SAISON 26/27"
      eyebrowBadge={mode === 'archive' ? (
        <div className="oct-pill text-[8px] sm:text-[9px] font-semibold tracking-widest text-[#8b92a5] bg-[#1f1f1f] border border-[#2e2e2e] rounded-full px-2 py-0.5 uppercase">
          Archiv
        </div>
      ) : null}
      accentColor="#ff5c3e"
      title={mode === 'archive' ? <>Qualifikations<br />gruppe</> : 'Ligasystem'}
      right={(
        <Link
          to={`${routeBase}/optimale-elf`}
          data-tour="optimal-team-button"
          className="oct-pill oct-bd-accent shrink-0 flex items-center gap-1.5 bg-[#171717] border border-[#ff5c3e]/40 hover:border-[#ff5c3e] transition-colors rounded-full pl-2.5 pr-3 py-1.5 shadow-lg active:scale-95 group"
        >
          <Star size={12} fill="#ff5c3e" stroke="#ff5c3e" strokeWidth={1} className="shrink-0" />
          <span className="text-[10px] font-bold text-gray-300 group-hover:text-white transition-colors whitespace-nowrap">
            Top Elf
          </span>
        </Link>
      )}
    >
      {/* Bottom Row: Controls (einheitliche h-11 Hoehe & Typografie wie Pokal & Live) */}
      <div className="flex w-full sm:w-auto justify-between sm:justify-end items-center gap-2 sm:gap-3">
        {/* Spieltag-Wechsler (Pfeil-Design) - "Die wahre Tabelle" ist hier einfach
            ein zusätzlicher Klick-Stopp nach "Gesamt", kein eigenes Element. */}
        <div data-tour="matchday-switcher" className="oct-md bg-[#171717] border border-[#2e2e2e] rounded-xl flex items-center shadow-lg overflow-hidden flex-1 sm:flex-initial justify-between h-11 min-w-0">
          <button
            onClick={onPrev}
            className="px-3 sm:px-4 h-full text-[#8b92a5] hover:text-[#ff5c3e] transition-colors bg-[#141414] active:scale-90 shrink-0 cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-2 sm:px-5 text-[11px] sm:text-xs font-bold text-gray-100 whitespace-nowrap uppercase tracking-wider text-center flex-1 flex items-center justify-center gap-1.5 min-w-0 truncate">
            {displayLabel}
            {isTrueTable && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); onOpenTrueTableInfo?.(); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); onOpenTrueTableInfo?.(); } }}
                title="Was bedeutet 'Die wahre Tabelle'?"
                aria-label="Erklärung zur wahren Tabelle"
                className="text-[#ff5c3e] opacity-80 hover:opacity-100 transition-opacity shrink-0"
              >
                <Info size={13} strokeWidth={2.5} />
              </span>
            )}
          </span>
          <button
            onClick={onNext}
            className="px-3 sm:px-4 h-full text-[#8b92a5] hover:text-[#ff5c3e] transition-colors bg-[#141414] active:scale-90 shrink-0 cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Teilnehmer Kachel */}
        <div className="oct-md bg-[#171717] border border-[#2e2e2e] rounded-xl px-3 sm:px-4 h-11 shadow-lg flex items-center gap-2 shrink-0">
          <UsersIcon className="text-[#8b92a5] sm:hidden" />
          <span className="text-[10px] font-bold text-[#8b92a5] tracking-wider leading-none uppercase hidden sm:inline">Teilnehmer</span>
          <span className="text-xs sm:text-sm font-bold text-gray-100 tabular-nums leading-none">{participants}</span>
        </div>
      </div>
    </TabPageHeader>
  );
};

export const parsePoints = (str) => {
  if (typeof str === 'number') return str;
  if (!str) return 0;
  return parseInt(str.replace(/\./g, '')) || 0;
};

export const UserRow = ({ item, color, isSaisonView, displayRank, prevRank, routeBase = '', isTourTarget = false, leagueBadge = null, rating = null }) => {
  const rankChange = prevRank ? prevRank - displayRank : 0;
  const statusColors = {
    green: '#22c55e',
    red: '#ef4444',
    yellow: '#eab308'
  };

  const pointsToShow = isSaisonView ? item.points : (item.pointsMatchday || '0');

  return (
    <Link to={`${routeBase}/user/${item.id}`} className="block transition-transform active:scale-95" data-tour={isTourTarget ? 'user-row' : undefined}>
      <div
        className={`flex items-center p-3 mb-2.5 card-surface oct-md rounded-[14px] shadow-sm relative overflow-hidden group hover:border-[#ff5c3e]/50 hover:bg-[#202020] transition-all cursor-pointer`}
        style={
          isSaisonView && item.status
            ? { borderColor: `${statusColors[item.status]}66`, '--oct-bd': `${statusColors[item.status]}66` }
            : undefined
        }
      >
        {isSaisonView && item.status && (
          <div
            className="absolute left-0 top-0 bottom-0 w-[3.5px] pointer-events-none"
            style={{
              backgroundColor: statusColors[item.status],
              clipPath: 'polygon(0 7px, 100% 3.5px, 100% calc(100% - 3.5px), 0 calc(100% - 7px))',
            }}
          />
        )}
        <div className="w-8 flex justify-center items-center text-xs font-semibold text-[#8b92a5] shrink-0">
          {item.isTrophy && isSaisonView ? <TrophyIcon type={item.trophyColor} /> : displayRank}
        </div>
        <div className="relative ml-2 shrink-0 flex items-center justify-center">
          <ManagerAvatar name={item.name} size={46} />
          {rating && (
            <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 z-10 flex items-center justify-center leading-none pointer-events-none">
              <ManagerRatingHex rating={rating} size={28} backdrop />
            </div>
          )}
        </div>
        <div className={`${rating ? 'ml-4' : 'ml-3'} flex-1 flex flex-col justify-center min-w-0`}>
          <div className="flex items-center gap-2">
            <div className="text-[15px] font-semibold tracking-wide text-gray-100 truncate">{item.name}</div>
            {rankChange !== 0 && isSaisonView && (
              <div className={`flex items-center gap-1 text-[10px] font-bold shrink-0 ${rankChange > 0 ? 'text-green-500' : 'text-red-500'}`}>
                {rankChange > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />} {Math.abs(rankChange)}
              </div>
            )}
          </div>
          {leagueBadge && (
            <span
              className="oct-sm oct-bd-none mt-1 inline-flex items-center self-start text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded"
              style={{ backgroundColor: `${leagueBadge.color}26`, color: leagueBadge.color }}
            >
              {leagueBadge.name}
            </span>
          )}
        </div>
        <div className="text-right mr-2">
          <div className="text-[17px] font-bold" style={{ color: color }}>
            {pointsToShow}
          </div>
          <div className="text-[10px] font-semibold text-[#626978] tracking-widest mt-0.5 uppercase">Punkte</div>
        </div>
      </div>
    </Link>
  );
};

export const LeagueColumn = ({ league, isSaisonView, rankOffset, prevRanks, routeBase = '', isFirstColumn = false, managerRatings = null }) => {
  return (
    <div className="flex-1 w-full lg:w-1/3 min-w-0 px-0 sm:px-2.5">
      <div className="flex items-center mb-4 mt-4 lg:mt-0">
        <div className="w-1 h-5 mr-3 rounded-full" style={{ backgroundColor: league.color }}></div>
        <h2 className="text-sm sm:text-base font-bold tracking-wider uppercase text-gray-200">{league.name}</h2>
      </div>
      <div className="flex flex-col">
        {league.users.map((u, index) => (
          <UserRow
            key={u.id}
            item={u}
            color={league.color}
            isSaisonView={isSaisonView}
            displayRank={rankOffset + index + 1}
            prevRank={prevRanks?.[u.id]}
            routeBase={routeBase}
            isTourTarget={isFirstColumn && index === 0}
            rating={managerRatings?.[u.id] || null}
          />
        ))}
      </div>
    </div>
  );
};

const TrueTableInfoModal = ({ onClose }) => (
  <div className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
    <div
      className="max-w-md w-full card-surface rounded-3xl p-6 shadow-2xl relative"
      onClick={(e) => e.stopPropagation()}
    >
      <CloseButton onClick={onClose} size="compact" className="absolute top-4 right-4" />

      <div className="oct-sm oct-bd-none w-11 h-11 rounded-xl bg-[#ff5c3e]/10 text-[#ff5c3e] flex items-center justify-center mb-4">
        <Info size={20} strokeWidth={2.5} />
      </div>

      <h2 className="text-lg font-black uppercase text-white mb-3">Die wahre Tabelle</h2>
      <p className="text-sm text-[#8b92a5] leading-relaxed mb-3">
        Hier siehst du alle Teilnehmer:innen aus allen drei Ligen in einer einzigen, nach Punkten sortierten Gesamttabelle.
      </p>
      <p className="text-sm text-[#8b92a5] leading-relaxed mb-3">
        Wichtig dabei: Diese Tabelle ist <span className="text-white font-bold">nicht zu 100 % vergleichbar</span>. Jede der drei Ligen läuft komplett unabhängig - dieselben echten Fußballprofis sind daher in jeder Liga separat und exklusiv verfügbar. Ein Spieler kann also gleichzeitig in bis zu drei verschiedenen Teams (einem pro Liga) stehen und dort jeweils Punkte einbringen, während er innerhalb einer einzelnen Liga natürlich nur ein einziges Team verstärken kann.
      </p>
      <p className="text-sm text-[#8b92a5] leading-relaxed">
        Die wahre Tabelle ist deshalb eher zur Unterhaltung und groben Einordnung gedacht - offiziell zählt weiterhin nur die Platzierung innerhalb der eigenen Liga.
      </p>
    </div>
  </div>
);

// mode 'archive' = altes Qualigruppen-Verhalten: alle Ligen zusammen global sortieren
//                  und dann wieder in 3 Blöcke á 9 aufteilen (so wie es zur Quali lief).
// mode 'live'     = neues Ligasystem: jede Liga läuft komplett unabhängig, eigenes Ranking.
const Dashboard = ({ data, relegationData = null, currentView, onNext, onPrev, prevRanks, mode = 'live', routeBase = '' }) => {
  const isTrueTable = currentView === 'wahre-tabelle';
  // "Die wahre Tabelle" zeigt immer die zuletzt geladenen Gesamt-Daten - für
  // Punkte-/Sortierzwecke verhält sie sich wie die Saisonansicht.
  const isSaisonView = currentView === 'saison' || isTrueTable;
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const isRelegationTab = mode === 'live' && searchParams.get('tab') === 'relegation';
  const setLeagueSubTab = (tab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === 'relegation') next.set('tab', 'relegation');
      else next.delete('tab');
      return next;
    }, { replace: true });
  };
  const allRatings = useManagerRatings();
  const managerRatings = mode !== 'archive' ? allRatings : null;

  const sortByView = (a, b) => {
    const valA = isSaisonView ? parsePoints(a.points) : parsePoints(a.pointsMatchday);
    const valB = isSaisonView ? parsePoints(b.points) : parsePoints(b.pointsMatchday);
    return valB - valA;
  };

  let processedLeagues;

  if (mode === 'archive') {
    // Legacy-Verhalten der Qualifikationsrunde: global vergleichen, dann in 3x9 Blöcke aufteilen
    const allUsers = data.leagues.reduce((acc, l) => [...acc, ...l.users], []);
    const sortedAll = [...allUsers].sort(sortByView);

    processedLeagues = data.leagues.map((originalLeague, idx) => {
      const start = idx * 9;
      const end = idx === 2 ? sortedAll.length : (idx + 1) * 9;
      return {
        ...originalLeague,
        users: sortedAll.slice(start, end)
      };
    });
  } else {
    // Neues Ligasystem: jede Liga für sich, kein Vergleich über Ligen hinweg
    processedLeagues = data.leagues.map((originalLeague) => ({
      ...originalLeague,
      users: [...originalLeague.users].sort(sortByView)
    }));
  }

  // "Die wahre Tabelle": alle Ligen zu einer Gesamtliste zusammenfassen, nur
  // fürs neue, unabhängige Ligasystem relevant (im Archiv war das ohnehin
  // schon die einzige Ansicht).
  const trueTableUsers = isTrueTable
    ? data.leagues
        .reduce((acc, l) => [...acc, ...l.users.map((u) => ({ ...u, leagueColor: l.color, leagueName: l.name }))], [])
        .sort(sortByView)
    : [];

  return (
    <div className="max-w-[1400px] mx-auto">
      <Header
        participants={data.participants}
        currentView={currentView}
        onNext={() => {
          if (isRelegationTab) setLeagueSubTab('tabelle');
          onNext();
        }}
        onPrev={() => {
          if (isRelegationTab) setLeagueSubTab('tabelle');
          onPrev();
        }}
        mode={mode}
        routeBase={routeBase}
        onOpenTrueTableInfo={() => setIsInfoOpen(true)}
      />

      {mode === 'live' && (
        <div className="mb-4 sm:mb-6 flex justify-start">
          <div className="oct-md bg-[#171717] border border-[#2e2e2e] rounded-xl shadow-lg overflow-hidden h-11 w-full sm:w-auto sm:min-w-[300px]">
            <div data-layout-guard="tab-strip" className="flex items-center gap-1 p-1 h-full w-full">
              <button
                type="button"
                onClick={() => setLeagueSubTab('tabelle')}
                className={`oct-sm oct-bd-none px-3 sm:px-4 h-full rounded-lg whitespace-nowrap text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all flex-1 inline-flex items-center justify-center cursor-pointer ${
                  !isRelegationTab
                    ? 'bg-white text-black shadow-sm'
                    : 'text-[#8b92a5] hover:text-white'
                }`}
              >
                Tabellen
              </button>
              <button
                type="button"
                onClick={() => setLeagueSubTab('relegation')}
                className={`oct-sm oct-bd-none px-3 sm:px-4 h-full rounded-lg whitespace-nowrap text-[11px] sm:text-xs font-bold uppercase tracking-wider transition-all flex-1 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isRelegationTab
                    ? 'bg-white text-black shadow-sm'
                    : 'text-[#8b92a5] hover:text-white'
                }`}
              >
                <span>Relegation</span>
                <span
                  className={`text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                    isRelegationTab
                      ? 'bg-amber-500 text-black'
                      : 'bg-amber-500/20 text-amber-400'
                  }`}
                >
                  ST 14
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isRelegationTab ? (
        <RelegationSection data={relegationData || data} routeBase={routeBase} />
      ) : isTrueTable ? (
        <div className="max-w-2xl mx-auto">
          <div className="flex flex-col">
            {trueTableUsers.map((u, index) => (
              <UserRow
                key={u.id}
                item={u}
                color={u.leagueColor}
                isSaisonView={isSaisonView}
                displayRank={index + 1}
                prevRank={prevRanks?.[u.id]}
                routeBase={routeBase}
                leagueBadge={{ name: u.leagueName, color: u.leagueColor }}
                rating={managerRatings?.[u.id] || null}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-4">
          {processedLeagues.map((league, idx) => (
            <React.Fragment key={league.name}>
              <LeagueColumn
                league={league}
                isSaisonView={isSaisonView}
                rankOffset={mode === 'archive' ? idx * 9 : 0}
                prevRanks={prevRanks}
                routeBase={routeBase}
                isFirstColumn={idx === 0}
                managerRatings={managerRatings}
              />
              {/* Werbe-Easter-Egg zwischen den Ligen auf Mobile (gestapelte Spalten) */}
              {idx < processedLeagues.length - 1 && (
                <div className="lg:hidden my-1">
                  <AdBanner />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Werbe-Easter-Egg unter der Tabelle (Desktop-3-Spalten, Wahre Tabelle & Relegation). */}
      <div className={`max-w-md mx-auto mt-4 ${isTrueTable || isRelegationTab ? '' : 'hidden lg:block'}`}>
        <AdBanner />
      </div>

      {isInfoOpen && <TrueTableInfoModal onClose={() => setIsInfoOpen(false)} />}
    </div>
  );
};

export default Dashboard;
