import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, doc, updateDoc, deleteField, query, orderBy, writeBatch } from 'firebase/firestore';
import { Check, X, AlertTriangle, MoreVertical, RefreshCw, CheckCircle2, XCircle, Clock, Bell, BarChart3, Users, UserCheck, Wallet } from './ui/icons';
import { db } from './firebase';
import { useAuth } from './AuthContext';
import PushNotificationCard from './PushNotificationCard';
import AdminMessengerCard from './AdminMessengerCard';
import AdminAnalyticsCard from './AdminAnalyticsCard';
import { resolveNotificationPrefs } from './pushNotifications';
import { formatRelativeTime } from './articleEngagement';
import { getBerlinDateKey } from './appAnalytics';
import { useBackNavigation } from './useBackNavigation';
import PageHeader from './ui/PageHeader';
import CloseButton, { IconActionButton } from './ui/CloseButton';
import StatusPill from './ui/StatusPill';
import adminLogo from './assets/admin_logo.png';
import archiveLogo from './assets/archive_logo.png';
import AdminApplicationsCard, { ApplicationCard } from './AdminApplicationsCard';
import AdminEntryFeeCard from './AdminEntryFeeCard';
import { partitionEntryFeeUsers } from './entryFeeConfig';
import {
  applyAdminAccountSync,
  extractManagersFromData,
  planAdminAccountSync,
  resolveKickbaseMatchForUser,
} from './accountAutoLinker';

const STATUS_VARIANTS = { approved: 'green', pending: 'yellow', rejected: 'red' };
const STATUS_ICONS = { approved: CheckCircle2, pending: Clock, rejected: XCircle };
const STATUS_LABELS = { approved: 'Freigegeben', pending: 'Ausstehend', rejected: 'Abgelehnt' };

const StatusBadge = ({ status }) => (
  <StatusPill icon={STATUS_ICONS[status]} variant={STATUS_VARIANTS[status] || 'yellow'}>
    {STATUS_LABELS[status] || status}
  </StatusPill>
);

const MenuItem = ({ onClick, children, danger, accent }) => (
  <button
    onClick={onClick}
    className={`w-full text-left px-4 py-2.5 text-xs font-bold hover:bg-[#2a2a2a] transition-colors ${danger ? 'text-red-400' : accent ? 'text-purple-400' : 'text-gray-200'}`}
  >
    {children}
  </button>
);

const UserRow = ({
  u,
  isSelf,
  onSetStatus,
  onSetRole,
  onLinkKickbase,
  kickbaseManagers = [],
  takenKickbaseIds,
  onApproveKickbaseChange,
  onRejectKickbaseChange,
  menuOpen,
  onToggleMenu,
  menuRef,
}) => {
  const isPending = u.status === 'pending';
  const changeRequest = u.kickbaseChangeRequest;
  const [editingLink, setEditingLink] = useState(false);

  return (
    <div className="flex flex-col gap-2">
    <div className={`card-surface oct-md rounded-xl px-3.5 py-2.5 flex items-center gap-3 ${menuOpen ? 'no-oct' : ''}`}>
      <div className="w-8 h-8 rounded-full hex-beacon bg-[#1f1f1f] flex items-center justify-center font-black text-[#ff5c3e] text-xs shrink-0">
        {(u.displayName || u.email || '?').charAt(0).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-[13px] text-gray-100 truncate">{u.displayName || 'Unbenannt'}</span>
          {u.role === 'admin' && <span className="text-[7px] font-black uppercase tracking-widest bg-purple-500/10 text-purple-400 border border-purple-500/30 rounded-full px-1.5 py-0.5 shrink-0">Admin</span>}
          {isSelf && <span className="text-[8px] font-bold text-[#626978] uppercase shrink-0">(Du)</span>}
        </div>
        <div className="text-[11px] text-[#8b92a5] truncate">{u.email}</div>
        <div className="flex items-center gap-1.5 flex-wrap mt-1">
          {u.kickbaseId ? (
            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-green-400">
              <Check size={10} strokeWidth={4} className="shrink-0" />
              {u.kickbaseName || 'Verknüpft'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-yellow-500/80">
              <AlertTriangle size={10} strokeWidth={3} className="shrink-0" />
              Kickbase nicht verknüpft{u.kickbaseName ? ` (nur Name: "${u.kickbaseName}")` : ''}
            </span>
          )}
          {u.lastActiveAt && (
            <span className="inline-flex items-center gap-1 text-[9px] text-[#8b92a5] tabular-nums">
              <span>·</span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  u.lastActiveDay === getBerlinDateKey() ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              <span>{formatRelativeTime(u.lastActiveAt)}</span>
              {u.platform && <span className="text-[#626978]">({u.platform})</span>}
            </span>
          )}
        </div>

        {/* 1-Klick-Kickbase-Verknüpfung (für unverknüpfte oder beim manuellen Ändern) */}
        {(!u.kickbaseId || editingLink) && kickbaseManagers.length > 0 && u.status !== 'rejected' && (
          <div className="mt-2 flex items-center gap-1.5">
            <select
              defaultValue={u.kickbaseId ? String(u.kickbaseId) : ''}
              onChange={(e) => {
                const selectedId = e.target.value;
                if (!selectedId) return;
                const mgr = kickbaseManagers.find((m) => String(m.id) === selectedId);
                if (mgr && onLinkKickbase) {
                  onLinkKickbase(u.id, mgr);
                  setEditingLink(false);
                }
              }}
              className="oct-sm bg-[#0f1016] border border-white/15 text-[11px] text-gray-200 px-2 py-1 rounded-lg max-w-[230px] focus:outline-none focus:border-[#ff5c3e]"
            >
              <option value="">Kickbase-Manager zuordnen…</option>
              {kickbaseManagers.map((m) => {
                const taken = takenKickbaseIds?.has(String(m.id)) && String(u.kickbaseId || '') !== String(m.id);
                return (
                  <option key={m.id} value={m.id}>
                    {m.league} · {m.name}{taken ? ' (verknüpft)' : ''}
                  </option>
                );
              })}
            </select>
            {editingLink && (
              <button
                type="button"
                onClick={() => setEditingLink(false)}
                className="text-[10px] font-bold text-[#8b92a5] hover:text-white px-1.5 cursor-pointer"
              >
                Abbrechen
              </button>
            )}
          </div>
        )}
      </div>

      <StatusBadge status={u.status} />


      {isPending ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onSetStatus(u.id, 'approved')}
            aria-label="Freigeben"
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors"
          >
            <Check size={14} strokeWidth={3} />
          </button>
          <button
            onClick={() => onSetStatus(u.id, 'rejected')}
            aria-label="Ablehnen"
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-colors"
          >
            <X size={14} strokeWidth={3} />
          </button>
        </div>
      ) : (
        <div className="relative shrink-0" ref={menuOpen ? menuRef : null}>
          <button
            onClick={() => onToggleMenu(u.id)}
            aria-label="Weitere Optionen"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#8b92a5] hover:text-white hover:bg-[#1f1f1f] transition-colors"
          >
            <MoreVertical size={16} strokeWidth={2.5} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-[#1f1f1f] border border-[#2e2e2e] rounded-xl shadow-2xl z-20 overflow-hidden py-1">
              <MenuItem
                onClick={() => {
                  setEditingLink(true);
                  onToggleMenu(u.id);
                }}
              >
                Kickbase-Account zuordnen
              </MenuItem>
              {u.status !== 'approved' && <MenuItem onClick={() => onSetStatus(u.id, 'approved')}>Freigeben</MenuItem>}
              {u.status !== 'rejected' && <MenuItem danger onClick={() => onSetStatus(u.id, 'rejected')}>Ablehnen</MenuItem>}
              {!isSelf && (
                <MenuItem accent onClick={() => onSetRole(u.id, u.role === 'admin' ? 'user' : 'admin')}>
                  {u.role === 'admin' ? 'Admin entziehen' : 'Zum Admin machen'}
                </MenuItem>
              )}
            </div>
          )}
        </div>
      )}
    </div>

    {u.application && u.status !== 'approved' && <ApplicationCard application={u.application} />}

    {changeRequest && (
      <div className="bg-yellow-500/5 border border-yellow-500/30 rounded-xl px-3.5 py-2.5 flex items-center gap-3 flex-wrap">
        <span className="text-[11px] text-yellow-400 font-bold flex-1 min-w-0">
          Möchte wechseln: <span className="text-gray-300">{u.kickbaseName || '(kein Name)'}</span> → <span className="text-white">{changeRequest.requestedName}</span>
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onApproveKickbaseChange(u.id, changeRequest)}
            className="px-2.5 py-1.5 rounded-lg bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors text-[10px] font-black uppercase tracking-widest"
          >
            Bestätigen
          </button>
          <button
            onClick={() => onRejectKickbaseChange(u.id)}
            className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 transition-colors text-[10px] font-black uppercase tracking-widest"
          >
            Ablehnen
          </button>
        </div>
      </div>
    )}
    </div>
  );
};

const AdminPanel = () => {
  const { isAdmin, user } = useAuth();
  const goBack = useBackNavigation('/account');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('analytics');
  const [filter, setFilter] = useState('pending');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateStatus, setUpdateStatus] = useState(null);
  const [updateStatusOk, setUpdateStatusOk] = useState(true);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [resettingPrompt, setResettingPrompt] = useState(false);
  const [kickbaseManagers, setKickbaseManagers] = useState([]);
  const [autoSyncSummary, setAutoSyncSummary] = useState(null);
  const autoSyncRanRef = useRef('');
  const menuRef = useRef(null);

  const handleManualUpdate = async () => {
    if (isUpdating || !user) return;
    setIsUpdating(true);
    setUpdateStatus("Update wird gestartet...");

    try {
      // Bewusst per Authorization-Header statt Query-Parameter: Ein "?secret=..."
      // in der URL landet im Klartext im Browser-Netzwerk-Tab UND in Vercels
      // eigenen HTTP-Zugriffslogs (die volle URLs inkl. Query-String loggen) -
      // der Header wird dort nicht mitgeloggt.
      // Statt Passwort: Firebase-ID-Token, der Server prüft role === 'admin'.
      const token = await user.getIdToken();
      const res = await fetch('/api/cron', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setUpdateStatus("Update erfolgreich angestoßen! Der Workflow läuft.");
        setUpdateStatusOk(true);
        setTimeout(() => setUpdateStatus(null), 5000);
      } else {
        const errData = await res.json();
        setUpdateStatus(`Fehler: ${errData.error || "Unbefugt"}`);
        setUpdateStatusOk(false);
        setTimeout(() => setUpdateStatus(null), 5000);
      }
    } catch {
      setUpdateStatus("Netzwerkfehler beim Update-Aufruf.");
      setUpdateStatusOk(false);
      setTimeout(() => setUpdateStatus(null), 5000);
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    fetch('/data.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json) setKickbaseManagers(extractManagersFromData(json));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Automatischer Abgleich für bekannte Zuordnungen (Florian Nicholsen -> AchtSieben,
  // Marcel -> Marci, thep, mikiyas), Zettl-Doppel-Account-Merge sowie alle neuen
  // Manager (z. B. Lion), sobald sie in data.json erscheinen.
  useEffect(() => {
    if (!isAdmin || loading || users.length === 0 || kickbaseManagers.length === 0) return;
    const plan = planAdminAccountSync(users, kickbaseManagers);
    if (plan.linkUpdates.length === 0 && plan.mergePlans.length === 0) return;

    const fingerprint = [
      ...plan.linkUpdates.map((x) => `L:${x.user.id}->${x.kickbaseId}`),
      ...plan.mergePlans.map((m) => `M:${m.primary.id}:${m.secondaries.map((s) => s.id).join(',')}`),
    ].sort().join('|');
    if (autoSyncRanRef.current === fingerprint) return;
    autoSyncRanRef.current = fingerprint;

    applyAdminAccountSync(plan)
      .then((res) => {
        const parts = [];
        if (res.linked > 0) {
          parts.push(
            `${res.linked} Account(s) verknüpft (${plan.linkUpdates.map((x) => `${x.previousName} → ${x.kickbaseName}`).join(', ')})`
          );
        }
        if (res.merged > 0) {
          parts.push(`${res.merged} Doppel-Account-Gruppe(n) zusammengeführt (Zettl)`);
        }
        if (parts.length > 0) setAutoSyncSummary(parts.join(' · '));
      })
      .catch((err) => console.error('Auto-Abgleich fehlgeschlagen:', err));
  }, [isAdmin, loading, users, kickbaseManagers]);

  // Offenes 3-Punkte-Menü schliessen, wenn irgendwo ausserhalb geklickt wird.
  useEffect(() => {
    if (!openMenuId) return;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenuId]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
        <div className="text-center card-surface rounded-2xl p-8">
          <h1 className="text-lg font-black text-white uppercase mb-3">Kein Zugriff</h1>
          <p className="text-sm text-[#8b92a5] mb-6">Diese Seite ist nur für Admins.</p>
          <Link to="/" className="text-[#ff5c3e] text-sm font-bold uppercase tracking-widest">Zurück zum Ligasystem</Link>
        </div>
      </div>
    );
  }

  const setStatus = (id, status) => {
    const patch = { status };
    if (status === 'approved') {
      const target = users.find((u) => u.id === id);
      const appKickbaseName = target?.application?.kickbaseName?.trim();
      if (!target?.kickbaseName && appKickbaseName) {
        patch.kickbaseName = appKickbaseName;
      }
      if (target && !target.kickbaseId && kickbaseManagers.length > 0) {
        const matched = resolveKickbaseMatchForUser({ ...target, ...patch }, kickbaseManagers);
        if (matched?.id) {
          patch.kickbaseId = String(matched.id);
          patch.kickbaseName = matched.name;
        }
      }
    }
    updateDoc(doc(db, 'users', id), patch);
    setOpenMenuId(null);
  };
  const setRole = (id, role) => {
    updateDoc(doc(db, 'users', id), role === 'admin' ? { role, status: 'approved' } : { role });
    setOpenMenuId(null);
  };

  // Bestätigt eine Kickbase-Änderungsanfrage: setzt den neuen Namen/ID und
  // löscht die Anfrage. Ablehnen löscht nur die Anfrage, der alte Name bleibt.
  const approveKickbaseChange = (id, changeRequest) => {
    updateDoc(doc(db, 'users', id), {
      kickbaseId: changeRequest.requestedId,
      kickbaseName: changeRequest.requestedName,
      kickbaseChangeRequest: deleteField(),
    });
  };
  const rejectKickbaseChange = (id) => {
    updateDoc(doc(db, 'users', id), { kickbaseChangeRequest: deleteField() });
  };
  const linkKickbaseManually = (userId, manager) => {
    updateDoc(doc(db, 'users', userId), {
      kickbaseId: String(manager.id),
      kickbaseName: manager.name,
    });
  };

  const activeUsersList = users.filter((u) => !u.mergedInto);
  const takenKickbaseIds = new Set(
    activeUsersList.filter((u) => u.kickbaseId).map((u) => String(u.kickbaseId))
  );
  const unlinkedKickbaseManagers = kickbaseManagers.filter((m) => !takenKickbaseIds.has(String(m.id)));
  const filteredUsers = activeUsersList.filter(u => filter === 'all' || (filter === 'admin' ? u.role === 'admin' : filter === 'unlinked' ? !u.kickbaseId : filter === 'changeRequests' ? Boolean(u.kickbaseChangeRequest) : u.status === filter));
  const pendingCount = activeUsersList.filter(u => u.status === 'pending').length;
  const openApplicationsCount = activeUsersList.filter(u => u.application && u.status === 'pending').length;
  const claimedEntryFeeCount = partitionEntryFeeUsers(users).active.filter((u) => u._feeStatus === 'claimed').length;
  const adminCount = activeUsersList.filter(u => u.role === 'admin').length;
  const unlinkedCount = activeUsersList.filter(u => !u.kickbaseId).length;
  const changeRequestsCount = activeUsersList.filter(u => u.kickbaseChangeRequest).length;

  const approvedUsers = activeUsersList.filter((u) => u.status === 'approved');
  const pushUsers = approvedUsers.filter((u) => Array.isArray(u.fcmTokens) && u.fcmTokens.length > 0);
  const pushLiveCount = pushUsers.filter((u) => resolveNotificationPrefs(u).liveEvents).length;
  const pushSquadCount = pushUsers.filter((u) => resolveNotificationPrefs(u).squadAlert).length;
  const pushArticlesCount = pushUsers.filter((u) => resolveNotificationPrefs(u).articles).length;

  const resetPushPromptForAll = async () => {
    if (!window.confirm('Soll die Push-Abfrage für alle freigegebenen Manager beim nächsten App-Öffnen erneut angezeigt werden?')) {
      return;
    }
    setResettingPrompt(true);
    try {
      const batch = writeBatch(db);
      approvedUsers.forEach((u) => {
        batch.update(doc(db, 'users', u.id), { pushPromptVersion: 0 });
      });
      await batch.commit();
    } catch (e) {
      console.error('Reset push prompt failed:', e);
    } finally {
      setResettingPrompt(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] p-4 sm:p-10">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <img src={adminLogo} alt="Admin Logo" className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0" />
            <PageHeader eyebrow="ADMIN" title="Panel" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin/wrapped"
              aria-label="Season 1 Wrapped Vorschau"
              title="Season 1 Wrapped Vorschau"
              className="oct-sm px-2.5 h-9 inline-flex items-center gap-1.5 bg-[#ff5c3e]/15 hover:bg-[#ff5c3e]/25 text-[#ff5c3e] text-[10px] font-black uppercase tracking-widest transition-colors"
              style={{ '--oct-bd': 'rgba(255, 92, 62, 0.45)' }}
            >
              <img src={archiveLogo} alt="" className="w-4 h-4 object-contain shrink-0" />
              <span className="hidden sm:inline">Wrapped</span>
            </Link>
            <IconActionButton
              onClick={handleManualUpdate}
              disabled={isUpdating}
              label="Kickbase-Daten jetzt aktualisieren"
              icon={updateStatus && !isUpdating ? (updateStatusOk ? CheckCircle2 : XCircle) : RefreshCw}
              iconClassName={isUpdating ? 'animate-spin text-[#ff5c3e]' : updateStatus ? (updateStatusOk ? 'text-green-400' : 'text-red-400') : ''}
            />
            <CloseButton onClick={goBack} />
          </div>
        </div>

        {updateStatus && (
          <div className={`-mt-3 mb-5 text-[11px] font-bold text-right ${isUpdating ? 'text-[#8b92a5]' : updateStatusOk ? 'text-green-400' : 'text-red-400'}`}>
            {updateStatus}
          </div>
        )}

        {autoSyncSummary && (
          <div className="mb-5 card-surface oct-md rounded-xl px-4 py-3 border border-emerald-400/35 bg-emerald-500/10 flex items-start justify-between gap-3">
            <div className="text-xs text-emerald-200 leading-relaxed">
              <span className="font-black uppercase tracking-wider text-emerald-300 mr-1.5">Auto-Abgleich ausgeführt:</span>
              {autoSyncSummary}
            </div>
            <button
              type="button"
              onClick={() => setAutoSyncSummary(null)}
              className="text-emerald-300/75 hover:text-emerald-200 text-xs font-bold shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Haupt-Tabs: Nutzung, Nutzer, Bewerbungen, Startgeld, Push */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#ff5c3e] text-white border-[#ff5c3e]'
                : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            <BarChart3 size={14} className="shrink-0" />
            <span className="truncate">Nutzung</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#ff5c3e] text-white border-[#ff5c3e]'
                : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            <Users size={14} className="shrink-0" />
            <span className="truncate">Nutzer ({activeUsersList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className={`relative flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              activeTab === 'applications'
                ? 'bg-[#ff5c3e] text-white border-[#ff5c3e]'
                : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            <UserCheck size={14} className="shrink-0" />
            <span className="truncate">Bewerbungen</span>
            {openApplicationsCount > 0 && (
              <span className={`oct-sm oct-bd-none shrink-0 min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-black flex items-center justify-center tracking-normal ${activeTab === 'applications' ? 'bg-white text-[#ff5c3e]' : 'bg-[#ff5c3e] text-white'}`}>
                {openApplicationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('entryFee')}
            className={`relative flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              activeTab === 'entryFee'
                ? 'bg-[#ff5c3e] text-white border-[#ff5c3e]'
                : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            <Wallet size={14} className="shrink-0" />
            <span className="truncate">Startgeld</span>
            {claimedEntryFeeCount > 0 && (
              <span className={`oct-sm oct-bd-none shrink-0 min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-black flex items-center justify-center tracking-normal ${activeTab === 'entryFee' ? 'bg-white text-[#ff5c3e]' : 'bg-yellow-500 text-black'}`}>
                {claimedEntryFeeCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('push')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
              activeTab === 'push'
                ? 'bg-[#ff5c3e] text-white border-[#ff5c3e]'
                : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
            }`}
          >
            <Bell size={14} className="shrink-0" />
            <span className="truncate">Push</span>
          </button>
        </div>

        {activeTab === 'push' ? (
          <div className="space-y-4">
            <AdminMessengerCard />
            <PushNotificationCard />

            {!loading && approvedUsers.length > 0 && (
              <div className="card-surface rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-100">
                    <Bell size={13} className="text-[#ff5c3e]" />
                    <span>Push-Abdeckung: {pushUsers.length} / {approvedUsers.length} Manager erreichbar</span>
                  </div>
                  <div className="text-[11px] text-[#8b92a5] mt-0.5 tabular-nums">
                    Live-Events: {pushLiveCount} · Kader-Alarm: {pushSquadCount} · Artikel: {pushArticlesCount}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetPushPromptForAll}
                  disabled={resettingPrompt}
                  className="px-3 py-1.5 rounded-lg bg-[#171717] border border-[#2e2e2e] text-[10px] font-black uppercase tracking-widest text-gray-300 hover:text-white hover:border-[#404040] transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {resettingPrompt ? 'Setze zurück...' : 'Abfrage neu starten'}
                </button>
              </div>
            )}
          </div>
        ) : activeTab === 'applications' ? (
          <AdminApplicationsCard users={users} loading={loading} onSetStatus={setStatus} />
        ) : activeTab === 'entryFee' ? (
          <AdminEntryFeeCard users={users} loading={loading} />
        ) : activeTab === 'analytics' ? (
          <AdminAnalyticsCard users={users} />
        ) : (
          <>
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {['pending', 'approved', 'admin', 'unlinked', 'changeRequests', 'rejected', 'all'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all ${filter === f ? 'bg-[#ff5c3e] text-white' : 'bg-[#171717] border border-[#2e2e2e] text-[#8b92a5] hover:text-white'}`}
            >
              {f === 'pending' ? `Ausstehend (${pendingCount})` : f === 'approved' ? 'Freigegeben' : f === 'admin' ? `Admins (${adminCount})` : f === 'unlinked' ? `Nicht verknüpft (${unlinkedCount})` : f === 'changeRequests' ? `Änderungsanfragen (${changeRequestsCount})` : f === 'rejected' ? 'Abgelehnt' : 'Alle'}
            </button>
          ))}
        </div>

        {filter === 'unlinked' && unlinkedKickbaseManagers.length > 0 && (
          <div className="mb-4 card-surface oct-md rounded-xl px-3.5 py-2.5 border border-amber-400/25 bg-amber-500/8">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 mb-1">
              Noch nicht verknüpfte Kickbase-Manager ({unlinkedKickbaseManagers.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {unlinkedKickbaseManagers.map((m) => (
                <span
                  key={m.id}
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-black/40 text-gray-200 border border-white/10"
                >
                  {m.league} · {m.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center text-[#8b92a5] text-sm py-10">Lade Nutzer...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center text-[#8b92a5] text-sm py-10">Keine Einträge in dieser Ansicht.</div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredUsers.map(u => (
              <UserRow
                key={u.id}
                u={u}
                isSelf={u.id === user?.uid}
                onSetStatus={setStatus}
                onSetRole={setRole}
                onLinkKickbase={linkKickbaseManually}
                kickbaseManagers={kickbaseManagers}
                takenKickbaseIds={takenKickbaseIds}
                onApproveKickbaseChange={approveKickbaseChange}
                onRejectKickbaseChange={rejectKickbaseChange}
                menuOpen={openMenuId === u.id}
                onToggleMenu={(id) => setOpenMenuId((current) => (current === id ? null : id))}
                menuRef={menuRef}
              />
            ))}
          </div>
        )}
          </>
        )}

      </div>
    </div>
  );
};

export default AdminPanel;
