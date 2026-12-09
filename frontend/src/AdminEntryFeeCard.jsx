import React, { useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import { ENTRY_FEE_CONFIG, getEntryFeeStatus } from './entryFeeConfig';
import { Check, X, CheckCircle2, Clock, ExternalLink, Wallet } from './ui/icons';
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

const FILTERS = [
  { id: 'all', label: 'Alle' },
  { id: 'claimed', label: 'Prüfen' },
  { id: 'open', label: 'Offen' },
  { id: 'confirmed', label: 'Bestätigt' },
  { id: 'opted_out', label: 'Ohne Einsatz' },
];

export default function AdminEntryFeeCard({ users, loading }) {
  const { user: adminUser, profile: adminProfile } = useAuth();
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const approvedUsers = useMemo(
    () =>
      users
        .filter((u) => u.status === 'approved')
        .map((u) => ({ ...u, _feeStatus: getEntryFeeStatus(u) }))
        .sort((a, b) => {
          const oa = STATUS_META[a._feeStatus]?.order ?? 9;
          const ob = STATUS_META[b._feeStatus]?.order ?? 9;
          if (oa !== ob) return oa - ob;
          return String(a.kickbaseName || a.displayName || '').localeCompare(
            String(b.kickbaseName || b.displayName || ''),
            'de'
          );
        }),
    [users]
  );

  const counts = useMemo(() => {
    const c = { all: approvedUsers.length, claimed: 0, open: 0, confirmed: 0, opted_out: 0 };
    approvedUsers.forEach((u) => {
      if (c[u._feeStatus] != null) c[u._feeStatus] += 1;
    });
    return c;
  }, [approvedUsers]);

  const potEur = counts.confirmed * ENTRY_FEE_CONFIG.amountEur;
  const shown = filter === 'all' ? approvedUsers : approvedUsers.filter((u) => u._feeStatus === filter);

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
        {FILTERS.map((f) => (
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
            const isDoubleVerified = Boolean(u._feeStatus === 'confirmed' && fee?.source === 'paypal-auto' && fee?.claimedAt);
            const isBusy = busyId === u.id;
            return (
              <div key={u.id} className="card-surface oct-md rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                  <div className="w-8 h-8 rounded-full hex-beacon bg-[#1f1f1f] flex items-center justify-center font-black text-[#ff5c3e] text-xs shrink-0">
                    {(u.kickbaseName || u.displayName || '?').charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-[13px] text-gray-100 truncate">
                        {u.kickbaseName || u.displayName || u.email}
                      </span>
                      {isDoubleVerified && (
                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                          2× geprüft
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#8b92a5] truncate">
                      {u.kickbaseName && u.displayName ? `${u.displayName} · ` : ''}
                      {u.email}
                    </div>
                  </div>

                  <StatusPill icon={st.icon} variant={st.variant}>{st.label}</StatusPill>

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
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
                  </div>
                </div>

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
