import React, { useMemo, useState } from 'react';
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
import { Check, X, CheckCircle2, Clock, ExternalLink, Wallet, Pencil, RotateCcw } from './ui/icons';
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
  open: { label: 'Offen', variant: 'accent', icon: null, order: 1 },
  confirmed: { label: 'Bestätigt', variant: 'green', icon: CheckCircle2, order: 2 },
  opted_out: { label: 'Ohne Einsatz', variant: 'neutral', icon: null, order: 3 },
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
      if (shouldClearId) {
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
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <div className="flex items-center gap-2.5">
            <div className="oct-sm oct-bd-none w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet size={17} strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5]">
                Startgeld-Pool · {ENTRY_FEE_CONFIG.seasonLabel} ({ENTRY_FEE_CONFIG.amountEur} €)
              </div>
              <div className="text-base font-black text-white tabular-nums">
                {potEur} € im Pott <span className="text-xs font-bold text-[#8b92a5]">({counts.confirmed} / {counts.all} bestätigt)</span>
              </div>
            </div>
          </div>

          <a
            href={ENTRY_FEE_CONFIG.paypalPoolUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="oct-sm oct-bd-none inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest transition-colors shrink-0"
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
      <div className="flex gap-2 mb-4 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all cursor-pointer ${
              filter === f.id
                ? 'bg-[#ff5c3e] text-white'
                : 'bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            {f.label} ({counts[f.id]})
          </button>
        ))}
      </div>

      {/* Manager-Liste */}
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
            const isBusy = busyId === u.id;
            return (
              <div key={u.id} className="card-surface oct-md rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                  <div className="w-8 h-8 rounded-full hex-beacon bg-[#1f1f1f] flex items-center justify-center font-black text-[#ff5c3e] text-xs shrink-0">
                    {primaryName.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-[13px] text-gray-100 truncate">
                        {primaryName}
                      </span>
                      {isPendingApplicant && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-[#ff5c3e]/15 text-[#ff846d] shrink-0">
                          Bewerbung
                        </span>
                      )}
                      {isDoubleVerified && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                          2× geprüft
                        </span>
                      )}
                      {hasNameMismatch && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                          Bewerbung: {appKbName}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#8b92a5] truncate">
                      {subtitle}
                      {isExcludedView && lastActiveStr ? `${subtitle ? ' · ' : ''}Aktiv: ${lastActiveStr}` : ''}
                    </div>
                  </div>

                  {isExcludedView ? (
                    <StatusPill variant="neutral">
                      {u._excludeReason === 'duplicate' ? 'Duplikat' : 'Raus'}
                    </StatusPill>
                  ) : (
                    <StatusPill icon={st.icon} variant={st.variant}>{st.label}</StatusPill>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {isExcludedView ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setUserExcluded(u, false)}
                        className="oct-sm flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171717] text-gray-200 border border-[#2e2e2e] hover:border-[#ff5c3e]/50 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw size={11} strokeWidth={2.5} /> Aufnehmen
                      </button>
                    ) : (
                      <>
                        {u._feeStatus !== 'confirmed' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setUserFeeStatus(u, 'confirmed')}
                            className="oct-sm oct-bd-green flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                          >
                            <Check size={12} strokeWidth={3} /> Bestätigen
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setUserFeeStatus(u, 'open')}
                            className="oct-sm flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171717] text-[#8b92a5] border border-[#2e2e2e] hover:text-white transition-colors text-[10px] font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                          >
                            <X size={11} strokeWidth={2.5} /> Offen
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setUserExcluded(u, true)}
                          title="Aus Startgeld-Liste ausblenden (Manager ist raus)"
                          className="oct-sm px-2 py-1.5 rounded-lg bg-[#171717] text-[#8b92a5] border border-[#2e2e2e] hover:text-red-300 hover:border-red-500/40 transition-colors text-[10px] font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
                        >
                          Raus
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEditingName(u)}
                      aria-label="Kickbase-Name bearbeiten"
                      title="Kickbase-Name bearbeiten"
                      className={`oct-sm w-7 h-7 flex items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                        isEditing
                          ? 'bg-[#ff5c3e]/15 text-[#ff5c3e] border-[#ff5c3e]/40'
                          : 'bg-[#171717] text-[#8b92a5] border-[#2e2e2e] hover:text-white'
                      }`}
                    >
                      <Pencil size={12} />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <input
                        type="text"
                        value={editKickbaseName}
                        onChange={(e) => handleEditNameChange(u, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEditedName(u);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        placeholder="Kickbase-Name eingeben…"
                        className="oct-sm flex-1 min-w-[160px] bg-[#0a0a0d] border border-[#2e2e2e] focus:border-[#ff5c3e] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => saveEditedName(u)}
                        className="oct-sm oct-bd-none px-3 py-1.5 rounded-lg bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[10px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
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
                    <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] text-[#8b92a5]">
                      {appKbName && normalizeEntryFeeKey(editKickbaseName) !== normalizeEntryFeeKey(appKbName) && (
                        <button
                          type="button"
                          onClick={() => handleEditNameChange(u, appKbName)}
                          className="text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                        >
                          Aus Bewerbung übernehmen: „{appKbName}“
                        </button>
                      )}
                      {u.kickbaseId && (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer ml-auto">
                          <input
                            type="checkbox"
                            checked={editClearKickbaseId}
                            onChange={(e) => setEditClearKickbaseId(e.target.checked)}
                            className="accent-[#ff5c3e]"
                          />
                          <span>Kickbase-Verknüpfung (ID {u.kickbaseId}) zurücksetzen</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                {(clickedStr || claimedStr || confirmedStr) && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-white/[0.06] text-[10px] text-[#8b92a5] tabular-nums">
                    {clickedStr && (
                      <span>
                        Pool-Link: <span className="text-gray-300 font-semibold">{clickedStr}</span>
                      </span>
                    )}
                    {claimedStr && (
                      <span>
                        Button geklickt: <span className="text-yellow-300 font-semibold">{claimedStr}</span>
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
