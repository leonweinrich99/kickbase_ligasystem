import React from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Trophy, Users } from './ui/icons';
import SeasonView from './SeasonView';
import Pokal from './Pokal';

const ARCHIVE_SEASONS = [
  { id: 'season-1', label: 'Season 1', sub: 'Hinrunde 26/27', hasPokal: true },
  { id: 'quali', label: 'Quali', sub: 'Saison 25/26', hasPokal: false },
];

export default function ArchiveHub() {
  const location = useLocation();
  const navigate = useNavigate();

  const isQuali = location.pathname.startsWith('/archiv/quali');
  const activeSeasonId = isQuali ? 'quali' : 'season-1';
  const isPokalTab = !isQuali && location.pathname.startsWith('/archiv/season-1/pokal');
  const isSubDetail =
    location.pathname.includes('/user/') ||
    location.pathname.includes('/compare/') ||
    location.pathname.includes('/optimale-elf');

  return (
    <div className="min-h-screen bg-[#000000]">
      {/* Kompakter Archiv-Umschalter (Saison + Liga/Pokal), auf Detailseiten ausgeblendet */}
      {!isSubDetail && (
        <div className="max-w-[1400px] mx-auto px-4 sm:px-10 pt-4 sm:pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Saison-Auswahl: Season 1 vs. Quali */}
            <div className="oct-md inline-flex items-center bg-[#141418] border border-white/10 rounded-xl p-1 gap-1 shadow-lg">
              {ARCHIVE_SEASONS.map((s) => {
                const active = activeSeasonId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigate(`/archiv/${s.id}`)}
                    className={`oct-sm oct-bd-none px-3 sm:px-4 py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#ff5c3e] text-white shadow-sm'
                        : 'text-[#8b92a5] hover:text-white'
                    }`}
                  >
                    <span>{s.label}</span>
                    <span className={`text-[9px] font-bold normal-case tracking-normal hidden sm:inline ${active ? 'text-white/85' : 'text-[#626978]'}`}>
                      {s.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bereichs-Auswahl für Season 1: Liga & Relegation vs. Pokal */}
            {!isQuali && (
              <div className="oct-md inline-flex items-center bg-[#141418] border border-white/10 rounded-xl p-1 gap-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => navigate('/archiv/season-1')}
                  className={`oct-sm oct-bd-none px-3 sm:px-4 py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    !isPokalTab
                      ? 'bg-white text-black shadow-sm'
                      : 'text-[#8b92a5] hover:text-white'
                  }`}
                >
                  <Users size={12} strokeWidth={2.5} />
                  <span>Liga</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/archiv/season-1/pokal')}
                  className={`oct-sm oct-bd-none px-3 sm:px-4 py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isPokalTab
                      ? 'bg-[#8b5cf6] text-white shadow-sm'
                      : 'text-[#8b92a5] hover:text-white'
                  }`}
                >
                  <Trophy size={12} strokeWidth={2.5} />
                  <span>Pokal</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <Routes>
        <Route
          path="season-1/pokal"
          element={
            <Pokal
              dataBase="/archive/season-1-26-27"
              routeBase="/archiv/season-1"
              archiveMode
              seasonEyebrow="SEASON 1 · HINRUNDE 26/27"
            />
          }
        />
        <Route
          path="season-1/*"
          element={
            <SeasonView
              dataBase="/archive/season-1-26-27"
              routeBase="/archiv/season-1"
              mode="archive-season"
              showRelegation
              seasonTitle="Season 1"
              seasonEyebrow="HINRUNDE 26/27 · ST 1–14"
            />
          }
        />
        <Route
          path="quali/*"
          element={
            <SeasonView
              dataBase="/archive/quali-2025-26"
              routeBase="/archiv/quali"
              mode="archive"
              seasonTitle={<>Qualifikations<br />gruppe</>}
              seasonEyebrow="SAISON 25/26"
            />
          }
        />
        <Route path="*" element={<Navigate to="/archiv/season-1" replace />} />
      </Routes>
    </div>
  );
}
