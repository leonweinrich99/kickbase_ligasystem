import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Eye, X, Link2, ChevronRight } from './ui/icons';
import { useAuth } from './AuthContext';
import { useTour } from './Tour';
import { useKickbaseManagers } from './useKickbaseManagers';

function groupManagersByLeague(managers) {
  return managers.reduce((acc, m) => {
    const key = m.league || 'Liga';
    (acc[key] = acc[key] || []).push(m);
    return acc;
  }, {});
}

// Kompaktes globales Banner, solange ein neuer/unverknuepfter Manager die App
// aus der Perspektive eines aktiven Spielers testet. Ermoeglicht direkten
// Spieler-Wechsel oder Beenden der Vorschau – ohne Profil oder Admin-Rechte anzutasten.
export function PreviewManagerBanner() {
  const { isPreviewingManager, previewManager, setPreviewManager } = useAuth();
  const tour = useTour();
  const managers = useKickbaseManagers();

  const grouped = useMemo(() => groupManagersByLeague(managers), [managers]);

  if (!isPreviewingManager || !previewManager || tour?.isActive) return null;

  const handleSelectChange = (event) => {
    const id = event.target.value;
    if (!id) {
      setPreviewManager(null);
      return;
    }
    const found = managers.find((m) => String(m.id) === String(id));
    if (found) {
      setPreviewManager({ id: String(found.id), name: found.name, league: found.league });
    }
  };

  return (
    <div className="sticky top-0 z-30 px-3 pt-2">
      <div className="max-w-4xl mx-auto flex items-center gap-2 rounded-xl bg-[#171717]/95 backdrop-blur-xl border border-[#ff5c3e]/35 px-3 py-1.5 oct-md shadow-lg">
        <Eye size={13} className="text-[#ff5c3e] shrink-0" />
        <span className="text-[10px] font-black uppercase tracking-widest text-[#ff846d] shrink-0 hidden sm:inline">
          Spieler-Vorschau
        </span>
        <select
          aria-label="Aktiven Spieler für Vorschau wechseln"
          value={String(previewManager.id)}
          onChange={handleSelectChange}
          className="flex-1 min-w-0 max-w-[230px] bg-[#0c0d11] border border-white/15 rounded-lg px-2 py-1 text-[11px] font-bold text-white outline-none focus:border-[#ff5c3e] cursor-pointer"
        >
          {managers.length === 0 ? (
            <option value={String(previewManager.id)}>{previewManager.name}</option>
          ) : (
            Object.entries(grouped).map(([league, list]) => (
              <optgroup key={league} label={league}>
                {list.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name} ({league})
                  </option>
                ))}
              </optgroup>
            ))
          )}
        </select>
        <button
          type="button"
          onClick={() => setPreviewManager(null)}
          aria-label="Spieler-Vorschau beenden"
          title="Spieler-Vorschau beenden"
          className="ml-auto inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white px-2 py-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer shrink-0"
        >
          <X size={12} strokeWidth={2.5} />
          <span className="hidden xs:inline">Beenden</span>
        </button>
      </div>
    </div>
  );
}

// Auswahlkarte für neue/unverknüpfte Manager (z. B. vor dem Saison-Reset),
// um Cockpit, Live-Kader, Manager-Rating, Pokal & Weekly aus Spielersicht zu testen.
export function PreviewManagerCard({ compact = false, showProfileLink = false }) {
  const { profile, isApproved, previewManager, setPreviewManager } = useAuth();
  const managers = useKickbaseManagers();

  const grouped = useMemo(() => groupManagersByLeague(managers), [managers]);

  if (profile?.kickbaseId) return null;

  const handlePick = (event) => {
    const id = event.target.value;
    if (!id) {
      setPreviewManager(null);
      return;
    }
    const found = managers.find((m) => String(m.id) === String(id));
    if (found) {
      setPreviewManager({ id: String(found.id), name: found.name, league: found.league });
    }
  };

  const pickRandomManager = () => {
    if (managers.length === 0) return;
    const picked = managers[Math.floor(Math.random() * managers.length)];
    setPreviewManager({ id: String(picked.id), name: picked.name, league: picked.league });
  };

  return (
    <div
      className={`card-surface oct-box rounded-2xl ${compact ? 'p-4' : 'p-5 mb-5'}`}
      style={{
        borderColor: 'rgba(255, 92, 62, 0.35)',
        '--oct-bd': 'rgba(255, 92, 62, 0.35)',
      }}
    >
      <div className="flex items-start gap-3">
        <div className="oct-sm oct-bd-none w-9 h-9 rounded-xl bg-[#ff5c3e]/12 text-[#ff5c3e] flex items-center justify-center shrink-0">
          <Eye size={18} strokeWidth={2.3} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-[#ff846d]">
            Vorschau-Modus · Ohne eigenes Profil
          </div>
          <div className="text-sm font-bold text-gray-100 mt-0.5">
            App aus Sicht eines aktiven Spielers ansehen
          </div>
          <p className="text-[11px] text-[#9aa1b3] mt-1 leading-relaxed">
            Wähle einen Manager aus der laufenden Saison, um Cockpit, Live-Kader, Rating-Karte, Pokal &amp; Weekly-Bericht live zu testen – dein eigenes Profil bleibt unverändert.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-col sm:flex-row gap-2">
        <select
          aria-label="Aktiven Manager für Vorschau auswählen"
          value={previewManager?.id ? String(previewManager.id) : ''}
          onChange={handlePick}
          className="oct-md flex-1 min-w-0 bg-[#0a0a0d] border border-[#2a2a30] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none focus:border-[#ff5c3e] transition-colors cursor-pointer"
        >
          <option value="">Aktiven Spieler auswählen…</option>
          {Object.entries(grouped).map(([league, list]) => (
            <optgroup key={league} label={league}>
              {list.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        {managers.length > 0 && !previewManager?.id && (
          <button
            type="button"
            onClick={pickRandomManager}
            className="oct-md oct-bd-none px-3.5 py-2.5 rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer shrink-0"
          >
            Zufällig testen
          </button>
        )}
      </div>

      {showProfileLink && isApproved && (
        <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <span className="text-[10px] text-[#788092]">Du spielst diese Saison schon mit?</span>
          <Link
            to="/account/profile"
            className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors shrink-0"
          >
            <Link2 size={11} />
            <span>Im Profil verknüpfen</span>
            <ChevronRight size={11} strokeWidth={2.5} />
          </Link>
        </div>
      )}
    </div>
  );
}
