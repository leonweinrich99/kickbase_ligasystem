import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import {
  ENTRY_FEE_CONFIG,
  normalizeEntryFeeKey,
  partitionEntryFeeUsers,
  resolveEntryFeeDisplayName,
  resolveEntryFeeKickbaseName,
} from './entryFeeConfig';
import { extractManagersFromData, resolveKickbaseMatchForUser } from './accountAutoLinker';
import { Check, X, CheckCircle2, Clock, ExternalLink, Wallet, MoreVertical, RotateCcw } from './ui/icons';
import StatusPill from './ui/StatusPill';

function formatShortDateTime(val) {
  if (!val) return null;
  const d = val?.toDate ? val.toDate() : new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_META = {
  claimed: { label: 'Prüfen', variant: 'yellow', icon: Clock, order: 0 },
  open: { label: 'Offen', variant: 'red', icon: null, order: 1 },
  confirmed: { label: 'Bestätigt', variant: 'green', icon: CheckCircle2, order: 2 },
  opted_out: { label: 'Ohne Einsatz', variant: 'gray', icon: null, order: 3 },
};

const BASE_FILTERS = [
  { id: 'all', label: 'Alle' },
  { id: 'claimed', label: 'Prüfen' },
  { id: 'open', label: 'Offen' },
  { id: 'confirmed', label: 'Bestätigt' },
  { id: 'opted_out', label: 'Ohne Einsatz' },
];

function buildSubtitleParts(u, primaryName) {
  const primaryNorm = normalizeEntryFeeKey(primaryName);
  const seen = new Set(primaryNorm ? [primaryNorm] : []);
  const parts = [];
  for (const raw of [u.displayName, u.application?.name, u.email]) {
    const val = String(raw || '').trim();
    const norm = normalizeEntryFeeKey(val);
    if (!val || seen.has(norm)) continue;
    seen.add(norm);
    parts.push(val);
  }
  return parts.join(' · ');
}

export default function AdminEntryFeeCard({ users, loading }) {
  const { user: adminUser, profile: adminProfile } = useAuth();
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editKickbaseName, setEditKickbaseName] = useState('');
  const [editClearKickbaseId, setEditClearKickbaseId] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return undefined;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenuId]);

  const { activeUsers, excludedUsers } = useMemo(() => {
    const { active, excluded } = partitionEntryFeeUsers(users, ENTRY_FEE_CONFIG.seasonKey);
    const sortByName = (a, b) =>
      resolveEntryFeeDisplayName(a).localeCompare(resolveEntryFeeDisplayName(b), 'de');

    const sortedActive = [...active].sort((a, b) => {
      const oa = STATUS_META[a._feeStatus]?.order ?? 9;
      const ob = STATUS_META[b._feeStatus]?.order ?? 9;
      if (oa !== ob) return oa - ob;
      return sortByName(a, b);
    });

    const sortedExcluded = [...excluded].sort((a, b) => {
      const ra = a._excludeReason === 'duplicate' ? 1 : 0;
      const rb = b._excludeReason === 'duplicate' ? 1 : 0;
      if (ra !== rb) return ra - rb;
      return sortByName(a, b);
    });

    return { activeUsers: sortedActive, excludedUsers: sortedExcluded };
  }, [users]);

  const counts = useMemo(() => {
    const c = {
      all: activeUsers.length,
      claimed: 0,
      open: 0,
      confirmed: 0,
      opted_out: 0,
      excluded: excludedUsers.length,
    };
    activeUsers.forEach((u) => {
      if (c[u._feeStatus] != null) c[u._feeStatus] += 1;
    });
    return c;
  }, [activeUsers, excludedUsers]);

  const filters = useMemo(
    () =>
      counts.excluded > 0
        ? [...BASE_FILTERS, { id: 'excluded', label: 'Ausgeblendet' }]
        : BASE_FILTERS,
    [counts.excluded]
  );

  const potEur = counts.confirmed * ENTRY_FEE_CONFIG.amountEur;
  const isExcludedView = filter === 'excluded';
  const shown = isExcludedView
    ? excludedUsers
    : filter === 'all'
      ? activeUsers
      : activeUsers.filter((u) => u._feeStatus === filter);

  const setUserFeeStatus = async (u, nextStatus) => {
    if (busyId) return;
    setOpenMenuId(null);
    setBusyId(u.id);
    const adminName = adminProfile?.kickbaseName || adminProfile?.displayName || adminUser?.email || 'Admin';
    const existingFee = u.entryFee?.season === ENTRY_FEE_CONFIG.seasonKey ? u.entryFee : {};
    try {
      const nextFee = {
        season: ENTRY_FEE_CONFIG.seasonKey,
        amountEur: existingFee.amountEur || ENTRY_FEE_CONFIG.amountEur,
        status: nextStatus,
        ...(existingFee.paypalClickedAt ? { paypalClickedAt: existingFee.paypalClickedAt } : {}),
        ...(existingFee.claimedAt ? { claimedAt: existingFee.claimedAt } : {}),
        ...(typeof existingFee.excluded === 'boolean' ? { excluded: existingFee.excluded } : {}),
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'confirmed') {
        nextFee.confirmedAt = serverTimestamp();
        nextFee.confirmedByUid = adminUser?.uid || null;
        nextFee.confirmedByName = adminName;
        nextFee.source = 'admin-manual';
      }
      await updateDoc(doc(db, 'users', u.id), { entryFee: nextFee });
    } catch (err) {
      console.error('Startgeld-Status konnte nicht aktualisiert werden:', err);
    } finally {
      setBusyId(null);
    }
  };

  const setUserExcluded = async (u, excluded) => {
    if (busyId) return;
    setOpenMenuId(null);
    setBusyId(u.id);
    const adminName = adminProfile?.kickbaseName || adminProfile?.displayName || adminUser?.email || 'Admin';
    const existingFee = u.entryFee?.season === ENTRY_FEE_CONFIG.seasonKey ? u.entryFee : {};
    try {
      const nextFee = {
        ...existingFee,
        season: ENTRY_FEE_CONFIG.seasonKey,
        amountEur: existingFee.amountEur || ENTRY_FEE_CONFIG.amountEur,
        status: existingFee.status === 'excluded' ? 'open' : (existingFee.status || 'open'),
        excluded,
        updatedAt: serverTimestamp(),
      };
      if (excluded) {
        nextFee.excludedAt = serverTimestamp();
        nextFee.excludedByUid = adminUser?.uid || null;
        nextFee.excludedByName = adminName;
      }
      await updateDoc(doc(db, 'users', u.id), { entryFee: nextFee });
    } catch (err) {
      console.error('Startgeld-Ausschluss konnte nicht gespeichert werden:', err);
    } finally {
      setBusyId(null);
    }
  };

  const startEditingName = (u) => {
    setOpenMenuId(null);
    if (editingId === u.id) {
      setEditingId(null);
      return;
    }
    setEditingId(u.id);
    setEditKickbaseName(resolveEntryFeeKickbaseName(u));
    setEditClearKickbaseId(false);
  };

  const handleEditNameChange = (u, nextValue) => {
    setEditKickbaseName(nextValue);
    if (u.kickbaseId && u.kickbaseName) {
      const changed = normalizeEntryFeeKey(u.kickbaseName) !== normalizeEntryFeeKey(nextValue);
      setEditClearKickbaseId(changed);
    }
  };

  const saveEditedName = async (u) => {
    if (busyId) return;
    setBusyId(u.id);
    const trimmed = editKickbaseName.trim();
    const shouldClearId = Boolean(u.kickbaseId && editClearKickbaseId);
    try {
      const patch = {
        kickbaseName: trimmed || null,
      };
      if (trimmed) {
        const res = await fetch('/data.json').catch(() => null);
        const json = res?.ok ? await res.json().catch(() => null) : null;
        const managers = extractManagersFromData(json);
        const matched = resolveKickbaseMatchForUser({ ...u, kickbaseName: trimmed }, managers);
        if (matched?.id) {
          patch.kickbaseId = String(matched.id);
          patch.kickbaseName = matched.name;
        } else if (shouldClearId) {
          patch.kickbaseId = null;
        }
      } else if (shouldClearId) {
        patch.kickbaseId = null;
      }
      await updateDoc(doc(db, 'users', u.id), patch);
      setEditingId(null);
    } catch (err) {
      console.error('Kickbase-Name konnte nicht gespeichert werden:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {/* Zusammenfassung + PayPal-Pool-Link */}
      <div className="card-surface oct-md rounded-2xl p-4 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="oct-sm oct-bd-none w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet size={17} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] truncate">
                Startgeld-Pool · {ENTRY_FEE_CONFIG.seasonLabel} ({ENTRY_FEE_CONFIG.amountEur} €)
              </div>
              <div className="text-base font-black text-white tabular-nums leading-tight mt-0.5">
                {potEur} € im Pott{' '}
                <span className="text-xs font-bold text-[#8b92a5] whitespace-nowrap">
                  ({counts.confirmed} / {counts.all} bestätigt)
                </span>
              </div>
            </div>
          </div>

          <a
            href={ENTRY_FEE_CONFIG.paypalPoolUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="oct-sm oct-bd-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest transition-colors shrink-0 w-full sm:w-auto"
          >
            <span>PayPal-Pool öffnen</span>
            <ExternalLink size={12} strokeWidth={2.5} />
          </a>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setFilter('claimed')}
            className="oct-sm bg-yellow-500/10 border border-yellow-500/25 rounded-xl px-3 py-2 text-left cursor-pointer hover:bg-yellow-500/15 transition-colors"
          >
            <div className="text-[9px] font-black uppercase tracking-widest text-yellow-400">Prüfen</div>
            <div className="text-sm font-black text-white tabular-nums">{counts.claimed}</div>
          </button>
          <button
            type="button"
            onClick={() => setFilter('open')}
            className="oct-sm bg-[#171717] border border-[#2e2e2e] rounded-xl px-3 py-2 text-left cursor-pointer hover:border-[#404040] transition-colors"
          >
            <div className="text-[9px] font-black uppercase tracking-widest text-[#8b92a5]">Offen</div>
            <div className="text-sm font-black text-white tabular-nums">{counts.open}</div>
          </button>
          <button
            type="button"
            onClick={() => setFilter('confirmed')}
            className="oct-sm bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2 text-left cursor-pointer hover:bg-emerald-500/15 transition-colors"
          >
            <div className="text-[9px] font-black uppercase tracking-widest text-emerald-400">Bestätigt</div>
            <div className="text-sm font-black text-white tabular-nums">{counts.confirmed}</div>
          </button>
        </div>
      </div>

      {/* Filter-Leiste */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1 no-scrollbar">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all cursor-pointer ${
              filter === f.id
                ? 'bg-[#ff5c3e] text-white'
                : 'bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            {f.label} ({counts[f.id]})
          </button>
        ))}
      </div>

      {/* Manager-Liste (kompakte 1-Zeilen-Ansicht wie Nutzer-Tab) */}
      {loading ? (
        <div className="text-center text-[#8b92a5] text-sm py-10">Lade Manager...</div>
      ) : shown.length === 0 ? (
        <div className="text-center text-[#8b92a5] text-sm py-10">Keine Manager in dieser Ansicht.</div>
      ) : (
        <div className="flex flex-col gap-2">
          {shown.map((u) => {
            const st = STATUS_META[u._feeStatus] || STATUS_META.open;
            const fee = u.entryFee?.season === ENTRY_FEE_CONFIG.seasonKey ? u.entryFee : null;
            const clickedStr = formatShortDateTime(fee?.paypalClickedAt);
            const claimedStr = formatShortDateTime(fee?.claimedAt);
            const confirmedStr = formatShortDateTime(fee?.confirmedAt);
            const paypalMailStr = formatShortDateTime(fee?.paypalReceivedAt);
            const lastActiveStr = formatShortDateTime(u.lastActiveAt);
            const isDoubleVerified = Boolean(u._feeStatus === 'confirmed' && fee?.source === 'paypal-auto' && fee?.claimedAt);
            const isPendingApplicant = u.status === 'pending' && Boolean(u.application);
            const primaryName = resolveEntryFeeDisplayName(u) || '?';
            const subtitle = buildSubtitleParts(u, primaryName);
            const appKbName = String(u.application?.kickbaseName || '').trim();
            const hasNameMismatch = Boolean(
              u.kickbaseName &&
              appKbName &&
              normalizeEntryFeeKey(u.kickbaseName) !== normalizeEntryFeeKey(appKbName)
            );
            const isEditing = editingId === u.id;
            const isMenuOpen = openMenuId === u.id;
            const isBusy = busyId === u.id;
            return (
              <div
                key={u.id}
                className={`card-surface oct-md rounded-xl px-3 py-2.5 ${isMenuOpen ? 'no-oct relative z-30' : ''}`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full hex-beacon bg-[#1f1f1f] flex items-center justify-center font-black text-[#ff5c3e] text-xs shrink-0">
                    {primaryName.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-[13px] text-gray-100 truncate">
                        {primaryName}
                      </span>
                      {isPendingApplicant && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5c3e]/15 text-[#ff846d] shrink-0">
                          Neu
                        </span>
                      )}
                      {isDoubleVerified && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                          2×
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#8b92a5] truncate">
                      {hasNameMismatch ? (
                        <span className="text-amber-300 font-semibold">Bewerbung: {appKbName}</span>
                      ) : (
                        subtitle
                      )}
                      {hasNameMismatch && subtitle ? ` · ${subtitle}` : ''}
                      {isExcludedView && lastActiveStr ? `${subtitle || hasNameMismatch ? ' · ' : ''}Aktiv: ${lastActiveStr}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isExcludedView ? (
                      <StatusPill variant="gray">
                        {u._excludeReason === 'duplicate' ? 'Duplikat' : 'Raus'}
                      </StatusPill>
                    ) : (
                      <StatusPill icon={st.icon} variant={st.variant}>{st.label}</StatusPill>
                    )}

                    {isExcludedView ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setUserExcluded(u, false)}
                        aria-label="Wieder aufnehmen"
                        title="Wieder aufnehmen"
                        className="oct-sm h-7 px-2 sm:px-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-[#171717] text-gray-200 border border-[#2e2e2e] hover:border-[#ff5c3e]/50 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw size={12} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Aufnehmen</span>
                      </button>
                    ) : u._feeStatus !== 'confirmed' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setUserFeeStatus(u, 'confirmed')}
                        aria-label="Startgeld bestätigen"
                        title="Startgeld bestätigen"
                        className="oct-sm oct-bd-green h-7 w-7 sm:w-auto sm:px-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                      >
                        <Check size={13} strokeWidth={3} />
                        <span className="hidden sm:inline">Bestätigen</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setUserFeeStatus(u, 'open')}
                        aria-label="Auf Offen zurücksetzen"
                        title="Auf Offen zurücksetzen"
                        className="oct-sm h-7 w-7 sm:w-auto sm:px-2.5 inline-flex items-center justify-center gap-1 rounded-lg bg-[#171717] text-[#8b92a5] border border-[#2e2e2e] hover:text-white transition-colors text-[10px] font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                      >
                        <X size={12} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Offen</span>
                      </button>
                    )}

                    <div className="relative" ref={isMenuOpen ? menuRef : null}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setOpenMenuId((cur) => (cur === u.id ? null : u.id))}
                        aria-label="Weitere Aktionen"
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-[#8b92a5] hover:text-white hover:bg-[#1f1f1f] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <MoreVertical size={15} strokeWidth={2.5} />
                      </button>
                      {isMenuOpen && (
                        <div className="absolute right-0 top-full mt-1 w-48 bg-[#1a1b20] border border-[#2e2e2e] rounded-xl shadow-2xl z-40 overflow-hidden py-1">
                          <button
                            type="button"
                            onClick={() => startEditingName(u)}
                            className="w-full text-left px-3.5 py-2 text-xs font-bold text-gray-200 hover:bg-[#2a2a2e] transition-colors cursor-pointer"
                          >
                            Kickbase-Name bearbeiten
                          </button>
                          {!isExcludedView && u._feeStatus !== 'opted_out' && (
                            <button
                              type="button"
                              onClick={() => setUserFeeStatus(u, 'opted_out')}
                              className="w-full text-left px-3.5 py-2 text-xs font-bold text-gray-200 hover:bg-[#2a2a2e] transition-colors cursor-pointer"
                            >
                              Ohne Einsatz setzen
                            </button>
                          )}
                          {isExcludedView ? (
                            <button
                              type="button"
                              onClick={() => setUserExcluded(u, false)}
                              className="w-full text-left px-3.5 py-2 text-xs font-bold text-emerald-300 hover:bg-[#2a2a2e] transition-colors cursor-pointer"
                            >
                              Wieder aufnehmen
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setUserExcluded(u, true)}
                              className="w-full text-left px-3.5 py-2 text-xs font-bold text-red-400 hover:bg-[#2a2a2e] transition-colors cursor-pointer"
                            >
                              Aus Liste entfernen (Raus)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] space-y-2">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={editKickbaseName}
                        onChange={(e) => handleEditNameChange(u, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEditedName(u);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        placeholder="Kickbase-Name eingeben…"
                        className="oct-sm flex-1 min-w-0 bg-[#0a0a0d] border border-[#2e2e2e] focus:border-[#ff5c3e] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => saveEditedName(u)}
                          className="oct-sm oct-bd-none flex-1 sm:flex-initial px-3 py-1.5 rounded-lg bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                        >
                          Speichern
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setEditingId(null)}
                          className="oct-sm px-2.5 py-1.5 rounded-lg bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white text-[10px] font-bold uppercase tracking-widest cursor-pointer"
                        >
                          Abbrechen
                        </button>
                      </div>
                    </div>
                    {(appKbName && normalizeEntryFeeKey(editKickbaseName) !== normalizeEntryFeeKey(appKbName)) || u.kickbaseId ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[10px] text-[#8b92a5]">
                        {appKbName && normalizeEntryFeeKey(editKickbaseName) !== normalizeEntryFeeKey(appKbName) && (
                          <button
                            type="button"
                            onClick={() => handleEditNameChange(u, appKbName)}
                            className="text-left text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                          >
                            Aus Bewerbung übernehmen: „{appKbName}“
                          </button>
                        )}
                        {u.kickbaseId && (
                          <label className="inline-flex items-center gap-1.5 cursor-pointer sm:ml-auto">
                            <input
                              type="checkbox"
                              checked={editClearKickbaseId}
                              onChange={(e) => setEditClearKickbaseId(e.target.checked)}
                              className="accent-[#ff5c3e] shrink-0"
                            />
                            <span>Kickbase-ID ({u.kickbaseId}) zurücksetzen</span>
                          </label>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}

                {(clickedStr || claimedStr || confirmedStr) && (
                  <div className="mt-2 pt-1.5 border-t border-white/[0.05] flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#8b92a5] tabular-nums">
                    {clickedStr && (
                      <span>
                        Pool: <span className="text-gray-300 font-semibold">{clickedStr}</span>
                      </span>
                    )}
                    {claimedStr && (
                      <span>
                        Gemeldet: <span className="text-yellow-300 font-semibold">{claimedStr}</span>
                      </span>
                    )}
                    {u._feeStatus === 'confirmed' && confirmedStr && (
                      <span>
                        Bestätigt:{' '}
                        <span className="text-emerald-300 font-semibold">
                          {fee?.source === 'paypal-auto'
                            ? `PayPal Auto-Sync (${paypalMailStr || confirmedStr}${fee?.payerName ? ` · ${fee.payerName}` : ''})`
                            : `${fee?.confirmedByName || 'Admin'} (${confirmedStr})`}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
